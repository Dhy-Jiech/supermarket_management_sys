import {
  Camera,
  ClipboardCheck,
  ClipboardList,
  Cpu,
  Inbox,
  Loader2,
  LogOut,
  PackageSearch,
  Percent,
  RefreshCw,
  ShoppingCart,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  CaLamViecPos,
  HangDoiHoaDon,
  ThongTinNguoiDungPos,
  TrangThaiDichVuAi,
} from '../../models/types';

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
  onMoKiemThu: () => void;
  onMoCaHoacKetCa: () => void;
  onDongBoDanhMuc: () => void;
  onDangXuat: () => void;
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
  onMoKiemThu,
  onMoCaHoacKetCa,
  onDongBoDanhMuc,
  onDangXuat,
}: ThanhTrenPosProps) {
  const soHoaDonCho = danhSachChoDongBo.length;
  const coLoi = danhSachChoDongBo.some((h) => h.trangThai === 'LOI');
  const coQuyenNhanHang = nguoiDung.quyen?.includes('nhan_hang.ghi') ?? false;

  const hienThiTrangThaiAi = () => {
    if (trangThaiDichVuAi === 'SAN_SANG' || trangThaiAi === 'TRUC_TUYEN') {
      return {
        lop: 'pos-badge-ai-ready',
        nhan: 'AI Camera: Sẵn sàng',
        dangTai: false,
      };
    }
    if (trangThaiDichVuAi === 'DANG_KHOI_DONG' || trangThaiDichVuAi === 'DANG_WARMUP') {
      return {
        lop: 'pos-badge-ai-loading',
        nhan:
          trangThaiDichVuAi === 'DANG_WARMUP'
            ? 'AI Camera: Đang nạp mô hình...'
            : 'AI Camera: Đang khởi động...',
        dangTai: true,
      };
    }
    if (trangThaiDichVuAi === 'KHONG_KHA_DUNG') {
      return {
        lop: 'pos-badge-ai-error',
        nhan: 'AI Camera: Chế độ dự phòng',
        dangTai: false,
      };
    }
    return {
      lop: 'pos-badge-neutral',
      nhan: 'AI Camera: Chờ khởi động',
      dangTai: false,
    };
  };

  const aiMeta = hienThiTrangThaiAi();

  return (
    <header className="pos-topbar">
      <div className="pos-topbar-left">
        <div className="pos-brand-wrap">
          <span className="pos-brand-mark" aria-hidden="true">
            BA
          </span>
          <span className="pos-brand">Siêu Thị Bình An</span>
        </div>

        <div className="pos-tab-switch" role="tablist" aria-label="Chuyển màn hình POS">
          <button
            type="button"
            role="tab"
            aria-selected={tabHienTai === 'BAN_HANG'}
            className={`pos-tab-btn ${tabHienTai === 'BAN_HANG' ? 'active' : ''}`}
            onClick={() => onChuyenTab('BAN_HANG')}
          >
            <ShoppingCart size={14} />
            Bán hàng
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tabHienTai === 'TRA_CUU'}
            className={`pos-tab-btn ${tabHienTai === 'TRA_CUU' ? 'active' : ''}`}
            onClick={() => onChuyenTab('TRA_CUU')}
            title="Tra cứu danh mục hàng hóa & số lượng tồn kho (Ctrl+K)"
          >
            <PackageSearch size={14} />
            Tra cứu kho
            <kbd className="btn-kbd">Ctrl+K</kbd>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tabHienTai === 'KHUYEN_MAI'}
            className={`pos-tab-btn ${tabHienTai === 'KHUYEN_MAI' ? 'active' : ''}`}
            onClick={() => onChuyenTab('KHUYEN_MAI')}
            title="Xem chương trình khuyến mãi đang chạy (Ctrl+M)"
          >
            <Percent size={14} />
            Khuyến mãi
            <kbd className="btn-kbd">Ctrl+M</kbd>
          </button>
        </div>

        <span className="pos-badge pos-badge-neutral">Máy: {mayId}</span>
        <span className="pos-badge pos-badge-neutral">Thu ngân: {nguoiDung.hoTen}</span>
        <span className="pos-badge pos-badge-neutral tabular-nums">
          Kho cache: {tongSanPhamCache.toLocaleString('vi-VN')} mã
        </span>
      </div>

      <div className="pos-topbar-right">
        <span
          className={`pos-badge ${aiMeta.lop}`}
          role="status"
          aria-live="polite"
          title="Trạng thái tiến trình AI Camera đã được tự động nạp sẵn"
        >
          {aiMeta.dangTai ? (
            <Loader2 size={14} className="spin-animate" />
          ) : (
            <Cpu size={14} />
          )}
          {aiMeta.nhan}
        </span>

        <span
          className={`pos-badge ${laOffline ? 'pos-badge-offline' : 'pos-badge-online'}`}
          role="status"
          aria-live="polite"
        >
          {laOffline ? <WifiOff size={14} /> : <Wifi size={14} />}
          {laOffline ? 'Ngoại tuyến (Offline)' : 'Trực tuyến'}
        </span>

        {soHoaDonCho > 0 && (
          <button
            type="button"
            className={`btn ${coLoi ? 'btn-danger' : 'btn-ghost-dark'}`}
            onClick={onMoHangDoi}
          >
            Hàng đợi: {soHoaDonCho} đơn
          </button>
        )}

        <button
          type="button"
          className="btn btn-ghost-dark"
          onClick={onDongBoDanhMuc}
          disabled={laOffline}
          title="Cập nhật danh mục & giá từ máy chủ"
        >
          <RefreshCw size={15} />
          Tải giá
        </button>

        {coQuyenNhanHang && (
          <button
            type="button"
            className="btn btn-ghost-dark"
            onClick={onMoNhanHang}
            disabled={laOffline}
            title="Nhận hàng từ nhà cung cấp & nhập kho FEFO"
          >
            <Inbox size={15} />
            Nhận hàng
          </button>
        )}

        <button
          type="button"
          className="btn btn-ghost-dark"
          onClick={onMoKiemKe}
          disabled={laOffline}
          title="Kiểm kê tồn kho & quét mã đếm thực tế"
        >
          <ClipboardList size={15} />
          Kiểm kê
        </button>

        <button
          type="button"
          className="btn btn-primary"
          onClick={onMoKiemThu}
          title="Mở Camera AI kiểm thử sản phẩm (Phím tắt F8)"
        >
          <Camera size={15} />
          Camera AI
          <kbd className="btn-kbd">F8</kbd>
        </button>

        <button
          type="button"
          className="btn btn-ghost-dark"
          onClick={onMoCaHoacKetCa}
        >
          <ClipboardCheck size={15} />
          {caHienTai ? 'Kết ca' : 'Mở ca'}
        </button>

        <button
          type="button"
          className="btn btn-ghost-dark"
          onClick={onDangXuat}
          aria-label="Đăng xuất"
        >
          <LogOut size={15} />
          Thoát
        </button>
      </div>
    </header>
  );
}
