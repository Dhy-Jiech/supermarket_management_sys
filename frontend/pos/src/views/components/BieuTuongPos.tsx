import React from 'react';
import { DESIGN_TOKENS } from '@sieuthi/shared';
import { Moon, Sun, type LucideIcon } from 'lucide-react';
import { useChuDePosStore } from '../../viewmodels/useChuDePos';

export const STROKE_WIDTH_POS = DESIGN_TOKENS.icon.strokeWidth;

export const KICH_THUOC_ICON_POS = {
  nho: DESIGN_TOKENS.icon.kichThuocNho,
  chuan: DESIGN_TOKENS.icon.kichThuocChuan,
  lon: DESIGN_TOKENS.icon.kichThuocLon,
} as const;

export interface BieuTuongPosProps {
  icon: LucideIcon;
  kichThuoc?: keyof typeof KICH_THUOC_ICON_POS | number;
  mau?: string;
  className?: string;
  ariaLabel?: string;
}

/**
 * Biểu tượng chuẩn hóa cho POS (lucide-react, strokeWidth = 1.75, 16-20px).
 */
export const BieuTuongPos: React.FC<BieuTuongPosProps> = ({
  icon: IconComp,
  kichThuoc = 'chuan',
  mau,
  className,
  ariaLabel,
}) => {
  const size = typeof kichThuoc === 'number' ? kichThuoc : KICH_THUOC_ICON_POS[kichThuoc];
  return (
    <IconComp
      size={size}
      strokeWidth={STROKE_WIDTH_POS}
      color={mau}
      className={className}
      aria-label={ariaLabel}
      aria-hidden={!ariaLabel}
    />
  );
};

/**
 * Nút chuyển đổi Chế độ Sáng / Tối dùng chung cho POS (sẵn sàng gắn vào Topbar ở Bước 2).
 */
export const NutChuyenChuDePos: React.FC<{ className?: string }> = ({ className }) => {
  const cheDo = useChuDePosStore((s) => s.cheDo);
  const chuyenCheDo = useChuDePosStore((s) => s.chuyenCheDo);
  const laToi = cheDo === 'toi';
  const nhan = laToi ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối';

  return (
    <button
      type="button"
      onClick={chuyenCheDo}
      title={nhan}
      aria-label={nhan}
      className={className}
    >
      <BieuTuongPos icon={laToi ? Sun : Moon} kichThuoc="chuan" />
    </button>
  );
};

