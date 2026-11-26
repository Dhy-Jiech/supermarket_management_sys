import React, { useEffect, useState } from 'react';
import { giaiQuyetNguonAnhSanPham } from '@sieuthi/shared';

export interface ProductImagePosProps {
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
 * Component hiển thị ảnh sản phẩm dùng chung cho máy POS (hoạt động cả Online & 100% Offline):
 * - Ưu tiên `hinhAnh` riêng của sản phẩm.
 * - Nếu trống hoặc lỗi tải (`onError` / rớt mạng) -> tự động chuyển mượt sang ảnh đại diện danh mục
 *   hoặc ảnh minh họa SVG nội bộ chuẩn tông KeyMart (#084824 & #649C1C), tuyệt đối không vỡ ảnh.
 */
export const ProductImagePos: React.FC<ProductImagePosProps> = ({
  tenSanPham,
  hinhAnh,
  hinhAnhMacDinhNhom,
  maNhom,
  tenNhom,
  kichThuoc = 52,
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

  const { src, laAnhDuPhong } = giaiQuyetNguonAnhSanPham({
    hinhAnh,
    hinhAnhMacDinhNhom,
    maNhom,
    tenNhom,
    daLoiAnhChinh,
    daLoiAnhNhom,
  });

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
      aria-hidden="true"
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

