import React, { useEffect, useState } from 'react';
import { giaiQuyetNguonAnhSanPham } from '@sieuthi/shared';
import { layDiaChiMayChuDesktop } from '../../models/services/apiClient';

function chuanHoaUrlAnhDesktop(src: string): string {
  if (!src || !src.startsWith('/uploads/')) return src;
  const desktopOrigin = layDiaChiMayChuDesktop();
  if (desktopOrigin) return `${desktopOrigin}${src}`;
  const envApi = (import.meta.env?.VITE_API_URL as string | undefined)?.trim();
  if (envApi && /^https?:\/\//i.test(envApi)) {
    try {
      const origin = new URL(envApi).origin;
      return `${origin}${src}`;
    } catch {
      return src;
    }
  }
  return src;
}

export interface ProductImageProps {
  tenSanPham: string;
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
  kichThuoc?: number;
  boGoc?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Component hiển thị ảnh sản phẩm chuẩn KeyMart (dùng chung toàn Quản trị):
 * - Ưu tiên hiển thị `hinhAnh` của sản phẩm (`object-fit: contain` trên nền sạch).
 * - Nếu trống hoặc ảnh ngoài lỗi (`onError`) -> tự động chuyển mượt sang ảnh đại diện danh mục
 *   hoặc ảnh minh họa SVG nội bộ chuẩn tông KeyMart (#084824 & #649C1C), không bao giờ vỡ ảnh.
 */
export const ProductImage: React.FC<ProductImageProps> = ({
  tenSanPham,
  hinhAnh,
  hinhAnhMacDinhNhom,
  maNhom,
  tenNhom,
  kichThuoc = 44,
  boGoc = 12,
  className,
  style,
}) => {
  const [daLoiAnhChinh, setDaLoiAnhChinh] = useState(false);
  const [daLoiAnhNhom, setDaLoiAnhNhom] = useState(false);

  useEffect(() => {
    setDaLoiAnhChinh(false);
  }, [hinhAnh]);

  useEffect(() => {
    setDaLoiAnhNhom(false);
  }, [hinhAnhMacDinhNhom]);

  const { src: rawSrc, laAnhDuPhong } = giaiQuyetNguonAnhSanPham({
    hinhAnh,
    hinhAnhMacDinhNhom,
    maNhom,
    tenNhom,
    daLoiAnhChinh,
    daLoiAnhNhom,
  });
  const src = chuanHoaUrlAnhDesktop(rawSrc);

  const handleError = () => {
    if (!daLoiAnhChinh && hinhAnh) {
      setDaLoiAnhChinh(true);
      return;
    }
    if (!daLoiAnhNhom) {
      setDaLoiAnhNhom(true);
    }
  };

  const laDataSvg = src.startsWith('data:image/svg+xml');

  return (
    <span
      className={className}
      style={{
        width: kichThuoc,
        height: kichThuoc,
        borderRadius: boGoc,
        border: '1px solid var(--ds-border)',
        background: laDataSvg ? 'transparent' : '#FFFFFF',
        overflow: 'hidden',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        padding: laDataSvg || laAnhDuPhong ? 0 : 3,
        ...style,
      }}
    >
      <img
        src={src}
        alt={tenSanPham}
        loading="lazy"
        decoding="async"
        onError={handleError}
        style={{
          width: '100%',
          height: '100%',
          objectFit: laDataSvg ? 'cover' : 'contain',
          display: 'block',
          borderRadius: laDataSvg ? boGoc - 1 : Math.max(4, boGoc - 4),
        }}
      />
    </span>
  );
};

