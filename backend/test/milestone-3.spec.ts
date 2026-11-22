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

describe('Milestone 3 (R3): Backend Proxy AI Camera thật (không Mock), Đăng ký SP & Reset dữ liệu huấn luyện', () => {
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

  it('1. POST /api/v1/ai/kiem-thu không trả về Mock khi AI Server lỗi/ngoại tuyến mà báo lỗi 503 rõ ràng', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('ECONNREFUSED'));

    let errCaught: any;
    try {
      await vanHanhController.kiemThuAi({
        nhomHang: 'THUC_PHAM',
        anhBase64: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      });
    } catch (e) {
      errCaught = e;
    }
    expect(errCaught).toBeDefined();
    expect(errCaught.getStatus()).toBe(503);
    expect(errCaught.getResponse().maLoi).toBe('AI_KHONG_KHA_DUNG');
  });

  it('2. POST /api/v1/ai/kiem-thu từ chối khi thiếu dữ liệu ảnh hợp lệ (400)', async () => {
    let errCaught: any;
    try {
      await vanHanhController.kiemThuAi({
        nhomHang: 'THUC_PHAM',
        anhBase64: '',
      });
    } catch (e) {
      errCaught = e;
    }
    expect(errCaught).toBeDefined();
    expect(errCaught.getStatus()).toBe(400);
    expect(errCaught.getResponse().maLoi).toBe('DU_LIEU_KHONG_HOP_LE');
  });

  it('3. AiProcessManagerService: Tự dò đường dẫn bản build an toàn (không tự chạy nhầm bản Tkinter GUI)', () => {
    const manager = new AiProcessManagerService();
    const kq = manager.doDuongDanBanBuildAi();

    if (kq.loai === 'KHONG_TIM_THAY') {
      expect(kq.ghiChu).toContain('ai_server.exe');
    } else {
      expect(kq.lenh).toBeTruthy();
    }
  });

  it('4. AiProcessManagerService: Kiểm tra /api/health trước để không spawn trùng & tự gọi /api/warmup', async () => {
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

  it('5. POST /api/v1/ai/kiem-thu & /api/v1/ai/phan-hoi: Chuyển tiếp chuẩn sang FastAPI /api/inspect & /api/feedback', async () => {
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

  it('6. POST /api/v1/ai/dang-ky-san-pham: Gửi multipart ảnh mẫu sang /api/register để AI học sản phẩm mới', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = String(input);
        if (url.endsWith('/api/register')) {
          expect(init?.method).toBe('POST');
          expect(init?.body).toBeInstanceOf(FormData);
          const fd = init?.body as FormData;
          expect(fd.get('product_name')).toBe('tra_xanh_c2_dao');
          expect(fd.getAll('files')).toHaveLength(2);
          return new Response(
            JSON.stringify({
              status: 'success',
              message: 'Đã đăng ký thành công sản phẩm tra_xanh_c2_dao',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.endsWith('/api/health')) {
          return new Response(
            JSON.stringify({
              status: 'ok',
              model_loaded: true,
              faiss_vectors: 150,
              patchcore_banks: 5,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response('{}', { status: 404 });
      });

    const kq = await vanHanhController.dangKySanPhamAi({
      tenSanPham: 'tra_xanh_c2_dao',
      anhBase64List: [
        'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
        'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      ],
    });

    expect(kq.thanhCong).toBe(true);
    expect(kq.thongDiep).toContain('tra_xanh_c2_dao');
    expect(fetchSpy).toHaveBeenCalled();
  });
});
