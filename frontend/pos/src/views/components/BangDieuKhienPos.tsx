import React, { useState, type RefObject } from 'react';
import { tinhDoRongOInputSoLuong } from '@sieuthi/shared';
import {
  CreditCard,
  Gift,
  Package,
  Percent,
  Plus,
  Printer,
  Scale,
  ShoppingBag,
  Trash2,
  UserPlus,
  UserRound,
  X,
} from 'lucide-react';
import type { DonViPos } from '../../models/types';
import { danhMucPosRepo } from '../../models/repositories/danhMucKhoRepository';
import { dinhDangTienVnd } from '../../models/utils/chuanHoa';
import { useAuthCaStore } from '../../viewmodels/useAuthCaStore';
import { useDongBoStore } from '../../viewmodels/useDongBoStore';
import { tinhToanKetQuaDon, useGioHangStore } from '../../viewmodels/useGioHangStore';
import { STROKE_WIDTH_POS } from './BieuTuongPos';

interface BangDieuKhienPosProps {
  sdtInputRef: RefObject<HTMLInputElement>;
  dongDangChonId: string | null;
  layDonViCuaHang: (hangHoaId: string) => DonViPos[];
  onChonDong: (dongId: string) => void;
  onCapNhatSoLuong: (dongId: string, soLuong: number) => void;
  onDocCan: (dongId: string) => void;
  onDoiDonVi: (dongId: string, donViId: string) => void;
  onXoaDong: (dongId: string) => void;
  onMoGiamGiaTay: () => void;
  onMoThanhToan: (phuongThucMacDinh: 'TIEN_MAT' | 'CHUYEN_KHOAN') => void;
}

/**
 * Vùng phải POS chuẩn Bento Card:
 * - Tabs đơn lưu tạm (F3)
 * - Khu vực Khách hàng & Điểm thưởng (F2)
 * - Danh sách dòng hàng trong giỏ (đổi ĐVT, tăng/giảm SL, cân điện tử, badge KM)
 * - Tổng tiền to đậm + nút Thanh toán pill đen than (#1F1F1F) nổi bật
 */
export const BangDieuKhienPos: React.FC<BangDieuKhienPosProps> = ({
  sdtInputRef,
  dongDangChonId,
  layDonViCuaHang,
  onChonDong,
  onCapNhatSoLuong,
  onDocCan,
  onDoiDonVi,
  onXoaDong,
  onMoGiamGiaTay,
  onMoThanhToan,
}) => {
  const { nguoiDung, mayId } = useAuthCaStore();
  const {
    danhSachDon,
    donDangChonId,
    billGanNhat,
    chonDon,
    taoDonLuuTamMoi,
    huyDonHienTai,
    ganKhachHangTheoSdt,
    dangKyVaGanKhachHang,
    goKhachHang,
    chonVoucherGiuDiem,
    huyVoucherGiuDiem,
    goGiamGiaTay,
    inLaiBillGanNhat,
  } = useGioHangStore();
  const laOffline = useDongBoStore((s) => s.laOffline);

  const [sdtNhap, setSdtNhap] = useState('');
  const [hoTenMoi, setHoTenMoi] = useState('');
  const [hienFormDangKy, setHienFormDangKy] = useState(false);
  const [dangTraKhach, setDangTraKhach] = useState(false);

  const tenNhanVien = nguoiDung?.tenDangNhap || nguoiDung?.hoTen || 'POS';
  const donHienTai = danhSachDon.find((d) => d.id === donDangChonId) ?? danhSachDon[0];
  const dongList = donHienTai?.dong ?? [];
  const chiTiet = tinhToanKetQuaDon(donHienTai);
  const giamKhuyenMai = chiTiet.tongGiamKhuyenMaiDong + chiTiet.tongGiamHoaDon;
  const giamThuCong = chiTiet.tongGiamTayDong + chiTiet.tongGiamTayHoaDon;
  const coGiamTay = Boolean(donHienTai?.giamTayHoaDon || dongList.some((d) => d.giamTay));

  const khachHang = donHienTai?.khachHang;
  const giuDiem = donHienTai?.giuDiem;
  const coHang = dongList.length > 0;

  const xuLyTraCuuSdt = async (e: React.FormEvent) => {
    e.preventDefault();
    const sdt = sdtNhap.trim();
    if (!sdt) return;
    setDangTraKhach(true);
    try {
      const kq = await ganKhachHangTheoSdt(sdt, laOffline);
      if (!kq.timThay) {
        setHienFormDangKy(true);
      } else {
        setHienFormDangKy(false);
        setSdtNhap('');
      }
    } finally {
      setDangTraKhach(false);
    }
  };

  const xuLyDangKyKhach = async (e: React.FormEvent) => {
    e.preventDefault();
    const sdt = sdtNhap.trim();
    const ten = hoTenMoi.trim();
    if (!sdt || !ten) return;
    setDangTraKhach(true);
    try {
      const ok = await dangKyVaGanKhachHang(sdt, ten, laOffline);
      if (ok) {
        setHienFormDangKy(false);
        setSdtNhap('');
        setHoTenMoi('');
      }
    } finally {
      setDangTraKhach(false);
    }
  };

  return (
    <aside className="pos-bento-panel pos-cart-panel" aria-label="Giỏ hàng & Thanh toán">
      {/* 1. Header Đơn lưu tạm */}
      <div className="pos-cart-header">
        <div className="pos-cart-tabs" role="tablist" aria-label="Danh sách đơn lưu tạm">
          {danhSachDon.map((don) => (
            <button
              key={don.id}
              type="button"
              role="tab"
              aria-selected={don.id === donHienTai?.id}
              className={`pos-order-pill ${don.id === donHienTai?.id ? 'is-active' : ''}`}
              onClick={() => chonDon(don.id)}
            >
              {don.tenDon} ({don.dong.length})
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            className="pos-icon-pill-btn"
            onClick={taoDonLuuTamMoi}
            title="Lưu tạm & tạo đơn mới (F3)"
            aria-label="Tạo đơn mới"
          >
            <Plus size={15} strokeWidth={STROKE_WIDTH_POS} />
          </button>
          <button
            type="button"
            className="pos-icon-pill-btn is-danger"
            onClick={() => void huyDonHienTai(tenNhanVien, mayId, laOffline)}
            disabled={!coHang && danhSachDon.length <= 1}
            title="Hủy đơn đang chọn"
            aria-label="Hủy đơn hiện tại"
          >
            <Trash2 size={15} strokeWidth={STROKE_WIDTH_POS} />
          </button>
        </div>
      </div>

      {/* 2. Khách hàng & Điểm thưởng (F2) */}
      <div className="pos-customer-box">
        {!khachHang ? (
          <>
            <form onSubmit={xuLyTraCuuSdt} style={{ display: 'flex', gap: 6 }}>
              <input
                ref={sdtInputRef}
                type="tel"
                className="pos-input"
                style={{ flex: 1, height: 36 }}
                placeholder="SĐT khách hàng tích điểm (F2)..."
                value={sdtNhap}
                onChange={(e) => setSdtNhap(e.target.value)}
              />
              <button
                type="submit"
                className="pos-btn-pill pos-btn-subtle"
                style={{ height: 36, padding: '0 12px' }}
                disabled={dangTraKhach || !sdtNhap.trim()}
              >
                <UserRound size={14} strokeWidth={STROKE_WIDTH_POS} />
                <span>Tìm</span>
              </button>
            </form>

            {hienFormDangKy && (
              <form onSubmit={xuLyDangKyKhach} className="pos-quick-register">
                <div className="pos-quick-register-label">
                  Khách mới — đăng ký nhanh:
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="text"
                    className="pos-input"
                    style={{ flex: 1, height: 34 }}
                    placeholder="Họ tên khách hàng..."
                    value={hoTenMoi}
                    onChange={(e) => setHoTenMoi(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="pos-btn-pill pos-btn-accent"
                    style={{ height: 34, padding: '0 12px' }}
                    disabled={dangTraKhach || !hoTenMoi.trim() || laOffline}
                  >
                    <UserPlus size={14} strokeWidth={STROKE_WIDTH_POS} />
                    <span>Lưu</span>
                  </button>
                </div>
              </form>
            )}
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                  {khachHang.hoTen || khachHang.soDienThoai}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                  {khachHang.soDienThoai} ·{' '}
                  <strong style={{ color: 'var(--ds-accent)' }}>
                    {khachHang.diemHienCo.toLocaleString('vi-VN')} điểm
                  </strong>
                  {khachHang.diemHienCo > 0 && khachHang.hanSuDungDiem && (
                    <span
                      style={{
                        marginLeft: 6,
                        fontSize: 11.5,
                        color: khachHang.diemDaHetHan ? '#DC2626' : '#64748B',
                        fontWeight: khachHang.diemDaHetHan ? 700 : 500,
                      }}
                    >
                      ·{' '}
                      {khachHang.diemDaHetHan
                        ? 'Đã quá hạn dùng'
                        : `HSD: ${new Intl.DateTimeFormat('vi-VN', {
                            timeZone: 'Asia/Ho_Chi_Minh',
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          }).format(new Date(khachHang.hanSuDungDiem))}`}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="pos-icon-pill-btn"
                onClick={() => void goKhachHang(laOffline)}
                title="Gỡ khách hàng"
                aria-label="Gỡ khách hàng"
              >
                <X size={13} strokeWidth={STROKE_WIDTH_POS} />
              </button>
            </div>

            {giuDiem ? (
              <div className="pos-voucher-applied">
                <span>
                  <Gift size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  Voucher <strong>-{dinhDangTienVnd(giuDiem.soTienGiam)}</strong> ({giuDiem.soDiemCan}đ)
                </span>
                <button
                  type="button"
                  className="pos-btn-pill pos-btn-subtle"
                  style={{ height: 26, padding: '0 10px', fontSize: 11.5 }}
                  onClick={() => void huyVoucherGiuDiem(laOffline)}
                >
                  Hủy
                </button>
              </div>
            ) : khachHang.cacMucDoiDuoc.length > 0 ? (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {khachHang.cacMucDoiDuoc.map((muc) => (
                  <button
                    key={muc.id}
                    type="button"
                    className="pos-btn-pill pos-btn-subtle"
                    style={{ height: 28, padding: '0 10px', fontSize: 11.5 }}
                    disabled={laOffline}
                    onClick={() => void chonVoucherGiuDiem(muc.id, laOffline)}
                  >
                    <Gift size={12} strokeWidth={STROKE_WIDTH_POS} />
                    <span>-{dinhDangTienVnd(muc.soTienGiam)}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* 3. Danh sách mặt hàng trong giỏ */}
      <div className="pos-cart-items-wrap">
        {dongList.length === 0 ? (
          <div className="pos-empty-state pos-empty-cart" role="status">
            <ShoppingBag size={34} strokeWidth={1.5} />
            <h3>Giỏ hàng trống</h3>
            <p>Bấm chọn sản phẩm bên trái hoặc quét mã vạch (F1).</p>
          </div>
        ) : (
          <div className="pos-cart-list">
            {dongList.map((dong, index) => {
              const dongTinh = chiTiet.dongHangList[index];
              const dsDonVi = layDonViCuaHang(dong.hangHoaId);
              const giamDong =
                (dongTinh?.tienGiamKhuyenMai || 0) + (dongTinh?.tienGiamTay || 0);
              const thanhTienCuoi =
                dongTinh?.thanhTienSauGiamDong ?? Math.round(dong.soLuong * dong.donGia);

              return (
                <div
                  key={dong.dongId}
                  className={`pos-cart-row ${dong.dongId === dongDangChonId ? 'is-selected' : ''}`}
                  onClick={() => onChonDong(dong.dongId)}
                >
                  <div className="pos-cart-row-top">
                    <div className="pos-cart-row-thumb" aria-hidden="true">
                      <Package size={15} strokeWidth={STROKE_WIDTH_POS} />
                    </div>
                    <div className="pos-cart-row-info">
                      <div className="pos-cart-row-name">{dong.tenHang}</div>
                      <div className="pos-cart-row-sub">
                        {dinhDangTienVnd(dong.donGia)} / {dong.tenDonVi}
                        {dong.giamTay ? ` · Giảm tay: ${dong.giamTay.lyDo}` : ''}
                      </div>
                      {dongTinh?.khuyenMaiDuocChon && dongTinh.tienGiamKhuyenMai > 0 && (
                        <span className="pos-inline-promo-chip">
                          {dongTinh.khuyenMaiDuocChon.tenKm || 'KM'} (
                          {dongTinh.khuyenMaiDuocChon.loai === 'GIAM_PHAN_TRAM' ||
                          dongTinh.khuyenMaiDuocChon.donViGiam === 'PHAN_TRAM'
                            ? `-${dongTinh.khuyenMaiDuocChon.mucGiam}%`
                            : `-${dinhDangTienVnd(dongTinh.tienGiamKhuyenMai)}`}
                          )
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="pos-cart-del-btn"
                      aria-label={`Xóa ${dong.tenHang}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onXoaDong(dong.dongId);
                      }}
                    >
                      <Trash2 size={14} strokeWidth={STROKE_WIDTH_POS} />
                    </button>
                  </div>

                  <div className="pos-cart-row-bottom">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div className="pos-qty-box">
                        <button
                          type="button"
                          className="pos-qty-btn"
                          aria-label={`Giảm số lượng ${dong.tenHang}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            const buoc = dong.loaiHang === 'CAN_KY' ? 0.1 : 1;
                            const moi = Number((dong.soLuong - buoc).toFixed(3));
                            if (moi > 0) onCapNhatSoLuong(dong.dongId, moi);
                          }}
                        >
                          −
                        </button>
                        <input
                          type="number"
                          step={dong.loaiHang === 'CAN_KY' ? '0.001' : '1'}
                          min="0.001"
                          aria-label={`Số lượng ${dong.tenHang}`}
                          className="pos-qty-input"
                          style={{
                            width: tinhDoRongOInputSoLuong(dong.soLuong, {
                              toiThieuCh: 4.8,
                              demThemCh: 2.4,
                            }),
                          }}
                          value={dong.soLuong}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (Number.isFinite(val) && val > 0) {
                              onCapNhatSoLuong(dong.dongId, val);
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="pos-qty-btn"
                          aria-label={`Tăng số lượng ${dong.tenHang}`}
                          disabled={(() => {
                            const ton = danhMucPosRepo.layTonKhaDungCoSo(dong.hangHoaId);
                            if (ton === null) return false;
                            const buoc = dong.loaiHang === 'CAN_KY' ? 0.1 : 1;
                            const tongCoSoHienTai = dongList
                              .filter((x) => x.hangHoaId === dong.hangHoaId)
                              .reduce((s, x) => s + x.soLuong * (x.heSoQuyDoi || 1), 0);
                            return (
                              Number(
                                (tongCoSoHienTai + buoc * (dong.heSoQuyDoi || 1)).toFixed(3),
                              ) > ton
                            );
                          })()}
                          onClick={(e) => {
                            e.stopPropagation();
                            const buoc = dong.loaiHang === 'CAN_KY' ? 0.1 : 1;
                            onCapNhatSoLuong(
                              dong.dongId,
                              Number((dong.soLuong + buoc).toFixed(3)),
                            );
                          }}
                        >
                          +
                        </button>
                      </div>

                      {dsDonVi.length > 1 && (
                        <select
                          aria-label={`Đơn vị của ${dong.tenHang}`}
                          value={dong.donViId}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => onDoiDonVi(dong.dongId, e.target.value)}
                          className="pos-uom-select"
                        >
                          {dsDonVi.map((dv) => (
                            <option key={dv.id} value={dv.id}>
                              {dv.tenDV}
                            </option>
                          ))}
                        </select>
                      )}

                      {dong.loaiHang === 'CAN_KY' && (
                        <button
                          type="button"
                          className="pos-icon-pill-btn"
                          title="Lấy khối lượng từ cân điện tử"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDocCan(dong.dongId);
                          }}
                        >
                          <Scale size={14} strokeWidth={STROKE_WIDTH_POS} />
                        </button>
                      )}
                    </div>

                    <div className="pos-cart-row-total so-tien">
                      {giamDong > 0 && dongTinh?.thanhTienGoc ? (
                        <span className="pos-cart-row-strike">
                          {dinhDangTienVnd(dongTinh.thanhTienGoc)}
                        </span>
                      ) : null}
                      <strong>{dinhDangTienVnd(thanhTienCuoi)}</strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Tổng kết tiền, Khuyến mãi & Nút Thanh toán Pill Đen Than (#1F1F1F) */}
      <div className="pos-checkout-footer">
        <div className="pos-summary-line">
          <span>Tạm tính ({dongList.length} mặt hàng)</span>
          <span className="so-tien">{dinhDangTienVnd(chiTiet.tongThanhTienGoc)}</span>
        </div>

        <div className="pos-summary-line" style={{ alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <span>Khuyến mãi</span>
            {chiTiet.khuyenMaiHoaDonDuocChon ? (
              <span className="pos-inline-promo-chip">
                {chiTiet.khuyenMaiHoaDonDuocChon.tenKm || 'KM hóa đơn'}
              </span>
            ) : (() => {
              const goiY = danhMucPosRepo.layGoiYKhuyenMaiHoaDonChuaDat(
                chiTiet.tongThanhTienGoc,
              );
              if (!goiY) return null;
              return (
                <span className="pos-promo-hint-chip">
                  {goiY.tenKm}: {goiY.thongDiep}
                </span>
              );
            })()}
          </div>
          <span
            className="so-tien"
            style={{ color: giamKhuyenMai > 0 ? 'var(--ds-accent)' : 'var(--ds-text-secondary)' }}
          >
            -{dinhDangTienVnd(giamKhuyenMai)}
          </span>
        </div>

        {(giamThuCong > 0 || coGiamTay) && (
          <div className="pos-summary-line">
            <span>
              Giảm giá tay{' '}
              <button
                type="button"
                className="pos-link-inline"
                onClick={() => goGiamGiaTay('HOA_DON')}
              >
                (Gỡ)
              </button>
            </span>
            <span className="so-tien" style={{ color: 'var(--ds-warning)' }}>
              -{dinhDangTienVnd(giamThuCong)}
            </span>
          </div>
        )}

        {chiTiet.tienGiamVoucher > 0 && (
          <div className="pos-summary-line">
            <span>Voucher điểm</span>
            <span className="so-tien" style={{ color: 'var(--ds-accent)' }}>
              -{dinhDangTienVnd(chiTiet.tienGiamVoucher)}
            </span>
          </div>
        )}

        <div className="pos-total-row">
          <span className="pos-total-label">Tổng thanh toán</span>
          <span className="pos-total-value so-tien">
            {dinhDangTienVnd(chiTiet.soTienPhaiTra)}
          </span>
        </div>

        <div className="pos-checkout-sub-actions">
          <button
            type="button"
            className="pos-btn-pill pos-btn-subtle"
            disabled={!coHang}
            onClick={onMoGiamGiaTay}
          >
            <Percent size={14} strokeWidth={STROKE_WIDTH_POS} />
            <span>Giảm giá (F4)</span>
          </button>
          <button
            type="button"
            className="pos-btn-pill pos-btn-subtle"
            disabled={!billGanNhat}
            onClick={() => void inLaiBillGanNhat(tenNhanVien, mayId, laOffline)}
          >
            <Printer size={14} strokeWidth={STROKE_WIDTH_POS} />
            <span>In lại bill (F7)</span>
          </button>
        </div>

        <button
          type="button"
          className="pos-btn-checkout-primary"
          disabled={!coHang}
          onClick={() => onMoThanhToan('TIEN_MAT')}
        >
          <CreditCard size={19} strokeWidth={STROKE_WIDTH_POS} />
          <span>Thanh toán</span>
          <kbd className="pos-checkout-kbd">F5 / F6</kbd>
        </button>
      </div>
    </aside>
  );
};
