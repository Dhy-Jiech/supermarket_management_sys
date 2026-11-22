import React, { useMemo } from 'react';
import {
  layNhanTrangThai,
  type BaoCaoBienDongGiaNhap,
  type BaoCaoNhapHangNcc,
} from '@sieuthi/shared';
import {
  Alert,
  Card,
  Col,
  Empty,
  InputNumber,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HangHoaQt } from '../../../models/types';
import { dinhDangNgayGioVn, dinhDangTienVnd } from '../../../models/utils/dinhDang';

interface TabNhapHangNccProps {
  nhapHang?: BaoCaoNhapHangNcc;
  loadingNhapHang: boolean;
  bienDongGia?: BaoCaoBienDongGiaNhap;
  loadingBienDongGia: boolean;
  danhSachHangHoa: HangHoaQt[];
  hangHoaIdChon?: string;
  donViIdChon?: string;
  soNgayGiaoChuan: number;
  onDoiHangHoa: (id?: string) => void;
  onDoiDonVi: (id?: string) => void;
  onDoiSoNgayGiaoChuan: (soNgay: number) => void;
}

const MAU_LINE_NCC = ['#0d9488', '#1d4ed8', '#d97706', '#dc2626', '#0891b2', '#475569'];

function dinhDangTrucTien(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}tr`;
  if (Math.abs(v) >= 1_000) return `${Math.round(v / 1_000)}k`;
  return String(v);
}

export const TabNhapHangNcc: React.FC<TabNhapHangNccProps> = ({
  nhapHang,
  loadingNhapHang,
  bienDongGia,
  loadingBienDongGia,
  danhSachHangHoa,
  hangHoaIdChon,
  donViIdChon,
  soNgayGiaoChuan,
  onDoiHangHoa,
  onDoiDonVi,
  onDoiSoNgayGiaoChuan,
}) => {
  const tongQuanPo = nhapHang?.tongQuanPo;
  const xuHuongPo = nhapHang?.xuHuongPoTheoKy || [];
  const hieuSuatNcc = nhapHang?.hieuSuatNcc || [];

  const nccSoSanh = bienDongGia?.danhSachNcc || [];
  const duLieuLineGia = useMemo(() => {
    return (bienDongGia?.chuoiThoiGian || []).map((d) => ({
      ngay: d.ngay,
      ...d.giaTheoNcc,
    }));
  }, [bienDongGia?.chuoiThoiGian]);

  const donViOptions = (bienDongGia?.hangHoa?.donViList || []).map((dv) => ({
    label: `${dv.tenDv} (×${dv.heSoQuyDoi})`,
    value: dv.id,
  }));

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {/* 5. Số lượng và giá trị đơn nhập (PO) theo kỳ */}
      <div className="qt-kpi-grid">
        <Card className="qt-kpi-card" loading={loadingNhapHang}>
          <Statistic
            title="Tổng số đơn đặt hàng (PO)"
            value={tongQuanPo?.tongSoDon ?? 0}
            suffix="đơn"
            className="so-tien"
          />
        </Card>
        <Card className="qt-kpi-card" loading={loadingNhapHang}>
          <Statistic
            title="Tổng giá trị đơn nhập (PO)"
            value={dinhDangTienVnd(tongQuanPo?.tongGiaTriPo ?? 0)}
            className="so-tien"
            valueStyle={{ color: '#0d9488' }}
          />
        </Card>
        <Card className="qt-kpi-card" loading={loadingNhapHang}>
          <Statistic
            title="Giá trị trung bình / đơn PO"
            value={dinhDangTienVnd(tongQuanPo?.giaTriTrungBinhDon ?? 0)}
            className="so-tien"
            valueStyle={{ color: '#0b4f6c' }}
          />
        </Card>
        <Card className="qt-kpi-card" loading={loadingNhapHang}>
          <div style={{ fontSize: 13, color: '#64748b', marginBottom: 8 }}>
            Phân bổ trạng thái PO
          </div>
          <Space wrap size={[4, 6]}>
            {(tongQuanPo?.theoTrangThai || []).length === 0 ? (
              <Typography.Text type="secondary">Chưa có đơn PO</Typography.Text>
            ) : (
              (tongQuanPo?.theoTrangThai || []).map((st) => {
                const nhan = layNhanTrangThai(st.trangThai);
                return (
                  <Tag key={st.trangThai} color={nhan.mau}>
                    {nhan.nhan}: <strong>{st.soDon}</strong>
                  </Tag>
                );
              })
            )}
          </Space>
        </Card>
      </div>

      <Card
        title="Biểu đồ số lượng & tổng giá trị đơn nhập (PO) theo kỳ"
        loading={loadingNhapHang}
        className="qt-chart-card"
      >
        {xuHuongPo.length === 0 ? (
          <Empty description="Không có đơn đặt hàng (PO) trong kỳ đã chọn" />
        ) : (
          <div style={{ width: '100%', height: 290 }}>
            <ResponsiveContainer>
              <ComposedChart data={xuHuongPo}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="ky" tick={{ fontSize: 12 }} />
                <YAxis
                  yAxisId="left"
                  tickFormatter={dinhDangTrucTien}
                  tick={{ fontSize: 12 }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  allowDecimals={false}
                  tick={{ fontSize: 12 }}
                />
                <RechartsTooltip
                  formatter={(value, name) => {
                    const nhan = String(name ?? '');
                    return [
                      nhan === 'Tổng giá trị PO'
                        ? dinhDangTienVnd(Number(value ?? 0))
                        : `${Number(value ?? 0)} đơn`,
                      nhan,
                    ];
                  }}
                />
                <Legend />
                <Bar
                  yAxisId="left"
                  dataKey="tongGiaTriPo"
                  name="Tổng giá trị PO"
                  fill="#0d9488"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={42}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="soDonPo"
                  name="Số lượng đơn PO"
                  stroke="#1d4ed8"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* 6. Biến động giá nhập theo thời gian & so sánh giữa các NCC */}
      <Card
        title="Biến động giá nhập theo thời gian & so sánh giữa các nhà cung cấp"
        loading={loadingBienDongGia}
        className="qt-chart-card"
        extra={
          <Space wrap>
            <Select
              showSearch
              allowClear
              placeholder="Chọn sản phẩm để so sánh giá nhập..."
              style={{ width: 280 }}
              optionFilterProp="label"
              value={hangHoaIdChon || bienDongGia?.hangHoa?.id}
              onChange={(val) => {
                onDoiHangHoa(val);
                onDoiDonVi(undefined);
              }}
              options={danhSachHangHoa.map((hh) => ({
                label: `${hh.maHang} — ${hh.tenHang}`,
                value: hh.id,
              }))}
            />
            {donViOptions.length > 0 && (
              <Select
                style={{ width: 170 }}
                value={donViIdChon || bienDongGia?.donViDangChon?.id}
                onChange={onDoiDonVi}
                options={donViOptions}
              />
            )}
          </Space>
        }
      >
        {!bienDongGia?.hangHoa ? (
          <Empty description="Chưa có dữ liệu lịch sử nhập hàng để so sánh giá" />
        ) : (
          <Row gutter={[16, 16]}>
            <Col xs={24} xl={15}>
              {duLieuLineGia.length === 0 ? (
                <Empty description="Sản phẩm này chưa phát sinh phiếu nhập trong kỳ đã chọn" />
              ) : (
                <div style={{ width: '100%', height: 290 }}>
                  <ResponsiveContainer>
                    <LineChart data={duLieuLineGia}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="ngay" tick={{ fontSize: 12 }} />
                      <YAxis tickFormatter={dinhDangTrucTien} tick={{ fontSize: 12 }} />
                      <RechartsTooltip
                        formatter={(value, name) => [
                          dinhDangTienVnd(Number(value ?? 0)),
                          String(name ?? ''),
                        ]}
                      />
                      <Legend />
                      {nccSoSanh
                        .filter((n) => n.soLanNhap > 0)
                        .map((n, idx) => (
                          <Line
                            key={n.nccId}
                            type="monotone"
                            dataKey={n.nccId}
                            name={n.tenNcc}
                            stroke={MAU_LINE_NCC[idx % MAU_LINE_NCC.length]}
                            strokeWidth={2.5}
                            dot={{ r: 4 }}
                            connectNulls
                          />
                        ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Col>

            <Col xs={24} xl={9}>
              <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
                So sánh giá theo ĐVT: {bienDongGia.donViDangChon?.tenDv || bienDongGia.hangHoa.donViCoSo}
              </Typography.Text>
              <Table
                size="small"
                rowKey="nccId"
                pagination={false}
                dataSource={nccSoSanh}
                locale={{ emptyText: 'Chưa có NCC nào cung cấp sản phẩm này' }}
                columns={[
                  { title: 'Nhà cung cấp', dataIndex: 'tenNcc', key: 'tenNcc', ellipsis: true },
                  {
                    title: 'Số lần nhập',
                    dataIndex: 'soLanNhap',
                    key: 'soLanNhap',
                    align: 'right',
                    width: 100,
                    render: (v: number) => <span className="so-tien">{v}</span>,
                  },
                  {
                    title: 'Giá nhập gần nhất',
                    dataIndex: 'giaNhapGanNhat',
                    key: 'giaNhapGanNhat',
                    align: 'right',
                    render: (v: number | null) => (
                      <span className="so-tien" style={{ fontWeight: 700, color: '#0d9488' }}>
                        {v != null ? dinhDangTienVnd(v) : 'Chưa nhập giá'}
                      </span>
                    ),
                  },
                ]}
              />

              {(bienDongGia.lichSuChiTiet || []).length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    Lịch sử phiếu nhập gần nhất ({bienDongGia.lichSuChiTiet.length} lượt):
                  </Typography.Text>
                  <Table
                    size="small"
                    rowKey={(r, i) => `${r.maPhieu}-${i}`}
                    pagination={{ pageSize: 4 }}
                    dataSource={bienDongGia.lichSuChiTiet}
                    style={{ marginTop: 6 }}
                    columns={[
                      {
                        title: 'Ngày nhận',
                        dataIndex: 'ngayNhan',
                        key: 'ngayNhan',
                        render: (v: string) => dinhDangNgayGioVn(v).slice(0, 10),
                      },
                      { title: 'NCC', dataIndex: 'tenNcc', key: 'tenNcc', ellipsis: true },
                      {
                        title: 'Giá nhập',
                        dataIndex: 'giaNhapTheoDvt',
                        key: 'giaNhapTheoDvt',
                        align: 'right',
                        render: (v: number) => (
                          <span className="so-tien">{dinhDangTienVnd(v)}</span>
                        ),
                      },
                    ]}
                  />
                </div>
              )}
            </Col>
          </Row>
        )}
      </Card>

      {/* 7. Hiệu suất giao hàng của Nhà cung cấp */}
      <Card
        title="Hiệu suất giao hàng của nhà cung cấp"
        loading={loadingNhapHang}
        className="qt-chart-card"
        extra={
          <Space>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Ngưỡng giao đúng hạn (ngày):
            </Typography.Text>
            <InputNumber
              min={1}
              max={30}
              size="small"
              value={soNgayGiaoChuan}
              onChange={(v) => onDoiSoNgayGiaoChuan(Number(v) || 3)}
              style={{ width: 70 }}
            />
          </Space>
        }
      >
        {nhapHang?.ghiChuCongThucDungHan && (
          <Alert
            type="info"
            showIcon
            message={nhapHang.ghiChuCongThucDungHan}
            style={{ marginBottom: 14 }}
          />
        )}

        {hieuSuatNcc.length === 0 ? (
          <Empty description="Chưa có phiếu nhận hàng nào trong kỳ để đánh giá NCC" />
        ) : (
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer>
                <BarChart data={hieuSuatNcc}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="tenNcc" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                  <RechartsTooltip
                    formatter={(value, name) => [
                      `${Number(value ?? 0)}%`,
                      String(name ?? ''),
                    ]}
                  />
                  <Legend />
                  <Bar
                    dataKey="tyLeDungHanPhanTram"
                    name="Giao đúng hạn (%)"
                    fill="#0d9488"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="tyLeGiaoDuPhanTram"
                    name="Giao đủ số lượng (%)"
                    fill="#1d4ed8"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="tyLeHangLoiPhanTram"
                    name="Tỷ lệ hàng lỗi / trả (%)"
                    fill="#dc2626"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <Table
              size="small"
              rowKey="nccId"
              dataSource={hieuSuatNcc}
              pagination={{ pageSize: 10 }}
              scroll={{ x: 760 }}
              columns={[
                { title: 'Mã NCC', dataIndex: 'maNcc', key: 'maNcc', width: 110 },
                { title: 'Nhà cung cấp', dataIndex: 'tenNcc', key: 'tenNcc' },
                {
                  title: 'Số phiếu nhận',
                  dataIndex: 'tongPhieuNhan',
                  key: 'tongPhieuNhan',
                  align: 'right',
                  width: 110,
                  render: (v: number) => <span className="so-tien">{v}</span>,
                },
                {
                  title: 'Đúng hạn',
                  dataIndex: 'tyLeDungHanPhanTram',
                  key: 'tyLeDungHanPhanTram',
                  align: 'right',
                  width: 110,
                  render: (v: number) => (
                    <Tag color={v >= 85 ? 'green' : v >= 60 ? 'orange' : 'red'} className="so-tien">
                      {v}%
                    </Tag>
                  ),
                },
                {
                  title: 'Giao đủ SL',
                  dataIndex: 'tyLeGiaoDuPhanTram',
                  key: 'tyLeGiaoDuPhanTram',
                  align: 'right',
                  width: 110,
                  render: (v: number) => (
                    <Tag color={v >= 95 ? 'green' : v >= 80 ? 'orange' : 'red'} className="so-tien">
                      {v}%
                    </Tag>
                  ),
                },
                {
                  title: 'Hàng lỗi / trả',
                  dataIndex: 'tyLeHangLoiPhanTram',
                  key: 'tyLeHangLoiPhanTram',
                  align: 'right',
                  width: 120,
                  render: (v: number, r) => (
                    <Tag color={v <= 2 ? 'green' : v <= 8 ? 'orange' : 'red'} className="so-tien">
                      {v}% ({r.tongSlLoiVaTra})
                    </Tag>
                  ),
                },
                {
                  title: 'Giá trị nhập đạt',
                  dataIndex: 'tongGiaTriNhap',
                  key: 'tongGiaTriNhap',
                  align: 'right',
                  width: 145,
                  render: (v: number) => (
                    <span className="so-tien" style={{ fontWeight: 600 }}>
                      {dinhDangTienVnd(v)}
                    </span>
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
