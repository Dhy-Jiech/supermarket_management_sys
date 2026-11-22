import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as crypto from 'crypto';
import {
  KieuKiemKe,
  LoaiHang,
  LyDoTraHang,
  PhuongThucTT,
} from '@prisma/client';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { MuaHangService } from '../src/modules/mua-hang/mua-hang.service';
import { CaLamViecService } from '../src/modules/ca-lam-viec/ca-lam-viec.service';
import { BanHangService } from '../src/modules/ban-hang/ban-hang.service';
import { KiemKeService } from '../src/modules/kiem-ke/kiem-ke.service';
import { BaoCaoPhanTichService } from '../src/modules/bao-cao/bao-cao-phan-tich.service';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';

describe('Hệ thống Báo cáo Phân tích & Biểu đồ (4 Tab, 10 Nhóm Chỉ tiêu)', () => {
  let prisma: PrismaService;
  let danhMucService: DanhMucService;
  let khoService: KhoService;
  let muaHangService: MuaHangService;
  let caLamViecService: CaLamViecService;
  let banHangService: BanHangService;
  let kiemKeService: KiemKeService;
  let baoCaoPhanTich: BaoCaoPhanTichService;

  let chiNhanhId: string;
  let adminId: string;
  let nhomId: string;
  let ncc1Id: string;
  let ncc2Id: string;
  let hangId: string;
  let donViCoSoId: string;
  let donViThungId: string;
  let loId: string;
  let caId: string;
  let kmTamDungIds: string[] = [];

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    const realtimeGateway = new RealtimeGateway();
    danhMucService = new DanhMucService(prisma);
    khoService = new KhoService(prisma);
    muaHangService = new MuaHangService(prisma, khoService);
    caLamViecService = new CaLamViecService(prisma, realtimeGateway);
    banHangService = new BanHangService(prisma, khoService, realtimeGateway);
    kiemKeService = new KiemKeService(prisma, khoService);
    baoCaoPhanTich = new BaoCaoPhanTichService(prisma);

    const cn = await prisma.chiNhanh.findFirstOrThrow();
    chiNhanhId = cn.id;
    const ad = await prisma.taiKhoan.findUniqueOrThrow({
      where: { ten_dang_nhap: 'admin' },
    });
    adminId = ad.id;

    // Tạm tắt khuyến mãi toàn cửa hàng đang hiệu lực để tính số liệu chính xác tuyệt đối
    const dsKm = await prisma.khuyenMai.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: null,
        nhom_hang_id: null,
        trang_thai: 'HIEU_LUC',
      },
      select: { id: true },
    });
    kmTamDungIds = dsKm.map((k) => k.id);
    if (kmTamDungIds.length > 0) {
      await prisma.khuyenMai.updateMany({
        where: { id: { in: kmTamDungIds } },
        data: { trang_thai: 'TAM_DUNG' },
      });
    }

    const ts = Date.now();
    const nhom = await danhMucService.taoNhom(chiNhanhId, 'Admin', {
      maNhom: `NH-BCPT-${ts}`,
      tenNhom: `Đồ uống Phân Tích ${ts}`,
      batBuocLo: true,
      batBuocHanDung: false,
      kieuKiemKe: KieuKiemKe.CHI_TIET,
    });
    nhomId = nhom.id;

    const ncc1 = await muaHangService.taoNcc(chiNhanhId, 'Admin', {
      maNcc: `NCC1-BCPT-${ts}`,
      tenNcc: `NCC Phân Tích A ${ts}`,
    });
    const ncc2 = await muaHangService.taoNcc(chiNhanhId, 'Admin', {
      maNcc: `NCC2-BCPT-${ts}`,
      tenNcc: `NCC Phân Tích B ${ts}`,
    });
    ncc1Id = ncc1.id;
    ncc2Id = ncc2.id;

    const hang = await danhMucService.taoHangHoa(chiNhanhId, 'Admin', {
      maHang: `HH-BCPT-${ts}`,
      tenHang: `Nước Khoáng Phân Tích ${ts}`,
      nhomHangId: nhomId,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Chai',
      giaBan: 10000,
      tonToiThieu: 5,
    });
    hangId = hang.id;

    const dvCoSo = await prisma.donViQuyDoi.findFirstOrThrow({
      where: { hang_hoa_id: hangId, la_co_so: true },
    });
    donViCoSoId = dvCoSo.id;

    const dvThung = await prisma.donViQuyDoi.create({
      data: {
        hang_hoa_id: hangId,
        ma_dv: `THUNG-${ts}`,
        ten_dv: 'Thùng 12',
        he_so_quy_doi: 12,
        ma_vach: `893999${String(ts).slice(-7)}`,
        gia_ban: BigInt(115000),
        gia_nhap: BigInt(72000),
        la_co_so: false,
      },
    });
    donViThungId = dvThung.id;

    // 1. Tạo PO + Phiếu nhận từ NCC 1 (đặt 20, giao 20 trong đó có 2 lỗi -> 18 đạt, giá nhập 6.000đ/chai)
    const don1 = await muaHangService.taoDonDatHang(chiNhanhId, adminId, 'Admin', {
      nccId: ncc1Id,
      chiTietList: [
        {
          hangHoaId: hangId,
          slDat: 20,
          donGiaDuKien: 6000,
          daXemXet: true,
        },
      ],
    });
    await muaHangService.guiDonDatHang(don1.id, {
      kenhGui: 'PDF',
      xacNhanDaXemXet: true,
    });

    const pn1 = await muaHangService.taoPhieuNhanHang(
      chiNhanhId,
      adminId,
      'Admin',
      {
        donDatHangId: don1.id,
        nccId: ncc1Id,
        chiTietList: [
          {
            hangHoaId: hangId,
            slDat: 20,
            slThucNhan: 20,
            slLoi: 2,
            loaiLoi: 'HONG',
            maLo: `LO-BCPT-1-${ts}`,
          },
        ],
      },
      `IDEM-PN1-BCPT-${ts}`,
    );
    await muaHangService.chotDoiSoatPhieuNhan(chiNhanhId, pn1.id, 'Admin', {});
    const dsPn1 = await muaHangService.doiSoatPhieuNhan(pn1.id);
    await muaHangService.nhapGiaPhieuNhan(chiNhanhId, pn1.id, adminId, 'Admin', {
      chiTietList: [{ chiTietId: dsPn1.dongDoiSoat[0].chiTietId, donGia: 6000 }],
    });

    const lo1 = await prisma.loHang.findFirstOrThrow({
      where: { hang_hoa_id: hangId },
    });
    loId = lo1.id;

    // Lập phiếu trả hàng NCC thêm 1 chai lỗi
    await muaHangService.taoPhieuTraHang(chiNhanhId, 'Admin', {
      phieuNhanId: pn1.id,
      lyDo: 'Hàng móp nắp trả NCC',
      xacNhanNgay: true,
      chiTietList: [
        {
          hangHoaId: hangId,
          loHangId: loId,
          soLuong: 1,
          lyDoTra: LyDoTraHang.LOI,
          donGia: 6000,
        },
      ],
    });

    // 2. Nhập thêm từ NCC 2 với giá nhập 6.500đ/chai (10 chai) để so sánh biến động giá giữa 2 NCC
    const pn2 = await muaHangService.taoPhieuNhanHang(
      chiNhanhId,
      adminId,
      'Admin',
      {
        nccId: ncc2Id,
        chiTietList: [
          {
            hangHoaId: hangId,
            slDat: 10,
            slThucNhan: 10,
            slLoi: 0,
            maLo: `LO-BCPT-2-${ts}`,
          },
        ],
      },
      `IDEM-PN2-BCPT-${ts}`,
    );
    await muaHangService.chotDoiSoatPhieuNhan(chiNhanhId, pn2.id, 'Admin', {});
    const dsPn2 = await muaHangService.doiSoatPhieuNhan(pn2.id);
    await muaHangService.nhapGiaPhieuNhan(chiNhanhId, pn2.id, adminId, 'Admin', {
      chiTietList: [{ chiTietId: dsPn2.dongDoiSoat[0].chiTietId, donGia: 6500 }],
    });

    // 3. Mở ca (hoặc tái sử dụng ca đang mở của nhân viên) & tạo 2 hóa đơn (Tiền mặt & Chuyển khoản)
    const caDangMo = await prisma.caLamViec.findFirst({
      where: {
        chi_nhanh_id: chiNhanhId,
        nhan_vien_id: adminId,
        trang_thai: 'DANG_MO',
      },
    });
    const ca =
      caDangMo ??
      (await caLamViecService.moCa(chiNhanhId, adminId, {
        quyDauCa: 200000,
        mayId: `POS-BCPT-${ts}`,
      }));
    caId = ca.id;

    const hd1Id = crypto.randomUUID();
    await banHangService.taoHoaDon(
      chiNhanhId,
      adminId,
      'QUAN_LY',
      undefined,
      hd1Id,
      {
        id: hd1Id,
        maMay: `POS-BCPT-${ts}`,
        caId,
        dong: [
          {
            hangHoaId: hangId,
            donViId: donViCoSoId,
            soLuong: 4,
            donGia: 10000,
          },
        ],
        thanhToan: [
          {
            phuongThuc: PhuongThucTT.TIEN_MAT,
            soTien: 40000,
            tienKhachDua: 50000,
          },
        ],
      },
    );

    const hd2Id = crypto.randomUUID();
    await banHangService.taoHoaDon(
      chiNhanhId,
      adminId,
      'QUAN_LY',
      undefined,
      hd2Id,
      {
        id: hd2Id,
        maMay: `POS-BCPT-${ts}`,
        caId,
        dong: [
          {
            hangHoaId: hangId,
            donViId: donViCoSoId,
            soLuong: 6,
            donGia: 10000,
          },
        ],
        thanhToan: [
          {
            phuongThuc: PhuongThucTT.CHUYEN_KHOAN,
            soTien: 60000,
          },
        ],
      },
    );

    // 4. Tạo 1 đợt kiểm kê phát hiện thiếu 2 chai trên lô 1 (hao hụt kiểm kê)
    const kh = await kiemKeService.taoKeHoachKiemKe(chiNhanhId, adminId, 'Admin', {
      ngayBatDau: new Date().toISOString().slice(0, 10),
      nhomHangId: nhomId,
    });
    const pkk = await kiemKeService.taoPhieuKiemKe(chiNhanhId, adminId, 'Admin', {
      keHoachId: kh.id,
    });
    const dongLo1 = pkk.chi_tiet_kiem_kes.find((d) => d.lo_hang_id === loId)!;
    const slThucTeDem = Math.max(0, Number(dongLo1.ton_chot) - 2);
    await kiemKeService.capNhatDongKiemKe(chiNhanhId, pkk.id, 'Admin', [
      {
        id: dongLo1.id,
        hangHoaId: hangId,
        loHangId: loId,
        slThucTe: slThucTeDem,
        thoiGianDem: new Date(Date.now() + 50).toISOString(),
      },
    ]);
    await kiemKeService.doiSoatPhieuKiemKe(chiNhanhId, pkk.id);
  });

  afterAll(async () => {
    if (kmTamDungIds.length > 0) {
      await prisma.khuyenMai.updateMany({
        where: { id: { in: kmTamDungIds } },
        data: { trang_thai: 'HIEU_LUC' },
      });
    }
    await prisma.$disconnect();
  });

  it('1. Trường hợp biên kỳ rỗng & chia cho 0: Toàn bộ 5 báo cáo trả số 0/null an toàn, không NaN/Infinity', async () => {
    const kyRong = { tuNgay: '2099-01-01', denNgay: '2099-01-31' };

    const [tab1, tab2Po, tab2Gia, tab3, tab4] = await Promise.all([
      baoCaoPhanTich.baoCaoBanHangHieuSuat(chiNhanhId, kyRong),
      baoCaoPhanTich.baoCaoNhapHangNcc(chiNhanhId, kyRong),
      baoCaoPhanTich.baoCaoBienDongGiaNhap(chiNhanhId, {
        ...kyRong,
        hangHoaId: hangId,
      }),
      baoCaoPhanTich.baoCaoTonKhoKiemKe(chiNhanhId, kyRong),
      baoCaoPhanTich.baoCaoTaiChinhLaiLo(chiNhanhId, kyRong),
    ]);

    expect(tab1.chiSoHoaDon.soHoaDon).toBe(0);
    expect(tab1.chiSoHoaDon.aov).toBe(0);
    expect(tab1.chiSoHoaDon.upt).toBe(0);
    expect(tab1.theoPhuongThuc.every((p) => p.tyTrongPhanTram === 0)).toBe(true);
    expect(tab1.gioCaoDiem).toBeNull();
    expect(tab1.ngayCaoDiem).toBeNull();

    expect(tab2Po.tongQuanPo.tongSoDon).toBe(0);
    expect(tab2Po.tongQuanPo.giaTriTrungBinhDon).toBe(0);
    expect(tab2Po.hieuSuatNcc).toHaveLength(0);
    expect(tab2Gia.chuoiThoiGian).toHaveLength(0);

    expect(tab3.vongQuayTonKho.vongQuay).toBe(0);
    expect(tab3.vongQuayTonKho.soNgayTonKho).toBeNull();
    expect(tab3.kiemKeHaoHut.tyLeHaoHutPhanTram).toBe(0);

    expect(tab4.tongHop.doanhThuThuan).toBe(0);
    expect(tab4.tongHop.bienLoiNhuanGopPhanTram).toBe(0);
    expect(tab4.tongHop.bienLoiNhuanRongPhanTram).toBe(0);
  });

  it('2. Tab 1 (Bán hàng & Hiệu suất POS): Tính đúng AOV, UPT, PTTT, Heatmap Thứ×Giờ và Top bán chạy/chậm', async () => {
    const homNay = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    const res = await baoCaoPhanTich.baoCaoBanHangHieuSuat(chiNhanhId, {
      tuNgay: homNay,
      denNgay: homNay,
      top: '20',
      tieuChiTop: 'doanhThu',
    });

    expect(res.chiSoHoaDon.soHoaDon).toBeGreaterThanOrEqual(2);
    expect(res.chiSoHoaDon.doanhThuThuan).toBeGreaterThanOrEqual(100000);
    expect(res.chiSoHoaDon.aov).toBeGreaterThan(0);
    expect(res.chiSoHoaDon.upt).toBeGreaterThan(0);

    const tongTyTrong = res.theoPhuongThuc.reduce(
      (s, x) => s + x.tyTrongPhanTram,
      0,
    );
    expect(tongTyTrong).toBeGreaterThanOrEqual(99.5);
    expect(tongTyTrong).toBeLessThanOrEqual(100.5);

    expect(res.theoKhungGio).toHaveLength(24);
    expect(res.theoThuTrongTuan).toHaveLength(7);
    expect(res.heatmapThuGio).toHaveLength(7 * 24);
    expect(res.gioCaoDiem).not.toBeNull();
    expect(res.ngayCaoDiem).not.toBeNull();
    expect(res.topBanChay.length).toBeGreaterThan(0);
    expect(res.topBanCham.length).toBeGreaterThan(0);
  });

  it('3. Tab 2 (PO, Hiệu suất NCC có hàng lỗi trả NCC & Biến động giá nhập theo ĐVT)', async () => {
    const homNay = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    const poRes = await baoCaoPhanTich.baoCaoNhapHangNcc(chiNhanhId, {
      tuNgay: homNay,
      denNgay: homNay,
      soNgayGiaoChuan: '3',
    });

    expect(poRes.tongQuanPo.tongSoDon).toBeGreaterThanOrEqual(1);
    // 18 chai đạt chuẩn × 6.000đ = 108.000đ (hàng lỗi không tính vào giá trị chốt)
    expect(poRes.tongQuanPo.tongGiaTriPo).toBeGreaterThanOrEqual(108000);

    const ncc1Perf = poRes.hieuSuatNcc.find((n) => n.nccId === ncc1Id);
    expect(ncc1Perf).toBeDefined();
    expect(ncc1Perf!.tyLeDungHanPhanTram).toBe(100);
    // 18 chai đạt chuẩn / 20 đặt = 90%
    expect(ncc1Perf!.tyLeGiaoDuPhanTram).toBe(90);
    // 2 chai lỗi tại phiếu nhận + 1 chai trả NCC lý do LOI = 3 / 18 thực nhập đạt = 16.7%
    expect(ncc1Perf!.tongSlLoiVaTra).toBe(3);
    expect(ncc1Perf!.tyLeHangLoiPhanTram).toBe(16.7);

    // Biến động giá nhập theo Thùng 12 (hệ số 12): NCC1 = 6.000 * 12 = 72.000đ, NCC2 = 6.500 * 12 = 78.000đ
    const giaRes = await baoCaoPhanTich.baoCaoBienDongGiaNhap(chiNhanhId, {
      tuNgay: homNay,
      denNgay: homNay,
      hangHoaId: hangId,
      donViId: donViThungId,
    });

    expect(giaRes.hangHoa?.id).toBe(hangId);
    expect(giaRes.donViDangChon?.heSoQuyDoi).toBe(12);
    expect(giaRes.danhSachNcc.length).toBeGreaterThanOrEqual(2);
    const giaNcc1 = giaRes.danhSachNcc.find((n) => n.nccId === ncc1Id);
    const giaNcc2 = giaRes.danhSachNcc.find((n) => n.nccId === ncc2Id);
    expect(giaNcc1?.giaNhapGanNhat).toBe(72000);
    expect(giaNcc2?.giaNhapGanNhat).toBe(78000);
    expect(giaRes.chuoiThoiGian.length).toBeGreaterThanOrEqual(1);
  });

  it('4. Tab 3 (Vòng quay tồn kho, Số ngày tồn kho & Hao hụt kiểm kê) và Tab 4 (Tài chính Lãi/Lỗ)', async () => {
    const homNay = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

    const khoRes = await baoCaoPhanTich.baoCaoTonKhoKiemKe(chiNhanhId, {
      tuNgay: homNay,
      denNgay: homNay,
    });
    expect(khoRes.vongQuayTonKho.giaVonHangBan).toBeGreaterThanOrEqual(60000);
    expect(khoRes.vongQuayTonKho.giaTriTonBinhQuan).toBeGreaterThan(0);
    const nhomTestVq = khoRes.vongQuayTonKho.theoNhomHang.find(
      (n) => n.nhomHangId === nhomId,
    );
    expect(nhomTestVq).toBeDefined();
    expect(nhomTestVq!.vongQuay).toBeGreaterThan(0);
    expect(nhomTestVq!.soNgayTonKho).not.toBeNull();

    expect(khoRes.kiemKeHaoHut.tongDotKiemKe).toBeGreaterThanOrEqual(1);
    expect(khoRes.kiemKeHaoHut.giaTriThieu).toBeGreaterThanOrEqual(12000);
    expect(khoRes.kiemKeHaoHut.tyLeHaoHutPhanTram).toBeGreaterThan(0);

    const tcRes = await baoCaoPhanTich.baoCaoTaiChinhLaiLo(chiNhanhId, {
      tuNgay: homNay,
      denNgay: homNay,
    });
    expect(tcRes.tongHop.doanhThuGop).toBeGreaterThanOrEqual(100000);
    expect(tcRes.tongHop.giaVonHangBan).toBeGreaterThanOrEqual(60000);
    expect(tcRes.tongHop.loiNhuanRong).toBe(
      tcRes.tongHop.doanhThuThuan - tcRes.tongHop.giaVonHangBan,
    );
    expect(tcRes.tongHop.chuThichCongThuc).toContain('chiết khấu');
    expect(tcRes.xuHuongTheoNgay.length).toBeGreaterThanOrEqual(1);
  });
});

