import React, { useState } from 'react';
import { CheckOutlined, CloseOutlined, EditOutlined } from '@ant-design/icons';
import { Button, Card, Form, Input, InputNumber, Modal, Space, Tabs, Table, Tag, Typography } from 'antd';
import type { CaLamViecQt, KhachHangQt, KhuyenMaiQt, MucVoucherQt } from '../../models/types';
import { dinhDangNgayGioVn, dinhDangNgayVn, dinhDangTienVnd } from '../../models/utils/dinhDang';
import {
  useCaVaHoaDonQueries,
  useKhachHangQueries,
  useKhuyenMaiQueries,
  useKiemKeQueries,
} from '../../viewmodels/useQuanTriQueries';

export const KhuyenMaiPage: React.FC = () => {
  const { khuyenMai, doiTrangThai } = useKhuyenMaiQueries();

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Khuyến mãi & Combo (FR-KM-01..04)
        </Typography.Title>
      </div>
      <Card>
        <Table<KhuyenMaiQt>
          size="small"
          rowKey="id"
          loading={khuyenMai.isLoading}
          dataSource={khuyenMai.data || []}
          columns={[
            { title: 'Mã KM', dataIndex: 'maKm', width: 110 },
            { title: 'Tên chương trình', dataIndex: 'tenKm' },
            { title: 'Loại', dataIndex: 'loai', width: 140 },
            {
              title: 'Mức giảm',
              dataIndex: 'mucGiam',
              align: 'right',
              render: (v, r) =>
                r.loai === 'GIAM_PHAN_TRAM' ? `${v}%` : dinhDangTienVnd(v),
            },
            {
              title: 'Hiệu lực',
              key: 'hieuLuc',
              render: (_, r) => `${dinhDangNgayVn(r.ngayBd)} → ${dinhDangNgayVn(r.ngayKt)}`,
            },
            {
              title: 'Trạng thái',
              dataIndex: 'trangThai',
              render: (v) => <Tag color={v === 'HIEU_LUC' ? 'green' : 'default'}>{v}</Tag>,
            },
            {
              title: 'Thao tác',
              width: 130,
              render: (_, r) => (
                <Button
                  size="small"
                  onClick={() =>
                    doiTrangThai.mutate({
                      id: r.id,
                      trangThai: r.trangThai === 'HIEU_LUC' ? 'TAM_DUNG' : 'HIEU_LUC',
                    })
                  }
                >
                  {r.trangThai === 'HIEU_LUC' ? 'Tạm dừng' : 'Kích hoạt'}
                </Button>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
};

export const KiemKePage: React.FC = () => {
  const { keHoach, phieuKiemKe, phieuDieuChinh, duyetDieuChinh } = useKiemKeQueries();

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Kiểm kê cuốn chiếu & Phiếu điều chỉnh (FR-KK-01..07, CQ-05)
        </Typography.Title>
      </div>
      <Card>
        <Tabs
          items={[
            {
              key: 'dieu-chinh',
              label: `Phiếu điều chỉnh (${(phieuDieuChinh.data || []).length})`,
              children: (
                <Table
                  size="small"
                  loading={phieuDieuChinh.isLoading}
                  rowKey={(r, i) => String(r.id || i)}
                  dataSource={phieuDieuChinh.data || []}
                  columns={[
                    { title: 'Mã phiếu', dataIndex: 'maPhieu', width: 140 },
                    { title: 'Lý do', dataIndex: 'lyDo' },
                    { title: 'Trạng thái', dataIndex: 'trangThai', render: (v) => <Tag>{String(v || '')}</Tag> },
                    {
                      title: 'Duyệt (CQ-05)',
                      width: 170,
                      render: (_, r) =>
                        r.trangThai === 'CHO_DUYET' ? (
                          <Space>
                            <Button
                              size="small"
                              type="primary"
                              icon={<CheckOutlined />}
                              onClick={() =>
                                duyetDieuChinh.mutate({ id: String(r.id), dongY: true })
                              }
                            >
                              Duyệt
                            </Button>
                            <Button
                              size="small"
                              danger
                              icon={<CloseOutlined />}
                              onClick={() =>
                                duyetDieuChinh.mutate({
                                  id: String(r.id),
                                  dongY: false,
                                  lyDoTuChoi: 'Từ chối trên trang quản trị',
                                })
                              }
                            >
                              Từ chối
                            </Button>
                          </Space>
                        ) : (
                          '—'
                        ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'phieu-kk',
              label: `Phiếu kiểm kê (${(phieuKiemKe.data || []).length})`,
              children: (
                <Table
                  size="small"
                  loading={phieuKiemKe.isLoading}
                  rowKey={(r, i) => String(r.id || i)}
                  dataSource={phieuKiemKe.data || []}
                  columns={[
                    { title: 'Mã phiếu', dataIndex: 'maPhieu', width: 140 },
                    { title: 'Ngày tạo', dataIndex: 'taoLuc', render: (v) => dinhDangNgayGioVn(String(v || '')) },
                    { title: 'Trạng thái', dataIndex: 'trangThai', render: (v) => <Tag>{String(v || '')}</Tag> },
                  ]}
                />
              ),
            },
            {
              key: 'ke-hoach',
              label: `Kế hoạch kiểm kê (${(keHoach.data || []).length})`,
              children: (
                <Table
                  size="small"
                  loading={keHoach.isLoading}
                  rowKey={(r, i) => String(r.id || i)}
                  dataSource={keHoach.data || []}
                  columns={[
                    { title: 'Tên kế hoạch', dataIndex: 'tenKeHoach' },
                    { title: 'Chu kỳ', dataIndex: 'chuKy' },
                    { title: 'Trạng thái', dataIndex: 'trangThai', render: (v) => <Tag>{String(v || '')}</Tag> },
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

export const CaHoaDonPage: React.FC = () => {
  const { caLamViec, hoaDon } = useCaVaHoaDonQueries();

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Ca làm việc & Hóa đơn bán hàng (FR-CA-01..07, FR-BH)
        </Typography.Title>
      </div>
      <Card>
        <Tabs
          items={[
            {
              key: 'ca',
              label: `Ca làm việc (${(caLamViec.data || []).length})`,
              children: (
                <Table<CaLamViecQt>
                  size="small"
                  rowKey="id"
                  loading={caLamViec.isLoading}
                  dataSource={caLamViec.data || []}
                  columns={[
                    { title: 'Máy POS', dataIndex: 'mayId', width: 100 },
                    {
                      title: 'Thu ngân',
                      key: 'nguoiMo',
                      render: (_, r) => r.nguoiMo?.hoTen || '—',
                    },
                    {
                      title: 'Mở ca',
                      dataIndex: 'thoiGianMo',
                      render: (v) => dinhDangNgayGioVn(v),
                    },
                    {
                      title: 'Quỹ đầu ca',
                      dataIndex: 'quyDauCa',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      render: (v) => (
                        <Tag color={v === 'DANG_MO' ? 'blue' : v === 'CHO_XAC_NHAN' ? 'orange' : 'green'}>
                          {v}
                        </Tag>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'hoa-don',
              label: `Hóa đơn (${(hoaDon.data || []).length})`,
              children: (
                <Table
                  size="small"
                  loading={hoaDon.isLoading}
                  rowKey={(r, i) => String(r.id || i)}
                  dataSource={hoaDon.data || []}
                  columns={[
                    { title: 'Mã HĐ', dataIndex: 'maHd', width: 150 },
                    { title: 'Thời gian', dataIndex: 'thoiGian', render: (v) => dinhDangNgayGioVn(String(v || '')) },
                    {
                      title: 'Phải trả',
                      dataIndex: 'soTienPhaiTra',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(Number(v ?? 0))}</span>,
                    },
                    { title: 'Trạng thái', dataIndex: 'trangThai', render: (v) => <Tag>{String(v || '')}</Tag> },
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

export const KhachHangPage: React.FC = () => {
  const [tuKhoa, setTuKhoa] = useState('');
  const { khachHang, mucVoucher, dieuChinhDiem } = useKhachHangQueries(tuKhoa);
  const [khSuaDiem, setKhSuaDiem] = useState<KhachHangQt | null>(null);
  const [formDiem] = Form.useForm();

  const xuLyLuuDiem = async () => {
    if (!khSuaDiem) return;
    const vals = await formDiem.validateFields();
    await dieuChinhDiem.mutateAsync({
      id: khSuaDiem.id,
      soDiem: Number(vals.soDiem),
      lyDo: vals.lyDo,
    });
    formDiem.resetFields();
    setKhSuaDiem(null);
  };

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Khách hàng thân thiết & Mức Voucher (FR-KH-01..13)
        </Typography.Title>
        <Input.Search
          allowClear
          placeholder="Tìm theo tên hoặc SĐT..."
          style={{ width: 260 }}
          onSearch={setTuKhoa}
          onChange={(e) => !e.target.value && setTuKhoa('')}
        />
      </div>

      <Card>
        <Tabs
          items={[
            {
              key: 'kh',
              label: `Khách hàng (${(khachHang.data || []).length})`,
              children: (
                <Table<KhachHangQt>
                  size="small"
                  rowKey="id"
                  loading={khachHang.isLoading}
                  dataSource={khachHang.data || []}
                  columns={[
                    { title: 'Mã KH', dataIndex: 'maKh', width: 110 },
                    { title: 'Họ tên', dataIndex: 'hoTen', render: (v) => v || '—' },
                    { title: 'SĐT', dataIndex: 'soDienThoai', width: 130 },
                    {
                      title: 'Điểm hiện có',
                      dataIndex: 'diemHienCo',
                      align: 'right',
                      render: (v) => <strong className="so-tien">{Number(v ?? 0).toLocaleString('vi-VN')}</strong>,
                    },
                    {
                      title: 'Thao tác',
                      width: 140,
                      render: (_, r) => (
                        <Button
                          size="small"
                          icon={<EditOutlined />}
                          onClick={() => {
                            setKhSuaDiem(r);
                            formDiem.resetFields();
                          }}
                        >
                          Điều chỉnh điểm
                        </Button>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'voucher',
              label: `Mức đổi Voucher (${(mucVoucher.data || []).length})`,
              children: (
                <Table<MucVoucherQt>
                  size="small"
                  rowKey="id"
                  loading={mucVoucher.isLoading}
                  dataSource={mucVoucher.data || []}
                  columns={[
                    { title: 'Mã mức', dataIndex: 'maMuc', width: 120 },
                    { title: 'Điểm cần', dataIndex: 'soDiemCan', align: 'right' },
                    {
                      title: 'Giá trị giảm',
                      dataIndex: 'soTienGiam',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'kichHoat',
                      render: (v) => <Tag color={v ? 'green' : 'default'}>{v ? 'Đang bật' : 'Tắt'}</Tag>,
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={`Điều chỉnh điểm: ${khSuaDiem?.hoTen || khSuaDiem?.soDienThoai || ''}`}
        open={Boolean(khSuaDiem)}
        onCancel={() => setKhSuaDiem(null)}
        onOk={() => void xuLyLuuDiem()}
        confirmLoading={dieuChinhDiem.isPending}
      >
        <Form form={formDiem} layout="vertical">
          <Form.Item
            name="soDiem"
            label="Số điểm cộng/trừ (nhập số âm để trừ)"
            rules={[{ required: true }]}
          >
            <InputNumber style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="lyDo" label="Lý do điều chỉnh" rules={[{ required: true }]}>
            <Input placeholder="Ví dụ: Bù điểm đơn lỗi..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

