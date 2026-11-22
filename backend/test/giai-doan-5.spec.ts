import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as crypto from 'crypto';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { MuaHangService } from '../src/modules/mua-hang/mua-hang.service';
import { CaLamViecService } from '../src/modules/ca-lam-viec/ca-lam-viec.service';
import { BanHangService } from '../src/modules/ban-hang/ban-hang.service';
import { KhachHangService } from '../src/modules/khach-hang/khach-hang.service';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';
import {
  HinhThucDoiTra,
  LoaiBienDongDiem,
  LoaiCanhBao,
  LoaiHang,
  PhuongThucTT,
} from '@prisma/client';

describe('Giai đoạn 5: Khách Hàng Thân Thiết, Tích/Đổi Điểm, Giữ Điểm 30 Phút & Đối Chiếu Sổ Điểm (FR-KH-01..13, D05, D16, D17)', () => {
  let prisma: PrismaService;
  let danhMucService: DanhMucService;
  let khoService: KhoService;
  let muaHangService: MuaHangService;
  let caLamViecService: CaLamViecService;
  let banHangService: BanHangService;
  let khachHangService: KhachHangService;

  let chiNhanhId: string;
  let adminId: string;
  let nhomId: string;
  let nccId: string;
  let hangId: string;
  let donViId: string;
  let caId: string;
  let voucher100Id: string; // 100 điểm -> giảm 20.000đ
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
    khachHangService = new KhachHangService(prisma);

    const cn = await prisma.chiNhanh.findFirstOrThrow();
    chiNhanhId = cn.id;

    const ad = await prisma.taiKhoan.findUniqueOrThrow({
      where: { ten_dang_nhap: 'admin' },
    });
    adminId = ad.id;

    const ts = Date.now();
    const nhom = await danhMucService.taoNhom(chiNhanhId, 'Admin', {
      maNhom: `NH-GD5-${ts}`,
      tenNhom: `Hàng tiêu dùng GĐ5 ${ts}`,
      batBuocLo: true,
      batBuocHanDung: true,
    });
    nhomId = nhom.id;

    const ncc = await muaHangService.taoNcc(chiNhanhId, 'Admin', {
      maNcc: `NCC-GD5-${ts}`,
      tenNcc: `Nhà cung cấp GĐ5 ${ts}`,
    });
    nccId = ncc.id;

    // Tạo hàng hóa đơn giá 100.000đ, giá vốn 60.000đ (mua 10 sp = 1.000.000đ -> tích 100 điểm)
    const hang = await danhMucService.taoHangHoa(chiNhanhId, 'Admin', {
      maHang: `HH-GD5-${ts}`,
      tenHang: `Cà phê hạt rang xay GĐ5 ${ts}`,
      nhomHangId: nhomId,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Gói',
      giaBan: 100000,
      tonToiThieu: 5,
    });
    hangId = hang.id;

    const dv = await prisma.donViQuyDoi.findFirstOrThrow({
      where: { hang_hoa_id: hangId, la_co_so: true },
    });
    donViId = dv.id;

    // Nhập kho 200 gói
    const hsd = new Date(Date.now() + 180 * 86400000)
      .toISOString()
      .slice(0, 10);
    await muaHangService.taoPhieuNhanHang(
      chiNhanhId,
      adminId,
      'Admin',
      {
        nccId,
        chiTietList: [
          {
            hangHoaId: hangId,
            donViId,
            maLo: `LO-GD5-${ts}`,
            hanSuDung: hsd,
            slGiao: 200,
            slThucNhan: 200,
            slHong: 0,
            giaNhap: 60000,
          },
        ],
      },
      `idem-nhap-gd5-${ts}`,
    );

    // Đảm bảo có ca DANG_MO cho adminId
    const caDangMo = await prisma.caLamViec.findFirst({
      where: { nhan_vien_id: adminId, trang_thai: 'DANG_MO' },
    });
    if (caDangMo) {
      caId = caDangMo.id;
    } else {
      const caMoi = await caLamViecService.moCa(chiNhanhId, adminId, {
        quyDauCa: 1000000,
        mayId: 'POS-GD5',
      });
      caId = caMoi.id;
    }

    // Lấy mức voucher VC100 (100 điểm -> 20.000đ) từ seed
    const vc100 = await prisma.mucVoucher.findFirstOrThrow({
      where: { ma_muc: 'VC100', da_xoa_vinh_vien_luc: null },
    });
    voucher100Id = vc100.id;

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

  it('1. FR-KH-01, FR-KH-02, FR-KH-05, UR-KH-16: Đăng ký khách hàng (chuẩn hóa +84), chống trùng SĐT (409 TRUNG_SDT) & Tra cứu SĐT cho thu ngân POS', async () => {
    const suffix = Date.now().toString().slice(-6);
    const sdtRaw = `+84 912 ${suffix}`;
    const sdtChuan = `0912${suffix}`;

    // Tra cứu khi chưa đăng ký -> 404 KHONG_TIM_THAY
    await expect(
      khachHangService.traCuuTheoSdtChoPos(chiNhanhId, sdtRaw),
    ).rejects.toMatchObject({
      status: 404,
      response: { maLoi: 'KHONG_TIM_THAY' },
    });

    // Đăng ký khách mới với định dạng +84 có khoảng trắng
    const kh = await khachHangService.taoKhachHang(chiNhanhId, 'Thu Ngân POS', {
      soDienThoai: sdtRaw,
      hoTen: 'Trần Thị Thu Hà',
      ngaySinh: '1995-08-20',
      dongY: true,
    });
    expect(kh.so_dien_thoai).toBe(sdtChuan);
    expect(kh.diem_hien_co).toBe(0);
    expect(kh.dong_y_luc).toBeTruthy();

    // Đăng ký lại cùng SĐT -> 409 TRUNG_SDT kèm thông tin khách hiện có
    try {
      await khachHangService.taoKhachHang(chiNhanhId, 'Thu Ngân POS', {
        soDienThoai: sdtChuan,
        hoTen: 'Người Khác',
      });
      expect.unreachable('Phải ném lỗi 409 TRUNG_SDT');
    } catch (err: any) {
      expect(err.status).toBe(409);
      expect(err.response.maLoi).toBe('TRUNG_SDT');
      expect(err.response.chiTiet.id).toBe(kh.id);
    }

    // Tra cứu tại POS chỉ trả các trường giới hạn cho thu ngân (UR-KH-16)
    const traCuu0 = await khachHangService.traCuuTheoSdtChoPos(
      chiNhanhId,
      sdtChuan,
    );
    expect(traCuu0.id).toBe(kh.id);
    expect(traCuu0.hoTen).toBe('Trần Thị Thu Hà');
    expect(traCuu0.diemHienCo).toBe(0);
    expect(traCuu0.duDiemDoiVoucher).toBe(false);
    expect(traCuu0.cacMucDoiDuoc).toHaveLength(0);
    expect((traCuu0 as any).tong_tien_da_mua).toBeUndefined();
  });

  it('2. FR-KH-06: Quản lý mức voucher đổi điểm (thêm, sửa, tắt kích hoạt, chống trùng mã)', async () => {
    const maMuc = `VC_TEST_${Date.now().toString().slice(-5)}`;
    const mucMoi = await khachHangService.taoMucVoucher(chiNhanhId, 'Admin', {
      maMuc,
      soDiemCan: 500,
      soTienGiam: 100000,
      kichHoat: true,
    });
    expect(mucMoi.ma_muc).toBe(maMuc);
    expect(mucMoi.so_diem_can).toBe(500);
    expect(Number(mucMoi.so_tien_giam)).toBe(100000);

    // Tạo trùng mã -> 409 TRUNG_MA
    await expect(
      khachHangService.taoMucVoucher(chiNhanhId, 'Admin', {
        maMuc,
        soDiemCan: 600,
        soTienGiam: 120000,
      }),
    ).rejects.toMatchObject({
      status: 409,
      response: { maLoi: 'TRUNG_MA' },
    });

    // Tắt mức voucher (kichHoat = false, không xóa vật lý)
    const daTat = await khachHangService.capNhatMucVoucher(
      chiNhanhId,
      mucMoi.id,
      {
        soTienGiam: 110000,
        kichHoat: false,
      },
    );
    expect(daTat.kich_hoat).toBe(false);
    expect(Number(daTat.so_tien_giam)).toBe(110000);
  });

  it('3. FR-KH-03, FR-KH-04, FR-KH-05, FR-KH-08: Tích điểm khi mua hàng, báo đủ điểm đổi voucher và kiểm tra dữ liệu in điểm trên hóa đơn', async () => {
    const suffix = Date.now().toString().slice(-6);
    const sdtKhach = `0988${suffix}`;

    // 3.1 Hóa đơn khách vãng lai (không truyền khachHang) -> duLieuIn.thongTinDiem === null (FR-KH-08)
    const hdVangLaiId = crypto.randomUUID();
    const hdVangLai = await banHangService.taoHoaDon(
      chiNhanhId,
      adminId,
      'QUAN_LY',
      undefined,
      hdVangLaiId,
      {
        id: hdVangLaiId,
        maMay: 'POS-GD5',
        caId,
        dong: [
          {
            hangHoaId: hangId,
            donViId,
            soLuong: 1,
            donGia: 100000,
          },
        ],
        thanhToan: [
          {
            phuongThuc: PhuongThucTT.TIEN_MAT,
            soTien: 100000,
            tienKhachDua: 100000,
          },
        ],
      },
    );
    expect(hdVangLai.duLieuIn.thongTinDiem).toBeNull();

    // 3.2 Hóa đơn khách thành viên mua 15 gói = 1.500.000đ -> tích 150 điểm (đủ mức VC100 giảm 20.000đ)
    const hdKhachId = crypto.randomUUID();
    const hdKhach = await banHangService.taoHoaDon(
      chiNhanhId,
      adminId,
      'QUAN_LY',
      undefined,
      hdKhachId,
      {
        id: hdKhachId,
        maMay: 'POS-GD5',
        caId,
        khachHang: {
          soDienThoai: sdtKhach,
          hoTen: 'Lê Minh Tuấn',
        },
        dong: [
          {
            hangHoaId: hangId,
            donViId,
            soLuong: 15,
            donGia: 100000,
          },
        ],
        thanhToan: [
          {
            phuongThuc: PhuongThucTT.TIEN_MAT,
            soTien: 1500000,
            tienKhachDua: 1500000,
          },
        ],
      },
    );

    expect(hdKhach.diemTich).toBe(150);
    expect(hdKhach.duLieuIn.thongTinDiem).toBeTruthy();
    expect(hdKhach.duLieuIn.thongTinDiem!.diemTich).toBe(150);
    expect(hdKhach.duLieuIn.thongTinDiem!.tongDiem).toBe(150);
    expect(hdKhach.duLieuIn.thongTinDiem!.thongBaoDoiDiem).toContain(
      'Bạn có 150 điểm, có thể đổi giảm 20000 đ',
    );

    // 3.3 Thu ngân tra SĐT lúc này sẽ nhận thông báo "Khách đủ điểm đổi voucher" (FR-KH-05)
    const traCuuSauMua = await khachHangService.traCuuTheoSdtChoPos(
      chiNhanhId,
      sdtKhach,
    );
    expect(traCuuSauMua.diemHienCo).toBe(150);
    expect(traCuuSauMua.duDiemDoiVoucher).toBe(true);
    expect(traCuuSauMua.thongBao).toBe('Khách đủ điểm đổi voucher');
    expect(traCuuSauMua.cacMucDoiDuoc.some((m) => m.maMuc === 'VC100')).toBe(
      true,
    );
  });

  it('4. FR-KH-07, D05, D16: Giữ điểm đổi voucher 30 phút, chặn giữ 2 voucher cùng đơn, hoàn điểm khi hủy/quá hạn, và dùng điểm giữ khi thanh toán', async () => {
    const suffix = Date.now().toString().slice(-6);
    const kh = await khachHangService.taoKhachHang(chiNhanhId, 'Admin', {
      soDienThoai: `0977${suffix}`,
      hoTen: 'Phạm Hoàng Nam',
    });

    // Cộng 150 điểm ban đầu cho khách qua điều chỉnh điểm có lý do
    await khachHangService.dieuChinhDiem(chiNhanhId, kh.id, adminId, {
      soDiem: 150,
      lyDo: 'Cộng điểm khởi tạo test giữ điểm GĐ5',
    });

    // 4.1 Chọn mức VC300 (cần 300 điểm) khi chỉ có 150 điểm -> 422 KHONG_DU_DIEM
    const vc300 = await prisma.mucVoucher.findFirstOrThrow({
      where: { ma_muc: 'VC300', da_xoa_vinh_vien_luc: null },
    });
    await expect(
      khachHangService.giuDiemVoucher(chiNhanhId, kh.id, adminId, {
        mucVoucherId: vc300.id,
        hoaDonId: crypto.randomUUID(),
      }),
    ).rejects.toMatchObject({
      status: 422,
      response: { maLoi: 'KHONG_DU_DIEM' },
    });

    // 4.2 Giữ điểm mức VC100 (100 điểm) cho đơn nháp 1 -> trừ điểm ngay còn 50
    const draftHoaDon1 = crypto.randomUUID();
    const giu1 = await khachHangService.giuDiemVoucher(
      chiNhanhId,
      kh.id,
      adminId,
      {
        mucVoucherId: voucher100Id,
        hoaDonId: draftHoaDon1,
      },
    );
    expect(giu1.trang_thai).toBe('DANG_GIU');
    expect(giu1.soDuDiemSauKhiGiu).toBe(50);

    // Thử giữ thêm 1 mức voucher khác trên cùng draftHoaDon1 -> 409 TRANG_THAI_KHONG_HOP_LE (D16)
    await expect(
      khachHangService.giuDiemVoucher(chiNhanhId, kh.id, adminId, {
        mucVoucherId: vc300.id,
        hoaDonId: draftHoaDon1,
      }),
    ).rejects.toMatchObject({
      status: 409,
      response: { maLoi: 'TRANG_THAI_KHONG_HOP_LE' },
    });

    // 4.3 Nhân viên gỡ voucher (hủy giữ điểm) -> hoàn lại 100 điểm về 150, trạng thái DA_HOAN
    const daHuyGiu = await khachHangService.huyGiuDiemVoucher(
      chiNhanhId,
      giu1.id,
      adminId,
    );
    expect(daHuyGiu.trang_thai).toBe('DA_HOAN');
    expect(daHuyGiu.soDuDiemSauKhiHoan).toBe(150);

    // 4.4 Giữ điểm rồi giả lập quá hạn 30 phút -> chạy jobHoanDiemGiuQuaHan tự động hoàn điểm
    const draftHoaDon2 = crypto.randomUUID();
    const giu2 = await khachHangService.giuDiemVoucher(
      chiNhanhId,
      kh.id,
      adminId,
      {
        mucVoucherId: voucher100Id,
        hoaDonId: draftHoaDon2,
      },
    );
    await prisma.giuDiem.update({
      where: { id: giu2.id },
      data: { het_han: new Date(Date.now() - 60 * 1000) },
    });

    const kqJobHoan = await khachHangService.jobHoanDiemGiuQuaHan(chiNhanhId);
    expect(kqJobHoan.soBanGhiDaHoan).toBeGreaterThanOrEqual(1);

    const khSauJobHoan = await khachHangService.layChiTietKhachHang(
      chiNhanhId,
      kh.id,
    );
    expect(khSauJobHoan.diem_hien_co).toBe(150);

    // 4.5 Giữ điểm lần 3 và chốt hóa đơn thành công (mua 2 gói = 200.000đ, trừ voucher 20.000đ -> trả 180.000đ -> tích 18 điểm)
    const hoaDonThatId = crypto.randomUUID();
    const giu3 = await khachHangService.giuDiemVoucher(
      chiNhanhId,
      kh.id,
      adminId,
      {
        mucVoucherId: voucher100Id,
        hoaDonId: hoaDonThatId,
      },
    );
    expect(giu3.soDuDiemSauKhiGiu).toBe(50);

    const hdDaChot = await banHangService.taoHoaDon(
      chiNhanhId,
      adminId,
      'QUAN_LY',
      undefined,
      hoaDonThatId,
      {
        id: hoaDonThatId,
        maMay: 'POS-GD5',
        caId,
        khachHang: { soDienThoai: kh.so_dien_thoai },
        mucVoucherId: voucher100Id,
        giuDiemId: giu3.id,
        dong: [
          {
            hangHoaId: hangId,
            donViId,
            soLuong: 2,
            donGia: 100000,
          },
        ],
        thanhToan: [
          {
            phuongThuc: PhuongThucTT.TIEN_MAT,
            soTien: 180000,
            tienKhachDua: 180000,
          },
        ],
      },
    );

    expect(hdDaChot.tienGiamVoucher).toBe(20000);
    expect(hdDaChot.soTienPhaiTra).toBe(180000);
    expect(hdDaChot.diemDung).toBe(100);
    expect(hdDaChot.diemTich).toBe(18); // D05: tính trên 180.000đ thực trả

    // Bản ghi giữ điểm chuyển thành DA_DUNG và số dư điểm cuối = 50 + 18 = 68 (không bị trừ 100 điểm lần 2)
    const giu3SauChot = await prisma.giuDiem.findUniqueOrThrow({
      where: { id: giu3.id },
    });
    expect(giu3SauChot.trang_thai).toBe('DA_DUNG');

    const khSauChot = await khachHangService.layChiTietKhachHang(
      chiNhanhId,
      kh.id,
    );
    expect(khSauChot.diem_hien_co).toBe(68);
  });

  it('5. FR-KH-09, FR-KH-10, FR-KH-11, D17: Cập nhật hồ sơ (ghi nhật ký), điều chỉnh điểm thủ công & Thu hồi điểm khi đổi trả chạm sàn 0 (không âm)', async () => {
    const suffix = Date.now().toString().slice(-6);
    const sdtCu = `0966${suffix}`;
    const sdtMoi = `0965${suffix}`;

    const kh = await khachHangService.taoKhachHang(chiNhanhId, 'Admin', {
      soDienThoai: sdtCu,
      hoTen: 'Đỗ Thị Mai',
    });

    // 5.1 Sửa số điện thoại và họ tên -> ghi nhat_ky_he_thong giá trị trước/sau (FR-KH-09)
    const khCapNhat = await khachHangService.capNhatKhachHang(
      chiNhanhId,
      kh.id,
      adminId,
      {
        soDienThoai: sdtMoi,
        hoTen: 'Đỗ Thị Mai Anh',
      },
    );
    expect(khCapNhat.so_dien_thoai).toBe(sdtMoi);
    expect(khCapNhat.ho_ten).toBe('Đỗ Thị Mai Anh');

    const nhatKySua = await prisma.nhatKyHeThong.findFirst({
      where: {
        doi_tuong_id: kh.id,
        hanh_dong: 'CAP_NHAT_KHACH_HANG',
      },
    });
    expect(nhatKySua).toBeTruthy();
    expect((nhatKySua!.gia_tri_truoc as any).soDienThoai).toBe(sdtCu);
    expect((nhatKySua!.gia_tri_sau as any).soDienThoai).toBe(sdtMoi);

    // 5.2 Điều chỉnh điểm thiếu lý do -> 422 THIEU_LY_DO (FR-KH-10)
    await expect(
      khachHangService.dieuChinhDiem(chiNhanhId, kh.id, adminId, {
        soDiem: 20,
        lyDo: '   ',
      }),
    ).rejects.toMatchObject({
      status: 422,
      response: { maLoi: 'THIEU_LY_DO' },
    });

    // 5.3 Khách mua 3 gói = 300.000đ -> tích 30 điểm
    const hdId = crypto.randomUUID();
    const hd = await banHangService.taoHoaDon(
      chiNhanhId,
      adminId,
      'QUAN_LY',
      undefined,
      hdId,
      {
        id: hdId,
        maMay: 'POS-GD5',
        caId,
        khachHang: { soDienThoai: sdtMoi },
        dong: [
          {
            hangHoaId: hangId,
            donViId,
            soLuong: 3,
            donGia: 100000,
          },
        ],
        thanhToan: [
          {
            phuongThuc: PhuongThucTT.TIEN_MAT,
            soTien: 300000,
            tienKhachDua: 300000,
          },
        ],
      },
    );
    expect(hd.diemTich).toBe(30);

    // Giả sử khách đã dùng/bị trừ mất 20 điểm (chỉ còn 10 điểm trong ví)
    await khachHangService.dieuChinhDiem(chiNhanhId, kh.id, adminId, {
      soDiem: -20,
      lyDo: 'Trừ bớt 20 điểm để kiểm thử thu hồi chạm sàn 0 (D17)',
    });

    // 5.4 Khách trả lại 2 gói (200.000đ -> cần thu hồi 20 điểm, nhưng khách chỉ còn 10 điểm)
    // Theo D17: chỉ thu 10 điểm về 0 (không âm), phần 10 điểm không thu được ghi vào ly_do
    const chiTietHd = hd.chiTiet[0];
    await banHangService.taoPhieuDoiTra(
      chiNhanhId,
      adminId,
      adminId,
      `idem-dt-gd5-${Date.now()}`,
      {
        hoaDonGocId: hd.id,
        hinhThuc: HinhThucDoiTra.HOAN_TIEN,
        lyDo: 'Khách đổi ý trả bớt 2 gói',
        dong: [
          {
            chiTietHoaDonId: chiTietHd.id,
            soLuong: 2,
            tinhTrangHang: 'CON_TOT',
          },
        ],
      },
    );

    const khSauTra = await khachHangService.layChiTietKhachHang(
      chiNhanhId,
      kh.id,
    );
    expect(khSauTra.diem_hien_co).toBe(0);

    const lichSuDiem = await khachHangService.layLichSuDiemKhachHang(
      chiNhanhId,
      kh.id,
    );
    const dongThuHoi = lichSuDiem.find(
      (l) => l.loai === LoaiBienDongDiem.THU_HOI_DIEM,
    );
    expect(dongThuHoi).toBeTruthy();
    expect(dongThuHoi!.so_diem).toBe(-10);
    expect(dongThuHoi!.so_du_sau).toBe(0);
    expect(dongThuHoi!.ly_do).toContain('còn thiếu 10 điểm chưa thu hồi được');
  });

  it('6. FR-KH-13, UR-KH-17 & FR-KH-12: Đồng bộ hóa đơn offline có khách (chặn dùng voucher offline) & Job đối chiếu sổ điểm tạo cảnh báo LECH_DIEM', async () => {
    const suffix = Date.now().toString().slice(-6);
    const sdtOffline = `0944${suffix}`;

    // 6.1 Hóa đơn offline cố tình gửi mucVoucherId -> bị từ chối 422 (FR-KH-13, UR-KH-17)
    const hdOfflineLoiId = crypto.randomUUID();
    await expect(
      banHangService.taoHoaDon(
        chiNhanhId,
        adminId,
        'QUAN_LY',
        undefined,
        hdOfflineLoiId,
        {
          id: hdOfflineLoiId,
          maMay: 'POS-GD5',
          caId,
          laDongBoOffline: true,
          khachHang: {
            soDienThoai: sdtOffline,
            hoTen: 'Khách Offline',
          },
          mucVoucherId: voucher100Id,
          dong: [
            {
              hangHoaId: hangId,
              donViId,
              soLuong: 2,
              donGia: 100000,
            },
          ],
          thanhToan: [
            {
              phuongThuc: PhuongThucTT.TIEN_MAT,
              soTien: 180000,
              tienKhachDua: 180000,
            },
          ],
        },
      ),
    ).rejects.toMatchObject({
      status: 422,
      response: { maLoi: 'DU_LIEU_KHONG_HOP_LE' },
    });

    // 6.2 Hóa đơn offline hợp lệ (không voucher) -> tự động đăng ký khách mới và tích điểm tại server
    const hdOfflineOkId = crypto.randomUUID();
    const hdOfflineOk = await banHangService.taoHoaDon(
      chiNhanhId,
      adminId,
      'QUAN_LY',
      undefined,
      hdOfflineOkId,
      {
        id: hdOfflineOkId,
        maMay: 'POS-GD5',
        caId,
        laDongBoOffline: true,
        khachHang: {
          soDienThoai: sdtOffline,
          hoTen: 'Khách Đồng Bộ Offline',
        },
        dong: [
          {
            hangHoaId: hangId,
            donViId,
            soLuong: 2,
            donGia: 100000,
          },
        ],
        thanhToan: [
          {
            phuongThuc: PhuongThucTT.TIEN_MAT,
            soTien: 200000,
            tienKhachDua: 200000,
          },
        ],
      },
    );
    expect(hdOfflineOk.diemTich).toBe(20);

    const khOffline = await prisma.khachHang.findFirstOrThrow({
      where: { chi_nhanh_id: chiNhanhId, so_dien_thoai: sdtOffline },
    });
    expect(khOffline.diem_hien_co).toBe(20);

    // 6.3 Job đối chiếu điểm (FR-KH-12): bình thường khách vừa đồng bộ khớp 100% với tổng sổ cái lich_su_diem
    const kqDoiChieu1 = await khachHangService.jobDoiChieuDiem(chiNhanhId);
    expect(
      kqDoiChieu1.danhSachLech.some((x) => x.khachHangId === khOffline.id),
    ).toBe(false);

    // Giả lập sai lệch trực tiếp cột diem_hien_co trong DB để test phát hiện lệch & tạo cảnh báo LECH_DIEM mà không tự sửa
    await prisma.khachHang.update({
      where: { id: khOffline.id },
      data: { diem_hien_co: 999 },
    });

    const kqDoiChieu2 = await khachHangService.jobDoiChieuDiem(chiNhanhId);
    const dongLechKhOffline = kqDoiChieu2.danhSachLech.find(
      (x) => x.khachHangId === khOffline.id,
    );
    expect(dongLechKhOffline).toBeTruthy();
    expect(dongLechKhOffline!.diemHienCo).toBe(999);
    expect(dongLechKhOffline!.tongSoDiemSoCai).toBe(20);

    // Kiểm tra cảnh báo LECH_DIEM đã được ghi và diem_hien_co KHÔNG bị job tự ý sửa
    const canhBaoLech = await prisma.canhBao.findFirst({
      where: {
        chi_nhanh_id: chiNhanhId,
        loai: LoaiCanhBao.LECH_DIEM,
        noi_dung: { contains: khOffline.ma_kh },
      },
      orderBy: { tao_luc: 'desc' },
    });
    expect(canhBaoLech).toBeTruthy();
    expect(canhBaoLech!.noi_dung).toContain('diem_hien_co = 999');

    const khSauJob = await prisma.khachHang.findUniqueOrThrow({
      where: { id: khOffline.id },
    });
    expect(khSauJob.diem_hien_co).toBe(999);

    // Khôi phục lại diem_hien_co = 20 để dữ liệu DB sạch sẽ
    await prisma.khachHang.update({
      where: { id: khOffline.id },
      data: { diem_hien_co: 20 },
    });
  });
});
