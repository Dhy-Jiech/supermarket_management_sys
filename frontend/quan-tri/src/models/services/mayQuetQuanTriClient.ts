import {
  SCANNER_EVENTS,
  SCANNER_NAMESPACE,
  type ScannerBarcodeAck,
  type ScannerBarcodeReceivedEvent,
  type ScannerCreateSessionResponse,
  type ScannerJoinSessionResponse,
  type ScannerResultAck,
  type ScannerResultPayload,
  type ScannerStatusEvent,
} from '@sieuthi/shared';
import { io, type Socket } from 'socket.io-client';

import { layDiaChiMayChuDesktop } from './apiClient';

const STORAGE_KEY_URL_CONG_KHAI = 'qt_may_quet_url_cong_khai';

export function layBaseUrlScannerWsQuanTri(): string {
  const desktopUrl = layDiaChiMayChuDesktop();
  if (desktopUrl) return desktopUrl;
  const envUrl = import.meta.env.VITE_WS_URL as string | undefined;
  if (envUrl && envUrl.trim()) return envUrl.trim().replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin?.startsWith('http')) {
    return window.location.origin;
  }
  return 'http://127.0.0.1:3000';
}

export function docUrlCongKhaiQuanTri(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_URL_CONG_KHAI);
    if (saved && saved.trim() && /^https?:\/\//i.test(saved.trim())) {
      return saved.trim().replace(/\/+$/, '');
    }
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    const bridge = (
      window as unknown as {
        keymartDesktop?: { layDiaChiMayQuetDienThoai?: (loai: 'pos' | 'quan-tri') => string };
      }
    ).keymartDesktop;
    const desktopUrl = bridge?.layDiaChiMayQuetDienThoai?.('quan-tri');
    if (desktopUrl && /^https?:\/\//i.test(desktopUrl)) {
      return desktopUrl.replace(/\/+$/, '');
    }
    if (window.location?.origin?.startsWith('http')) {
      return window.location.origin;
    }
  }
  return '';
}

export function luuUrlCongKhaiQuanTri(url: string): string {
  const clean = url.trim().replace(/\/+$/, '');
  try {
    if (clean) localStorage.setItem(STORAGE_KEY_URL_CONG_KHAI, clean);
    else localStorage.removeItem(STORAGE_KEY_URL_CONG_KHAI);
  } catch {
    // ignore
  }
  return clean;
}

export function docThamSoGhepNoiTuUrl(search: string, pathname = ''): { sessionId: string; token: string } {
  const cleanSearch = (search || '').replace(/&amp;/gi, '&');
  const params = new URLSearchParams(cleanSearch);
  let sessionId = (params.get('session') || params.get('sessionId') || '').trim().toUpperCase();
  let token = (params.get('token') || '').trim();

  if ((!sessionId || !token) && pathname) {
    const m = pathname.match(/\/mobile-scanner\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)/i);
    if (m) {
      sessionId = sessionId || m[1].trim().toUpperCase();
      token = token || m[2].trim();
    }
  }

  return { sessionId, token };
}

export function kiemTraCooldownMaVach(
  maVach: string,
  maGanNhat: string | null,
  thoiDiemGanNhat: number,
  hienTai = Date.now(),
  cooldownMs = 1500,
): boolean {
  const ma = maVach.trim();
  if (!ma) return true;
  return maGanNhat === ma && hienTai - thoiDiemGanNhat < cooldownMs;
}

export function phatAmThanhQuet(thanhCong: boolean): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = thanhCong ? 'sine' : 'sawtooth';
    osc.frequency.setValueAtTime(thanhCong ? 1046 : 260, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (thanhCong ? 0.14 : 0.28));
    osc.start();
    osc.stop(ctx.currentTime + (thanhCong ? 0.15 : 0.3));
    setTimeout(() => void ctx.close().catch(() => undefined), 400);
  } catch {
    // Bỏ qua nếu trình duyệt chặn audio
  }
}

export interface HostScannerHandlers {
  onTrangThai?: (ev: ScannerStatusEvent) => void;
  onNhanMaVach?: (ev: ScannerBarcodeReceivedEvent) => void;
  onMatKetNoiSocket?: (lyDo: string) => void;
}

export class MayQuetQuanTriHostClient {
  private socket: Socket | null = null;
  private handlers: HostScannerHandlers = {};

  async taoPhien(params: {
    accessToken?: string | null;
    handlers: HostScannerHandlers;
  }): Promise<ScannerCreateSessionResponse> {
    this.dongPhien();
    this.handlers = params.handlers;

    const baseWs = layBaseUrlScannerWsQuanTri();
    const url = baseWs ? `${baseWs}${SCANNER_NAMESPACE}` : SCANNER_NAMESPACE;

    const sock = io(url, {
      auth: params.accessToken ? { token: params.accessToken } : undefined,
      query: { maMay: 'QUAN-TRI-DANH-MUC' },
      transports: ['polling', 'websocket'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1500,
    });
    this.socket = sock;

    sock.on(SCANNER_EVENTS.STATUS_CHANGED, (ev: ScannerStatusEvent) => {
      this.handlers.onTrangThai?.(ev);
    });
    sock.on(SCANNER_EVENTS.BARCODE_RECEIVED, (ev: ScannerBarcodeReceivedEvent) => {
      this.handlers.onNhanMaVach?.(ev);
    });
    sock.on('disconnect', (reason: string) => {
      this.handlers.onMatKetNoiSocket?.(reason);
    });

    if (!sock.connected) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error('Không thể kết nối máy chủ WebSocket máy quét (/scanner)'));
        }, 6500);

        sock.once('connect', () => {
          clearTimeout(timer);
          resolve();
        });
        sock.once('connect_error', (err) => {
          clearTimeout(timer);
          reject(err instanceof Error ? err : new Error('Lỗi kết nối WebSocket /scanner'));
        });
      });
    }

    return new Promise<ScannerCreateSessionResponse>((resolve) => {
      sock.emit(
        SCANNER_EVENTS.CREATE_SESSION,
        { mayId: 'QUAN-TRI-DANH-MUC' },
        (res?: ScannerCreateSessionResponse) => {
          resolve(res ?? { ok: false, message: 'Không nhận được phản hồi tạo phiên từ máy chủ.' });
        },
      );
    });
  }

  guiPhanHoi(payload: ScannerResultPayload): Promise<ScannerResultAck> {
    if (!this.socket || !this.socket.connected) {
      return Promise.resolve({ ok: false, message: 'Socket chưa kết nối' });
    }
    return new Promise<ScannerResultAck>((resolve) => {
      this.socket?.emit(SCANNER_EVENTS.SCAN_RESULT, payload, (ack?: ScannerResultAck) => {
        resolve(ack ?? { ok: false });
      });
    });
  }

  dongPhien(sessionId?: string | null): void {
    if (this.socket) {
      if (this.socket.connected && sessionId) {
        this.socket.emit(SCANNER_EVENTS.CLOSE_SESSION, { sessionId });
      }
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.handlers = {};
  }
}

export interface MobileScannerQuanTriHandlers {
  onTrangThai?: (ev: ScannerStatusEvent) => void;
  onKetQuaQuanTri?: (ev: ScannerResultPayload) => void;
  onMatKetNoi?: (lyDo: string) => void;
}

export class MobileScannerQuanTriClient {
  private socket: Socket | null = null;
  private daNgat = false;
  private huyChoKetNoi: (() => void) | null = null;

  async ketNoiVaThamGia(params: {
    sessionId: string;
    token: string;
    deviceName?: string;
    handlers: MobileScannerQuanTriHandlers;
  }): Promise<ScannerJoinSessionResponse> {
    this.ngatKetNoi();
    this.daNgat = false;

    const baseWs = layBaseUrlScannerWsQuanTri();
    const url = `${baseWs}${SCANNER_NAMESPACE}`;

    const sock = io(url, {
      transports: ['polling', 'websocket'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1500,
    });
    this.socket = sock;

    sock.on(SCANNER_EVENTS.STATUS_CHANGED, (ev: ScannerStatusEvent) => {
      if (this.daNgat || this.socket !== sock) return;
      params.handlers.onTrangThai?.(ev);
    });
    sock.on(SCANNER_EVENTS.SCAN_RESULT, (ev: ScannerResultPayload) => {
      if (this.daNgat || this.socket !== sock) return;
      params.handlers.onKetQuaQuanTri?.(ev);
    });
    sock.on('disconnect', (reason: string) => {
      if (this.daNgat || this.socket !== sock) return;
      params.handlers.onMatKetNoi?.(reason);
    });

    await new Promise<void>((resolve, reject) => {
      const donDep = () => {
        clearTimeout(timer);
        sock.off('connect', onConnect);
        sock.off('connect_error', onError);
        this.huyChoKetNoi = null;
      };
      const onConnect = () => {
        donDep();
        resolve();
      };
      const onError = (err: unknown) => {
        donDep();
        reject(err instanceof Error ? err : new Error('Lỗi kết nối WebSocket tới Quản trị'));
      };
      const timer = setTimeout(() => {
        donDep();
        reject(new Error('Không thể kết nối tới máy chủ Quản trị. Kiểm tra mạng LAN hoặc link HTTPS.'));
      }, 7000);

      this.huyChoKetNoi = () => {
        donDep();
        resolve();
      };

      if (sock.connected) {
        onConnect();
        return;
      }

      sock.once('connect', onConnect);
      sock.once('connect_error', onError);
    });

    if (this.daNgat || this.socket !== sock) {
      return { ok: false, message: 'Kết nối đã bị hủy.' };
    }

    return new Promise<ScannerJoinSessionResponse>((resolve) => {
      sock.emit(
        SCANNER_EVENTS.JOIN_SESSION,
        {
          sessionId: params.sessionId,
          token: params.token,
          deviceName: params.deviceName,
        },
        (res?: ScannerJoinSessionResponse) => {
          resolve(res ?? { ok: false, message: 'Không nhận được phản hồi ghép nối từ Quản trị.' });
        },
      );
    });
  }

  guiMaVach(params: {
    sessionId: string;
    token: string;
    barcode: string;
  }): Promise<ScannerBarcodeAck> {
    if (!this.socket || !this.socket.connected) {
      return Promise.resolve({ ok: false, message: 'Mất kết nối tới Quản trị.' });
    }
    return new Promise<ScannerBarcodeAck>((resolve) => {
      this.socket?.emit(
        SCANNER_EVENTS.BARCODE_SEND,
        {
          sessionId: params.sessionId,
          token: params.token,
          barcode: params.barcode,
          scannedAt: new Date().toISOString(),
        },
        (ack?: ScannerBarcodeAck) => {
          resolve(ack ?? { ok: false, message: 'Không nhận được xác nhận từ Quản trị.' });
        },
      );
    });
  }

  ngatKetNoi(): void {
    this.daNgat = true;
    this.huyChoKetNoi?.();
    this.huyChoKetNoi = null;
    if (this.socket) {
      const s = this.socket;
      this.socket = null;
      s.removeAllListeners();
      s.disconnect();
    }
  }
}

