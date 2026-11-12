import React from 'react';
import { DownloadOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Space, Statistic, Table, Typography } from 'antd';
import { dinhDangTienVnd } from '../../models/utils/dinhDang';
import { useTongQuanQueries } from '../../viewmodels/useQuanTriQueries';

export const TongQuanPage: React.FC = () => {
  const { doanhThu, kho, hangBan, taiChinh, xuatBaoCao } = useTongQuanQueries(true);

  const dtData = (doanhThu.data || {}) as Record<string, unknown>;
  const khoData = (kho.data || {}) as Record<string, unknown>;
  const tcData = (taiChinh.data || {}) as Record<string, unknown>;
  const hangBanData = (hangBan.data || {}) as Record<string, unknown>;

  const topHang = Array.isArray(hangBanData.topBanChay)
    ? (hangBanData.topBanChay as Record<string, unknown>[])
    : [];

  const dangTai = doanhThu.isLoading || kho.isLoading;
  const coLoi = doanhThu.isError || kho.isError;

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Tổng quan & Báo cáo điều hành (FR-BC-01..06)
        </Typography.Title>
        <Space wrap>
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

      {coLoi && (
        <Alert
          type="warning"
          showIcon
          message="Không thể tải đầy đủ dữ liệu báo cáo — vui lòng kiểm tra quyền xem báo cáo."
          style={{ marginBottom: 16 }}
        />
      )}

      <div className="qt-kpi-grid">
        <Card loading={dangTai}>
          <Statistic
            title="Doanh thu thuần"
            value={dinhDangTienVnd(Number(dtData.tongDoanhThu ?? dtData.doanhThuThuan ?? 0))}
            className="so-tien"
          />
        </Card>
        <Card loading={dangTai}>
          <Statistic
            title="Lợi nhuận gộp"
            value={dinhDangTienVnd(Number(tcData.loiNhuanGop ?? dtData.loiNhuanGop ?? 0))}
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
            title="Cảnh báo cận date / tồn thấp"
            value={Number(khoData.soCanhBaoChuaXem ?? khoData.soLoCanDate ?? 0)}
            valueStyle={{ color: '#d97706' }}
          />
        </Card>
      </div>

      <Card title="Hàng bán chạy (FR-BC-02)" loading={hangBan.isLoading}>
        <Table
          size="small"
          rowKey={(r, idx) => String(r.hangHoaId || r.maHang || idx)}
          dataSource={topHang}
          pagination={{ pageSize: 8 }}
          locale={{ emptyText: 'Chưa có dữ liệu bán hàng trong kỳ' }}
          columns={[
            { title: 'Mã hàng', dataIndex: 'maHang', key: 'maHang', width: 120 },
            { title: 'Tên hàng hóa', dataIndex: 'tenHang', key: 'tenHang' },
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
          ]}
        />
      </Card>
    </div>
  );
};

