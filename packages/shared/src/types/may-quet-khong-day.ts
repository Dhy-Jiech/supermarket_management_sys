/**
 * @file may-quet-khong-day.ts
 * @description Hằng số sự kiện và kiểu dữ liệu dùng chung cho tính năng
 * ghép nối điện thoại làm máy quét mã vạch không dây cho màn hình POS (Socket.IO).
 */

export const SCANNER_NAMESPACE = '/scanner' as const;

export const SCANNER_EVENTS = {
  /** POS yêu cầu tạo phiên ghép nối mới */
  CREATE_SESSION: 'scanner:create-session',
  /** POS chủ động đóng phiên ghép nối */
  CLOSE_SESSION: 'scanner:close-session',
  /** Điện thoại gửi sessionId + token để tham gia phiên */
  JOIN_SESSION: 'scanner:join-session',
  /** Server phát thay đổi trạng thái kết nối (waiting / connected / disconnected) */
  STATUS_CHANGED: 'scanner:status',
  /** Điện thoại gửi mã vạch vừa quét lên server */
  BARCODE_SEND: 'scanner:barcode',
  /** Server đẩy mã vạch realtime về đúng màn hình POS trong room */
  BARCODE_RECEIVED: 'scanner:barcode-received',
  /** POS phản hồi kết quả thêm sản phẩm ngược về điện thoại */
  SCAN_RESULT: 'scanner:result',
} as const;

export type ScannerConnectionStatus = 'waiting' | 'connected' | 'disconnected';

export interface ScannerCreateSessionRequest {
  mayId?: string;
}

export interface ScannerCreateSessionResponse {
  ok: boolean;
  sessionId?: string;
  token?: string;
  status?: ScannerConnectionStatus;
  expiresAt?: string;
  message?: string;
}

export interface ScannerJoinSessionPayload {
  sessionId: string;
  token: string;
  deviceName?: string;
}

export interface ScannerJoinSessionResponse {
  ok: boolean;
  sessionId?: string;
  status?: ScannerConnectionStatus;
  message?: string;
}

export interface ScannerStatusEvent {
  sessionId: string;
  status: ScannerConnectionStatus;
  deviceName?: string;
  reason?: string;
  updatedAt: string;
}

export interface ScannerBarcodePayload {
  sessionId: string;
  token: string;
  barcode: string;
  scannedAt: string;
  scanId?: string;
}

export interface ScannerBarcodeReceivedEvent {
  sessionId: string;
  scanId: string;
  barcode: string;
  scannedAt: string;
}

export interface ScannerBarcodeAck {
  ok: boolean;
  scanId?: string;
  message?: string;
}

export interface ScannerResultPayload {
  sessionId: string;
  scanId?: string;
  barcode: string;
  found: boolean;
  productName?: string;
  /** Giá bán đơn vị nguyên đồng (VND) */
  price?: number;
  message?: string;
}

export interface ScannerResultAck {
  ok: boolean;
  message?: string;
}

/** Nguồn dữ liệu trả về từ API tra cứu gợi ý mã vạch cho Quản trị (chỉ đọc) */
export type NguonTraCuuGoiY = 'local' | 'open_food_facts' | 'not_found';

export interface GoiYSanPhamTuMaVach {
  tenHang: string;
  thuongHieu?: string;
  /** URL ảnh sản phẩm trích xuất từ Open Food Facts (ưu tiên image_front_url) */
  imageUrl?: string;
  /** Alias tương thích ngược cho imageUrl */
  anhUrl?: string;
  moTa?: string;
  donViCoSo?: string;
  nhomHangId?: string;
  tenNhom?: string;
  giaBanGoiY?: number;
}

export interface SanPhamNoiBoTomTat {
  hangHoaId: string;
  donViId: string;
  maHang: string;
  tenHang: string;
  maVach: string;
  nhomHangId: string;
  tenNhom: string;
  hinhAnh?: string | null;
  imageUrl?: string | null;
  loaiHang: string;
  donViCoSo: string;
  tenDonVi: string;
  giaBan: number;
  tongTon: number;
  trangThai: string;
}

export interface KetQuaTraCuuGoiYMaVach {
  nguon: NguonTraCuuGoiY;
  maVach: string;
  sanPhamNoiBo?: SanPhamNoiBoTomTat;
  goiY?: GoiYSanPhamTuMaVach;
}

