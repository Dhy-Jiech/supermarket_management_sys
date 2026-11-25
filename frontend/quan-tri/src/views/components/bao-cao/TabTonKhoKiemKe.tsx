import React from 'react';
import { layNhanTrangThai, type BaoCaoTonKhoKiemKe } from '@sieuthi/shared';
import {
  Alert,
  Card,
  Col,
  Empty,
  Row,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import { Info } from 'lucide-react';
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
import { useChuDeQuanTri } from '../../../viewmodels/useChuDeQuanTri';
import { STROKE_WIDTH_CHUAN } from '../BieuTuong';
import { TheKpiBento } from './TheKpiBento';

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

interface TooltipVongQuayProps {
  active?: boolean;
  payload?: Array<{
    payload?: {
      tenNhom?: string;
      vongQuay?: number;
      soNgayTonKho?: number | null;
      giaVonHangBan?: number;
      giaTriTonBinhQuan?: number;
    };
  }>;
  laToi: boolean;
}

const TooltipVongQuayNhom: React.FC<TooltipVongQuayProps> = ({ active, payload, laToi }) => {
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
        maxWidth: 300,
        whiteSpace: 'normal',
        wordBreak: 'break-word',
        lineHeight: 1.45,
        fontSize: 12.5,
      }}
    >
      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>{item.tenNhom}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
        <span style={{ opacity: 0.8 }}>Vòng quay:</span>
        <strong className="so-tien">{Number(item.vongQuay ?? 0).toFixed(2)} vòng</strong>
      </div>
      {item.soNgayTonKho !== undefined && item.soNgayTonKho !== null && (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
          <span style={{ opacity: 0.8 }}>Số ngày tồn BQ:</span>
          <strong className="so-tien">{Number(item.soNgayTonKho).toFixed(1)} ngày</strong>
        </div>
      )}
      {item.giaVonHangBan !== undefined && (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
          <span style={{ opacity: 0.8 }}>Giá vốn (COGS):</span>
          <strong className="so-tien">{dinhDangTienVnd(Number(item.giaVonHangBan))}</strong>
        </div>
      )}
      {item.giaTriTonBinhQuan !== undefined && (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
          <span style={{ opacity: 0.8 }}>Tồn bình quân:</span>
          <strong className="so-tien">{dinhDangTienVnd(Number(item.giaTriTonBinhQuan))}</strong>
        </div>
      )}
    </div>
  );
};

export const TabTonKhoKiemKe: React.FC<TabTonKhoKiemKeProps> = ({ data, loading }) => {
  const { laToi } = useChuDeQuanTri();
  const mauNhan = laToi ? '#7ED957' : '#59C94A';
  const mauThan = laToi ? '#1E6F52' : '#0D3B2E';
  const mauXam = laToi ? '#8A9A91' : '#9CA3AF';
  const mauLuoi = laToi ? '#23322B' : '#E5E7EB';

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
        className="qt-bento-card"
        title={
          <Space size={6}>
            <span>Vòng quay tồn kho &amp; Số ngày tồn kho bình quân</span>
            <Tooltip
              title={
                vq?.congThucGiaiThich ||
                'Vòng quay = Giá vốn hàng bán / Tồn bình quân; Số ngày tồn = Số ngày trong kỳ / Vòng quay'
              }
            >
              <Info
                size={15}
                strokeWidth={STROKE_WIDTH_CHUAN}
                style={{ color: 'var(--ds-accent)', cursor: 'help' }}
              />
            </Tooltip>
          </Space>
        }
        extra={vq && <Tag color="green">Kỳ phân tích: {vq.soNgayTrongKy} ngày</Tag>}
        loading={loading}
      >
        <div className="qt-bento-kpi-grid" style={{ marginBottom: 18 }}>
          <TheKpiBento
            tieuDe="Vòng quay tồn kho"
            giaTri={vq ? `${vq.vongQuay.toFixed(2)} vòng` : '0,00 vòng'}
            moTaPhu="COGS / Tồn kho bình quân"
            nhanManh="chinh"
          />
          <TheKpiBento
            tieuDe="Số ngày tồn kho bình quân"
            giaTri={
              vq?.soNgayTonKho !== null && vq?.soNgayTonKho !== undefined
                ? `${vq.soNgayTonKho.toFixed(1)} ngày`
                : '—'
            }
            moTaPhu="Thời gian luân chuyển 1 vòng"
          />
          <TheKpiBento
            tieuDe="Giá vốn hàng bán (COGS)"
            giaTri={dinhDangTienVnd(vq?.giaVonHangBan ?? 0)}
            moTaPhu="Tính từ phân bổ lô FEFO"
          />
          <TheKpiBento
            tieuDe="Giá trị tồn bình quân"
            giaTri={dinhDangTienVnd(vq?.giaTriTonBinhQuan ?? 0)}
            moTaPhu={`Đầu kỳ ${dinhDangTienVnd(vq?.giaTriTonDauKy ?? 0)} · Cuối kỳ ${dinhDangTienVnd(vq?.giaTriTonCuoiKy ?? 0)}`}
          />
        </div>

        <Row gutter={[20, 16]} align="stretch">
          <Col xs={24} xl={10} style={{ display: 'flex' }}>
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                padding: 16,
                borderRadius: 14,
                border: '1px solid var(--ds-border)',
                background: 'var(--ds-surface)',
              }}
            >
              <Typography.Text strong style={{ display: 'block', marginBottom: 12 }}>
                Vòng quay tồn kho theo nhóm hàng
              </Typography.Text>
              {theoNhomVq.length === 0 ? (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Empty description="Chưa có dữ liệu tồn kho theo nhóm hàng trong kỳ" />
                </div>
              ) : (
                <div style={{ flex: 1, width: '100%', minHeight: 340 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={theoNhomVq.map((item) => ({
                        ...item,
                        tenNgan: rutGonTen(item.tenNhom, 16),
                      }))}
                      margin={{ top: 8, right: 12, left: -8, bottom: 24 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={mauLuoi} vertical={false} />
                      <XAxis
                        dataKey="tenNgan"
                        interval={0}
                        angle={theoNhomVq.length > 4 ? -18 : 0}
                        textAnchor={theoNhomVq.length > 4 ? 'end' : 'middle'}
                        height={theoNhomVq.length > 4 ? 54 : 30}
                        tick={{ fontSize: 11.5, fill: laToi ? '#D1DDD6' : '#374151' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis tick={{ fontSize: 12, fill: mauXam }} axisLine={false} tickLine={false} />
                      <RechartsTooltip
                        cursor={{ fill: laToi ? 'rgba(126, 217, 87, 0.08)' : 'rgba(13, 59, 46, 0.05)' }}
                        content={<TooltipVongQuayNhom laToi={laToi} />}
                      />
                      <Legend
                        formatter={(val) => (val === 'vongQuay' ? 'Vòng quay tồn kho (vòng)' : val)}
                      />
                      <Bar dataKey="vongQuay" fill={mauNhan} radius={[8, 8, 0, 0]} maxBarSize={42} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </Col>

          <Col xs={24} xl={14} style={{ display: 'flex' }}>
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                minWidth: 0,
                padding: 16,
                borderRadius: 14,
                border: '1px solid var(--ds-border)',
                background: 'var(--ds-surface)',
              }}
            >
              <Typography.Text strong style={{ display: 'block', marginBottom: 12 }}>
                Chi tiết vòng quay theo sản phẩm (top giá trị tồn &amp; COGS)
              </Typography.Text>
              <Table
                size="small"
                rowKey="hangHoaId"
                dataSource={theoSpVq}
                pagination={{ pageSize: 6, showSizeChanger: false }}
                locale={{ emptyText: 'Chưa có dữ liệu sản phẩm trong kỳ' }}
                columns={[
                  {
                    title: 'Mã',
                    dataIndex: 'maHang',
                    key: 'maHang',
                    width: 112,
                    render: (v: string) => (
                      <span style={{ whiteSpace: 'nowrap', fontFamily: 'monospace', fontSize: 12 }}>
                        {v}
                      </span>
                    ),
                  },
                  {
                    title: 'Sản phẩm',
                    dataIndex: 'tenHang',
                    key: 'tenHang',
                    ellipsis: { showTitle: false },
                    render: (ten: string) => (
                      <Tooltip title={ten} placement="topLeft">
                        <span style={{ fontWeight: 500 }}>{ten}</span>
                      </Tooltip>
                    ),
                  },
                  {
                    title: 'COGS',
                    dataIndex: 'giaVonHangBan',
                    key: 'giaVonHangBan',
                    align: 'right',
                    width: 102,
                    render: (v: number) => (
                      <span className="so-tien" style={{ whiteSpace: 'nowrap' }}>
                        {dinhDangTienVnd(v)}
                      </span>
                    ),
                  },
                  {
                    title: 'Tồn BQ',
                    dataIndex: 'giaTriTonBinhQuan',
                    key: 'giaTriTonBinhQuan',
                    align: 'right',
                    width: 102,
                    render: (v: number) => (
                      <span className="so-tien" style={{ whiteSpace: 'nowrap' }}>
                        {dinhDangTienVnd(v)}
                      </span>
                    ),
                  },
                  {
                    title: 'Vòng quay',
                    dataIndex: 'vongQuay',
                    key: 'vongQuay',
                    align: 'right',
                    width: 84,
                    render: (v: number) => (
                      <Tag color={v >= 2 ? 'green' : v >= 0.5 ? 'blue' : 'orange'} style={{ marginInlineEnd: 0 }}>
                        {v.toFixed(2)}
                      </Tag>
                    ),
                  },
                  {
                    title: 'Ngày tồn',
                    dataIndex: 'soNgayTonKho',
                    key: 'soNgayTonKho',
                    align: 'right',
                    width: 82,
                    render: (v: number | null) => (
                      <span className="so-tien" style={{ whiteSpace: 'nowrap' }}>
                        {v !== null ? `${v.toFixed(1)} ng` : '—'}
                      </span>
                    ),
                  },
                ]}
              />
            </div>
          </Col>
        </Row>
      </Card>

      {/* Báo cáo 9: Chênh lệch & Hao hụt kiểm kê */}
      <Card
        className="qt-bento-card"
        title="Chênh lệch & Hao hụt kiểm kê"
        extra={
          <Tag color={(kk?.tyLeHaoHutPhanTram ?? 0) > 2 ? 'red' : 'blue'}>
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
            <div className="qt-bento-kpi-grid" style={{ marginBottom: 0 }}>
              <TheKpiBento
                tieuDe="Số đợt kiểm kê"
                giaTri={`${kk?.tongDotKiemKe ?? 0} đợt`}
                moTaPhu="Đã thực hiện trong kỳ"
              />
              <TheKpiBento
                tieuDe="Giá trị thừa"
                giaTri={dinhDangTienVnd(kk?.giaTriThua ?? 0)}
                moTaPhu="Chênh lệch dương"
                nhanManh="chinh"
              />
              <TheKpiBento
                tieuDe="Giá trị thiếu (hao hụt)"
                giaTri={dinhDangTienVnd(kk?.giaTriThieu ?? 0)}
                moTaPhu={`Tỷ lệ ${(kk?.tyLeHaoHutPhanTram ?? 0).toFixed(2)}%`}
                nhanManh={(kk?.giaTriThieu ?? 0) > 0 ? 'loi' : 'mac-dinh'}
              />
              <TheKpiBento
                tieuDe="Chênh lệch ròng (Thừa - Thiếu)"
                giaTri={dinhDangTienVnd(kk?.giaTriChenhLechRong ?? 0)}
                moTaPhu="Ảnh hưởng trực tiếp giá trị tồn"
                nhanManh={(kk?.giaTriChenhLechRong ?? 0) < 0 ? 'loi' : 'chinh'}
              />
            </div>

            <Row gutter={[20, 16]}>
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
                    <CartesianGrid strokeDasharray="3 3" stroke={mauLuoi} vertical={false} />
                    <XAxis dataKey="nhanDot" tick={{ fontSize: 12, fill: mauXam }} axisLine={false} tickLine={false} />
                    <YAxis
                      yAxisId="left"
                      tickFormatter={dinhDangTrucTien}
                      tick={{ fontSize: 12, fill: mauXam }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      unit="%"
                      tick={{ fontSize: 12, fill: mauXam }}
                      axisLine={false}
                      tickLine={false}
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
                      fill={mauNhan}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="giaTriThieu"
                      fill={mauThan}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="tyLeHaoHutPhanTram"
                      stroke={mauXam}
                      strokeWidth={2.25}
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
                    { title: 'Số đợt', dataIndex: 'soDot', key: 'soDot', align: 'right', width: 68 },
                    {
                      title: 'Giá trị thiếu',
                      dataIndex: 'giaTriThieu',
                      key: 'giaTriThieu',
                      align: 'right',
                      render: (v: number) => (
                        <span className="so-tien" style={{ color: v > 0 ? 'var(--ds-danger)' : undefined }}>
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
                      style={{ color: v < 0 ? 'var(--ds-danger)' : v > 0 ? 'var(--ds-accent)' : undefined }}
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
                        color: v < 0 ? 'var(--ds-danger)' : v > 0 ? 'var(--ds-accent)' : undefined,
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
