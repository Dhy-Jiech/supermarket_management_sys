import React from 'react';
import { InfoCircleOutlined } from '@ant-design/icons';
import { layNhanTrangThai, type BaoCaoTonKhoKiemKe } from '@sieuthi/shared';
import {
  Alert,
  Card,
  Col,
  Empty,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { dinhDangNgayVn, dinhDangSoLuong, dinhDangTienVnd } from '../../../models/utils/dinhDang';

interface TabTonKhoKiemKeProps {
  data?: BaoCaoTonKhoKiemKe;
  loading: boolean;
}

function dinhDangTrucTien(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}tr`;
  if (Math.abs(v) >= 1_000) return `${Math.round(v / 1_000)}k`;
  return String(v);
}

function rutGonTen(ten: string, max = 18): string {
  return ten.length > max ? `${ten.slice(0, max - 1)}…` : ten;
}

export const TabTonKhoKiemKe: React.FC<TabTonKhoKiemKeProps> = ({ data, loading }) => {
  const vq = data?.vongQuayTonKho;
  const kk = data?.kiemKeHaoHut;

  const theoNhomVq = vq?.theoNhomHang || [];
  const theoSpVq = vq?.theoSanPham || [];
  const theoDotKk = kk?.theoDotKiemKe || [];
  const theoNhomKk = kk?.theoNhomHang || [];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {/* Báo cáo 8: Vòng quay tồn kho & Số ngày tồn kho */}
      <Card
        className="qt-chart-card"
        title={
          <Space size={6}>
            <span>Vòng quay tồn kho &amp; Số ngày tồn kho bình quân</span>
            <Tooltip
              title={
                vq?.congThucGiaiThich ||
                'Vòng quay = Giá vốn hàng bán / Tồn bình quân; Số ngày tồn = Số ngày trong kỳ / Vòng quay'
              }
            >
              <InfoCircleOutlined style={{ color: '#0d9488', cursor: 'help' }} />
            </Tooltip>
          </Space>
        }
        extra={
          vq && (
            <Tag color="cyan">
              Kỳ phân tích: {vq.soNgayTrongKy} ngày
            </Tag>
          )
        }
        loading={loading}
      >
        <div className="qt-kpi-grid" style={{ marginBottom: 16 }}>
          <Card size="small" className="qt-kpi-card qt-kpi-teal">
            <Statistic
              title="Vòng quay tồn kho"
              value={vq ? `${vq.vongQuay.toFixed(2)} vòng` : '0,00 vòng'}
              className="so-tien"
              valueStyle={{ color: '#0d9488', fontWeight: 700 }}
            />
          </Card>
          <Card size="small" className="qt-kpi-card qt-kpi-navy">
            <Statistic
              title="Số ngày tồn kho bình quân"
              value={
                vq?.soNgayTonKho !== null && vq?.soNgayTonKho !== undefined
                  ? `${vq.soNgayTonKho.toFixed(1)} ngày`
                  : '—'
              }
              className="so-tien"
              valueStyle={{ color: '#0b1628', fontWeight: 700 }}
            />
          </Card>
          <Card size="small" className="qt-kpi-card">
            <Statistic
              title="Giá vốn hàng bán (COGS)"
              value={dinhDangTienVnd(vq?.giaVonHangBan ?? 0)}
              className="so-tien"
            />
          </Card>
          <Card size="small" className="qt-kpi-card">
            <Statistic
              title="Giá trị tồn bình quân"
              value={dinhDangTienVnd(vq?.giaTriTonBinhQuan ?? 0)}
              className="so-tien"
            />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Đầu kỳ: {dinhDangTienVnd(vq?.giaTriTonDauKy ?? 0)} · Cuối kỳ:{' '}
              {dinhDangTienVnd(vq?.giaTriTonCuoiKy ?? 0)}
            </Typography.Text>
          </Card>
        </div>

        <Row gutter={[16, 16]}>
          <Col xs={24} xl={12}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
              Vòng quay tồn kho theo nhóm hàng
            </Typography.Text>
            {theoNhomVq.length === 0 ? (
              <Empty description="Chưa có dữ liệu tồn kho theo nhóm hàng trong kỳ" />
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={theoNhomVq.map((item) => ({
                    ...item,
                    tenNgan: rutGonTen(item.tenNhom, 16),
                  }))}
                  margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="tenNgan" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <RechartsTooltip
                    formatter={(value, name) => {
                      const num = Number(value ?? 0);
                      if (name === 'vongQuay') return [`${num.toFixed(2)} vòng`, 'Vòng quay'];
                      return [dinhDangTienVnd(num), String(name)];
                    }}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.tenNhom
                        ? `Nhóm: ${payload[0].payload.tenNhom}`
                        : ''
                    }
                  />
                  <Legend
                    formatter={(val) => (val === 'vongQuay' ? 'Vòng quay tồn kho (vòng)' : val)}
                  />
                  <Bar dataKey="vongQuay" fill="#0d9488" radius={[6, 6, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </Col>

          <Col xs={24} xl={12}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
              Chi tiết vòng quay theo sản phẩm (top giá trị tồn &amp; COGS)
            </Typography.Text>
            <Table
              size="small"
              rowKey="hangHoaId"
              dataSource={theoSpVq}
              pagination={{ pageSize: 6, showSizeChanger: false }}
              scroll={{ x: 640 }}
              locale={{ emptyText: 'Chưa có dữ liệu sản phẩm trong kỳ' }}
              columns={[
                { title: 'Mã', dataIndex: 'maHang', key: 'maHang', width: 92 },
                {
                  title: 'Sản phẩm',
                  dataIndex: 'tenHang',
                  key: 'tenHang',
                  ellipsis: true,
                },
                {
                  title: 'COGS',
                  dataIndex: 'giaVonHangBan',
                  key: 'giaVonHangBan',
                  align: 'right',
                  width: 115,
                  render: (v: number) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                },
                {
                  title: 'Tồn BQ',
                  dataIndex: 'giaTriTonBinhQuan',
                  key: 'giaTriTonBinhQuan',
                  align: 'right',
                  width: 115,
                  render: (v: number) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                },
                {
                  title: 'Vòng quay',
                  dataIndex: 'vongQuay',
                  key: 'vongQuay',
                  align: 'right',
                  width: 92,
                  render: (v: number) => (
                    <Tag color={v >= 2 ? 'green' : v >= 0.5 ? 'blue' : 'orange'}>
                      {v.toFixed(2)}
                    </Tag>
                  ),
                },
                {
                  title: 'Ngày tồn',
                  dataIndex: 'soNgayTonKho',
                  key: 'soNgayTonKho',
                  align: 'right',
                  width: 88,
                  render: (v: number | null) => (
                    <span className="so-tien">{v !== null ? `${v.toFixed(1)} ng` : '—'}</span>
                  ),
                },
              ]}
            />
          </Col>
        </Row>
      </Card>

      {/* Báo cáo 9: Chênh lệch & Hao hụt kiểm kê */}
      <Card
        className="qt-chart-card"
        title="Chênh lệch & Hao hụt kiểm kê"
        extra={
          <Tag color={(kk?.tyLeHaoHutPhanTram ?? 0) > 2 ? 'red' : 'geekblue'}>
            Tỷ lệ hao hụt: {(kk?.tyLeHaoHutPhanTram ?? 0).toFixed(2)}%
          </Tag>
        }
        loading={loading}
      >
        {(kk?.tongDotKiemKe ?? 0) === 0 ? (
          <Alert
            type="info"
            showIcon
            message="Chưa có đợt kiểm kê nào hoàn tất trong khoảng thời gian đã chọn."
          />
        ) : (
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <div className="qt-kpi-grid" style={{ marginBottom: 0 }}>
              <Card size="small" className="qt-kpi-card">
                <Statistic
                  title="Số đợt kiểm kê"
                  value={kk?.tongDotKiemKe ?? 0}
                  className="so-tien"
                />
              </Card>
              <Card size="small" className="qt-kpi-card">
                <Statistic
                  title="Giá trị thừa"
                  value={dinhDangTienVnd(kk?.giaTriThua ?? 0)}
                  className="so-tien"
                  valueStyle={{ color: '#0d9488' }}
                />
              </Card>
              <Card size="small" className="qt-kpi-card qt-kpi-danger">
                <Statistic
                  title="Giá trị thiếu (hao hụt)"
                  value={dinhDangTienVnd(kk?.giaTriThieu ?? 0)}
                  className="so-tien"
                  valueStyle={{ color: '#dc2626', fontWeight: 700 }}
                />
              </Card>
              <Card size="small" className="qt-kpi-card qt-kpi-amber">
                <Statistic
                  title="Chênh lệch ròng (Thừa - Thiếu)"
                  value={dinhDangTienVnd(kk?.giaTriChenhLechRong ?? 0)}
                  className="so-tien"
                  valueStyle={{
                    color: (kk?.giaTriChenhLechRong ?? 0) < 0 ? '#dc2626' : '#0d9488',
                    fontWeight: 700,
                  }}
                />
              </Card>
            </div>

            <Row gutter={[16, 16]}>
              <Col xs={24} xl={13}>
                <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
                  Giá trị thừa / thiếu &amp; tỷ lệ hao hụt theo đợt kiểm kê
                </Typography.Text>
                <ResponsiveContainer width="100%" height={280}>
                  <ComposedChart
                    data={theoDotKk.map((d) => ({
                      ...d,
                      nhanDot: d.maPhieu,
                    }))}
                    margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="nhanDot" tick={{ fontSize: 12 }} />
                    <YAxis
                      yAxisId="left"
                      tickFormatter={dinhDangTrucTien}
                      tick={{ fontSize: 12 }}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      unit="%"
                      tick={{ fontSize: 12 }}
                    />
                    <RechartsTooltip
                      formatter={(value, name) => {
                        const num = Number(value ?? 0);
                        if (name === 'giaTriThua') return [dinhDangTienVnd(num), 'Giá trị thừa'];
                        if (name === 'giaTriThieu') return [dinhDangTienVnd(num), 'Giá trị thiếu'];
                        if (name === 'tyLeHaoHutPhanTram')
                          return [`${num.toFixed(2)}%`, 'Tỷ lệ hao hụt'];
                        return [String(value), String(name)];
                      }}
                    />
                    <Legend
                      formatter={(val) => {
                        if (val === 'giaTriThua') return 'Giá trị thừa (đ)';
                        if (val === 'giaTriThieu') return 'Giá trị thiếu (đ)';
                        if (val === 'tyLeHaoHutPhanTram') return 'Tỷ lệ hao hụt (%)';
                        return val;
                      }}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="giaTriThua"
                      fill="#0d9488"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={28}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="giaTriThieu"
                      fill="#dc2626"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={28}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="tyLeHaoHutPhanTram"
                      stroke="#d97706"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </Col>

              <Col xs={24} xl={11}>
                <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
                  Tổng hợp hao hụt theo nhóm hàng
                </Typography.Text>
                <Table
                  size="small"
                  rowKey="nhomHangId"
                  dataSource={theoNhomKk}
                  pagination={{ pageSize: 5, showSizeChanger: false }}
                  scroll={{ x: 460 }}
                  locale={{ emptyText: 'Chưa có dữ liệu nhóm hàng' }}
                  columns={[
                    { title: 'Nhóm hàng', dataIndex: 'tenNhom', key: 'tenNhom' },
                    {
                      title: 'Số đợt',
                      dataIndex: 'soDot',
                      key: 'soDot',
                      align: 'right',
                      width: 68,
                    },
                    {
                      title: 'Giá trị thiếu',
                      dataIndex: 'giaTriThieu',
                      key: 'giaTriThieu',
                      align: 'right',
                      render: (v: number) => (
                        <span className="so-tien" style={{ color: v > 0 ? '#dc2626' : undefined }}>
                          {dinhDangTienVnd(v)}
                        </span>
                      ),
                    },
                    {
                      title: 'Tỷ lệ hao hụt',
                      dataIndex: 'tyLeHaoHutPhanTram',
                      key: 'tyLeHaoHutPhanTram',
                      align: 'right',
                      width: 112,
                      render: (v: number) => (
                        <Tag color={v > 2 ? 'red' : v > 0.5 ? 'orange' : 'green'}>
                          {v.toFixed(2)}%
                        </Tag>
                      ),
                    },
                  ]}
                />
              </Col>
            </Row>

            <Table
              size="small"
              rowKey="phieuId"
              dataSource={theoDotKk}
              pagination={{ pageSize: 8, showSizeChanger: false }}
              scroll={{ x: 820 }}
              columns={[
                { title: 'Mã phiếu', dataIndex: 'maPhieu', key: 'maPhieu', width: 130 },
                {
                  title: 'Ngày kiểm kê',
                  dataIndex: 'ngayKiemKe',
                  key: 'ngayKiemKe',
                  width: 115,
                  render: (v: string) => dinhDangNgayVn(v),
                },
                { title: 'Nhóm hàng', dataIndex: 'tenNhom', key: 'tenNhom' },
                {
                  title: 'Trạng thái',
                  dataIndex: 'trangThai',
                  key: 'trangThai',
                  width: 120,
                  render: (v: string) => {
                    const nhan = layNhanTrangThai(v);
                    return <Tag color={nhan.mau}>{nhan.nhan}</Tag>;
                  },
                },
                {
                  title: 'SL sổ sách',
                  dataIndex: 'slSoSach',
                  key: 'slSoSach',
                  align: 'right',
                  render: (v: number) => <span className="so-tien">{dinhDangSoLuong(v)}</span>,
                },
                {
                  title: 'SL thực tế',
                  dataIndex: 'slThucTe',
                  key: 'slThucTe',
                  align: 'right',
                  render: (v: number) => <span className="so-tien">{dinhDangSoLuong(v)}</span>,
                },
                {
                  title: 'Chênh lệch SL',
                  dataIndex: 'chenhLechSl',
                  key: 'chenhLechSl',
                  align: 'right',
                  render: (v: number) => (
                    <span
                      className="so-tien"
                      style={{ color: v < 0 ? '#dc2626' : v > 0 ? '#0d9488' : undefined }}
                    >
                      {v > 0 ? `+${dinhDangSoLuong(v)}` : dinhDangSoLuong(v)}
                    </span>
                  ),
                },
                {
                  title: 'Chênh lệch ròng',
                  dataIndex: 'giaTriChenhLechRong',
                  key: 'giaTriChenhLechRong',
                  align: 'right',
                  render: (v: number) => (
                    <span
                      className="so-tien"
                      style={{
                        fontWeight: 600,
                        color: v < 0 ? '#dc2626' : v > 0 ? '#0d9488' : undefined,
                      }}
                    >
                      {dinhDangTienVnd(v)}
                    </span>
                  ),
                },
                {
                  title: 'Tỷ lệ hao hụt',
                  dataIndex: 'tyLeHaoHutPhanTram',
                  key: 'tyLeHaoHutPhanTram',
                  align: 'right',
                  render: (v: number) => (
                    <Tag color={v > 2 ? 'red' : v > 0.5 ? 'orange' : 'green'}>
                      {v.toFixed(2)}%
                    </Tag>
                  ),
                },
              ]}
            />
          </Space>
        )}
      </Card>
    </Space>
  );
};

