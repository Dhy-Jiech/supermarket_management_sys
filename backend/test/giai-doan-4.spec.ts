import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as crypto from 'crypto';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { MuaHangService } from '../src/modules/mua-hang/mua-hang.service';
import { CaLamViecService } from '../src/modules/ca-lam-viec/ca-lam-viec.service';
import { BanHangService } from '../src/modules/ban-hang/ban-hang.service';
import { KiemKeService } from '../src/modules/kiem-ke/kiem-ke.service';
import { BaoCaoService } from '../src/modules/bao-cao/bao-cao.service';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';
import {
  KieuKiemKe,
  LoaiHang,
  LyDoChiTietHuyHang,
  PhuongThucTT,
  TrangThaiLo,
  TrangThaiPhieu,
} from '@prisma/client';

describe('Giai đoạn 4: Kiểm Kê Cuốn Chiếu, Điều Chỉnh Tồn, Hủy Hàng, Soát Hạn Kệ QT-13 & Báo Cáo (FR-KK-01..07, FR-KHO-07..08, FR-BC-01..06, CQ-04, CQ-05)', () => {
  let prisma: PrismaService;
  let danhMucService: DanhMucService;
  let khoService: KhoService;
  let muaHangService: MuaHangService;
  let caLamViecService: CaLamViecService;
  let banHangService: BanHangService;
  let kiemKeService: KiemKeService;
  let baoCaoService: BaoCaoService;

  let chiNhanhId: string;
  let adminId: string;
  let nhanVienId: string;
  let nhomId: string;
  let nccId: string;
  let hangSuaId: string;
  let donViSuaId: string;
  let loSuaId: string;
  let caId: string;
  let kmToanChTamDungIds: string[] = [];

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
    baoCaoService = new BaoCaoService(prisma);

    const cn = await prisma.chiNhanh.findFirst();
    chiNhanhId = cn!.id;

    const ad = await prisma.taiKhoan.findUnique({
      where: { ten_dang_nhap: 'admin' },
    });
    adminId = ad!.id;

    const vaiTroNv = await prisma.vaiTro.findUnique({
      where: { ma: 'NHAN_VIEN' },
    });
    const nv = await prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_tk: `NV-GD4-${Date.now()}`,
        ten_dang_nhap: `nv_gd4_${Date.now()}`,
        ho_ten: 'Nhân Viên Kiểm Kê GĐ4',
        mat_khau_bam: 'hash_test',
        vai_tro_id: vaiTroNv!.id,
      },
    });
    nhanVienId = nv.id;

    // Tạo nhóm hàng yêu cầu kiểm kê CHI_TIET
    const nhom = await danhMucService.taoNhom(chiNhanhId, 'Admin', {
      maNhom: `NH-GD4-${Date.now()}`,
      tenNhom: 'Sữa & Chế phẩm sữa GĐ4',
      batBuocLo: true,
      batBuocHanDung: true,
      kieuKiemKe: KieuKiemKe.CHI_TIET,
      chuKyKiemKe: 7,
    });
    nhomId = nhom.id;

    // Tạo NCC
    const ncc = await muaHangService.taoNcc(chiNhanhId, 'Admin', {
      maNcc: `NCC-GD4-${Date.now()}`,
      tenNcc: 'Công ty Sữa Việt Nam GĐ4',
    });
    nccId = ncc.id;

    // Tạo hàng hóa Sữa tươi (giá bán 35.000đ, giá nhập 22.000đ)
    const ts = Date.now();
    const hang = await danhMucService.taoHangHoa(chiNhanhId, 'Admin', {
      maHang: `HH-SUA-GD4-${ts}`,
      tenHang: `Sữa tươi tiệt trùng 1L GĐ4 ${ts}`,
      nhomHangId: nhomId,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Hộp',
      giaBan: 35000,
      tonToiThieu: 10,
    });
    hangSuaId = hang.id;
    const dvCoSo = await prisma.donViQuyDoi.findFirstOrThrow({
      where: { hang_hoa_id: hang.id, la_co_so: true },
    });
    donViSuaId = dvCoSo.id;

    // Nhập kho 50 hộp vào lô LO-SUA-GD4-01
    const hsd = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
    const pnGd4 = await muaHangService.taoPhieuNhanHang(
      chiNhanhId,
      adminId,
      'Admin',
      {
        nccId,
        chiTietList: [
          {
            hangHoaId: hangSuaId,
            slThucNhan: 50,
            slLoi: 0,
            maLo: `LO-SUA-GD4-${ts}`,
            hanSuDung: hsd,
            mucCanhBao1: 7,
            mucCanhBao2: 30,
          },
        ],
      },
      `IDEM-PN-GD4-${ts}`,
    );
    await muaHangService.chotDoiSoatPhieuNhan(chiNhanhId, pnGd4.id, 'Admin', {});
    const dsGd4 = await muaHangService.doiSoatPhieuNhan(pnGd4.id);
    await muaHangService.nhapGiaPhieuNhan(chiNhanhId, pnGd4.id, adminId, 'Admin', {
      chiTietList: [{ chiTietId: dsGd4.dongDoiSoat[0].chiTietId, donGia: 22000 }],
    });
    const loHang = await prisma.loHang.findFirstOrThrow({
      where: { hang_hoa_id: hangSuaId },
    });
    loSuaId = loHang.id;

    // Mở ca làm việc cho nhân viên để bán hàng song song lúc kiểm kê
    const ca = await caLamViecService.moCa(chiNhanhId, nhanVienId, {
      quyDauCa: 500000,
      mayId: 'POS-GD4-01',
    });
    caId = ca.id;

    const dsKmToanCh = await prisma.khuyenMai.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: null,
        nhom_hang_id: null,
        trang_thai: 'HIEU_LUC',
      },
      select: { id: true },
    });
    kmToanChTamDungIds = dsKmToanCh.map((k) => k.id);
    if (kmToanChTamDungIds.length > 0) {
      await prisma.khuyenMai.updateMany({
        where: { id: { in: kmToanChTamDungIds } },
        data: { trang_thai: 'TAM_DUNG' },
      });
    }
  });

  afterAll(async () => {
    if (kmToanChTamDungIds.length > 0) {
      await prisma.khuyenMai.updateMany({
        where: { id: { in: kmToanChTamDungIds } },
        data: { trang_thai: 'HIEU_LUC' },
      });
    }
    await prisma.$disconnect();
  });

  it('1. FR-KK-01 & FR-KK-02: Lập kế hoạch kiểm kê (mặc định loaiKiemKe theo nhóm hàng) và bắt đầu phiếu kiểm kê chốt tồn sổ sách (REPEATABLE READ)', async () => {
    const keHoach = await kiemKeService.taoKeHoachKiemKe(
      chiNhanhId,
      adminId,
      'Admin',
      {
        ngayBatDau: new Date().toISOString().slice(0, 10),
        nhomHangId: nhomId,
        khuVuc: 'Kệ Mát B2',
        nguoiThucHienIds: [nhanVienId],
      },
    );

    expect(keHoach.loai_kiem_ke).toBe(KieuKiemKe.CHI_TIET);
    expect(keHoach.ke_hoach_thuc_hiens.length).toBe(1);

    const phieuKiemKe = await kiemKeService.taoPhieuKiemKe(
      chiNhanhId,
      nhanVienId,
      'NV GĐ4',
      { keHoachId: keHoach.id },
    );

    expect(phieuKiemKe.trang_thai).toBe(TrangThaiPhieu.CHO_DUYET);
    const dongSua = phieuKiemKe.chi_tiet_kiem_kes.find(
      (d) => d.lo_hang_id === loSuaId,
    );
    expect(dongSua).toBeDefined();
    expect(Number(dongSua!.ton_chot)).toBe(50);

    // Chạy job nhắc lịch kiểm kê
    const kqJob = await kiemKeService.jobNhacLichKiemKe(chiNhanhId);
    expect(kqJob.soNhomDenHan).toBeGreaterThanOrEqual(0);
  });

  it('2. FR-KK-03 & FR-KK-04 (CQ-04): Kiểm kê cuốn chiếu trong lúc cửa hàng vẫn bán hàng — công thức đối soát bù trừ biến động giữa giờ không gây lệch giả', async () => {
    const keHoach = await kiemKeService.taoKeHoachKiemKe(
      chiNhanhId,
      adminId,
      'Admin',
      {
        ngayBatDau: new Date().toISOString().slice(0, 10),
        nhomHangId: nhomId,
      },
    );

    // B1: Chốt tồn sổ sách lúc T0 (ton_chot = 50)
    const phieu = await kiemKeService.taoPhieuKiemKe(
      chiNhanhId,
      nhanVienId,
      'NV GĐ4',
      { keHoachId: keHoach.id },
    );
    const dongSua = phieu.chi_tiet_kiem_kes.find(
      (d) => d.lo_hang_id === loSuaId,
    )!;
    expect(Number(dongSua.ton_chot)).toBe(50);

    // Đợi 20ms để thời gian bán hàng T1 > chot_luc T0
    await new Promise((r) => setTimeout(r, 20));

    // B2: Trong lúc đang kiểm kê, quầy POS bán 5 hộp sữa (T1) -> tồn thực tế trên kệ còn 45 hộp
    const hdId = crypto.randomUUID();
    await banHangService.taoHoaDon(
      chiNhanhId,
      nhanVienId,
      'NHAN_VIEN',
      undefined,
      hdId,
      {
        id: hdId,
        maMay: 'POS-GD4-01',
        caId,
        dong: [
          {
            hangHoaId: hangSuaId,
            donViId: donViSuaId,
            soLuong: 5,
            donGia: 35000,
          },
        ],
        thanhToan: [
          {
            phuongThuc: PhuongThucTT.TIEN_MAT,
            soTien: 175000,
            tienKhachDua: 200000,
          },
        ],
      },
    );

    await new Promise((r) => setTimeout(r, 20));
    const thoiGianDemMoi = new Date();

    // B3: Nhân viên quét đếm kệ tại T2 > T1 thấy đúng 45 hộp
    await kiemKeService.capNhatDongKiemKe(chiNhanhId, phieu.id, 'NV GĐ4', [
      {
        id: dongSua.id,
        hangHoaId: hangSuaId,
        loHangId: loSuaId,
        slThucTe: 45,
        thoiGianDem: thoiGianDemMoi.toISOString(),
      },
    ]);

    // Kiểm tra chống ghi đè ngược thời gian (bản tin cũ hơn T2 không được ghi đè)
    const thoiGianCuHon = new Date(thoiGianDemMoi.getTime() - 5000);
    await kiemKeService.capNhatDongKiemKe(chiNhanhId, phieu.id, 'NV GĐ4', [
      {
        id: dongSua.id,
        hangHoaId: hangSuaId,
        loHangId: loSuaId,
        slThucTe: 99,
        thoiGianDem: thoiGianCuHon.toISOString(),
      },
    ]);

    // B4: Chạy đối soát FR-KK-04: sl_so_sach = ton_chot (50) + bien_dong_ton (-5) = 45 -> chenh_lech = 45 - 45 = 0!
    const kqDoiSoat = await kiemKeService.doiSoatPhieuKiemKe(
      chiNhanhId,
      phieu.id,
    );
    const dongDoiSoat = kqDoiSoat.tatCaDong.find(
      (d: any) => d.lo_hang_id === loSuaId,
    );

    expect(dongDoiSoat.tonChot).toBe(50);
    expect(dongDoiSoat.tongBienDongGiuaGio).toBe(-5);
    expect(dongDoiSoat.slSoSach).toBe(45);
    expect(dongDoiSoat.slThucTe).toBe(45);
    expect(dongDoiSoat.chenhLech).toBe(0);
    expect(kqDoiSoat.soDongChenhLech).toBe(0);
  });

  it('3. FR-KK-05 (CQ-05) & FR-KK-07: Lập phiếu điều chỉnh bắt buộc lý do, từ chối duyệt thì tồn không đổi, kiểm tra kho.cho_phep_tu_duyet, duyệt cập nhật tồn & hoàn tất phiếu kiểm kê', async () => {
    const keHoach = await kiemKeService.taoKeHoachKiemKe(
      chiNhanhId,
      adminId,
      'Admin',
      {
        ngayBatDau: new Date().toISOString().slice(0, 10),
        nhomHangId: nhomId,
      },
    );
    const phieu = await kiemKeService.taoPhieuKiemKe(
      chiNhanhId,
      nhanVienId,
      'NV GĐ4',
      { keHoachId: keHoach.id },
    );

    // Đếm thực tế chỉ còn 42 hộp (so với sổ sách 45 -> thiếu 3 hộp, chenhLech = -3)
    await kiemKeService.capNhatDongKiemKe(chiNhanhId, phieu.id, 'NV GĐ4', [
      {
        hangHoaId: hangSuaId,
        loHangId: loSuaId,
        slThucTe: 42,
        thoiGianDem: new Date(Date.now() + 50).toISOString(),
      },
    ]);

    const doiSoat = await kiemKeService.doiSoatPhieuKiemKe(
      chiNhanhId,
      phieu.id,
    );
    expect(doiSoat.soDongChenhLech).toBe(1);
    expect(doiSoat.danhSachChenhLech[0].chenhLech).toBe(-3);

    // Chặn hoàn tất phiếu kiểm kê khi còn chênh lệch chưa xử lý (FR-KK-07)
    await expect(
      kiemKeService.hoanTatPhieuKiemKe(chiNhanhId, phieu.id),
    ).rejects.toThrow();

    // Lập phiếu điều chỉnh thiếu lý do -> 422 THIEU_LY_DO
    await expect(
      kiemKeService.taoPhieuDieuChinh(chiNhanhId, nhanVienId, 'NV GĐ4', {
        phieuKiemKeId: phieu.id,
        lyDo: '   ',
      }),
    ).rejects.toThrow();

    // Lập phiếu điều chỉnh số 1 rồi quản lý KHÔNG DUYỆT -> tồn vẫn giữ nguyên 45
    const pdcKhongDuyet = await kiemKeService.taoPhieuDieuChinh(
      chiNhanhId,
      nhanVienId,
      'NV GĐ4',
      {
        phieuKiemKeId: phieu.id,
        lyDo: 'Đếm thiếu lần 1 cần kiểm tra lại',
      },
    );
    expect(pdcKhongDuyet.trang_thai).toBe(TrangThaiPhieu.CHO_DUYET);

    const kqTuChoi = await kiemKeService.khongDuyetPhieuDieuChinh(
      chiNhanhId,
      pdcKhongDuyet.id,
      adminId,
      { lyDo: 'Yêu cầu đếm lại kệ phụ' },
    );
    expect(kqTuChoi.trang_thai).toBe(TrangThaiPhieu.KHONG_DUYET);

    const loSauTuChoi = await prisma.loHang.findUnique({
      where: { id: loSuaId },
    });
    expect(Number(loSauTuChoi!.so_luong_ton)).toBe(45);

    // Lập phiếu điều chỉnh số 2 (do Admin tự lập) kèm Idempotency-Key
    const idemKey = `IDEM-PDC-${Date.now()}`;
    const pdcDuyet = await kiemKeService.taoPhieuDieuChinh(
      chiNhanhId,
      adminId,
      'Admin',
      {
        phieuKiemKeId: phieu.id,
        lyDo: 'Xác nhận hao hụt kiểm kê định kỳ 3 hộp',
      },
      idemKey,
    );
    const pdcGuiLai = await kiemKeService.taoPhieuDieuChinh(
      chiNhanhId,
      adminId,
      'Admin',
      {
        phieuKiemKeId: phieu.id,
        lyDo: 'Xác nhận hao hụt kiểm kê định kỳ 3 hộp',
      },
      idemKey,
    );
    expect(pdcGuiLai.id).toBe(pdcDuyet.id);

    // Kiểm tra CQ-05: Khi kho.cho_phep_tu_duyet = false, người lập không được tự duyệt (403 KHONG_DU_QUYEN)
    await prisma.cauHinh.upsert({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: 'kho.cho_phep_tu_duyet',
        },
      },
      update: { gia_tri: 'false' },
      create: {
        chi_nhanh_id: chiNhanhId,
        nhom: 'KHO',
        ten_tham_so: 'kho.cho_phep_tu_duyet',
        gia_tri: 'false',
        kieu: 'BOOLEAN',
      },
    });

    await expect(
      kiemKeService.duyetPhieuDieuChinh(
        chiNhanhId,
        pdcDuyet.id,
        adminId,
        'Admin',
      ),
    ).rejects.toThrow();

    // Đặt lại kho.cho_phep_tu_duyet = true (mặc định CQ-05 cho cửa hàng gộp vai trò) -> duyệt thành công
    await prisma.cauHinh.update({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: 'kho.cho_phep_tu_duyet',
        },
      },
      data: { gia_tri: 'true' },
    });

    const daDuyet = await kiemKeService.duyetPhieuDieuChinh(
      chiNhanhId,
      pdcDuyet.id,
      adminId,
      'Admin',
    );
    expect(daDuyet.trang_thai).toBe(TrangThaiPhieu.HOAN_TAT);
    // Giá trị trước: 45 * 22.000 = 990.000đ; Giá trị sau: 42 * 22.000 = 924.000đ
    expect(Number(daDuyet.gia_tri_truoc)).toBe(990000);
    expect(Number(daDuyet.gia_tri_sau)).toBe(924000);

    const loSauDuyet = await prisma.loHang.findUnique({
      where: { id: loSuaId },
    });
    expect(Number(loSauDuyet!.so_luong_ton)).toBe(42);

    // Hoàn tất phiếu kiểm kê (FR-KK-07)
    const pkkHoanTat = await kiemKeService.hoanTatPhieuKiemKe(
      chiNhanhId,
      phieu.id,
    );
    expect(pkkHoanTat.trang_thai).toBe(TrangThaiPhieu.HOAN_TAT);
  });

  it('4. FR-KHO-07: Lập phiếu hủy hàng, đính ảnh hàng lỗi, hủy phiếu nháp và xác nhận phiếu hủy hàng ghi nhận đúng chi_phi_hao_hut', async () => {
    // 1. Lập phiếu nháp rồi hủy trước khi xác nhận -> DA_HUY
    const phieuNhap = await khoService.taoPhieuHuyHang(
      chiNhanhId,
      nhanVienId,
      'NV GĐ4',
      {
        lyDo: 'Phiếu lập nhầm số lượng',
        dong: [
          {
            loHangId: loSuaId,
            soLuong: 1,
            lyDoChiTiet: LyDoChiTietHuyHang.LOI,
          },
        ],
      },
    );
    const daHuy = await khoService.huyPhieuHuyHang(
      chiNhanhId,
      phieuNhap.id,
      nhanVienId,
    );
    expect(daHuy.trang_thai).toBe(TrangThaiPhieu.DA_HUY);

    // 2. Lập phiếu hủy hàng thật (hủy 2 hộp bị móp vỡ, giá vốn 22.000đ/hộp -> chi phí hao hụt = 44.000đ)
    const idemHuy = `IDEM-PHH-${Date.now()}`;
    const phieuHuy = await khoService.taoPhieuHuyHang(
      chiNhanhId,
      nhanVienId,
      'NV GĐ4',
      {
        lyDo: 'Hủy 2 hộp sữa bị rách bao bì khi trưng bày',
        dong: [
          {
            loHangId: loSuaId,
            soLuong: 2,
            lyDoChiTiet: LyDoChiTietHuyHang.LOI,
          },
        ],
      },
      idemHuy,
    );

    // Đính kèm ảnh hàng lỗi
    const anh = await khoService.dinhAnhHangLoi(
      chiNhanhId,
      phieuHuy.id,
      'NV GĐ4',
      {
        duongDan: '/uploads/hang-loi/sua-mop-vo.jpg',
        ketLuan: 'Bao bì móp rách',
        doTinCay: 96.5,
      },
    );
    expect(anh.anhHangLoi.duong_dan).toBe('/uploads/hang-loi/sua-mop-vo.jpg');

    // Quản lý xác nhận phiếu hủy hàng
    const xacNhan = await khoService.xacNhanPhieuHuyHang(
      chiNhanhId,
      phieuHuy.id,
      adminId,
      'Admin',
    );
    expect(xacNhan.trang_thai).toBe(TrangThaiPhieu.HOAN_TAT);
    expect(Number(xacNhan.chi_phi_hao_hut)).toBe(44000);

    // Tồn lô giảm từ 42 xuống 40
    const loSauHuy = await prisma.loHang.findUnique({
      where: { id: loSuaId },
    });
    expect(Number(loSauHuy!.so_luong_ton)).toBe(40);

    // Không cho hủy phiếu sau khi đã xác nhận HOAN_TAT -> 409 TRANG_THAI_KHONG_HOP_LE
    await expect(
      khoService.huyPhieuHuyHang(chiNhanhId, phieuHuy.id, adminId),
    ).rejects.toThrow();
  });

  it('5. FR-KHO-08 (QT-13): Soát hạn trên kệ — chuyển dòng chưa soát từ ngày trước, lô quá hạn luôn có, ghi nhận gỡ kệ tự tạo PhieuHuyHang và PhieuDieuChinh', async () => {
    // Tạo 1 lô sữa đã quá hạn (tồn 6 hộp, giá vốn 20.000đ) và 1 danh sách soát hạn ngày hôm qua còn 1 dòng chưa soát
    const hsdQuaHan = new Date(Date.now() - 3 * 86400000);
    const loQuaHan = await prisma.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: hangSuaId,
        ma_lo: `LO-QUAHAN-GD4-${Date.now()}`,
        han_su_dung: hsdQuaHan,
        so_luong_ton: 6,
        gia_von: BigInt(20000),
        muc_canh_bao_1: 7,
        muc_canh_bao_2: 30,
        trang_thai: TrangThaiLo.CON_HAN,
      },
    });

    const homQua = new Date(Date.now() - 86400000);
    homQua.setHours(0, 0, 0, 0);
    const dsHomQua = await prisma.danhSachSoatHan.upsert({
      where: {
        chi_nhanh_id_ngay: {
          chi_nhanh_id: chiNhanhId,
          ngay: homQua,
        },
      },
      update: {},
      create: {
        chi_nhanh_id: chiNhanhId,
        ngay: homQua,
        trang_thai: 'DANG_SOAT',
      },
    });

    await prisma.dongSoatHan.create({
      data: {
        danh_sach_id: dsHomQua.id,
        hang_hoa_id: hangSuaId,
        lo_hang_id: loSuaId,
        han_su_dung: new Date(Date.now() + 5 * 86400000),
        muc: '1',
        sl_so_sach: 40,
        da_soat: false,
      },
    });

    // Chạy job quét hạn sử dụng hôm nay
    await khoService.jobQuetHanSuDung(chiNhanhId);

    const dsHomNay = await khoService.layDanhSachSoatHanHomNay(chiNhanhId);
    expect(dsHomNay.dong_soat_hans.length).toBeGreaterThanOrEqual(2);

    // Kiểm tra dòng chưa soát hôm qua (loSuaId) và lô quá hạn (loQuaHan.id) đều có mặt trong danh sách hôm nay
    const dongChuyenTuHomQua = dsHomNay.dong_soat_hans.find(
      (d: any) => d.lo_hang_id === loSuaId,
    );
    const dongQuaHan = dsHomNay.dong_soat_hans.find(
      (d: any) => d.lo_hang_id === loQuaHan.id,
    );
    expect(dongChuyenTuHomQua).toBeDefined();
    expect(dongQuaHan).toBeDefined();
    expect(dongQuaHan!.muc).toBe('QUA_HAN');

    // Ghi nhận dòng quá hạn (sl_so_sach = 6): gỡ 4 hộp khỏi kệ, còn lại thực tế 1 hộp (lệch -1 so với dự kiến 2 hộp)
    // Nếu thiếu lý do khi có chênh lệch -> 422 THIEU_LY_DO
    await expect(
      khoService.ghiNhanDongSoatHan(
        chiNhanhId,
        dongQuaHan!.id,
        nhanVienId,
        'NV GĐ4',
        {
          slDaGo: 4,
          slConLaiThucTe: 1,
        },
      ),
    ).rejects.toThrow();

    // Ghi nhận có đầy đủ ghi chú -> tự động tạo cả PhieuHuyHang (4 hộp) và PhieuDieuChinh (-1 hộp)
    const ghiNhan = await khoService.ghiNhanDongSoatHan(
      chiNhanhId,
      dongQuaHan!.id,
      nhanVienId,
      'NV GĐ4',
      {
        slDaGo: 4,
        slConLaiThucTe: 1,
        ghiChu: 'Gỡ 4 hộp quá hạn, thất thoát 1 hộp trên kệ',
      },
    );

    expect(ghiNhan.da_soat).toBe(true);
    expect(Number(ghiNhan.sl_thuc_te_da_go)).toBe(4);
    expect(ghiNhan.phieu_huy_id).toBeTruthy();
    expect(ghiNhan.phieu_dieu_chinh_id).toBeTruthy();

    // Gọi lại cùng dòng (idempotent) trả về kết quả cũ, không tạo phiếu trùng
    const ghiNhanLan2 = await khoService.ghiNhanDongSoatHan(
      chiNhanhId,
      dongQuaHan!.id,
      nhanVienId,
      'NV GĐ4',
      {
        slDaGo: 4,
        slConLaiThucTe: 1,
        ghiChu: 'Gửi lặp lần 2',
      },
    );
    expect(ghiNhanLan2.phieu_huy_id).toBe(ghiNhan.phieu_huy_id);
  });

  it('6. FR-BC-01..06: Báo cáo doanh thu, lợi nhuận gộp, mặt hàng bán chạy/chậm, báo cáo kho & hao hụt, báo cáo tài chính và xuất tệp xlsx/pdf', async () => {
    const bcDoanhThu = await baoCaoService.baoCaoDoanhThu(
      chiNhanhId,
      'Admin',
      {
        nhom: 'ngay',
        dinhDang: 'xlsx',
      },
    );
    expect(bcDoanhThu.tongHop.tongDoanhThuBan).toBeGreaterThanOrEqual(175000);
    expect(bcDoanhThu.tongHop.loiNhuanGop).toBeGreaterThan(0);
    expect((bcDoanhThu as any).baoCaoXuat).toBeDefined();
    expect((bcDoanhThu as any).baoCaoXuat.dinh_dang).toBe('xlsx');

    const bcHangBan = await baoCaoService.baoCaoHangBan(chiNhanhId, 'Admin', {
      sapXep: 'chay',
      top: '500',
    });
    expect(bcHangBan.danhSach.length).toBeGreaterThan(0);
    const mucSua = bcHangBan.danhSach.find((h) => h.hangHoaId === hangSuaId);
    expect(mucSua).toBeDefined();
    expect(mucSua!.soLuongBan).toBe(5);
    expect(mucSua!.doanhThu).toBe(175000);
    expect(mucSua!.giaVon).toBe(110000);
    expect(mucSua!.loiNhuanGop).toBe(65000);

    const bcKho = await baoCaoService.baoCaoKho(chiNhanhId, 'Admin', {});
    expect(bcKho.tongGiaTriTon).toBeGreaterThan(0);
    // Hao hụt gồm: 44.000đ (hủy 2 hộp) + 66.000đ (điều chỉnh âm 3 hộp * 22.000đ) >= 110.000đ
    expect(bcKho.haoHut.chiPhiHuyHang).toBeGreaterThanOrEqual(44000);
    expect(bcKho.haoHut.giaTriDieuChinhAm).toBeGreaterThanOrEqual(66000);
    expect(bcKho.haoHut.tongHaoHut).toBeGreaterThanOrEqual(110000);

    const bcTaiChinh = await baoCaoService.baoCaoTaiChinh(
      chiNhanhId,
      'Admin',
      {},
    );
    expect(
      bcTaiChinh.congNoNhaCungCap.tongCongNoPhaiTra,
    ).toBeGreaterThanOrEqual(1100000);
    expect(
      bcTaiChinh.dongTienTheoPhuongThuc.tienMat.thuBanHang,
    ).toBeGreaterThanOrEqual(175000);

    const tomTatAi = await baoCaoService.tomTatChoChatbotAI(
      chiNhanhId,
      'Admin',
    );
    expect(tomTatAi.doanhThuThuan).toBe(bcDoanhThu.tongHop.doanhThuThuan);
    expect(tomTatAi.tongHaoHut).toBe(bcKho.haoHut.tongHaoHut);
  });
});
