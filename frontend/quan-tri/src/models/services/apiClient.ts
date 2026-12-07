import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';

const KHOA_ACCESS = 'sieuthi_qt_access_token';
const KHOA_REFRESH = 'sieuthi_qt_refresh_token';

export class LoiApiQuanTri extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'LoiApiQuanTri';
  }
}

export function layDiaChiMayChuDesktop(): string | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as unknown as { keymartDesktop?: { layDiaChiMayChu?: () => string } })
    .keymartDesktop;
  const url = bridge?.layDiaChiMayChu?.();
  return url && url.trim() ? url.trim().replace(/\/+$/, '') : null;
}

export function layBaseUrlApi(): string {
  const desktopUrl = layDiaChiMayChuDesktop();
  if (desktopUrl) return `${desktopUrl}/api/v1`;
  const envUrl = import.meta.env?.VITE_API_URL as string | undefined;
  return (envUrl || '/api/v1').replace(/\/$/, '');
}

export function layBaseUrlWs(): string {
  const desktopUrl = layDiaChiMayChuDesktop();
  if (desktopUrl) return desktopUrl;
  const envUrl = import.meta.env?.VITE_WS_URL as string | undefined;
  if (envUrl && envUrl.trim()) return envUrl.trim().replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin?.startsWith('http')) {
    return window.location.origin;
  }
  return '';
}

export function docTokenQuanTri(): { accessToken: string | null; refreshToken: string | null } {
  if (typeof globalThis.localStorage === 'undefined') {
    return { accessToken: null, refreshToken: null };
  }
  return {
    accessToken: globalThis.localStorage.getItem(KHOA_ACCESS),
    refreshToken: globalThis.localStorage.getItem(KHOA_REFRESH),
  };
}

export function luuTokenQuanTri(accessToken: string | null, refreshToken: string | null): void {
  if (typeof globalThis.localStorage === 'undefined') return;
  if (accessToken) globalThis.localStorage.setItem(KHOA_ACCESS, accessToken);
  else globalThis.localStorage.removeItem(KHOA_ACCESS);

  if (refreshToken) globalThis.localStorage.setItem(KHOA_REFRESH, refreshToken);
  else globalThis.localStorage.removeItem(KHOA_REFRESH);
}

export const httpClient = axios.create({
  baseURL: layBaseUrlApi(),
  timeout: 15000,
});

httpClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const { accessToken } = docTokenQuanTri();
  if (accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

let dangLamMoi: Promise<string | null> | null = null;

async function thuLamMoiToken(): Promise<string | null> {
  const { refreshToken } = docTokenQuanTri();
  if (!refreshToken) return null;
  if (!dangLamMoi) {
    dangLamMoi = axios
      .post<{ duLieu?: { accessToken: string; refreshToken?: string }; accessToken?: string; refreshToken?: string }>(
        `${layBaseUrlApi()}/auth/lam-moi`,
        { refreshToken },
      )
      .then((res) => {
        const moi = res.data?.duLieu ?? res.data;
        if (!moi?.accessToken) {
          luuTokenQuanTri(null, null);
          return null;
        }
        luuTokenQuanTri(moi.accessToken, moi.refreshToken || refreshToken);
        return moi.accessToken;
      })
      .catch(() => {
        luuTokenQuanTri(null, null);
        return null;
      })
      .finally(() => {
        dangLamMoi = null;
      });
  }
  return dangLamMoi;
}

httpClient.interceptors.response.use(
  (res) => {
    if (
      res.data &&
      typeof res.data === 'object' &&
      !(res.data instanceof Blob) &&
      'duLieu' in res.data &&
      'thanhCong' in res.data
    ) {
      res.data = (res.data as { duLieu: unknown }).duLieu;
    }
    return res;
  },
  async (
    err: AxiosError<{
      thongDiep?: string | string[];
      maLoi?: string;
      message?: string | string[];
      code?: string;
    }>,
  ) => {
    const config = err.config as (InternalAxiosRequestConfig & { _daThuLai?: boolean }) | undefined;
    if (err.response?.status === 401 && config && !config._daThuLai && !config.url?.includes('/auth/')) {
      config._daThuLai = true;
      const tokenMoi = await thuLamMoiToken();
      if (tokenMoi) {
        config.headers.Authorization = `Bearer ${tokenMoi}`;
        return httpClient.request(config);
      }
    }
    const status = err.response?.status ?? 0;
    const rawMsg = err.response?.data?.thongDiep ?? err.response?.data?.message;
    const msg = Array.isArray(rawMsg)
      ? rawMsg.join(', ')
      : rawMsg || err.message || 'Lỗi kết nối máy chủ';
    const code = err.response?.data?.maLoi || err.response?.data?.code || 'LOI_HE_THONG';
    return Promise.reject(new LoiApiQuanTri(status, code, msg));
  },
);

