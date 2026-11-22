import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { KiemKeService } from '../src/modules/kiem-ke/kiem-ke.service';
import { KhachHangService } from '../src/modules/khach-hang/khach-hang.service';
import { ThanhToanService } from '../src/modules/thanh-toan/thanh-toan.service';
import { VanHanhService } from '../src/modules/van-hanh/van-hanh.service';
import { VanHanhController } from '../src/modules/van-hanh/van-hanh.controller';
import { AiProcessManagerService } from '../src/modules/van-hanh/ai-process-manager.service';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';
import { SepayAdapter } from '../src/adapters/thanh-toan/sepay.adapter';

describe('Milestone 3 (R3): Backend Proxy Endpoint Kiểm thử Ngoại quan AI & AiProcessManager', () => {
  let prisma: PrismaService;
  let aiProcessManager: AiProcessManagerService;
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
    aiProcessManager = new AiProcessManagerService();

    vanHanhService = new VanHanhService(
      prisma,
      khoService,
      kiemKeService,
      khachHangService,
      thanhToanService,
      realtimeGateway,
      aiProcessManager,
    );

    vanHanhController = new VanHanhController(vanHanhService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.AI_SERVER_EXE_PATH;
    delete process.env.AI_SERVER_CMD;
  });

  afterAll(async () => {
    aiProcessManager.onModuleDestroy();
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

  it('5. AiProcessManagerService: Tự dò đường dẫn bản build an toàn (không tự chạy nhầm bản Tkinter GUI)', () => {
    const manager = new AiProcessManagerService();
    const kq = manager.doDuongDanBanBuildAi();

    // Khi repo chưa có ai_server.exe (chỉ có bản GUI SupermarketDefectAI.exe), không được tự spawn bản GUI
    if (kq.loai === 'KHONG_TIM_THAY') {
      expect(kq.ghiChu).toContain('ai_server.exe');
    } else {
      expect(kq.lenh).toBeTruthy();
    }
  });

  it('6. AiProcessManagerService: Kiểm tra /api/health trước để không spawn trùng & tự gọi /api/warmup', async () => {
    const manager = new AiProcessManagerService();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith('/api/health')) {
          return new Response(
            JSON.stringify({
              status: 'ok',
              model_loaded: false,
              faiss_vectors: 0,
              patchcore_banks: 0,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.endsWith('/api/warmup')) {
          return new Response(
            JSON.stringify({
              status: 'ready',
              elapsed_ms: 420.5,
              faiss_vectors: 92,
              patchcore_banks: 5,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response('{}', { status: 404 });
      });

    await manager.khoiChayVaNapSanNen();

    const trangThai = manager.layTrangThai();
    expect(trangThai.trangThai).toBe('SAN_SANG');
    expect(trangThai.modelLoaded).toBe(true);
    expect(trangThai.daTuKhoiChay).toBe(false);
    expect(trangThai.faissVectors).toBe(92);
    expect(trangThai.patchcoreBanks).toBe(5);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('7. POST /api/v1/ai/kiem-thu & /api/v1/ai/phan-hoi: Chuyển tiếp chuẩn sang FastAPI /api/inspect & /api/feedback', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = String(input);
        if (url.endsWith('/api/inspect')) {
          expect(init?.method).toBe('POST');
          expect(init?.body).toBeInstanceOf(FormData);
          return new Response(
            JSON.stringify({
              status: 'success',
              elapsed_ms: 145.2,
              count: 1,
              has_defect: true,
              annotated_image: 'data:image/jpeg;base64,annotated123',
              detections: [
                {
                  product_key: 'chai_coca_390ml',
                  name: 'Chai Coca 390ml',
                  sim_score: 0.91,
                  is_defective: true,
                  yolo_defects: ['Mop meo / Bien dang (0.78)'],
                  anomaly_score: 0.82,
                  threshold: 0.55,
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.endsWith('/api/feedback')) {
          return new Response(
            JSON.stringify({
              status: 'success',
              data: { ok: true, msg: 'Đã lưu phản hồi Active Learning' },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response('{}', { status: 404 });
      });

    const kq = (await vanHanhController.kiemThuAi({
      nhomHang: 'THUC_PHAM',
      anhBase64: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    })) as Record<string, any>;

    expect(kq.nguonKetQua).toBe('AI_SERVICE');
    expect(kq.ketLuan).toBe('LOI');
    expect(kq.anhKhoanhVung).toBe('data:image/jpeg;base64,annotated123');
    expect(kq.nhanDien?.tenSanPhanGoiY).toBe('Chai Coca 390ml');
    expect(kq.lyDoLoi?.length).toBeGreaterThan(0);

    const phanHoi = await vanHanhController.guiPhanHoiAi({
      cheDo: 'reward_correct',
    });
    expect(phanHoi.thanhCong).toBe(true);
    expect(phanHoi.thongDiep).toContain('Active Learning');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});

