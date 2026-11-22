import { useEffect, useRef } from 'react';

export interface BoXuLyPhimTat {
  onF1: () => void;
  onF2: () => void;
  onF3: () => void;
  onF4: () => void;
  onF5: () => void;
  onF6: () => void;
  onF7: () => void;
  onF8?: () => void;
}

/**
 * Phím tắt chức năng F1–F7 cho quầy thu ngân POS (SRS FR-BH-10 & CQ-04)
 */
export function usePhimTatPos(handlers: BoXuLyPhimTat, kichHoat = true) {
  const refHandlers = useRef(handlers);
  refHandlers.current = handlers;

  useEffect(() => {
    if (!kichHoat) return undefined;

    const xuLyPhim = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'F1':
          e.preventDefault();
          refHandlers.current.onF1();
          break;
        case 'F2':
          e.preventDefault();
          refHandlers.current.onF2();
          break;
        case 'F3':
          e.preventDefault();
          refHandlers.current.onF3();
          break;
        case 'F4':
          e.preventDefault();
          refHandlers.current.onF4();
          break;
        case 'F5':
          e.preventDefault();
          refHandlers.current.onF5();
          break;
        case 'F6':
          e.preventDefault();
          refHandlers.current.onF6();
          break;
        case 'F7':
          e.preventDefault();
          refHandlers.current.onF7();
          break;
        case 'F8':
          if (refHandlers.current.onF8) {
            e.preventDefault();
            refHandlers.current.onF8();
          }
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', xuLyPhim);
    return () => window.removeEventListener('keydown', xuLyPhim);
  }, [kichHoat]);
}

/**
 * Hook bắt máy quét mã vạch HID (SRS 4.6 UR-TB-01):
 * Nhận chuỗi ký tự gõ rất nhanh (khoảng cách giữa các phím < 30ms) kết thúc bằng Enter.
 */
export function useMayQuetHid(onQuetMa: (maVach: string) => void, kichHoat = true) {
  const boDem = useRef('');
  const thoiGianPhimCuoi = useRef(0);
  const callbackRef = useRef(onQuetMa);
  callbackRef.current = onQuetMa;

  useEffect(() => {
    if (!kichHoat) return undefined;

    const xuLyPhim = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const dangNhapLieuTrongO =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') &&
        target.getAttribute('data-o-quet-ma') !== 'true';

      if (dangNhapLieuTrongO) return;

      const hienTai = performance.now();
      if (hienTai - thoiGianPhimCuoi.current > 45) {
        boDem.current = '';
      }
      thoiGianPhimCuoi.current = hienTai;

      if (e.key === 'Enter') {
        const ma = boDem.current.trim();
        boDem.current = '';
        if (ma.length >= 4) {
          e.preventDefault();
          callbackRef.current(ma);
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        boDem.current += e.key;
      }
    };

    window.addEventListener('keydown', xuLyPhim);
    return () => window.removeEventListener('keydown', xuLyPhim);
  }, [kichHoat]);
}

