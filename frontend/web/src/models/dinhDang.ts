/**
 * @file dinhDang.ts
 * @description Tiện ích định dạng tiền tệ số nguyên VND, thời gian múi giờ Việt Nam và sinh Idempotency-Key (UUID v7).
 */

const boDinhDangSo = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});

const boDinhDangSoLuong = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 3,
});

export function dinhDangTienVnd(soTien: number | bigint | null | undefined): string {
  if (soTien === null || soTien === undefined) return '0 đ';
  const nguyen = typeof soTien === 'bigint' ? Number(soTien) : Math.round(Number(soTien) || 0);
  return `${boDinhDangSo.format(nguyen)} đ`;
}

export function dinhDangSoLuong(soLuong: number | null | undefined): string {
  const n = Number(soLuong);
  if (!Number.isFinite(n)) return '0';
  return boDinhDangSoLuong.format(n);
}

export function dinhDangNgayVn(chuoiIso: string | null | undefined): string {
  if (!chuoiIso) return '—';
  const d = new Date(chuoiIso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function dinhDangNgayGioVn(chuoiIso: string | null | undefined): string {
  if (!chuoiIso) return '—';
  const d = new Date(chuoiIso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

/**
 * Sinh UUID v7 chuẩn RFC 9562 để dùng cho header Idempotency-Key chống gửi trùng đơn hàng.
 */
export function taoUuidV7(): string {
  const now = BigInt(Date.now());
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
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

