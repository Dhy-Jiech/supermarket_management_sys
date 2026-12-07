import React, { useEffect, useState } from 'react';
import { giaiQuyetNguonAnhSanPham } from '@sieuthi/shared';

export interface ProductImageWebProps {
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
  alt: string;
  className?: string;
}

export const ProductImageWeb: React.FC<ProductImageWebProps> = ({
  hinhAnh,
  hinhAnhMacDinhNhom,
  maNhom,
  tenNhom,
  alt,
  className = '',
}) => {
  const [daLoiAnhChinh, setDaLoiAnhChinh] = useState(false);
  const [daLoiAnhNhom, setDaLoiAnhNhom] = useState(false);

  useEffect(() => {
    setDaLoiAnhChinh(false);
    setDaLoiAnhNhom(false);
  }, [hinhAnh, hinhAnhMacDinhNhom, maNhom, tenNhom]);

  const ketQua = giaiQuyetNguonAnhSanPham({
    hinhAnh,
    hinhAnhMacDinhNhom,
    maNhom,
    tenNhom,
    daLoiAnhChinh,
    daLoiAnhNhom,
  });

  const xuLyLoiTaiAnh = () => {
    if (!daLoiAnhChinh && hinhAnh) {
      setDaLoiAnhChinh(true);
      return;
    }
    if (!daLoiAnhNhom && hinhAnhMacDinhNhom) {
      setDaLoiAnhNhom(true);
    }
  };

  return (
    <img
      src={ketQua.src}
      alt={alt}
      loading="lazy"
      onError={xuLyLoiTaiAnh}
      className={`select-none ${
        ketQua.laAnhDuPhong ? 'object-contain p-3' : 'object-contain p-2'
      } ${className}`}
    />
  );
};

