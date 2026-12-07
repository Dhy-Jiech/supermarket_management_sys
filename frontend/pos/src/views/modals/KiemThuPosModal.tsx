import React, { useCallback, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Database,
  Eye,
  Loader2,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Scan,
  ShoppingCart,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Upload,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import {
  CAU_HINH_TU_DONG_CHUP,
  tinhDoLechKhungHinh,
  trichXuatAnhXamNho,
  useKiemThuStore,
} from '../../viewmodels/useKiemThuStore';

interface KiemThuPosModalProps {
  mo: boolean;
  onDong: () => void;
}

const DANH_SACH_LOP_LOI = [
  { id: 0, nhan: '0 - Mất nắp / Lỗi nắp' },
  { id: 1, nhan: '1 - Móp méo / Biến dạng' },
  { id: 2, nhan: '2 - Rách / Tróc nhãn' },
];

export const KiemThuPosModal: React.FC<KiemThuPosModalProps> = ({
  mo,
  onDong,
}) => {
  const {
    stream,
    dangBatCamera,
    danhSachThietBi,
    thietBiHienTaiId,
    loiCamera,
    trangThaiDichVuAi,
    thongTinAi,
    trangThaiAi,
    cheDoModal,
    dangXuLy,
    ketQuaHienTai,
    loiKiemThu,
    dangHienAnhKetQua,
    tuDongChupKhiDungYen,
    trangThaiTuDongChup,
    tienDoGiuYen,
    thongBaoThaoTac,
    tenSanPhamDangKy,
    danhSachAnhMau,
    dangDangKySp,
    thongBaoDangKySp,
    dangResetDuLieu,
    thongBaoReset,
    dangGuiPhanHoi,
    maLopLoiBoSot,
    thongBaoPhanHoi,
    datCheDoModal,
    kiemTraTrangThaiAi,
    khoiDongCamera,
    tatCamera,
    doiCamera,
    datTuDongChupKhiDungYen,
    capNhatTrangThaiTuDongChup,
    quayLaiLivePreview,
    datMaLopLoiBoSot,
    chupVaNhanDien,
    guiPhanHoi,
    datTenSanPhamDangKy,
    chupThemAnhMau,
    themAnhMauBase64,
    xoaAnhMau,
    xoaTatCaAnhMau,
    guiDangKySanPham,
    resetDuLieuDaHuanLuyen,
    themVaoGioHang,
    xoaThongBao,
    resetKiemThu,
  } = useKiemThuStore();

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const motionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevGrayRef = useRef<Uint8ClampedArray | null>(null);
  const lastInspectedGrayRef = useRef<Uint8ClampedArray | null>(null);
  const motionPhaseRef = useRef<'IDLE' | 'MOVING' | 'DONE'>('IDLE');
  const stillSinceRef = useRef<number | null>(null);

  const resetBoTheoDoiRung = useCallback(() => {
    prevGrayRef.current = null;
    lastInspectedGrayRef.current = null;
    motionPhaseRef.current = 'IDLE';
    stillSinceRef.current = null;
  }, []);

  // Gắn luồng camera duy nhất vào thẻ <video>
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  // Vòng đời Modal: mở 1 camera duy nhất & kiểm tra trạng thái AI đã preload; đóng thì giải phóng sạch track
  useEffect(() => {
    if (mo) {
      resetBoTheoDoiRung();
      void kiemTraTrangThaiAi();
      void khoiDongCamera();
    } else {
      resetBoTheoDoiRung();
      tatCamera();
      resetKiemThu();
    }
    return () => {
      resetBoTheoDoiRung();
      tatCamera();
    };
  }, [mo, kiemTraTrangThaiAi, khoiDongCamera, tatCamera, resetKiemThu, resetBoTheoDoiRung]);

  // Polling nhẹ khi AI vẫn đang trong quá trình khởi động / warmup sau khi mới bật hệ thống
  const dangNapSanAi =
    trangThaiDichVuAi === 'DANG_KHOI_DONG' ||
    trangThaiDichVuAi === 'DANG_WARMUP';

  useEffect(() => {
    if (!mo || !dangNapSanAi) return;
    const timer = window.setInterval(() => {
      void kiemTraTrangThaiAi();
    }, 1500);
    return () => window.clearInterval(timer);
  }, [mo, dangNapSanAi, kiemTraTrangThaiAi]);

  // Tự động ẩn các thông báo thao tác / cảnh báo trong modal sau 3.5–4.5 giây
  useEffect(() => {
    const coLoi = Boolean(loiKiemThu);
    const coThongBao = Boolean(
      thongBaoThaoTac || thongBaoDangKySp || thongBaoReset || thongBaoPhanHoi,
    );
    if (!coLoi && !coThongBao) return;
    const t = window.setTimeout(() => {
      xoaThongBao();
    }, coLoi ? 4500 : 3500);
    return () => window.clearTimeout(t);
  }, [
    loiKiemThu,
    thongBaoThaoTac,
    thongBaoDangKySp,
    thongBaoReset,
    thongBaoPhanHoi,
    xoaThongBao,
  ]);

  const xuLyChupThuCong = useCallback(() => {
    const state = useKiemThuStore.getState();
    if (state.cheDoModal === 'DANG_KY_SP') {
      chupThemAnhMau(videoRef.current);
      return;
    }
    if (state.dangXuLy) return;
    if (!motionCanvasRef.current && typeof document !== 'undefined') {
      motionCanvasRef.current = document.createElement('canvas');
    }
    const snap = trichXuatAnhXamNho(videoRef.current, motionCanvasRef.current);
    if (snap) {
      lastInspectedGrayRef.current = snap;
      prevGrayRef.current = snap;
    }
    motionPhaseRef.current = 'DONE';
    stillSinceRef.current = null;
    void chupVaNhanDien(videoRef.current);
  }, [chupThemAnhMau, chupVaNhanDien]);

  // Phím tắt chụp ảnh: Space hoặc Enter chụp ngay (bỏ qua khi đang nhập trong INPUT/TEXTAREA/SELECT)
  useEffect(() => {
    if (!mo) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        return;
      }
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault();
        xuLyChupThuCong();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mo, xuLyChupThuCong]);

  // Tự động chụp sau 0,5s đứng yên (chỉ chạy ở chế độ KIEM_THU)
  useEffect(() => {
    if (!mo || !dangBatCamera || !tuDongChupKhiDungYen || cheDoModal !== 'KIEM_THU') {
      return;
    }

    if (!motionCanvasRef.current && typeof document !== 'undefined') {
      motionCanvasRef.current = document.createElement('canvas');
    }

    const timer = window.setInterval(() => {
      const state = useKiemThuStore.getState();
      if (state.dangXuLy || !state.dangBatCamera) return;

      const curGray = trichXuatAnhXamNho(
        videoRef.current,
        motionCanvasRef.current,
      );
      if (!curGray) return;

      const prevGray = prevGrayRef.current;
      prevGrayRef.current = curGray;
      if (!prevGray) {
        if (state.trangThaiTuDongChup !== 'CHO_SAN_PHAM') {
          capNhatTrangThaiTuDongChup('CHO_SAN_PHAM', 0);
        }
        return;
      }

      const motionScore = tinhDoLechKhungHinh(curGray, prevGray);
      const now = performance.now();

      if (motionScore > CAU_HINH_TU_DONG_CHUP.NGUONG_CHUYEN_DONG) {
        motionPhaseRef.current = 'MOVING';
        stillSinceRef.current = null;
        if (state.dangHienAnhKetQua) {
          quayLaiLivePreview();
        }
        if (state.trangThaiTuDongChup !== 'DANG_DI_CHUYEN') {
          capNhatTrangThaiTuDongChup('DANG_DI_CHUYEN', 0);
        }
        return;
      }

      if (motionPhaseRef.current === 'MOVING') {
        if (stillSinceRef.current === null) {
          stillSinceRef.current = now;
        }
        const daGiuMs = now - stillSinceRef.current;
        const tienDo = Math.min(
          1,
          daGiuMs / CAU_HINH_TU_DONG_CHUP.THOI_GIAN_GIU_YEN_MS,
        );

        if (daGiuMs < CAU_HINH_TU_DONG_CHUP.THOI_GIAN_GIU_YEN_MS) {
          capNhatTrangThaiTuDongChup('GIU_YEN', tienDo);
          return;
        }

        const diffLast = lastInspectedGrayRef.current
          ? tinhDoLechKhungHinh(curGray, lastInspectedGrayRef.current)
          : 999;

        if (diffLast > CAU_HINH_TU_DONG_CHUP.NGUONG_KHAC_LAN_TRUOC) {
          lastInspectedGrayRef.current = curGray;
          motionPhaseRef.current = 'DONE';
          stillSinceRef.current = null;
          void chupVaNhanDien(videoRef.current);
        } else {
          motionPhaseRef.current = 'DONE';
          stillSinceRef.current = null;
          capNhatTrangThaiTuDongChup('DA_CHUP', 0);
        }
      }
    }, CAU_HINH_TU_DONG_CHUP.CHU_KY_QUET_MS);

    return () => window.clearInterval(timer);
  }, [
    mo,
    dangBatCamera,
    tuDongChupKhiDungYen,
    cheDoModal,
    capNhatTrangThaiTuDongChup,
    quayLaiLivePreview,
    chupVaNhanDien,
  ]);

  if (!mo) return null;

  const nenAnhTruocKhiGuiAi = (dataUrl: string, maxCanh = 1024): Promise<string> =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const { width, height } = img;
          const tiLe = Math.min(1, maxCanh / Math.max(width, height));
          const w = Math.max(1, Math.round(width * tiLe));
          const h = Math.max(1, Math.round(height * tiLe));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        } catch {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });

  const xuLyTaiAnhTuMay = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          void nenAnhTruocKhiGuiAi(reader.result).then((anhDaNen) => {
            themAnhMauBase64(anhDaNen);
          });
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const xuLyResetDuLieuAi = async () => {
    const dongY = window.confirm(
      'Xóa toàn bộ dữ liệu sản phẩm và phản hồi đã huấn luyện của AI (FAISS, PatchCore, Feedback)?\n\nLưu ý: Các mô hình gốc YOLO/DINOv2 vẫn được giữ nguyên và AI Camera sẽ tự khởi động lại ở trạng thái sạch.',
    );
    if (!dongY) return;
    await resetDuLieuDaHuanLuyen();
  };

  const xuLyDong = () => {
    resetBoTheoDoiRung();
    tatCamera();
    resetKiemThu();
    onDong();
  };

  const xuLySoiTiep = () => {
    resetBoTheoDoiRung();
    quayLaiLivePreview();
  };

  const xuLyChupLai = () => {
    resetBoTheoDoiRung();
    resetKiemThu();
    xoaThongBao();
  };

  const xuLyThemGio = async () => {
    if (ketQuaHienTai) {
      await themVaoGioHang(ketQuaHienTai);
    }
  };

  const nhanTrangThaiTuDong = () => {
    if (!tuDongChupKhiDungYen) {
      return 'Chế độ thủ công: bấm Space / Enter để chụp';
    }
    switch (trangThaiTuDongChup) {
      case 'DANG_DI_CHUYEN':
        return 'Đang đưa sản phẩm vào khung...';
      case 'GIU_YEN':
        return `Giữ yên... ${(tienDoGiuYen * 0.5).toFixed(1)}s / 0.5s`;
      case 'DANG_PHAN_TICH':
        return 'Đang phân tích hình ảnh AI...';
      case 'DA_CHUP':
        return 'Đã chụp xong — nhấc SP ra để soi tiếp hoặc bấm Space';
      default:
        return 'Sẵn sàng • Đặt SP yên 0,5s tự chụp hoặc bấm Space';
    }
  };

  const anhXemKetQua =
    dangHienAnhKetQua && ketQuaHienTai
      ? ketQuaHienTai.anhKhoanhVung || ketQuaHienTai.khungHinhChup || null
      : null;

  return (
    <div className="pos-modal-backdrop" role="dialog" aria-modal="true">
      <div
        className="pos-modal"
        style={{
          maxWidth: 1080,
          width: '95vw',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div className="pos-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Camera size={20} color="var(--accent-primary)" />
              <span style={{ fontWeight: 700, fontSize: 16 }}>
                CAMERA AI — NHẬN DIỆN &amp; PHÁT HIỆN LỖI SẢN PHẨM
              </span>
            </div>
            <div
              style={{
                display: 'inline-flex',
                gap: 4,
                padding: 3,
                background: '#e2e8f0',
                borderRadius: 8,
              }}
              role="tablist"
              aria-label="Chế độ Camera AI"
            >
              <button
                type="button"
                role="tab"
                aria-selected={cheDoModal === 'KIEM_THU'}
                className={`btn ${cheDoModal === 'KIEM_THU' ? 'btn-primary' : 'btn-ghost'}`}
                style={{ height: 30, padding: '0 12px', fontSize: 12.5 }}
                onClick={() => datCheDoModal('KIEM_THU')}
              >
                <Scan size={14} /> Kiểm thử lỗi
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={cheDoModal === 'DANG_KY_SP'}
                className={`btn ${cheDoModal === 'DANG_KY_SP' ? 'btn-primary' : 'btn-ghost'}`}
                style={{ height: 30, padding: '0 12px', fontSize: 12.5 }}
                onClick={() => {
                  datCheDoModal('DANG_KY_SP');
                  fileInputRef.current?.click();
                }}
              >
                <PlusCircle size={14} /> Thêm SP cho AI học
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                style={{ display: 'none' }}
                onChange={xuLyTaiAnhTuMay}
              />
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ padding: '4px 8px' }}
            onClick={xuLyDong}
            aria-label="Đóng modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Thanh công cụ thống nhất cho 1 camera duy nhất */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            padding: '10px 16px',
            background: '#f8fafc',
            borderBottom: '1px solid var(--border-default)',
            fontSize: 13,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span
              className={`pos-badge ${
                dangBatCamera ? 'pos-badge-online' : 'pos-badge-offline'
              }`}
            >
              {dangBatCamera ? <Video size={14} /> : <VideoOff size={14} />}
              {dangBatCamera ? 'Camera: Đang mở' : 'Camera: Đã tắt'}
            </span>

            {danhSachThietBi.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <label
                  htmlFor="camera-select"
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Thiết bị:
                </label>
                <select
                  id="camera-select"
                  className="pos-input"
                  style={{ height: 32, fontSize: 12, padding: '0 8px' }}
                  value={thietBiHienTaiId || ''}
                  onChange={(e) => {
                    resetBoTheoDoiRung();
                    void doiCamera(e.target.value);
                  }}
                >
                  {danhSachThietBi.map((d, index) => (
                    <option key={d.deviceId || index} value={d.deviceId}>
                      {d.label || `Camera ${index + 1}`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              className="btn btn-ghost"
              style={{ height: 32, padding: '0 10px', fontSize: 12 }}
              onClick={() => {
                if (dangBatCamera) {
                  resetBoTheoDoiRung();
                  tatCamera();
                } else {
                  resetBoTheoDoiRung();
                  void khoiDongCamera(thietBiHienTaiId || undefined);
                }
              }}
            >
              {dangBatCamera ? <CameraOff size={14} /> : <Camera size={14} />}
              {dangBatCamera ? 'Tắt camera' : 'Bật camera'}
            </button>
          </div>

          {/* Trạng thái AI Preload / Warmup */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              className="pos-badge"
              title={thongTinAi?.thongBao || ''}
              style={{
                backgroundColor: dangNapSanAi
                  ? 'var(--ds-accent-soft)'
                  : trangThaiAi === 'TRUC_TUYEN'
                    ? '#0D3B2E'
                    : '#fef3c7',
                color: dangNapSanAi
                  ? 'var(--ds-accent-text)'
                  : trangThaiAi === 'TRUC_TUYEN'
                    ? '#ffffff'
                    : '#92400e',
                border: dangNapSanAi
                  ? '1px solid var(--ds-accent-border)'
                  : trangThaiAi === 'TRUC_TUYEN'
                    ? '1px solid #082920'
                    : '1px solid #f59e0b',
              }}
            >
              {dangNapSanAi ? (
                <>
                  <Loader2 size={13} className="spin-animate" />
                  Đang hoàn tất nạp sẵn AI...
                </>
              ) : trangThaiAi === 'TRUC_TUYEN' ? (
                '🟢 AI Trực tuyến (Đã nạp sẵn)'
              ) : (
                '🟡 Chưa kết nối dịch vụ AI'
              )}
            </span>
          </div>
        </div>

        {/* Banner chờ nhẹ khi hệ thống vừa khởi động và AI vẫn đang warmup (không báo lỗi) */}
        {dangNapSanAi && (
          <div
            role="status"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 16px',
              background: 'var(--ds-accent-soft)',
              borderBottom: '1px solid var(--ds-accent-border)',
              color: 'var(--ds-accent-text)',
              fontSize: 12.5,
              fontWeight: 500,
            }}
          >
            <Loader2 size={15} className="spin-animate" />
            <span>
              {thongTinAi?.thongBao ||
                'Đang hoàn tất nạp sẵn mô hình AI vào bộ nhớ... Camera vẫn sẵn sàng, hệ thống sẽ tự chuyển sang AI trực tuyến ngay khi xong.'}
            </span>
          </div>
        )}

        {/* Thân Modal: 1 Khung Camera Preview (trái) & Bảng Kết Quả + Feedback (phải) */}
        <div
          className="pos-modal-body"
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: '1.25fr 1fr',
            gap: 16,
            padding: 16,
            overflowY: 'auto',
          }}
        >
          {/* Cột trái: 1 Camera Preview duy nhất & Bộ điều khiển chụp thống nhất */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: 410,
                backgroundColor: '#0f172a',
                borderRadius: 8,
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 'inset 0 0 10px rgba(0,0,0,0.5)',
              }}
            >
              {dangBatCamera ? (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                    }}
                  />

                  {/* Lớp ảnh kết quả khoanh vùng (annotated_image) phủ lên trên video mà không tắt MediaStream */}
                  {anhXemKetQua && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        backgroundColor: '#0f172a',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <img
                        src={anhXemKetQua}
                        alt="Ảnh kết quả kiểm thử AI"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'contain',
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{
                          position: 'absolute',
                          top: 12,
                          right: 12,
                          height: 32,
                          fontSize: 12,
                          gap: 6,
                        }}
                        onClick={xuLySoiTiep}
                      >
                        <Eye size={14} /> Soi tiếp
                      </button>
                    </div>
                  )}

                  {/* Khung ngắm canh chỉnh khi đang live preview */}
                  {!anhXemKetQua && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '12%',
                        left: '14%',
                        right: '14%',
                        bottom: '16%',
                        border:
                          trangThaiTuDongChup === 'GIU_YEN'
                            ? '2px solid #22c55e'
                            : '2px dashed rgba(255, 255, 255, 0.65)',
                        borderRadius: 8,
                        pointerEvents: 'none',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        padding: 8,
                        transition: 'border-color 0.15s ease',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 11,
                          color: 'rgba(255,255,255,0.9)',
                          fontWeight: 600,
                          textShadow: '0 1px 2px #000',
                        }}
                      >
                        <span>[+] Khung ngắm sản phẩm</span>
                      </div>
                      <div
                        style={{
                          alignSelf: 'center',
                          fontSize: 11,
                          color: 'rgba(255,255,255,0.8)',
                          textShadow: '0 1px 2px #000',
                        }}
                      >
                        Đặt sản phẩm vào giữa khung và giữ yên 0,5 giây
                      </div>
                    </div>
                  )}

                  {/* Thanh trạng thái Auto-Capture 0.5s ở mép dưới video */}
                  <div
                    style={{
                      position: 'absolute',
                      left: 10,
                      right: 10,
                      bottom: 10,
                      background: 'rgba(15, 23, 42, 0.82)',
                      color: '#f8fafc',
                      borderRadius: 6,
                      padding: '6px 10px',
                      fontSize: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      pointerEvents: 'none',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span>{nhanTrangThaiTuDong()}</span>
                      {trangThaiTuDongChup === 'GIU_YEN' && (
                        <strong style={{ color: '#4ade80' }}>
                          {Math.round(tienDoGiuYen * 100)}%
                        </strong>
                      )}
                    </div>
                    {tuDongChupKhiDungYen &&
                      trangThaiTuDongChup === 'GIU_YEN' && (
                        <div
                          style={{
                            width: '100%',
                            height: 4,
                            background: 'rgba(255,255,255,0.2)',
                            borderRadius: 2,
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${Math.round(tienDoGiuYen * 100)}%`,
                              height: '100%',
                              background: '#22c55e',
                              transition: 'width 0.1s linear',
                            }}
                          />
                        </div>
                      )}
                  </div>
                </>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 12,
                    padding: 20,
                    textAlign: 'center',
                    color: '#94a3b8',
                  }}
                >
                  <CameraOff size={48} color="#64748b" />
                  <div style={{ fontSize: 14, fontWeight: 500 }}>
                    Camera đang tạm tắt hoặc chưa được bật
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() =>
                      void khoiDongCamera(thietBiHienTaiId || undefined)
                    }
                  >
                    <Camera size={16} /> Bật Camera ngay
                  </button>
                </div>
              )}

              {/* Thông báo lỗi Camera */}
              {loiCamera && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backgroundColor: 'rgba(15, 23, 42, 0.92)',
                    color: '#f8fafc',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 24,
                    textAlign: 'center',
                    gap: 12,
                  }}
                >
                  <AlertTriangle size={40} color="#ef4444" />
                  <div
                    style={{
                      fontWeight: 700,
                      color: '#fca5a5',
                      fontSize: 15,
                    }}
                  >
                    Không thể mở Camera
                  </div>
                  <div
                    style={{ fontSize: 13, lineHeight: 1.5, maxWidth: 420 }}
                  >
                    {loiCamera}
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ marginTop: 8 }}
                    onClick={() =>
                      void khoiDongCamera(thietBiHienTaiId || undefined)
                    }
                  >
                    <RefreshCw size={14} /> Thử lại
                  </button>
                </div>
              )}
            </div>

            {/* Công tắc tự động chụp 0,5s + Bộ nút chụp thống nhất */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '6px 10px',
                background: '#f8fafc',
                border: '1px solid var(--border-default)',
                borderRadius: 6,
                fontSize: 12.5,
              }}
            >
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                }}
              >
                <input
                  type="checkbox"
                  checked={tuDongChupKhiDungYen}
                  onChange={(e) => {
                    resetBoTheoDoiRung();
                    datTuDongChupKhiDungYen(e.target.checked);
                  }}
                />
                Tự động chụp sau 0,5s đứng yên
              </label>
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                Phím tắt: <kbd>Space</kbd> hoặc <kbd>Enter</kbd>
              </span>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                style={{ flex: 2, gap: 8, fontSize: 14 }}
                disabled={dangXuLy}
                onClick={xuLyChupThuCong}
              >
                {dangXuLy ? (
                  <>
                    <RefreshCw size={18} className="spin-animate" />
                    Đang phân tích AI...
                  </>
                ) : (
                  <>
                    <Scan size={18} />
                    Chụp & Kiểm thử (Space / Enter)
                  </>
                )}
              </button>

              <button
                type="button"
                className="btn btn-ghost"
                style={{ flex: 1, gap: 6 }}
                onClick={xuLyChupLai}
                disabled={dangXuLy || !ketQuaHienTai}
              >
                <RotateCcw size={16} /> Chụp lại
              </button>
            </div>
          </div>

          {/* Cột phải: Bảng Kết Quả Đánh Giá Ngoại Quan & Feedback */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              background: '#f8fafc',
              border: '1px solid var(--border-default)',
              borderRadius: 8,
              padding: 16,
            }}
          >
            <div
              style={{
                fontSize: 13,
                fontWeight: 700,
                color: 'var(--text-secondary)',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                borderBottom: '1px solid var(--border-default)',
                paddingBottom: 8,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span>
                {cheDoModal === 'DANG_KY_SP'
                  ? 'Thêm sản phẩm cho AI nhận diện'
                  : 'Kết quả phân tích ngoại quan'}
              </span>
              {cheDoModal === 'KIEM_THU' && ketQuaHienTai && (
                <span
                  style={{
                    fontSize: 11,
                    color: 'var(--text-muted)',
                    fontWeight: 500,
                    textTransform: 'none',
                  }}
                >
                  Xử lý: {ketQuaHienTai.thoiGianXuLyMs}ms
                </span>
              )}
              {thongTinAi && (
                <span
                  className="tabular-nums"
                  style={{
                    fontSize: 11,
                    color: 'var(--text-muted)',
                    fontWeight: 600,
                    textTransform: 'none',
                  }}
                >
                  <Database size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                  FAISS: {thongTinAi.faissVectors} · PatchCore: {thongTinAi.patchcoreBanks}
                </span>
              )}
            </div>

            {cheDoModal === 'DANG_KY_SP' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div
                  style={{
                    fontSize: 12.5,
                    color: 'var(--text-secondary)',
                    background: '#ffffff',
                    border: '1px solid var(--border-default)',
                    borderRadius: 8,
                    padding: '10px 12px',
                    lineHeight: 1.5,
                  }}
                >
                  Chụp <strong>3–8 góc ảnh sản phẩm nguyên vẹn</strong> (hoặc tải ảnh từ máy) rồi
                  bấm <strong>Huấn luyện &amp; Lưu vào AI</strong>. Lần sau đưa sản phẩm vào camera,
                  AI sẽ tự định danh và phát hiện lỗi (móp, rách nhãn, mất nắp...).
                </div>

                <div>
                  <label
                    htmlFor="ai-enroll-product-name"
                    style={{
                      display: 'block',
                      fontSize: 12.5,
                      fontWeight: 700,
                      marginBottom: 4,
                      color: 'var(--text-primary)',
                    }}
                  >
                    Tên hoặc mã sản phẩm (để AI ghi nhớ)
                  </label>
                  <input
                    id="ai-enroll-product-name"
                    type="text"
                    className="pos-input"
                    style={{ width: '100%', height: 38, fontSize: 13.5 }}
                    placeholder="VD: tra_xanh_c2_dao hoặc Nước ngọt Coca-Cola 320ml"
                    value={tenSanPhamDangKy}
                    onChange={(e) => datTenSanPhamDangKy(e.target.value)}
                    disabled={dangDangKySp}
                  />
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ flex: 1, height: 38, fontSize: 13 }}
                    disabled={dangDangKySp}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={15} /> Chọn / Chèn ảnh sản phẩm từ máy
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ height: 38, fontSize: 13 }}
                    disabled={!dangBatCamera || dangDangKySp}
                    onClick={() => chupThemAnhMau(videoRef.current)}
                  >
                    <Camera size={15} /> Chụp từ Camera
                  </button>
                </div>

                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 6,
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span className="tabular-nums">
                      Ảnh mẫu đã chèn ({danhSachAnhMau.length}/12)
                    </span>
                    {danhSachAnhMau.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ height: 24, padding: '0 8px', fontSize: 11.5 }}
                        onClick={xoaTatCaAnhMau}
                        disabled={dangDangKySp}
                      >
                        Xóa tất cả ảnh
                      </button>
                    )}
                  </div>

                  {danhSachAnhMau.length === 0 ? (
                    <button
                      type="button"
                      disabled={dangDangKySp}
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const files = e.dataTransfer?.files;
                        if (!files) return;
                        Array.from(files).forEach((file) => {
                          if (!file.type.startsWith('image/')) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              themAnhMauBase64(reader.result);
                            }
                          };
                          reader.readAsDataURL(file);
                        });
                      }}
                      style={{
                        width: '100%',
                        border: '1.5px dashed var(--accent-primary)',
                        borderRadius: 8,
                        padding: '26px 14px',
                        textAlign: 'center',
                        color: 'var(--text-secondary)',
                        fontSize: 12.5,
                        background: '#ffffff',
                        cursor: 'pointer',
                      }}
                    >
                      <Upload
                        size={22}
                        color="var(--accent-primary)"
                        style={{ marginBottom: 6 }}
                      />
                      <div>
                        <strong>Bấm vào đây để mở bảng chọn ảnh</strong> hoặc kéo thả nhiều ảnh
                        sản phẩm nguyên vẹn vào khung này.
                      </div>
                    </button>
                  ) : (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                        gap: 8,
                        maxHeight: 200,
                        overflowY: 'auto',
                        padding: 4,
                        background: '#ffffff',
                        border: '1px solid var(--border-default)',
                        borderRadius: 8,
                      }}
                    >
                      {danhSachAnhMau.map((img, idx) => (
                        <div
                          key={idx}
                          style={{
                            position: 'relative',
                            borderRadius: 6,
                            overflow: 'hidden',
                            border: '1px solid var(--border-default)',
                            aspectRatio: '4 / 3',
                          }}
                        >
                          <img
                            src={img}
                            alt={`Ảnh mẫu ${idx + 1}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                          <button
                            type="button"
                            onClick={() => xoaAnhMau(idx)}
                            aria-label={`Xóa ảnh mẫu ${idx + 1}`}
                            style={{
                              position: 'absolute',
                              top: 3,
                              right: 3,
                              width: 20,
                              height: 20,
                              borderRadius: '50%',
                              border: 'none',
                              background: 'rgba(15, 23, 42, 0.78)',
                              color: '#ffffff',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%', height: 42, fontSize: 14, fontWeight: 700 }}
                  disabled={
                    dangDangKySp ||
                    !tenSanPhamDangKy.trim() ||
                    danhSachAnhMau.length === 0
                  }
                  onClick={() => void guiDangKySanPham()}
                >
                  {dangDangKySp ? (
                    <>
                      <Loader2 size={16} className="spin-animate" /> Đang trích xuất đặc trưng &amp;
                      lưu vào AI...
                    </>
                  ) : (
                    <>
                      <PlusCircle size={16} /> Huấn luyện &amp; Lưu sản phẩm vào AI (
                      {danhSachAnhMau.length} ảnh)
                    </>
                  )}
                </button>

                {thongBaoDangKySp && (
                  <div
                    role="status"
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      fontSize: 12.5,
                      fontWeight: 600,
                      background: thongBaoDangKySp.thanhCong ? '#ecfdf5' : '#fef2f2',
                      border: `1px solid ${thongBaoDangKySp.thanhCong ? '#34d399' : '#fca5a5'}`,
                      color: thongBaoDangKySp.thanhCong ? '#065f46' : '#991b1b',
                    }}
                  >
                    {thongBaoDangKySp.noiDung}
                  </div>
                )}
              </div>
            ) : (
              <>
            {loiKiemThu && !dangXuLy && (
              <div
                role="alert"
                style={{
                  padding: '12px 14px',
                  borderRadius: 8,
                  background: '#fef2f2',
                  border: '1.5px solid #ef4444',
                  color: '#991b1b',
                  fontSize: 13,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                }}
              >
                <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <div style={{ fontWeight: 700, marginBottom: 2 }}>
                    Không thể phân tích bằng AI Camera
                  </div>
                  <div>{loiKiemThu}</div>
                </div>
              </div>
            )}

            {!ketQuaHienTai && !dangXuLy && !loiKiemThu && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '40px 16px',
                  textAlign: 'center',
                  gap: 12,
                  color: 'var(--text-muted)',
                  height: '100%',
                }}
              >
                <Scan size={44} color="#94a3b8" />
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 600,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Chưa có dữ liệu kiểm thử
                </div>
                <div style={{ fontSize: 12, maxWidth: 320, lineHeight: 1.5 }}>
                  Đưa sản phẩm vào giữa khung camera và giữ yên{' '}
                  <strong>0,5 giây</strong> để tự động chụp, hoặc nhấn phím{' '}
                  <strong>Space / Enter</strong>.
                </div>
              </div>
            )}

            {dangXuLy && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '50px 16px',
                  gap: 16,
                  color: 'var(--text-secondary)',
                  height: '100%',
                }}
              >
                <RefreshCw
                  size={36}
                  color="var(--accent-primary)"
                  className="spin-animate"
                />
                <div style={{ fontSize: 14, fontWeight: 600 }}>
                  Đang phân tích hình ảnh qua mô hình AI...
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Định danh sản phẩm, kiểm tra khuyết tật ngoại quan & bề mặt
                </div>
              </div>
            )}

            {ketQuaHienTai && !dangXuLy && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {/* Badge Kết Luận */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: 8,
                    backgroundColor:
                      ketQuaHienTai.ketLuan === 'DAT' ? '#ecfdf5' : '#fef2f2',
                    border: `1.5px solid ${
                      ketQuaHienTai.ketLuan === 'DAT' ? '#10b981' : '#ef4444'
                    }`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {ketQuaHienTai.ketLuan === 'DAT' ? (
                      <CheckCircle2 size={26} color="#059669" />
                    ) : (
                      <AlertTriangle size={26} color="#dc2626" />
                    )}
                    <div>
                      <div
                        style={{
                          fontSize: 15,
                          fontWeight: 800,
                          color:
                            ketQuaHienTai.ketLuan === 'DAT'
                              ? '#065f46'
                              : '#991b1b',
                        }}
                      >
                        {ketQuaHienTai.khongPhatHienVatThe
                          ? 'KHÔNG THẤY SẢN PHẨM'
                          : ketQuaHienTai.ketLuan === 'DAT'
                            ? 'ĐẠT TIÊU CHUẨN (PASS)'
                            : 'KHÔNG ĐẠT / LỖI (FAIL)'}
                      </div>
                      <div
                        style={{
                          fontSize: 11.5,
                          color:
                            ketQuaHienTai.ketLuan === 'DAT'
                              ? '#047857'
                              : '#b91c1c',
                        }}
                      >
                        {ketQuaHienTai.khongPhatHienVatThe
                          ? 'Hãy đặt sản phẩm rõ vào giữa khung ngắm'
                          : ketQuaHienTai.ketLuan === 'DAT'
                            ? 'Sản phẩm đủ điều kiện lưu thông tại quầy'
                            : 'Phát hiện khuyết tật ngoại quan hoặc bất thường'}
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div
                      style={{
                        fontSize: 20,
                        fontWeight: 800,
                        color:
                          ketQuaHienTai.ketLuan === 'DAT'
                            ? '#059669'
                            : '#dc2626',
                      }}
                    >
                      {(ketQuaHienTai.diemTongHop * 100).toFixed(1)}%
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      Ngưỡng ≥ {(ketQuaHienTai.nguongDat * 100).toFixed(0)}%
                    </div>
                  </div>
                </div>

                {/* Thông tin sản phẩm nhận diện */}
                {ketQuaHienTai.nhanDien && (
                  <div
                    style={{
                      background: '#ffffff',
                      border: '1px solid var(--border-default)',
                      borderRadius: 6,
                      padding: 10,
                      fontSize: 13,
                    }}
                  >
                    <div
                      style={{ fontWeight: 700, color: 'var(--text-primary)' }}
                    >
                      {ketQuaHienTai.nhanDien.tenSanPhanGoiY}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 12,
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        marginTop: 4,
                      }}
                    >
                      {ketQuaHienTai.nhanDien.maHangGoiY && (
                        <span>
                          Mã:{' '}
                          <strong>{ketQuaHienTai.nhanDien.maHangGoiY}</strong>
                        </span>
                      )}
                      {ketQuaHienTai.nhanDien.maVachPhatHien && (
                        <span>
                          Mã vạch:{' '}
                          <strong>
                            {ketQuaHienTai.nhanDien.maVachPhatHien}
                          </strong>
                        </span>
                      )}
                      <span>
                        Độ tin cậy:{' '}
                        <strong>
                          {(
                            ketQuaHienTai.nhanDien.doTinCayNhanDien * 100
                          ).toFixed(0)}
                          %
                        </strong>
                      </span>
                    </div>
                  </div>
                )}

                {/* Đánh giá từng tiêu chí */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    ĐÁNH GIÁ TỪNG TIÊU CHÍ:
                  </div>

                  {ketQuaHienTai.tieuChi.map((tc) => {
                    const phanTram = Math.min(100, Math.round(tc.diemSo * 100));
                    return (
                      <div
                        key={tc.maTieuChi}
                        style={{
                          background: '#ffffff',
                          border: '1px solid var(--border-default)',
                          borderRadius: 6,
                          padding: '7px 10px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: 12,
                            marginBottom: 4,
                          }}
                        >
                          <span style={{ fontWeight: 600 }}>
                            {tc.tenTieuChi}
                          </span>
                          <span
                            style={{
                              fontWeight: 700,
                              color: tc.datYeuCau ? '#059669' : '#dc2626',
                            }}
                          >
                            {phanTram}% {tc.datYeuCau ? '✓ Đạt' : '✗ Lỗi'}
                          </span>
                        </div>
                        <div
                          style={{
                            width: '100%',
                            height: 6,
                            backgroundColor: '#e2e8f0',
                            borderRadius: 3,
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${phanTram}%`,
                              height: '100%',
                              backgroundColor: tc.datYeuCau
                                ? '#10b981'
                                : '#ef4444',
                              borderRadius: 3,
                              transition: 'width 0.3s ease',
                            }}
                          />
                        </div>
                        {tc.ghiChu && (
                          <div
                            style={{
                              fontSize: 11,
                              color: 'var(--text-muted)',
                              marginTop: 3,
                            }}
                          >
                            {tc.ghiChu}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Danh sách lý do lỗi */}
                {ketQuaHienTai.lyDoLoi && ketQuaHienTai.lyDoLoi.length > 0 && (
                  <div
                    style={{
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                      borderRadius: 6,
                      padding: 10,
                      fontSize: 12,
                      color: '#991b1b',
                    }}
                  >
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>
                      Chi tiết lỗi phát hiện:
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 18 }}>
                      {ketQuaHienTai.lyDoLoi.map((lyDo, i) => (
                        <li key={i}>{lyDo}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Khối Active Learning Feedback (khi kết quả đến từ AI Service thật) */}
                {ketQuaHienTai.nguonKetQua === 'AI_SERVICE' &&
                  !ketQuaHienTai.khongPhatHienVatThe && (
                    <div
                      style={{
                        background: '#ffffff',
                        border: '1px solid var(--border-default)',
                        borderRadius: 6,
                        padding: 10,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          color: 'var(--text-secondary)',
                        }}
                      >
                        PHẢN HỒI HUẤN LUYỆN AI (ACTIVE LEARNING):
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{
                            flex: 1,
                            height: 30,
                            fontSize: 12,
                            gap: 5,
                            backgroundColor: '#15803d',
                          }}
                          disabled={dangGuiPhanHoi}
                          onClick={() => void guiPhanHoi('reward_correct')}
                        >
                          <ThumbsUp size={13} /> Đoán ĐÚNG
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{
                            flex: 1,
                            height: 30,
                            fontSize: 12,
                            gap: 5,
                            borderColor: '#f59e0b',
                            color: '#b45309',
                          }}
                          disabled={dangGuiPhanHoi}
                          onClick={() =>
                            void guiPhanHoi('penalize_false_positive')
                          }
                        >
                          <ThumbsDown size={13} /> Lỗi giả
                        </button>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <select
                          className="pos-input"
                          style={{
                            flex: 1,
                            height: 30,
                            fontSize: 12,
                            padding: '0 6px',
                          }}
                          value={maLopLoiBoSot}
                          onChange={(e) =>
                            datMaLopLoiBoSot(Number(e.target.value))
                          }
                          disabled={dangGuiPhanHoi}
                        >
                          {DANH_SACH_LOP_LOI.map((lop) => (
                            <option key={lop.id} value={lop.id}>
                              {lop.nhan}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="btn btn-danger"
                          style={{ height: 30, fontSize: 12, padding: '0 10px' }}
                          disabled={dangGuiPhanHoi}
                          onClick={() =>
                            void guiPhanHoi('penalize_missed_defect')
                          }
                        >
                          Bỏ sót lỗi
                        </button>
                      </div>
                      {thongBaoPhanHoi && (
                        <div
                          style={{
                            fontSize: 11.5,
                            color: 'var(--ds-accent-text)',
                            background: 'var(--ds-accent-soft)',
                            border: '1px solid var(--ds-accent-border)',
                            borderRadius: 4,
                            padding: '6px 8px',
                            whiteSpace: 'pre-line',
                          }}
                        >
                          {thongBaoPhanHoi}
                        </div>
                      )}
                    </div>
                  )}

                {/* Thêm vào giỏ hàng POS */}
                {ketQuaHienTai.nhanDien && (
                  <div style={{ marginTop: 2 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ width: '100%', height: 38, gap: 8 }}
                      onClick={() => void xuLyThemGio()}
                    >
                      <ShoppingCart size={16} /> Thêm sản phẩm này vào giỏ hàng
                      POS
                    </button>

                    {thongBaoThaoTac && (
                      <div
                        style={{
                          marginTop: 8,
                          padding: '6px 10px',
                          borderRadius: 6,
                          backgroundColor: '#ecfdf5',
                          border: '1px solid #a7f3d0',
                          color: '#065f46',
                          fontSize: 12,
                          fontWeight: 600,
                          textAlign: 'center',
                        }}
                      >
                        {thongBaoThaoTac}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          className="pos-modal-footer"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              className="btn btn-danger"
              style={{ height: 34, padding: '0 12px', fontSize: 12.5, gap: 6 }}
              disabled={dangResetDuLieu || dangDangKySp}
              onClick={() => void xuLyResetDuLieuAi()}
              title="Xóa toàn bộ sản phẩm và phản hồi đã huấn luyện của AI (FAISS, PatchCore, Feedback)"
            >
              {dangResetDuLieu ? (
                <Loader2 size={14} className="spin-animate" />
              ) : (
                <Trash2 size={14} />
              )}
              {dangResetDuLieu ? 'Đang reset dữ liệu AI...' : 'Reset dữ liệu đã huấn luyện'}
            </button>

            {thongBaoReset && (
              <span
                role="status"
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: thongBaoReset.thanhCong ? '#065f46' : '#991b1b',
                }}
              >
                {thongBaoReset.noiDung}
              </span>
            )}
          </div>

          <button type="button" className="btn btn-ghost" onClick={xuLyDong}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
