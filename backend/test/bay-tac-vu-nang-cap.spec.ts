import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import {
  KieuKiemKe,
  LoaiHang,
  LyDoTraHang,
  PhuongThucTT,
  TrangThaiCa,
  TrangThaiPhieuNhan,
} from '@prisma/client';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { MuaHangService } from '../src/modules/mua-hang/mua-hang.service';
import { CaLamViecService } from '../src/modules/ca-lam-viec/ca-lam-viec.service';
import { BanHangService } from '../src/modules/ban-hang/ban-hang.service';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';

describe('7 Tác vụ: Xóa mềm Ca, Lọc & Chi tiết Hóa đơn, Phiếu nhận & Tạo phiếu trả hàng', () => {
  let prisma: PrismaService;
  let danhMucService: DanhMucService;
  let khoService: KhoService;
  let muaHangService: MuaHangService;
  let caLamViecService: CaLamViecService;
  let banHangService: BanHangService;

  let chiNhanhId: string;
  let adminId: string;
  let nhomId: string;
  let hangId: string;
  let donViCoSoId: string;
  let nccId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    const realtime = new RealtimeGateway();
    danhMucService = new DanhMucService(prisma);
    khoService = new KhoService(prisma);
    muaHangService = new MuaHangService(prisma, khoService);
    caLamViecService = new CaLamViecService(prisma, realtime);
    banHangService = new BanHangService(prisma, khoService, realtime);

    const cn = await prisma.chiNhanh.findFirstOrThrow();
    chiNhanhId = cn.id;
    const ad = await prisma.taiKhoan.findUniqueOrThrow({
      where: { ten_dang_nhap: 'admin' },
    });
    adminId = ad.id;

    const ts = Date.now();
    const nhom = await danhMucService.taoNhom(chiNhanhId, 'Admin', {
      tenNhom: `Nhóm 7TV ${ts}`,
      batBuocLo: true,
      batBuocHanDung: false,
      kieuKiemKe: KieuKiemKe.CHI_TIET,
    });
    nhomId = nhom.id;

    const hang = await danhMucService.taoHangHoa(chiNhanhId, 'Admin', {
      tenHang: `SP 7TV ${ts}`,
      nhomHangId: nhomId,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Chai',
      giaBan: 20000,
    });
    hangId = hang.id;

    const dv = await prisma.donViQuyDoi.findFirstOrThrow({
      where: { hang_hoa_id: hangId, la_co_so: true },
    });
    donViCoSoId = dv.id;

    const ncc = await muaHangService.taoNcc(chiNhanhId, 'Admin', {
      tenNcc: `NCC 7TV ${ts}`,
    });
    nccId = ncc.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('Tác vụ 1: Chặn xóa ca đang mở (400 CA_DANG_MO), cho phép xóa mềm ca đã đóng và ẩn khỏi danh sách', async () => {
    const ts = Date.now();
    const caMo = await prisma.caLamViec.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_ca: `CA-MO-7TV-${ts}`,
        nhan_vien_id: adminId,
        may_id: 'POS-7TV',
        quy_dau_ca: BigInt(100000),
        trang_thai: TrangThaiCa.DANG_MO,
      },
    });
    const caDong = await prisma.caLamViec.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_ca: `CA-DONG-7TV-${ts}`,
        nhan_vien_id: adminId,
        may_id: 'POS-7TV',
        quy_dau_ca: BigInt(100000),
        trang_thai: TrangThaiCa.DA_KET,
        thoi_gian_ket: new Date(),
      },
    });

    await expect(
      caLamViecService.xoaMemCaLamViec(chiNhanhId, adminId, caMo.id),
    ).rejects.toThrow(BadRequestException);

    const kqXoa = await caLamViecService.xoaMemCaLamViec(chiNhanhId, adminId, caDong.id);
    expect(kqXoa.id).toBe(caDong.id);

    const dsCa = await caLamViecService.layDanhSachCa(chiNhanhId);
    expect(dsCa.some((c) => c.id === caDong.id)).toBe(false);
    expect(dsCa.some((c) => c.id === caMo.id)).toBe(true);

    // Dọn ca tạm
    await prisma.caLamViec.deleteMany({ where: { id: { in: [caMo.id, caDong.id] } } });
  });

  it('Tác vụ 5 & 6: Phiếu nhận hàng chuyển thẳng CHO_NHAP_GIA_NCC -> Nhập giá -> Tạo phiếu trả hàng validate số lượng & trừ tồn kho', async () => {
    const ts = Date.now();
    const pn = await muaHangService.taoPhieuNhanHang(
      chiNhanhId,
      adminId,
      'Admin',
      {
        nccId,
        chiTietList: [
          {
            hangHoaId: hangId,
            slThucNhan: 10,
            slLoi: 0,
            maLo: `LO-7TV-${ts}`,
          },
        ],
      },
      `IDEM-PN-7TV-${ts}`,
    );
    expect(pn.trangThai).toBe(TrangThaiPhieuNhan.CHO_NHAP_GIA_NCC);
    expect(pn.daDoiSoat).toBe(true);

    // Nhập giá NCC trực tiếp không cần qua bước xác nhận thiếu/lỗi
    const dsPn = await muaHangService.layDanhSachPhieuNhanHang(chiNhanhId);
    const pnItem = dsPn.find((p) => p.id === pn.id)!;
    expect(pnItem.chiTietList[0].slConCoTheTra).toBe(10);

    const kqGia = await muaHangService.nhapGiaPhieuNhan(
      chiNhanhId,
      pn.id,
      adminId,
      'Admin',
      {
        chiTietList: [{ chiTietId: pnItem.chiTietList[0].id, donGia: 12000 }],
      },
    );
    expect(kqGia.trangThai).toBe(TrangThaiPhieuNhan.HOAN_TAT);

    // Chặn trả vượt quá số lượng đã nhận (11 > 10)
    await expect(
      muaHangService.taoPhieuTraHang(chiNhanhId, 'Admin', {
        phieuNhanId: pn.id,
        lyDo: 'Test vượt SL',
        chiTietList: [
          {
            hangHoaId: hangId,
            loHangId: pnItem.chiTietList[0].loHangId!,
            soLuong: 11,
            lyDoTra: LyDoTraHang.LOI,
          },
        ],
      }),
    ).rejects.toThrow(BadRequestException);

    // Tạo phiếu trả hàng hợp lệ (trả 3 chai) -> trừ tồn kho lô từ 10 xuống 7
    const pth = await muaHangService.taoPhieuTraHang(chiNhanhId, 'Admin', {
      phieuNhanId: pn.id,
      lyDo: 'Vỡ nắp 3 chai',
      xacNhanNgay: true,
      chiTietList: [
        {
          hangHoaId: hangId,
          loHangId: pnItem.chiTietList[0].loHangId!,
          soLuong: 3,
          lyDoTra: LyDoTraHang.LOI,
        },
      ],
    });
    expect(pth.ma_phieu).toMatch(/^PTH-/);

    const loSau = await prisma.loHang.findUniqueOrThrow({
      where: { id: pnItem.chiTietList[0].loHangId! },
    });
    expect(Number(loSau.so_luong_ton)).toBe(7);

    const dsPnSau = await muaHangService.layDanhSachPhieuNhanHang(chiNhanhId);
    const pnSau = dsPnSau.find((p) => p.id === pn.id)!;
    expect(pnSau.chiTietList[0].slDaTra).toBe(3);
    expect(pnSau.chiTietList[0].slConCoTheTra).toBe(7);

    const chiTietPth = await muaHangService.layChiTietPhieuTraHang(chiNhanhId, pth.id);
    expect(chiTietPth.chiTietList).toHaveLength(1);
    expect(chiTietPth.chiTietList[0].soLuong).toBe(3);
  });

  it('Tác vụ 2 & 3: Lọc hóa đơn theo Ngày/Tháng/Năm chuẩn UTC+7 và xem chi tiết danh sách sản phẩm hóa đơn', async () => {
    const ts = Date.now();
    const ca = await prisma.caLamViec.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_ca: `CA-HD-7TV-${ts}`,
        nhan_vien_id: adminId,
        may_id: 'POS-7TV',
        quy_dau_ca: BigInt(100000),
        trang_thai: TrangThaiCa.DA_KET,
      },
    });

    // Tạo hóa đơn ở mốc 23:30 ngày 15/06/2026 giờ VN (+07:00) -> UTC là 16:30 cùng ngày
    const hdId = crypto.randomUUID();
    await prisma.hoaDon.create({
      data: {
        id: hdId,
        chi_nhanh_id: chiNhanhId,
        ma_hd: `HD-7TV-${ts}`,
        thoi_gian: new Date('2026-06-15T23:30:00.000+07:00'),
        nguoi_ban_id: adminId,
        ca_id: ca.id,
        may_id: 'POS-7TV',
        tong_tien: BigInt(40000),
        tien_giam: BigInt(5000),
        tien_giam_voucher: BigInt(0),
        chi_tiet_hoa_dons: {
          create: [
            {
              hang_hoa_id: hangId,
              don_vi_id: donViCoSoId,
              so_luong: 2,
              don_gia: BigInt(20000),
              thanh_tien: BigInt(35000),
            },
          ],
        },
        thanh_toans: {
          create: [{ phuong_thuc: PhuongThucTT.TIEN_MAT, so_tien: BigInt(35000) }],
        },
      },
    });

    const locNgayDung = await banHangService.layDanhSachHoaDon(chiNhanhId, adminId, 'QUAN_LY', {
      loaiLoc: 'NGAY',
      ngay: '2026-06-15',
    });
    expect(locNgayDung.some((h) => h.id === hdId)).toBe(true);

    const locNgaySai = await banHangService.layDanhSachHoaDon(chiNhanhId, adminId, 'QUAN_LY', {
      loaiLoc: 'NGAY',
      ngay: '2026-06-16',
    });
    expect(locNgaySai.some((h) => h.id === hdId)).toBe(false);

    const locThang = await banHangService.layDanhSachHoaDon(chiNhanhId, adminId, 'QUAN_LY', {
      loaiLoc: 'THANG',
      thang: '2026-06',
    });
    expect(locThang.some((h) => h.id === hdId)).toBe(true);

    const locNam = await banHangService.layDanhSachHoaDon(chiNhanhId, adminId, 'QUAN_LY', {
      loaiLoc: 'NAM',
      nam: '2026',
    });
    expect(locNam.some((h) => h.id === hdId)).toBe(true);

    const chiTiet = await banHangService.layChiTietHoaDon(chiNhanhId, adminId, 'QUAN_LY', hdId);
    expect(chiTiet.chiTiet).toHaveLength(1);
    expect(chiTiet.chiTiet[0].soLuong).toBe(2);
    expect(chiTiet.chiTiet[0].donGia).toBe(20000);
    expect(chiTiet.chiTiet[0].giamGiaDong).toBe(5000);
    expect(chiTiet.chiTiet[0].thanhTien).toBe(35000);
    expect(chiTiet.chiTiet[0].tenDonVi).toBe('Chai');
  });
});

