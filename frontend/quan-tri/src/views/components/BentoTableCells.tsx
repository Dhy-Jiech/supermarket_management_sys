import React from 'react';
import { layNhanTrangThai, layNhanTrangThaiDonHang } from '@sieuthi/shared';
import { Package } from 'lucide-react';
import { STROKE_WIDTH_CHUAN } from './BieuTuong';

export interface OAnhSanPhamProps {
  ten: string;
  phuDe?: React.ReactNode;
  anhUrl?: string | null;
  ma?: string;
}

/**
 * Ô hiển thị sản phẩm chuẩn Bento Table:
 * - Ảnh thumbnail bo góc 12px (fallback icon/monogram sắc nét)
 * - Tên sản phẩm đậm + dòng thông tin phụ màu xám (SKU / Nhóm / ĐVT)
 */
export const OAnhSanPham: React.FC<OAnhSanPhamProps> = ({ ten, phuDe, anhUrl, ma }) => {
  const chuCai = (ten || ma || 'SP').trim().slice(0, 2).toUpperCase();
  return (
    <div className="qt-cell-product">
      <div className="qt-product-thumb" aria-hidden="true">
        {anhUrl ? (
          <img src={anhUrl} alt={ten} />
        ) : (
          <span className="qt-product-thumb-fallback" title={chuCai}>
            <Package size={16} strokeWidth={STROKE_WIDTH_CHUAN} />
          </span>
        )}
      </div>
      <div className="qt-cell-product-meta">
        <div className="qt-cell-product-name" title={ten}>
          {ten}
        </div>
        {phuDe && <div className="qt-cell-product-sub">{phuDe}</div>}
      </div>
    </div>
  );
};

export interface ONguoiPhuTrachProps {
  ten?: string | null;
  phuDe?: string | null;
  nhanManh?: boolean;
}

function layVietTatTen(ten?: string | null): string {
  if (!ten || ten === '—') return '—';
  const parts = ten.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

/**
 * Ô hiển thị nhân sự / thu ngân / người nhận / khách hàng kèm avatar tròn nhỏ.
 */
export const ONguoiPhuTrach: React.FC<ONguoiPhuTrachProps> = ({ ten, phuDe, nhanManh }) => {
  const hienThi = ten && ten.trim() ? ten.trim() : '—';
  if (hienThi === '—') {
    return <span style={{ color: 'var(--ds-text-secondary)' }}>—</span>;
  }

  return (
    <div className="qt-cell-person">
      <span
        className={`qt-person-avatar${nhanManh ? ' is-accent' : ''}`}
        aria-hidden="true"
      >
        {layVietTatTen(hienThi)}
      </span>
      <div className="qt-cell-person-meta">
        <span className="qt-cell-person-name">{hienThi}</span>
        {phuDe && <span className="qt-cell-person-sub">{phuDe}</span>}
      </div>
    </div>
  );
};

export type BienTheChip = 'accent' | 'charcoal' | 'neutral' | 'success' | 'warning' | 'danger';

function quyDoiBienThe(mauAntd: string, maTrangThai: string): BienTheChip {
  const u = (maTrangThai || '').toUpperCase();
  if (
    u.includes('HUY') ||
    u.includes('HET_HAN') ||
    u.includes('KHAN_CAP') ||
    u.includes('LOI') ||
    u.includes('HONG') ||
    u.includes('NGUNG') ||
    u.includes('KHOA') ||
    mauAntd === 'red' ||
    mauAntd === 'error'
  ) {
    return 'danger';
  }
  if (
    u.includes('CHO_') ||
    u.includes('CAN_DATE') ||
    u.includes('CANH_BAO') ||
    u.includes('THIEU') ||
    u.includes('TAM_DUNG') ||
    mauAntd === 'orange' ||
    mauAntd === 'gold' ||
    mauAntd === 'warning'
  ) {
    return 'warning';
  }
  if (
    u === 'HOAN_TAT' ||
    u === 'DA_THANH_TOAN' ||
    u === 'DANG_BAN' ||
    u === 'HOAT_DONG' ||
    u === 'HIEU_LUC' ||
    u === 'DU' ||
    u === 'DA_DUYET' ||
    u === 'CON_HAN' ||
    u === 'CON_HANG' ||
    mauAntd === 'green' ||
    mauAntd === 'success'
  ) {
    return 'success';
  }
  if (
    u === 'DA_GUI' ||
    u === 'DANG_MO' ||
    u === 'THONG_TIN' ||
    mauAntd === 'blue' ||
    mauAntd === 'cyan' ||
    mauAntd === 'geekblue'
  ) {
    return 'accent';
  }
  if (u === 'DA_KET' || u === 'QUAN_LY') {
    return 'charcoal';
  }
  return 'neutral';
}

export interface ChipTrangThaiProps {
  ma: string;
  nhanTuyChinh?: string;
  dungBangDonHang?: boolean;
  bienThe?: BienTheChip;
}

/**
 * Chip trạng thái bo tròn pill, phối màu tinh tế theo hệ Trắng–Xám–Đen than & Xanh dương nhạt.
 */
export const ChipTrangThai: React.FC<ChipTrangThaiProps> = ({
  ma,
  nhanTuyChinh,
  dungBangDonHang = false,
  bienThe,
}) => {
  const info = dungBangDonHang ? layNhanTrangThaiDonHang(ma) : layNhanTrangThai(ma);
  const loai = bienThe ?? quyDoiBienThe(info.mau, ma);
  return (
    <span className={`qt-status-chip is-${loai}`}>
      <span className="qt-status-dot" aria-hidden="true" />
      <span>{nhanTuyChinh ?? info.nhan}</span>
    </span>
  );
};

