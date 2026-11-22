import React, { useEffect, useRef } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Percent,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  WifiOff,
  X,
} from 'lucide-react';
import {
  kiemTraDieuKienKhuyenMai,
  layNhanTrangThai,
  type KhuyenMaiPosXem,
} from '@sieuthi/shared';
import { useKhuyenMaiPosStore } from '../../viewmodels/useKhuyenMaiPosStore';

interface KhuyenMaiPosViewProps {
  laOffline: boolean;
  soMatHangTrongGio: number;
  tongTamTinhGioHang: number;
  onQuayLaiBanHang: () => void;
}

function dinhDangTien(soTien: number): string {
  return `${Math.round(soTien).toLocaleString('vi-VN')} đ`;
}

function dinhDangNgayVn(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function dinhDangMucGiam(km: KhuyenMaiPosXem): string {
  if (km.donViGiam === 'PHAN_TRAM' || km.loai === 'GIAM_PHAN_TRAM') {
    return `-${km.mucGiam}%`;
  }
  return `-${dinhDangTien(km.mucGiam)}`;
}

function moTaPhamVi(km: KhuyenMaiPosXem): string {
  if (km.loai === 'GIAM_THEO_HOA_DON') {
    return 'Áp dụng trên tổng giá trị hóa đơn';
  }
  if (km.phamVi === 'THEO_SAN_PHAM') {
    return `Sản phẩm: ${km.tenHang || km.maHang || 'Cụ thể'}`;
  }
  if (km.phamVi === 'THEO_NHOM') {
    return `Nhóm hàng: ${km.tenNhom || 'Danh mục'}`;
  }
  if (km.phamVi === 'THEO_LO') {
    return `Theo lô cận date: ${km.maLo || ''} (${km.tenHang || ''})`;
  }
  return 'Toàn cửa hàng (tất cả sản phẩm)';
}

const BO_LOC_LOAI = [
  { giaTri: 'TAT_CA', nhan: 'Tất cả loại' },
  { giaTri: 'GIAM_THEO_HOA_DON', nhan: 'Giảm theo hóa đơn' },
  { giaTri: 'HA_GIA', nhan: 'Hạ giá' },
  { giaTri: 'GIAM_PHAN_TRAM', nhan: 'Giảm theo %' },
  { giaTri: 'GIAM_SO_TIEN', nhan: 'Giảm tiền mặt' },
];

export const KhuyenMaiPosView: React.FC<KhuyenMaiPosViewProps> = ({
  laOffline,
  soMatHangTrongGio,
  tongTamTinhGioHang,
  onQuayLaiBanHang,
}) => {
  const {
    danhSach,
    tuKhoa,
    loaiLoc,
    dangTai,
    loi,
    taiDanhSach,
    datTuKhoa,
    datLoaiLoc,
  } = useKhuyenMaiPosStore();

  const oTimRef = useRef<HTMLInputElement>(null);
  const daKhoiTaoRef = useRef(false);

  useEffect(() => {
    oTimRef.current?.focus();
    if (!laOffline) {
      void taiDanhSach();
    }
    daKhoiTaoRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [laOffline]);

  useEffect(() => {
    if (!daKhoiTaoRef.current || laOffline) return;
    const timer = setTimeout(() => {
      void taiDanhSach({ tuKhoa });
    }, 260);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tuKhoa]);

  return (
    <main className="pos-lookup-shell" aria-label="Danh sách chương trình khuyến mãi đang chạy">
      {/* Header */}
      <div className="pos-lookup-header">
        <div className="pos-lookup-title-group">
          <div className="pos-lookup-title-icon" aria-hidden="true">
            <Percent size={20} />
          </div>
          <div>
            <h1 className="pos-lookup-title">Chương trình Khuyến mãi đang chạy</h1>
            <p className="pos-lookup-subtitle">
              Tra cứu nhanh ưu đãi đang hiệu lực &amp; điều kiện áp dụng để tư vấn khách hàng — Chỉ đọc
            </p>
          </div>
        </div>

        <div className="pos-lookup-header-actions">
          {soMatHangTrongGio > 0 && (
            <span className="pos-promo-cart-pill tabular-nums">
              Giỏ hiện tại: <strong>{dinhDangTien(tongTamTinhGioHang)}</strong> ({soMatHangTrongGio} SP)
            </span>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => !laOffline && void taiDanhSach()}
            disabled={laOffline || dangTai}
          >
            <RefreshCw size={15} className={dangTai ? 'spin-animate' : undefined} />
            Làm mới
          </button>
          <button type="button" className="btn btn-primary" onClick={onQuayLaiBanHang}>
            <ArrowLeft size={16} />
            Quay lại Bán hàng
            {soMatHangTrongGio > 0 && (
              <span className="pos-cart-count-pill tabular-nums">{soMatHangTrongGio}</span>
            )}
          </button>
        </div>
      </div>

      {laOffline && (
        <div className="pos-lookup-offline-box" role="alert">
          <WifiOff size={20} />
          <div>
            <strong>Cần kết nối mạng để tải danh sách khuyến mãi mới nhất</strong>
            <div>
              Máy POS đang ở chế độ Ngoại tuyến (Offline). Các khuyến mãi đã đồng bộ trước đó vẫn
              được tự động áp dụng trong tab <strong>Bán hàng</strong>.
            </div>
          </div>
        </div>
      )}

      {/* Thanh tìm kiếm & lọc loại */}
      <section className="pos-lookup-toolbar" aria-label="Tìm kiếm và lọc khuyến mãi">
        <div className="pos-lookup-search-row">
          <div className="pos-lookup-search-wrap">
            <Search size={18} className="pos-lookup-search-icon" aria-hidden="true" />
            <input
              ref={oTimRef}
              type="text"
              className="pos-lookup-search-input"
              value={tuKhoa}
              onChange={(e) => datTuKhoa(e.target.value)}
              placeholder="Tìm theo tên chương trình, mã KM, tên sản phẩm hoặc nhóm hàng..."
              aria-label="Tìm kiếm chương trình khuyến mãi"
              disabled={laOffline}
            />
            {tuKhoa && (
              <button
                type="button"
                className="pos-lookup-clear-btn"
                onClick={() => {
                  datTuKhoa('');
                  oTimRef.current?.focus();
                }}
                aria-label="Xóa từ khóa tìm kiếm"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        <div className="pos-lookup-filter-row">
          <div className="pos-chip-group" role="group" aria-label="Lọc theo loại khuyến mãi">
            {BO_LOC_LOAI.map((item) => (
              <button
                key={item.giaTri}
                type="button"
                className={`pos-chip-filter ${loaiLoc === item.giaTri ? 'active' : ''}`}
                onClick={() => void datLoaiLoc(item.giaTri)}
                disabled={laOffline}
              >
                {item.nhan}
              </button>
            ))}
          </div>

          <div className="pos-lookup-summary tabular-nums">
            Đang hiệu lực: <strong>{danhSach.length}</strong> chương trình
          </div>
        </div>
      </section>

      {/* Danh sách thẻ khuyến mãi */}
      <section className="pos-promo-grid-wrap">
        {loi && !laOffline && (
          <div className="pos-lookup-state-box pos-lookup-error-box" role="alert">
            <AlertCircle size={20} />
            <span>{loi}</span>
            <button type="button" className="btn btn-secondary" onClick={() => void taiDanhSach()}>
              Thử lại
            </button>
          </div>
        )}

        {!loi && !laOffline && dangTai && danhSach.length === 0 && (
          <div className="pos-lookup-state-box">
            <Loader2 size={22} className="spin-animate" />
            <span>Đang tải danh sách khuyến mãi...</span>
          </div>
        )}

        {!loi && !laOffline && !dangTai && danhSach.length === 0 && (
          <div className="pos-lookup-state-box">
            <Tag size={24} />
            <div>
              <strong>Hiện không có chương trình khuyến mãi nào phù hợp</strong>
              <div style={{ color: 'var(--text-muted)', marginTop: 4 }}>
                Thử đổi từ khóa tìm kiếm hoặc chọn bộ lọc &ldquo;Tất cả loại&rdquo;.
              </div>
            </div>
          </div>
        )}

        {!laOffline && danhSach.length > 0 && (
          <div className="pos-promo-grid">
            {danhSach.map((km) => {
              const nhanLoai = layNhanTrangThai(km.loai).nhan;
              const dkGioHang =
                soMatHangTrongGio > 0
                  ? kiemTraDieuKienKhuyenMai(km, tongTamTinhGioHang)
                  : null;

              return (
                <article key={km.id} className="pos-promo-card">
                  <div className="pos-promo-card-top">
                    <div style={{ minWidth: 0 }}>
                      <div className="pos-promo-badges">
                        <span className="pos-promo-type-badge">{nhanLoai}</span>
                        <span className="pos-promo-code">{km.maKm}</span>
                      </div>
                      <h2 className="pos-promo-name">{km.tenKm}</h2>
                    </div>

                    <div className="pos-promo-discount-box tabular-nums">
                      <span className="pos-promo-discount-value">{dinhDangMucGiam(km)}</span>
                      {km.mucGiamToiDa && km.mucGiamToiDa > 0 ? (
                        <span className="pos-promo-discount-cap">
                          Tối đa {dinhDangTien(km.mucGiamToiDa)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="pos-promo-meta-list">
                    <div className="pos-promo-meta-row">
                      <span className="pos-promo-meta-label">Điều kiện:</span>
                      <span className="pos-promo-meta-val">
                        {km.loaiDieuKien === 'DON_TOI_THIEU' && km.giaTriDonToiThieu > 0
                          ? `Đơn hàng từ ${dinhDangTien(km.giaTriDonToiThieu)} trở lên`
                          : 'Áp dụng cho tất cả đơn hàng'}
                      </span>
                    </div>

                    <div className="pos-promo-meta-row">
                      <span className="pos-promo-meta-label">Phạm vi:</span>
                      <span className="pos-promo-meta-val">{moTaPhamVi(km)}</span>
                    </div>

                    <div className="pos-promo-meta-row">
                      <span className="pos-promo-meta-label">Hiệu lực:</span>
                      <span className="pos-promo-meta-val tabular-nums">
                        <CalendarClock size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                        {dinhDangNgayVn(km.ngayBd)} → {dinhDangNgayVn(km.ngayKt)}
                      </span>
                    </div>
                  </div>

                  {/* Tư vấn trực quan theo giỏ hàng hiện tại */}
                  {dkGioHang && (
                    <div
                      className={`pos-promo-cart-status ${
                        dkGioHang.duDieuKien ? 'eligible' : 'need-more'
                      }`}
                    >
                      {dkGioHang.duDieuKien ? (
                        <>
                          <CheckCircle2 size={15} />
                          <span>
                            {km.loai === 'GIAM_THEO_HOA_DON'
                              ? 'Đủ điều kiện áp dụng cho giỏ hàng hiện tại'
                              : 'Đủ điều kiện giá trị đơn — tự áp dụng nếu có SP thuộc phạm vi'}
                          </span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={15} />
                          <span className="tabular-nums">
                            Mua thêm <strong>{dinhDangTien(dkGioHang.conThieu)}</strong> để áp dụng
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};

