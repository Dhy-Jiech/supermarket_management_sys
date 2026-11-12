/**
 * Chuyển chuỗi tiếng Việt có dấu thành không dấu chữ thường để tìm nhanh trên POS (UR-BH-02)
 */
export function boDauTiengViet(vanBan: string): string {
  return (vanBan || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

/**
 * Sinh UUID v7 sắp xếp được theo thời gian (SRS 5.1)
 */
export function taoUuidV7(): string {
  const now = BigInt(Date.now());
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  bytes[0] = Number((now >> 40n) & 0xffn);
  bytes[1] = Number((now >> 32n) & 0xffn);
  bytes[2] = Number((now >> 24n) & 0xffn);
  bytes[3] = Number((now >> 16n) & 0xffn);
  bytes[4] = Number((now >> 8n) & 0xffn);
  bytes[5] = Number(now & 0xffn);

  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Định dạng tiền Việt Nam đồng chuẩn NFR-15: 1.234.567 đ
 */
export function dinhDangTienVnd(soTien: number): string {
  const nguyen = Math.round(Number(soTien) || 0);
  return `${nguyen.toLocaleString('vi-VN')} đ`;
}

/**
 * Định dạng ngày giờ theo múi giờ Asia/Ho_Chi_Minh (NFR-15)
 */
export function dinhDangGioVn(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/**
 * Sinh mã hóa đơn đọc được cho người dùng tại quầy: HD-{maMay}-{yyMMdd}-{6 ký tự}
 */
export function taoMaHoaDonTam(maMay: string): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const ngauNhien = String(Math.floor(100000 + Math.random() * 900000));
  return `HD-${maMay}-${yy}${mm}${dd}-${ngauNhien}`;
}

