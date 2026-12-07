import { useCallback, useEffect, useRef, useState } from 'react';
import type { ScannerConnectionStatus } from '@sieuthi/shared';
import { docTokenQuanTri } from '../models/services/apiClient';
import {
  MayQuetQuanTriHostClient,
  docUrlCongKhaiQuanTri,
  luuUrlCongKhaiQuanTri,
  phatAmThanhQuet,
} from '../models/services/mayQuetQuanTriClient';

export interface KetQuaXuLyQuetDanhMuc {
  thanhCong: boolean;
  tenSanPham?: string;
  thongDiep: string;
}

export interface PhienMayQuetDanhMucState {
  sessionId: string | null;
  token: string | null;
  trangThaiDt: ScannerConnectionStatus | 'idle';
  tenThietBi: string | null;
  dangTaoPhien: boolean;
  loiDt: string | null;
  urlCongKhai: string;
  linkGhepNoi: string;
  soLanQuet: number;
  capNhatUrlCongKhai: (url: string) => void;
  khoiTaoPhien: () => Promise<void>;
  ngatKetNoi: () => void;
}

/**
 * ViewModel quản lý vòng đời WebSocket máy quét điện thoại ở mức trang Danh mục.
 * Tách biệt hoàn toàn khỏi vòng đời đóng/mở Modal QR và Modal Thêm sản phẩm
 * để giữ kết nối liên tục qua nhiều sản phẩm cho tới khi người dùng bấm Ngắt kết nối.
 */
export function useMayQuetDanhMuc(
  onQuetThanhCong: (maVach: string) => Promise<KetQuaXuLyQuetDanhMuc>,
): PhienMayQuetDanhMucState {
  const hostClientRef = useRef<MayQuetQuanTriHostClient | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const onQuetRef = useRef(onQuetThanhCong);
  onQuetRef.current = onQuetThanhCong;

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [trangThaiDt, setTrangThaiDt] = useState<ScannerConnectionStatus | 'idle'>('idle');
  const [tenThietBi, setTenThietBi] = useState<string | null>(null);
  const [dangTaoPhien, setDangTaoPhien] = useState(false);
  const [loiDt, setLoiDt] = useState<string | null>(null);
  const [soLanQuet, setSoLanQuet] = useState(0);
  const [urlCongKhai, setUrlCongKhai] = useState<string>(() => docUrlCongKhaiQuanTri());

  const capNhatUrlCongKhai = useCallback((url: string) => {
    setUrlCongKhai(luuUrlCongKhaiQuanTri(url));
  }, []);

  const ngatKetNoi = useCallback(() => {
    hostClientRef.current?.dongPhien(sessionIdRef.current);
    hostClientRef.current = null;
    sessionIdRef.current = null;
    setSessionId(null);
    setToken(null);
    setTrangThaiDt('idle');
    setTenThietBi(null);
    setLoiDt(null);
  }, []);

  const khoiTaoPhien = useCallback(async () => {
    setDangTaoPhien(true);
    setLoiDt(null);
    try {
      hostClientRef.current?.dongPhien(sessionIdRef.current);
      const client = new MayQuetQuanTriHostClient();
      hostClientRef.current = client;
      const accessToken = docTokenQuanTri().accessToken;
      const res = await client.taoPhien({
        accessToken,
        handlers: {
          onTrangThai: (ev) => {
            setTrangThaiDt(ev.status);
            if (ev.status === 'connected') {
              setTenThietBi(ev.deviceName || 'Điện thoại quét mã');
              setLoiDt(null);
            } else if (ev.status === 'disconnected') {
              setTenThietBi(null);
            }
          },
          onNhanMaVach: (ev) => {
            const ma = ev.barcode.trim();
            if (!ma) return;
            setSoLanQuet((n) => n + 1);
            void (async () => {
              const kq = await onQuetRef.current(ma);
              phatAmThanhQuet(kq.thanhCong);
              await client.guiPhanHoi({
                sessionId: ev.sessionId,
                scanId: ev.scanId,
                barcode: ma,
                found: kq.thanhCong,
                productName: kq.tenSanPham,
                message: kq.thongDiep,
              });
            })();
          },
          onMatKetNoiSocket: () => {
            setTrangThaiDt('disconnected');
            sessionIdRef.current = null;
            setSessionId(null);
            setToken(null);
            setTenThietBi(null);
          },
        },
      });

      if (!res.ok || !res.sessionId || !res.token) {
        setLoiDt(res.message || 'Không thể tạo phiên ghép nối điện thoại.');
        setTrangThaiDt('idle');
        return;
      }

      sessionIdRef.current = res.sessionId;
      setSessionId(res.sessionId);
      setToken(res.token);
      setTrangThaiDt(res.status ?? 'waiting');
    } catch (err) {
      setLoiDt(err instanceof Error ? err.message : 'Lỗi kết nối máy chủ WebSocket /scanner');
      setTrangThaiDt('idle');
    } finally {
      setDangTaoPhien(false);
    }
  }, []);

  // Chỉ đóng phiên khi người dùng rời khỏi trang Danh mục (unmount)
  useEffect(() => {
    return () => {
      hostClientRef.current?.dongPhien(sessionIdRef.current);
      hostClientRef.current = null;
      sessionIdRef.current = null;
    };
  }, []);

  const baseUrlGhepNoi = (urlCongKhai || docUrlCongKhaiQuanTri()).replace(/\/+$/, '');
  const linkGhepNoi =
    sessionId && token && baseUrlGhepNoi
      ? `${baseUrlGhepNoi}/mobile-scanner?session=${encodeURIComponent(
          sessionId,
        )}&token=${encodeURIComponent(token)}`
      : '';

  return {
    sessionId,
    token,
    trangThaiDt,
    tenThietBi,
    dangTaoPhien,
    loiDt,
    urlCongKhai,
    linkGhepNoi,
    soLanQuet,
    capNhatUrlCongKhai,
    khoiTaoPhien,
    ngatKetNoi,
  };
}

