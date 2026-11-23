import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import type { ScannerResultPayload } from '@sieuthi/shared';
import {
  MobileScannerQuanTriClient,
  docThamSoGhepNoiTuUrl,
  kiemTraCooldownMaVach,
  phatAmThanhQuet,
} from '../models/services/mayQuetQuanTriClient';

type TrangThaiTrang = 'connecting' | 'connected' | 'expired' | 'disconnected';

const READER_ELEMENT_ID = 'qt-mobile-scanner-reader';

export const MobileScannerQuanTriPage: React.FC = () => {
  const { sessionId, token } = docThamSoGhepNoiTuUrl(
    window.location.search,
    window.location.pathname,
  );

  const clientRef = useRef<MobileScannerQuanTriClient | null>(null);
  const html5Ref = useRef<Html5Qrcode | null>(null);
  const lanKetNoiRef = useRef(0);
  const maGanNhatRef = useRef<{ ma: string | null; luc: number }>({ ma: null, luc: 0 });

  const [trangThai, setTrangThai] = useState<TrangThaiTrang>(
    sessionId && token ? 'connecting' : 'expired',
  );
  const [thongBaoLoi, setThongBaoLoi] = useState<string>(
    sessionId && token ? '' : 'Mã QR thiếu thông tin phiên (session/token). Vui lòng quét lại QR trên trang Quản trị.',
  );
  const [daQuet, setDaQuet] = useState(0);
  const [phanHoiGanNhat, setPhanHoiGanNhat] = useState<ScannerResultPayload | null>(null);
  const [maThuCong, setMaThuCong] = useState('');
  const [cameraLoi, setCameraLoi] = useState<string | null>(null);

  const dungCamera = async () => {
    const qr = html5Ref.current;
    html5Ref.current = null;
    if (qr) {
      try {
        if (qr.isScanning) await qr.stop();
      } catch {
        // ignore
      }
      try {
        qr.clear();
      } catch {
        // ignore
      }
    }
  };

  const guiMaLenQuanTri = async (barcode: string) => {
    const ma = barcode.trim();
    if (!ma || !clientRef.current) return;
    if (
      kiemTraCooldownMaVach(ma, maGanNhatRef.current.ma, maGanNhatRef.current.luc, Date.now(), 1400)
    ) {
      return;
    }
    maGanNhatRef.current = { ma, luc: Date.now() };
    const ack = await clientRef.current.guiMaVach({ sessionId, token, barcode: ma });
    if (ack.ok) {
      setDaQuet((n) => n + 1);
      phatAmThanhQuet(true);
    } else {
      phatAmThanhQuet(false);
      setPhanHoiGanNhat({
        sessionId,
        barcode: ma,
        found: false,
        message: ack.message || 'Không gửi được mã vạch tới Quản trị.',
      });
    }
  };

  const batCamera = async () => {
    setCameraLoi(null);
    await dungCamera();
    try {
      const qr = new Html5Qrcode(READER_ELEMENT_ID, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.QR_CODE,
        ],
        verbose: false,
      });
      html5Ref.current = qr;
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 140 } },
        (decodedText) => {
          void guiMaLenQuanTri(decodedText);
        },
        () => undefined,
      );
    } catch (err) {
      setCameraLoi(
        err instanceof Error
          ? `Không bật được camera (${err.message}). Bạn vẫn có thể nhập mã vạch thủ công bên dưới.`
          : 'Không bật được camera. Hãy nhập mã vạch thủ công bên dưới.',
      );
    }
  };

  const ketNoi = async () => {
    if (!sessionId || !token) {
      setTrangThai('expired');
      return;
    }
    const lanHienTai = ++lanKetNoiRef.current;
    setTrangThai('connecting');
    setThongBaoLoi('');

    const client = new MobileScannerQuanTriClient();
    clientRef.current?.ngatKetNoi();
    clientRef.current = client;

    try {
      const res = await client.ketNoiVaThamGia({
        sessionId,
        token,
        deviceName: navigator.userAgent.includes('Android')
          ? 'Điện thoại Android'
          : navigator.userAgent.includes('iPhone')
            ? 'iPhone'
            : 'Thiết bị di động',
        handlers: {
          onTrangThai: (ev) => {
            if (lanKetNoiRef.current !== lanHienTai) return;
            if (ev.status === 'disconnected') {
              setTrangThai('disconnected');
              setThongBaoLoi(ev.reason || 'Phiên Quản trị đã đóng.');
            }
          },
          onKetQuaQuanTri: (ev) => {
            if (lanKetNoiRef.current !== lanHienTai) return;
            setPhanHoiGanNhat(ev);
            phatAmThanhQuet(ev.found);
          },
          onMatKetNoi: () => {
            if (lanKetNoiRef.current !== lanHienTai) return;
            setTrangThai('disconnected');
            setThongBaoLoi('Mất kết nối tới máy chủ Quản trị.');
          },
        },
      });

      if (lanKetNoiRef.current !== lanHienTai) return;

      if (!res.ok) {
        setTrangThai('expired');
        setThongBaoLoi(res.message || 'Phiên ghép nối không tồn tại hoặc đã hết hạn.');
        return;
      }

      setTrangThai('connected');
      setTimeout(() => {
        if (lanKetNoiRef.current === lanHienTai) {
          void batCamera();
        }
      }, 200);
    } catch (err) {
      if (lanKetNoiRef.current !== lanHienTai) return;
      setTrangThai('disconnected');
      setThongBaoLoi(err instanceof Error ? err.message : 'Không thể kết nối tới máy chủ Quản trị.');
    }
  };

  useEffect(() => {
    void ketNoi();
    return () => {
      lanKetNoiRef.current += 1;
      void dungCamera();
      clientRef.current?.ngatKetNoi();
      clientRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, token]);

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#F4F7F5',
        color: '#0D3B2E',
        fontFamily: 'Inter, system-ui, sans-serif',
        display: 'flex',
        flexDirection: 'column',
        maxWidth: 480,
        margin: '0 auto',
        padding: 16,
        gap: 12,
      }}
    >
      <header
        style={{
          background: '#0D3B2E',
          color: '#FFFFFF',
          borderRadius: 16,
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>Máy quét Danh mục Hàng hóa</div>
          <div style={{ fontSize: 12, opacity: 0.85 }}>
            Phiên {sessionId || '---'} · Đã quét {daQuet}
          </div>
        </div>
        <span
          style={{
            padding: '4px 10px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 600,
            background:
              trangThai === 'connected'
                ? '#59C94A'
                : trangThai === 'connecting'
                  ? '#F59E0B'
                  : '#EF4444',
            color: trangThai === 'connected' ? '#0D3B2E' : '#FFFFFF',
          }}
        >
          {trangThai === 'connected'
            ? 'Đã kết nối'
            : trangThai === 'connecting'
              ? 'Đang kết nối...'
              : trangThai === 'expired'
                ? 'Phiên hết hạn'
                : 'Mất kết nối'}
        </span>
      </header>

      <div
        style={{
          background: '#111827',
          borderRadius: 16,
          minHeight: 260,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#FFFFFF',
          padding: trangThai === 'connected' ? 0 : 24,
          textAlign: 'center',
        }}
      >
        {trangThai === 'connected' ? (
          <div style={{ width: '100%' }}>
            <div id={READER_ELEMENT_ID} style={{ width: '100%' }} />
            {cameraLoi && (
              <div style={{ padding: 14, fontSize: 13, color: '#FDE68A' }}>{cameraLoi}</div>
            )}
          </div>
        ) : (
          <>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 8 }}>
              {trangThai === 'connecting'
                ? 'Đang kết nối tới trang Quản trị...'
                : trangThai === 'expired'
                  ? 'Phiên ghép nối đã hết hạn'
                  : 'Mất kết nối'}
            </div>
            {thongBaoLoi && (
              <div style={{ fontSize: 13, opacity: 0.85, marginBottom: 14 }}>{thongBaoLoi}</div>
            )}
            {trangThai !== 'connecting' && (
              <button
                type="button"
                onClick={() => void ketNoi()}
                style={{
                  background: '#59C94A',
                  color: '#0D3B2E',
                  border: 'none',
                  borderRadius: 10,
                  padding: '10px 18px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Thử kết nối lại
              </button>
            )}
          </>
        )}
      </div>

      {phanHoiGanNhat && (
        <div
          style={{
            background: phanHoiGanNhat.found ? '#ECFDF3' : '#FEF3C7',
            border: `1px solid ${phanHoiGanNhat.found ? '#BBF7D0' : '#FDE68A'}`,
            borderRadius: 12,
            padding: '12px 14px',
            fontSize: 13,
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 2 }}>
            Mã {phanHoiGanNhat.barcode}
            {phanHoiGanNhat.productName ? ` — ${phanHoiGanNhat.productName}` : ''}
          </div>
          <div>{phanHoiGanNhat.message}</div>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const ma = maThuCong.trim();
          if (!ma) return;
          setMaThuCong('');
          void guiMaLenQuanTri(ma);
        }}
        style={{ display: 'flex', gap: 8, marginTop: 'auto' }}
      >
        <input
          value={maThuCong}
          onChange={(e) => setMaThuCong(e.target.value)}
          placeholder="Nhập mã vạch thủ công (893...)"
          disabled={trangThai !== 'connected'}
          style={{
            flex: 1,
            padding: '12px 14px',
            borderRadius: 12,
            border: '1px solid #CBD5E1',
            fontSize: 14,
            background: '#FFFFFF',
          }}
        />
        <button
          type="submit"
          disabled={trangThai !== 'connected' || !maThuCong.trim()}
          style={{
            padding: '0 18px',
            borderRadius: 12,
            border: 'none',
            background: '#0D3B2E',
            color: '#FFFFFF',
            fontWeight: 700,
            cursor: 'pointer',
            opacity: trangThai !== 'connected' || !maThuCong.trim() ? 0.5 : 1,
          }}
        >
          Gửi
        </button>
      </form>
    </div>
  );
};

