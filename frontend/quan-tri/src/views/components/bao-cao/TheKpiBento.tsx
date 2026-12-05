import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Card, Skeleton, Tooltip } from 'antd';
import { STROKE_WIDTH_CHUAN } from '../BieuTuong';

export interface TheKpiBentoProps {
  tieuDe: string;
  giaTri: React.ReactNode;
  moTaPhu?: React.ReactNode;
  loading?: boolean;
  onXemChiTiet?: () => void;
  tooltipChiTiet?: string;
  nhanManh?: 'hero' | 'chinh' | 'mac-dinh' | 'canh-bao' | 'loi';
}

/**
 * Thẻ KPI chuẩn Bento Grid:
 * - Bo góc lớn 24px, viền mảnh, bóng đổ rất nhẹ
 * - Biến thể 'hero' sử dụng gradient xanh lá tươi (#9BE86D -> #5FD14A) phong cách Fynix
 * - Số liệu lớn đậm (tabular-nums)
 * - Dòng mô tả phụ bên dưới
 * - Nút mũi tên tròn góc trên phải để xem chi tiết
 */
export const TheKpiBento: React.FC<TheKpiBentoProps> = ({
  tieuDe,
  giaTri,
  moTaPhu,
  loading = false,
  onXemChiTiet,
  tooltipChiTiet = 'Xem chi tiết',
  nhanManh = 'mac-dinh',
}) => {
  const laHero = nhanManh === 'hero';
  const mauGiaTri = laHero
    ? undefined
    : nhanManh === 'chinh'
      ? 'var(--ds-accent)'
      : nhanManh === 'canh-bao'
        ? 'var(--ds-warning)'
        : nhanManh === 'loi'
          ? 'var(--ds-danger)'
          : 'var(--ds-text-primary)';

  return (
    <Card
      className={`qt-bento-card qt-bento-kpi-card${laHero ? ' qt-bento-kpi-hero' : ''}`}
      bordered={false}
    >
      <div className="qt-bento-kpi-head">
        <span className="qt-bento-kpi-title">{tieuDe}</span>
        {onXemChiTiet && (
          <Tooltip title={tooltipChiTiet}>
            <button
              type="button"
              className="qt-bento-arrow-btn"
              onClick={onXemChiTiet}
              aria-label={`${tooltipChiTiet}: ${tieuDe}`}
            >
              <ArrowUpRight size={16} strokeWidth={STROKE_WIDTH_CHUAN} />
            </button>
          </Tooltip>
        )}
      </div>

      {loading ? (
        <Skeleton active paragraph={{ rows: 1 }} title={{ width: '65%' }} />
      ) : (
        <>
          <div
            className="qt-bento-kpi-value so-tien"
            style={{
              color: mauGiaTri,
              whiteSpace: 'nowrap',
              fontSize: 'clamp(18px, 1.4vw, 22px)',
              lineHeight: 1.25,
            }}
          >
            {giaTri}
          </div>
          {moTaPhu && <div className="qt-bento-kpi-sub">{moTaPhu}</div>}
        </>
      )}
    </Card>
  );
};

