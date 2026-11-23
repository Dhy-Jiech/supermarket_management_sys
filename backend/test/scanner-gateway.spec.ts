import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SCANNER_EVENTS } from '@sieuthi/shared';
import type { Server, Socket } from 'socket.io';
import { ScannerGateway } from '../src/realtime/scanner.gateway';

interface EmittedEvent {
  target: string;
  event: string;
  payload: unknown;
}

function taoMockSocket(id: string, mayId?: string): Socket & { roomsJoined: Set<string> } {
  const roomsJoined = new Set<string>();
  return {
    id,
    roomsJoined,
    handshake: {
      auth: {},
      headers: mayId ? { 'x-may-id': mayId } : {},
      query: mayId ? { maMay: mayId } : {},
    },
    join: vi.fn((room: string) => {
      roomsJoined.add(room);
    }),
    leave: vi.fn((room: string) => {
      roomsJoined.delete(room);
    }),
    emit: vi.fn(),
  } as unknown as Socket & { roomsJoined: Set<string> };
}

function taoMockServer(sockets: Array<Socket & { roomsJoined: Set<string> }>) {
  const emitted: EmittedEvent[] = [];
  const socketsMap = new Map<string, Socket>();
  for (const s of sockets) socketsMap.set(s.id, s);

  const server = {
    sockets: socketsMap,
    to: vi.fn((target: string) => ({
      emit: vi.fn((event: string, payload: unknown) => {
        emitted.push({ target, event, payload });
      }),
    })),
  } as unknown as Server;

  return { server, emitted };
}

describe('ScannerGateway — Máy quét mã vạch không dây qua WebSocket (/scanner)', () => {
  let gateway: ScannerGateway;

  beforeEach(() => {
    gateway = new ScannerGateway();
  });

  afterEach(() => {
    gateway.onModuleDestroy();
  });

  it('1. POS tạo phiên ghép nối thành công: sinh sessionId + token và join đúng room', () => {
    const pos = taoMockSocket('pos-1', 'POS-01');
    const { server } = taoMockServer([pos]);
    gateway.server = server;

    const res = gateway.xuLyTaoPhien(pos, { mayId: 'POS-01' });

    expect(res.ok).toBe(true);
    expect(res.sessionId).toMatch(/^[A-F0-9]{8}$/);
    expect(res.token).toMatch(/^[a-f0-9]{16}$/);
    expect(res.status).toBe('waiting');
    expect(res.expiresAt).toBeTruthy();
    expect(pos.roomsJoined.has(`scanner:${res.sessionId}`)).toBe(true);
  });

  it('2. Từ chối điện thoại ghép nối khi sai token hoặc sai sessionId', () => {
    const pos = taoMockSocket('pos-1', 'POS-01');
    const phone = taoMockSocket('phone-1');
    const { server, emitted } = taoMockServer([pos, phone]);
    gateway.server = server;

    const created = gateway.xuLyTaoPhien(pos, { mayId: 'POS-01' });

    const saiToken = gateway.xuLyDienThoaiThamGia(phone, {
      sessionId: created.sessionId!,
      token: '0000000000000000',
      deviceName: 'iPhone 15',
    });
    expect(saiToken.ok).toBe(false);
    expect(saiToken.message).toContain('không hợp lệ');
    expect(phone.roomsJoined.size).toBe(0);
    expect(emitted).toHaveLength(0);

    const saiSession = gateway.xuLyDienThoaiThamGia(phone, {
      sessionId: 'KHONGCO1',
      token: created.token!,
    });
    expect(saiSession.ok).toBe(false);
    expect(saiSession.message).toContain('không tồn tại');
  });

  it('3. Điện thoại ghép nối đúng token: join room và phát sự kiện connected về POS', () => {
    const pos = taoMockSocket('pos-1', 'POS-01');
    const phone = taoMockSocket('phone-1');
    const { server, emitted } = taoMockServer([pos, phone]);
    gateway.server = server;

    const created = gateway.xuLyTaoPhien(pos, { mayId: 'POS-01' });
    const joined = gateway.xuLyDienThoaiThamGia(phone, {
      sessionId: created.sessionId!,
      token: created.token!,
      deviceName: 'Samsung S24',
    });

    expect(joined.ok).toBe(true);
    expect(joined.status).toBe('connected');
    expect(phone.roomsJoined.has(`scanner:${created.sessionId}`)).toBe(true);

    expect(emitted).toContainEqual(
      expect.objectContaining({
        target: 'pos-1',
        event: SCANNER_EVENTS.STATUS_CHANGED,
        payload: expect.objectContaining({
          sessionId: created.sessionId,
          status: 'connected',
          deviceName: 'Samsung S24',
        }),
      }),
    );
  });

  it('4. 1 phiên tối đa 1 điện thoại: điện thoại thứ 2 dùng đúng QR sẽ thay thế và ngắt kết nối máy cũ', () => {
    const pos = taoMockSocket('pos-1', 'POS-01');
    const phone1 = taoMockSocket('phone-1');
    const phone2 = taoMockSocket('phone-2');
    const { server, emitted } = taoMockServer([pos, phone1, phone2]);
    gateway.server = server;

    const created = gateway.xuLyTaoPhien(pos, { mayId: 'POS-01' });
    gateway.xuLyDienThoaiThamGia(phone1, {
      sessionId: created.sessionId!,
      token: created.token!,
      deviceName: 'Máy cũ',
    });

    emitted.length = 0;

    const res2 = gateway.xuLyDienThoaiThamGia(phone2, {
      sessionId: created.sessionId!,
      token: created.token!,
      deviceName: 'Máy mới',
    });
    expect(res2.ok).toBe(true);
    expect(phone1.roomsJoined.has(`scanner:${created.sessionId}`)).toBe(false);
    expect(phone2.roomsJoined.has(`scanner:${created.sessionId}`)).toBe(true);

    // Máy cũ nhận disconnected
    expect(emitted).toContainEqual(
      expect.objectContaining({
        target: 'phone-1',
        event: SCANNER_EVENTS.STATUS_CHANGED,
        payload: expect.objectContaining({ status: 'disconnected' }),
      }),
    );

    // Máy cũ không còn quyền gửi mã vạch nữa
    const scanFromOld = gateway.xuLyGuiMaVach(phone1, {
      sessionId: created.sessionId!,
      token: created.token!,
      barcode: '8934673123456',
      scannedAt: new Date().toISOString(),
    });
    expect(scanFromOld.ok).toBe(false);
  });

  it('5. Truyền mã vạch realtime về ĐÚNG phòng POS (cô lập giữa 2 quầy POS) & phản hồi kết quả ngược về điện thoại', () => {
    const pos1 = taoMockSocket('pos-1', 'POS-01');
    const pos2 = taoMockSocket('pos-2', 'POS-02');
    const phone1 = taoMockSocket('phone-1');
    const phone2 = taoMockSocket('phone-2');
    const { server, emitted } = taoMockServer([pos1, pos2, phone1, phone2]);
    gateway.server = server;

    const s1 = gateway.xuLyTaoPhien(pos1, { mayId: 'POS-01' });
    const s2 = gateway.xuLyTaoPhien(pos2, { mayId: 'POS-02' });
    gateway.xuLyDienThoaiThamGia(phone1, { sessionId: s1.sessionId!, token: s1.token! });
    gateway.xuLyDienThoaiThamGia(phone2, { sessionId: s2.sessionId!, token: s2.token! });

    emitted.length = 0;

    // Phone 1 gửi mã vạch -> chỉ POS 1 nhận, POS 2 không nhận
    const scanAck = gateway.xuLyGuiMaVach(phone1, {
      sessionId: s1.sessionId!,
      token: s1.token!,
      barcode: '8934673573399',
      scannedAt: '2026-11-23T06:40:00.000Z',
    });
    expect(scanAck.ok).toBe(true);
    expect(scanAck.scanId).toBeTruthy();

    const barcodeEvents = emitted.filter((e) => e.event === SCANNER_EVENTS.BARCODE_RECEIVED);
    expect(barcodeEvents).toHaveLength(1);
    expect(barcodeEvents[0]).toMatchObject({
      target: 'pos-1',
      event: SCANNER_EVENTS.BARCODE_RECEIVED,
      payload: {
        sessionId: s1.sessionId,
        scanId: scanAck.scanId,
        barcode: '8934673573399',
        scannedAt: '2026-11-23T06:40:00.000Z',
      },
    });

    // POS 1 gửi kết quả tìm thấy sản phẩm ngược về Phone 1
    const fbAck = gateway.xuLyPhanHoiKetQua(pos1, {
      sessionId: s1.sessionId!,
      scanId: scanAck.scanId,
      barcode: '8934673573399',
      found: true,
      productName: 'Sữa tươi Vinamilk 100% không đường 180ml',
      price: 9000,
      message: 'Đã thêm vào giỏ hàng',
    });
    expect(fbAck.ok).toBe(true);
    expect(emitted).toContainEqual({
      target: 'phone-1',
      event: SCANNER_EVENTS.SCAN_RESULT,
      payload: {
        sessionId: s1.sessionId,
        scanId: scanAck.scanId,
        barcode: '8934673573399',
        found: true,
        productName: 'Sữa tươi Vinamilk 100% không đường 180ml',
        price: 9000,
        message: 'Đã thêm vào giỏ hàng',
      },
    });

    // POS 2 không thể gửi phản hồi vào phiên của POS 1
    const unauthorizedFb = gateway.xuLyPhanHoiKetQua(pos2, {
      sessionId: s1.sessionId!,
      barcode: '8934673573399',
      found: false,
      message: 'Giả mạo',
    });
    expect(unauthorizedFb.ok).toBe(false);
  });

  it('5b. Quét liên tiếp nhiều sản phẩm trên cùng 1 phiên WebSocket Quản trị không bị ngắt kết nối', () => {
    const adminHost = taoMockSocket('qt-1', 'QUAN-TRI-DANH-MUC');
    const phone = taoMockSocket('phone-qt');
    const { server, emitted } = taoMockServer([adminHost, phone]);
    gateway.server = server;

    const session = gateway.xuLyTaoPhien(adminHost, { mayId: 'QUAN-TRI-DANH-MUC' });
    expect(session.ok).toBe(true);

    const joined = gateway.xuLyDienThoaiThamGia(phone, {
      sessionId: session.sessionId!,
      token: session.token!,
      deviceName: 'Android Admin',
    });
    expect(joined.ok).toBe(true);

    const dsMa = ['8934567890123', '8934673573399', '8930001112223'];
    for (const ma of dsMa) {
      emitted.length = 0;
      const ack = gateway.xuLyGuiMaVach(phone, {
        sessionId: session.sessionId!,
        token: session.token!,
        barcode: ma,
        scannedAt: new Date().toISOString(),
      });
      expect(ack.ok).toBe(true);
      expect(emitted).toContainEqual(
        expect.objectContaining({
          target: 'qt-1',
          event: SCANNER_EVENTS.BARCODE_RECEIVED,
          payload: expect.objectContaining({ barcode: ma }),
        }),
      );

      const fb = gateway.xuLyPhanHoiKetQua(adminHost, {
        sessionId: session.sessionId!,
        scanId: ack.scanId,
        barcode: ma,
        found: true,
        message: `Đã điền mã ${ma}`,
      });
      expect(fb.ok).toBe(true);
      expect(emitted).toContainEqual(
        expect.objectContaining({
          target: 'phone-qt',
          event: SCANNER_EVENTS.SCAN_RESULT,
          payload: expect.objectContaining({ barcode: ma, found: true }),
        }),
      );
    }
  });

  it('6. Tự động dọn phiên hết hạn và dọn phiên ngay khi POS ngắt kết nối', () => {
    const pos = taoMockSocket('pos-1', 'POS-01');
    const phone = taoMockSocket('phone-1');
    const { server, emitted } = taoMockServer([pos, phone]);
    gateway.server = server;

    // Kiểm tra hết hạn chờ (TTL)
    gateway.cauHinhTtlChoTest(10, 100);
    const expiredSession = gateway.xuLyTaoPhien(pos, { mayId: 'POS-01' });
    const cleaned = gateway.donPhienHetHan(Date.now() + 50);
    expect(cleaned).toBe(1);
    expect(gateway.layThongTinPhien(expiredSession.sessionId!)).toBeUndefined();

    // Kiểm tra POS ngắt kết nối -> dọn phiên và báo điện thoại
    gateway.cauHinhTtlChoTest(60_000, 60_000);
    const active = gateway.xuLyTaoPhien(pos, { mayId: 'POS-01' });
    gateway.xuLyDienThoaiThamGia(phone, { sessionId: active.sessionId!, token: active.token! });
    emitted.length = 0;

    gateway.handleDisconnect(pos);
    expect(gateway.layThongTinPhien(active.sessionId!)).toBeUndefined();
    expect(emitted).toContainEqual(
      expect.objectContaining({
        target: 'phone-1',
        event: SCANNER_EVENTS.STATUS_CHANGED,
        payload: expect.objectContaining({ status: 'disconnected' }),
      }),
    );
  });
});

