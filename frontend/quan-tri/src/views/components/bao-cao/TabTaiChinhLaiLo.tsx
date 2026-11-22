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
  Statistic,
  Table,
  Tag,
  Typography,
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
        />
      )}

      {/* 4 KPI trọng yếu: Doanh thu thuần, Giá vốn, Lợi nhuận gộp, Lợi nhuận ròng */}
      <div className="qt-kpi-grid" style={{ marginBottom: 0 }}>
        <Card className="qt-kpi-card qt-kpi-navy" loading={loading}>
          <Statistic
            title="Doanh thu thuần"
            value={dinhDangTienVnd(th?.doanhThuThuan ?? 0)}
            className="so-tien"
            valueStyle={{ color: '#0b1628', fontWeight: 700 }}
          />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Doanh thu gộp: {dinhDangTienVnd(th?.doanhThuGop ?? 0)} · Giảm trừ:{' '}
            -{dinhDangTienVnd(tongGiamTru)}
          </Typography.Text>
        </Card>

        <Card className="qt-kpi-card" loading={loading}>
          <Statistic
            title="Giá vốn hàng bán (COGS)"
            value={dinhDangTienVnd(th?.giaVonHangBan ?? 0)}
            className="so-tien"
          />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Từ {th?.soHoaDon ?? 0} hóa đơn hoàn tất · {th?.soPhieuDoiTra ?? 0} phiếu đổi trả
          </Typography.Text>
        </Card>

        <Card className="qt-kpi-card qt-kpi-teal" loading={loading}>
          <Statistic
            title="Lợi nhuận gộp"
            value={dinhDangTienVnd(th?.loiNhuanGop ?? 0)}
            className="so-tien"
            valueStyle={{
              color: (th?.loiNhuanGop ?? 0) >= 0 ? '#0d9488' : '#dc2626',
              fontWeight: 700,
            }}
          />
          <Tag color="cyan" style={{ marginTop: 4 }}>
            Biên LN gộp: {(th?.bienLoiNhuanGopPhanTram ?? 0).toFixed(2)}%
          </Tag>
        </Card>

        <Card className="qt-kpi-card qt-kpi-amber" loading={loading}>
          <Statistic
            title="Lợi nhuận ròng (sau CK, voucher & hoàn trả)"
            value={dinhDangTienVnd(th?.loiNhuanRong ?? 0)}
            className="so-tien"
            valueStyle={{
              color: (th?.loiNhuanRong ?? 0) >= 0 ? '#0d9488' : '#dc2626',
              fontWeight: 800,
            }}
          />
          <Tag
            color={(th?.bienLoiNhuanRongPhanTram ?? 0) >= 0 ? 'green' : 'red'}
            style={{ marginTop: 4 }}
          >
            Biên LN ròng: {(th?.bienLoiNhuanRongPhanTram ?? 0).toFixed(2)}%
          </Tag>
        </Card>
      </div>

      {/* Biểu đồ xu hướng Doanh thu - Giá vốn - Lợi nhuận theo ngày */}
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={16}>
          <Card
            className="qt-chart-card"
            title="Biểu đồ Doanh thu thuần, Giá vốn & Lợi nhuận theo ngày"
            loading={loading}
          >
            {xuHuong.length === 0 ? (
              <Empty description="Chưa có dữ liệu doanh thu - lợi nhuận trong khoảng thời gian đã chọn" />
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <ComposedChart
                  data={xuHuong}
                  margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="ngay" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={dinhDangTrucTien} tick={{ fontSize: 12 }} />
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
                    fill="#132238"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                  />
                  <Bar
                    dataKey="giaVonHangBan"
                    fill="#94a3b8"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                  />
                  <Line
                    type="monotone"
                    dataKey="loiNhuanGop"
                    stroke="#0ea5e9"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="loiNhuanRong"
                    stroke="#0d9488"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </Card>
        </Col>

        <Col xs={24} xl={8}>
          <Card className="qt-chart-card" title="Bóc tách kết quả kinh doanh (P&L)" loading={loading}>
            <Descriptions bordered size="small" column={1}>
              <Descriptions.Item label="1. Doanh thu gộp">
                <span className="so-tien" style={{ fontWeight: 600 }}>
                  {dinhDangTienVnd(th?.doanhThuGop ?? 0)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="2. Chiết khấu, KM & Voucher">
                <span className="so-tien" style={{ color: '#d97706' }}>
                  -{dinhDangTienVnd(th?.tongChietKhauVaVoucher ?? 0)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="3. Hoàn trả khách hàng">
                <span className="so-tien" style={{ color: '#dc2626' }}>
                  -{dinhDangTienVnd(th?.tongHoanTra ?? 0)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="4. Doanh thu thuần (1 - 2 - 3)">
                <span className="so-tien" style={{ fontWeight: 700, color: '#0b1628' }}>
                  {dinhDangTienVnd(th?.doanhThuThuan ?? 0)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="5. Giá vốn hàng bán (COGS)">
                <span className="so-tien">
                  -{dinhDangTienVnd(th?.giaVonHangBan ?? 0)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="6. Lợi nhuận gộp (1 - 5)">
                <span className="so-tien" style={{ fontWeight: 700, color: '#0284c7' }}>
                  {dinhDangTienVnd(th?.loiNhuanGop ?? 0)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="7. Lợi nhuận ròng (4 - 5)">
                <span
                  className="so-tien"
                  style={{
                    fontWeight: 800,
                    fontSize: 15,
                    color: (th?.loiNhuanRong ?? 0) >= 0 ? '#0d9488' : '#dc2626',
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
      <Card className="qt-chart-card" title="Bảng chi tiết Lãi / Lỗ theo ngày" loading={loading}>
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
                <span className="so-tien" style={{ color: v > 0 ? '#d97706' : undefined }}>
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
                <span className="so-tien" style={{ color: v >= 0 ? '#0284c7' : '#dc2626' }}>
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
                <Tag color={v >= 0 ? 'green' : 'red'} className="so-tien">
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

