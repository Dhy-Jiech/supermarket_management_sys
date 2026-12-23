import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  LoaiBienDongTon,
  PhuongThucTT,
  TrangThaiHoaDon,
  TrangThaiPhieu,
} from '@prisma/client';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { CaLamViecService } from '../src/modules/ca-lam-viec/ca-lam-viec.service';
import { KiemKeService } from '../src/modules/kiem-ke/kiem-ke.service';
import { KiemKeController } from '../src/modules/kiem-ke/kiem-ke.controller';
import { QuyenGuard } from '../src/common/guards/quyen.guard';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';

describe('Kiểm kê giao ca tự động & Tồn lý thuyết tại thời điểm T từ Thẻ kho', () => {
  let prisma: PrismaService;
  let khoService: KhoService;
  let danhMucService: DanhMucService;
  let caLamViecService: CaLamViecService;
  let kiemKeService: KiemKeService;

  let chiNhanhId: string;
  let quanLyId: string;
  let thuNganId: string;
  let kiemKhoId: string;
  let hangHoaId: string;
  let loHangId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    const realtimeMock = {
      phatCaChoXacNhan: () => undefined,
      phatLenhKiemKeGiaoCa: () => undefined,
      phatCanhBaoQuanLy: () => undefined,
    } as unknown as RealtimeGateway;

    khoService = new KhoService(prisma);
    danhMucService = new DanhMucService(prisma);
    caLamViecService = new CaLamViecService(prisma, realtimeMock);
    kiemKeService = new KiemKeService(prisma, khoService);

    const ts = Date.now();
    const cnRieng = await prisma.chiNhanh.create({
      data: {
        ma: `CN-KKGC-${ts.toString().slice(-6)}`,
        ten: `Chi nhánh test Kiểm kê giao ca ${ts}`,
        tao_boi: 'TEST',
      },
    });
    chiNhanhId = cnRieng.id;

    const vtQl = await prisma.vaiTro.findUniqueOrThrow({ where: { ma: 'QUAN_LY' } });
    const vtTn = await prisma.vaiTro.findUniqueOrThrow({ where: { ma: 'THU_NGAN' } });
    const vtKk = await prisma.vaiTro.findUniqueOrThrow({ where: { ma: 'KIEM_KHO' } });

    const ad = await prisma.taiKhoan.findUniqueOrThrow({ where: { ten_dang_nhap: 'admin' } });
    quanLyId = ad.id;

    const tn = await prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_tk: `TN-KKGC-${ts}`,
        ho_ten: 'Thu ngân Test Giao Ca',
        ten_dang_nhap: `tn_kkgc_${ts}`,
        mat_khau_bam: ad.mat_khau_bam,
        vai_tro_id: vtTn.id,
      },
    });
    thuNganId = tn.id;

    const kk = await prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_tk: `KK-KKGC-${ts}`,
        ho_ten: 'Kiểm kho Test Giao Ca',
        ten_dang_nhap: `kk_kkgc_${ts}`,
        mat_khau_bam: ad.mat_khau_bam,
        vai_tro_id: vtKk.id,
      },
    });
    kiemKhoId = kk.id;

    const nhom = await danhMucService.taoNhom(chiNhanhId, 'admin', {
      maNhom: `NH-KKGC-${ts}`,
      tenNhom: 'Nhóm test kiểm kê giao ca',
      batBuocLo: true,
      batBuocHanDung: true,
    });

    const hh = await danhMucService.taoHangHoa(chiNhanhId, 'admin', {
      maHang: `SP-KKGC-${ts}`,
      tenHang: 'Sữa tươi kiểm kê giao ca',
      nhomHangId: nhom.id,
      donViCoSo: 'Hộp',
      giaBan: 20000,
    });
    hangHoaId = hh.id;

    // Nhập kho 10 hộp lúc 07:00
    const lo = await prisma.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: hangHoaId,
        ma_lo: `LO-KKGC-${ts}`,
        so_luong_ton: 10,
        gia_von: 15000n,
        ngay_nhap: new Date('2026-12-03T00:00:00.000Z'), // 07:00 VN
        tao_boi: 'TEST',
      },
    });
    loHangId = lo.id;

    await prisma.bienDongTon.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        thoi_gian: new Date('2026-12-03T00:00:00.000Z'), // 07:00 VN
        lo_hang_id: loHangId,
        hang_hoa_id: hangHoaId,
        loai: LoaiBienDongTon.NHAP,
        so_luong: 10,
        ton_sau: 10,
        chung_tu_loai: 'PHIEU_NHAN_HANG',
        chung_tu_id: `PN-KKGC-${ts}`,
        tao_boi: 'TEST',
      },
    });

    // Giữ tham chiếu biến vtQl khỏi lint
    expect(vtQl.ma).toBe('QUAN_LY');
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('1 & 2. Xác định hóa đơn theo mocKetCa, tự sinh Lệnh kiểm kê giao ca, tính tồn lý thuyết tại T từ Thẻ kho và cân bằng kho chính xác', async () => {
    const ts = Date.now();
    const mayId = `POS-KKGC-${ts.toString().slice(-4)}`;
    const t0700 = new Date('2026-12-03T00:00:00.000Z'); // 07:00 VN
    const t1000 = new Date('2026-12-03T03:00:00.000Z'); // 10:00 VN (trong ca sáng)
    const t1400 = new Date('2026-12-03T07:00:00.000Z'); // 14:00 VN (Mốc kết ca sáng)
    const t1405 = new Date('2026-12-03T07:05:00.000Z'); // 14:05 VN (Thời điểm T kiểm kho đếm & hóa đơn trễ ca sáng)
    const t1410 = new Date('2026-12-03T07:10:00.000Z'); // 14:10 VN (Ca chiều bán thêm 1 hộp)
    const t1416 = new Date('2026-12-03T07:16:00.000Z'); // 14:16 VN (Mở ca chiều)
    const t2200 = new Date('2026-12-03T15:00:00.000Z'); // 22:00 VN (Mốc kết ca chiều)

    // Tạo Ca sáng (07:00 -> mốc kết ca 14:00)
    const caSang = await prisma.caLamViec.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_ca: `CA-SANG-${ts}`,
        nhan_vien_id: thuNganId,
        may_id: mayId,
        thoi_gian_mo: t0700,
        moc_ket_ca: t1400,
        quy_dau_ca: 500000n,
      },
    });

    // Hóa đơn 1 lúc 10:00 (trong ca sáng): bán 5 hộp -> 100.000đ tiền mặt
    const hdSang = await prisma.hoaDon.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_hd: `HD-SANG-${ts}`,
        thoi_gian: t1000,
        nguoi_ban_id: thuNganId,
        ca_id: caSang.id,
        may_id: mayId,
        tong_tien: 100000n,
        trang_thai: TrangThaiHoaDon.DA_THANH_TOAN,
        thanh_toans: {
          create: {
            phuong_thuc: PhuongThucTT.TIEN_MAT,
            so_tien: 100000n,
            trang_thai: 'THANH_CONG',
          },
        },
      },
    });
    await prisma.bienDongTon.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        thoi_gian: t1000,
        lo_hang_id: loHangId,
        hang_hoa_id: hangHoaId,
        loai: LoaiBienDongTon.BAN,
        so_luong: -5,
        ton_sau: 5,
        chung_tu_loai: 'HOA_DON',
        chung_tu_id: hdSang.id,
        tao_boi: 'TEST',
      },
    });

    // Hóa đơn 2 lúc 14:05 (SAU mocKetCa = 14:00, nhưng gán ca_id = caSang vì thu ngân chưa kịp bấm kết ca)
    const hdTre = await prisma.hoaDon.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_hd: `HD-TRE-${ts}`,
        thoi_gian: t1405,
        nguoi_ban_id: thuNganId,
        ca_id: caSang.id,
        may_id: mayId,
        tong_tien: 20000n,
        trang_thai: TrangThaiHoaDon.DA_THANH_TOAN,
        thanh_toans: {
          create: {
            phuong_thuc: PhuongThucTT.TIEN_MAT,
            so_tien: 20000n,
            trang_thai: 'THANH_CONG',
          },
        },
      },
    });

    // Ca sáng bấm Kết ca muộn (hiện tại > 14:00), với mocKetCa = 14:00
    // Quỹ 500k + Doanh thu ca sáng 100k = 600k (KHÔNG tính 20k của hdTre lúc 14:05!)
    const kqKetCaSang = await caLamViecService.ketCa(
      chiNhanhId,
      thuNganId,
      'THU_NGAN',
      caSang.id,
      {
        tienDem: 600000,
        mocKetCa: t1400.toISOString(),
      },
    );

    expect(kqKetCaSang.doanhThuTienMat).toBe(100000);
    expect(kqKetCaSang.chenhLech).toBe(0);
    expect(kqKetCaSang.lenhKiemKeGiaoCa).not.toBeNull();
    expect(kqKetCaSang.lenhKiemKeGiaoCa!.soMatHang).toBe(1);
    expect(kqKetCaSang.lenhKiemKeGiaoCa!.trangThai).toBe(TrangThaiPhieu.CHO_KIEM_DEM);

    // Mở Ca chiều lúc 14:16 -> Hóa đơn 14:05 phải tự động thuộc Ca chiều!
    const caChieu = await prisma.caLamViec.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_ca: `CA-CHIEU-${ts}`,
        nhan_vien_id: thuNganId,
        may_id: mayId,
        thoi_gian_mo: t1416,
        moc_ket_ca: t2200,
        quy_dau_ca: 500000n,
      },
    });
    const hoaDonCaSang = await caLamViecService.layHoaDonThuocCa(chiNhanhId, caSang.id);
    const hoaDonCaChieu = await caLamViecService.layHoaDonThuocCa(chiNhanhId, caChieu.id);
    expect(hoaDonCaSang.map((h) => h.id)).toContain(hdSang.id);
    expect(hoaDonCaSang.map((h) => h.id)).not.toContain(hdTre.id);
    expect(hoaDonCaChieu.map((h) => h.id)).toContain(hdTre.id);

    // Ca chiều bán thêm 1 hộp lúc 14:10 -> Thẻ kho có biến động -1 tại 14:10, tồn lô hiện tại = 4
    await prisma.bienDongTon.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        thoi_gian: t1410,
        lo_hang_id: loHangId,
        hang_hoa_id: hangHoaId,
        loai: LoaiBienDongTon.BAN,
        so_luong: -1,
        ton_sau: 4,
        chung_tu_loai: 'HOA_DON',
        chung_tu_id: `HD-CHIEU-${ts}`,
        tao_boi: 'TEST',
      },
    });
    await prisma.loHang.update({
      where: { id: loHangId },
      data: { so_luong_ton: 4 },
    });

    // Kiểm tra trực tiếp hàm dùng chung tinhTonLyThuyetTaiThoiDiem từ Thẻ kho:
    // Tại T = 14:05 -> chỉ tính biến động <= 14:05 (+10 lúc 07:00, -5 lúc 10:00) = 5 (KHÔNG dính -1 lúc 14:10)
    const tonTai1405 = await khoService.tinhTonLyThuyetTaiThoiDiem(
      chiNhanhId,
      hangHoaId,
      loHangId,
      t1405,
    );
    expect(tonTai1405).toBe(5);

    // Kiểm kho lấy chi tiết Lệnh kiểm kê giao ca & ghi nhận đếm lúc T = 14:05 thực tế còn 3 hộp
    const phieuId = kqKetCaSang.lenhKiemKeGiaoCa!.id;
    const chiTietTruoc = await kiemKeService.layChiTietPhieuKiemKe(chiNhanhId, phieuId);
    expect(chiTietTruoc.loaiPhieu).toBe('GIAO_CA');
    expect(chiTietTruoc.chi_tiet_kiem_kes).toHaveLength(1);
    const dongId = chiTietTruoc.chi_tiet_kiem_kes[0].id;
    expect(chiTietTruoc.chi_tiet_kiem_kes[0].soLuongBanTrongCa).toBe(5);
    expect(chiTietTruoc.chi_tiet_kiem_kes[0].daDem).toBe(false);

    const kqDem = await kiemKeService.ghiNhanDemDong(
      chiNhanhId,
      phieuId,
      dongId,
      'Kiểm kho Test Giao Ca',
      {
        slThucTe: 3,
        thoiDiemDem: t1405.toISOString(),
        ghiChu: 'Thiếu 2 hộp trên kệ',
      },
    );

    expect(kqDem.dong.tonLyThuyetTaiThoiDiem).toBe(5);
    expect(kqDem.dong.soLuongThucTeDem).toBe(3);
    expect(kqDem.dong.chenhLech).toBe(-2);
    expect(kqDem.tienDo.soDongDaDem).toBe(1);
    expect(kqDem.tienDo.soDongChenhLech).toBe(1);

    // Kiểm kho bấm Gửi duyệt -> chuyển CHO_DUYET
    const phieuChoDuyet = await kiemKeService.guiDuyetPhieuKiemKe(
      chiNhanhId,
      phieuId,
      kiemKhoId,
      'Kiểm kho Test Giao Ca',
    );
    expect(phieuChoDuyet.trang_thai).toBe(TrangThaiPhieu.CHO_DUYET);

    // Quản lý bấm Duyệt & Cân bằng kho -> ghi bút toán -2 vào Thẻ kho, tồn cuối cùng = 10 - 5 - 1 - 2 = 2
    const kqCanBang = await kiemKeService.canBangKhoTuPhieuKiemKe(
      chiNhanhId,
      phieuId,
      quanLyId,
      'Quản lý Hệ thống',
      { lyDo: 'Duyệt cân bằng chênh lệch ca sáng' },
    );
    expect(kqCanBang.phieuKiemKe.trang_thai).toBe(TrangThaiPhieu.HOAN_TAT);

    const loSauCanBang = await prisma.loHang.findUniqueOrThrow({ where: { id: loHangId } });
    expect(Number(loSauCanBang.so_luong_ton)).toBe(2);
  });

  it('3. Phân quyền: THU_NGAN bị chặn (403) kiểm đếm, KIEM_KHO được kiểm đếm & gửi duyệt nhưng bị chặn (403) duyệt cân bằng kho, QUAN_LY toàn quyền', async () => {
    const guard = new QuyenGuard(new Reflector(), {} as any);
    const runGuard = async (methodName: string, vaiTroMa: string, danhSachQuyen: string[]) => {
      const handler = (KiemKeController.prototype as any)[methodName];
      const ctx = {
        getHandler: () => handler,
        getClass: () => KiemKeController,
        switchToHttp: () => ({
          getRequest: () => ({
            nguoiDung: { id: 'u', chiNhanhId: 'cn', vaiTroMa, danhSachQuyen },
            headers: {},
          }),
        }),
      } as any;
      return guard.canActivate(ctx);
    };

    const qThuNgan = ['ban_hang.ban', 'ban_hang.tich_diem', 'gia.giam_tay'];
    const qKiemKho = ['kiem_ke.thuc_hien', 'kho.xem', 'nhan_hang.ghi', 'don_online.xu_ly'];
    const qQuanLy = ['kiem_ke.thuc_hien', 'kho.duyet'];

    await expect(runGuard('ghiNhanDemDong', 'THU_NGAN', qThuNgan)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(runGuard('guiDuyetPhieuKiemKe', 'THU_NGAN', qThuNgan)).rejects.toThrow(
      ForbiddenException,
    );

    await expect(runGuard('ghiNhanDemDong', 'KIEM_KHO', qKiemKho)).resolves.toBe(true);
    await expect(runGuard('guiDuyetPhieuKiemKe', 'KIEM_KHO', qKiemKho)).resolves.toBe(true);
    await expect(
      runGuard('canBangKhoTuPhieuKiemKe', 'KIEM_KHO', qKiemKho),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      runGuard('canBangKhoTuPhieuKiemKe', 'QUAN_LY', qQuanLy),
    ).resolves.toBe(true);
  });

  it('4. Điều chỉnh tồn theo từng Lô FEFO độc lập: tìm lô theo mã vạch (gồm cả lô tồn = 0), cân lại Lô cũ 0->5 & Lô mới 20->15', async () => {
    const suf = Date.now().toString().slice(-6);
    const maVachTest = `893999${suf}`;
    const nhom = await prisma.nhomHang.findFirstOrThrow({
      where: { chi_nhanh_id: chiNhanhId },
    });
    const hh = await prisma.hangHoa.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        nhom_hang_id: nhom.id,
        ma_hang: `SP-DCLO-${suf}`,
        ma_vach: maVachTest,
        ten_hang: `Sữa lệch lô FEFO ${suf}`,
        ten_khong_dau: `sua lech lo fefo ${suf}`,
        don_vi_co_so: 'Hộp',
        tao_boi: 'TEST',
      },
    });

    // Lô A (hạn gần hơn) đã bị FEFO trừ về 0; Lô B (hạn xa hơn) còn 20
    const loA = await prisma.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: hh.id,
        ma_lo: `LO-A-${suf}`,
        so_luong_ton: 0,
        gia_von: 10000n,
        han_su_dung: new Date('2026-12-10T00:00:00.000Z'),
        trang_thai: 'CAN_DATE_1',
        tao_boi: 'TEST',
      },
    });
    const loB = await prisma.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: hh.id,
        ma_lo: `LO-B-${suf}`,
        so_luong_ton: 20,
        gia_von: 10000n,
        han_su_dung: new Date('2027-06-10T00:00:00.000Z'),
        trang_thai: 'CON_HAN',
        tao_boi: 'TEST',
      },
    });

    // Tìm theo mã vạch với chiConTon=false -> phải trả về cả Lô A (0) và Lô B (20)
    const dsLoTim = await khoService.layDanhSachLoHang(
      chiNhanhId,
      undefined,
      undefined,
      false,
      maVachTest,
    );
    expect(dsLoTim.map((l) => l.id)).toContain(loA.id);
    expect(dsLoTim.map((l) => l.id)).toContain(loB.id);

    // Lập phiếu điều chỉnh theo lô độc lập (không cần phieuKiemKeId): Lô A = 5, Lô B = 15
    const pdc = await kiemKeService.taoPhieuDieuChinh(
      chiNhanhId,
      quanLyId,
      'Quản lý',
      {
        lyDo: 'Khách lấy lệch lô FEFO trên kệ',
        dong: [
          { hangHoaId: hh.id, loHangId: loA.id, slThucTe: 5 },
          { hangHoaId: hh.id, loHangId: loB.id, slThucTe: 15 },
        ],
      },
      `PDC-TEST-${suf}`,
    );
    expect(pdc.trang_thai).toBe(TrangThaiPhieu.CHO_DUYET);

    // Quản lý duyệt cân bằng kho ngay
    await kiemKeService.duyetPhieuDieuChinh(chiNhanhId, pdc.id, quanLyId, 'Quản lý');

    const loASau = await prisma.loHang.findUniqueOrThrow({ where: { id: loA.id } });
    const loBSau = await prisma.loHang.findUniqueOrThrow({ where: { id: loB.id } });
    expect(Number(loASau.so_luong_ton)).toBe(5);
    expect(Number(loBSau.so_luong_ton)).toBe(15);
  });
});

