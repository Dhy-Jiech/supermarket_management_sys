import React, { useState } from 'react';
import { PlayCircleOutlined, SyncOutlined } from '@ant-design/icons';
import { Button, Card, Descriptions, Input, Space, Tabs, Table, Tag, Typography } from 'antd';
import type { CauHinhQt, TaiKhoanQt } from '../../models/types';
import { dinhDangNgayGioVn } from '../../models/utils/dinhDang';
import { useHeThongVanHanhQueries } from '../../viewmodels/useQuanTriQueries';

export const HeThongVanHanhPage: React.FC = () => {
  const {
    taiKhoan,
    nhatKy,
    cauHinh,
    sucKhoe,
    lanChayJob,
    khoaMoTaiKhoan,
    capNhatCauHinh,
    chayBuJob,
    dongBoOutbox,
  } = useHeThongVanHanhQueries();

  const [giaTriMoi, setGiaTriMoi] = useState<Record<string, string>>({});
  const sk = (sucKhoe.data || {}) as Record<string, unknown>;

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Tài khoản, Cấu hình & Vận hành (FR-TK, FR-CH, NFR-12)
        </Typography.Title>
      </div>

      <Card>
        <Tabs
          items={[
            {
              key: 'van-hanh',
              label: 'Sức khỏe & Job nền',
              children: (
                <Space direction="vertical" style={{ width: '100%' }} size={16}>
                  <Descriptions bordered size="small" column={2}>
                    <Descriptions.Item label="Trạng thái DB">
                      <Tag color={sk.trangThai === 'KHOE' ? 'green' : 'red'}>
                        {String(sk.trangThai || 'CHUA_RO')}
                      </Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label="Outbox chờ đẩy">
                      {Number(sk.outboxCho ?? 0)}
                    </Descriptions.Item>
                    <Descriptions.Item label="Hóa đơn chờ đối soát">
                      {Number(sk.hoaDonCho ?? 0)}
                    </Descriptions.Item>
                    <Descriptions.Item label="Thời gian máy chủ">
                      {dinhDangNgayGioVn(String(sk.thoiGian || ''))}
                    </Descriptions.Item>
                  </Descriptions>

                  <Space wrap>
                    <Button
                      type="primary"
                      icon={<PlayCircleOutlined />}
                      loading={chayBuJob.isPending}
                      onClick={() => chayBuJob.mutate()}
                    >
                      Chạy bù Job hôm nay
                    </Button>
                    <Button
                      icon={<SyncOutlined />}
                      loading={dongBoOutbox.isPending}
                      onClick={() => dongBoOutbox.mutate()}
                    >
                      Đẩy Outbox ngay
                    </Button>
                  </Space>

                  <Table
                    size="small"
                    loading={lanChayJob.isLoading}
                    rowKey={(r, i) => String(r.id || i)}
                    dataSource={Array.isArray(lanChayJob.data) ? lanChayJob.data : []}
                    columns={[
                      { title: 'Tên job', dataIndex: 'tenJob' },
                      { title: 'Ngày chạy', dataIndex: 'ngayChay' },
                      { title: 'Trạng thái', dataIndex: 'trangThai', render: (v) => <Tag>{String(v || '')}</Tag> },
                    ]}
                  />
                </Space>
              ),
            },
            {
              key: 'tai-khoan',
              label: `Tài khoản (${(taiKhoan.data || []).length})`,
              children: (
                <Table<TaiKhoanQt>
                  size="small"
                  rowKey="id"
                  loading={taiKhoan.isLoading}
                  dataSource={taiKhoan.data || []}
                  columns={[
                    { title: 'Mã TK', dataIndex: 'maTk', width: 100 },
                    { title: 'Họ tên', dataIndex: 'hoTen' },
                    { title: 'Tên ĐN', dataIndex: 'tenDangNhap' },
                    { title: 'Vai trò', key: 'vaiTro', render: (_, r) => r.vaiTro?.ten || '—' },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      render: (v) => <Tag color={v === 'HOAT_DONG' ? 'green' : 'red'}>{v}</Tag>,
                    },
                    {
                      title: 'Thao tác',
                      width: 120,
                      render: (_, r) => (
                        <Button
                          size="small"
                          danger={r.trangThai === 'HOAT_DONG'}
                          onClick={() =>
                            khoaMoTaiKhoan.mutate({
                              id: r.id,
                              khoa: r.trangThai === 'HOAT_DONG',
                            })
                          }
                        >
                          {r.trangThai === 'HOAT_DONG' ? 'Khóa' : 'Mở khóa'}
                        </Button>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'cau-hinh',
              label: `Cấu hình (${(cauHinh.data || []).length})`,
              children: (
                <Table<CauHinhQt>
                  size="small"
                  rowKey="tenThamSo"
                  loading={cauHinh.isLoading}
                  dataSource={cauHinh.data || []}
                  pagination={{ pageSize: 15 }}
                  columns={[
                    { title: 'Nhóm', dataIndex: 'nhom', width: 120 },
                    { title: 'Tham số', dataIndex: 'tenThamSo' },
                    {
                      title: 'Giá trị',
                      key: 'giaTri',
                      width: 240,
                      render: (_, r) => (
                        <Space>
                          <Input
                            size="small"
                            style={{ width: 120 }}
                            value={giaTriMoi[r.tenThamSo] ?? r.giaTri}
                            onChange={(e) =>
                              setGiaTriMoi((prev) => ({ ...prev, [r.tenThamSo]: e.target.value }))
                            }
                          />
                          <Button
                            size="small"
                            type="primary"
                            onClick={() =>
                              capNhatCauHinh.mutate({
                                tenThamSo: r.tenThamSo,
                                giaTri: giaTriMoi[r.tenThamSo] ?? r.giaTri,
                              })
                            }
                          >
                            Lưu
                          </Button>
                        </Space>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'nhat-ky',
              label: 'Nhật ký hệ thống',
              children: (
                <Table
                  size="small"
                  loading={nhatKy.isLoading}
                  rowKey={(r, i) => String(r.id || i)}
                  dataSource={nhatKy.data || []}
                  columns={[
                    { title: 'Thời gian', dataIndex: 'thoiGian', width: 160, render: (v) => dinhDangNgayGioVn(String(v || '')) },
                    { title: 'Hành động', dataIndex: 'hanhDong', width: 180 },
                    { title: 'Đối tượng', dataIndex: 'doiTuong', width: 140 },
                    { title: 'Chi tiết', dataIndex: 'chiTiet' },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
};

