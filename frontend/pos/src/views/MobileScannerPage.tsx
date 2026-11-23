import React from 'react';
import {
  Camera,
  CheckCircle2,
  Flashlight,
  FlashlightOff,
  Pause,
  Play,
  RefreshCw,
  Send,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import logoIcon from '@sieuthi/shared/logo/logo1.png';
import { dinhDangTienVnd } from '../models/utils/chuanHoa';
import { useMobileScanner } from '../viewmodels/useMobileScanner';
import { STROKE_WIDTH_POS } from './components/BieuTuongPos';

const VUNG_CAMERA_ID = 'keymart-mobile-scanner-reader';

export const MobileScannerPage: React.FC = () => {
  const {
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
  } = useMobileScanner(VUNG_CAMERA_ID);

  const daKetNoi = trangThai === 'connected';
  const nhanTrangThai =
    trangThai === 'connected'
      ? 'Đã kết nối POS'
      : trangThai === 'connecting'
        ? 'Đang kết nối...'
        : trangThai === 'expired'
          ? 'Phiên hết hạn'
          : 'Mất kết nối';

  return (
    <div className="ms-shell">
      {/* 1. Thanh trạng thái trên cùng */}
      <header className="ms-topbar">
        <div className="ms-brand">
          <span className="ms-brand-icon">
            <img src={logoIcon} alt="KeyMart" />
          </span>
          <div>
            <div className="ms-brand-title">Máy quét POS</div>
            <div className="ms-brand-sub">
              {sessionId ? `Phiên ${sessionId} · Đã quét ${soMaDaQuet}` : 'Chưa ghép nối'}
            </div>
          </div>
        </div>

        <div className="ms-topbar-right">
          <span className={`ms-status-pill is-${trangThai}`} role="status" aria-live="polite">
            {daKetNoi ? (
              <Wifi size={14} strokeWidth={STROKE_WIDTH_POS} />
            ) : (
              <WifiOff size={14} strokeWidth={STROKE_WIDTH_POS} />
            )}
            <span>{nhanTrangThai}</span>
          </span>

          <button
            type="button"
            className="ms-icon-btn"
            onClick={chuyenAmThanh}
            aria-label={amThanhBat ? 'Tắt âm bíp' : 'Bật âm bíp'}
            title={amThanhBat ? 'Tắt âm bíp' : 'Bật âm bíp'}
          >
            {amThanhBat ? (
              <Volume2 size={18} strokeWidth={STROKE_WIDTH_POS} />
            ) : (
              <VolumeX size={18} strokeWidth={STROKE_WIDTH_POS} />
            )}
          </button>
        </div>
      </header>

      <main className="ms-main">
        {/* 2. Khung Camera sau + Khung ngắm ngang 1D */}
        <section className="ms-camera-card" aria-label="Khung camera quét mã vạch">
          <div className="ms-camera-viewport">
            <div id={VUNG_CAMERA_ID} className="ms-camera-reader" />

            {cameraDangChay && !tamDung && (
              <div className="ms-reticle" aria-hidden="true">
                <div className="ms-reticle-box">
                  <span className="ms-scan-line" />
                </div>
                <span className="ms-reticle-hint">Đưa mã vạch vào giữa khung ngắm</span>
              </div>
            )}

            {(!cameraDangChay || tamDung) && (
              <div className="ms-camera-overlay">
                {trangThai === 'expired' ? (
                  <>
                    <XCircle size={32} color="#EF4444" />
                    <div className="ms-overlay-title">Phiên ghép nối đã hết hạn</div>
                    <div className="ms-overlay-sub">{thongBaoTrangThai}</div>
                  </>
                ) : !daKetNoi ? (
                  <>
                    <WifiOff size={30} color="#F59E0B" />
                    <div className="ms-overlay-title">{nhanTrangThai}</div>
                    <div className="ms-overlay-sub">{thongBaoTrangThai}</div>
                    <button
                      type="button"
                      className="ms-primary-btn"
                      onClick={() => void ketNoiLai()}
                    >
                      <RefreshCw size={16} strokeWidth={STROKE_WIDTH_POS} />
                      <span>Thử kết nối lại</span>
                    </button>
                  </>
                ) : tamDung ? (
                  <>
                    <Pause size={30} color="#7ED957" />
                    <div className="ms-overlay-title">Đã tạm dừng quét</div>
                    <button type="button" className="ms-primary-btn" onClick={chuyenTamDung}>
                      <Play size={16} strokeWidth={STROKE_WIDTH_POS} />
                      <span>Tiếp tục quét</span>
                    </button>
                  </>
                ) : (
                  <>
                    <Camera size={32} color="#7ED957" />
                    <div className="ms-overlay-title">Sẵn sàng bật camera sau</div>
                    {loiCamera && <div className="ms-overlay-sub">{loiCamera}</div>}
                    <button
                      type="button"
                      className="ms-primary-btn"
                      onClick={() => void batCamera()}
                    >
                      <Camera size={16} strokeWidth={STROKE_WIDTH_POS} />
                      <span>Bật camera quét mã</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        {/* 3. Banner phản hồi realtime từ POS ngay dưới camera */}
        <section
          className={`ms-feedback-banner ${
            !phanHoiGanNhat ? 'is-idle' : phanHoiGanNhat.found ? 'is-ok' : 'is-err'
          }`}
          role="status"
          aria-live="polite"
        >
          {!phanHoiGanNhat ? (
            <span className="ms-feedback-placeholder">
              Quét mã vạch sản phẩm để thêm ngay vào giỏ hàng trên máy tính POS.
            </span>
          ) : phanHoiGanNhat.found ? (
            <>
              <CheckCircle2 size={20} strokeWidth={STROKE_WIDTH_POS} style={{ flexShrink: 0 }} />
              <div className="ms-feedback-text">
                <strong>
                  ✓ Đã thêm: {phanHoiGanNhat.productName || phanHoiGanNhat.barcode}
                  {typeof phanHoiGanNhat.price === 'number'
                    ? ` — ${dinhDangTienVnd(phanHoiGanNhat.price)}`
                    : ''}
                </strong>
                <span>Mã: {phanHoiGanNhat.barcode}</span>
              </div>
            </>
          ) : (
            <>
              <XCircle size={20} strokeWidth={STROKE_WIDTH_POS} style={{ flexShrink: 0 }} />
              <div className="ms-feedback-text">
                <strong>
                  ✕ {phanHoiGanNhat.message || `Không tìm thấy mã ${phanHoiGanNhat.barcode}`}
                </strong>
                <span>Mã: {phanHoiGanNhat.barcode}</span>
              </div>
            </>
          )}
        </section>

        {/* 4. Nút tiện ích cầm 1 tay: Flash + Tạm dừng / Tiếp tục */}
        <div className="ms-controls-grid">
          <button
            type="button"
            className={`ms-ctrl-btn${flashDangBat ? ' is-active' : ''}`}
            disabled={!cameraDangChay || !hoTroFlash}
            onClick={() => void chuyenFlash()}
          >
            {flashDangBat ? (
              <FlashlightOff size={18} strokeWidth={STROKE_WIDTH_POS} />
            ) : (
              <Flashlight size={18} strokeWidth={STROKE_WIDTH_POS} />
            )}
            <span>{hoTroFlash ? (flashDangBat ? 'Tắt đèn Flash' : 'Bật đèn Flash') : 'Flash (không hỗ trợ)'}</span>
          </button>

          <button
            type="button"
            className={`ms-ctrl-btn${tamDung ? ' is-active' : ''}`}
            disabled={!cameraDangChay}
            onClick={chuyenTamDung}
          >
            {tamDung ? (
              <Play size={18} strokeWidth={STROKE_WIDTH_POS} />
            ) : (
              <Pause size={18} strokeWidth={STROKE_WIDTH_POS} />
            )}
            <span>{tamDung ? 'Tiếp tục quét' : 'Tạm dừng'}</span>
          </button>
        </div>

        {/* 5. Ô nhập mã vạch thủ công dự phòng */}
        <form
          className="ms-manual-form"
          onSubmit={(e) => {
            e.preventDefault();
            void guiMaThuCong();
          }}
        >
          <input
            type="text"
            inputMode="numeric"
            className="ms-manual-input"
            value={maThuCong}
            onChange={(e) => setMaThuCong(e.target.value)}
            placeholder="Nhập mã vạch thủ công (khi tem in mờ)..."
            disabled={!daKetNoi || dangGuiMa}
          />
          <button
            type="submit"
            className="ms-send-btn"
            disabled={!daKetNoi || dangGuiMa || !maThuCong.trim()}
          >
            <Send size={16} strokeWidth={STROKE_WIDTH_POS} />
            <span>Gửi</span>
          </button>
        </form>
      </main>
    </div>
  );
};

