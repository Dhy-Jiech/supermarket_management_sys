import { describe, it, expect, beforeAll } from 'vitest';
import { randomUUID } from 'crypto';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { BanHangService } from '../src/modules/ban-hang/ban-hang.service';
import { ThanhToanService } from '../src/modules/thanh-toan/thanh-toan.service';
import { CaLamViecService } from '../src/modules/ca-lam-viec/ca-lam-viec.service';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';
import { SepayAdapter } from '../src/adapters/thanh-toan/sepay.adapter';
import {
  DonViGiamGia,
  LoaiDieuKienKhuyenMai,
  LoaiKhuyenMai,
  PhuongThucTT,
  TrangThaiLo,
} from '@prisma/client';

describe('Chặn triệt để thanh toán (Tiền mặt & QR SePay) khi thiếu tồn kho / lỗi điều kiện & Chống tồn âm', () => {
  let prisma: PrismaService;
  let khoService: KhoService;
  let banHangService: BanHangService;
  let thanhToanService: ThanhToanService;
  let caService: CaLamViecService;

  let chiNhanhId: string;
  let nhanVienId: string;
  let caId: string;

  let hangHoaId: string;
  let donViChaiId: string;
  let donViLoc6Id: string;
  let loConHanId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    const realtimeGateway = {
      phatThanhToanQrXacNhan: () => undefined,
      phatCaChoXacNhan: () => undefined,
      phatCanhBaoGiamTay: () => undefined,
      phatCanhBaoQuanLy: () => undefined,
    } as unknown as RealtimeGateway;

    khoService = new KhoService(prisma);
    banHangService = new BanHangService(prisma, khoService, realtimeGateway);
    thanhToanService = new ThanhToanService(
      prisma,
      new SepayAdapter(),
      realtimeGateway,
      banHangService,
    );
    caService = new CaLamViecService(prisma, realtimeGateway);

    const cnMau = await prisma.chiNhanh.findFirstOrThrow();
    const qlMau = await prisma.taiKhoan.findFirstOrThrow({
      where: { chi_nhanh_id: cnMau.id },
    });

    const ts = Date.now();
    const cnRieng = await prisma.chiNhanh.create({
      data: {
        ma: `CN-TK-${ts.toString().slice(-6)}`,
        ten: `Chi nhánh test Tồn kho ${ts}`,
        tao_boi: 'test',
      },
    });
    chiNhanhId = cnRieng.id;

    const nv = await prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_tk: `NV-TK-${ts.toString().slice(-6)}`,
        ho_ten: 'Thu ngân test Chặn Tồn Kho',
        ten_dang_nhap: `tonkho_nv_${ts}`,
        mat_khau_bam: qlMau.mat_khau_bam,
        vai_tro_id: qlMau.vai_tro_id,
      },
    });
    nhanVienId = nv.id;

    const ca = await caService.moCa(chiNhanhId, nhanVienId, {
      quyDauCa: 500000,
      mayId: 'POS-TONKHO-01',
    });
    caId = ca.id;

    const nhom = await prisma.nhomHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_nhom: `NH-TK-${ts.toString().slice(-6)}`,
        ten_nhom: `Nhóm test Tồn kho ${ts}`,
        tao_boi: 'test',
      },
    });

    const hh = await prisma.hangHoa.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        nhom_hang_id: nhom.id,
        ma_hang: `SP-TK-${ts.toString().slice(-6)}`,
        ten_hang: `Nước khoáng test tồn kho ${ts}`,
        ten_khong_dau: `nuoc khoang test ton kho ${ts}`,
        ma_vach: `893888${ts.toString().slice(-7)}`,
        don_vi_co_so: 'Chai',
        trang_thai: 'DANG_BAN',
        tao_boi: 'test',
        don_vi_quy_dois: {
          create: [
            {
              ma_dv: `DV-CHAI-${ts.toString().slice(-6)}`,
              ten_dv: 'Chai',
              he_so_quy_doi: 1,
              ma_vach: `893888${ts.toString().slice(-7)}`,
              la_co_so: true,
              gia_ban: BigInt(6000),
              gia_nhap: BigInt(4000),
              tao_boi: 'test',
            },
            {
              ma_dv: `DV-LOC6-${ts.toString().slice(-6)}`,
              ten_dv: 'Lốc 6',
              he_so_quy_doi: 6,
              ma_vach: `893889${ts.toString().slice(-7)}`,
              la_co_so: false,
              gia_ban: BigInt(35000),
              gia_nhap: BigInt(24000),
              tao_boi: 'test',
            },
          ],
        },
      },
      include: { don_vi_quy_dois: true },
    });

    hangHoaId = hh.id;
    donViChaiId = hh.don_vi_quy_dois.find((d) => d.la_co_so)!.id;
    donViLoc6Id = hh.don_vi_quy_dois.find((d) => !d.la_co_so)!.id;

    // Tạo 1 lô còn hạn (10 Chai) VÀ 1 lô ĐÃ QUÁ HẠN (50 Chai nhưng HSD hôm qua -> không được tính là khả dụng!)
    const loConHan = await prisma.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: hangHoaId,
        ma_lo: `LO-CONHAN-${ts}`,
        han_su_dung: new Date(Date.now() + 60 * 86400_000),
        so_luong_ton: 10,
        gia_von: BigInt(4000),
        trang_thai: TrangThaiLo.CON_HAN,
        tao_boi: 'test',
      },
    });
    loConHanId = loConHan.id;

    await prisma.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: hangHoaId,
        ma_lo: `LO-QUAHAN-${ts}`,
        han_su_dung: new Date(Date.now() - 3 * 86400_000),
        so_luong_ton: 50,
        gia_von: BigInt(4000),
        trang_thai: TrangThaiLo.CON_HAN,
        tao_boi: 'test',
      },
    });
  });

  it('1. Gộp nhiều ĐVT (1 Lốc 6 + 5 Chai = 11 Chai > 10 Chai khả dụng, bỏ qua lô hết hạn) -> chặn cả Pre-check lẫn tạo mã QR SePay', async () => {
    const dongVuotTon = [
      { hangHoaId, donViId: donViLoc6Id, soLuong: 1, donGia: 35000 },
      { hangHoaId, donViId: donViChaiId, soLuong: 5, donGia: 6000 },
    ];

    // Lớp 2 Pre-check bị chặn 409 KHONG_DU_TON
    await expect(
      banHangService.kiemTraTruocThanhToan(chiNhanhId, nhanVienId, {
        caId,
        maMay: 'POS-TONKHO-01',
        dong: dongVuotTon,
      }),
    ).rejects.toThrow(ConflictException);

    // Tuyệt đối không sinh bản ghi QR SePay khi không đủ tồn kho
    const demQrTruoc = await prisma.chuyenKhoanQR.count({
      where: { chi_nhanh_id: chiNhanhId },
    });

    await expect(
      thanhToanService.taoQr(
        chiNhanhId,
        nhanVienId,
        `idem-qr-block-${Date.now()}`,
        {
          soTien: 65000,
          mayId: 'POS-TONKHO-01',
          hoaDon: {
            caId,
            maMay: 'POS-TONKHO-01',
            dong: dongVuotTon,
          },
        },
      ),
    ).rejects.toThrow(ConflictException);

    const demQrSau = await prisma.chuyenKhoanQR.count({
      where: { chi_nhanh_id: chiNhanhId },
    });
    expect(demQrSau).toBe(demQrTruoc);

    // Khi giảm còn 1 Lốc 6 + 4 Chai = 10 Chai -> Pre-check cho phép hợp lệ!
    const kqHopLe = await banHangService.kiemTraTruocThanhToan(
      chiNhanhId,
      nhanVienId,
      {
        caId,
        maMay: 'POS-TONKHO-01',
        dong: [
          { hangHoaId, donViId: donViLoc6Id, soLuong: 1, donGia: 35000 },
          { hangHoaId, donViId: donViChaiId, soLuong: 4, donGia: 6000 },
        ],
      },
    );
    expect(kqHopLe.hopLe).toBe(true);
  });

  it('2. Chặn thanh toán khi sản phẩm bị xóa mềm / ngừng bán hoặc Khuyến mãi hết hạn / chưa đạt đơn tối thiểu', async () => {
    const ts = Date.now();

    // 2a. Sản phẩm bị xóa mềm -> chặn ngay trước khi thanh toán
    const spXoaMem = await prisma.hangHoa.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        nhom_hang_id: (await prisma.nhomHang.findFirstOrThrow({ where: { chi_nhanh_id: chiNhanhId } })).id,
        ma_hang: `SP-DEL-${ts.toString().slice(-6)}`,
        ten_hang: `Sản phẩm đã xóa mềm ${ts}`,
        ten_khong_dau: `san pham da xoa mem ${ts}`,
        ma_vach: `893777${ts.toString().slice(-7)}`,
        don_vi_co_so: 'Gói',
        trang_thai: 'NGUNG_BAN',
        da_xoa_luc: new Date(),
        tao_boi: 'test',
        don_vi_quy_dois: {
          create: {
            ma_dv: `DV-DEL-${ts.toString().slice(-6)}`,
            ten_dv: 'Gói',
            he_so_quy_doi: 1,
            ma_vach: `893777${ts.toString().slice(-7)}`,
            la_co_so: true,
            gia_ban: BigInt(10000),
            gia_nhap: BigInt(7000),
            tao_boi: 'test',
          },
        },
      },
      include: { don_vi_quy_dois: true },
    });

    await expect(
      banHangService.kiemTraTruocThanhToan(chiNhanhId, nhanVienId, {
        caId,
        dong: [
          {
            hangHoaId: spXoaMem.id,
            donViId: spXoaMem.don_vi_quy_dois[0].id,
            soLuong: 1,
            donGia: 10000,
          },
        ],
      }),
    ).rejects.toThrow(BadRequestException);

    // 2b. Khuyến mãi hết hạn & Khuyến mãi chưa đủ giá trị đơn tối thiểu -> chặn cả Pre-check, QR lẫn chốt đơn
    const kmHetHan = await prisma.khuyenMai.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_km: `KM-EXP-${ts.toString().slice(-6)}`,
        ten_km: 'KM đã hết hạn',
        loai: LoaiKhuyenMai.HA_GIA,
        don_vi_giam: DonViGiamGia.SO_TIEN,
        muc_giam: 1000,
        loai_dieu_kien: LoaiDieuKienKhuyenMai.TAT_CA,
        gia_tri_don_toi_thieu: BigInt(0),
        hang_hoa_id: hangHoaId,
        ngay_bd: new Date(Date.now() - 10 * 86400_000),
        ngay_kt: new Date(Date.now() - 1 * 86400_000),
        trang_thai: 'HET_HAN',
        tao_boi: 'test',
      },
    });

    await expect(
      banHangService.kiemTraTruocThanhToan(chiNhanhId, nhanVienId, {
        caId,
        dong: [
          {
            hangHoaId,
            donViId: donViChaiId,
            soLuong: 2,
            donGia: 6000,
            khuyenMaiId: kmHetHan.id,
          },
        ],
      }),
    ).rejects.toThrow(BadRequestException);

    const kmDonToiThieu = await prisma.khuyenMai.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_km: `KM-MIN-${ts.toString().slice(-6)}`,
        ten_km: 'KM đơn từ 200.000đ',
        loai: LoaiKhuyenMai.GIAM_THEO_HOA_DON,
        don_vi_giam: DonViGiamGia.SO_TIEN,
        muc_giam: 20000,
        loai_dieu_kien: LoaiDieuKienKhuyenMai.DON_TOI_THIEU,
        gia_tri_don_toi_thieu: BigInt(200000),
        ngay_bd: new Date(Date.now() - 86400_000),
        ngay_kt: new Date(Date.now() + 10 * 86400_000),
        trang_thai: 'HIEU_LUC',
        tao_boi: 'test',
      },
    });

    // Đơn chỉ 12.000đ (< 200.000đ) nhưng cố gửi khuyenMaiHoaDonId -> bị chặn cả ở Pre-check lẫn taoHoaDon
    await expect(
      thanhToanService.taoQr(
        chiNhanhId,
        nhanVienId,
        `idem-qr-km-${Date.now()}`,
        {
          soTien: 12000,
          mayId: 'POS-TONKHO-01',
          hoaDon: {
            caId,
            maMay: 'POS-TONKHO-01',
            khuyenMaiHoaDonId: kmDonToiThieu.id,
            dong: [{ hangHoaId, donViId: donViChaiId, soLuong: 2, donGia: 6000 }],
          },
        },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      banHangService.taoHoaDon(
        chiNhanhId,
        nhanVienId,
        'QUAN_LY',
        undefined,
        `idem-hd-km-${Date.now()}`,
        {
          id: randomUUID(),
          caId,
          maMay: 'POS-TONKHO-01',
          khuyenMaiHoaDonId: kmDonToiThieu.id,
          dong: [{ hangHoaId, donViId: donViChaiId, soLuong: 2, donGia: 6000 }],
          thanhToan: [
            { phuongThuc: PhuongThucTT.TIEN_MAT, soTien: 12000, tienKhachDua: 12000 },
          ],
        },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('3. Lớp 3 Khóa DB Transaction: Rollback sạch toàn bộ, không tạo HoaDon/BienDongTon rác và tuyệt đối không bao giờ sinh tồn kho âm', async () => {
    const hdRoiId = randomUUID();
    const loTruoc = await prisma.loHang.findUniqueOrThrow({
      where: { id: loConHanId },
    });
    expect(Number(loTruoc.so_luong_ton)).toBe(10);

    // Cố chốt đơn bán trực tuyến vượt tồn (2 Lốc 6 = 12 Chai > 10 Chai)
    await expect(
      banHangService.taoHoaDon(
        chiNhanhId,
        nhanVienId,
        'QUAN_LY',
        undefined,
        `idem-hd-rollback-${Date.now()}`,
        {
          id: hdRoiId,
          caId,
          maMay: 'POS-TONKHO-01',
          dong: [{ hangHoaId, donViId: donViLoc6Id, soLuong: 2, donGia: 35000 }],
          thanhToan: [
            { phuongThuc: PhuongThucTT.TIEN_MAT, soTien: 70000, tienKhachDua: 70000 },
          ],
        },
      ),
    ).rejects.toThrow(ConflictException);

    // Đảm bảo rollback sạch: Không có HoaDon, không có BienDongTon, tồn lô giữ nguyên = 10 (>= 0)
    const hdTonTai = await prisma.hoaDon.findUnique({ where: { id: hdRoiId } });
    expect(hdTonTai).toBeNull();

    const bienDongRac = await prisma.bienDongTon.count({
      where: { chung_tu_id: hdRoiId },
    });
    expect(bienDongRac).toBe(0);

    const loSau = await prisma.loHang.findUniqueOrThrow({
      where: { id: loConHanId },
    });
    expect(Number(loSau.so_luong_ton)).toBe(10);
    expect(Number(loSau.so_luong_ton)).toBeGreaterThanOrEqual(0);
  });
});
