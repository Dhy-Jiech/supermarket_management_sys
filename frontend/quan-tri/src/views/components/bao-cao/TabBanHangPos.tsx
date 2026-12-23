import React from 'react';
import type { BaoCaoBanHangHieuSuat } from '@sieuthi/shared';
import {
  Card,
  Col,
  Empty,
  Row,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { dinhDangTienVnd } from '../../../models/utils/dinhDang';
import { ProductImage } from '../ProductImage';
import { useChuDeQuanTri } from '../../../viewmodels/useChuDeQuanTri';
import { TheKpiBento } from './TheKpiBento';

interface TabBanHangPosProps {
  data?: BaoCaoBanHangHieuSuat;
  loading: boolean;
  top: number;
  tieuChiTop: 'soLuong' | 'doanhThu';
  onDoiTop: (top: number) => void;
  onDoiTieuChiTop: (tieuChi: 'soLuong' | 'doanhThu') => void;
}

function dinhDangTrucTien(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}tr`;
  if (Math.abs(v) >= 1_000) return `${Math.round(v / 1_000)}k`;
  return String(v);
}

interface TooltipTopSpProps {
  active?: boolean;
  payload?: Array<{
    payload?: {
      tenHang?: string;
      maHang?: string;
      donViCoSo?: string;
      soLuongBan?: number;
      doanhThu?: number;
      loiNhuanGop?: number;
    };
  }>;
  laToi: boolean;
}

const TooltipTopSanPham: React.FC<TooltipTopSpProps> = ({ active, payload, laToi }) => {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;
  return (
    <div
      style={{
        background: laToi ? '#11221B' : '#FFFFFF',
        color: laToi ? '#ECFDF3' : '#0D3B2E',
        border: `1px solid ${laToi ? '#264538' : '#BBF7D0'}`,
        borderRadius: 12,
        padding: '10px 14px',
        boxShadow: '0 8px 24px rgba(13, 59, 46, 0.14)',
        maxWidth: 320,
        whiteSpace: 'normal',
        wordBreak: 'break-word',
        lineHeight: 1.45,
        fontSize: 12.5,
      }}
    >
      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{item.tenHang}</div>
      <div style={{ fontSize: 11.5, opacity: 0.75, marginBottom: 8 }}>
        {item.maHang}
        {item.donViCoSo ? ` · ĐVT: ${item.donViCoSo}` : ''}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
        <span style={{ opacity: 0.8 }}>Doanh thu:</span>
        <strong className="so-tien">{dinhDangTienVnd(Number(item.doanhThu ?? 0))}</strong>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
        <span style={{ opacity: 0.8 }}>Số lượng bán:</span>
        <strong className="so-tien">
          {Number(item.soLuongBan ?? 0).toLocaleString('vi-VN')} {item.donViCoSo || 'SP'}
        </strong>
      </div>
      {item.loiNhuanGop !== undefined && (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
          <span style={{ opacity: 0.8 }}>Lãi gộp:</span>
          <strong className="so-tien" style={{ color: '#59C94A' }}>
            {dinhDangTienVnd(Number(item.loiNhuanGop ?? 0))}
          </strong>
        </div>
      )}
    </div>
  );
};

export const TabBanHangPos: React.FC<TabBanHangPosProps> = ({
  data,
  loading,
  top,
  tieuChiTop,
  onDoiTop,
  onDoiTieuChiTop,
}) => {
  const { laToi } = useChuDeQuanTri();
  const mauNhan = laToi ? '#7ED957' : '#649C1C';
  const mauThan = laToi ? '#1E6F52' : '#084824';
  const mauXam = laToi ? '#8A9A91' : '#9CA3AF';
  const mauXamNhat = laToi ? '#2E4037' : '#D1D5DB';
  const mauLuoi = laToi ? '#23322B' : '#E5E7EB';
  const mauPttt = [mauThan, mauNhan, mauXam, mauXamNhat];

  const chiSo = data?.chiSoHoaDon;
  const xuHuong = data?.xuHuongTheoNgay || [];
  const pttt = data?.theoPhuongThuc || [];
  const thuTuan = data?.theoThuTrongTuan || [];

  const duLieuPtttCoGiaTri = pttt.filter((p) => p.tongTien > 0);
  const topChay = data?.topBanChay || [];
  const topCham = data?.topBanCham || [];

  const ptttCk = pttt.find((p) => p.phuongThuc === 'CHUYEN_KHOAN');
  const tyTrongCk = ptttCk?.tyTrongPhanTram ?? 0;

  const cotBangXepHang = [
    {
      title: '#',
      key: 'stt',
      width: 44,
      align: 'right' as const,
      render: (_: unknown, __: unknown, idx: number) => (
        <span className="so-tien">{idx + 1}</span>
      ),
    },
    {
      title: 'Sản phẩm',
      dataIndex: 'tenHang',
      key: 'tenHang',
      ellipsis: true,
      render: (
        ten: string,
        r: {
          maHang: string;
          donViCoSo: string;
          hinhAnh?: string | null;
          hinhAnhMacDinhNhom?: string | null;
          maNhom?: string | null;
          tenNhom?: string | null;
        },
      ) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ProductImage
            tenSanPham={ten}
            hinhAnh={r.hinhAnh}
            hinhAnhMacDinhNhom={r.hinhAnhMacDinhNhom}
            maNhom={r.maNhom}
            tenNhom={r.tenNhom}
            kichThuoc={32}
            boGoc={8}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {ten}
            </div>
            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
              {r.maHang} · {r.donViCoSo}
            </Typography.Text>
          </div>
        </div>
      ),
    },
    {
      title: 'SL bán',
      dataIndex: 'soLuongBan',
      key: 'soLuongBan',
      align: 'right' as const,
      width: 90,
      render: (v: number) => (
        <span className="so-tien">{Number(v).toLocaleString('vi-VN')}</span>
      ),
    },
    {
      title: 'Doanh thu',
      dataIndex: 'doanhThu',
      key: 'doanhThu',
      align: 'right' as const,
      width: 125,
      render: (v: number) => (
        <span className="so-tien" style={{ fontWeight: 600 }}>
          {dinhDangTienVnd(v)}
        </span>
      ),
    },
    {
      title: 'Lãi gộp',
      dataIndex: 'loiNhuanGop',
      key: 'loiNhuanGop',
      align: 'right' as const,
      width: 120,
      render: (v: number) => (
        <Tag color={v >= 0 ? 'green' : 'red'} className="so-tien">
          {dinhDangTienVnd(v)}
        </Tag>
      ),
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {/* 1. Bento KPI Chỉ số Hóa đơn */}
      <div className="qt-bento-kpi-grid" style={{ marginBottom: 0 }}>
        <TheKpiBento
          tieuDe="Số hóa đơn hoàn thành"
          giaTri={`${(chiSo?.soHoaDon ?? 0).toLocaleString('vi-VN')} đơn`}
          moTaPhu={`${tyTrongCk}% doanh thu qua QR chuyển khoản`}
          loading={loading}
        />
        <TheKpiBento
          tieuDe="Doanh thu thuần POS"
          giaTri={dinhDangTienVnd(chiSo?.doanhThuThuan ?? 0)}
          moTaPhu={`${(chiSo?.tongSoLuongBan ?? 0).toLocaleString('vi-VN')} sản phẩm đã bán`}
          loading={loading}
          nhanManh="chinh"
        />
        <TheKpiBento
          tieuDe="Giá trị TB / hóa đơn (AOV)"
          giaTri={dinhDangTienVnd(chiSo?.aov ?? 0)}
          moTaPhu={
            data?.ngayCaoDiem
              ? `Cao điểm: ${data.ngayCaoDiem.tenThu}`
              : 'Bình quân mỗi hóa đơn'
          }
          loading={loading}
        />
        <TheKpiBento
          tieuDe="Số mặt hàng TB / đơn (UPT)"
          giaTri={`${(chiSo?.upt ?? 0).toLocaleString('vi-VN')} SP`}
          moTaPhu="Trung bình mỗi giỏ hàng POS"
          loading={loading}
        />
      </div>

      {/* 2. Bento Chart Row: Xu hướng AOV/UPT + Donut Phương thức thanh toán */}
      <Row gutter={[16, 16]} align="stretch">
        <Col xs={24} lg={15} style={{ display: 'flex' }}>
          <Card
            title="Xu hướng hóa đơn, AOV & UPT theo ngày"
            loading={loading}
            className="qt-bento-card"
            style={{ width: '100%', height: '100%' }}
          >
            {xuHuong.length === 0 ? (
              <Empty description="Không có giao dịch bán hàng trong kỳ đã chọn" />
            ) : (
              <div style={{ width: '100%', height: 255 }}>
                <ResponsiveContainer>
                  <ComposedChart data={xuHuong}>
                    <CartesianGrid strokeDasharray="3 3" stroke={mauLuoi} vertical={false} />
                    <XAxis dataKey="ngay" tick={{ fontSize: 12, fill: mauXam }} axisLine={false} tickLine={false} />
                    <YAxis
                      yAxisId="left"
                      tick={{ fontSize: 12, fill: mauXam }}
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tickFormatter={dinhDangTrucTien}
                      tick={{ fontSize: 12, fill: mauXam }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <RechartsTooltip
                      formatter={(value, name) => {
                        const num = Number(value ?? 0);
                        const nhan = String(name ?? '');
                        if (nhan === 'AOV (VNĐ/đơn)') return [dinhDangTienVnd(num), nhan];
                        if (nhan === 'UPT (SP/đơn)') return [`${num.toLocaleString('vi-VN')} SP`, nhan];
                        return [`${num.toLocaleString('vi-VN')} đơn`, nhan];
                      }}
                    />
                    <Legend />
                    <Bar
                      yAxisId="left"
                      dataKey="soHoaDon"
                      name="Số hóa đơn"
                      fill={mauNhan}
                      radius={[8, 8, 0, 0]}
                      maxBarSize={32}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="aov"
                      name="AOV (VNĐ/đơn)"
                      stroke={mauThan}
                      strokeWidth={2.25}
                      dot={{ r: 3, fill: mauThan }}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="upt"
                      name="UPT (SP/đơn)"
                      stroke={mauXam}
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={{ r: 3, fill: mauXam }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={9} style={{ display: 'flex' }}>
          <Card
            title="Phương thức thanh toán"
            loading={loading}
            className="qt-bento-card"
            style={{ width: '100%', height: '100%' }}
          >
            {duLieuPtttCoGiaTri.length === 0 ? (
              <Empty description="Chưa có thanh toán trong kỳ" />
            ) : (
              <div>
                <div style={{ width: '100%', height: 195 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={duLieuPtttCoGiaTri}
                        dataKey="tongTien"
                        nameKey="tenPhuongThuc"
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={84}
                        paddingAngle={3}
                      >
                        {duLieuPtttCoGiaTri.map((entry, idx) => (
                          <Cell
                            key={entry.phuongThuc}
                            fill={mauPttt[idx % mauPttt.length]}
                          />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        formatter={(value, _name, props) => {
                          const p = props?.payload as
                            | { tyTrongPhanTram?: number; tenPhuongThuc?: string }
                            | undefined;
                          return [
                            `${dinhDangTienVnd(Number(value ?? 0))} (${p?.tyTrongPhanTram ?? 0}%)`,
                            p?.tenPhuongThuc || 'Thanh toán',
                          ];
                        }}
                      />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                  {pttt.map((item, idx) => (
                    <div key={item.phuongThuc} className="qt-pttt-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 9999,
                            background: mauPttt[idx % mauPttt.length],
                            flexShrink: 0,
                          }}
                        />
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>
                            {item.tenPhuongThuc}
                          </div>
                          <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                            {item.soGiaoDich.toLocaleString('vi-VN')} giao dịch
                          </Typography.Text>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div className="so-tien" style={{ fontWeight: 700, fontSize: 13.5 }}>
                          {dinhDangTienVnd(item.tongTien)}
                        </div>
                        <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                          {item.tyTrongPhanTram}% tổng thu
                        </Typography.Text>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </Col>
      </Row>

      {/* 3. Doanh thu theo ngày trong tuần */}
      <Card
        title="Doanh thu theo ngày trong tuần"
        loading={loading}
        className="qt-bento-card"
        extra={
          data?.ngayCaoDiem ? (
            <Tag color="green">
              Cao điểm: <strong>{data.ngayCaoDiem.tenThu}</strong> (
              {dinhDangTienVnd(data.ngayCaoDiem.doanhThu)})
            </Tag>
          ) : null
        }
      >
        {thuTuan.every((t) => t.doanhThu === 0) ? (
          <Empty description="Chưa có dữ liệu doanh thu theo thứ trong tuần" />
        ) : (
          <div style={{ width: '100%', height: 245 }}>
            <ResponsiveContainer>
              <BarChart data={thuTuan}>
                <CartesianGrid strokeDasharray="3 3" stroke={mauLuoi} vertical={false} />
                <XAxis dataKey="tenThu" tick={{ fontSize: 12, fill: mauXam }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={dinhDangTrucTien} tick={{ fontSize: 12, fill: mauXam }} axisLine={false} tickLine={false} />
                <RechartsTooltip
                  formatter={(value, _name, props) => {
                    const p = props?.payload as { soHoaDon?: number } | undefined;
                    return [
                      `${dinhDangTienVnd(Number(value ?? 0))} (${p?.soHoaDon ?? 0} đơn)`,
                      'Doanh thu',
                    ];
                  }}
                />
                <Bar dataKey="doanhThu" name="Doanh thu" radius={[10, 10, 0, 0]} maxBarSize={48}>
                  {thuTuan.map((entry) => (
                    <Cell
                      key={entry.thu}
                      fill={
                        data?.ngayCaoDiem?.thu === entry.thu ? mauNhan : mauXamNhat
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* 4. Top N sản phẩm bán chạy & bán chậm */}
      <Card
        title="Top sản phẩm bán chạy nhất & bán chậm nhất"
        loading={loading}
        className="qt-bento-card"
        extra={
          <Space wrap>
            <Segmented
              value={tieuChiTop}
              onChange={(v) => onDoiTieuChiTop(v as 'soLuong' | 'doanhThu')}
              options={[
                { label: 'Theo số lượng', value: 'soLuong' },
                { label: 'Theo doanh thu', value: 'doanhThu' },
              ]}
            />
            <Select
              value={top}
              onChange={onDoiTop}
              style={{ width: 110 }}
              options={[
                { label: 'Top 5', value: 5 },
                { label: 'Top 10', value: 10 },
                { label: 'Top 20', value: 20 },
              ]}
            />
          </Space>
        }
      >
        <Row gutter={[20, 16]}>
          <Col xs={24} xl={12}>
            <Typography.Text strong style={{ color: 'var(--ds-accent)', display: 'block', marginBottom: 10 }}>
              Top {top} bán chạy nhất
            </Typography.Text>
            {topChay.length === 0 ? (
              <Empty description="Chưa có dữ liệu bán chạy" />
            ) : (
              <>
                <div style={{ width: '100%', height: Math.max(240, Math.min(topChay.length, 10) * 36) }}>
                  <ResponsiveContainer>
                    <BarChart
                      layout="vertical"
                      data={topChay.slice(0, 10).map((x) => ({
                        ...x,
                        nhanMaVach: x.maVach?.trim() || x.maHang,
                      }))}
                      margin={{ left: 6, right: 24, top: 4, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={mauLuoi} horizontal={false} />
                      <XAxis
                        type="number"
                        tickFormatter={tieuChiTop === 'doanhThu' ? dinhDangTrucTien : undefined}
                        tick={{ fontSize: 11.5, fill: mauXam }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="nhanMaVach"
                        width={135}
                        interval={0}
                        tick={{ fontSize: 11.5, fill: laToi ? '#D1DDD6' : '#374151' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip
                        cursor={{ fill: laToi ? 'rgba(126, 217, 87, 0.08)' : 'rgba(13, 59, 46, 0.05)' }}
                        content={<TooltipTopSanPham laToi={laToi} />}
                      />
                      <Bar
                        dataKey={tieuChiTop === 'doanhThu' ? 'doanhThu' : 'soLuongBan'}
                        fill={mauNhan}
                        radius={[0, 8, 8, 0]}
                        barSize={18}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <Table
                  size="small"
                  rowKey="hangHoaId"
                  dataSource={topChay}
                  pagination={topChay.length > 10 ? { pageSize: 10 } : false}
                  columns={cotBangXepHang}
                  scroll={{ x: 460 }}
                  style={{ marginTop: 12 }}
                />
              </>
            )}
          </Col>

          <Col xs={24} xl={12}>
            <Typography.Text strong style={{ color: 'var(--ds-text-secondary)', display: 'block', marginBottom: 10 }}>
              Top {top} bán chậm nhất
            </Typography.Text>
            {topCham.length === 0 ? (
              <Empty description="Chưa có dữ liệu mặt hàng" />
            ) : (
              <>
                <div style={{ width: '100%', height: Math.max(240, Math.min(topCham.length, 10) * 36) }}>
                  <ResponsiveContainer>
                    <BarChart
                      layout="vertical"
                      data={topCham.slice(0, 10).map((x) => ({
                        ...x,
                        nhanMaVach: x.maVach?.trim() || x.maHang,
                      }))}
                      margin={{ left: 6, right: 24, top: 4, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={mauLuoi} horizontal={false} />
                      <XAxis
                        type="number"
                        tickFormatter={tieuChiTop === 'doanhThu' ? dinhDangTrucTien : undefined}
                        tick={{ fontSize: 11.5, fill: mauXam }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="nhanMaVach"
                        width={135}
                        interval={0}
                        tick={{ fontSize: 11.5, fill: laToi ? '#D1DDD6' : '#374151' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip
                        cursor={{ fill: laToi ? 'rgba(126, 217, 87, 0.08)' : 'rgba(13, 59, 46, 0.05)' }}
                        content={<TooltipTopSanPham laToi={laToi} />}
                      />
                      <Bar
                        dataKey={tieuChiTop === 'doanhThu' ? 'doanhThu' : 'soLuongBan'}
                        fill={mauXam}
                        radius={[0, 8, 8, 0]}
                        barSize={18}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <Table
                  size="small"
                  rowKey="hangHoaId"
                  dataSource={topCham}
                  pagination={topCham.length > 10 ? { pageSize: 10 } : false}
                  columns={cotBangXepHang}
                  scroll={{ x: 460 }}
                  style={{ marginTop: 12 }}
                />
              </>
            )}
          </Col>
        </Row>
      </Card>
    </Space>
  );
};
