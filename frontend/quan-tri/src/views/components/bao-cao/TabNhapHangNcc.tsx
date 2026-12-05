import React, { useMemo } from 'react';
import {
  layNhanTrangThai,
  type BaoCaoBienDongGiaNhap,
  type BaoCaoNhapHangNcc,
} from '@sieuthi/shared';
import {
  Card,
  Col,
  Empty,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  Area,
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
import { useChuDeQuanTri } from '../../../viewmodels/useChuDeQuanTri';
import { TheKpiBento } from './TheKpiBento';

interface TabNhapHangNccProps {
  nhapHang?: BaoCaoNhapHangNcc;
  loadingNhapHang: boolean;
  bienDongGia?: BaoCaoBienDongGiaNhap;
  loadingBienDongGia: boolean;
  danhSachHangHoa: HangHoaQt[];
  hangHoaIdChon?: string;
  donViIdChon?: string;
  onDoiHangHoa: (id?: string) => void;
  onDoiDonVi: (id?: string) => void;
}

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
  onDoiHangHoa,
  onDoiDonVi,
}) => {
  const { laToi } = useChuDeQuanTri();
  const mauNhan = laToi ? '#7ED957' : '#649C1C';
  const mauThan = laToi ? '#1E6F52' : '#084824';
  const mauXam = laToi ? '#8A9A91' : '#9CA3AF';
  const mauLuoi = laToi ? '#23322B' : '#E5E7EB';
  const mauLineNcc = [mauThan, mauNhan, '#0D9488', mauXam, '#15803D'];

  const tongQuanPo = nhapHang?.tongQuanPo;
  const xuHuongPo = nhapHang?.xuHuongPoTheoKy || [];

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
      {/* 5. Bento KPI Số lượng và giá trị đơn nhập (PO) theo kỳ */}
      <div className="qt-bento-kpi-grid" style={{ marginBottom: 0 }}>
        <TheKpiBento
          tieuDe="Tổng số đơn đặt hàng (PO)"
          giaTri={`${tongQuanPo?.tongSoDon ?? 0} đơn`}
          moTaPhu="Không tính đơn đã hủy"
          loading={loadingNhapHang}
        />
        <TheKpiBento
          tieuDe="Tổng giá trị đơn nhập (PO)"
          giaTri={dinhDangTienVnd(tongQuanPo?.tongGiaTriPo ?? 0)}
          moTaPhu={`${xuHuongPo.length} ngày phát sinh đơn`}
          loading={loadingNhapHang}
          nhanManh="chinh"
        />
        <TheKpiBento
          tieuDe="Giá trị trung bình / đơn PO"
          giaTri={dinhDangTienVnd(tongQuanPo?.giaTriTrungBinhDon ?? 0)}
          moTaPhu="Bình quân mỗi phiếu đặt hàng"
          loading={loadingNhapHang}
        />
        <Card className="qt-bento-card qt-bento-kpi-card" loading={loadingNhapHang} bordered={false}>
          <div className="qt-bento-kpi-title" style={{ marginBottom: 10 }}>
            Phân bổ trạng thái PO
          </div>
          <Space wrap size={[6, 6]}>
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
        title="Số lượng & tổng giá trị đơn nhập (PO) theo kỳ"
        loading={loadingNhapHang}
        className="qt-bento-card"
      >
        {xuHuongPo.length === 0 ? (
          <Empty description="Không có đơn đặt hàng (PO) trong kỳ đã chọn" />
        ) : (
          <div style={{ width: '100%', height: 255 }}>
            <ResponsiveContainer>
              <ComposedChart data={xuHuongPo}>
                <defs>
                  <linearGradient id="gradGiaTriPo" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={mauThan} stopOpacity={laToi ? 0.42 : 0.28} />
                    <stop offset="95%" stopColor={mauThan} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={mauLuoi} vertical={false} />
                <XAxis dataKey="ky" tick={{ fontSize: 12, fill: mauXam }} axisLine={false} tickLine={false} />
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
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: mauXam }}
                  axisLine={false}
                  tickLine={false}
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
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="tongGiaTriPo"
                  name="Tổng giá trị PO"
                  stroke={mauThan}
                  strokeWidth={2.5}
                  fill="url(#gradGiaTriPo)"
                  activeDot={{ r: 5, fill: mauThan }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="soDonPo"
                  name="Số lượng đơn PO"
                  stroke={mauNhan}
                  strokeWidth={2.25}
                  strokeDasharray="5 3"
                  dot={{ r: 4, fill: mauNhan }}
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
        className="qt-bento-card"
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
          <Row gutter={[20, 16]}>
            <Col xs={24} xl={15}>
              {duLieuLineGia.length === 0 ? (
                <Empty description="Sản phẩm này chưa phát sinh phiếu nhập trong kỳ đã chọn" />
              ) : (
                <div style={{ width: '100%', height: 290 }}>
                  <ResponsiveContainer>
                    <LineChart data={duLieuLineGia}>
                      <CartesianGrid strokeDasharray="3 3" stroke={mauLuoi} vertical={false} />
                      <XAxis dataKey="ngay" tick={{ fontSize: 12, fill: mauXam }} axisLine={false} tickLine={false} />
                      <YAxis tickFormatter={dinhDangTrucTien} tick={{ fontSize: 12, fill: mauXam }} axisLine={false} tickLine={false} />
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
                            stroke={mauLineNcc[idx % mauLineNcc.length]}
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
                      <span className="so-tien" style={{ fontWeight: 700, color: 'var(--ds-accent)' }}>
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
    </Space>
  );
};
