import {
  SCANNER_EVENTS,
  SCANNER_NAMESPACE,
  type ScannerBarcodeReceivedEvent,
  type ScannerCreateSessionResponse,
  type ScannerResultAck,
  type ScannerResultPayload,
  type ScannerStatusEvent,
} from '@sieuthi/shared';
import { io, type Socket } from 'socket.io-client';
import { layBaseUrlScannerWs } from './apiClient';

export interface SuKienMayQuetHandlers {
  onTrangThai?: (payload: ScannerStatusEvent) => void;
  onNhanMaVach?: (payload: ScannerBarcodeReceivedEvent) => void;
  onMatKetNoiSocket?: (lyDo: string) => void;
}

class MayQuetKhongDayClient {
  private socket: Socket | null = null;
  private handlers: SuKienMayQuetHandlers = {};

  private damBaoKetNoi(accessToken?: string | null, mayId?: string): Socket {
    if (this.socket && this.socket.connected) {
      return this.socket;
    }

    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }

    const baseWs = layBaseUrlScannerWs();
    const url = baseWs ? `${baseWs}${SCANNER_NAMESPACE}` : SCANNER_NAMESPACE;

    this.socket = io(url, {
      auth: accessToken ? { token: accessToken } : undefined,
      query: mayId ? { maMay: mayId } : undefined,
      transports: ['polling', 'websocket'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1500,
    });

    this.socket.on(SCANNER_EVENTS.STATUS_CHANGED, (payload: ScannerStatusEvent) => {
      this.handlers.onTrangThai?.(payload);
    });

    this.socket.on(SCANNER_EVENTS.BARCODE_RECEIVED, (payload: ScannerBarcodeReceivedEvent) => {
      this.handlers.onNhanMaVach?.(payload);
    });

    this.socket.on('disconnect', (reason: string) => {
      this.handlers.onMatKetNoiSocket?.(reason);
    });

    return this.socket;
  }

  async taoPhien(params: {
    mayId?: string;
    accessToken?: string | null;
    handlers: SuKienMayQuetHandlers;
  }): Promise<ScannerCreateSessionResponse> {
    this.handlers = params.handlers;
    const sock = this.damBaoKetNoi(params.accessToken, params.mayId);

    if (!sock.connected) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error('Không thể kết nối máy chủ WebSocket máy quét (/scanner)'));
        }, 6000);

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
        { mayId: params.mayId },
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
      this.socket.disconnect();
      this.socket = null;
    }
    this.handlers = {};
  }
}

export const mayQuetKhongDayClient = new MayQuetKhongDayClient();

