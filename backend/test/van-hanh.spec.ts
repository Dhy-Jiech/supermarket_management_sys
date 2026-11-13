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
  let vanHanhService: VanHanhService;
  let chiNhanhId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    const realtimeGateway = new RealtimeGateway();
    const khoService = new KhoService(prisma);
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
});