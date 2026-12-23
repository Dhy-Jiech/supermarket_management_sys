import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Inbox,
  Loader2,
  LogOut,
  MoreHorizontal,
  PackageSearch,
  Percent,
  RefreshCw,
  ShoppingCart,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import logoIcon from '@sieuthi/shared/logo/logo1.png';
import logoChu from '@sieuthi/shared/logo/logo2.png';
import type {
  CaLamViecPos,
  HangDoiHoaDon,
  ThongTinNguoiDungPos,
  TrangThaiDichVuAi,
} from '../../models/types';
import { coQuyenPos } from '../../viewmodels/useAuthCaStore';
import { NutChuyenChuDePos, STROKE_WIDTH_POS } from './BieuTuongPos';

interface ThanhTrenPosProps {
  nguoiDung: ThongTinNguoiDungPos;
  mayId: string;
  caHienTai: CaLamViecPos | null;
  laOffline: boolean;
  trangThaiDichVuAi?: TrangThaiDichVuAi;
  trangThaiAi?: 'TRUC_TUYEN' | 'GIA_LAP';
  tongSanPhamCache: number;
  danhSachChoDongBo: HangDoiHoaDon[];
  tabHienTai: 'BAN_HANG' | 'TRA_CUU' | 'KHUYEN_MAI';
  onChuyenTab: (tab: 'BAN_HANG' | 'TRA_CUU' | 'KHUYEN_MAI') => void;
  onMoHangDoi: () => void;
  onMoNhanHang: () => void;
  onMoKiemKe: () => void;
  onMoHuyHang: () => void;
  onMoKiemThu: () => void;
  onMoMayQuetDt: () => void;
  onMoHuongDan: () => void;
  trangThaiMayQuetDt: 'idle' | 'waiting' | 'connected' | 'disconnected';
  onMoCaHoacKetCa: () => void;
  onDongBoDanhMuc: () => void;
  onDangXuat: () => void;
}

function layChuCaiDau(hoTen?: string | null): string {
  if (!hoTen) return 'TN';
  const parts = hoTen.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function ThanhTrenPos({
  nguoiDung,
  mayId,
  caHienTai,
  laOffline,
  trangThaiDichVuAi,
  trangThaiAi,
  tongSanPhamCache,
  danhSachChoDongBo,
  tabHienTai,
  onChuyenTab,
  onMoHangDoi,
  onMoNhanHang,
  onMoKiemKe,
  onMoHuyHang,
  onMoKiemThu,
  onMoMayQuetDt,
  onMoHuongDan,
  trangThaiMayQuetDt,
  onMoCaHoacKetCa,
  onDongBoDanhMuc,
  onDangXuat,
}: ThanhTrenPosProps) {
  const [moMenuTacVu, setMoMenuTacVu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moMenuTacVu) return;
    const dongKhiClickNgoai = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMoMenuTacVu(false);
      }
    };
    document.addEventListener('mousedown', dongKhiClickNgoai);
    return () => document.removeEventListener('mousedown', dongKhiClickNgoai);
  }, [moMenuTacVu]);

  const soHoaDonCho = danhSachChoDongBo.length;
  const coLoi = danhSachChoDongBo.some((h) => h.trangThai === 'LOI');
  const coQuyenBanHang = coQuyenPos(nguoiDung, 'ban_hang.ban');
  const coQuyenNhanHang = coQuyenPos(nguoiDung, 'nhan_hang.ghi');
  const coQuyenKiemKe = coQuyenPos(nguoiDung, 'kiem_ke.thuc_hien');

  const aiDangTai =
    trangThaiDichVuAi === 'DANG_KHOI_DONG' || trangThaiDichVuAi === 'DANG_WARMUP';
  const aiSanSang =
    trangThaiDichVuAi === 'SAN_SANG' || trangThaiAi === 'TRUC_TUYEN';

  return (
    <header className="pos-topbar">
      {/* Trái: Brand pill + 4 Pill điều hướng chính đồng bộ Cổng Quản trị */}
      <div className="pos-topbar-left">
        <div className="pos-brand-pill" title={`KeyMart POS · Máy ${mayId} · Kho cache ${tongSanPhamCache} mã`}>
          <img src={logoIcon} alt="KeyMart" className="pos-brand-logo-icon" />
          <img src={logoChu} alt="KeyMart" className="pos-brand-logo-wordmark" />
        </div>

        <nav className="pos-pill-nav" role="tablist" aria-label="Điều hướng POS">
          {coQuyenBanHang && (
            <button
              type="button"
              role="tab"
              aria-selected={tabHienTai === 'BAN_HANG'}
              className={`pos-pill-item ${tabHienTai === 'BAN_HANG' ? 'is-active' : ''}`}
              onClick={() => onChuyenTab('BAN_HANG')}
            >
              <ShoppingCart size={16} strokeWidth={STROKE_WIDTH_POS} />
              <span>Bán hàng</span>
            </button>
          )}

          {!coQuyenBanHang && coQuyenKiemKe && (
            <button
              type="button"
              className="pos-pill-item"
              disabled={laOffline}
              onClick={onMoKiemKe}
              title="Mở phiếu kiểm kê tồn kho"
            >
              <ClipboardList size={16} strokeWidth={STROKE_WIDTH_POS} />
              <span>Kiểm kê kho</span>
            </button>
          )}

          <button
            type="button"
            role="tab"
            aria-selected={tabHienTai === 'TRA_CUU'}
            className={`pos-pill-item ${tabHienTai === 'TRA_CUU' ? 'is-active' : ''}`}
            onClick={() => onChuyenTab('TRA_CUU')}
            title="Tra cứu hàng hóa & số lượng tồn kho (Ctrl+K)"
          >
            <PackageSearch size={16} strokeWidth={STROKE_WIDTH_POS} />
            <span>Tra cứu hàng hóa</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tabHienTai === 'KHUYEN_MAI'}
            className={`pos-pill-item ${tabHienTai === 'KHUYEN_MAI' ? 'is-active' : ''}`}
            onClick={() => onChuyenTab('KHUYEN_MAI')}
            title="Xem chương trình khuyến mãi đang chạy (Ctrl+M)"
          >
            <Percent size={16} strokeWidth={STROKE_WIDTH_POS} />
            <span>Khuyến mãi</span>
          </button>

          <button
            type="button"
            className="pos-pill-item pos-pill-ai"
            onClick={onMoKiemThu}
            title="Mở Camera AI kiểm thử sản phẩm (F8)"
          >
            {aiDangTai ? (
              <Loader2 size={15} strokeWidth={STROKE_WIDTH_POS} className="spin-animate" />
            ) : (
              <Camera size={16} strokeWidth={STROKE_WIDTH_POS} />
            )}
            <span>Camera AI</span>
            <span
              className={`pos-ai-dot ${aiSanSang ? 'is-ready' : aiDangTai ? 'is-loading' : 'is-idle'}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            className={`pos-pill-item${trangThaiMayQuetDt === 'connected' ? ' is-scanner-connected' : ''}`}
            onClick={onMoMayQuetDt}
            title={
              trangThaiMayQuetDt === 'connected'
                ? 'Điện thoại đang kết nối làm máy quét mã vạch'
                : 'Kết nối điện thoại làm máy quét mã vạch không dây'
            }
          >
            <Smartphone size={16} strokeWidth={STROKE_WIDTH_POS} />
            <span>Máy quét ĐT</span>
            <span
              className={`pos-ai-dot ${
                trangThaiMayQuetDt === 'connected'
                  ? 'is-ready'
                  : trangThaiMayQuetDt === 'waiting'
                    ? 'is-loading'
                    : 'is-idle'
              }`}
              aria-hidden="true"
            />
          </button>
        </nav>
      </div>

      {/* Phải: Trạng thái mạng + Hàng đợi (nếu có) + Ca & Avatar thu ngân + Sáng/Tối + Tác vụ khác */}
      <div className="pos-topbar-right">
        <span
          className={`pos-status-pill ${laOffline ? 'is-offline' : 'is-online'}`}
          role="status"
          aria-live="polite"
          title={`Kho cache offline: ${tongSanPhamCache.toLocaleString('vi-VN')} mã`}
        >
          {laOffline ? (
            <WifiOff size={14} strokeWidth={STROKE_WIDTH_POS} />
          ) : (
            <Wifi size={14} strokeWidth={STROKE_WIDTH_POS} />
          )}
          <span>{laOffline ? 'Ngoại tuyến' : 'Trực tuyến'}</span>
        </span>

        {soHoaDonCho > 0 && (
          <button
            type="button"
            className={`pos-pill-item ${coLoi ? 'is-danger' : ''}`}
            onClick={onMoHangDoi}
          >
            Hàng đợi: {soHoaDonCho}
          </button>
        )}

        <button
          type="button"
          className="pos-cashier-pill"
          onClick={() => {
            if (coQuyenBanHang) onMoCaHoacKetCa();
          }}
          style={!coQuyenBanHang ? { cursor: 'default' } : undefined}
          title={
            !coQuyenBanHang
              ? 'Chế độ Kiểm kho (không mở ca thu tiền)'
              : caHienTai
                ? 'Ca đang mở — Bấm để kết ca'
                : 'Bấm để mở ca làm việc'
          }
        >
          <span className="pos-cashier-avatar" aria-hidden="true">
            {layChuCaiDau(nguoiDung.hoTen)}
          </span>
          <span className="pos-cashier-meta">
            <span className="pos-cashier-name">{nguoiDung.hoTen}</span>
            <span className="pos-cashier-sub">
              {!coQuyenBanHang
                ? `${mayId} · ${nguoiDung.vaiTro || 'Kiểm kho'}`
                : `${mayId} · ${caHienTai ? 'Đang mở ca' : 'Chưa mở ca'}`}
            </span>
          </span>
        </button>

        <NutChuyenChuDePos className="pos-circle-btn" />

        <div className="pos-dropdown-wrap" ref={menuRef}>
          <button
            type="button"
            className="pos-pill-item"
            onClick={() => setMoMenuTacVu((v) => !v)}
            aria-expanded={moMenuTacVu}
            aria-haspopup="menu"
            title="Các tác vụ vận hành khác"
          >
            <MoreHorizontal size={16} strokeWidth={STROKE_WIDTH_POS} />
            <span>Tác vụ khác</span>
            <ChevronDown size={14} strokeWidth={STROKE_WIDTH_POS} />
          </button>

          {moMenuTacVu && (
            <div className="pos-dropdown-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                className="pos-dropdown-item"
                disabled={laOffline}
                onClick={() => {
                  setMoMenuTacVu(false);
                  onDongBoDanhMuc();
                }}
              >
                <RefreshCw size={15} strokeWidth={STROKE_WIDTH_POS} />
                <span>Tải lại giá &amp; danh mục</span>
              </button>

              {coQuyenNhanHang && (
                <button
                  type="button"
                  role="menuitem"
                  className="pos-dropdown-item"
                  disabled={laOffline}
                  onClick={() => {
                    setMoMenuTacVu(false);
                    onMoNhanHang();
                  }}
                >
                  <Inbox size={15} strokeWidth={STROKE_WIDTH_POS} />
                  <span>Nhận hàng NCC</span>
                </button>
              )}

              {coQuyenKiemKe && (
                <button
                  type="button"
                  role="menuitem"
                  className="pos-dropdown-item"
                  disabled={laOffline}
                  onClick={() => {
                    setMoMenuTacVu(false);
                    onMoKiemKe();
                  }}
                >
                  <ClipboardList size={15} strokeWidth={STROKE_WIDTH_POS} />
                  <span>Kiểm kê tồn kho</span>
                </button>
              )}

              {coQuyenKiemKe && (
                <button
                  type="button"
                  role="menuitem"
                  className="pos-dropdown-item"
                  disabled={laOffline}
                  onClick={() => {
                    setMoMenuTacVu(false);
                    onMoHuyHang();
                  }}
                >
                  <Trash2 size={15} strokeWidth={STROKE_WIDTH_POS} />
                  <span>Lập phiếu hủy hàng</span>
                </button>
              )}

              {coQuyenBanHang && (
                <button
                  type="button"
                  role="menuitem"
                  className="pos-dropdown-item"
                  onClick={() => {
                    setMoMenuTacVu(false);
                    onMoCaHoacKetCa();
                  }}
                >
                  <ClipboardCheck size={15} strokeWidth={STROKE_WIDTH_POS} />
                  <span>{caHienTai ? 'Kết ca làm việc' : 'Mở ca làm việc'}</span>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                className="pos-dropdown-item"
                onClick={() => {
                  setMoMenuTacVu(false);
                  onMoHuongDan();
                }}
              >
                <BookOpen size={15} strokeWidth={STROKE_WIDTH_POS} />
                <span>Hướng dẫn nhanh</span>
              </button>

              <div className="pos-dropdown-divider" />

              <button
                type="button"
                role="menuitem"
                className="pos-dropdown-item is-danger"
                onClick={() => {
                  setMoMenuTacVu(false);
                  onDangXuat();
                }}
              >
                <LogOut size={15} strokeWidth={STROKE_WIDTH_POS} />
                <span>Đăng xuất</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
