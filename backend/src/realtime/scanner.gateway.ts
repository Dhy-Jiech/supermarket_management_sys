import * as crypto from 'node:crypto';
import { Logger, OnModuleDestroy } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import {
  SCANNER_EVENTS,
  SCANNER_NAMESPACE,
  type ScannerBarcodeAck,
  type ScannerBarcodePayload,
  type ScannerBarcodeReceivedEvent,
  type ScannerConnectionStatus,
  type ScannerCreateSessionRequest,
  type ScannerCreateSessionResponse,
  type ScannerJoinSessionPayload,
  type ScannerJoinSessionResponse,
  type ScannerResultAck,
  type ScannerResultPayload,
  type ScannerStatusEvent,
} from '@sieuthi/shared';
import * as jwt from 'jsonwebtoken';
import type { Server, Socket } from 'socket.io';

export interface ScannerSessionRecord {
  sessionId: string;
  token: string;
  posSocketId: string;
  phoneSocketId: string | null;
  phoneDeviceName?: string;
  mayId?: string;
  nguoiDungId?: string;
  status: ScannerConnectionStatus;
  createdAt: number;
  lastActivityAt: number;
  expiresAt: number;
}

const WAITING_TTL_MS_MAC_DINH = 5 * 60 * 1000; // 5 phút chờ ghép nối
const CONNECTED_IDLE_TTL_MS_MAC_DINH = 30 * 60 * 1000; // 30 phút không hoạt động khi đã ghép
const CLEANUP_INTERVAL_MS_MAC_DINH = 30 * 1000;

@WebSocketGateway({
  namespace: SCANNER_NAMESPACE,
  cors: {
    origin: true,
    credentials: true,
  },
})
export class ScannerGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy
{
  private readonly logger = new Logger(ScannerGateway.name);

  @WebSocketServer()
  server?: Server;

  private readonly phienMap = new Map<string, ScannerSessionRecord>();
  private readonly posSocketMap = new Map<string, string>();
  private readonly phoneSocketMap = new Map<string, string>();

  private waitingTtlMs = WAITING_TTL_MS_MAC_DINH;
  private connectedIdleTtlMs = CONNECTED_IDLE_TTL_MS_MAC_DINH;
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.cleanupTimer = setInterval(() => {
      this.donPhienHetHan();
    }, CLEANUP_INTERVAL_MS_MAC_DINH);
    this.cleanupTimer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.phienMap.clear();
    this.posSocketMap.clear();
    this.phoneSocketMap.clear();
  }

  /** Cho phép tùy chỉnh TTL phục vụ kiểm thử tự động */
  cauHinhTtlChoTest(waitingTtlMs: number, connectedIdleTtlMs: number): void {
    this.waitingTtlMs = waitingTtlMs;
    this.connectedIdleTtlMs = connectedIdleTtlMs;
  }

  /** Lấy bản sao thông tin phiên phục vụ kiểm tra/giám sát */
  layThongTinPhien(sessionId: string): ScannerSessionRecord | undefined {
    const rec = this.phienMap.get(sessionId);
    return rec ? { ...rec } : undefined;
  }

  handleConnection(_client: Socket): void {
    // Kết nối mở tự do trên namespace /scanner; xác thực chặt theo sessionId + token ở từng sự kiện
  }

  handleDisconnect(client: Socket): void {
    const socketId = client.id;

    // Trường hợp 1: Màn hình POS ngắt kết nối -> hủy ngay phiên và báo điện thoại
    const posSessionId = this.posSocketMap.get(socketId);
    if (posSessionId) {
      this.huyPhien(posSessionId, 'Màn hình POS đã ngắt kết nối');
      return;
    }

    // Trường hợp 2: Điện thoại ngắt kết nối -> giữ phiên ở trạng thái waiting và báo POS
    const phoneSessionId = this.phoneSocketMap.get(socketId);
    if (phoneSessionId) {
      this.phoneSocketMap.delete(socketId);
      const phien = this.phienMap.get(phoneSessionId);
      if (phien && phien.phoneSocketId === socketId) {
        const now = Date.now();
        phien.phoneSocketId = null;
        phien.phoneDeviceName = undefined;
        phien.status = 'waiting';
        phien.lastActivityAt = now;
        phien.expiresAt = now + this.waitingTtlMs;

        this.phatTrangThai(phien.posSocketId, {
          sessionId: phien.sessionId,
          status: 'disconnected',
          reason: 'Điện thoại đã ngắt kết nối',
          updatedAt: new Date(now).toISOString(),
        });
      }
    }
  }

  @SubscribeMessage(SCANNER_EVENTS.CREATE_SESSION)
  xuLyTaoPhien(
    @ConnectedSocket() client: Socket,
    @MessageBody() body?: ScannerCreateSessionRequest,
  ): ScannerCreateSessionResponse {
    this.donPhienHetHan();

    // Nếu POS socket này đã có phiên cũ, dọn sạch phiên cũ trước khi tạo phiên mới
    const phienCuId = this.posSocketMap.get(client.id);
    if (phienCuId) {
      this.huyPhien(phienCuId, 'POS đã tạo phiên ghép nối mới');
    }

    const now = Date.now();
    const sessionId = this.sinhSessionId();
    const token = crypto.randomBytes(8).toString('hex');
    const expiresAt = now + this.waitingTtlMs;

    const { mayId, nguoiDungId } = this.trichXuatThongTinPos(client, body?.mayId);

    const record: ScannerSessionRecord = {
      sessionId,
      token,
      posSocketId: client.id,
      phoneSocketId: null,
      mayId,
      nguoiDungId,
      status: 'waiting',
      createdAt: now,
      lastActivityAt: now,
      expiresAt,
    };

    this.phienMap.set(sessionId, record);
    this.posSocketMap.set(client.id, sessionId);
    void client.join(this.tenRoom(sessionId));

    this.logger.debug(`POS tạo phiên máy quét ${sessionId} (mayId=${mayId ?? 'N/A'})`);

    return {
      ok: true,
      sessionId,
      token,
      status: 'waiting',
      expiresAt: new Date(expiresAt).toISOString(),
    };
  }

  @SubscribeMessage(SCANNER_EVENTS.CLOSE_SESSION)
  xuLyDongPhien(
    @ConnectedSocket() client: Socket,
    @MessageBody() body?: { sessionId?: string },
  ): { ok: boolean } {
    const sessionId = body?.sessionId || this.posSocketMap.get(client.id);
    if (!sessionId) return { ok: false };

    const phien = this.phienMap.get(sessionId);
    if (!phien || phien.posSocketId !== client.id) {
      return { ok: false };
    }

    this.huyPhien(sessionId, 'POS đã đóng phiên ghép nối');
    return { ok: true };
  }

  @SubscribeMessage(SCANNER_EVENTS.JOIN_SESSION)
  xuLyDienThoaiThamGia(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: ScannerJoinSessionPayload,
  ): ScannerJoinSessionResponse {
    this.donPhienHetHan();

    const sessionId = (payload?.sessionId || '').trim().toUpperCase();
    const token = (payload?.token || '').trim();
    const deviceName = (payload?.deviceName || '').trim() || 'Điện thoại quét mã';

    if (!sessionId || !token) {
      return {
        ok: false,
        message: 'Thiếu mã phiên (sessionId) hoặc mã xác thực (token).',
      };
    }

    const phien = this.phienMap.get(sessionId);
    if (!phien) {
      return {
        ok: false,
        message: 'Phiên ghép nối không tồn tại hoặc đã hết hạn.',
      };
    }

    const now = Date.now();
    if (now > phien.expiresAt) {
      this.huyPhien(sessionId, 'Phiên ghép nối đã hết thời gian chờ');
      return {
        ok: false,
        message: 'Phiên ghép nối đã hết hạn. Vui lòng tạo mã QR mới trên POS.',
      };
    }

    if (!this.khopTokenAnToan(phien.token, token)) {
      return {
        ok: false,
        message: 'Mã xác thực ghép nối không hợp lệ.',
      };
    }

    // Nếu điện thoại này đang gắn với một phiên khác, gỡ khỏi phiên cũ
    const phienCuCuaDt = this.phoneSocketMap.get(client.id);
    if (phienCuCuaDt && phienCuCuaDt !== sessionId) {
      const recCu = this.phienMap.get(phienCuCuaDt);
      if (recCu && recCu.phoneSocketId === client.id) {
        recCu.phoneSocketId = null;
        recCu.status = 'waiting';
        this.phatTrangThai(recCu.posSocketId, {
          sessionId: recCu.sessionId,
          status: 'disconnected',
          reason: 'Điện thoại đã chuyển sang phiên khác',
          updatedAt: new Date(now).toISOString(),
        });
      }
      void client.leave(this.tenRoom(phienCuCuaDt));
    }

    // Chính sách 1 phiên = tối đa 1 điện thoại (điện thoại mới thay thế điện thoại cũ)
    if (phien.phoneSocketId && phien.phoneSocketId !== client.id) {
      const oldPhoneId = phien.phoneSocketId;
      this.phoneSocketMap.delete(oldPhoneId);
      this.phatTrangThai(oldPhoneId, {
        sessionId: phien.sessionId,
        status: 'disconnected',
        reason: 'Phiên đã được thay thế bởi thiết bị điện thoại khác',
        updatedAt: new Date(now).toISOString(),
      });
      this.roiRoomTheoSocketId(oldPhoneId, this.tenRoom(sessionId));
    }

    phien.phoneSocketId = client.id;
    phien.phoneDeviceName = deviceName;
    phien.status = 'connected';
    phien.lastActivityAt = now;
    phien.expiresAt = now + this.connectedIdleTtlMs;

    this.phoneSocketMap.set(client.id, sessionId);
    void client.join(this.tenRoom(sessionId));

    // Báo trạng thái connected realtime về đúng màn hình POS
    this.phatTrangThai(phien.posSocketId, {
      sessionId: phien.sessionId,
      status: 'connected',
      deviceName,
      updatedAt: new Date(now).toISOString(),
    });

    return {
      ok: true,
      sessionId: phien.sessionId,
      status: 'connected',
    };
  }

  @SubscribeMessage(SCANNER_EVENTS.BARCODE_SEND)
  xuLyGuiMaVach(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: ScannerBarcodePayload,
  ): ScannerBarcodeAck {
    this.donPhienHetHan();

    const sessionId = (payload?.sessionId || '').trim().toUpperCase();
    const token = (payload?.token || '').trim();
    const barcode = (payload?.barcode || '').trim();

    if (!sessionId || !token || !barcode) {
      return {
        ok: false,
        message: 'Dữ liệu quét mã không hợp lệ (thiếu sessionId, token hoặc barcode).',
      };
    }

    const phien = this.phienMap.get(sessionId);
    if (!phien || Date.now() > phien.expiresAt) {
      if (phien) this.huyPhien(sessionId, 'Phiên ghép nối đã hết hạn');
      return {
        ok: false,
        message: 'Phiên ghép nối không tồn tại hoặc đã hết hạn.',
      };
    }

    if (!this.khopTokenAnToan(phien.token, token)) {
      return {
        ok: false,
        message: 'Mã xác thực phiên không hợp lệ.',
      };
    }

    if (phien.phoneSocketId !== client.id) {
      return {
        ok: false,
        message: 'Thiết bị chưa được ghép nối với phiên POS này.',
      };
    }

    const now = Date.now();
    phien.lastActivityAt = now;
    phien.expiresAt = now + this.connectedIdleTtlMs;

    const scanId = payload.scanId || crypto.randomBytes(6).toString('hex');
    const eventData: ScannerBarcodeReceivedEvent = {
      sessionId: phien.sessionId,
      scanId,
      barcode,
      scannedAt: payload.scannedAt || new Date(now).toISOString(),
    };

    // Đẩy trực tiếp về đúng màn hình POS đang sở hữu phiên trong room
    this.server?.to(phien.posSocketId).emit(SCANNER_EVENTS.BARCODE_RECEIVED, eventData);

    return {
      ok: true,
      scanId,
    };
  }

  @SubscribeMessage(SCANNER_EVENTS.SCAN_RESULT)
  xuLyPhanHoiKetQua(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: ScannerResultPayload,
  ): ScannerResultAck {
    const sessionId = (payload?.sessionId || '').trim().toUpperCase();
    if (!sessionId) {
      return { ok: false, message: 'Thiếu sessionId.' };
    }

    const phien = this.phienMap.get(sessionId);
    if (!phien || phien.posSocketId !== client.id) {
      return { ok: false, message: 'Không có quyền gửi phản hồi cho phiên này.' };
    }

    if (!phien.phoneSocketId) {
      return { ok: false, message: 'Không có điện thoại nào đang kết nối trong phiên.' };
    }

    const ketQua: ScannerResultPayload = {
      sessionId: phien.sessionId,
      scanId: payload.scanId,
      barcode: (payload.barcode || '').trim(),
      found: Boolean(payload.found),
      productName: payload.productName,
      price: typeof payload.price === 'number' ? Math.round(payload.price) : undefined,
      message: payload.message,
    };

    this.server?.to(phien.phoneSocketId).emit(SCANNER_EVENTS.SCAN_RESULT, ketQua);
    return { ok: true };
  }

  /** Dọn toàn bộ các phiên quá hạn chờ hoặc quá thời gian không hoạt động */
  donPhienHetHan(now = Date.now()): number {
    let soDaDon = 0;
    for (const [sessionId, phien] of this.phienMap.entries()) {
      if (now > phien.expiresAt) {
        this.huyPhien(sessionId, 'Phiên ghép nối đã hết hạn');
        soDaDon++;
      }
    }
    return soDaDon;
  }

  private huyPhien(sessionId: string, lyDo: string): void {
    const phien = this.phienMap.get(sessionId);
    if (!phien) return;

    this.phienMap.delete(sessionId);
    this.posSocketMap.delete(phien.posSocketId);
    if (phien.phoneSocketId) {
      this.phoneSocketMap.delete(phien.phoneSocketId);
    }

    const suKien: ScannerStatusEvent = {
      sessionId,
      status: 'disconnected',
      reason: lyDo,
      updatedAt: new Date().toISOString(),
    };

    this.phatTrangThai(phien.posSocketId, suKien);
    if (phien.phoneSocketId) {
      this.phatTrangThai(phien.phoneSocketId, suKien);
      this.roiRoomTheoSocketId(phien.phoneSocketId, this.tenRoom(sessionId));
    }
    this.roiRoomTheoSocketId(phien.posSocketId, this.tenRoom(sessionId));
  }

  private phatTrangThai(targetSocketId: string, payload: ScannerStatusEvent): void {
    this.server?.to(targetSocketId).emit(SCANNER_EVENTS.STATUS_CHANGED, payload);
  }

  private roiRoomTheoSocketId(socketId: string, room: string): void {
    const socketsMap = (this.server as any)?.sockets;
    const sock = socketsMap instanceof Map ? socketsMap.get(socketId) : socketsMap?.sockets?.get?.(socketId);
    if (sock && typeof sock.leave === 'function') {
      void sock.leave(room);
    }
  }

  private tenRoom(sessionId: string): string {
    return `scanner:${sessionId}`;
  }

  private sinhSessionId(): string {
    for (let i = 0; i < 10; i++) {
      const id = crypto.randomBytes(4).toString('hex').toUpperCase();
      if (!this.phienMap.has(id)) return id;
    }
    return crypto.randomBytes(6).toString('hex').toUpperCase();
  }

  private khopTokenAnToan(expected: string, actual: string): boolean {
    const bufA = Buffer.from(expected, 'utf8');
    const bufB = Buffer.from(actual, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  private trichXuatThongTinPos(
    client: Socket,
    mayIdBody?: string,
  ): { mayId?: string; nguoiDungId?: string } {
    const mayId =
      mayIdBody ||
      (client.handshake?.query?.maMay as string) ||
      (client.handshake?.headers?.['x-may-id'] as string) ||
      undefined;

    let nguoiDungId: string | undefined;
    try {
      const rawToken =
        client.handshake?.auth?.token ||
        (client.handshake?.headers?.authorization as string | undefined)?.replace('Bearer ', '');
      if (rawToken) {
        const secret =
          process.env.JWT_SECRET ||
          'sieuthi_mini_jwt_super_secret_key_at_least_32_characters';
        const decoded = jwt.verify(rawToken, secret) as { sub?: string; id?: string };
        nguoiDungId = decoded.sub || decoded.id;
      }
    } catch {
      // Không bắt buộc JWT cứng khi tạo phiên trên LAN/dev
    }

    return { mayId, nguoiDungId };
  }
}

