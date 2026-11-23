import { useEffect, useRef } from 'react';

export interface UseBarcodeScannerOptions {
  /** Kích hoạt lắng nghe (mặc định true) */
  kichHoat?: boolean;
  /** Khoảng cách tối đa (ms) giữa 2 phím liên tiếp của máy quét HID (mặc định 50ms) */
  nguongKhoangCachMs?: number;
  /** Độ dài tối thiểu của chuỗi mã vạch (mặc định 4) */
  doDaiToiThieu?: number;
}

export interface SuKienPhimHid {
  key: string;
  nowMs: number;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  dangTrongOInput?: boolean;
}

/**
 * Bộ lọc thuần túy phân biệt máy quét mã vạch HID (< 50ms/phím + Enter) với người dùng gõ tay.
 */
export function taoBoLocMayQuetHid(options?: {
  nguongKhoangCachMs?: number;
  doDaiToiThieu?: number;
}) {
  const nguongKhoangCachMs = options?.nguongKhoangCachMs ?? 50;
  const doDaiToiThieu = options?.doDaiToiThieu ?? 4;
  let boDem = '';
  let thoiGianCuoi = 0;

  return {
    xuLy(ev: SuKienPhimHid): string | null {
      if (ev.dangTrongOInput) {
        boDem = '';
        return null;
      }

      const khoangCach = ev.nowMs - thoiGianCuoi;

      if (ev.key === 'Enter') {
        const ma = boDem.trim();
        boDem = '';
        thoiGianCuoi = 0;
        if (ma.length >= doDaiToiThieu && khoangCach <= nguongKhoangCachMs * 2) {
          return ma;
        }
        return null;
      }

      if (ev.key.length === 1 && !ev.ctrlKey && !ev.altKey && !ev.metaKey) {
        if (boDem.length > 0 && khoangCach > nguongKhoangCachMs) {
          boDem = ev.key;
        } else {
          boDem += ev.key;
        }
        thoiGianCuoi = ev.nowMs;
      }
      return null;
    },
    reset(): void {
      boDem = '';
      thoiGianCuoi = 0;
    },
  };
}

/**
 * Custom hook `useBarcodeScanner` dành cho máy quét mã vạch USB/Bluetooth (HID Keyboard):
 * - Lắng nghe sự kiện bàn phím toàn cục, nhận diện chuỗi ký tự nhập cực nhanh (< 50ms/phím) kết thúc bằng Enter.
 * - Không can thiệp khi thu ngân đang gõ tay vào ô tìm kiếm, ô SĐT, ghi chú hay textarea.
 */
export function useBarcodeScanner(
  onQuetMa: (maVach: string) => void,
  options?: UseBarcodeScannerOptions,
): void {
  const kichHoat = options?.kichHoat ?? true;
  const nguongKhoangCachMs = options?.nguongKhoangCachMs ?? 50;
  const doDaiToiThieu = options?.doDaiToiThieu ?? 4;

  const callbackRef = useRef(onQuetMa);
  callbackRef.current = onQuetMa;

  useEffect(() => {
    if (!kichHoat) return undefined;

    const boLoc = taoBoLocMayQuetHid({ nguongKhoangCachMs, doDaiToiThieu });

    const xuLyKeydown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const dangTrongOInput =
        Boolean(target) &&
        (target!.tagName === 'INPUT' ||
          target!.tagName === 'TEXTAREA' ||
          target!.tagName === 'SELECT' ||
          target!.isContentEditable);

      const maQuetDuoc = boLoc.xuLy({
        key: e.key,
        nowMs: performance.now(),
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        metaKey: e.metaKey,
        dangTrongOInput,
      });

      if (maQuetDuoc) {
        e.preventDefault();
        callbackRef.current(maQuetDuoc);
      }
    };

    window.addEventListener('keydown', xuLyKeydown);
    return () => {
      boLoc.reset();
      window.removeEventListener('keydown', xuLyKeydown);
    };
  }, [kichHoat, nguongKhoangCachMs, doDaiToiThieu]);
}

