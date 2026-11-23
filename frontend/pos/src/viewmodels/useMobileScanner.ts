import { useCallback, useEffect, useRef, useState } from 'react';
import type { ScannerResultPayload } from '@sieuthi/shared';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import {
  docThamSoGhepNoiTuUrl,
  kiemTraCooldownMaVach,
  MobileScannerClient,
} from '../models/services/mobileScannerClient';
import {
  docTrangThaiAmThanhQuet,
  luuTrangThaiAmThanhQuet,
  phatAmThanhQuet,
} from '../models/utils/amThanhQuet';

export type TrangThaiMobileScanner = 'connecting' | 'connected' | 'disconnected' | 'expired';

const DINH_DANG_SIEU_THI: Html5QrcodeSupportedFormats[] = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.QR_CODE,
];

const COOLDOWN_QUET_MS = 1200;

function layTenThietBi(): string {
  if (typeof navigator === 'undefined') return 'Điện thoại quét mã';
  const ua = navigator.userAgent || '';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android';
  return 'Điện thoại quét mã';
}

export function useMobileScanner(vungCameraId: string) {
  const [{ sessionId, token }] = useState(() =>
    docThamSoGhepNoiTuUrl(
      typeof window !== 'undefined' ? window.location.search : '',
      typeof window !== 'undefined' ? window.location.pathname : '',
    ),
  );

  const [trangThai, setTrangThai] = useState<TrangThaiMobileScanner>(() =>
    sessionId && token ? 'connecting' : 'expired',
  );
  const [thongBaoTrangThai, setThongBaoTrangThai] = useState<string>(() =>
    sessionId && token
      ? 'Đang kết nối tới quầy POS...'
      : 'Mã QR thiếu thông tin phiên (session/token). Vui lòng quét lại QR trên màn hình POS.',
  );

  const [cameraDangChay, setCameraDangChay] = useState(false);
  const [tamDung, setTamDung] = useState(false);
  const [loiCamera, setLoiCamera] = useState<string | null>(null);
  const [hoTroFlash, setHoTroFlash] = useState(false);
  const [flashDangBat, setFlashDangBat] = useState(false);
  const [amThanhBat, setAmThanhBat] = useState(() => docTrangThaiAmThanhQuet());
  const [maThuCong, setMaThuCong] = useState('');
  const [dangGuiMa, setDangGuiMa] = useState(false);
  const [phanHoiGanNhat, setPhanHoiGanNhat] = useState<ScannerResultPayload | null>(null);
  const [soMaDaQuet, setSoMaDaQuet] = useState(0);

  const clientRef = useRef<MobileScannerClient | null>(null);
  const qrRef = useRef<Html5Qrcode | null>(null);
  const lanKetNoiRef = useRef(0);
  const maCuRef = useRef<string | null>(null);
  const thoiDiemCuRef = useRef<number>(0);
  const tamDungRef = useRef(false);
  const amThanhRef = useRef(amThanhBat);

  tamDungRef.current = tamDung;
  amThanhRef.current = amThanhBat;

  const dungCamera = useCallback(async () => {
    const qr = qrRef.current;
    if (!qr) return;
    try {
      if (qr.isScanning) {
        await qr.stop();
      }
      qr.clear();
    } catch {
      // Bỏ qua lỗi dọn dẹp camera
    } finally {
      setCameraDangChay(false);
      setFlashDangBat(false);
      setHoTroFlash(false);
    }
  }, []);

  const guiMaLenPos = useCallback(
    async (maVachTho: string, boQuaCooldown = false) => {
      const ma = maVachTho.trim();
      if (!ma || !sessionId || !token) return;

      const now = Date.now();
      if (
        !boQuaCooldown &&
        kiemTraCooldownMaVach(ma, maCuRef.current, thoiDiemCuRef.current, now, COOLDOWN_QUET_MS)
      ) {
        return;
      }

      maCuRef.current = ma;
      thoiDiemCuRef.current = now;

      // Rung nhẹ & bíp khi bắt được mã
      try {
        navigator.vibrate?.(80);
      } catch {
        // Không hỗ trợ vibrate trên iOS Safari
      }
      if (amThanhRef.current) {
        phatAmThanhQuet('thanh-cong');
      }

      setDangGuiMa(true);
      const ack = await clientRef.current?.guiMaVach({ sessionId, token, barcode: ma });
      setDangGuiMa(false);

      if (ack?.ok) {
        setSoMaDaQuet((n) => n + 1);
      } else {
        const msg = ack?.message || 'Không gửi được mã vạch tới POS.';
        setPhanHoiGanNhat({
          sessionId,
          barcode: ma,
          found: false,
          message: msg,
        });
        if (/hết hạn|không tồn tại/i.test(msg)) {
          setTrangThai('expired');
          setThongBaoTrangThai(msg);
        }
      }
    },
    [sessionId, token],
  );

  const batCamera = useCallback(async () => {
    setLoiCamera(null);
    if (typeof window === 'undefined' || !document.getElementById(vungCameraId)) return;

    if (!navigator.mediaDevices?.getUserMedia) {
      setLoiCamera(
        'Trình duyệt không hỗ trợ camera hoặc trang chưa chạy qua HTTPS. Bạn vẫn có thể nhập mã vạch thủ công bên dưới.',
      );
      return;
    }

    try {
      await dungCamera();
      const qr = new Html5Qrcode(vungCameraId, {
        formatsToSupport: DINH_DANG_SIEU_THI,
        verbose: false,
      });
      qrRef.current = qr;

      await qr.start(
        { facingMode: 'environment' },
        {
          fps: 12,
          qrbox: { width: 268, height: 126 },
          aspectRatio: 1.5,
        },
        (decodedText) => {
          if (tamDungRef.current) return;
          void guiMaLenPos(decodedText);
        },
        () => {
          // Không log lỗi frame không có mã
        },
      );

      setCameraDangChay(true);
      setTamDung(false);

      // Kiểm tra xem camera có hỗ trợ đèn Flash (torch) hay không
      try {
        const caps = qr.getRunningTrackCameraCapabilities();
        const torchFeature = caps?.torchFeature?.();
        setHoTroFlash(Boolean(torchFeature?.isSupported?.()));
      } catch {
        setHoTroFlash(false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setCameraDangChay(false);
      setLoiCamera(
        /NotAllowedError|Permission/i.test(msg)
          ? 'Bạn chưa cấp quyền Camera. Hãy bấm "Bật camera" và chọn Cho phép.'
          : 'Không thể tự mở camera sau (iOS/Safari có thể yêu cầu bấm nút). Hãy bấm "Bật camera".',
      );
    }
  }, [vungCameraId, dungCamera, guiMaLenPos]);

  const ketNoiLai = useCallback(async () => {
    if (!sessionId || !token) {
      setTrangThai('expired');
      return;
    }

    const luot = ++lanKetNoiRef.current;
    setTrangThai('connecting');
    setThongBaoTrangThai('Đang kết nối tới quầy POS...');

    const client = new MobileScannerClient();
    clientRef.current?.ngatKetNoi();
    clientRef.current = client;

    try {
      const res = await client.ketNoiVaThamGia({
        sessionId,
        token,
        deviceName: layTenThietBi(),
        handlers: {
          onTrangThai: (ev) => {
            if (lanKetNoiRef.current !== luot) return;
            if (ev.status === 'disconnected') {
              const hetHan = /hết hạn|POS đã đóng|POS đã ngắt|thay thế/i.test(ev.reason || '');
              setTrangThai(hetHan ? 'expired' : 'disconnected');
              setThongBaoTrangThai(ev.reason || 'Đã ngắt kết nối với POS');
              void dungCamera();
            }
          },
          onKetQuaPos: (kq) => {
            if (lanKetNoiRef.current !== luot) return;
            setPhanHoiGanNhat(kq);
            if (!kq.found && amThanhRef.current) {
              phatAmThanhQuet('loi');
            }
          },
          onMatKetNoi: () => {
            if (lanKetNoiRef.current !== luot) return;
            setTrangThai((prev) => (prev === 'expired' ? 'expired' : 'disconnected'));
            setThongBaoTrangThai('Mất kết nối WebSocket tới POS');
          },
        },
      });

      if (lanKetNoiRef.current !== luot) return;

      if (!res.ok) {
        setTrangThai('expired');
        setThongBaoTrangThai(res.message || 'Phiên ghép nối không hợp lệ hoặc đã hết hạn.');
        return;
      }

      setTrangThai('connected');
      setThongBaoTrangThai(`Đã kết nối POS · Phiên ${sessionId}`);
      // Tự động mở camera sau ngay khi ghép nối thành công
      void batCamera();
    } catch (err) {
      if (lanKetNoiRef.current !== luot) return;
      setTrangThai('disconnected');
      setThongBaoTrangThai(err instanceof Error ? err.message : 'Không thể kết nối tới POS.');
    }
  }, [sessionId, token, batCamera, dungCamera]);

  useEffect(() => {
    void ketNoiLai();
    return () => {
      lanKetNoiRef.current++;
      void dungCamera();
      clientRef.current?.ngatKetNoi();
    };
  }, [ketNoiLai, dungCamera]);

  const chuyenFlash = useCallback(async () => {
    const qr = qrRef.current;
    if (!qr || !cameraDangChay || !hoTroFlash) return;
    try {
      const caps = qr.getRunningTrackCameraCapabilities();
      const torchFeature = caps?.torchFeature?.();
      const next = !flashDangBat;
      await torchFeature?.apply(next);
      setFlashDangBat(next);
    } catch {
      setHoTroFlash(false);
    }
  }, [cameraDangChay, hoTroFlash, flashDangBat]);

  const chuyenTamDung = useCallback(() => {
    setTamDung((prev) => !prev);
  }, []);

  const chuyenAmThanh = useCallback(() => {
    setAmThanhBat((prev) => {
      const next = !prev;
      luuTrangThaiAmThanhQuet(next);
      return next;
    });
  }, []);

  const guiMaThuCong = useCallback(async () => {
    const ma = maThuCong.trim();
    if (!ma) return;
    await guiMaLenPos(ma, true);
    setMaThuCong('');
  }, [maThuCong, guiMaLenPos]);

  return {
    sessionId,
    trangThai,
    thongBaoTrangThai,
    cameraDangChay,
    tamDung,
    loiCamera,
    hoTroFlash,
    flashDangBat,
    amThanhBat,
    maThuCong,
    dangGuiMa,
    phanHoiGanNhat,
    soMaDaQuet,
    setMaThuCong,
    batCamera,
    ketNoiLai,
    chuyenFlash,
    chuyenTamDung,
    chuyenAmThanh,
    guiMaThuCong,
  };
}

