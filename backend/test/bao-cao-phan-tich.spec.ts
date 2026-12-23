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
import { BaoCaoService } from '../src/modules/bao-cao/bao-cao.service';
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
    expect(tab1.ngayCaoDiem).toBeNull();

    expect(tab2Po.tongQuanPo.tongSoDon).toBe(0);
    expect(tab2Po.tongQuanPo.giaTriTrungBinhDon).toBe(0);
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

    expect(res.theoThuTrongTuan).toHaveLength(7);
    expect(res.ngayCaoDiem).not.toBeNull();
    expect(res.topBanChay.length).toBeGreaterThan(0);
    expect(res.topBanCham.length).toBeGreaterThan(0);
  });

  it('3. Tab 2 (PO & Biến động giá nhập theo ĐVT)', async () => {
    const homNay = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    const poRes = await baoCaoPhanTich.baoCaoNhapHangNcc(chiNhanhId, {
      tuNgay: homNay,
      denNgay: homNay,
    });

    expect(poRes.tongQuanPo.tongSoDon).toBeGreaterThanOrEqual(1);
    // 18 chai đạt chuẩn × 6.000đ = 108.000đ (hàng lỗi không tính vào giá trị chốt)
    expect(poRes.tongQuanPo.tongGiaTriPo).toBeGreaterThanOrEqual(108000);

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
    expect(tcRes.tongHop.loiNhuanTuBanHang).toBe(
      tcRes.tongHop.doanhThuThuan - tcRes.tongHop.giaVonHangBan,
    );
    expect(tcRes.tongHop.haoHutKiemKe).toBeGreaterThanOrEqual(12000);
    expect(tcRes.tongHop.tongThatThoat).toBe(
      tcRes.tongHop.thatThoatQuyKetCa + tcRes.tongHop.tongHaoHutKho,
    );
    expect(tcRes.tongHop.loiNhuanRong).toBe(
      tcRes.tongHop.loiNhuanTuBanHang - tcRes.tongHop.tongThatThoat,
    );
    expect(tcRes.tongHop.chuThichCongThuc).toContain('Thất thoát quỹ kết ca');
    expect(tcRes.xuHuongTheoNgay.length).toBeGreaterThanOrEqual(1);
    expect(tcRes.danhSachKhoanThatThoat.length).toBeGreaterThanOrEqual(1);
  });

  it('5. Tab 4 P&L bóc tách chính xác Thất thoát quỹ kết ca (chờ xử lý vs xác nhận vs Đã tìm đủ = 0đ), Tiền thừa đối soát (không cộng ảo LN) & Hủy hàng kho', async () => {
    const ts = Date.now();
    const cnRieng = await prisma.chiNhanh.create({
      data: {
        ma: `CN-PL-${ts.toString().slice(-6)}`,
        ten: `Chi nhánh test P&L ${ts}`,
        tao_boi: 'test',
      },
    });
    const qlMau = await prisma.taiKhoan.findUniqueOrThrow({
      where: { ten_dang_nhap: 'admin' },
    });
    const nv1 = await prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: cnRieng.id,
        ma_tk: `NV1-PL-${ts.toString().slice(-6)}`,
        ho_ten: 'Thu ngân P&L 1',
        ten_dang_nhap: `pl_nv1_${ts}`,
        mat_khau_bam: qlMau.mat_khau_bam,
        vai_tro_id: qlMau.vai_tro_id,
      },
    });
    const nv2 = await prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: cnRieng.id,
        ma_tk: `NV2-PL-${ts.toString().slice(-6)}`,
        ho_ten: 'Thu ngân P&L 2',
        ten_dang_nhap: `pl_nv2_${ts}`,
        mat_khau_bam: qlMau.mat_khau_bam,
        vai_tro_id: qlMau.vai_tro_id,
      },
    });

    const nhom = await danhMucService.taoNhom(cnRieng.id, 'Admin', {
      maNhom: `NH-PL-${ts.toString().slice(-6)}`,
      tenNhom: `Nhóm P&L ${ts}`,
      batBuocLo: true,
      batBuocHanDung: false,
      kieuKiemKe: KieuKiemKe.CHI_TIET,
    });
    const sp = await danhMucService.taoHangHoa(cnRieng.id, 'Admin', {
      maHang: `SP-PL-${ts.toString().slice(-6)}`,
      tenHang: `Sữa hộp P&L ${ts}`,
      nhomHangId: nhom.id,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Hộp',
      giaBan: 20000,
      tonToiThieu: 2,
    });
    const dv = await prisma.donViQuyDoi.findFirstOrThrow({
      where: { hang_hoa_id: sp.id, la_co_so: true },
    });
    const lo = await prisma.loHang.create({
      data: {
        chi_nhanh_id: cnRieng.id,
        hang_hoa_id: sp.id,
        ma_lo: `LO-PL-${ts}`,
        so_luong_ton: 30,
        gia_von: BigInt(12000),
        trang_thai: 'CON_HAN',
        tao_boi: 'test',
      },
    });

    // Ca 1: Bán 5 hộp = 100.000đ (giá vốn 60.000đ -> LN bán hàng = 40.000đ), kết ca thiếu 15.000đ (đang CHUA_XU_LY)
    const ca1 = await caLamViecService.moCa(cnRieng.id, nv1.id, {
      quyDauCa: 500000,
      mayId: 'POS-PL-01',
    });
    const hdId = crypto.randomUUID();
    await banHangService.taoHoaDon(cnRieng.id, nv1.id, 'QUAN_LY', undefined, hdId, {
      id: hdId,
      caId: ca1.id,
      maMay: 'POS-PL-01',
      dong: [{ hangHoaId: sp.id, donViId: dv.id, soLuong: 5, donGia: 20000 }],
      thanhToan: [{ phuongThuc: PhuongThucTT.TIEN_MAT, soTien: 100000, tienKhachDua: 100000 }],
    });
    // Dự kiến tiền mặt = 600.000đ, đếm được 585.000đ -> thiếu 15.000đ
    await caLamViecService.ketCa(cnRieng.id, nv1.id, 'QUAN_LY', ca1.id, {
      tienDem: { tienMat: 585000 },
      lyDoChenhLech: 'Thối nhầm tiền lẻ',
    });

    // Ca 2: Đếm thừa 10.000đ (500.000 -> 510.000) -> Tiền thừa chỉ hiện đối soát, KHÔNG cộng ảo vào Lợi nhuận!
    const ca2 = await caLamViecService.moCa(cnRieng.id, nv2.id, {
      quyDauCa: 500000,
      mayId: 'POS-PL-02',
    });
    await caLamViecService.ketCa(cnRieng.id, nv2.id, 'QUAN_LY', ca2.id, {
      tienDem: { tienMat: 510000 },
      lyDoChenhLech: 'Khách không lấy tiền lẻ thối',
    });

    // Phiếu hủy hàng hoàn tất: hủy 1 hộp hỏng (chi phí hao hụt = 12.000đ)
    await prisma.phieuHuyHang.create({
      data: {
        chi_nhanh_id: cnRieng.id,
        ma_phieu: `PHH-PL-${ts.toString().slice(-6)}`,
        nguoi_lap_id: nv1.id,
        ly_do: 'Vỡ hộp trên kệ',
        chi_phi_hao_hut: BigInt(12000),
        trang_thai: 'HOAN_TAT',
        tao_boi: 'Thu ngân P&L 1',
        chi_tiet_huy_hangs: {
          create: {
            lo_hang_id: lo.id,
            so_luong: 1,
            ly_do_chi_tiet: 'LOI',
          },
        },
      },
    });

    const homNay = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    const bcTruoc = await baoCaoPhanTich.baoCaoTaiChinhLaiLo(cnRieng.id, {
      tuNgay: homNay,
      denNgay: homNay,
    });

    expect(bcTruoc.tongHop.doanhThuThuan).toBe(100000);
    expect(bcTruoc.tongHop.giaVonHangBan).toBe(60000);
    expect(bcTruoc.tongHop.loiNhuanTuBanHang).toBe(40000);
    expect(bcTruoc.tongHop.thatThoatQuyKetCa).toBe(15000);
    expect(bcTruoc.tongHop.thatThoatQuyChoXuLy).toBe(15000);
    expect(bcTruoc.tongHop.thatThoatQuyDaXacNhan).toBe(0);
    expect(bcTruoc.tongHop.tienThuaQuyDoiSoat).toBe(10000); // Hiển thị riêng, không cộng vào LN
    expect(bcTruoc.tongHop.chiPhiHuyHang).toBe(12000);
    expect(bcTruoc.tongHop.tongThatThoat).toBe(27000); // 15.000 + 12.000
    expect(bcTruoc.tongHop.loiNhuanRong).toBe(13000); // 40.000 - 27.000

    // Khi Quản lý bấm "Đã tìm đủ tiền" (DA_TIM_DU) cho Ca 1 -> Thất thoát quỹ tự về 0đ, LN ròng tăng lại lên 28.000đ!
    await caLamViecService.xuLyChenhLech(cnRieng.id, nv1.id, ca1.id, {
      trangThaiXuLyChenhLech: 'DA_TIM_DU' as any,
      ghiChuXuLyChenhLech: 'Đã tìm thấy tờ 10k + 5k kẹt dưới khay',
    });

    const bcSauTimDu = await baoCaoPhanTich.baoCaoTaiChinhLaiLo(cnRieng.id, {
      tuNgay: homNay,
      denNgay: homNay,
    });
    expect(bcSauTimDu.tongHop.thatThoatQuyKetCa).toBe(0);
    expect(bcSauTimDu.tongHop.tongThatThoat).toBe(12000); // Chỉ còn hủy hàng 12.000đ
    expect(bcSauTimDu.tongHop.loiNhuanRong).toBe(28000);
  });

  it('6. BaoCaoService.baoCaoKho trả về phanBoSanPhamTheoDanhMuc và phanBoTonKho chính xác cho trang Tổng quan', async () => {
    const baoCaoService = new BaoCaoService(prisma);
    const kq = await baoCaoService.baoCaoKho(chiNhanhId, 'Admin', {});

    expect(kq.tongSoSanPham).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(kq.phanBoSanPhamTheoDanhMuc)).toBe(true);
    expect(Array.isArray(kq.phanBoTonKho)).toBe(true);

    // Tổng số sản phẩm các danh mục phải bằng tongSoSanPham
    const tongSpTheoNhom = kq.phanBoSanPhamTheoDanhMuc.reduce(
      (acc, i) => acc + i.soLuongSanPham,
      0,
    );
    expect(tongSpTheoNhom).toBe(kq.tongSoSanPham);

    // Tỷ lệ phần trăm từng danh mục hợp lệ trong [0, 100]
    for (const item of kq.phanBoSanPhamTheoDanhMuc) {
      expect(item.tenDanhMuc.length).toBeGreaterThan(0);
      expect(item.tyLePhanTram).toBeGreaterThanOrEqual(0);
      expect(item.tyLePhanTram).toBeLessThanOrEqual(100);
    }

    // Tổng giá trị tồn theo danh mục phải khớp 100% tongGiaTriTon và là số nguyên đồng
    const tongGiaTriTheoNhom = kq.phanBoTonKho.reduce(
      (acc, i) => acc + i.giaTriTon,
      0,
    );
    expect(tongGiaTriTheoNhom).toBe(kq.tongGiaTriTon);
    for (const ton of kq.phanBoTonKho) {
      expect(Number.isInteger(ton.giaTriTon)).toBe(true);
      expect(ton.soLuongTon).toBeGreaterThanOrEqual(0);
      expect(ton.soLoCanDate).toBeGreaterThanOrEqual(0);
      expect(ton.soLoHetHan).toBeGreaterThanOrEqual(0);
    }

    // Kiểm tra nhóm hàng vừa tạo trong test xuất hiện trong cả 2 mảng
    const nhomSp = kq.phanBoSanPhamTheoDanhMuc.find((i) => i.nhomHangId === nhomId);
    expect(nhomSp).toBeDefined();
    expect(nhomSp!.soLuongSanPham).toBeGreaterThanOrEqual(1);

    const nhomTon = kq.phanBoTonKho.find((i) => i.nhomHangId === nhomId);
    expect(nhomTon).toBeDefined();
    expect(nhomTon!.giaTriTon).toBeGreaterThan(0);
  });

  it('7. BaoCaoPhanTichService.baoCaoBanHangHieuSuat trả về topBanCham và topKhuyenMai chuẩn theo bộ lọc ngày', async () => {
    const homNay = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    const tsKm = Date.now();

    const km = await prisma.khuyenMai.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_km: `KM-TQ-${tsKm}`,
        ten_km: `Giảm giá tổng quan ${tsKm}`,
        loai: 'GIAM_SO_TIEN',
        don_vi_giam: 'SO_TIEN',
        muc_giam: 2000,
        ngay_bd: new Date(Date.now() - 86400_000),
        ngay_kt: new Date(Date.now() + 86400_000),
        trang_thai: 'HIEU_LUC',
      },
    });

    const hdKm = await prisma.hoaDon.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_hd: `HD-KM-TQ-${tsKm}`,
        thoi_gian: new Date(),
        nguoi_ban_id: adminId,
        may_id: 'POS-TQ',
        tong_tien: 20000n,
        tien_giam: 4000n,
        trang_thai: 'DA_THANH_TOAN',
        chi_tiet_hoa_dons: {
          create: {
            hang_hoa_id: hangId,
            don_vi_id: donViCoSoId,
            so_luong: 2,
            don_gia: 10000n,
            thanh_tien: 16000n,
            khuyen_mai_id: km.id,
          },
        },
        thanh_toans: {
          create: {
            phuong_thuc: PhuongThucTT.TIEN_MAT,
            so_tien: 16000n,
          },
        },
      },
    });

    const bc = await baoCaoPhanTich.baoCaoBanHangHieuSuat(chiNhanhId, {
      tuNgay: homNay,
      denNgay: homNay,
      top: '5',
      tieuChiTop: 'doanhThu',
    });

    expect(Array.isArray(bc.topBanCham)).toBe(true);
    expect(bc.topBanCham.length).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(bc.topKhuyenMai)).toBe(true);

    const kmItem = (bc.topKhuyenMai || []).find((i) => i.khuyenMaiId === km.id);
    expect(kmItem).toBeDefined();
    expect(kmItem!.soLuotDung).toBe(1);
    expect(kmItem!.soHoaDon).toBe(1);
    expect(kmItem!.tongTienGiam).toBe(4000);

    // Dọn bản ghi test
    await prisma.hoaDon.delete({ where: { id: hdKm.id } });
    await prisma.khuyenMai.delete({ where: { id: km.id } });
  });
});

