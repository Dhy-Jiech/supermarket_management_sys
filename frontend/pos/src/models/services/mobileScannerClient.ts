import {
  SCANNER_EVENTS,
  SCANNER_NAMESPACE,
  type ScannerBarcodeAck,
  type ScannerJoinSessionResponse,
  type ScannerResultPayload,
  type ScannerStatusEvent,
} from '@sieuthi/shared';
import { io, type Socket } from 'socket.io-client';
import { layBaseUrlScannerWs } from './apiClient';

export interface ThamSoGhepNoiUrl {
  sessionId: string;
  token: string;
}

/**
 * Tách session & token từ URL:
 * - Hỗ trợ `/mobile-scanner?session=...&token=...` (kể cả khi app QR mã hóa `&amp;`)
 * - Hỗ trợ `/mobile-scanner/<session>/<token>` (không có dấu `&` khi mở qua adb shell)
 */
export function docThamSoGhepNoiTuUrl(search: string, pathname = ''): ThamSoGhepNoiUrl {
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

/** Kiểm tra chống gửi lặp cùng một mã vạch trong khoảng cooldown (mặc định 1200ms) */
export function kiemTraCooldownMaVach(
  maVach: string,
  maGanNhat: string | null,
  thoiDiemGanNhat: number,
  hienTai = Date.now(),
  cooldownMs = 1200,
): boolean {
  const ma = maVach.trim();
  if (!ma) return true;
  return maGanNhat === ma && hienTai - thoiDiemGanNhat < cooldownMs;
}

export interface MobileScannerHandlers {
  onTrangThai?: (ev: ScannerStatusEvent) => void;
  onKetQuaPos?: (ev: ScannerResultPayload) => void;
  onMatKetNoi?: (lyDo: string) => void;
}

export class MobileScannerClient {
  private socket: Socket | null = null;
  private daNgat = false;
  private huyChoKetNoi: (() => void) | null = null;

  async ketNoiVaThamGia(params: {
    sessionId: string;
    token: string;
    deviceName?: string;
    handlers: MobileScannerHandlers;
  }): Promise<ScannerJoinSessionResponse> {
    this.ngatKetNoi();
    this.daNgat = false;

    const baseWs = layBaseUrlScannerWs();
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
      params.handlers.onKetQuaPos?.(ev);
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
        reject(err instanceof Error ? err : new Error('Lỗi kết nối WebSocket tới POS'));
      };

      const timer = setTimeout(() => {
        donDep();
        reject(new Error('Không thể kết nối tới máy chủ POS. Kiểm tra mạng LAN hoặc link HTTPS.'));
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
          resolve(res ?? { ok: false, message: 'Không nhận được phản hồi ghép nối từ POS.' });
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
      return Promise.resolve({ ok: false, message: 'Mất kết nối tới POS.' });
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
          resolve(ack ?? { ok: false, message: 'Không nhận được xác nhận từ POS.' });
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

