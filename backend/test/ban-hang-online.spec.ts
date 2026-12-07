import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  DonViGiamGia,
  HinhThucNhanHangOnline,
  KenhBanHang,
  LoaiDieuKienKhuyenMai,
  LoaiHang,
  LoaiKhuyenMai,
  PhuongThucThanhToanOnline,
  TrangThaiDonHangOnline,
  TrangThaiLo,
  TrangThaiThanhToanOnline,
} from '@prisma/client';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { QuyenGuard } from '../src/common/guards/quyen.guard';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import type {
  DichVuThanhToan,
  GiaoDichChuanHoa,
  KetQuaTaoQrDong,
} from '../src/ports/dich-vu-thanh-toan.port';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';
import { KhoService } from '../src/modules/kho/kho.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { BanHangService } from '../src/modules/ban-hang/ban-hang.service';
import { ThanhToanService } from '../src/modules/thanh-toan/thanh-toan.service';
import { BaoCaoPhanTichService } from '../src/modules/bao-cao/bao-cao-phan-tich.service';
import { BanHangOnlineService } from '../src/modules/ban-hang-online/ban-hang-online.service';
import { DonHangOnlineController } from '../src/modules/ban-hang-online/don-hang-online.controller';
import { StorefrontController } from '../src/modules/ban-hang-online/storefront.controller';
import { of, lastValueFrom } from 'rxjs';

const TONG_KHOA_NHAY_CAM_CAM_LO = new Set([
  'gianhap',
  'gia_nhap',
  'giavon',
  'gia_von',
  'giavonhangban',
  'loinhuan',
  'loi_nhuan',
]);

function timKhoaNhayCamTrongObject(giaTri: unknown, duongDan = 'root'): string[] {
  if (!giaTri || typeof giaTri !== 'object') return [];
  if (Array.isArray(giaTri)) {
    return giaTri.flatMap((muc, idx) => timKhoaNhayCamTrongObject(muc, `${duongDan}[${idx}]`));
  }
  const ketQua: string[] = [];
  for (const [k, v] of Object.entries(giaTri as Record<string, unknown>)) {
    if (TONG_KHOA_NHAY_CAM_CAM_LO.has(k.toLowerCase())) {
      ketQua.push(`${duongDan}.${k}`);
    }
    ketQua.push(...timKhoaNhayCamTrongObject(v, `${duongDan}.${k}`));
  }
  return ketQua;
}

describe('Kênh Bán Hàng Online (Storefront, Đặt đơn, Giữ tồn, SePay Webhook, FEFO & Báo cáo)', () => {
  let prisma: PrismaService;
  let khoService: KhoService;
  let danhMucService: DanhMucService;
  let banHangService: BanHangService;
  let banHangOnlineService: BanHangOnlineService;
  let thanhToanService: ThanhToanService;
  let baoCaoPhanTichService: BaoCaoPhanTichService;
  let quyenGuard: QuyenGuard;
  let transformInterceptor: TransformInterceptor<unknown>;

  let chiNhanhId: string;
  let maChiNhanh: string;
  let tkQuanLyId: string;
  let tkNhanVienId: string;
  let spHienThiId: string;
  let spAnWebId: string;
  let dvHopId: string;
  let dvLoc4Id: string;
  let loGanHanId: string;
  let loXaHanId: string;
  let maKmVoucher: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    const realtimeGateway = {
      phatThanhToanQrXacNhan: () => undefined,
      phatCaChoXacNhan: () => undefined,
      phatCanhBaoGiamTay: () => undefined,
      phatCanhBaoQuanLy: () => undefined,
      phatSuKienDonOnline: () => undefined,
    } as unknown as RealtimeGateway;

    const mockSepayAdapter: DichVuThanhToan = {
      async taoQRDong(soTien: number, noiDung: string): Promise<KetQuaTaoQrDong> {
        return {
          duongDanAnhQr: `https://qr.sepay.vn/img?amount=${soTien}&des=${encodeURIComponent(noiDung)}`,
          taiKhoanNhan: '0123456789',
          nganHang: 'MBBank',
        };
      },
      xacThucWebhook(
        _authHeader: string | undefined,
        body: Record<string, unknown>,
      ): GiaoDichChuanHoa {
        return {
          maGiaoDich: String(body.id || `SEPAY-${Date.now()}`),
          thoiGian: new Date(),
          taiKhoan: '0123456789',
          noiDung: String(body.content || ''),
          soTien: Number(body.transferAmount || 0),
          loaiGiaoDich: 'VAO',
        };
      },
      async layGiaoDichGanDay(): Promise<GiaoDichChuanHoa[]> {
        return [];
      },
    };

    khoService = new KhoService(prisma);
    danhMucService = new DanhMucService(prisma);
    banHangService = new BanHangService(prisma, khoService, realtimeGateway);
    banHangOnlineService = new BanHangOnlineService(
      prisma,
      khoService,
      mockSepayAdapter,
      realtimeGateway,
    );
    thanhToanService = new ThanhToanService(
      prisma,
      mockSepayAdapter,
      realtimeGateway,
      banHangService,
      banHangOnlineService,
    );
    baoCaoPhanTichService = new BaoCaoPhanTichService(prisma);
    quyenGuard = new QuyenGuard(new Reflector());
    transformInterceptor = new TransformInterceptor();

    const cnMau = await prisma.chiNhanh.findFirstOrThrow();
    const vtQuanLy = await prisma.vaiTro.findUniqueOrThrow({ where: { ma: 'QUAN_LY' } });
    const vtNhanVien = await prisma.vaiTro.findUniqueOrThrow({ where: { ma: 'NHAN_VIEN' } });
    const tkMau = await prisma.taiKhoan.findFirstOrThrow({ where: { chi_nhanh_id: cnMau.id } });

    const ts = Date.now();
    maChiNhanh = `CN-WEB-${ts.toString().slice(-6)}`;
    const cn = await prisma.chiNhanh.create({
      data: {
        ma: maChiNhanh,
        ten: 'KeyMart Chi Nhánh Online Test',
        tao_boi: 'test',
      },
    });
    chiNhanhId = cn.id;

    // Cấu hình phí ship & thông tin cửa hàng
    await prisma.cauHinh.createMany({
      data: [
        {
          chi_nhanh_id: chiNhanhId,
          nhom: 'CUA_HANG',
          ten_tham_so: 'cua_hang.ten',
          gia_tri: 'Siêu thị Mini KeyMart Quận 3',
          kieu: 'STRING',
          tao_boi: 'test',
        },
        {
          chi_nhanh_id: chiNhanhId,
          nhom: 'CUA_HANG',
          ten_tham_so: 'cua_hang.dia_chi',
          gia_tri: '128 Nguyễn Thị Minh Khai, Quận 3, TP.HCM',
          kieu: 'STRING',
          tao_boi: 'test',
        },
        {
          chi_nhanh_id: chiNhanhId,
          nhom: 'CUA_HANG',
          ten_tham_so: 'cua_hang.hotline',
          gia_tri: '1900 6868',
          kieu: 'STRING',
          tao_boi: 'test',
        },
        {
          chi_nhanh_id: chiNhanhId,
          nhom: 'ONLINE',
          ten_tham_so: 'online.phi_giao_hang',
          gia_tri: '15000',
          kieu: 'NUMBER',
          tao_boi: 'test',
        },
        {
          chi_nhanh_id: chiNhanhId,
          nhom: 'ONLINE',
          ten_tham_so: 'online.mien_phi_giao_tu',
          gia_tri: '200000',
          kieu: 'NUMBER',
          tao_boi: 'test',
        },
        {
          chi_nhanh_id: chiNhanhId,
          nhom: 'DIEM',
          ten_tham_so: 'diem.so_tien_moi_diem',
          gia_tri: '10000',
          kieu: 'NUMBER',
          tao_boi: 'test',
        },
      ],
    });

    const tkQl = await prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_tk: `QL-WEB-${ts.toString().slice(-6)}`,
        ho_ten: 'Quản lý Online Test',
        ten_dang_nhap: `ql_web_${ts}`,
        mat_khau_bam: tkMau.mat_khau_bam,
        vai_tro_id: vtQuanLy.id,
      },
    });
    tkQuanLyId = tkQl.id;

    const tkNv = await prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_tk: `NV-WEB-${ts.toString().slice(-6)}`,
        ho_ten: 'Nhân viên Online Test',
        ten_dang_nhap: `nv_web_${ts}`,
        mat_khau_bam: tkMau.mat_khau_bam,
        vai_tro_id: vtNhanVien.id,
      },
    });
    tkNhanVienId = tkNv.id;

    const nhom = await danhMucService.taoNhom(chiNhanhId, tkQuanLyId, {
      tenNhom: 'Nước giải khát & Sữa tươi',
    });

    // Sản phẩm 1: Hiển thị trên Web, có 2 đơn vị tính: Hộp (x1 = 25.000 đ) & Lốc 4 (x4 = 96.000 đ)
    const sp1 = await danhMucService.taoHangHoa(chiNhanhId, tkQuanLyId, {
      tenHang: 'Sữa hạt óc chó KeyMart 180ml',
      nhomHangId: nhom.id,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Hộp',
      giaBan: 25000,
      giaNhap: 15000,
      hienThiOnline: true,
      donViQuyDoiList: [
        {
          tenDv: 'Lốc 4',
          heSoQuyDoi: 4,
          giaBan: 96000,
          giaNhap: 60000,
        },
      ],
    });
    spHienThiId = sp1.id;

    const dvs = await prisma.donViQuyDoi.findMany({ where: { hang_hoa_id: spHienThiId } });
    dvHopId = dvs.find((d) => d.la_co_so)!.id;
    dvLoc4Id = dvs.find((d) => !d.la_co_so)!.id;

    // Sản phẩm 2: Ẩn trên Web (hienThiOnline = false)
    const sp2 = await danhMucService.taoHangHoa(chiNhanhId, tkQuanLyId, {
      tenHang: 'Sản phẩm nội bộ ẩn khỏi Website',
      nhomHangId: nhom.id,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Gói',
      giaBan: 30000,
      giaNhap: 20000,
      hienThiOnline: false,
    });
    spAnWebId = sp2.id;

    // Tạo 2 lô FEFO cho spHienThi (tổng tồn = 6 + 6 = 12 Hộp, giá vốn = 15.000 đ/Hộp)
    const ngayHomNay = new Date();
    const hsdGan = new Date(ngayHomNay.getTime() + 25 * 86400_000);
    const hsdXa = new Date(ngayHomNay.getTime() + 120 * 86400_000);

    const lo1 = await prisma.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: spHienThiId,
        ma_lo: `LO-FEFO-1-${ts.toString().slice(-5)}`,
        han_su_dung: hsdGan,
        ngay_nhap: new Date(ngayHomNay.getTime() - 5 * 86400_000),
        so_luong_ton: 6,
        gia_von: 15000n,
        trang_thai: TrangThaiLo.CON_HAN,
        tao_boi: tkQuanLyId,
      },
    });
    loGanHanId = lo1.id;

    const lo2 = await prisma.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: spHienThiId,
        ma_lo: `LO-FEFO-2-${ts.toString().slice(-5)}`,
        han_su_dung: hsdXa,
        ngay_nhap: ngayHomNay,
        so_luong_ton: 6,
        gia_von: 15000n,
        trang_thai: TrangThaiLo.CON_HAN,
        tao_boi: tkQuanLyId,
      },
    });
    loXaHanId = lo2.id;

    // Tạo 2 khuyến mãi thật: 1 KM giảm 10% sản phẩm + 1 Voucher hóa đơn giảm 20.000 đ cho đơn từ 150.000 đ
    await prisma.khuyenMai.createMany({
      data: [
        {
          chi_nhanh_id: chiNhanhId,
          ma_km: `KMSP10-${ts.toString().slice(-4)}`,
          ten_km: 'Giảm 10% Sữa hạt KeyMart',
          loai: LoaiKhuyenMai.GIAM_PHAN_TRAM,
          don_vi_giam: DonViGiamGia.PHAN_TRAM,
          muc_giam: 10,
          loai_dieu_kien: LoaiDieuKienKhuyenMai.TAT_CA,
          gia_tri_don_toi_thieu: 0n,
          hang_hoa_id: spHienThiId,
          ngay_bd: new Date(ngayHomNay.getTime() - 86400_000),
          ngay_kt: new Date(ngayHomNay.getTime() + 10 * 86400_000),
          trang_thai: 'HIEU_LUC',
          tao_boi: tkQuanLyId,
        },
        {
          chi_nhanh_id: chiNhanhId,
          ma_km: (maKmVoucher = `KMWEB20K-${ts.toString().slice(-6)}`),
          ten_km: 'Giảm 20.000 đ cho đơn từ 150.000 đ',
          loai: LoaiKhuyenMai.GIAM_THEO_HOA_DON,
          don_vi_giam: DonViGiamGia.SO_TIEN,
          muc_giam: 20000,
          loai_dieu_kien: LoaiDieuKienKhuyenMai.DON_TOI_THIEU,
          gia_tri_don_toi_thieu: 150000n,
          ngay_bd: new Date(ngayHomNay.getTime() - 86400_000),
          ngay_kt: new Date(ngayHomNay.getTime() + 10 * 86400_000),
          trang_thai: 'HIEU_LUC',
          tao_boi: tkQuanLyId,
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('1. API Storefront công khai: ẩn sản phẩm hienThiOnline=false, tính đúng đa UOM/FEFO/khuyến mãi và TUYỆT ĐỐI KHÔNG rò rỉ giá nhập/giá vốn', async () => {
    // Đảm bảo route Controller không lặp tiền tố api/v1 (vì main.ts đã có setGlobalPrefix('api/v1'))
    expect(Reflect.getMetadata('path', StorefrontController)).toBe('storefront');
    expect(Reflect.getMetadata('path', DonHangOnlineController)).toBe('don-hang-online');

    const [cuaHang, danhMuc, dsSanPham, chiTietSp, dsKhuyenMai, tinhThu] = await Promise.all([
      banHangOnlineService.layThongTinCuaHang(maChiNhanh),
      banHangOnlineService.layDanhMucStorefront(maChiNhanh),
      banHangOnlineService.layDanhSachSanPhamStorefront({}, maChiNhanh),
      banHangOnlineService.layChiTietSanPhamStorefront(spHienThiId, maChiNhanh),
      banHangOnlineService.layKhuyenMaiStorefront(maChiNhanh),
      banHangOnlineService.tinhThuGioHangStorefront(
        {
          dong: [{ hangHoaId: spHienThiId, donViId: dvHopId, soLuong: 4 }],
          hinhThucNhan: HinhThucNhanHangOnline.GIAO_TAN_NOI,
          maKhuyenMai: maKmVoucher,
        },
        maChiNhanh,
      ),
    ]);

    expect(cuaHang.tenCuaHang).toBe('Siêu thị Mini KeyMart Quận 3');
    expect(cuaHang.phiGiaoHangCoBan).toBe(15000);
    expect(cuaHang.mienPhiGiaoTu).toBe(200000);
    expect(danhMuc[0].soSanPhamOnline).toBe(1);

    // Sản phẩm ẩn trên Web không được xuất hiện
    expect(dsSanPham.items.some((x) => x.id === spAnWebId)).toBe(false);
    await expect(
      banHangOnlineService.layChiTietSanPhamStorefront(spAnWebId, maChiNhanh),
    ).rejects.toThrow(NotFoundException);

    // Sản phẩm hiển thị có tồn = 12 Hộp (tương đương 3 Lốc 4), giá giảm 10%
    expect(chiTietSp.tonKhaDungCoSo).toBe(12);
    const hop = chiTietSp.donViList.find((d) => d.id === dvHopId)!;
    const loc4 = chiTietSp.donViList.find((d) => d.id === dvLoc4Id)!;
    expect(hop.soLuongKhaDungQuyDoi).toBe(12);
    expect(hop.giaBanGoc).toBe(25000);
    expect(hop.giaSauKhuyenMai).toBe(22500);
    expect(loc4.soLuongKhaDungQuyDoi).toBe(3);
    expect(loc4.giaSauKhuyenMai).toBe(86400);

    // Tính thử giỏ 4 Hộp: tamTinhGoc = 100.000 đ, tamTinhSauGiamDong = 90.000 đ (< 150.000 đ nên còn thiếu 50.000 đ giá gốc, phí ship 15.000 đ)
    expect(tinhThu.tamTinhGoc).toBe(100000);
    expect(tinhThu.tamTinhSauGiamDong).toBe(90000);
    expect(tinhThu.phiGiaoHang).toBe(15000);
    expect(tinhThu.tienDoKhuyenMai?.daDat).toBe(false);
    expect(tinhThu.tienDoKhuyenMai?.conThieu).toBe(50000);

    // Qua TransformInterceptor của NestJS -> quét đệ quy đảm bảo 0% rò rỉ giaNhap / giaVon / loiNhuan
    const duLieuJson = await lastValueFrom(
      transformInterceptor.intercept({} as any, {
        handle: () => of({ cuaHang, danhMuc, dsSanPham, chiTietSp, dsKhuyenMai, tinhThu }),
      }),
    );
    expect(timKhoaNhayCamTrongObject(duLieuJson)).toEqual([]);
  });

  it('2. Đặt hàng Online: bắt buộc Idempotency-Key, chống tạo trùng đơn, giữ chỗ tồn kho mềm (chặn cả Web lẫn POS khi vượt tồn)', async () => {
    await expect(
      banHangOnlineService.taoDonHangOnline(
        undefined,
        {
          hoTenNguoiNhan: 'Trần Minh Khôi',
          soDienThoai: '0901234567',
          hinhThucNhan: HinhThucNhanHangOnline.NHAN_TAI_QUAY,
          phuongThucThanhToan: PhuongThucThanhToanOnline.COD,
          dong: [{ hangHoaId: spHienThiId, donViId: dvHopId, soLuong: 2 }],
        },
        maChiNhanh,
      ),
    ).rejects.toThrow(BadRequestException);

    // Đặt Đơn #1: 1 Lốc 4 + 2 Hộp = 6 Hộp cơ sở (Nhận tại quầy -> phí giao 0 đ)
    const idemKey1 = `idem-don-1-${Date.now()}`;
    const payloadDon1 = {
      hoTenNguoiNhan: 'Trần Minh Khôi',
      soDienThoai: '+84 901 234 567',
      hinhThucNhan: HinhThucNhanHangOnline.NHAN_TAI_QUAY,
      phuongThucThanhToan: PhuongThucThanhToanOnline.COD,
      dong: [
        { hangHoaId: spHienThiId, donViId: dvLoc4Id, soLuong: 1 },
        { hangHoaId: spHienThiId, donViId: dvHopId, soLuong: 2 },
      ],
    };

    const don1Lan1 = await banHangOnlineService.taoDonHangOnline(idemKey1, payloadDon1, maChiNhanh);
    const don1Lan2 = await banHangOnlineService.taoDonHangOnline(idemKey1, payloadDon1, maChiNhanh);

    expect(don1Lan2.id).toBe(don1Lan1.id);
    expect(don1Lan1.maDon).toBe(don1Lan2.maDon);
    expect(don1Lan1.phiGiaoHang).toBe(0);
    expect(don1Lan1.soDienThoai).toBe('0901234567');

    // Tồn khả dụng trên cả Storefront lẫn Snapshot POS đều giảm từ 12 xuống 6 (12 - 6 đang giữ chỗ)
    const spSauDon1 = await banHangOnlineService.layChiTietSanPhamStorefront(
      spHienThiId,
      maChiNhanh,
    );
    expect(spSauDon1.tonKhaDungCoSo).toBe(6);

    const snapshotPos: any = await banHangService.layDanhMucPos(chiNhanhId);
    const spPos = snapshotPos.hangHoa.find((h: any) => h.id === spHienThiId)!;
    expect(Number(spPos.tonKhaDung ?? spPos.ton_kha_dung)).toBe(6);

    // Khách thứ 2 cố đặt 2 Lốc 4 (= 8 Hộp > 6 Hộp còn lại) -> bị chặn 409 KHONG_DU_TON
    await expect(
      banHangOnlineService.taoDonHangOnline(
        `idem-vuot-ton-${Date.now()}`,
        {
          hoTenNguoiNhan: 'Khách Vượt Tồn',
          soDienThoai: '0988777666',
          hinhThucNhan: HinhThucNhanHangOnline.GIAO_TAN_NOI,
          diaChiGiao: '45 Lê Lợi, Quận 1, TP.HCM',
          phuongThucThanhToan: PhuongThucThanhToanOnline.COD,
          dong: [{ hangHoaId: spHienThiId, donViId: dvLoc4Id, soLuong: 2 }],
        },
        maChiNhanh,
      ),
    ).rejects.toThrow(ConflictException);

    // Tra cứu sai SĐT bị chặn 404; đúng Mã đơn + SĐT thành công; khách tự hủy ở CHO_XAC_NHAN nhả lại đủ 12 Hộp
    await expect(
      banHangOnlineService.traCuuDonHangOnline(don1Lan1.maDon, '0999000111', maChiNhanh),
    ).rejects.toThrow(NotFoundException);

    const traCuuHopLe = await banHangOnlineService.traCuuDonHangOnline(
      don1Lan1.maDon,
      '0901234567',
      maChiNhanh,
    );
    expect(traCuuHopLe.choPhepKhachTuHuy).toBe(true);

    const sauKhiKhachHuy = await banHangOnlineService.khachTuHuyDonOnline(
      {
        maDon: don1Lan1.maDon,
        soDienThoai: '0901234567',
        lyDo: 'Đổi sang thanh toán QR',
      },
      maChiNhanh,
    );
    expect(sauKhiKhachHuy.trangThai).toBe('DA_HUY');

    const spSauHuy = await banHangOnlineService.layChiTietSanPhamStorefront(
      spHienThiId,
      maChiNhanh,
    );
    expect(spSauHuy.tonKhaDungCoSo).toBe(12);
  });

  it('3. RBAC @Quyen("don_online.xu_ly"), Webhook SePay QR tự duyệt thanh toán, Hoàn thành trừ kho FEFO 2 lô + tạo HoaDon ONLINE + tích điểm + khớp Báo cáo Doanh thu & P&L', async () => {
    // 3a. Kiểm tra Guard phân quyền trên DonHangOnlineController
    const taoCtx = (id: string, vaiTro: string, quyen: string[]) =>
      ({
        getHandler: () => DonHangOnlineController.prototype.chuyenTrangThai,
        getClass: () => DonHangOnlineController,
        switchToHttp: () => ({
          getRequest: () => ({
            user: { id, vaiTro, chiNhanhId, danhSachQuyen: quyen },
            nguoiDung: { id, vaiTro, chiNhanhId, quyen, danhSachQuyen: quyen },
            headers: {},
          }),
        }),
      }) as any;

    expect(() =>
      quyenGuard.canActivate(taoCtx(tkNhanVienId, 'NHAN_VIEN', ['kho.xem'])),
    ).toThrow(ForbiddenException);
    expect(
      quyenGuard.canActivate(taoCtx(tkNhanVienId, 'NHAN_VIEN', ['don_online.xu_ly'])),
    ).toBe(true);

    // 3b. Đặt đơn SEPAY_QR gồm 2 Lốc 4 (= 8 Hộp cơ sở)
    // Giá gốc: 2 * 96.000 = 192.000 đ; KM sản phẩm -10% => 172.800 đ;
    // Voucher KMWEB20K (>= 150.000 đ) giảm 20.000 đ => còn 152.800 đ;
    // Vì tamTinhSauGiamDong = 172.800 đ < 200.000 đ nên phí ship = 15.000 đ => Tổng thanh toán = 167.800 đ!
    const donQr = await banHangOnlineService.taoDonHangOnline(
      `idem-sepay-${Date.now()}`,
      {
        hoTenNguoiNhan: 'Lê Thu Hà',
        soDienThoai: '0912345678',
        hinhThucNhan: HinhThucNhanHangOnline.GIAO_TAN_NOI,
        diaChiGiao: '88 Hai Bà Trưng, Quận 3, TP.HCM',
        phuongThucThanhToan: PhuongThucThanhToanOnline.SEPAY_QR,
        maKhuyenMai: maKmVoucher,
        dong: [{ hangHoaId: spHienThiId, donViId: dvLoc4Id, soLuong: 2 }],
      },
      maChiNhanh,
    );

    expect(donQr.tamTinhGoc).toBe(192000);
    expect(donQr.giamGiaDong).toBe(19200);
    expect(donQr.giamGiaHoaDon).toBe(20000);
    expect(donQr.phiGiaoHang).toBe(15000);
    expect(donQr.tongThanhToan).toBe(167800);
    expect(donQr.trangThai).toBe(TrangThaiDonHangOnline.CHO_XAC_NHAN);
    expect(donQr.trangThaiThanhToan).toBe(TrangThaiThanhToanOnline.CHO_THANH_TOAN);
    expect(donQr.qrThanhToan?.noiDungCK).toBeTruthy();

    // Trước khi HOAN_THANH, lô vật lý trong kho vẫn còn nguyên 6 + 6 = 12 (chỉ giữ chỗ mềm)
    const loTruoc = await prisma.loHang.findUniqueOrThrow({ where: { id: loGanHanId } });
    expect(Number(loTruoc.so_luong_ton)).toBe(6);

    // 3c. Giả lập SePay bắn Webhook thanh toán đúng nội dung & số tiền 167.800 đ
    const kqWebhook = await thanhToanService.xuLyWebhookSepay('Apikey test', {
      id: `GD-SEPAY-${Date.now()}`,
      transferAmount: 167800,
      content: `Chuyen khoan ${donQr.qrThanhToan!.noiDungCK} thanh toan`,
    });
    expect(kqWebhook.daXuLy).toBe(true);
    expect(kqWebhook.trangThaiKhop).toBe('DA_KHOP');

    // Đơn tự động chuyển sang DA_THANH_TOAN và DANG_CHUAN_BI!
    const donSauWebhook = await banHangOnlineService.layChiTietDonQuanTri(chiNhanhId, donQr.id);
    expect(donSauWebhook.trangThaiThanhToan).toBe(TrangThaiThanhToanOnline.DA_THANH_TOAN);
    expect(donSauWebhook.trangThai).toBe(TrangThaiDonHangOnline.DANG_CHUAN_BI);

    // Khách không được tự hủy khi đơn đã thanh toán & đang chuẩn bị
    await expect(
      banHangOnlineService.khachTuHuyDonOnline(
        { maDon: donQr.maDon, soDienThoai: '0912345678' },
        maChiNhanh,
      ),
    ).rejects.toThrow(ConflictException);

    // 3d. Nhân viên chuyển DANG_CHUAN_BI -> DANG_GIAO -> HOAN_THANH
    const donDangGiao = await banHangOnlineService.chuyenTrangThaiDonQuanTri(
      chiNhanhId,
      tkNhanVienId,
      'NHAN_VIEN',
      donQr.id,
      { trangThai: TrangThaiDonHangOnline.DANG_GIAO },
    );
    expect(donDangGiao.trangThai).toBe(TrangThaiDonHangOnline.DANG_GIAO);

    const donHoanThanh = await banHangOnlineService.chuyenTrangThaiDonQuanTri(
      chiNhanhId,
      tkNhanVienId,
      'NHAN_VIEN',
      donQr.id,
      { trangThai: TrangThaiDonHangOnline.HOAN_THANH },
    );

    expect(donHoanThanh.trangThai).toBe(TrangThaiDonHangOnline.HOAN_THANH);
    expect(donHoanThanh.hoaDonId).toBeTruthy();
    expect(donHoanThanh.maHoaDon).toMatch(/^HD-WEB-/);

    // 3e. Kiểm chứng trừ kho FEFO chuẩn xác: 8 Hộp = trừ hết 6 Hộp ở lô gần hạn (còn 0) + 2 Hộp ở lô xa hạn (còn 4)
    const [loGanSau, loXaSau, hoaDonDb, khachDb] = await Promise.all([
      prisma.loHang.findUniqueOrThrow({ where: { id: loGanHanId } }),
      prisma.loHang.findUniqueOrThrow({ where: { id: loXaHanId } }),
      prisma.hoaDon.findUniqueOrThrow({
        where: { id: donHoanThanh.hoaDonId! },
        include: { thanh_toans: true },
      }),
      prisma.khachHang.findFirstOrThrow({
        where: { chi_nhanh_id: chiNhanhId, so_dien_thoai: '0912345678' },
      }),
    ]);

    expect(Number(loGanSau.so_luong_ton)).toBe(0);
    expect(Number(loXaSau.so_luong_ton)).toBe(4);
    expect(hoaDonDb.kenh_ban).toBe(KenhBanHang.ONLINE);
    expect(hoaDonDb.ca_id).toBeNull();
    expect(Number(hoaDonDb.phi_giao_hang)).toBe(15000);
    expect(Number(hoaDonDb.tong_tien)).toBe(192000);
    expect(Number(hoaDonDb.tien_giam)).toBe(39200);
    expect(Number(hoaDonDb.thanh_toans[0].so_tien)).toBe(167800);
    // 167.800 đ / 10.000 đ = +16 điểm tích lũy KeyClub
    expect(khachDb.diem_hien_co).toBe(16);

    // 3f. Kiểm chứng Báo cáo Bán hàng & Báo cáo Tài chính Lãi/Lỗ phản ánh đúng 100% đơn ONLINE
    const [bcBanHang, bcLaiLo] = await Promise.all([
      baoCaoPhanTichService.baoCaoBanHangHieuSuat(chiNhanhId, {}),
      baoCaoPhanTichService.baoCaoTaiChinhLaiLo(chiNhanhId, {}),
    ]);

    expect(bcBanHang.chiSoHoaDon.soHoaDon).toBe(1);
    expect(bcBanHang.chiSoHoaDon.doanhThuThuan).toBe(167800);
    expect(bcBanHang.chiSoHoaDon.aov).toBe(167800);

    // Doanh thu gộp = 192.000 + 15.000 ship = 207.000; Tổng giảm = 39.200; Doanh thu thuần = 167.800; Giá vốn = 8 * 15.000 = 120.000 => Lãi = 47.800
    expect(bcLaiLo.tongHop.doanhThuGop).toBe(207000);
    expect(bcLaiLo.tongHop.tongChietKhauVaVoucher).toBe(39200);
    expect(bcLaiLo.tongHop.doanhThuThuan).toBe(167800);
    expect(bcLaiLo.tongHop.giaVonHangBan).toBe(120000);
    expect(bcLaiLo.tongHop.loiNhuanTuBanHang).toBe(47800);
  });

  it('4. Integration Controller: Đặt đơn từ StorefrontController -> Hiển thị ngay ở DonHangOnlineController (@NguoiDungHienTai) & Đồng bộ trạng thái tra cứu', async () => {
    const storefrontCtrl = new StorefrontController(banHangOnlineService);
    const quanTriCtrl = new DonHangOnlineController(banHangOnlineService);

    const nguoiDungQt = {
      id: tkQuanLyId,
      chiNhanhId,
      tenDangNhap: 'ql_online_test',
      hoTen: 'Quản lý Online',
      vaiTroMa: 'QUAN_LY',
      danhSachQuyen: ['don_online.xu_ly'],
    };

    const tkTruoc = await quanTriCtrl.layThongKeNhanh(nguoiDungQt);

    // 4a. Đặt đơn mới qua StorefrontController (POST /api/v1/storefront/don-hang)
    const donMoi = await storefrontCtrl.taoDonHang(
      `IDEM-CTRL-${Date.now()}`,
      {
        hoTenNguoiNhan: 'Lê Thanh Hà',
        soDienThoai: '0987654321',
        hinhThucNhan: HinhThucNhanHangOnline.NHAN_TAI_QUAY,
        phuongThucThanhToan: PhuongThucThanhToanOnline.COD,
        dong: [{ hangHoaId: spHienThiId, donViId: dvHopId, soLuong: 1 }],
      },
      maChiNhanh,
    );

    expect(donMoi.maDon).toMatch(/^DH\d{6}-/);
    expect(donMoi.trangThai).toBe(TrangThaiDonHangOnline.CHO_XAC_NHAN);

    // 4b. Gọi ngay GET /api/v1/don-hang-online & GET /api/v1/don-hang-online/thong-ke-nhanh trên DonHangOnlineController
    const [dsQuanTri, tkSau] = await Promise.all([
      quanTriCtrl.layDanhSach(nguoiDungQt, undefined, undefined, undefined, '1', '15'),
      quanTriCtrl.layThongKeNhanh(nguoiDungQt),
    ]);

    expect(dsQuanTri.items.some((x) => x.id === donMoi.id && x.maDon === donMoi.maDon)).toBe(true);
    expect(dsQuanTri.thongKe.choXacNhan).toBe(tkTruoc.choXacNhan + 1);
    expect(tkSau.choXacNhan).toBe(tkTruoc.choXacNhan + 1);
    expect(tkSau.canXuLy).toBe(tkTruoc.canXuLy + 1);

    // 4c. Quản trị chuyển trạng thái sang DANG_CHUAN_BI -> Trang tra cứu Web thấy ngay trạng thái mới
    const daCapNhat = await quanTriCtrl.chuyenTrangThai(nguoiDungQt, donMoi.id, {
      trangThai: TrangThaiDonHangOnline.DANG_CHUAN_BI,
    });
    expect(daCapNhat.trangThai).toBe(TrangThaiDonHangOnline.DANG_CHUAN_BI);

    const traCuuWeb = await storefrontCtrl.traCuuDonHang(
      donMoi.maDon,
      '0987654321',
      maChiNhanh,
    );
    expect(traCuuWeb.id).toBe(donMoi.id);
    expect(traCuuWeb.trangThai).toBe(TrangThaiDonHangOnline.DANG_CHUAN_BI);

    // 4d. Kiểm chứng áp mã ưu đãi hóa đơn và gỡ mã có tác dụng thực tế (không tự áp lại khi maKhuyenMai trống)
    const gioCoMa = await banHangOnlineService.tinhThuGioHangStorefront(
      {
        dong: [{ hangHoaId: spHienThiId, donViId: dvLoc4Id, soLuong: 2 }],
        hinhThucNhan: HinhThucNhanHangOnline.GIAO_TAN_NOI,
        maKhuyenMai: maKmVoucher,
      },
      maChiNhanh,
    );
    expect(gioCoMa.giamGiaHoaDon).toBe(20000);
    expect(gioCoMa.khuyenMaiHoaDonApDung?.maKm).toBe(maKmVoucher);

    const gioDaGoMa = await banHangOnlineService.tinhThuGioHangStorefront(
      {
        dong: [{ hangHoaId: spHienThiId, donViId: dvLoc4Id, soLuong: 2 }],
        hinhThucNhan: HinhThucNhanHangOnline.GIAO_TAN_NOI,
      },
      maChiNhanh,
    );
    expect(gioDaGoMa.giamGiaHoaDon).toBe(0);
    expect(gioDaGoMa.khuyenMaiHoaDonApDung).toBeNull();
    expect(gioDaGoMa.tongThanhToan).toBe(gioCoMa.tongThanhToan + 20000);
  });

  it('5. Validate ngayMuonNhan theo UTC+7 (chặn ngày quá khứ) và trả đồng bộ Ngày + Khung giờ ở Web & Quản trị', async () => {
    // 5a. Chặn ngày quá khứ
    let loiQuaKhu: any = null;
    try {
      await banHangOnlineService.taoDonHangOnline(
        `idem-past-${Date.now()}`,
        {
          hoTenNguoiNhan: 'Khách Chọn Quá Khứ',
          soDienThoai: '0911222333',
          hinhThucNhan: HinhThucNhanHangOnline.NHAN_TAI_QUAY,
          ngayMuonNhan: '2020-01-01',
          khungGioNhan: 'Khung sáng (08:00 – 11:00)',
          phuongThucThanhToan: PhuongThucThanhToanOnline.COD,
          dong: [{ hangHoaId: spHienThiId, donViId: dvHopId, soLuong: 1 }],
        },
        maChiNhanh,
      );
    } catch (err) {
      loiQuaKhu = err;
    }
    expect(loiQuaKhu).not.toBeNull();
    expect(loiQuaKhu.getResponse()).toMatchObject({
      maLoi: 'NGAY_MUON_NHAN_KHONG_HOP_LE',
      thongDiep: expect.stringContaining('hôm nay'),
    });

    // 5b. Đặt hẹn hợp lệ cho ngày mai -> hiển thị đầy đủ ngayMuonNhan & khungGioNhan ở cả Web lẫn Quản trị
    const ngayMai = new Date(Date.now() + 7 * 3600 * 1000 + 86400 * 1000)
      .toISOString()
      .slice(0, 10);
    const donHen = await banHangOnlineService.taoDonHangOnline(
      `idem-future-${Date.now()}`,
      {
        hoTenNguoiNhan: 'Khách Hẹn Ngày Mai',
        soDienThoai: '0911222333',
        hinhThucNhan: HinhThucNhanHangOnline.GIAO_TAN_NOI,
        diaChiGiao: '88 Trần Hưng Đạo, Quận 1',
        ngayMuonNhan: ngayMai,
        khungGioNhan: 'Khung sáng (08:00 – 11:00)',
        phuongThucThanhToan: PhuongThucThanhToanOnline.COD,
        dong: [{ hangHoaId: spHienThiId, donViId: dvHopId, soLuong: 1 }],
      },
      maChiNhanh,
    );

    expect(donHen.ngayMuonNhan).toBe(ngayMai);
    expect(donHen.khungGioNhan).toBe('Khung sáng (08:00 – 11:00)');

    const dsQt = await banHangOnlineService.layDanhSachDonQuanTri(chiNhanhId, {
      tuKhoa: donHen.maDon,
    });
    const itemQt = dsQt.items.find((x) => x.id === donHen.id);
    expect(itemQt?.ngayMuonNhan).toBe(ngayMai);
    expect(itemQt?.khungGioNhan).toBe('Khung sáng (08:00 – 11:00)');

    const traCuu = await banHangOnlineService.layChiTietDonQuanTri(chiNhanhId, donHen.id);
    expect(traCuu.ngayMuonNhan).toBe(ngayMai);
    expect(traCuu.khungGioNhan).toBe('Khung sáng (08:00 – 11:00)');
  });
});
