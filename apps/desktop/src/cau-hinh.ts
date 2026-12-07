import fs from 'node:fs';
import path from 'node:path';

export interface CauHinhDesktop {
  diaChiMayChu: string;
}

export const DIA_CHI_MAY_CHU_MAC_DINH = 'http://localhost:3000';
const TEN_FILE_CAU_HINH = 'config.json';

export function chuanHoaDiaChiMayChu(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return DIA_CHI_MAY_CHU_MAC_DINH;
  const coGiaoThuc = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)
    ? trimmed
    : `http://${trimmed}`;
  try {
    const u = new URL(coGiaoThuc);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') {
      return DIA_CHI_MAY_CHU_MAC_DINH;
    }
    return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, '')}`;
  } catch {
    return DIA_CHI_MAY_CHU_MAC_DINH;
  }
}

export function layDuongDanFileCauHinh(userDataDir: string): string {
  return path.join(userDataDir, TEN_FILE_CAU_HINH);
}

function docFileJsonAnToan(filePath: string): Partial<CauHinhDesktop> | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<CauHinhDesktop>;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Thứ tự ưu tiên đọc địa chỉ máy chủ Backend (không cần build lại .exe):
 * 1. Biến môi trường KEYMART_API_URL
 * 2. File config.json đặt ngay cạnh file Portable .exe (nếu quản trị viên đặt sẵn)
 * 3. File config.json trong thư mục userData (%APPDATA%/keymart-desktop/config.json)
 * 4. Mặc định http://localhost:3000
 */
export function docCauHinhDesktop(
  userDataDir: string,
  portableExeDir?: string,
): CauHinhDesktop {
  if (process.env.KEYMART_API_URL && process.env.KEYMART_API_URL.trim()) {
    return { diaChiMayChu: chuanHoaDiaChiMayChu(process.env.KEYMART_API_URL) };
  }

  const userConfig = docFileJsonAnToan(layDuongDanFileCauHinh(userDataDir));
  if (userConfig?.diaChiMayChu) {
    return { diaChiMayChu: chuanHoaDiaChiMayChu(userConfig.diaChiMayChu) };
  }

  if (portableExeDir) {
    const portableConfig = docFileJsonAnToan(path.join(portableExeDir, TEN_FILE_CAU_HINH));
    if (portableConfig?.diaChiMayChu) {
      return { diaChiMayChu: chuanHoaDiaChiMayChu(portableConfig.diaChiMayChu) };
    }
  }

  return { diaChiMayChu: DIA_CHI_MAY_CHU_MAC_DINH };
}

export function luuCauHinhDesktop(
  userDataDir: string,
  cauHinh: CauHinhDesktop,
): CauHinhDesktop {
  const chuan: CauHinhDesktop = {
    diaChiMayChu: chuanHoaDiaChiMayChu(cauHinh.diaChiMayChu),
  };
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.writeFileSync(
    layDuongDanFileCauHinh(userDataDir),
    JSON.stringify(chuan, null, 2),
    'utf-8',
  );
  return chuan;
}

