import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Loader2,
  RefreshCw,
  Smartphone,
  Trash2,
  Unplug,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { dinhDangTienVnd } from '../../models/utils/chuanHoa';
import { useAuthCaStore } from '../../viewmodels/useAuthCaStore';
import {
  taoUrlGhepNoiDienThoai,
  useMayQuetKhongDayStore,
} from '../../viewmodels/useMayQuetKhongDay';
import { STROKE_WIDTH_POS } from '../components/BieuTuongPos';

interface MayQuetDienThoaiModalProps {
  mo: boolean;
  onDong: () => void;
}

function laHostCucBo(): boolean {
  if (typeof window === 'undefined') return true;
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h === '::1';
}

function dinhDangGioNgan(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

export const MayQuetDienThoaiModal: React.FC<MayQuetDienThoaiModalProps> = ({
  mo,
  onDong,
}) => {
  const { mayId } = useAuthCaStore();
  const {
    sessionId,
    token,
    trangThai,
    tenThietBi,
    lyDoNgat,
    dangTaoPhien,
    loi,
    amThanhBat,
    urlCongKhai,
    lichSuQuet,
    batDauPhien,
    ngatKetNoiPhien,
    datUrlCongKhai,
    chuyenAmThanh,
    xoaLichSuQuet,
  } = useMayQuetKhongDayStore();

  const [daSaoChep, setDaSaoChep] = useState(false);
  const [urlNhap, setUrlNhap] = useState(urlCongKhai);
  const [hienChinhUrl, setHienChinhUrl] = useState(() => laHostCucBo() || Boolean(urlCongKhai));

  useEffect(() => {
    setUrlNhap(urlCongKhai);
  }, [urlCongKhai]);

  // Tự động tạo phiên ngay khi mở Modal lần đầu (hoặc phiên trước đã ngắt)
  useEffect(() => {
    if (!mo) return;
    if (!sessionId && !dangTaoPhien) {
      void batDauPhien({ mayId });
    }
  }, [mo, sessionId, dangTaoPhien, mayId, batDauPhien]);

  if (!mo) return null;

  const urlGhepNoi = taoUrlGhepNoiDienThoai(sessionId, token, urlCongKhai);
  const dangKetNoi = trangThai === 'connected';
  const dangCho = trangThai === 'waiting';

  const saoChepUrl = async () => {
    if (!urlGhepNoi) return;
    try {
      await navigator.clipboard.writeText(urlGhepNoi);
      setDaSaoChep(true);
      setTimeout(() => setDaSaoChep(false), 1800);
    } catch {
      // Fallback nếu trình duyệt chặn clipboard
    }
  };

  return (
    <div className="pos-modal-backdrop" role="dialog" aria-modal="true" aria-label="Quét mã vạch bằng điện thoại">
      <div className="pos-modal pos-scanner-modal">
        <div className="pos-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="pos-scanner-header-icon" aria-hidden="true">
              <Smartphone size={18} strokeWidth={STROKE_WIDTH_POS} />
            </span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15.5 }}>Quét mã vạch bằng điện thoại</div>
              <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                Dùng camera điện thoại làm máy quét không dây cho {mayId}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="pos-pill-item"
              onClick={chuyenAmThanh}
              title={amThanhBat ? 'Tắt âm thanh bíp khi quét' : 'Bật âm thanh bíp khi quét'}
            >
              {amThanhBat ? (
                <Volume2 size={15} strokeWidth={STROKE_WIDTH_POS} />
              ) : (
                <VolumeX size={15} strokeWidth={STROKE_WIDTH_POS} />
              )}
              <span>{amThanhBat ? 'Âm bíp: Bật' : 'Âm bíp: Tắt'}</span>
            </button>
            <button
              type="button"
              className="pos-circle-btn"
              onClick={onDong}
              aria-label="Đóng cửa sổ"
            >
              <X size={16} strokeWidth={STROKE_WIDTH_POS} />
            </button>
          </div>
        </div>

        <div className="pos-modal-body pos-scanner-body">
          {/* Cột trái: Mã QR + trạng thái + cấu hình URL LAN/HTTPS */}
          <div className="pos-scanner-qr-col">
            <div
              className={`pos-scanner-status-banner ${
                dangKetNoi ? 'is-connected' : dangCho ? 'is-waiting' : 'is-disconnected'
              }`}
              role="status"
              aria-live="polite"
            >
              <span className="pos-scanner-status-dot" aria-hidden="true" />
              <span>
                {dangTaoPhien
                  ? 'Đang khởi tạo phiên ghép nối...'
                  : dangKetNoi
                    ? `Đã kết nối: ${tenThietBi || 'Điện thoại quét mã'}`
                    : dangCho
                      ? 'Đang chờ điện thoại quét QR...'
                      : lyDoNgat || 'Chưa kết nối điện thoại'}
              </span>
            </div>

            {loi && (
              <div className="pos-alert-bar pos-alert-error" style={{ borderRadius: 12, margin: 0 }}>
                <span>{loi}</span>
              </div>
            )}

            <div className="pos-scanner-qr-box">
              {dangTaoPhien ? (
                <div className="pos-scanner-qr-loading">
                  <Loader2 size={28} className="spin-animate" />
                  <span>Đang tạo mã QR...</span>
                </div>
              ) : urlGhepNoi ? (
                <div className="pos-vietqr-frame" style={{ padding: 14 }}>
                  <QRCodeSVG
                    value={urlGhepNoi}
                    size={196}
                    level="M"
                    bgColor="#FFFFFF"
                    fgColor="#0D3B2E"
                  />
                </div>
              ) : (
                <div className="pos-scanner-qr-loading">
                  <span>Chưa có phiên ghép nối</span>
                </div>
              )}

              {sessionId && (
                <div className="pos-scanner-session-meta">
                  Mã phiên: <strong>{sessionId}</strong>
                </div>
              )}
            </div>

            {/* Chỉnh URL LAN / HTTPS tunnel khi mở POS trên localhost */}
            <div className="pos-scanner-url-card">
              <div className="pos-scanner-url-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 12 }}>
                  <Globe size={14} strokeWidth={STROKE_WIDTH_POS} />
                  Địa chỉ truy cập cho điện thoại
                </span>
                {!hienChinhUrl && (
                  <button
                    type="button"
                    className="pos-link-btn"
                    onClick={() => setHienChinhUrl(true)}
                  >
                    Tùy chỉnh
                  </button>
                )}
              </div>

              {hienChinhUrl && (
                <div className="pos-scanner-url-row">
                  <input
                    type="url"
                    className="pos-input"
                    value={urlNhap}
                    onChange={(e) => setUrlNhap(e.target.value)}
                    placeholder="VD: https://192.168.1.10:5173 hoặc https://pos.tenmien.com"
                    style={{ fontSize: 12.5, height: 34 }}
                  />
                  <button
                    type="button"
                    className="pos-pill-item is-active"
                    style={{ height: 34, padding: '0 12px' }}
                    onClick={() => datUrlCongKhai(urlNhap)}
                  >
                    Áp dụng
                  </button>
                </div>
              )}

              {laHostCucBo() && !urlCongKhai && (
                <div style={{ fontSize: 11.5, color: 'var(--ds-warning)', marginTop: 4 }}>
                  Đang mở bằng <strong>localhost</strong> — hãy nhập link HTTPS Tunnel hoặc IP LAN của máy POS để điện thoại quét mở được trang.
                </div>
              )}

              <div className="pos-scanner-actions-row">
                <button
                  type="button"
                  className="pos-pill-item"
                  disabled={!urlGhepNoi}
                  onClick={() => void saoChepUrl()}
                >
                  {daSaoChep ? <Check size={14} /> : <Copy size={14} />}
                  <span>{daSaoChep ? 'Đã sao chép link' : 'Sao chép link'}</span>
                </button>
                <button
                  type="button"
                  className="pos-pill-item"
                  disabled={dangTaoPhien}
                  onClick={() => void batDauPhien({ mayId })}
                >
                  <RefreshCw size={14} />
                  <span>Tạo mã QR mới</span>
                </button>
              </div>
            </div>
          </div>

          {/* Cột phải: Lịch sử mã vạch vừa quét gần nhất */}
          <div className="pos-scanner-history-col">
            <div className="pos-scanner-history-head">
              <span style={{ fontWeight: 700, fontSize: 13.5 }}>
                Lịch sử quét gần đây ({lichSuQuet.length})
              </span>
              {lichSuQuet.length > 0 && (
                <button
                  type="button"
                  className="pos-link-btn"
                  onClick={xoaLichSuQuet}
                  title="Xóa lịch sử hiển thị"
                >
                  <Trash2 size={13} />
                  <span>Xóa</span>
                </button>
              )}
            </div>

            <div className="pos-scanner-history-list">
              {lichSuQuet.length === 0 ? (
                <div className="pos-scanner-history-empty">
                  Chưa có mã vạch nào được quét trong phiên này. Quét bằng điện thoại hoặc máy quét USB để tự động thêm vào giỏ hàng.
                </div>
              ) : (
                lichSuQuet.map((item) => (
                  <div
                    key={item.id}
                    className={`pos-scanner-history-item ${item.found ? 'is-ok' : 'is-err'}`}
                  >
                    <div className="pos-scanner-history-icon">
                      {item.found ? (
                        <CheckCircle2 size={16} color="var(--ds-accent-text)" />
                      ) : (
                        <XCircle size={16} color="var(--ds-danger)" />
                      )}
                    </div>
                    <div className="pos-scanner-history-info">
                      <div className="pos-scanner-history-title">
                        {item.found ? item.productName || item.barcode : item.message}
                      </div>
                      <div className="pos-scanner-history-sub">
                        <span className="pos-scanner-src-tag">
                          {item.nguon === 'DIEN_THOAI' ? 'ĐT' : 'USB'}
                        </span>
                        <span>{item.barcode}</span>
                        <span>· {dinhDangGioNgan(item.thoiGian)}</span>
                      </div>
                    </div>
                    {item.found && typeof item.price === 'number' && (
                      <div className="pos-scanner-history-price tabular-nums">
                        {dinhDangTienVnd(item.price)}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="pos-modal-footer" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            className="pos-pill-item is-danger"
            disabled={!sessionId}
            onClick={ngatKetNoiPhien}
          >
            <Unplug size={15} strokeWidth={STROKE_WIDTH_POS} />
            <span>Ngắt kết nối</span>
          </button>

          <button type="button" className="pos-pill-item is-active" onClick={onDong}>
            {dangKetNoi ? 'Đóng (giữ kết nối ngầm)' : 'Đóng'}
          </button>
        </div>
      </div>
    </div>
  );
};
