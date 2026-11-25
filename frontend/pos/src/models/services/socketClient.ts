import { io, type Socket } from 'socket.io-client';
import { layBaseUrlWs } from './apiClient';

export interface SuKienQrXacNhan {
  qrId: string;
  soTien: number;
  maGiaoDich: string | null;
  tuDong: boolean;
  hoaDonId?: string | null;
  maHoaDon?: string | null;
}

export interface SuKienPhienBan {
  phienBanApi: string;
  phienBanToiThieuPos: string;
}

class SocketPosClient {
  private socket: Socket | null = null;
  private qrListeners = new Set<(payload: SuKienQrXacNhan) => void>();

  dangKyQrThanhCong(listener: (payload: SuKienQrXacNhan) => void): () => void {
    this.qrListeners.add(listener);
    return () => {
      this.qrListeners.delete(listener);
    };
  }

  ketNoi(
    accessToken: string,
    maMay: string,
    handlers: {
      onQrXacNhan?: (payload: SuKienQrXacNhan) => void;
      onPhienBan?: (payload: SuKienPhienBan) => void;
    },
  ) {
    this.ngatKetNoi();
    this.socket = io(`${layBaseUrlWs()}/ws`, {
      auth: { token: accessToken },
      query: { maMay },
      transports: ['polling', 'websocket'],
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
    });

    this.socket.on('thanh-toan.qr.xac-nhan', (payload: SuKienQrXacNhan) => {
      handlers.onQrXacNhan?.(payload);
      this.qrListeners.forEach((cb) => cb(payload));
    });
    if (handlers.onPhienBan) {
      this.socket.on('he-thong.phien-ban', handlers.onPhienBan);
    }
  }

  ngatKetNoi() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }
}

export const socketPosClient = new SocketPosClient();
