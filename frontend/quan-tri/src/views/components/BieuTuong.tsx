import React from 'react';
import { DESIGN_TOKENS } from '@sieuthi/shared';
import { Moon, Sun, type LucideIcon } from 'lucide-react';
import { Button, Tooltip } from 'antd';
import { useChuDeQuanTri } from '../../viewmodels/useChuDeQuanTri';

export const STROKE_WIDTH_CHUAN = DESIGN_TOKENS.icon.strokeWidth;

export const KICH_THUOC_ICON = {
  nho: DESIGN_TOKENS.icon.kichThuocNho,
  chuan: DESIGN_TOKENS.icon.kichThuocChuan,
  lon: DESIGN_TOKENS.icon.kichThuocLon,
} as const;

export interface BieuTuongProps {
  icon: LucideIcon;
  kichThuoc?: keyof typeof KICH_THUOC_ICON | number;
  mau?: string;
  className?: string;
  ariaLabel?: string;
}

/**
 * Component biểu tượng chuẩn hóa dùng duy nhất lucide-react (strokeWidth = 1.75, 16-20px).
 */
export const BieuTuong: React.FC<BieuTuongProps> = ({
  icon: IconComp,
  kichThuoc = 'chuan',
  mau,
  className,
  ariaLabel,
}) => {
  const size = typeof kichThuoc === 'number' ? kichThuoc : KICH_THUOC_ICON[kichThuoc];
  return (
    <IconComp
      size={size}
      strokeWidth={STROKE_WIDTH_CHUAN}
      color={mau}
      className={className}
      aria-label={ariaLabel}
      aria-hidden={!ariaLabel}
    />
  );
};

/**
 * Nút chuyển đổi Chế độ Sáng / Tối dùng chung (sẵn sàng gắn vào Header ở Bước 2).
 */
export const NutChuyenChuDe: React.FC = () => {
  const { laToi, chuyenCheDo } = useChuDeQuanTri();
  const nhan = laToi ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối';

  return (
    <Tooltip title={nhan}>
      <Button
        type="text"
        shape="circle"
        onClick={chuyenCheDo}
        aria-label={nhan}
        icon={<BieuTuong icon={laToi ? Sun : Moon} kichThuoc="chuan" />}
      />
    </Tooltip>
  );
};

