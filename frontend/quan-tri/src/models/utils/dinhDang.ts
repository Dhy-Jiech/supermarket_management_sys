import type { ThongTinNguoiDungQt } from '../types';

export function dinhDangTienVnd(soTien: number | string | null | undefined): string {
  const val = Number(soTien ?? 0);
  if (!Number.isFinite(val)) return '0 đ';
  return `${Math.round(val).toLocaleString('vi-VN')} đ`;
}

export function dinhDangSoLuong(sl: number | string | null | undefined): string {
  const val = Number(sl ?? 0);
  if (!Number.isFinite(val)) return '0';
  return val.toLocaleString('vi-VN', { maximumFractionDigits: 3 });
}

export function dinhDangNgayVn(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function dinhDangNgayGioVn(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function coQuyen(nguoiDung: ThongTinNguoiDungQt | null, maQuyen: string): boolean {
  if (!nguoiDung) return false;
  if (nguoiDung.vaiTroMa === 'QUAN_LY' || nguoiDung.vaiTroMa === 'ADMIN') return true;
  const dsQuyen =
    nguoiDung.quyen ??
    (nguoiDung as unknown as { danhSachQuyen?: string[] }).danhSachQuyen ??
    [];
  return dsQuyen.includes(maQuyen) || dsQuyen.includes('*');
}

