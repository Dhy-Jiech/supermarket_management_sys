import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { KiemKeService } from '../src/modules/kiem-ke/kiem-ke.service';
import { KhachHangService } from '../src/modules/khach-hang/khach-hang.service';
import { ThanhToanService } from '../src/modules/thanh-toan/thanh-toan.service';
import { VanHanhService } from '../src/modules/van-hanh/van-hanh.service';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';
import { SepayAdapter } from '../src/adapters/thanh-toan/sepay.adapter';

describe('Hoàn thiện Vận hành: Sức khỏe hệ thống GET /suc-khoe, Đồng bộ Outbox, Chạy bù Job khởi động & Giám sát Sao lưu (SRS 4.2, 4.3, 4.5, 10.4, NFR-12, NFR-13)', () => {
  let prisma: PrismaService;
  let khoService: KhoService;
  let vanHanhService: VanHanhService;
  let chiNhanhId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    const realtimeGateway = new RealtimeGateway();
    khoService = new KhoService(prisma);
    const kiemKeService = new KiemKeService(prisma, khoService);
    const khachHangService = new KhachHangService(prisma);
    const sepayAdapter = new SepayAdapter();
    const thanhToanService = new ThanhToanService(
      prisma,
      sepayAdapter,
      realtimeGateway,
    );

    vanHanhService = new VanHanhService(
      prisma,
      khoService,
      kiemKeService,
      khachHangService,
      thanhToanService,
      realtimeGateway,
    );

    const cn = await prisma.chiNhanh.findFirstOrThrow();
    chiNhanhId = cn.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('1. NFR-12 & SRS 4.5: Kiểm tra sức khỏe hệ thống (GET /suc-khoe) trả trạng thái CSDL OK, đĩa trống và phiên bản API/POS', async () => {
    const sk = await vanHanhService.kiemTraSucKhoe();
    expect(sk.csdl).toBe('OK');
    expect(sk.trangThai).toBe('TOT');
    expect(sk.phienBanApi).toBeTruthy();
    expect(sk.phienBanToiThieuPos).toBeTruthy();
    expect(typeof sk.hangDoiOutboxChuaPhat).toBe('number');
  });

  it('2. SRS 4.2 & 4.3: Worker đồng bộ su_kien_outbox phát sự kiện chưa phát và đánh dấu da_phat_luc (idempotent)', async () => {
    const suKienMoi = await prisma.suKienOutbox.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ten_su_kien: 'TonThap',
        noi_dung: {
          hangHoaId: '00000000-0000-7000-8000-000000000001',
          tonHienTai: 2,
          slDeXuatMua: 10,
        },
      },
    });
    expect(suKienMoi.da_phat_luc).toBeNull();

    const kqLan1 = await vanHanhService.dongBoOutbox(chiNhanhId, 5000);
    expect(kqLan1.soSuKienDaPhat).toBeGreaterThanOrEqual(1);

    const sauKhiPhat = await prisma.suKienOutbox.findUniqueOrThrow({
      where: { id: suKienMoi.id },
    });
    expect(sauKhiPhat.da_phat_luc).toBeTruthy();
    expect(sauKhiPhat.so_lan_thu).toBe(1);

    // Chạy lại lần 2 -> sự kiện đã phát không bị tăng so_lan_thu lần nữa (idempotent)
    await vanHanhService.dongBoOutbox(chiNhanhId, 5000);
    const sauKhiPhatLan2 = await prisma.suKienOutbox.findUniqueOrThrow({
      where: { id: suKienMoi.id },
    });
    expect(sauKhiPhatLan2.so_lan_thu).toBe(1);
  });

  it('3. SRS 4.3: Cơ chế chạy bù khi khởi động (chayBuKhiKhoiDong) và tra cứu lịch sử lan_chay_job', async () => {
    const kqChayBu = await vanHanhService.chayBuKhiKhoiDong(chiNhanhId);
    expect(kqChayBu.thoiGianKiemTra).toBeTruthy();

    // Lần gọi tiếp theo trong cùng ngày chắc chắn nhận diện đã chạy quet-han-su-dung hôm nay
    const kqChayBuLan2 = await vanHanhService.chayBuKhiKhoiDong(chiNhanhId);
    expect(kqChayBuLan2.daChayBuQuetHan).toBe(false);

    const lichSu = await vanHanhService.layDanhSachLanChayJob(
      'quet-han-su-dung',
      10,
    );
    expect(lichSu.length).toBeGreaterThanOrEqual(1);
    expect(lichSu[0].trang_thai).toBe('THANH_CONG');
  });

  it('4. SRS 10.4 & NFR-13: Ghi nhận sao lưu thành công & tạo cảnh báo khẩn cấp khi sao lưu pg_dump thất bại', async () => {
    // 4.1 Sao lưu thành công
    const kqOk = await vanHanhService.ghiNhanKetQuaSaoLuu(chiNhanhId, {
      thanhCong: true,
      duongDanTep: 'E:/SaoLuuNgoaiMayChu/sieuthi_mini/ngay/sieuthi_mini_test.dump',
      kichThuocByte: 2048000,
    });
    expect(kqOk.lanChayJob.trang_thai).toBe('THANH_CONG');
    expect(kqOk.canhBaoLoi).toBeNull();

    // 4.2 Sao lưu thất bại -> ghi lan_chay_job THAT_BAI và tạo canh_bao mức 3 cho Quản lý
    const kqLoi = await vanHanhService.ghiNhanKetQuaSaoLuu(chiNhanhId, {
      thanhCong: false,
      thongBaoLoi: 'Ổ đĩa ngoài E: bị ngắt kết nối khi đang chạy pg_dump',
    });
    expect(kqLoi.lanChayJob.trang_thai).toBe('THAT_BAI');
    expect(kqLoi.canhBaoLoi).toBeTruthy();
    expect(kqLoi.canhBaoLoi!.muc_do).toBe(3);
    expect(kqLoi.canhBaoLoi!.noi_dung).toContain('LỖI SAO LƯU CSDL');
  });

  it('5. Tự động dọn dẹp và xóa vĩnh viễn dữ liệu xóa mềm quá 30 ngày theo cấu hình he_thong.so_ngay_luu_thung_rac', async () => {
    const quaHan = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
    const conHan = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);

    const nhomQuaHan = await prisma.nhomHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_nhom: `NH_QH_${Date.now()}`,
        ten_nhom: 'Nhóm test quá hạn thùng rác',
        da_xoa_luc: quaHan,
      },
    });
    const nhomConHan = await prisma.nhomHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_nhom: `NH_CH_${Date.now()}`,
        ten_nhom: 'Nhóm test còn hạn thùng rác',
        da_xoa_luc: conHan,
      },
    });

    const kq = await vanHanhService.donDepDuLieuDaXoa(chiNhanhId);
    expect(kq.soNgayLuu).toBeGreaterThanOrEqual(1);
    expect(kq.tongDaXoa).toBeGreaterThanOrEqual(1);

    const timQuaHan = await prisma.nhomHang.findUnique({ where: { id: nhomQuaHan.id } });
    const timConHan = await prisma.nhomHang.findUnique({ where: { id: nhomConHan.id } });
    expect(timQuaHan).toBeNull();
    expect(timConHan).not.toBeNull();

    await prisma.nhomHang.delete({ where: { id: nhomConHan.id } });
  });

  it('6. Xóa vĩnh viễn trong Thùng rác cho bản ghi đã phát sinh giao dịch lịch sử không bị lỗi FK, giữ nguyên lịch sử và cho phép tái sử dụng mã/SĐT', async () => {
    const { xoaVinhVienBanGhi, khoiPhucBanGhi } = await import(
      '../src/common/utils/xoa-mem.util'
    );
    const suf = Date.now().toString().slice(-6);
    const maNhom = `NH_PURGE_${suf}`;
    const maHang = `HH_PURGE_${suf}`;
    const maVach = `893999${suf}`;
    const maNcc = `NCC_PURGE_${suf}`;
    const sdt = `0988${suf}`;

    const nhom = await prisma.nhomHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_nhom: maNhom,
        ten_nhom: 'Nhóm test xóa vĩnh viễn có lịch sử',
      },
    });
    const hh = await prisma.hangHoa.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        nhom_hang_id: nhom.id,
        ma_hang: maHang,
        ten_hang: 'Sản phẩm test xóa vĩnh viễn có lịch sử',
        ten_khong_dau: 'san pham test xoa vinh vien co lich su',
        ma_vach: maVach,
        don_vi_co_so: 'Chai',
        da_xoa_luc: new Date(),
        don_vi_quy_dois: {
          create: {
            ma_dv: `CHAI_${suf}`,
            ten_dv: 'Chai',
            ma_vach: maVach,
            he_so_quy_doi: 1,
            gia_ban: 15000,
            la_co_so: true,
          },
        },
      },
      include: { don_vi_quy_dois: true },
    });
    // Phát sinh giao dịch lịch sử (LoHang gắn FK tới HangHoa)
    const lo = await prisma.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: hh.id,
        ma_lo: `LO_PURGE_${suf}`,
        so_luong_ton: 10,
        gia_von: 10000,
      },
    });

    const ncc = await prisma.nhaCungCap.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_ncc: maNcc,
        ten_ncc: 'NCC test xóa vĩnh viễn có lịch sử',
        da_xoa_luc: new Date(),
      },
    });
    const donDat = await prisma.congNoNCC.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ncc_id: ncc.id,
        loai: 'GHI_NO',
        so_tien: 100000,
      },
    });

    const kh = await prisma.khachHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_kh: `KH_PURGE_${suf}`,
        so_dien_thoai: sdt,
        ho_ten: 'Khách hàng test xóa vĩnh viễn có lịch sử',
        da_xoa_luc: new Date(),
      },
    });
    const lsDiem = await prisma.lichSuDiem.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        khach_hang_id: kh.id,
        loai: 'TICH_DIEM',
        so_diem: 10,
        so_du_sau: 10,
      },
    });

    // 1. Xóa vĩnh viễn HangHoa, NhaCungCap, KhachHang -> không lỗi FK, đánh dấu da_xoa_vinh_vien_luc
    const kqHh = await xoaVinhVienBanGhi(
      prisma.hangHoa,
      chiNhanhId,
      hh.id,
      'Hàng hóa',
      async (id) => {
        await prisma.donViQuyDoi.updateMany({
          where: { hang_hoa_id: id },
          data: { da_xoa_vinh_vien_luc: new Date() },
        });
      },
    );
    expect(kqHh.daXoaVinhVien).toBe(true);
    expect(kqHh.kieuXoa).toBe('AN_LICH_SU');

    const kqNcc = await xoaVinhVienBanGhi(prisma.nhaCungCap, chiNhanhId, ncc.id, 'Nhà cung cấp');
    expect(kqNcc.daXoaVinhVien).toBe(true);
    expect(kqNcc.kieuXoa).toBe('AN_LICH_SU');

    const kqKh = await xoaVinhVienBanGhi(prisma.khachHang, chiNhanhId, kh.id, 'Khách hàng');
    expect(kqKh.daXoaVinhVien).toBe(true);
    expect(kqKh.kieuXoa).toBe('AN_LICH_SU');

    // 2. Không thể khôi phục bản ghi đã xóa vĩnh viễn
    await expect(
      khoiPhucBanGhi(prisma.hangHoa, chiNhanhId, hh.id, 'Hàng hóa'),
    ).rejects.toThrow();

    // 3. Dữ liệu giao dịch lịch sử vẫn toàn vẹn 100%
    const loDb = await prisma.loHang.findUnique({ where: { id: lo.id } });
    const donDb = await prisma.congNoNCC.findUnique({ where: { id: donDat.id } });
    const diemDb = await prisma.lichSuDiem.findUnique({ where: { id: lsDiem.id } });
    expect(loDb).not.toBeNull();
    expect(donDb).not.toBeNull();
    expect(diemDb).not.toBeNull();

    // 4. Cho phép tạo mới bản ghi trùng ma_hang, ma_vach, ma_ncc, so_dien_thoai nhờ Partial Unique Index
    const hhMoi = await prisma.hangHoa.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        nhom_hang_id: nhom.id,
        ma_hang: maHang,
        ten_hang: 'Sản phẩm mới tái sử dụng mã',
        ten_khong_dau: 'san pham moi tai su dung ma',
        ma_vach: maVach,
        don_vi_co_so: 'Chai',
        don_vi_quy_dois: {
          create: {
            ma_dv: `CHAI_MOI_${suf}`,
            ten_dv: 'Chai',
            ma_vach: maVach,
            he_so_quy_doi: 1,
            gia_ban: 16000,
            la_co_so: true,
          },
        },
      },
    });
    const nccMoi = await prisma.nhaCungCap.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_ncc: maNcc,
        ten_ncc: 'NCC mới tái sử dụng mã',
      },
    });
    const khMoi = await prisma.khachHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_kh: `KH_PURGE_${suf}`,
        so_dien_thoai: sdt,
        ho_ten: 'Khách hàng mới tái sử dụng SĐT',
      },
    });
    expect(hhMoi.ma_hang).toBe(maHang);
    expect(nccMoi.ma_ncc).toBe(maNcc);
    expect(khMoi.so_dien_thoai).toBe(sdt);

    // Dọn dẹp dữ liệu test
    await prisma.lichSuDiem.delete({ where: { id: lsDiem.id } });
    await prisma.congNoNCC.delete({ where: { id: donDat.id } });
    await prisma.loHang.delete({ where: { id: lo.id } });
    await prisma.hangHoa.deleteMany({ where: { id: { in: [hh.id, hhMoi.id] } } });
    await prisma.nhaCungCap.deleteMany({ where: { id: { in: [ncc.id, nccMoi.id] } } });
    await prisma.khachHang.deleteMany({ where: { id: { in: [kh.id, khMoi.id] } } });
    await prisma.nhomHang.delete({ where: { id: nhom.id } });
  });

  it('Phân loại thông báo theo category/severity, thống kê chưa đọc và đánh dấu đã đọc theo từng mục', async () => {
    const suf = Date.now().toString().slice(-6);
    const cbKho = await prisma.canhBao.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        loai: 'CAN_DATE',
        nhom_thong_bao: 'TON_KHO',
        muc_do_nghiem_trong: 'KHAN_CAP',
        tieu_de: `Test kho ${suf}`,
        muc_do: 2,
        noi_dung: `Nội dung kho ${suf}`,
      },
    });
    const cbMua = await prisma.canhBao.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        loai: 'GIA_NHAP',
        nhom_thong_bao: 'MUA_HANG',
        muc_do_nghiem_trong: 'CANH_BAO',
        tieu_de: `Test mua hàng ${suf}`,
        muc_do: 2,
        noi_dung: `Nội dung mua hàng ${suf}`,
      },
    });
    const cbDon = await prisma.canhBao.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        loai: 'GIAM_TAY',
        nhom_thong_bao: 'DON_HANG',
        muc_do_nghiem_trong: 'THONG_TIN',
        tieu_de: `Test đơn hàng ${suf}`,
        muc_do: 1,
        noi_dung: `Nội dung đơn hàng ${suf}`,
      },
    });

    try {
      const locPurchase = await khoService.layDanhSachCanhBao(
        chiNhanhId,
        undefined,
        false,
        'purchase',
      );
      expect(locPurchase.some((c) => c.id === cbMua.id)).toBe(true);
      expect(locPurchase.every((c) => c.category === 'purchase')).toBe(true);

      const locCritical = await khoService.layDanhSachCanhBao(
        chiNhanhId,
        undefined,
        false,
        undefined,
        'critical',
        200,
      );
      expect(locCritical.some((c) => c.id === cbKho.id)).toBe(true);
      expect(locCritical.every((c) => c.severity === 'critical')).toBe(true);

      const thongKeTruoc = await khoService.layThongKeCanhBaoChuaDoc(chiNhanhId);
      expect(thongKeTruoc.byCategory.inventory).toBeGreaterThanOrEqual(1);
      expect(thongKeTruoc.byCategory.purchase).toBeGreaterThanOrEqual(1);
      expect(thongKeTruoc.byCategory.order).toBeGreaterThanOrEqual(1);

      await khoService.danhDauDaXemTatCa(chiNhanhId, 'purchase');

      const muaSau = await prisma.canhBao.findUnique({ where: { id: cbMua.id } });
      const donSau = await prisma.canhBao.findUnique({ where: { id: cbDon.id } });
      expect(muaSau?.da_xem).toBe(true);
      expect(donSau?.da_xem).toBe(false);
    } finally {
      await prisma.canhBao.deleteMany({
        where: { id: { in: [cbKho.id, cbMua.id, cbDon.id] } },
      });
    }
  });
});