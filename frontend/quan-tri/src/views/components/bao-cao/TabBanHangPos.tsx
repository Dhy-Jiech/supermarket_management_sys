import React, { useMemo } from 'react';
import type { BaoCaoBanHangHieuSuat } from '@sieuthi/shared';
import {
  Card,
  Col,
  Empty,
  Row,
  Segmented,
  Select,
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

interface TabBanHangPosProps {
  data?: BaoCaoBanHangHieuSuat;
  loading: boolean;
  top: number;
  tieuChiTop: 'soLuong' | 'doanhThu';
  onDoiTop: (top: number) => void;
  onDoiTieuChiTop: (tieuChi: 'soLuong' | 'doanhThu') => void;
}

const MAU_PTTT = ['#0d9488', '#1d4ed8', '#d97706', '#6366f1'];

function dinhDangTrucTien(v: number): string {
  if (Math.abs(v) >= 1_000_000) {
    return `${(v / 1_000_000).toFixed(1)}tr`;
  }
  if (Math.abs(v) >= 1_000) {
    return `${Math.round(v / 1_000)}k`;
  }
  return String(v);
}

function rutGonTen(ten: string, max = 22): string {
  return ten.length > max ? `${ten.slice(0, max - 1)}…` : ten;
}

export const TabBanHangPos: React.FC<TabBanHangPosProps> = ({
  data,
  loading,
  top,
  tieuChiTop,
  onDoiTop,
  onDoiTieuChiTop,
}) => {
  const chiSo = data?.chiSoHoaDon;
  const xuHuong = data?.xuHuongTheoNgay || [];
  const pttt = data?.theoPhuongThuc || [];
  const khungGio = data?.theoKhungGio || [];
  const thuTuan = data?.theoThuTrongTuan || [];
  const heatmap = data?.heatmapThuGio || [];

  // Khung giờ hiển thị trên Heatmap: 06:00 -> 22:00 (và mở rộng nếu có giao dịch ngoài khung)
  const { cacGioHienThi, maxHeat } = useMemo(() => {
    let minG = 6;
    let maxG = 22;
    let maxVal = 0;
    for (const o of heatmap) {
      if (o.doanhThu > maxVal) maxVal = o.doanhThu;
      if (o.doanhThu > 0) {
        if (o.gio < minG) minG = o.gio;
        if (o.gio > maxG) maxG = o.gio;
      }
    }
    const dsGio: number[] = [];
    for (let g = minG; g <= maxG; g++) dsGio.push(g);
    return { cacGioHienThi: dsGio, maxHeat: maxVal };
  }, [heatmap]);

  const heatmapTraCuu = useMemo(() => {
    const map = new Map<string, { doanhThu: number; soHoaDon: number }>();
    for (const o of heatmap) {
      map.set(`${o.thu}-${o.gio}`, {
        doanhThu: o.doanhThu,
        soHoaDon: o.soHoaDon,
      });
    }
    return map;
  }, [heatmap]);

  const layMauOHeatmap = (val: number): { bg: string; color: string } => {
    if (val <= 0 || maxHeat <= 0) {
      return { bg: '#f1f5f9', color: '#94a3b8' };
    }
    const ratio = val / maxHeat;
    if (ratio >= 0.8) return { bg: '#0b4f6c', color: '#ffffff' };
    if (ratio >= 0.55) return { bg: '#0d9488', color: '#ffffff' };
    if (ratio >= 0.3) return { bg: '#5eead4', color: '#0f172a' };
    return { bg: '#ccfbf1', color: '#0f172a' };
  };

  const duLieuPtttCoGiaTri = pttt.filter((p) => p.tongTien > 0);
  const topChay = data?.topBanChay || [];
  const topCham = data?.topBanCham || [];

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
      render: (ten: string, r: { maHang: string; donViCoSo: string }) => (
        <div>
          <div style={{ fontWeight: 600 }}>{ten}</div>
          <Typography.Text type="secondary" style={{ fontSize: 11 }}>
            {r.maHang} · {r.donViCoSo}
          </Typography.Text>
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
        <Tag color={v >= 0 ? 'cyan' : 'red'} className="so-tien">
          {dinhDangTienVnd(v)}
        </Tag>
      ),
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {/* 1. KPI Chỉ số Hóa đơn */}
      <div className="qt-kpi-grid">
        <Card className="qt-kpi-card" loading={loading}>
          <Statistic
            title="Số hóa đơn hoàn thành"
            value={chiSo?.soHoaDon ?? 0}
            suffix="đơn"
            className="so-tien"
          />
        </Card>
        <Card className="qt-kpi-card" loading={loading}>
          <Statistic
            title="Doanh thu thuần"
            value={dinhDangTienVnd(chiSo?.doanhThuThuan ?? 0)}
            className="so-tien"
            valueStyle={{ color: '#0d9488' }}
          />
        </Card>
        <Card className="qt-kpi-card" loading={loading}>
          <Statistic
            title="Giá trị TB / hóa đơn (AOV)"
            value={dinhDangTienVnd(chiSo?.aov ?? 0)}
            className="so-tien"
            valueStyle={{ color: '#0b4f6c' }}
          />
        </Card>
        <Card className="qt-kpi-card" loading={loading}>
          <Statistic
            title="Số mặt hàng TB / hóa đơn (UPT)"
            value={(chiSo?.upt ?? 0).toLocaleString('vi-VN')}
            suffix="SP/đơn"
            className="so-tien"
          />
        </Card>
      </div>

      {/* Biểu đồ Xu hướng Hóa đơn (AOV & Số đơn) + Donut Phương thức thanh toán */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={15}>
          <Card
            title="Xu hướng hóa đơn, AOV & UPT theo ngày"
            loading={loading}
            className="qt-chart-card"
          >
            {xuHuong.length === 0 ? (
              <Empty description="Không có giao dịch bán hàng trong kỳ đã chọn" />
            ) : (
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <ComposedChart data={xuHuong}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="ngay" tick={{ fontSize: 12 }} />
                    <YAxis
                      yAxisId="left"
                      tick={{ fontSize: 12 }}
                      allowDecimals={false}
                      label={{
                        value: 'Đơn / UPT',
                        angle: -90,
                        position: 'insideLeft',
                        style: { fontSize: 11, fill: '#64748b' },
                      }}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tickFormatter={dinhDangTrucTien}
                      tick={{ fontSize: 12 }}
                    />
                    <RechartsTooltip
                      formatter={(value, name) => {
                        const num = Number(value ?? 0);
                        const nhan = String(name ?? '');
                        if (nhan === 'AOV (VNĐ/đơn)') {
                          return [dinhDangTienVnd(num), nhan];
                        }
                        if (nhan === 'UPT (SP/đơn)') {
                          return [`${num.toLocaleString('vi-VN')} SP`, nhan];
                        }
                        return [`${num.toLocaleString('vi-VN')} đơn`, nhan];
                      }}
                    />
                    <Legend />
                    <Bar
                      yAxisId="left"
                      dataKey="soHoaDon"
                      name="Số hóa đơn"
                      fill="#0d9488"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={36}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="aov"
                      name="AOV (VNĐ/đơn)"
                      stroke="#1d4ed8"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="upt"
                      name="UPT (SP/đơn)"
                      stroke="#d97706"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={{ r: 3 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={9}>
          <Card
            title="Doanh thu theo phương thức thanh toán"
            loading={loading}
            className="qt-chart-card"
          >
            {duLieuPtttCoGiaTri.length === 0 ? (
              <Empty description="Chưa có thanh toán trong kỳ" />
            ) : (
              <div>
                <div style={{ width: '100%', height: 215 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={duLieuPtttCoGiaTri}
                        dataKey="tongTien"
                        nameKey="tenPhuongThuc"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={84}
                        paddingAngle={3}
                      >
                        {duLieuPtttCoGiaTri.map((entry, idx) => (
                          <Cell
                            key={entry.phuongThuc}
                            fill={MAU_PTTT[idx % MAU_PTTT.length]}
                          />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        formatter={(value, _name, props) => {
                          const p = props?.payload as { tyTrongPhanTram?: number; tenPhuongThuc?: string } | undefined;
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
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                  {pttt.map((item, idx) => (
                    <div
                      key={item.phuongThuc}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '6px 10px',
                        background: '#f8fafc',
                        borderRadius: 6,
                        borderLeft: `4px solid ${MAU_PTTT[idx % MAU_PTTT.length]}`,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>
                          {item.tenPhuongThuc}
                        </div>
                        <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                          {item.soGiaoDich.toLocaleString('vi-VN')} giao dịch
                        </Typography.Text>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div className="so-tien" style={{ fontWeight: 700 }}>
                          {dinhDangTienVnd(item.tongTien)}
                        </div>
                        <Tag color="cyan" style={{ marginInlineEnd: 0 }}>
                          {item.tyTrongPhanTram}%
                        </Tag>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </Col>
      </Row>

      {/* 3. Doanh thu theo Khung giờ & Ngày trong tuần (Heatmap Thứ × Khung giờ + Biểu đồ cột) */}
      <Card
        title="Doanh thu theo khung giờ & ngày trong tuần (Nhận diện cao điểm)"
        loading={loading}
        className="qt-chart-card"
        extra={
          <Space wrap>
            {data?.gioCaoDiem && (
              <Tag color="cyan">
                Giờ cao điểm: <strong>{data.gioCaoDiem.nhanGio}</strong> (
                {dinhDangTienVnd(data.gioCaoDiem.doanhThu)})
              </Tag>
            )}
            {data?.ngayCaoDiem && (
              <Tag color="blue">
                Ngày cao điểm: <strong>{data.ngayCaoDiem.tenThu}</strong> (
                {dinhDangTienVnd(data.ngayCaoDiem.doanhThu)})
              </Tag>
            )}
          </Space>
        }
      >
        <Row gutter={[16, 16]}>
          <Col xs={24} xl={14}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
              Bản đồ nhiệt Thứ × Khung giờ (di chuột để xem doanh thu & số đơn)
            </Typography.Text>
            <div style={{ overflowX: 'auto' }}>
              <table className="qt-heatmap-table">
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', minWidth: 74 }}>Thứ / Giờ</th>
                    {cacGioHienThi.map((g) => (
                      <th key={g}>{String(g).padStart(2, '0')}h</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {thuTuan.map((t) => (
                    <tr key={t.thu}>
                      <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {t.tenThu}
                      </td>
                      {cacGioHienThi.map((g) => {
                        const cell = heatmapTraCuu.get(`${t.thu}-${g}`) || {
                          doanhThu: 0,
                          soHoaDon: 0,
                        };
                        const mau = layMauOHeatmap(cell.doanhThu);
                        return (
                          <td key={g} style={{ padding: 2 }}>
                            <Tooltip
                              title={`${t.tenThu} · ${String(g).padStart(2, '0')}:00–${String(g).padStart(2, '0')}:59: ${dinhDangTienVnd(cell.doanhThu)} (${cell.soHoaDon} đơn)`}
                            >
                              <div
                                className="qt-heatmap-cell so-tien"
                                style={{
                                  backgroundColor: mau.bg,
                                  color: mau.color,
                                }}
                              >
                                {cell.soHoaDon > 0 ? cell.soHoaDon : ''}
                              </div>
                            </Tooltip>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Col>

          <Col xs={24} xl={10}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
              Doanh thu tổng hợp theo khung giờ trong ngày
            </Typography.Text>
            <div style={{ width: '100%', height: 245 }}>
              <ResponsiveContainer>
                <BarChart
                  data={khungGio.filter((g) =>
                    cacGioHienThi.includes(g.gio),
                  )}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="nhanGio" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={dinhDangTrucTien} tick={{ fontSize: 11 }} />
                  <RechartsTooltip
                    formatter={(value, _name, props) => {
                      const p = props?.payload as { soHoaDon?: number } | undefined;
                      return [
                        `${dinhDangTienVnd(Number(value ?? 0))} (${p?.soHoaDon ?? 0} đơn)`,
                        'Doanh thu',
                      ];
                    }}
                  />
                  <Bar
                    dataKey="doanhThu"
                    name="Doanh thu"
                    fill="#0d9488"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Col>
        </Row>
      </Card>

      {/* 4. Top N sản phẩm bán chạy & bán chậm */}
      <Card
        title="Top sản phẩm bán chạy nhất & bán chậm nhất"
        loading={loading}
        className="qt-chart-card"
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
        <Row gutter={[16, 16]}>
          <Col xs={24} xl={12}>
            <Typography.Text strong style={{ color: '#0d9488', display: 'block', marginBottom: 8 }}>
              Top {top} bán chạy nhất
            </Typography.Text>
            {topChay.length === 0 ? (
              <Empty description="Chưa có dữ liệu bán chạy" />
            ) : (
              <>
                <div style={{ width: '100%', height: Math.max(220, Math.min(topChay.length, 10) * 32) }}>
                  <ResponsiveContainer>
                    <BarChart
                      layout="vertical"
                      data={topChay.slice(0, 10).map((x) => ({
                        ...x,
                        tenNgan: rutGonTen(x.tenHang),
                      }))}
                      margin={{ left: 10, right: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        type="number"
                        tickFormatter={
                          tieuChiTop === 'doanhThu' ? dinhDangTrucTien : undefined
                        }
                        tick={{ fontSize: 11 }}
                      />
                      <YAxis
                        type="category"
                        dataKey="tenNgan"
                        width={140}
                        tick={{ fontSize: 11 }}
                      />
                      <RechartsTooltip
                        formatter={(value: unknown) => [
                          tieuChiTop === 'doanhThu'
                            ? dinhDangTienVnd(Number(value ?? 0))
                            : `${Number(value ?? 0).toLocaleString('vi-VN')} SP`,
                          tieuChiTop === 'doanhThu' ? 'Doanh thu' : 'Số lượng bán',
                        ]}
                      />
                      <Bar
                        dataKey={tieuChiTop === 'doanhThu' ? 'doanhThu' : 'soLuongBan'}
                        fill="#0d9488"
                        radius={[0, 4, 4, 0]}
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
            <Typography.Text strong style={{ color: '#d97706', display: 'block', marginBottom: 8 }}>
              Top {top} bán chậm nhất
            </Typography.Text>
            {topCham.length === 0 ? (
              <Empty description="Chưa có dữ liệu mặt hàng" />
            ) : (
              <>
                <div style={{ width: '100%', height: Math.max(220, Math.min(topCham.length, 10) * 32) }}>
                  <ResponsiveContainer>
                    <BarChart
                      layout="vertical"
                      data={topCham.slice(0, 10).map((x) => ({
                        ...x,
                        tenNgan: rutGonTen(x.tenHang),
                      }))}
                      margin={{ left: 10, right: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        type="number"
                        tickFormatter={
                          tieuChiTop === 'doanhThu' ? dinhDangTrucTien : undefined
                        }
                        tick={{ fontSize: 11 }}
                      />
                      <YAxis
                        type="category"
                        dataKey="tenNgan"
                        width={140}
                        tick={{ fontSize: 11 }}
                      />
                      <RechartsTooltip
                        formatter={(value: unknown) => [
                          tieuChiTop === 'doanhThu'
                            ? dinhDangTienVnd(Number(value ?? 0))
                            : `${Number(value ?? 0).toLocaleString('vi-VN')} SP`,
                          tieuChiTop === 'doanhThu' ? 'Doanh thu' : 'Số lượng bán',
                        ]}
                      />
                      <Bar
                        dataKey={tieuChiTop === 'doanhThu' ? 'doanhThu' : 'soLuongBan'}
                        fill="#d97706"
                        radius={[0, 4, 4, 0]}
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
