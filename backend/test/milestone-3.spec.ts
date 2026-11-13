import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { KiemKeService } from '../src/modules/kiem-ke/kiem-ke.service';
import { KhachHangService } from '../src/modules/khach-hang/khach-hang.service';
import { ThanhToanService } from '../src/modules/thanh-toan/thanh-toan.service';
import { VanHanhService } from '../src/modules/van-hanh/van-hanh.service';
import { VanHanhController } from '../src/modules/van-hanh/van-hanh.controller';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';
import { SepayAdapter } from '../src/adapters/thanh-toan/sepay.adapter';

describe('Milestone 3 (R3): Backend Proxy Endpoint Kiểm thử Ngoại quan AI (POST /api/v1/ai/kiem-thu)', () => {
  let prisma: PrismaService;
  let vanHanhService: VanHanhService;
  let vanHanhController: VanHanhController;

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

    vanHanhController = new VanHanhController(vanHanhService);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('1. POST /api/v1/ai/kiem-thu với nhóm Thực phẩm đóng gói (THUC_PHAM): Ngưỡng 0.85, 3 tiêu chí và kết luận ĐẠT', async () => {
    const res = await vanHanhController.kiemThuAi({
      nhomHang: 'THUC_PHAM',
      anhBase64: 'data:image/jpeg;base64,mockframe_thucpham',
      maHang: 'SUA001',
    });

    expect(res).toBeDefined();
    expect(res.nhomHang).toBe('THUC_PHAM');
    expect(res.nguongDat).toBe(0.85);
    expect(res.diemTongHop).toBeGreaterThanOrEqual(0.85);
    expect(res.ketLuan).toBe('DAT');
    expect(res.tieuChi).toHaveLength(3);
    expect(res.tieuChi.map((t) => t.maTieuChi)).toEqual([
      'bao_bi',
      'ma_vach',
      'han_dung',
    ]);
    expect(res.nhanDien?.maHangGoiY).toBe('SUA001');
    expect(res.nhanDien?.maVachPhatHien).toBe('8934673100112');
  });

  it('2. POST /api/v1/ai/kiem-thu với nhóm Đồ gia dụng (GIA_DUNG): Ngưỡng 0.80, 3 tiêu chí và kết luận ĐẠT', async () => {
    const res = await vanHanhController.kiemThuAi({
      nhomHang: 'GIA_DUNG',
      anhBase64: 'data:image/jpeg;base64,mockframe_giadung',
      maHang: 'GD002',
    });

    expect(res).toBeDefined();
    expect(res.nhomHang).toBe('GIA_DUNG');
    expect(res.nguongDat).toBe(0.8);
    expect(res.diemTongHop).toBeGreaterThanOrEqual(0.8);
    expect(res.ketLuan).toBe('DAT');
    expect(res.tieuChi).toHaveLength(3);
    expect(res.tieuChi.map((t) => t.maTieuChi)).toEqual([
      'hinh_dang',
      'nhan_mac',
      'be_mat',
    ]);
    expect(res.nhanDien?.maHangGoiY).toBe('GD002');
  });

  it('3. POST /api/v1/ai/kiem-thu với nhóm Rau củ quả (RAU_CU): Ngưỡng 0.75, 3 tiêu chí và kết luận ĐẠT', async () => {
    const res = await vanHanhController.kiemThuAi({
      nhomHang: 'RAU_CU',
      anhBase64: 'data:image/jpeg;base64,mockframe_raucu',
      maHang: 'TAO001',
    });

    expect(res).toBeDefined();
    expect(res.nhomHang).toBe('RAU_CU');
    expect(res.nguongDat).toBe(0.75);
    expect(res.diemTongHop).toBeGreaterThanOrEqual(0.75);
    expect(res.ketLuan).toBe('DAT');
    expect(res.tieuChi).toHaveLength(3);
    expect(res.tieuChi.map((t) => t.maTieuChi)).toEqual([
      'tuoi_moi',
      'chung_loai',
      'khong_khuyet_tat',
    ]);
    expect(res.nhanDien?.maHangGoiY).toBe('TAO001');
  });

  it('4. POST /api/v1/ai/kiem-thu với epKetQua = LOI: Trả về kết luận LOI kèm danh sách lý do lỗi', async () => {
    const res = await vanHanhController.kiemThuAi({
      nhomHang: 'THUC_PHAM',
      anhBase64: 'data:image/jpeg;base64,mockframe_loi',
      epKetQua: 'LOI',
    });

    expect(res).toBeDefined();
    expect(res.ketLuan).toBe('LOI');
    expect(res.diemTongHop).toBeLessThan(0.85);
    expect(res.lyDoLoi?.length).toBeGreaterThan(0);
  });
});

