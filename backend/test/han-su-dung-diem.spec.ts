import * as crypto from 'crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LoaiBienDongDiem } from '@prisma/client';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { KhachHangService } from '../src/modules/khach-hang/khach-hang.service';

describe('Hạn sử dụng điểm tích lũy khách hàng (6 tháng, gia hạn khi tiêu điểm & cron reset)', () => {
  let prisma: PrismaService;
  let khachHangService: KhachHangService;
  let chiNhanhId: string;
  let nhanVienId: string;
  let mucVoucherId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    khachHangService = new KhachHangService(prisma);

    const ts = Date.now();
    const cn = await prisma.chiNhanh.create({
      data: {
        ma: `CN-HSDD-${ts.toString().slice(-6)}`,
        ten: `Chi nhánh test HSD điểm ${ts}`,
        tao_boi: 'TEST',
      },
    });
    chiNhanhId = cn.id;

    // Cấu hình mặc định 6 tháng
    await prisma.cauHinh.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        nhom: 'DIEM',
        ten_tham_so: 'diem.han_dung_thang',
        gia_tri: '6',
        kieu: 'NUMBER',
        mo_ta: 'Thời hạn sử dụng điểm tích lũy (tháng)',
        tao_boi: 'TEST',
      },
    });

    const ad = await prisma.taiKhoan.findUniqueOrThrow({ where: { ten_dang_nhap: 'admin' } });
    nhanVienId = ad.id;

    const mv = await prisma.mucVoucher.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_muc: `VC-TEST-${ts.toString().slice(-4)}`,
        so_diem_can: 50,
        so_tien_giam: 10000n,
        kich_hoat: true,
        tao_boi: 'TEST',
      },
    });
    mucVoucherId = mv.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('1. Đọc đúng cấu hình 6 tháng và gia hạn hanSuDungDiem khi khách tiêu điểm đổi voucher', async () => {
    const soThang = await khachHangService.laySoThangHanDungDiem(chiNhanhId);
    expect(soThang).toBe(6);

    const hanCu = new Date(Date.now() + 10 * 86400_000); // Còn 10 ngày nữa hết hạn
    const kh = await prisma.khachHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_kh: `KH-GH-${Date.now()}`,
        so_dien_thoai: `091${Date.now().toString().slice(-7)}`,
        ho_ten: 'Khách gia hạn điểm',
        diem_hien_co: 120,
        han_su_dung_diem: hanCu,
      },
    });

    // Khách dùng 50 điểm đổi voucher -> còn 70 điểm và han_su_dung_diem phải được gia hạn sang ~6 tháng sau!
    await khachHangService.giuDiemVoucher(chiNhanhId, kh.id, nhanVienId, {
      mucVoucherId,
      hoaDonId: crypto.randomUUID(),
    });

    const khSau = await prisma.khachHang.findUniqueOrThrow({ where: { id: kh.id } });
    expect(khSau.diem_hien_co).toBe(70);
    expect(khSau.ngay_su_dung_diem_cuoi).not.toBeNull();
    expect(khSau.han_su_dung_diem).not.toBeNull();
    // Mốc mới phải lớn hơn mốc cũ ít nhất 120 ngày (~5-6 tháng)
    expect(khSau.han_su_dung_diem!.getTime() - hanCu.getTime()).toBeGreaterThan(
      120 * 86400_000,
    );
  });

  it('2. Chặn đổi điểm ngay khi quá hạn (422 DIEM_HET_HAN) trước giờ cron & Job 00:05 tự reset về 0 kèm lịch sử HET_HAN_RESET', async () => {
    const sdt = `092${Date.now().toString().slice(-7)}`;
    const daQuaHan = new Date(Date.now() - 2 * 86400_000); // Quá hạn 2 ngày
    const khHetHan = await prisma.khachHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_kh: `KH-HH-${Date.now()}`,
        so_dien_thoai: sdt,
        ho_ten: 'Khách điểm quá hạn',
        diem_hien_co: 200,
        han_su_dung_diem: daQuaHan,
      },
    });

    // Tra cứu trên POS phải báo diemDaHetHan = true và không cho đổi voucher
    const kqPos = await khachHangService.traCuuTheoSdtChoPos(chiNhanhId, sdt);
    expect(kqPos.diemDaHetHan).toBe(true);
    expect(kqPos.duDiemDoiVoucher).toBe(false);
    expect(kqPos.cacMucDoiDuoc).toHaveLength(0);

    // Thử giữ điểm đổi voucher phải bị chặn 422 DIEM_HET_HAN
    await expect(
      khachHangService.giuDiemVoucher(chiNhanhId, khHetHan.id, nhanVienId, {
        mucVoucherId,
        hoaDonId: crypto.randomUUID(),
      }),
    ).rejects.toMatchObject({
      response: { maLoi: 'DIEM_HET_HAN' },
    });

    // Chạy job tự động reset điểm hết hạn -> diem_hien_co về 0 + ghi lịch sử HET_HAN_RESET
    const kqJob = await khachHangService.chayJobResetDiemHetHan(chiNhanhId);
    expect(kqJob.soKhachReset).toBe(1);
    expect(kqJob.tongDiemReset).toBe(200);

    const khSauJob = await prisma.khachHang.findUniqueOrThrow({ where: { id: khHetHan.id } });
    expect(khSauJob.diem_hien_co).toBe(0);
    expect(khSauJob.han_su_dung_diem).toBeNull();

    const lichSu = await prisma.lichSuDiem.findFirst({
      where: {
        khach_hang_id: khHetHan.id,
        loai: LoaiBienDongDiem.HET_HAN_RESET,
      },
    });
    expect(lichSu).not.toBeNull();
    expect(lichSu!.so_diem).toBe(-200);
    expect(lichSu!.so_du_sau).toBe(0);
    expect(lichSu!.ly_do).toContain('6 tháng không sử dụng');
  });
});

