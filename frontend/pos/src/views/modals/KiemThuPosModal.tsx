import React, { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  Scan,
  ShoppingCart,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import type { NhomHangKiemThu } from '../../models/types';
import { useKiemThuStore } from '../../viewmodels/useKiemThuStore';

interface KiemThuPosModalProps {
  mo: boolean;
  onDong: () => void;
}

const DANH_SACH_NHOM_HANG: Array<{
  id: NhomHangKiemThu;
  ten: string;
  icon: string;
  nguong: string;
  moTa: string;
}> = [
    {
      id: 'THUC_PHAM',
      ten: 'Thực phẩm đóng gói',
      icon: '📦',
      nguong: '≥ 85%',
      moTa: 'Bao bì 40% • Mã vạch 35% • Hạn dùng 25%',
    },
    {
      id: 'GIA_DUNG',
      ten: 'Đồ gia dụng',
      icon: '🧴',
      nguong: '≥ 80%',
      moTa: 'Hình dáng 50% • Nhãn mác 35% • Bề mặt 15%',
    },
    {
      id: 'RAU_CU',
      ten: 'Rau củ quả',
      icon: '🍎',
      nguong: '≥ 75%',
      moTa: 'Tươi mới 45% • Chủng loại 35% • Khuyết tật 20%',
    },
  ];

export const KiemThuPosModal: React.FC<KiemThuPosModalProps> = ({ mo, onDong }) => {
  const {
    stream,
    dangBatCamera,
    danhSachThietBi,
    thietBiHienTaiId,
    loiCamera,
    nhomDangChon,
    dangXuLy,
    ketQuaHienTai,
    cheDoEpKetQua,
    thongBaoThaoTac,
    trangThaiAi,
    khoiDongCamera,
    tatCamera,
    doiCamera,
    chuyenNhomHang,
    datCheDoEpKetQua,
    chupVaNhanDien,
    themVaoGioHang,
    xoaThongBao,
    resetKiemThu,
  } = useKiemThuStore();

  const videoRef = useRef<HTMLVideoElement>(null);

  // Gắn luồng video vào thẻ <video> khi stream thay đổi
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  // Vòng đời Modal: Khởi động camera khi mở, tắt sạch track khi đóng/unmount
  useEffect(() => {
    if (mo) {
      void khoiDongCamera();
    } else {
      tatCamera();
      resetKiemThu();
    }
    return () => {
      tatCamera();
    };
  }, [mo, khoiDongCamera, tatCamera, resetKiemThu]);

  // Phím tắt: Bấm Space để Chụp & Nhận diện nhanh
  useEffect(() => {
    if (!mo) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !e.repeat &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'SELECT' &&
        document.activeElement?.tagName !== 'BUTTON'
      ) {
        e.preventDefault();
        void chupVaNhanDien(videoRef.current);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mo, chupVaNhanDien]);

  if (!mo) return null;

  const xuLyDong = () => {
    tatCamera();
    resetKiemThu();
    onDong();
  };

  const xuLyChup = () => {
    void chupVaNhanDien(videoRef.current);
  };

  const xuLyThemGio = async () => {
    if (ketQuaHienTai) {
      await themVaoGioHang(ketQuaHienTai);
    }
  };

  return (
    <div className="pos-modal-backdrop" role="dialog" aria-modal="true">
      <div
        className="pos-modal"
        style={{
          maxWidth: 1040,
          width: '95vw',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div className="pos-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Camera size={20} color="var(--accent-primary)" />
            <span style={{ fontWeight: 700, fontSize: 16 }}>
              KIỂM THỬ NHẬN DIỆN NGOẠI QUAN SẢN PHẨM (AI INSPECTION)
            </span>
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

        {/* Toolbar: Chọn Camera, Bật/Tắt, Nguồn AI */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            padding: '10px 16px',
            background: '#f8fafc',
            borderBottom: '1px solid var(--border-default)',
            fontSize: 13,
          }}
        >
          {/* Trạng thái Camera & Bộ chọn thiết bị */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span
              className={`pos-badge ${dangBatCamera ? 'pos-badge-online' : 'pos-badge-offline'
                }`}
            >
              {dangBatCamera ? <Video size={14} /> : <VideoOff size={14} />}
              {dangBatCamera ? 'Camera: Đang mở' : 'Camera: Đã tắt'}
            </span>

            {danhSachThietBi.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <label
                  htmlFor="camera-select"
                  style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}
                >
                  Thiết bị:
                </label>
                <select
                  id="camera-select"
                  className="pos-input"
                  style={{ height: 32, fontSize: 12, padding: '0 8px' }}
                  value={thietBiHienTaiId || ''}
                  onChange={(e) => void doiCamera(e.target.value)}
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
                  tatCamera();
                } else {
                  void khoiDongCamera(thietBiHienTaiId || undefined);
                }
              }}
            >
              {dangBatCamera ? <CameraOff size={14} /> : <Camera size={14} />}
              {dangBatCamera ? 'Tắt camera' : 'Bật camera'}
            </button>
          </div>

          {/* Trạng thái kết nối AI */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Nguồn AI:</span>
            <span
              className="pos-badge"
              style={{
                backgroundColor: trangThaiAi === 'TRUC_TUYEN' ? '#064e3b' : '#fef3c7',
                color: trangThaiAi === 'TRUC_TUYEN' ? '#ffffff' : '#92400e',
                border:
                  trangThaiAi === 'TRUC_TUYEN'
                    ? '1px solid #065f46'
                    : '1px solid #f59e0b',
              }}
            >
              {trangThaiAi === 'TRUC_TUYEN' ? '🟢 AI Trực tuyến' : '🟡 AI Giả lập (Mock Offline)'}
            </span>
          </div>
        </div>

        {/* Thanh chuyển đổi 3 nhóm hàng (Segmented Control / Tabs) */}
        <div
          style={{
            padding: '12px 16px 0 16px',
            background: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-default)',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 8,
              background: '#f1f5f9',
              padding: 4,
              borderRadius: 8,
            }}
          >
            {DANH_SACH_NHOM_HANG.map((nhom) => {
              const dangChon = nhomDangChon === nhom.id;
              return (
                <button
                  key={nhom.id}
                  type="button"
                  onClick={() => chuyenNhomHang(nhom.id)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '8px 12px',
                    borderRadius: 6,
                    border: 'none',
                    cursor: 'pointer',
                    background: dangChon ? '#ffffff' : 'transparent',
                    boxShadow: dangChon ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 16 }}>{nhom.icon}</span>
                    <span
                      style={{
                        fontWeight: dangChon ? 700 : 500,
                        color: dangChon ? 'var(--accent-primary)' : 'var(--text-primary)',
                        fontSize: 13,
                      }}
                    >
                      {nhom.ten}
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        padding: '1px 6px',
                        borderRadius: 4,
                        background: dangChon ? 'var(--accent-primary-soft)' : '#e2e8f0',
                        color: dangChon ? 'var(--accent-primary)' : 'var(--text-muted)',
                        fontWeight: 600,
                      }}
                    >
                      {nhom.nguong}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: 'var(--text-muted)',
                      marginTop: 2,
                    }}
                  >
                    {nhom.moTa}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Thân Modal: Khung Video (60%) & Bảng Kết Quả (40%) */}
        <div
          className="pos-modal-body"
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: '1.2fr 1fr',
            gap: 16,
            padding: 16,
            overflowY: 'auto',
          }}
        >
          {/* Cột trái: Camera Stream & Điều khiển */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: 380,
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
                  {/* Khung ngắm định vị sản phẩm */}
                  <div
                    style={{
                      position: 'absolute',
                      top: '15%',
                      left: '15%',
                      right: '15%',
                      bottom: '15%',
                      border: '2px dashed rgba(255, 255, 255, 0.65)',
                      borderRadius: 8,
                      pointerEvents: 'none',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      padding: 8,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 11,
                        color: 'rgba(255,255,255,0.85)',
                        fontWeight: 600,
                        textShadow: '0 1px 2px #000',
                      }}
                    >
                      <span>[+] Khung ngắm</span>
                      <span>{nhomDangChon}</span>
                    </div>
                    <div
                      style={{
                        alignSelf: 'center',
                        fontSize: 11,
                        color: 'rgba(255,255,255,0.7)',
                        textShadow: '0 1px 2px #000',
                      }}
                    >
                      Đặt sản phẩm vào giữa khung hình
                    </div>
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
                    onClick={() => void khoiDongCamera(thietBiHienTaiId || undefined)}
                  >
                    <Camera size={16} /> Bật Camera ngay
                  </button>
                </div>
              )}

              {/* Thông báo lỗi Camera nếu có */}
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
                  <div style={{ fontWeight: 700, color: '#fca5a5', fontSize: 15 }}>
                    Không thể mở Camera
                  </div>
                  <div style={{ fontSize: 13, lineHeight: 1.5, maxWidth: 420 }}>
                    {loiCamera}
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ marginTop: 8 }}
                    onClick={() => void khoiDongCamera(thietBiHienTaiId || undefined)}
                  >
                    <RefreshCw size={14} /> Thử lại
                  </button>
                </div>
              )}
            </div>

            {/* Các nút bấm thao tác chụp */}
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                style={{ flex: 2, gap: 8, fontSize: 14 }}
                disabled={dangXuLy}
                onClick={xuLyChup}
              >
                {dangXuLy ? (
                  <>
                    <RefreshCw size={18} className="spin-animate" />
                    Đang phân tích AI...
                  </>
                ) : (
                  <>
                    <Scan size={18} />
                    Chụp & Nhận diện (Phím Space)
                  </>
                )}
              </button>

              <button
                type="button"
                className="btn btn-ghost"
                style={{ flex: 1, gap: 6 }}
                onClick={() => {
                  resetKiemThu();
                  xoaThongBao();
                }}
                disabled={dangXuLy || !ketQuaHienTai}
              >
                <RotateCcw size={16} /> Chụp lại
              </button>
            </div>
          </div>

          {/* Cột phải: Bảng Kết Quả Đánh Giá Ngoại Quan */}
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
              <span>Kết quả phân tích ngoại quan</span>
              {ketQuaHienTai && (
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
            </div>

            {/* Chưa có kết quả */}
            {!ketQuaHienTai && !dangXuLy && (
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
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Chưa có dữ liệu kiểm thử
                </div>
                <div style={{ fontSize: 12, maxWidth: 320, lineHeight: 1.5 }}>
                  Đưa sản phẩm trước ống kính camera, chọn đúng nhóm hàng và bấm nút{' '}
                  <strong>"Chụp & Nhận diện"</strong> (hoặc nhấn phím <strong>Space</strong>).
                </div>
              </div>
            )}

            {/* Đang xử lý */}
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
                <RefreshCw size={36} color="var(--accent-primary)" className="spin-animate" />
                <div style={{ fontSize: 14, fontWeight: 600 }}>
                  Đang phân tích hình ảnh qua mô hình AI...
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Kiểm tra khuyết tật, tem nhãn, màu sắc và đối soát danh mục
                </div>
              </div>
            )}

            {/* Hiển thị kết quả chi tiết */}
            {ketQuaHienTai && !dangXuLy && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Badge Kết Luận Lớn: ĐẠT hoặc LỖI */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px',
                    borderRadius: 8,
                    backgroundColor:
                      ketQuaHienTai.ketLuan === 'DAT' ? '#ecfdf5' : '#fef2f2',
                    border: `1.5px solid ${ketQuaHienTai.ketLuan === 'DAT' ? '#10b981' : '#ef4444'
                      }`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {ketQuaHienTai.ketLuan === 'DAT' ? (
                      <CheckCircle2 size={28} color="#059669" />
                    ) : (
                      <AlertTriangle size={28} color="#dc2626" />
                    )}
                    <div>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 800,
                          color:
                            ketQuaHienTai.ketLuan === 'DAT' ? '#065f46' : '#991b1b',
                        }}
                      >
                        {ketQuaHienTai.ketLuan === 'DAT'
                          ? 'ĐẠT TIÊU CHUẨN (PASS)'
                          : 'KHÔNG ĐẠT / LỖI (FAIL)'}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color:
                            ketQuaHienTai.ketLuan === 'DAT' ? '#047857' : '#b91c1c',
                        }}
                      >
                        {ketQuaHienTai.ketLuan === 'DAT'
                          ? 'Sản phẩm đủ điều kiện lưu thông tại quầy'
                          : 'Phát hiện khuyết tật ngoại quan hoặc tem nhãn'}
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div
                      style={{
                        fontSize: 22,
                        fontWeight: 800,
                        color:
                          ketQuaHienTai.ketLuan === 'DAT' ? '#059669' : '#dc2626',
                      }}
                    >
                      {(ketQuaHienTai.diemTongHop * 100).toFixed(1)}%
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      Yêu cầu ≥ {(ketQuaHienTai.nguongDat * 100).toFixed(0)}%
                    </div>
                  </div>
                </div>

                {/* Nhãn sản phẩm nhận diện được */}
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
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                      {ketQuaHienTai.nhanDien.tenSanPhanGoiY}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        gap: 12,
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        marginTop: 4,
                      }}
                    >
                      <span>
                        Mã: <strong>{ketQuaHienTai.nhanDien.maHangGoiY}</strong>
                      </span>
                      <span>
                        Mã vạch: <strong>{ketQuaHienTai.nhanDien.maVachPhatHien}</strong>
                      </span>
                      <span>
                        Độ tin cậy:{' '}
                        <strong>
                          {(ketQuaHienTai.nhanDien.doTinCayNhanDien * 100).toFixed(0)}%
                        </strong>
                      </span>
                    </div>
                  </div>
                )}

                {/* Danh sách tiêu chí chi tiết & Progress Bar */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      fontSize: 12,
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
                          padding: '8px 10px',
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
                            {tc.tenTieuChi}{' '}
                            <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                              (Trọng số {(tc.trongSo * 100).toFixed(0)}%)
                            </span>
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

                        {/* Progress bar */}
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
                              backgroundColor: tc.datYeuCau ? '#10b981' : '#ef4444',
                              borderRadius: 3,
                              transition: 'width 0.3s ease',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Danh sách lý do lỗi nếu có */}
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

                {/* Thao tác thêm vào giỏ hàng POS */}
                <div style={{ marginTop: 4 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ width: '100%', height: 40, gap: 8 }}
                    onClick={() => void xuLyThemGio()}
                  >
                    <ShoppingCart size={16} /> Thêm sản phẩm này vào giỏ hàng POS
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
              </div>
            )}
          </div>
        </div>

        {/* Footer: Chế độ kiểm thử thủ công & nút Đóng */}
        <div
          className="pos-modal-footer"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          {/* Bộ hỗ trợ Tester ép kết quả Đạt/Lỗi */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
            <span style={{ color: 'var(--text-secondary)' }}>Mô phỏng Tester:</span>
            <button
              type="button"
              className={`btn ${cheDoEpKetQua === null ? 'btn-primary' : 'btn-ghost'}`}
              style={{ height: 28, padding: '0 8px', fontSize: 11 }}
              onClick={() => datCheDoEpKetQua(null)}
            >
              Tự nhiên
            </button>
            <button
              type="button"
              className={`btn ${cheDoEpKetQua === 'DAT' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ height: 28, padding: '0 8px', fontSize: 11 }}
              onClick={() => datCheDoEpKetQua('DAT')}
            >
              Ép ĐẠT
            </button>
            <button
              type="button"
              className={`btn ${cheDoEpKetQua === 'LOI' ? 'btn-danger' : 'btn-ghost'}`}
              style={{ height: 28, padding: '0 8px', fontSize: 11 }}
              onClick={() => datCheDoEpKetQua('LOI')}
            >
              Ép LỖI
            </button>
          </div>

          <button type="button" className="btn btn-ghost" onClick={xuLyDong}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

