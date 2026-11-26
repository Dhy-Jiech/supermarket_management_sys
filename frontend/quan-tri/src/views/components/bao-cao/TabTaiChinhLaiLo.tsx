import React, { useMemo, useState } from 'react';
import {
  layNhanTrangThai,
  type BaoCaoTaiChinhLaiLo,
  type KhoanThatThoatTaiChinhItem,
  type LoaiKhoanThatThoatTaiChinh,
} from '@sieuthi/shared';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  Row,
  Segmented,
  Space,
  Table,
  Tag,
} from 'antd';
import { ArrowUpRight } from 'lucide-react';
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
import { dinhDangNgayGioVn, dinhDangTienVnd } from '../../../models/utils/dinhDang';
import { useChuDeQuanTri } from '../../../viewmodels/useChuDeQuanTri';
import type { MucMenu } from '../../KhungQuanTriView';
import { STROKE_WIDTH_CHUAN } from '../BieuTuong';
import { TheKpiBento } from './TheKpiBento';

interface TabTaiChinhLaiLoProps {
  data?: BaoCaoTaiChinhLaiLo;
  loading: boolean;
  onChuyenMuc?: (muc: MucMenu) => void;
}

function dinhDangTrucTien(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}tr`;
  if (Math.abs(v) >= 1_000) return `${Math.round(v / 1_000)}k`;
  return String(v);
}

const NHAN_LOAI_THAT_THOAT: Record<
  LoaiKhoanThatThoatTaiChinh,
  { nhan: string; mau: string }
> = {
  THIEU_QUY_CA: { nhan: 'Thiếu quỹ kết ca', mau: 'red' },
  THUA_QUY_CA: { nhan: 'Thừa quỹ (đối soát)', mau: 'orange' },
  HUY_HANG: { nhan: 'Hủy hàng hỏng / hết hạn', mau: 'volcano' },
  HAO_HUT_KIEM_KE: { nhan: 'Kiểm kê thiếu kho', mau: 'gold' },
};

const NHAN_DICH_DIEU_HUONG: Record<
  KhoanThatThoatTaiChinhItem['dichDieuHuong'],
  string
> = {
  'ca-hoa-don': 'Xem Ca làm việc',
  'kho-can-date': 'Xem Phiếu hủy',
  'kiem-ke': 'Xem Kiểm kê',
};

export const TabTaiChinhLaiLo: React.FC<TabTaiChinhLaiLoProps> = ({
  data,
  loading,
  onChuyenMuc,
}) => {
  const { laToi } = useChuDeQuanTri();
  const mauNhan = laToi ? '#7ED957' : '#59C94A';
  const mauThan = laToi ? '#1E6F52' : '#0D3B2E';
  const mauXam = laToi ? '#8A9A91' : '#9CA3AF';
  const mauXamNhat = laToi ? '#2E4037' : '#D1D5DB';
  const mauLuoi = laToi ? '#23322B' : '#E5E7EB';
  const mauDo = laToi ? '#F87171' : '#DC2626';

  const [boLocThatThoat, setBoLocThatThoat] = useState<'TAT_CA' | 'QUY_CA' | 'HAO_HUT_KHO'>(
    'TAT_CA',
  );

  const th = data?.tongHop;
  const xuHuong = data?.xuHuongTheoNgay || [];
  const dsThatThoat = data?.danhSachKhoanThatThoat || [];
  const tongGiamTru = (th?.tongChietKhauVaVoucher ?? 0) + (th?.tongHoanTra ?? 0);
  const tongThatThoat = th?.tongThatThoat ?? 0;
  const thatThoatQuy = th?.thatThoatQuyKetCa ?? 0;
  const tongHaoHutKho = th?.tongHaoHutKho ?? 0;
  const lnTuBanHang =
    th?.loiNhuanTuBanHang ?? (th?.doanhThuThuan ?? 0) - (th?.giaVonHangBan ?? 0);

  const dsThatThoatLoc = useMemo(() => {
    if (boLocThatThoat === 'QUY_CA') {
      return dsThatThoat.filter(
        (x) => x.loai === 'THIEU_QUY_CA' || x.loai === 'THUA_QUY_CA',
      );
    }
    if (boLocThatThoat === 'HAO_HUT_KHO') {
      return dsThatThoat.filter(
        (x) => x.loai === 'HUY_HANG' || x.loai === 'HAO_HUT_KIEM_KE',
      );
    }
    return dsThatThoat;
  }, [dsThatThoat, boLocThatThoat]);

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {th?.chuThichCongThuc && (
        <Alert
          type="info"
          showIcon
          message="Công thức tính Lợi nhuận thực tế & Thất thoát (P&L)"
          description={th.chuThichCongThuc}
          style={{ borderRadius: 16 }}
        />
      )}

      {/* 5 KPI Bento trọng yếu */}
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
          tieuDe="Tổng thất thoát (Quỹ & Kho)"
          giaTri={tongThatThoat > 0 ? `-${dinhDangTienVnd(tongThatThoat)}` : '0 đ'}
          moTaPhu={`Quỹ ca: -${dinhDangTienVnd(thatThoatQuy)} · Kho: -${dinhDangTienVnd(tongHaoHutKho)}`}
          loading={loading}
          nhanManh={tongThatThoat > 0 ? 'loi' : 'mac-dinh'}
        />
        <TheKpiBento
          tieuDe="Lợi nhuận ròng thực tế"
          giaTri={dinhDangTienVnd(th?.loiNhuanRong ?? 0)}
          moTaPhu={`Biên LN ròng ${(th?.bienLoiNhuanRongPhanTram ?? 0).toFixed(2)}% · Trước thất thoát ${dinhDangTienVnd(lnTuBanHang)}`}
          loading={loading}
          nhanManh={(th?.loiNhuanRong ?? 0) >= 0 ? 'chinh' : 'loi'}
        />
      </div>

      {/* Biểu đồ xu hướng + Bảng Bóc tách kết quả kinh doanh P&L */}
      <Row gutter={[16, 16]} align="stretch">
        <Col xs={24} xl={15} style={{ display: 'flex' }}>
          <Card
            className="qt-bento-card"
            title="Doanh thu thuần, Giá vốn, Thất thoát & Lợi nhuận ròng theo ngày"
            loading={loading}
            style={{ width: '100%', height: '100%' }}
          >
            {xuHuong.length === 0 ? (
              <Empty description="Chưa có dữ liệu doanh thu - lợi nhuận trong khoảng thời gian đã chọn" />
            ) : (
              <ResponsiveContainer width="100%" height={360}>
                <ComposedChart data={xuHuong} margin={{ top: 10, right: 16, left: 4, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={mauLuoi} vertical={false} />
                  <XAxis
                    dataKey="ngay"
                    tick={{ fontSize: 12, fill: mauXam }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={dinhDangTrucTien}
                    tick={{ fontSize: 12, fill: mauXam }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <RechartsTooltip
                    formatter={(value, name) => {
                      const num = Number(value ?? 0);
                      const nhanMap: Record<string, string> = {
                        doanhThuThuan: 'Doanh thu thuần',
                        giaVonHangBan: 'Giá vốn (COGS)',
                        tongThatThoat: 'Thất thoát (Quỹ & Kho)',
                        loiNhuanGop: 'Lợi nhuận gộp',
                        loiNhuanRong: 'Lợi nhuận ròng thực tế',
                      };
                      return [dinhDangTienVnd(num), nhanMap[String(name)] || String(name)];
                    }}
                  />
                  <Legend
                    formatter={(val) => {
                      const nhanMap: Record<string, string> = {
                        doanhThuThuan: 'Doanh thu thuần',
                        giaVonHangBan: 'Giá vốn (COGS)',
                        tongThatThoat: 'Thất thoát (Quỹ & Kho)',
                        loiNhuanGop: 'Lợi nhuận gộp',
                        loiNhuanRong: 'Lợi nhuận ròng thực tế',
                      };
                      return nhanMap[val] || val;
                    }}
                  />
                  <Bar
                    dataKey="doanhThuThuan"
                    fill={mauThan}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={24}
                  />
                  <Bar
                    dataKey="giaVonHangBan"
                    fill={mauXamNhat}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={24}
                  />
                  <Bar
                    dataKey="tongThatThoat"
                    fill={mauDo}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={18}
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

        <Col xs={24} xl={9} style={{ display: 'flex' }}>
          <Card
            className="qt-bento-card"
            title="Bóc tách kết quả kinh doanh (P&L)"
            loading={loading}
            style={{ width: '100%', height: '100%' }}
          >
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
              <Descriptions.Item label="7. Lợi nhuận từ bán hàng (4 - 5)">
                <span className="so-tien" style={{ fontWeight: 700 }}>
                  {dinhDangTienVnd(lnTuBanHang)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item
                label={
                  <div>
                    <div>8. Thất thoát quỹ kết ca ({th?.soCaThieuQuy ?? 0} ca)</div>
                    {thatThoatQuy > 0 && (
                      <div style={{ fontSize: 11.5, color: 'var(--ds-text-secondary)' }}>
                        Đã xác nhận: -{dinhDangTienVnd(th?.thatThoatQuyDaXacNhan ?? 0)} · Chờ xử lý:{' '}
                        -{dinhDangTienVnd(th?.thatThoatQuyChoXuLy ?? 0)}
                      </div>
                    )}
                    {(th?.tienThuaQuyDoiSoat ?? 0) > 0 && (
                      <div style={{ fontSize: 11.5, color: '#D97706' }}>
                        Thừa quỹ đối soát ({th?.soCaThuaQuy ?? 0} ca): +
                        {dinhDangTienVnd(th?.tienThuaQuyDoiSoat ?? 0)} (không cộng vào LN)
                      </div>
                    )}
                  </div>
                }
              >
                <span
                  className="so-tien"
                  style={{
                    fontWeight: 700,
                    color: thatThoatQuy > 0 ? 'var(--ds-danger)' : 'var(--ds-text-secondary)',
                  }}
                >
                  {thatThoatQuy > 0 ? `-${dinhDangTienVnd(thatThoatQuy)}` : '0 đ'}
                </span>
              </Descriptions.Item>
              <Descriptions.Item
                label={
                  <div>
                    <div>9. Hao hụt hủy hàng &amp; kiểm kê kho</div>
                    {tongHaoHutKho > 0 && (
                      <div style={{ fontSize: 11.5, color: 'var(--ds-text-secondary)' }}>
                        Hủy hàng: -{dinhDangTienVnd(th?.chiPhiHuyHang ?? 0)} · Kiểm kê thiếu: -
                        {dinhDangTienVnd(th?.haoHutKiemKe ?? 0)}
                      </div>
                    )}
                  </div>
                }
              >
                <span
                  className="so-tien"
                  style={{
                    fontWeight: 700,
                    color: tongHaoHutKho > 0 ? 'var(--ds-danger)' : 'var(--ds-text-secondary)',
                  }}
                >
                  {tongHaoHutKho > 0 ? `-${dinhDangTienVnd(tongHaoHutKho)}` : '0 đ'}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="10. Lợi nhuận ròng thực tế (7 - 8 - 9)">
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

      {/* Bảng chi tiết các khoản thất thoát quỹ ca & hao hụt kho trong kỳ */}
      <Card
        className="qt-bento-card"
        title={`Chi tiết các khoản chênh lệch quỹ ca & hao hụt kho trong kỳ (${dsThatThoatLoc.length})`}
        extra={
          <Segmented
            size="small"
            value={boLocThatThoat}
            onChange={(v) => setBoLocThatThoat(v as 'TAT_CA' | 'QUY_CA' | 'HAO_HUT_KHO')}
            options={[
              { label: `Tất cả (${dsThatThoat.length})`, value: 'TAT_CA' },
              {
                label: `Quỹ kết ca (${dsThatThoat.filter((x) => x.loai === 'THIEU_QUY_CA' || x.loai === 'THUA_QUY_CA').length})`,
                value: 'QUY_CA',
              },
              {
                label: `Hao hụt kho (${dsThatThoat.filter((x) => x.loai === 'HUY_HANG' || x.loai === 'HAO_HUT_KIEM_KE').length})`,
                value: 'HAO_HUT_KHO',
              },
            ]}
          />
        }
        loading={loading}
      >
        <Table
          size="small"
          rowKey="id"
          dataSource={dsThatThoatLoc}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          scroll={{ x: 920 }}
          locale={{
            emptyText: 'Không phát sinh khoản thiếu quỹ ca hay hao hụt kho nào trong kỳ này',
          }}
          columns={[
            {
              title: 'Mã ca / Chứng từ',
              dataIndex: 'maChungTu',
              key: 'maChungTu',
              width: 155,
              render: (v: string) => <strong style={{ whiteSpace: 'nowrap' }}>{v}</strong>,
            },
            {
              title: 'Phân loại',
              dataIndex: 'loai',
              key: 'loai',
              width: 175,
              render: (loai: LoaiKhoanThatThoatTaiChinh) => {
                const cfg = NHAN_LOAI_THAT_THOAT[loai] ?? { nhan: loai, mau: 'default' };
                return <Tag color={cfg.mau}>{cfg.nhan}</Tag>;
              },
            },
            {
              title: 'Thời gian',
              dataIndex: 'thoiGian',
              key: 'thoiGian',
              width: 155,
              render: (v: string) => <span style={{ whiteSpace: 'nowrap' }}>{dinhDangNgayGioVn(v)}</span>,
            },
            {
              title: 'Nhân sự',
              dataIndex: 'nhanSu',
              key: 'nhanSu',
              width: 145,
            },
            {
              title: 'Số tiền',
              dataIndex: 'soTien',
              key: 'soTien',
              width: 145,
              align: 'right',
              render: (soTien: number, r: KhoanThatThoatTaiChinhItem) => (
                <span
                  className="so-tien"
                  style={{
                    fontWeight: 700,
                    color: r.tinhVaoThatThoat ? 'var(--ds-danger)' : '#D97706',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {r.tinhVaoThatThoat ? `-${dinhDangTienVnd(soTien)}` : `+${dinhDangTienVnd(soTien)}`}
                </span>
              ),
            },
            {
              title: 'Trạng thái',
              dataIndex: 'trangThai',
              key: 'trangThai',
              width: 165,
              render: (st: string) => {
                const tt = layNhanTrangThai(st);
                return <Tag color={tt.mau}>{tt.nhan}</Tag>;
              },
            },
            {
              title: 'Lý do / Ghi chú đối soát',
              dataIndex: 'lyDo',
              key: 'lyDo',
            },
            ...(onChuyenMuc
              ? [
                  {
                    title: 'Thao tác',
                    key: 'thaoTac',
                    width: 145,
                    align: 'right' as const,
                    render: (_: unknown, r: KhoanThatThoatTaiChinhItem) => (
                      <Button
                        size="small"
                        type="link"
                        icon={<ArrowUpRight size={14} strokeWidth={STROKE_WIDTH_CHUAN} />}
                        onClick={() => onChuyenMuc(r.dichDieuHuong)}
                      >
                        {NHAN_DICH_DIEU_HUONG[r.dichDieuHuong]}
                      </Button>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </Card>

      {/* Bảng chi tiết theo ngày */}
      <Card className="qt-bento-card" title="Bảng chi tiết Lãi / Lỗ & Thất thoát theo ngày" loading={loading}>
        <Table
          size="small"
          rowKey="ngay"
          dataSource={xuHuong}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          scroll={{ x: 960 }}
          locale={{ emptyText: 'Chưa có phát sinh bán hàng hoặc thất thoát trong kỳ' }}
          columns={[
            { title: 'Ngày', dataIndex: 'ngay', key: 'ngay', width: 115 },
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
              title: 'LN từ bán hàng',
              dataIndex: 'loiNhuanTuBanHang',
              key: 'loiNhuanTuBanHang',
              align: 'right',
              render: (v: number) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
            },
            {
              title: 'Thất thoát quỹ ca',
              dataIndex: 'thatThoatQuyKetCa',
              key: 'thatThoatQuyKetCa',
              align: 'right',
              render: (v: number) => (
                <span className="so-tien" style={{ color: v > 0 ? 'var(--ds-danger)' : undefined }}>
                  {v > 0 ? `-${dinhDangTienVnd(v)}` : '0 đ'}
                </span>
              ),
            },
            {
              title: 'Hao hụt kho',
              dataIndex: 'haoHutKho',
              key: 'haoHutKho',
              align: 'right',
              render: (v: number) => (
                <span className="so-tien" style={{ color: v > 0 ? 'var(--ds-danger)' : undefined }}>
                  {v > 0 ? `-${dinhDangTienVnd(v)}` : '0 đ'}
                </span>
              ),
            },
            {
              title: 'Lợi nhuận ròng thực tế',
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
