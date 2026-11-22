import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ChildProcess, spawn, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

export type TrangThaiTienTrinhAi =
  | 'CHUA_KHOI_CHAY'
  | 'DANG_KHOI_DONG'
  | 'DANG_WARMUP'
  | 'SAN_SANG'
  | 'KHONG_KHA_DUNG';

export interface ThongTinTrangThaiAi {
  trangThai: TrangThaiTienTrinhAi;
  url: string;
  duongDanThucThi: string | null;
  daTuKhoiChay: boolean;
  modelLoaded: boolean;
  faissVectors: number;
  patchcoreBanks: number;
  thoiGianWarmupMs: number | null;
  thongBao: string;
  capNhatLuc: string;
}

interface KetQuaHealthAi {
  ok: boolean;
  modelLoaded: boolean;
  faissVectors: number;
  patchcoreBanks: number;
}

interface KetQuaDoDuongDanAi {
  loai: 'EXE' | 'CMD' | 'KHONG_TIM_THAY';
  lenh: string | null;
  thamSo: string[];
  thuMucLamViec: string | null;
  ghiChu: string;
}

@Injectable()
export class AiProcessManagerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AiProcessManagerService.name);

  private tienTrinhCon: ChildProcess | null = null;
  private dangKhoiDongPromise: Promise<void> | null = null;
  private daDangKySignal = false;
  private daHuy = false;

  private trangThaiHienTai: ThongTinTrangThaiAi = {
    trangThai: 'CHUA_KHOI_CHAY',
    url: this.layAiUrl(),
    duongDanThucThi: null,
    daTuKhoiChay: false,
    modelLoaded: false,
    faissVectors: 0,
    patchcoreBanks: 0,
    thoiGianWarmupMs: null,
    thongBao: 'Chưa khởi tạo dịch vụ AI Camera.',
    capNhatLuc: new Date().toISOString(),
  };

  layAiUrl(): string {
    return (process.env.AI_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
  }

  layTrangThai(): ThongTinTrangThaiAi {
    return {
      ...this.trangThaiHienTai,
      url: this.layAiUrl(),
    };
  }

  private capNhatTrangThai(
    phanCapNhat: Partial<ThongTinTrangThaiAi>,
  ): ThongTinTrangThaiAi {
    this.trangThaiHienTai = {
      ...this.trangThaiHienTai,
      ...phanCapNhat,
      url: this.layAiUrl(),
      capNhatLuc: new Date().toISOString(),
    };
    return this.layTrangThai();
  }

  /**
   * Tự dò đường dẫn bản build HTTP server AI (ai_server.exe) hoặc lệnh chạy Python tùy chỉnh.
   * Không tự động spawn SupermarketDefectAI.exe mặc định vì đó là bản đóng gói Tkinter GUI.
   */
  doDuongDanBanBuildAi(): KetQuaDoDuongDanAi {
    const cmdTuyChinh = process.env.AI_SERVER_CMD?.trim();
    if (cmdTuyChinh) {
      const argsRaw = process.env.AI_SERVER_ARGS?.trim() || '';
      const thamSo = argsRaw ? argsRaw.split(/\s+/).filter(Boolean) : [];
      const thuMuc = process.env.AI_SERVER_CWD?.trim()
        ? path.resolve(process.env.AI_SERVER_CWD.trim())
        : process.cwd();
      return {
        loai: 'CMD',
        lenh: cmdTuyChinh,
        thamSo,
        thuMucLamViec: thuMuc,
        ghiChu: `Sử dụng lệnh cấu hình AI_SERVER_CMD: ${cmdTuyChinh}`,
      };
    }

    const duongDanEnv = process.env.AI_SERVER_EXE_PATH?.trim();
    if (duongDanEnv) {
      const resolved = path.resolve(duongDanEnv);
      if (fs.existsSync(resolved)) {
        return {
          loai: 'EXE',
          lenh: resolved,
          thamSo: [],
          thuMucLamViec: process.env.AI_SERVER_CWD?.trim()
            ? path.resolve(process.env.AI_SERVER_CWD.trim())
            : path.dirname(resolved),
          ghiChu: `Sử dụng AI_SERVER_EXE_PATH: ${resolved}`,
        };
      }
      return {
        loai: 'KHONG_TIM_THAY',
        lenh: resolved,
        thamSo: [],
        thuMucLamViec: null,
        ghiChu: `Không tìm thấy tệp thực thi tại AI_SERVER_EXE_PATH (${resolved}).`,
      };
    }

    // Dò các vị trí chuẩn trong monorepo (tương thích chạy từ root, backend/, hoặc bản đóng gói)
    const gocUngVien = Array.from(
      new Set([
        process.cwd(),
        path.resolve(process.cwd(), '..'),
        path.resolve(__dirname, '../../../..'),
        path.resolve(__dirname, '../../../../..'),
      ]),
    );

    const duongDanTuongDoi = [
      path.join('SupermarketDefectAI', 'ai_server.exe'),
      path.join('ai_server', 'ai_server.exe'),
      path.join('ai-service', 'ai_server.exe'),
    ];

    for (const goc of gocUngVien) {
      for (const rel of duongDanTuongDoi) {
        const candidate = path.join(goc, rel);
        if (fs.existsSync(candidate)) {
          return {
            loai: 'EXE',
            lenh: candidate,
            thamSo: [],
            thuMucLamViec: path.dirname(candidate),
            ghiChu: `Tự động phát hiện bản build AI server tại ${candidate}`,
          };
        }
      }
    }

    // Kiểm tra xem có bản GUI SupermarketDefectAI.exe hay không để thông báo hướng dẫn rõ ràng
    for (const goc of gocUngVien) {
      const guiExe = path.join(goc, 'SupermarketDefectAI', 'SupermarketDefectAI.exe');
      if (fs.existsSync(guiExe)) {
        return {
          loai: 'KHONG_TIM_THAY',
          lenh: null,
          thamSo: [],
          thuMucLamViec: path.dirname(guiExe),
          ghiChu:
            'Đã thấy SupermarketDefectAI/SupermarketDefectAI.exe (bản Tkinter GUI) nhưng chưa có SupermarketDefectAI/ai_server.exe (HTTP server). Đang dùng chế độ giả lập an toàn.',
        };
      }
    }

    return {
      loai: 'KHONG_TIM_THAY',
      lenh: null,
      thamSo: [],
      thuMucLamViec: null,
      ghiChu:
        'Chưa tìm thấy bản build SupermarketDefectAI/ai_server.exe. Đang dùng chế độ giả lập an toàn.',
    };
  }

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') {
      return;
    }

    const tuDongBat =
      (process.env.AI_AUTO_START ?? 'true').trim().toLowerCase() !== 'false';
    if (!tuDongBat) {
      this.capNhatTrangThai({
        trangThai: 'KHONG_KHA_DUNG',
        thongBao: 'Tự động khởi chạy AI đã tắt (AI_AUTO_START=false).',
      });
      return;
    }

    this.dangKyXuLyThoatHeThong();

    // Khởi chạy hoàn toàn bất đồng bộ (non-blocking), không chặn NestJS boot
    void this.khoiChayVaNapSanNen();
  }

  onModuleDestroy(): void {
    this.daHuy = true;
    this.tatTienTrinhCon();
  }

  private dangKyXuLyThoatHeThong(): void {
    if (this.daDangKySignal) return;
    this.daDangKySignal = true;

    const donDep = () => {
      this.daHuy = true;
      this.tatTienTrinhCon();
    };

    process.once('SIGINT', donDep);
    process.once('SIGTERM', donDep);
    process.once('exit', donDep);
  }

  /**
   * Chu trình preload & warmup ngầm:
   * 1. Kiểm tra /api/health trước để không spawn trùng lặp.
   * 2. Nếu chưa chạy -> spawn ai_server.exe (hoặc AI_SERVER_CMD) ở chế độ nền.
   * 3. Polling /api/health cho tới khi server lắng nghe.
   * 4. Tự động gọi POST /api/warmup để nạp sẵn model vào RAM.
   */
  khoiChayVaNapSanNen(): Promise<void> {
    if (this.dangKhoiDongPromise) {
      return this.dangKhoiDongPromise;
    }

    this.dangKhoiDongPromise = (async () => {
      try {
        // Bước 1: Kiểm tra service AI đã chạy sẵn chưa
        const healthBanDau = await this.kiemTraHealthAi(2000);
        if (healthBanDau.ok) {
          this.logger.log(
            `Phát hiện dịch vụ AI đang chạy sẵn tại ${this.layAiUrl()} (model_loaded=${healthBanDau.modelLoaded}). Không spawn trùng lặp.`,
          );
          if (healthBanDau.modelLoaded) {
            this.capNhatTrangThai({
              trangThai: 'SAN_SANG',
              modelLoaded: true,
              faissVectors: healthBanDau.faissVectors,
              patchcoreBanks: healthBanDau.patchcoreBanks,
              thongBao: 'Dịch vụ AI Camera đã sẵn sàng.',
            });
            return;
          }
          await this.goiWarmupAi();
          return;
        }

        // Bước 2: Tự dò đường dẫn bản build AI server
        const nguonBuild = this.doDuongDanBanBuildAi();
        if (nguonBuild.loai === 'KHONG_TIM_THAY' || !nguonBuild.lenh) {
          this.logger.warn(nguonBuild.ghiChu);
          this.capNhatTrangThai({
            trangThai: 'KHONG_KHA_DUNG',
            duongDanThucThi: nguonBuild.lenh,
            daTuKhoiChay: false,
            modelLoaded: false,
            thongBao: nguonBuild.ghiChu,
          });
          return;
        }

        // Bước 3: Spawn tiến trình AI chạy nền (non-blocking)
        this.capNhatTrangThai({
          trangThai: 'DANG_KHOI_DONG',
          duongDanThucThi: nguonBuild.lenh,
          daTuKhoiChay: true,
          modelLoaded: false,
          thongBao: 'Đang khởi chạy tiến trình AI Camera ở chế độ nền...',
        });

        this.logger.log(
          `Khởi chạy nền tiến trình AI: ${nguonBuild.lenh} (cwd=${nguonBuild.thuMucLamViec})`,
        );

        const proc = spawn(nguonBuild.lenh, nguonBuild.thamSo, {
          cwd: nguonBuild.thuMucLamViec || undefined,
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe'],
          env: {
            ...process.env,
            ...(nguonBuild.thuMucLamViec
              ? { SUPERMARKET_AI_BASE_DIR: nguonBuild.thuMucLamViec }
              : {}),
          },
        });
        this.tienTrinhCon = proc;

        proc.stdout?.on('data', (chunk: Buffer) => {
          const line = chunk.toString('utf8').trim();
          if (line) {
            this.logger.debug(`[AI] ${line.slice(0, 240)}`);
          }
        });
        proc.stderr?.on('data', (chunk: Buffer) => {
          const line = chunk.toString('utf8').trim();
          if (line) {
            if (line.includes('Traceback') || line.includes('ERROR')) {
              this.logger.warn(`[AI:err] ${line.slice(-2500)}`);
            } else {
              this.logger.debug(`[AI:err] ${line.slice(-500)}`);
            }
          }
        });

        let daThoatSom = false;
        let maThoatSom: number | null = null;
        proc.on('exit', (code) => {
          daThoatSom = true;
          maThoatSom = code;
          if (this.tienTrinhCon === proc) {
            this.tienTrinhCon = null;
          }
          if (!this.daHuy) {
            this.logger.warn(`Tiến trình AI con đã dừng (exit code=${code}).`);
            this.capNhatTrangThai({
              trangThai: 'KHONG_KHA_DUNG',
              modelLoaded: false,
              thongBao: `Tiến trình AI đã dừng (mã thoát ${code ?? 'không rõ'}).`,
            });
          }
        });

        proc.on('error', (err) => {
          daThoatSom = true;
          this.logger.warn(`Không thể khởi chạy tiến trình AI: ${err.message}`);
          if (this.tienTrinhCon === proc) {
            this.tienTrinhCon = null;
          }
          this.capNhatTrangThai({
            trangThai: 'KHONG_KHA_DUNG',
            modelLoaded: false,
            thongBao: `Lỗi khởi chạy tiến trình AI: ${err.message}`,
          });
        });

        // Bước 4: Polling /api/health cho tới khi server lắng nghe (tối đa 90 giây)
        const maxLanThu = Number(process.env.AI_HEALTH_MAX_RETRIES || 90);
        const khoangChoMs = Number(process.env.AI_HEALTH_POLL_MS || 1000);
        let daSanSangCong = false;
        let healthCuoi: KetQuaHealthAi = {
          ok: false,
          modelLoaded: false,
          faissVectors: 0,
          patchcoreBanks: 0,
        };

        for (let lan = 0; lan < maxLanThu; lan++) {
          if (this.daHuy || daThoatSom) break;
          await new Promise((resolve) => setTimeout(resolve, khoangChoMs));
          if (this.daHuy || daThoatSom) break;

          healthCuoi = await this.kiemTraHealthAi(2000);
          if (healthCuoi.ok) {
            daSanSangCong = true;
            break;
          }
        }

        if (this.daHuy) return;

        if (!daSanSangCong) {
          this.capNhatTrangThai({
            trangThai: 'KHONG_KHA_DUNG',
            modelLoaded: false,
            thongBao: daThoatSom
              ? `Tiến trình AI thoát sớm (mã ${maThoatSom ?? 'không rõ'}) trước khi mở cổng HTTP.`
              : 'Quá thời gian chờ dịch vụ AI mở cổng /api/health. Đang dùng chế độ giả lập.',
          });
          return;
        }

        if (healthCuoi.modelLoaded) {
          this.capNhatTrangThai({
            trangThai: 'SAN_SANG',
            modelLoaded: true,
            faissVectors: healthCuoi.faissVectors,
            patchcoreBanks: healthCuoi.patchcoreBanks,
            thongBao: 'Dịch vụ AI Camera đã sẵn sàng.',
          });
          return;
        }

        // Bước 5: Tự động gọi POST /api/warmup để nạp sẵn model vào RAM
        await this.goiWarmupAi();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Lỗi trong chu trình preload/warmup AI: ${msg}`);
        this.capNhatTrangThai({
          trangThai: 'KHONG_KHA_DUNG',
          modelLoaded: false,
          thongBao: `Không thể nạp sẵn AI: ${msg}`,
        });
      } finally {
        this.dangKhoiDongPromise = null;
      }
    })();

    return this.dangKhoiDongPromise;
  }

  /**
   * Kiểm tra nhanh trạng thái thực tế của AI service nếu hiện đang chưa sẵn sàng
   * (hỗ trợ trường hợp người dùng tự chạy ai_server.exe sau khi backend đã bật).
   */
  async dongBoTrangThaiNhanh(): Promise<ThongTinTrangThaiAi> {
    if (
      this.trangThaiHienTai.trangThai === 'DANG_KHOI_DONG' ||
      this.trangThaiHienTai.trangThai === 'DANG_WARMUP'
    ) {
      return this.layTrangThai();
    }

    const health = await this.kiemTraHealthAi(1500);
    if (health.ok) {
      if (health.modelLoaded) {
        return this.capNhatTrangThai({
          trangThai: 'SAN_SANG',
          modelLoaded: true,
          faissVectors: health.faissVectors,
          patchcoreBanks: health.patchcoreBanks,
          thongBao: 'Dịch vụ AI Camera đã sẵn sàng.',
        });
      }
      // Server đã mở nhưng chưa warmup -> kích hoạt warmup nền
      void this.goiWarmupAi();
      return this.layTrangThai();
    }

    if (this.trangThaiHienTai.trangThai === 'SAN_SANG') {
      return this.capNhatTrangThai({
        trangThai: 'KHONG_KHA_DUNG',
        modelLoaded: false,
        thongBao: 'Mất kết nối tới dịch vụ AI Camera. Đang dùng chế độ giả lập.',
      });
    }

    return this.layTrangThai();
  }

  async kiemTraHealthAi(timeoutMs = 2000): Promise<KetQuaHealthAi> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${this.layAiUrl()}/api/health`, {
        method: 'GET',
        signal: controller.signal,
      });
      if (!res.ok) {
        return {
          ok: false,
          modelLoaded: false,
          faissVectors: 0,
          patchcoreBanks: 0,
        };
      }
      const data = (await res.json()) as Record<string, unknown>;
      return {
        ok: true,
        modelLoaded: Boolean(data.model_loaded),
        faissVectors: Number(data.faiss_vectors ?? 0),
        patchcoreBanks: Number(data.patchcore_banks ?? 0),
      };
    } catch {
      return {
        ok: false,
        modelLoaded: false,
        faissVectors: 0,
        patchcoreBanks: 0,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async goiWarmupAi(): Promise<boolean> {
    this.capNhatTrangThai({
      trangThai: 'DANG_WARMUP',
      thongBao: 'Đang hoàn tất nạp sẵn mô hình AI vào bộ nhớ...',
    });

    const controller = new AbortController();
    const timeoutMs = Number(process.env.AI_WARMUP_TIMEOUT_MS || 120000);
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const batDau = Date.now();
      const res = await fetch(`${this.layAiUrl()}/api/warmup`, {
        method: 'POST',
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as Record<string, unknown>;
      const thoiGianWarmupMs = Number(
        data.elapsed_ms ?? Date.now() - batDau,
      );

      this.logger.log(
        `Đã warmup mô hình AI thành công trong ${thoiGianWarmupMs}ms (FAISS=${data.faiss_vectors ?? 0}, PatchCore=${data.patchcore_banks ?? 0}).`,
      );

      this.capNhatTrangThai({
        trangThai: 'SAN_SANG',
        modelLoaded: true,
        faissVectors: Number(data.faiss_vectors ?? 0),
        patchcoreBanks: Number(data.patchcore_banks ?? 0),
        thoiGianWarmupMs,
        thongBao: 'Dịch vụ AI Camera đã nạp sẵn mô hình và sẵn sàng kiểm thử.',
      });
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Warmup AI thất bại: ${msg}`);
      this.capNhatTrangThai({
        trangThai: 'KHONG_KHA_DUNG',
        modelLoaded: false,
        thongBao: `Không thể warmup mô hình AI (${msg}).`,
      });
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async lamMoiTrangThaiTuHealth(): Promise<ThongTinTrangThaiAi> {
    const h = await this.kiemTraHealthAi(3000);
    if (h.ok) {
      return this.capNhatTrangThai({
        trangThai: h.modelLoaded ? 'SAN_SANG' : 'DANG_WARMUP',
        modelLoaded: h.modelLoaded,
        faissVectors: h.faissVectors,
        patchcoreBanks: h.patchcoreBanks,
        thongBao: h.modelLoaded
          ? 'Dịch vụ AI Camera đã sẵn sàng.'
          : 'Dịch vụ AI đang nạp mô hình...',
      });
    }
    return this.layTrangThai();
  }

  private xoaNoiDungThuMuc(dirPath: string): number {
    if (!fs.existsSync(dirPath)) return 0;
    let soTepDaXoa = 0;
    for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
      const fullPath = path.join(dirPath, entry.name);
      try {
        if (entry.isDirectory()) {
          fs.rmSync(fullPath, { recursive: true, force: true });
        } else {
          fs.unlinkSync(fullPath);
        }
        soTepDaXoa += 1;
      } catch {
        // Bỏ qua nếu tệp đang bị khóa tạm
      }
    }
    return soTepDaXoa;
  }

  /**
   * Reset toàn bộ dữ liệu sản phẩm & phản hồi đã huấn luyện của AI (FAISS, PatchCore, Feedback dataset),
   * giữ nguyên các model gốc (YOLO detector, defect_detector, DINOv2) rồi tự khởi động lại AI server.
   */
  async resetDuLieuHuanLuyen(): Promise<{
    thanhCong: boolean;
    soTepDaXoa: number;
    thongDiep: string;
    trangThaiAi: ThongTinTrangThaiAi;
  }> {
    const nguonBuild = this.doDuongDanBanBuildAi();
    const thuMucAi = nguonBuild.thuMucLamViec;
    if (!thuMucAi || !fs.existsSync(path.join(thuMucAi, 'models'))) {
      return {
        thanhCong: false,
        soTepDaXoa: 0,
        thongDiep:
          'Không tìm thấy thư mục models của AI server để reset dữ liệu đã huấn luyện.',
        trangThaiAi: this.layTrangThai(),
      };
    }

    // 1. Dừng tiến trình ai_server con để giải phóng file lock trên Windows
    this.tatTienTrinhCon();
    this.dangKhoiDongPromise = null;
    await new Promise((r) => setTimeout(r, 600));

    // 2. Xóa sạch dữ liệu sản phẩm đã đăng ký & feedback (giữ nguyên model gốc)
    const modelsDir = path.join(thuMucAi, 'models');
    let soTepDaXoa = 0;
    soTepDaXoa += this.xoaNoiDungThuMuc(path.join(modelsDir, 'faiss_db'));
    soTepDaXoa += this.xoaNoiDungThuMuc(path.join(modelsDir, 'patchcore_banks'));
    soTepDaXoa += this.xoaNoiDungThuMuc(
      path.join(modelsDir, 'feedback_dataset', 'images'),
    );
    soTepDaXoa += this.xoaNoiDungThuMuc(
      path.join(modelsDir, 'feedback_dataset', 'labels'),
    );

    this.capNhatTrangThai({
      trangThai: 'DANG_KHOI_DONG',
      modelLoaded: false,
      faissVectors: 0,
      patchcoreBanks: 0,
      thongBao:
        'Đã xóa dữ liệu đã huấn luyện. Đang khởi động lại dịch vụ AI Camera...',
    });

    // 3. Khởi chạy lại AI server và nạp sẵn model sạch (nếu không phải môi trường test)
    if (process.env.NODE_ENV !== 'test') {
      void this.khoiChayVaNapSanNen();
    }

    return {
      thanhCong: true,
      soTepDaXoa,
      thongDiep: `Đã xóa sạch dữ liệu đã huấn luyện (${soTepDaXoa} tệp FAISS / PatchCore / Feedback) và đang khởi động lại AI Camera.`,
      trangThaiAi: this.layTrangThai(),
    };
  }

  tatTienTrinhCon(): void {
    const proc = this.tienTrinhCon;
    if (!proc) return;
    this.tienTrinhCon = null;

    const pid = proc.pid;
    if (!pid || proc.killed) return;

    try {
      this.logger.log(`Đang dừng tiến trình AI con (PID=${pid})...`);
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], {
          windowsHide: true,
          stdio: 'ignore',
        });
      } else {
        proc.kill('SIGTERM');
      }
    } catch {
      try {
        proc.kill();
      } catch {
        // Bỏ qua lỗi khi tiến trình đã kết thúc
      }
    }
  }
}

