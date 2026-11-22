import React from 'react';
import type { BaoCaoTaiChinhLaiLo } from '@sieuthi/shared';
import {
  Alert,
  Card,
  Col,
  Descriptions,
  Empty,
  Row,
  Space,
  Table,
  Tag,
} from 'antd';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { dinhDangTienVnd } from '../../../models/utils/dinhDang';
import { useChuDeQuanTri } from '../../../viewmodels/useChuDeQuanTri';
import { TheKpiBento } from './TheKpiBento';

interface TabTaiChinhLaiLoProps {
  data?: BaoCaoTaiChinhLaiLo;
  loading: boolean;
}

function dinhDangTrucTien(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}tr`;
  if (Math.abs(v) >= 1_000) return `${Math.round(v / 1_000)}k`;
  return String(v);
}

export const TabTaiChinhLaiLo: React.FC<TabTaiChinhLaiLoProps> = ({ data, loading }) => {
  const { laToi } = useChuDeQuanTri();
  const mauNhan = laToi ? '#7ED957' : '#59C94A';
  const mauThan = laToi ? '#1E6F52' : '#0D3B2E';
  const mauXam = laToi ? '#8A9A91' : '#9CA3AF';
  const mauXamNhat = laToi ? '#2E4037' : '#D1D5DB';
  const mauLuoi = laToi ? '#23322B' : '#E5E7EB';

  const th = data?.tongHop;
  const xuHuong = data?.xuHuongTheoNgay || [];
  const tongGiamTru = (th?.tongChietKhauVaVoucher ?? 0) + (th?.tongHoanTra ?? 0);

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {th?.chuThichCongThuc && (
        <Alert
          type="info"
          showIcon
          message="Công thức tính Lợi nhuận (P&L) áp dụng"
          description={th.chuThichCongThuc}
          style={{ borderRadius: 16 }}
        />
      )}

      {/* 4 KPI Bento trọng yếu */}
      <div className="qt-bento-kpi-grid" style={{ marginBottom: 0 }}>
        <TheKpiBento
          tieuDe="Doanh thu thuần"
          giaTri={dinhDangTienVnd(th?.doanhThuThuan ?? 0)}
          moTaPhu={`Gộp ${dinhDangTienVnd(th?.doanhThuGop ?? 0)} · Giảm trừ -${dinhDangTienVnd(tongGiamTru)}`}
          loading={loading}
        />
        <TheKpiBento
          tieuDe="Giá vốn hàng bán (COGS)"
          giaTri={dinhDangTienVnd(th?.giaVonHangBan ?? 0)}
          moTaPhu={`${th?.soHoaDon ?? 0} hóa đơn hoàn tất · ${th?.soPhieuDoiTra ?? 0} đổi trả`}
          loading={loading}
        />
        <TheKpiBento
          tieuDe="Lợi nhuận gộp"
          giaTri={dinhDangTienVnd(th?.loiNhuanGop ?? 0)}
          moTaPhu={`Biên lợi nhuận gộp ${(th?.bienLoiNhuanGopPhanTram ?? 0).toFixed(2)}%`}
          loading={loading}
          nhanManh={(th?.loiNhuanGop ?? 0) >= 0 ? 'chinh' : 'loi'}
        />
        <TheKpiBento
          tieuDe="Lợi nhuận ròng (tạm tính)"
          giaTri={dinhDangTienVnd(th?.loiNhuanRong ?? 0)}
          moTaPhu={`Biên LN ròng ${(th?.bienLoiNhuanRongPhanTram ?? 0).toFixed(2)}%`}
          loading={loading}
          nhanManh={(th?.loiNhuanRong ?? 0) >= 0 ? 'chinh' : 'loi'}
        />
      </div>

      {/* Biểu đồ xu hướng Doanh thu - Giá vốn - Lợi nhuận theo ngày */}
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={16}>
          <Card
            className="qt-bento-card"
            title="Doanh thu thuần, Giá vốn & Lợi nhuận theo ngày"
            loading={loading}
          >
            {xuHuong.length === 0 ? (
              <Empty description="Chưa có dữ liệu doanh thu - lợi nhuận trong khoảng thời gian đã chọn" />
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <ComposedChart data={xuHuong} margin={{ top: 10, right: 16, left: 4, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={mauLuoi} vertical={false} />
                  <XAxis dataKey="ngay" tick={{ fontSize: 12, fill: mauXam }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={dinhDangTrucTien} tick={{ fontSize: 12, fill: mauXam }} axisLine={false} tickLine={false} />
                  <RechartsTooltip
                    formatter={(value, name) => {
                      const num = Number(value ?? 0);
                      const nhanMap: Record<string, string> = {
                        doanhThuThuan: 'Doanh thu thuần',
                        giaVonHangBan: 'Giá vốn (COGS)',
                        loiNhuanGop: 'Lợi nhuận gộp',
                        loiNhuanRong: 'Lợi nhuận ròng',
                      };
                      return [dinhDangTienVnd(num), nhanMap[String(name)] || String(name)];
                    }}
                  />
                  <Legend
                    formatter={(val) => {
                      const nhanMap: Record<string, string> = {
                        doanhThuThuan: 'Doanh thu thuần',
                        giaVonHangBan: 'Giá vốn (COGS)',
                        loiNhuanGop: 'Lợi nhuận gộp',
                        loiNhuanRong: 'Lợi nhuận ròng',
                      };
                      return nhanMap[val] || val;
                    }}
                  />
                  <Bar
                    dataKey="doanhThuThuan"
                    fill={mauThan}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={26}
                  />
                  <Bar
                    dataKey="giaVonHangBan"
                    fill={mauXamNhat}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={26}
                  />
                  <Line
                    type="monotone"
                    dataKey="loiNhuanGop"
                    stroke={mauXam}
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="loiNhuanRong"
                    stroke={mauNhan}
                    strokeWidth={2.75}
                    dot={{ r: 4, fill: mauNhan }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </Card>
        </Col>

        <Col xs={24} xl={8}>
          <Card className="qt-bento-card" title="Bóc tách kết quả kinh doanh (P&L)" loading={loading}>
            <Descriptions bordered size="small" column={1}>
              <Descriptions.Item label="1. Doanh thu gộp">
                <span className="so-tien" style={{ fontWeight: 600 }}>
                  {dinhDangTienVnd(th?.doanhThuGop ?? 0)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="2. Chiết khấu, KM & Voucher">
                <span className="so-tien" style={{ color: 'var(--ds-warning)' }}>
                  -{dinhDangTienVnd(th?.tongChietKhauVaVoucher ?? 0)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="3. Hoàn trả khách hàng">
                <span className="so-tien" style={{ color: 'var(--ds-danger)' }}>
                  -{dinhDangTienVnd(th?.tongHoanTra ?? 0)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="4. Doanh thu thuần (1 - 2 - 3)">
                <span className="so-tien" style={{ fontWeight: 700 }}>
                  {dinhDangTienVnd(th?.doanhThuThuan ?? 0)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="5. Giá vốn hàng bán (COGS)">
                <span className="so-tien">-{dinhDangTienVnd(th?.giaVonHangBan ?? 0)}</span>
              </Descriptions.Item>
              <Descriptions.Item label="6. Lợi nhuận gộp (1 - 5)">
                <span className="so-tien" style={{ fontWeight: 700, color: 'var(--ds-accent)' }}>
                  {dinhDangTienVnd(th?.loiNhuanGop ?? 0)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="7. Lợi nhuận ròng (4 - 5)">
                <span
                  className="so-tien"
                  style={{
                    fontWeight: 800,
                    fontSize: 15,
                    color: (th?.loiNhuanRong ?? 0) >= 0 ? 'var(--ds-accent)' : 'var(--ds-danger)',
                  }}
                >
                  {dinhDangTienVnd(th?.loiNhuanRong ?? 0)}
                </span>
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
      </Row>

      {/* Bảng chi tiết theo ngày */}
      <Card className="qt-bento-card" title="Bảng chi tiết Lãi / Lỗ theo ngày" loading={loading}>
        <Table
          size="small"
          rowKey="ngay"
          dataSource={xuHuong}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          scroll={{ x: 780 }}
          locale={{ emptyText: 'Chưa có phát sinh bán hàng trong kỳ' }}
          columns={[
            { title: 'Ngày', dataIndex: 'ngay', key: 'ngay', width: 120 },
            {
              title: 'Doanh thu gộp',
              dataIndex: 'doanhThuGop',
              key: 'doanhThuGop',
              align: 'right',
              render: (v: number) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
            },
            {
              title: 'Giảm trừ (CK/Voucher/Trả)',
              dataIndex: 'giamTruDoanhThu',
              key: 'giamTruDoanhThu',
              align: 'right',
              render: (v: number) => (
                <span className="so-tien" style={{ color: v > 0 ? 'var(--ds-warning)' : undefined }}>
                  {v > 0 ? `-${dinhDangTienVnd(v)}` : '0 đ'}
                </span>
              ),
            },
            {
              title: 'Doanh thu thuần',
              dataIndex: 'doanhThuThuan',
              key: 'doanhThuThuan',
              align: 'right',
              render: (v: number) => (
                <span className="so-tien" style={{ fontWeight: 600 }}>
                  {dinhDangTienVnd(v)}
                </span>
              ),
            },
            {
              title: 'Giá vốn (COGS)',
              dataIndex: 'giaVonHangBan',
              key: 'giaVonHangBan',
              align: 'right',
              render: (v: number) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
            },
            {
              title: 'Lợi nhuận gộp',
              dataIndex: 'loiNhuanGop',
              key: 'loiNhuanGop',
              align: 'right',
              render: (v: number) => (
                <span
                  className="so-tien"
                  style={{ color: v >= 0 ? 'var(--ds-accent)' : 'var(--ds-danger)' }}
                >
                  {dinhDangTienVnd(v)}
                </span>
              ),
            },
            {
              title: 'Lợi nhuận ròng',
              dataIndex: 'loiNhuanRong',
              key: 'loiNhuanRong',
              align: 'right',
              render: (v: number) => (
                <Tag color={v >= 0 ? 'blue' : 'red'} className="so-tien">
                  {dinhDangTienVnd(v)}
                </Tag>
              ),
            },
          ]}
        />
      </Card>
    </Space>
  );
};
