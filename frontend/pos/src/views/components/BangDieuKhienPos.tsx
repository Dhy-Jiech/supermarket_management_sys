import React, { useState, type RefObject } from 'react';
import {
  Banknote,
  Gift,
  Percent,
  Plus,
  Printer,
  QrCode,
  Trash2,
  UserPlus,
  UserRound,
  X,
} from 'lucide-react';
import { danhMucPosRepo } from '../../models/repositories/danhMucKhoRepository';
import { dinhDangTienVnd } from '../../models/utils/chuanHoa';
import { useAuthCaStore } from '../../viewmodels/useAuthCaStore';
import { useDongBoStore } from '../../viewmodels/useDongBoStore';
import { tinhToanKetQuaDon, useGioHangStore } from '../../viewmodels/useGioHangStore';

interface BangDieuKhienPosProps {
  sdtInputRef: RefObject<HTMLInputElement>;
  onMoGiamGiaTay: () => void;
  onMoThanhToan: (phuongThucMacDinh: 'TIEN_MAT' | 'CHUYEN_KHOAN') => void;
}

export const BangDieuKhienPos: React.FC<BangDieuKhienPosProps> = ({
  sdtInputRef,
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
  const chiTiet = tinhToanKetQuaDon(donHienTai);
  const giamKhuyenMai = chiTiet.tongGiamKhuyenMaiDong + chiTiet.tongGiamHoaDon;
  const giamThuCong = chiTiet.tongGiamTayDong + chiTiet.tongGiamTayHoaDon;
  const coGiamTay = Boolean(donHienTai?.giamTayHoaDon || donHienTai?.dong.some((d) => d.giamTay));

  const khachHang = donHienTai?.khachHang;
  const giuDiem = donHienTai?.giuDiem;
  const coHang = Boolean(donHienTai && donHienTai.dong.length > 0);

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
    <aside className="pos-sidebar">
      {/* Thẻ Đơn lưu tạm (F3) */}
      <div className="pos-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 8,
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>
            ĐƠN HÀNG ({danhSachDon.length})
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn"
              onClick={taoDonLuuTamMoi}
              title="Lưu tạm & tạo đơn mới (F3)"
            >
              <Plus size={14} /> Đơn mới (F3)
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void huyDonHienTai(tenNhanVien, mayId, laOffline)}
              disabled={!coHang && danhSachDon.length <= 1}
              title="Hủy đơn đang chọn"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
        <div className="pos-tabs" role="tablist" aria-label="Danh sách đơn lưu tạm">
          {danhSachDon.map((don) => (
            <button
              key={don.id}
              type="button"
              role="tab"
              aria-selected={don.id === donHienTai?.id}
              data-active={don.id === donHienTai?.id}
              className="pos-tab"
              onClick={() => chonDon(don.id)}
            >
              {don.tenDon} ({don.dong.length})
            </button>
          ))}
        </div>
      </div>

      {/* Thẻ Khách hàng & Điểm thưởng (F2) */}
      <div className="pos-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 8,
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>
            KHÁCH HÀNG & ĐIỂM THƯỞNG (F2)
          </span>
          {khachHang && (
            <button
              type="button"
              className="btn"
              style={{ padding: '2px 8px', fontSize: 12 }}
              onClick={() => void goKhachHang(laOffline)}
            >
              <X size={12} /> Gỡ
            </button>
          )}
        </div>

        {!khachHang ? (
          <>
            <form onSubmit={xuLyTraCuuSdt} style={{ display: 'flex', gap: 6 }}>
              <input
                ref={sdtInputRef}
                type="tel"
                className="pos-input"
                style={{ flex: 1 }}
                placeholder="Nhập SĐT khách hàng (F2)..."
                value={sdtNhap}
                onChange={(e) => setSdtNhap(e.target.value)}
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={dangTraKhach || !sdtNhap.trim()}
              >
                <UserRound size={14} /> Tìm
              </button>
            </form>

            {hienFormDangKy && (
              <form
                onSubmit={xuLyDangKyKhach}
                style={{
                  marginTop: 8,
                  padding: 8,
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: 6,
                }}
              >
                <div style={{ fontSize: 12, color: '#475569', marginBottom: 6 }}>
                  Khách mới chưa có trong hệ thống — đăng ký nhanh:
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
                    className="btn btn-primary"
                    disabled={dangTraKhach || !hoTenMoi.trim() || laOffline}
                  >
                    <UserPlus size={14} /> Lưu
                  </button>
                </div>
              </form>
            )}
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 700 }}>
                  {khachHang.hoTen || khachHang.soDienThoai}
                </div>
                <div style={{ fontSize: 12, color: '#64748b' }}>SĐT: {khachHang.soDienThoai}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>Điểm hiện có</div>
                <div className="tabular-nums" style={{ fontWeight: 700, color: '#0d7a5f' }}>
                  {khachHang.diemHienCo.toLocaleString('vi-VN')} điểm
                </div>
              </div>
            </div>

            {giuDiem ? (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '6px 10px',
                  background: '#ecfdf5',
                  border: '1px solid #34d399',
                  borderRadius: 6,
                  fontSize: 12,
                }}
              >
                <span>
                  <Gift size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Đang áp dụng voucher <strong>-{dinhDangTienVnd(giuDiem.soTienGiam)}</strong> (
                  {giuDiem.soDiemCan} điểm)
                </span>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '2px 8px', fontSize: 12 }}
                  onClick={() => void huyVoucherGiuDiem(laOffline)}
                >
                  Hủy
                </button>
              </div>
            ) : khachHang.cacMucDoiDuoc.length > 0 ? (
              <div>
                <div style={{ fontSize: 12, color: '#475569', marginBottom: 4 }}>
                  Đổi điểm lấy voucher (giữ 30 phút):
                  {laOffline && (
                    <span style={{ color: '#b45309', marginLeft: 4 }}>
                      (Tạm khóa khi mất mạng — UR-KH-17)
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {khachHang.cacMucDoiDuoc.map((muc) => (
                    <button
                      key={muc.id}
                      type="button"
                      className="btn"
                      disabled={laOffline}
                      onClick={() => void chonVoucherGiuDiem(muc.id, laOffline)}
                    >
                      <Gift size={13} /> -{dinhDangTienVnd(muc.soTienGiam)} ({muc.soDiemCan}đ)
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ fontSize: 12, color: '#64748b' }}>
                {khachHang.thongBao || 'Chưa đủ điểm để đổi voucher.'}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Thẻ Tổng tiền & Thanh toán (Deep Navy High-Contrast Cockpit) */}
      <div className="pos-payment-cockpit">
        <div className="pos-summary-row">
          <span>Tạm tính ({donHienTai?.dong.length ?? 0} mặt hàng)</span>
          <span className="so-tien" style={{ color: '#f8fafc', fontWeight: 600 }}>
            {dinhDangTienVnd(chiTiet.tongThanhTienGoc)}
          </span>
        </div>
        <div className="pos-summary-row" style={{ alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
            <span>Giảm khuyến mãi</span>
            {chiTiet.khuyenMaiHoaDonDuocChon ? (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: '#99f6e4',
                  background: 'rgba(20, 184, 166, 0.16)',
                  border: '1px solid rgba(45, 212, 191, 0.32)',
                  borderRadius: 6,
                  padding: '2px 7px',
                  width: 'fit-content',
                  maxWidth: '100%',
                }}
              >
                KM đơn: {chiTiet.khuyenMaiHoaDonDuocChon.tenKm || chiTiet.khuyenMaiHoaDonDuocChon.maKm || 'Giảm theo hóa đơn'}
                {chiTiet.tongGiamKhuyenMaiDong > 0 &&
                  ` (-${dinhDangTienVnd(chiTiet.khuyenMaiHoaDonDuocChon.soTienGiam)})`}
              </span>
            ) : (() => {
              const goiY = danhMucPosRepo.layGoiYKhuyenMaiHoaDonChuaDat(chiTiet.tongThanhTienGoc);
              if (!goiY) return null;
              return (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    fontSize: 11,
                    fontWeight: 500,
                    color: '#fde68a',
                    background: 'rgba(245, 158, 11, 0.14)',
                    border: '1px solid rgba(251, 191, 36, 0.32)',
                    borderRadius: 6,
                    padding: '2px 7px',
                    width: 'fit-content',
                    maxWidth: '100%',
                  }}
                >
                  {goiY.tenKm}: {goiY.thongDiep}
                </span>
              );
            })()}
          </div>
          <span className="so-tien" style={{ color: giamKhuyenMai > 0 ? '#5eead4' : '#94a3b8' }}>
            -{dinhDangTienVnd(giamKhuyenMai)}
          </span>
        </div>
        <div className="pos-summary-row">
          <span>
            Giảm giá tay
            {coGiamTay && (
              <button
                type="button"
                className="btn btn-ghost-dark"
                style={{ marginLeft: 8, minHeight: 26, padding: '2px 8px', fontSize: 11 }}
                onClick={() => goGiamGiaTay('HOA_DON')}
              >
                Gỡ
              </button>
            )}
          </span>
          <span className="so-tien" style={{ color: giamThuCong > 0 ? '#fde68a' : '#94a3b8' }}>
            -{dinhDangTienVnd(giamThuCong)}
          </span>
        </div>
        <div className="pos-summary-row">
          <span>Giảm voucher điểm</span>
          <span
            className="so-tien"
            style={{ color: chiTiet.tienGiamVoucher > 0 ? '#5eead4' : '#94a3b8' }}
          >
            -{dinhDangTienVnd(chiTiet.tienGiamVoucher)}
          </span>
        </div>

        <div className="pos-total-box">
          <span className="pos-total-label">KHÁCH PHẢI TRẢ</span>
          <span className="pos-total-amount">{dinhDangTienVnd(chiTiet.soTienPhaiTra)}</span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 10,
            marginTop: 12,
          }}
        >
          <button
            type="button"
            className="btn btn-ghost-dark"
            style={{ minHeight: 42 }}
            disabled={!coHang}
            onClick={onMoGiamGiaTay}
          >
            <Percent size={15} />
            Giảm giá
            <kbd className="btn-kbd">F4</kbd>
          </button>
          <button
            type="button"
            className="btn btn-ghost-dark"
            style={{ minHeight: 42 }}
            disabled={!billGanNhat}
            onClick={() => void inLaiBillGanNhat(tenNhanVien, mayId, laOffline)}
          >
            <Printer size={15} />
            In lại bill
            <kbd className="btn-kbd">F7</kbd>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={!coHang}
            onClick={() => onMoThanhToan('TIEN_MAT')}
          >
            <Banknote size={20} />
            Tiền mặt
            <kbd className="btn-kbd">F5</kbd>
          </button>
          <button
            type="button"
            className="btn btn-qr btn-lg"
            disabled={!coHang}
            onClick={() => onMoThanhToan('CHUYEN_KHOAN')}
          >
            <QrCode size={20} />
            QR SePay
            <kbd className="btn-kbd">F6</kbd>
          </button>
        </div>
      </div>
    </aside>
  );
};
