export class LoiApiPos extends Error {
  constructor(
    public readonly status: number,
    public readonly maLoi: string,
    public readonly thongDiep: string,
    public readonly chiTiet?: unknown,
  ) {
    super(thongDiep);
    this.name = 'LoiApiPos';
  }
}

export interface PhienDangNhapLuu {
  accessToken: string;
  refreshToken: string;
  mayId: string;
}

const KHOA_PHIEN = 'sieuthi_pos_phien';

function layDiaChiMayChuDesktop(): string | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as unknown as { keymartDesktop?: { layDiaChiMayChu?: () => string } })
    .keymartDesktop;
  const url = bridge?.layDiaChiMayChu?.();
  return url && url.trim() ? url.trim().replace(/\/+$/, '') : null;
}

export function layBaseUrlApi(): string {
  const desktopUrl = layDiaChiMayChuDesktop();
  if (desktopUrl) return `${desktopUrl}/api/v1`;
  const env = (import.meta as unknown as { env?: Record<string, string> }).env;
  if (env?.VITE_API_URL) return env.VITE_API_URL;
  // Khi mở POS qua trình duyệt (localhost, IP mạng LAN hoặc HTTPS Tunnel), đi qua Vite proxy /api
  if (typeof window !== 'undefined' && window.location?.origin?.startsWith('http')) {
    return '/api/v1';
  }
  return 'http://127.0.0.1:3000/api/v1';
}

export function layBaseUrlWs(): string {
  const desktopUrl = layDiaChiMayChuDesktop();
  if (desktopUrl) return desktopUrl;
  const env = (import.meta as unknown as { env?: Record<string, string> }).env;
  if (env?.VITE_WS_URL) return env.VITE_WS_URL;
  if (typeof window !== 'undefined' && window.location?.origin?.startsWith('http')) {
    return window.location.origin;
  }
  return 'http://127.0.0.1:3000';
}

/**
 * URL WebSocket cho namespace /scanner:
 * Ưu tiên cấu hình Desktop khi chạy trong Electron, hoặc cùng origin (qua Vite proxy /socket.io)
 * để hoạt động mượt qua LAN & HTTPS Tunnel mà không bị lỗi Mixed Content trên trình duyệt điện thoại.
 */
export function layBaseUrlScannerWs(): string {
  const desktopUrl = layDiaChiMayChuDesktop();
  if (desktopUrl) return desktopUrl;
  const env = (import.meta as unknown as { env?: Record<string, string> }).env;
  if (env?.VITE_WS_URL) return env.VITE_WS_URL;
  if (typeof window !== 'undefined' && window.location?.origin?.startsWith('http')) {
    return window.location.origin;
  }
  return 'http://127.0.0.1:3000';
}

export function docPhienLuu(): PhienDangNhapLuu | null {
  if (typeof globalThis.localStorage === 'undefined') return null;
  const raw = globalThis.localStorage.getItem(KHOA_PHIEN);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PhienDangNhapLuu;
  } catch {
    return null;
  }
}

export function luuPhien(phien: PhienDangNhapLuu | null): void {
  if (typeof globalThis.localStorage === 'undefined') return;
  if (!phien) {
    globalThis.localStorage.removeItem(KHOA_PHIEN);
  } else {
    globalThis.localStorage.setItem(KHOA_PHIEN, JSON.stringify(phien));
  }
}

export interface TuyChonGoiApi {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  congKhai?: boolean;
  timeoutMs?: number;
}

let dangLamMoiPromise: Promise<string | null> | null = null;

async function lamMoiAccessToken(): Promise<string | null> {
  const phien = docPhienLuu();
  if (!phien?.refreshToken) return null;

  if (!dangLamMoiPromise) {
    dangLamMoiPromise = (async () => {
      try {
        const res = await fetch(`${layBaseUrlApi()}/auth/lam-moi`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: phien.refreshToken }),
        });
        if (!res.ok) {
          luuPhien(null);
          return null;
        }
        const json = await res.json();
        const data = json?.duLieu ?? json;
        if (data?.accessToken) {
          luuPhien({
            accessToken: data.accessToken,
            refreshToken: data.refreshToken || phien.refreshToken,
            mayId: phien.mayId,
          });
          return data.accessToken as string;
        }
        return null;
      } catch {
        return null;
      } finally {
        dangLamMoiPromise = null;
      }
    })();
  }

  return dangLamMoiPromise;
}

export async function goiApi<T>(
  duongDan: string,
  tuyChon: TuyChonGoiApi = {},
  thuLaiSauRefresh = true,
): Promise<T> {
  const phien = docPhienLuu();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-May-Id': phien?.mayId || 'POS-01',
    'X-Phien-Ban-Client': '1.0.0',
    ...(tuyChon.headers || {}),
  };

  if (!tuyChon.congKhai && phien?.accessToken) {
    headers.Authorization = `Bearer ${phien.accessToken}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), tuyChon.timeoutMs ?? 12000);

  try {
    const res = await fetch(`${layBaseUrlApi()}${duongDan}`, {
      method: tuyChon.method || 'GET',
      headers,
      body: tuyChon.body !== undefined ? JSON.stringify(tuyChon.body) : undefined,
      signal: controller.signal,
    });

    if (res.status === 401 && !tuyChon.congKhai && thuLaiSauRefresh) {
      const tokenMoi = await lamMoiAccessToken();
      if (tokenMoi) {
        return goiApi<T>(duongDan, tuyChon, false);
      }
    }

    const text = await res.text();
    const json = text ? JSON.parse(text) : {};

    if (!res.ok) {
      throw new LoiApiPos(
        res.status,
        json?.maLoi || 'LOI_HE_THONG',
        json?.thongDiep || `Lỗi máy chủ (${res.status})`,
        json?.chiTiet,
      );
    }

    return (json?.duLieu !== undefined ? json.duLieu : json) as T;
  } finally {
    clearTimeout(timeout);
  }
}

