import { Wifi, WifiOff, RefreshCw, LogOut, ClipboardCheck, ClipboardList, Camera, Inbox } from 'lucide-react';
import type { CaLamViecPos, HangDoiHoaDon, ThongTinNguoiDungPos } from '../../models/types';

interface ThanhTrenPosProps {
  nguoiDung: ThongTinNguoiDungPos;
  mayId: string;
  caHienTai: CaLamViecPos | null;
  laOffline: boolean;
  tongSanPhamCache: number;
  danhSachChoDongBo: HangDoiHoaDon[];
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
  tongSanPhamCache,
  danhSachChoDongBo,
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

  return (
    <header className="pos-topbar">
      <div className="pos-topbar-left">
        <span className="pos-brand">Siêu Thị Mini Bình An</span>
        <span className="pos-badge pos-badge-neutral">Máy: {mayId}</span>
        <span className="pos-badge pos-badge-neutral">
          Thu ngân: {nguoiDung.hoTen}
        </span>
        <span className="pos-badge pos-badge-neutral tabular-nums">
          Kho cache: {tongSanPhamCache.toLocaleString('vi-VN')} mã
        </span>
      </div>

      <div className="pos-topbar-right">
        <span
          className={`pos-badge ${laOffline ? 'pos-badge-offline' : 'pos-badge-online'}`}
          role="status"
          aria-live="polite"
        >
          {laOffline ? <WifiOff size={14} /> : <Wifi size={14} />}
          {laOffline ? 'Mất kết nối (Offline)' : 'Đang trực tuyến'}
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
          <RefreshCw size={14} />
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
            <Inbox size={14} />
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
          <ClipboardList size={14} />
          Kiểm kê
        </button>

        <button
          type="button"
          className="btn btn-ghost-dark"
          onClick={onMoKiemThu}
          title="Kiểm thử nhận diện ngoại quan sản phẩm (Camera & AI)"
        >
          <Camera size={14} />
          Kiểm thử
        </button>

        <button
          type="button"
          className="btn btn-ghost-dark"
          onClick={onMoCaHoacKetCa}
        >
          <ClipboardCheck size={14} />
          {caHienTai ? 'Kết ca' : 'Mở ca'}
        </button>

        <button
          type="button"
          className="btn btn-ghost-dark"
          onClick={onDangXuat}
          aria-label="Đăng xuất"
        >
          <LogOut size={14} />
          Thoát
        </button>
      </div>
    </header>
  );
}

