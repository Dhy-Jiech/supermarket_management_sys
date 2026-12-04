import type { ScannerConnectionStatus } from '@sieuthi/shared';
import { create } from 'zustand';
import { docPhienLuu } from '../models/services/apiClient';
import { mayQuetKhongDayClient } from '../models/services/mayQuetKhongDayClient';
import {
  docTrangThaiAmThanhQuet,
  luuTrangThaiAmThanhQuet,
  phatAmThanhQuet,
} from '../models/utils/amThanhQuet';
import { useGioHangStore } from './useGioHangStore';
import { useKiemKePosStore } from './useKiemKePosStore';

const KHOA_BASE_URL_SCANNER = 'st_pos_scanner_base_url';
const DEBOUNCE_TRUNG_MA_MS = 900;

export interface MucLichSuQuetPos {
  id: string;
  barcode: string;
  nguon: 'HID' | 'DIEN_THOAI';
  found: boolean;
  productName?: string;
  price?: number;
  message: string;
  thoiGian: string;
}

export interface KetQuaXuLyMaVach {
  daBoQuaTrung?: boolean;
  found: boolean;
  productName?: string;
  price?: number;
  message: string;
}

function docUrlCongKhaiDaLuu(): string {
  if (typeof window === 'undefined') return '';
  try {
    const saved = (window.localStorage.getItem(KHOA_BASE_URL_SCANNER) || '').trim();
    return /^https?:\/\//i.test(saved) ? saved : '';
  } catch {
    return '';
  }
}

function layOriginMacDinh(): string {
  if (typeof window === 'undefined') return 'http://localhost:5173';
  const bridge = (
    window as unknown as {
      keymartDesktop?: { layDiaChiMayQuetDienThoai?: (loai: 'pos' | 'quan-tri') => string };
    }
  ).keymartDesktop;
  const desktopUrl = bridge?.layDiaChiMayQuetDienThoai?.('pos');
  if (desktopUrl && /^https?:\/\//i.test(desktopUrl)) {
    return desktopUrl.replace(/\/+$/, '');
  }
  if (window.location?.origin?.startsWith('http')) {
    return window.location.origin;
  }
  return 'http://localhost:5173';
}

interface MayQuetKhongDayState {
  sessionId: string | null;
  token: string | null;
  expiresAt: string | null;
  trangThai: 'idle' | ScannerConnectionStatus;
  tenThietBi: string | null;
  lyDoNgat: string | null;
  dangTaoPhien: boolean;
  loi: string | null;
  amThanhBat: boolean;
  urlCongKhai: string;
  lichSuQuet: MucLichSuQuetPos[];

  // Nội bộ chống quét trùng liên tiếp
  maQuetGanNhat: string | null;
  thoiDiemQuetGanNhat: number;

  batDauPhien: (params: { mayId?: string; accessToken?: string | null }) => Promise<void>;
  ngatKetNoiPhien: () => void;
  datUrlCongKhai: (url: string) => void;
  chuyenAmThanh: () => void;
  xoaLichSuQuet: () => void;
  xuLyMaVachHopNhat: (
    maVach: string,
    options: { nguon: 'HID' | 'DIEN_THOAI'; scanId?: string },
  ) => Promise<KetQuaXuLyMaVach>;
}

export const useMayQuetKhongDayStore = create<MayQuetKhongDayState>((set, get) => ({
  sessionId: null,
  token: null,
  expiresAt: null,
  trangThai: 'idle',
  tenThietBi: null,
  lyDoNgat: null,
  dangTaoPhien: false,
  loi: null,
  amThanhBat: docTrangThaiAmThanhQuet(),
  urlCongKhai: docUrlCongKhaiDaLuu(),
  lichSuQuet: [],
  maQuetGanNhat: null,
  thoiDiemQuetGanNhat: 0,

  batDauPhien: async ({ mayId, accessToken }) => {
    set({ dangTaoPhien: true, loi: null, lyDoNgat: null });
    try {
      const tokenDung = accessToken ?? docPhienLuu()?.accessToken ?? null;
      const res = await mayQuetKhongDayClient.taoPhien({
        mayId,
        accessToken: tokenDung,
        handlers: {
          onTrangThai: (ev) => {
            if (ev.status === 'connected') {
              set({
                trangThai: 'connected',
                tenThietBi: ev.deviceName || 'Điện thoại quét mã',
                lyDoNgat: null,
                loi: null,
              });
            } else if (ev.status === 'disconnected') {
              set((state) => ({
                trangThai: state.sessionId === ev.sessionId ? 'disconnected' : state.trangThai,
                tenThietBi: null,
                lyDoNgat: ev.reason || 'Điện thoại đã ngắt kết nối',
              }));
            } else {
              set({ trangThai: 'waiting', tenThietBi: null });
            }
          },
          onNhanMaVach: (ev) => {
            void get().xuLyMaVachHopNhat(ev.barcode, {
              nguon: 'DIEN_THOAI',
              scanId: ev.scanId,
            });
          },
          onMatKetNoiSocket: () => {
            // Khi socket POS bị ngắt, backend đã tự hủy phiên cũ -> xóa sessionId/token cũ để tránh hiện QR đã chết
            set((state) =>
              state.sessionId
                ? {
                    sessionId: null,
                    token: null,
                    expiresAt: null,
                    trangThai: 'disconnected',
                    tenThietBi: null,
                    lyDoNgat: 'Mất kết nối tới máy chủ WebSocket — bấm "Tạo mã QR mới"',
                  }
                : state,
            );
          },
        },
      });

      if (!res.ok || !res.sessionId || !res.token) {
        set({
          dangTaoPhien: false,
          loi: res.message || 'Không thể tạo phiên ghép nối điện thoại.',
        });
        return;
      }

      set({
        sessionId: res.sessionId,
        token: res.token,
        expiresAt: res.expiresAt || null,
        trangThai: 'waiting',
        tenThietBi: null,
        dangTaoPhien: false,
        loi: null,
      });
    } catch (err) {
      set({
        dangTaoPhien: false,
        loi: err instanceof Error ? err.message : 'Không thể kết nối máy chủ WebSocket',
      });
    }
  },

  ngatKetNoiPhien: () => {
    const { sessionId } = get();
    mayQuetKhongDayClient.dongPhien(sessionId);
    set({
      sessionId: null,
      token: null,
      expiresAt: null,
      trangThai: 'idle',
      tenThietBi: null,
      lyDoNgat: null,
      loi: null,
    });
  },

  datUrlCongKhai: (url) => {
    const sach = url.trim().replace(/\/+$/, '');
    set({ urlCongKhai: sach });
    try {
      if (typeof window !== 'undefined') {
        if (sach) window.localStorage.setItem(KHOA_BASE_URL_SCANNER, sach);
        else window.localStorage.removeItem(KHOA_BASE_URL_SCANNER);
      }
    } catch {
      // Bỏ qua
    }
  },

  chuyenAmThanh: () => {
    set((state) => {
      const next = !state.amThanhBat;
      luuTrangThaiAmThanhQuet(next);
      return { amThanhBat: next };
    });
  },

  xoaLichSuQuet: () => set({ lichSuQuet: [] }),

  xuLyMaVachHopNhat: async (maVach, { nguon, scanId }) => {
    const ma = (maVach || '').trim();
    if (!ma) {
      return { found: false, message: 'Mã vạch trống' };
    }

    const now = Date.now();
    const { maQuetGanNhat, thoiDiemQuetGanNhat, amThanhBat, sessionId } = get();

    // Chống quét trùng liên tiếp trong 900ms cho cùng một mã vạch
    if (maQuetGanNhat === ma && now - thoiDiemQuetGanNhat < DEBOUNCE_TRUNG_MA_MS) {
      return {
        daBoQuaTrung: true,
        found: true,
        message: 'Đã bỏ qua quét trùng liên tiếp',
      };
    }

    set({ maQuetGanNhat: ma, thoiDiemQuetGanNhat: now });

    // Nếu đang mở màn hình Kiểm kê kho trên POS -> định tuyến mã vạch thẳng vào phiên Kiểm kê thay vì giỏ hàng bán
    const kkState = useKiemKePosStore.getState();
    if (kkState.dangMoModalKiemKe && kkState.phieuHienTai) {
      const kqKk = kkState.quetMaVachKiemKe(ma);
      const foundKk = Boolean(kqKk.timThay);
      const msgKk =
        kqKk.thongDiep ||
        (foundKk
          ? `Kiểm kê: ${kqKk.tenHang || ma}`
          : `Mã "${ma}" không nằm trong phiếu kiểm kê`);

      if (amThanhBat) {
        phatAmThanhQuet(foundKk ? 'thanh-cong' : 'loi');
      }

      const mucKk: MucLichSuQuetPos = {
        id: scanId || `${now}-${ma}`,
        barcode: ma,
        nguon,
        found: foundKk,
        productName: kqKk.tenHang,
        message: msgKk,
        thoiGian: new Date(now).toISOString(),
      };
      set((state) => ({
        lichSuQuet: [mucKk, ...state.lichSuQuet].slice(0, 15),
      }));

      if (nguon === 'DIEN_THOAI' && sessionId) {
        void mayQuetKhongDayClient.guiPhanHoi({
          sessionId,
          scanId,
          barcode: ma,
          found: foundKk,
          productName: kqKk.tenHang,
          message: msgKk,
        });
      }

      return { found: foundKk, productName: kqKk.tenHang, message: msgKk };
    }

    const kq = await useGioHangStore.getState().quetHoacNhapMaVach(ma);

    const found = Boolean(kq.thanhCong);
    const productName = kq.tenSanPham;
    const price = typeof kq.giaBan === 'number' ? Math.round(kq.giaBan) : undefined;
    const message = found
      ? productName
        ? `Đã thêm ${productName}`
        : 'Đã thêm vào giỏ hàng'
      : kq.thongDiep || `Không tìm thấy sản phẩm với mã "${ma}"`;

    if (amThanhBat) {
      phatAmThanhQuet(found ? 'thanh-cong' : 'loi');
    }

    const mucMoi: MucLichSuQuetPos = {
      id: scanId || `${now}-${ma}`,
      barcode: ma,
      nguon,
      found,
      productName,
      price,
      message,
      thoiGian: new Date(now).toISOString(),
    };

    set((state) => ({
      lichSuQuet: [mucMoi, ...state.lichSuQuet].slice(0, 15),
    }));

    // Gửi ngược kết quả về màn hình điện thoại nếu mã đến từ điện thoại
    if (nguon === 'DIEN_THOAI' && sessionId) {
      void mayQuetKhongDayClient.guiPhanHoi({
        sessionId,
        scanId,
        barcode: ma,
        found,
        productName,
        price,
        message,
      });
    }

    return { found, productName, price, message };
  },
}));

export function taoUrlGhepNoiDienThoai(
  sessionId: string | null,
  token: string | null,
  urlCongKhai?: string,
): string {
  if (!sessionId || !token) return '';
  let base = (urlCongKhai || '').trim().replace(/\/+$/, '');
  if (base && !/^https?:\/\//i.test(base)) {
    const laIpHoacLocal = /^(\d{1,3}(\.\d{1,3}){3}|localhost)(:\d+)?$/i.test(base);
    const dangHttps =
      typeof window !== 'undefined' && window.location?.protocol === 'https:';
    const proto = dangHttps ? 'https' : laIpHoacLocal ? 'http' : 'https';
    base = `${proto}://${base}`;
  }
  if (!base) base = layOriginMacDinh();
  return `${base}/mobile-scanner?session=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(token)}`;
}
