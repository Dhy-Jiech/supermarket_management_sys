import React from 'react';
import { Star } from 'lucide-react';

const NHAN_SAO: Record<number, string> = {
  1: 'Rất không hài lòng',
  2: 'Không hài lòng',
  3: 'Bình thường',
  4: 'Hài lòng',
  5: 'Rất hài lòng',
};

interface StarRatingInputProps {
  value: number;
  onChange: (soSao: number) => void;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const StarRatingInput: React.FC<StarRatingInputProps> = ({
  value,
  onChange,
  disabled = false,
  size = 'md',
}) => {
  const kichThuoc =
    size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-8 w-8' : 'h-6 w-6';

  const xuLyPhim = (e: React.KeyboardEvent, sao: number) => {
    if (disabled) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(Math.min(5, sao + 1));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(Math.max(1, sao - 1));
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="radiogroup"
        aria-label="Chọn số sao đánh giá"
        className="inline-flex items-center gap-1"
      >
        {[1, 2, 3, 4, 5].map((sao) => {
          const daChon = sao <= value;
          return (
            <button
              key={sao}
              type="button"
              role="radio"
              aria-checked={value === sao}
              aria-label={`${sao} sao - ${NHAN_SAO[sao]}`}
              disabled={disabled}
              onClick={() => onChange(sao)}
              onKeyDown={(e) => xuLyPhim(e, sao)}
              className="rounded-md p-0.5 transition hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#084824]/40 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Star
                className={`${kichThuoc} transition ${
                  daChon
                    ? 'fill-[#F59E0B] text-[#F59E0B]'
                    : 'fill-transparent text-[#D1D5DB]'
                }`}
                strokeWidth={1.75}
              />
            </button>
          );
        })}
      </div>
      <span className="text-xs font-semibold text-[#4B5563]">
        {NHAN_SAO[value] || 'Chọn số sao'}
      </span>
    </div>
  );
};

interface StarRatingDisplayProps {
  diem: number;
  soLuot?: number;
  size?: 'xs' | 'sm';
}

export const StarRatingDisplay: React.FC<StarRatingDisplayProps> = ({
  diem,
  soLuot,
  size = 'xs',
}) => {
  const iconClass = size === 'sm' ? 'h-3.5 w-3.5' : 'h-3 w-3';
  const textClass = size === 'sm' ? 'text-xs' : 'text-[11px]';

  return (
    <span
      className={`inline-flex items-center gap-1 font-bold text-[#111827] ${textClass}`}
      aria-label={`Đánh giá ${diem.toFixed(1)} trên 5 sao${soLuot !== undefined ? ` từ ${soLuot} lượt` : ''}`}
    >
      <Star
        className={`${iconClass} fill-[#F59E0B] text-[#F59E0B]`}
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <span className="tabular-nums">{diem.toFixed(1)}</span>
      {soLuot !== undefined && (
        <span className="tabular-nums font-medium text-[#6B7280]">({soLuot})</span>
      )}
    </span>
  );
};

