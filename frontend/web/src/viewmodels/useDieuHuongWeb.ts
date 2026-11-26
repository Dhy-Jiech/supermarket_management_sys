import { create } from 'zustand';

export type TrangWebKeyMart =
  | 'trang-chu'
  | 'san-pham'
  | 'uu-dai'
  | 'thanh-toan'
  | 'theo-doi-don'
  | 've-keymart';

export interface ThamSoDieuHuongWeb {
  nhomHangId?: string;
  tuKhoa?: string;
  chiKhuyenMai?: boolean;
  maDon?: string;
  soDienThoai?: string;
}

function docTrangThaiTuUrl(): { trang: TrangWebKeyMart; thamSo: ThamSoDieuHuongWeb } {
  if (typeof window === 'undefined') {
    return { trang: 'trang-chu', thamSo: {} };
  }
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const sp = new URLSearchParams(window.location.search);

  let trang: TrangWebKeyMart = 'trang-chu';
  if (path === '/san-pham') trang = 'san-pham';
  else if (path === '/uu-dai') trang = 'uu-dai';
  else if (path === '/thanh-toan') trang = 'thanh-toan';
  else if (path === '/theo-doi-don') trang = 'theo-doi-don';
  else if (path === '/ve-keymart') trang = 've-keymart';

  return {
    trang,
    thamSo: {
      nhomHangId: sp.get('nhom') || undefined,
      tuKhoa: sp.get('q') || undefined,
      chiKhuyenMai: sp.get('km') === '1' ? true : undefined,
      maDon: sp.get('maDon') || undefined,
      soDienThoai: sp.get('sdt') || undefined,
    },
  };
}

function taoUrlTuTrangThai(trang: TrangWebKeyMart, thamSo: ThamSoDieuHuongWeb): string {
  const pathMap: Record<TrangWebKeyMart, string> = {
    'trang-chu': '/',
    'san-pham': '/san-pham',
    'uu-dai': '/uu-dai',
    'thanh-toan': '/thanh-toan',
    'theo-doi-don': '/theo-doi-don',
    've-keymart': '/ve-keymart',
  };
  const sp = new URLSearchParams();
  if (thamSo.nhomHangId) sp.set('nhom', thamSo.nhomHangId);
  if (thamSo.tuKhoa?.trim()) sp.set('q', thamSo.tuKhoa.trim());
  if (thamSo.chiKhuyenMai) sp.set('km', '1');
  if (thamSo.maDon?.trim()) sp.set('maDon', thamSo.maDon.trim().toUpperCase());
  if (thamSo.soDienThoai?.trim()) sp.set('sdt', thamSo.soDienThoai.trim());

  const qs = sp.toString();
  return `${pathMap[trang]}${qs ? `?${qs}` : ''}`;
}

interface DieuHuongWebState {
  trang: TrangWebKeyMart;
  thamSo: ThamSoDieuHuongWeb;
  dieuHuong: (trang: TrangWebKeyMart, thamSo?: ThamSoDieuHuongWeb, cuonLenDau?: boolean) => void;
  dongBoTuPopState: () => void;
}

const khoiTao = docTrangThaiTuUrl();

export const useDieuHuongWeb = create<DieuHuongWebState>((set) => ({
  trang: khoiTao.trang,
  thamSo: khoiTao.thamSo,
  dieuHuong: (trang, thamSo = {}, cuonLenDau = true) => {
    if (typeof window !== 'undefined') {
      const urlMoi = taoUrlTuTrangThai(trang, thamSo);
      window.history.pushState({}, '', urlMoi);
      if (cuonLenDau) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
    set({ trang, thamSo });
  },
  dongBoTuPopState: () => {
    const docLai = docTrangThaiTuUrl();
    set(docLai);
  },
}));

