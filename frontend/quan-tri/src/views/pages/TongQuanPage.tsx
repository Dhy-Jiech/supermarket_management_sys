import React, { useState } from 'react';
import { DownloadOutlined, ReloadOutlined } from '@ant-design/icons';
import { layNhanTrangThai } from '@sieuthi/shared';
import { Alert, Button, Card, DatePicker, Space, Statistic, Table, Tag, Typography } from 'antd';
import { dinhDangTienVnd } from '../../models/utils/dinhDang';
import { useTongQuanQueries } from '../../viewmodels/useQuanTriQueries';

export const TongQuanPage: React.FC = () => {
  const [khoangNgay, setKhoangNgay] = useState<[string?, string?]>([]);
  const { doanhThu, kho, hangBan, taiChinh, xuatBaoCao } = useTongQuanQueries(
    khoangNgay[0],
    khoangNgay[1],
  );

  const dtData = (doanhThu.data || {}) as Record<string, unknown>;
  const tongHop = (dtData.tongHop || {}) as Record<string, unknown>;
  const khoData = (kho.data || {}) as Record<string, unknown>;
  const hangBanData = (hangBan.data || {}) as Record<string, unknown>;
  const tcData = (taiChinh.data || {}) as Record<string, unknown>;
  const congNoTc = (tcData.congNoNhaCungCap || {}) as Record<string, unknown>;

  const topHang = Array.isArray(hangBanData.danhSach)
    ? (hangBanData.danhSach as Record<string, unknown>[])
    : [];

  const dangTai = doanhThu.isLoading || kho.isLoading;
  const loiMsg =
    (doanhThu.error as Error | null)?.message ||
    (kho.error as Error | null)?.message ||
    (hangBan.error as Error | null)?.message ||
    (taiChinh.error as Error | null)?.message ||
    null;

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Tổng quan & Báo cáo điều hành
        </Typography.Title>
        <Space wrap>
          <DatePicker.RangePicker
            format="DD/MM/YYYY"
            onChange={(dates) => {
              if (!dates || !dates[0] || !dates[1]) {
                setKhoangNgay([]);
              } else {
                setKhoangNgay([
                  dates[0].format('YYYY-MM-DD'),
                  dates[1].format('YYYY-MM-DD'),
                ]);
              }
            }}
          />
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              void doanhThu.refetch();
              void kho.refetch();
              void hangBan.refetch();
              void taiChinh.refetch();
            }}
          >
            Làm mới
          </Button>
          <Button
            icon={<DownloadOutlined />}
            onClick={() => void xuatBaoCao('doanh-thu', 'xlsx')}
          >
            Xuất Excel
          </Button>
          <Button
            icon={<DownloadOutlined />}
            onClick={() => void xuatBaoCao('doanh-thu', 'pdf')}
          >
            Xuất PDF
          </Button>
        </Space>
      </div>

      {loiMsg && (
        <Alert
          type="warning"
          showIcon
          message={`Không thể tải đầy đủ dữ liệu báo cáo: ${loiMsg}`}
          style={{ marginBottom: 16 }}
        />
      )}

      <div className="qt-kpi-grid">
        <Card loading={dangTai}>
          <Statistic
            title="Doanh thu thuần"
            value={dinhDangTienVnd(Number(tongHop.doanhThuThuan ?? 0))}
            className="so-tien"
          />
        </Card>
        <Card loading={dangTai}>
          <Statistic
            title="Lợi nhuận gộp"
            value={dinhDangTienVnd(Number(tongHop.loiNhuanGop ?? 0))}
            className="so-tien"
            valueStyle={{ color: '#0d7a5f' }}
          />
        </Card>
        <Card loading={dangTai}>
          <Statistic
            title="Giá trị tồn kho"
            value={dinhDangTienVnd(Number(khoData.tongGiaTriTon ?? 0))}
            className="so-tien"
          />
        </Card>
        <Card loading={dangTai}>
          <Statistic
            title="Lô cận hạn / Hàng dưới định mức"
            value={`${Number(khoData.soLoCanDateHoacHetHan ?? 0)} / ${Number(khoData.soHangDuoiDinhMuc ?? 0)}`}
            valueStyle={{ color: '#d97706' }}
          />
        </Card>
        <Card loading={taiChinh.isLoading}>
          <Statistic
            title="Công nợ nhà cung cấp"
            value={dinhDangTienVnd(Number(congNoTc.tongDuNoHienTai ?? 0))}
            className="so-tien"
          />
        </Card>
      </div>

      <Card title="Mặt hàng bán chạy" loading={hangBan.isLoading}>
        <Table
          size="small"
          rowKey={(r, idx) => String(r.hangHoaId || r.maHang || idx)}
          dataSource={topHang}
          pagination={{ pageSize: 10 }}
          locale={{ emptyText: 'Chưa có dữ liệu bán hàng trong kỳ' }}
          columns={[
            { title: 'Mã hàng', dataIndex: 'maHang', key: 'maHang', width: 120 },
            { title: 'Tên hàng hóa', dataIndex: 'tenHang', key: 'tenHang' },
            { title: 'Đơn vị', dataIndex: 'donViCoSo', key: 'donViCoSo', width: 90 },
            {
              title: 'SL bán',
              dataIndex: 'soLuongBan',
              key: 'soLuongBan',
              align: 'right',
              render: (v) => <span className="so-tien">{Number(v ?? 0).toLocaleString('vi-VN')}</span>,
            },
            {
              title: 'Doanh thu',
              dataIndex: 'doanhThu',
              key: 'doanhThu',
              align: 'right',
              render: (v) => <span className="so-tien">{dinhDangTienVnd(Number(v ?? 0))}</span>,
            },
            {
              title: 'Lợi nhuận gộp',
              dataIndex: 'loiNhuanGop',
              key: 'loiNhuanGop',
              align: 'right',
              render: (v) => (
                <Tag color={Number(v ?? 0) >= 0 ? layNhanTrangThai('HOAT_DONG').mau : 'red'}>
                  {dinhDangTienVnd(Number(v ?? 0))}
                </Tag>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
};
