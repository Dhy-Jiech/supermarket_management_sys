import React, { useState } from 'react';
import { DollarOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Card, Form, Input, InputNumber, Modal, Tabs, Table, Tag, Typography } from 'antd';
import type { NhaCungCapQt } from '../../models/types';
import { dinhDangNgayGioVn, dinhDangTienVnd } from '../../models/utils/dinhDang';
import { useMuaHangQueries } from '../../viewmodels/useQuanTriQueries';

export const MuaHangPage: React.FC = () => {
  const { nhaCungCap, deXuat, lichSu, congNo, taoNcc, thanhToanNo } = useMuaHangQueries();
  const [moTaoNcc, setMoTaoNcc] = useState(false);
  const [nccThanhToan, setNccThanhToan] = useState<{ id: string; tenNcc: string } | null>(null);
  const [formNcc] = Form.useForm();
  const [formTraNo] = Form.useForm();

  const donDatList = Array.isArray((lichSu.data as Record<string, unknown> | undefined)?.donDatHang)
    ? ((lichSu.data as Record<string, unknown>).donDatHang as Record<string, unknown>[])
    : [];

  const xuLyTaoNcc = async () => {
    const vals = await formNcc.validateFields();
    await taoNcc.mutateAsync(vals);
    formNcc.resetFields();
    setMoTaoNcc(false);
  };

  const xuLyThanhToanNo = async () => {
    if (!nccThanhToan) return;
    const vals = await formTraNo.validateFields();
    await thanhToanNo.mutateAsync({
      nhaCungCapId: nccThanhToan.id,
      soTien: Number(vals.soTien),
      ghiChu: vals.ghiChu,
    });
    formTraNo.resetFields();
    setNccThanhToan(null);
  };

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Mua hàng & Công nợ Nhà cung cấp (FR-MH-01..08)
        </Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setMoTaoNcc(true)}>
          Thêm NCC
        </Button>
      </div>

      <Card>
        <Tabs
          items={[
            {
              key: 'de-xuat',
              label: `Đề xuất đặt hàng (${(deXuat.data || []).length})`,
              children: (
                <Table
                  size="small"
                  loading={deXuat.isLoading}
                  rowKey={(r, i) => String(r.hangHoaId || i)}
                  dataSource={deXuat.data || []}
                  columns={[
                    { title: 'Mã hàng', dataIndex: 'maHang', width: 110 },
                    { title: 'Tên hàng', dataIndex: 'tenHang' },
                    { title: 'Tồn hiện tại', dataIndex: 'tonHienTai', align: 'right' },
                    { title: 'Ngưỡng an toàn', dataIndex: 'nguongAnToan', align: 'right' },
                    {
                      title: 'Đề xuất nhập',
                      dataIndex: 'soLuongDeXuat',
                      align: 'right',
                      render: (v) => <strong>{Number(v ?? 0)}</strong>,
                    },
                  ]}
                />
              ),
            },
            {
              key: 'ncc',
              label: `Nhà cung cấp (${(nhaCungCap.data || []).length})`,
              children: (
                <Table<NhaCungCapQt>
                  size="small"
                  rowKey="id"
                  loading={nhaCungCap.isLoading}
                  dataSource={nhaCungCap.data || []}
                  columns={[
                    { title: 'Mã NCC', dataIndex: 'maNcc', width: 110 },
                    { title: 'Tên NCC', dataIndex: 'tenNcc' },
                    { title: 'SĐT', dataIndex: 'soDienThoai', width: 130 },
                    {
                      title: 'Công nợ hiện tại',
                      dataIndex: 'congNoHienTai',
                      align: 'right',
                      render: (v) => (
                        <span className="so-tien">{dinhDangTienVnd(Number(v ?? 0))}</span>
                      ),
                    },
                    {
                      title: 'Thao tác',
                      width: 140,
                      render: (_, r) => (
                        <Button
                          size="small"
                          icon={<DollarOutlined />}
                          onClick={() => {
                            setNccThanhToan({ id: r.id, tenNcc: r.tenNcc });
                            formTraNo.setFieldsValue({ soTien: Number(r.congNoHienTai || 0) });
                          }}
                        >
                          Thanh toán nợ
                        </Button>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'don-dat',
              label: `Đơn đặt hàng (${donDatList.length})`,
              children: (
                <Table
                  size="small"
                  loading={lichSu.isLoading}
                  rowKey={(r, i) => String(r.id || i)}
                  dataSource={donDatList}
                  columns={[
                    { title: 'Mã đơn', dataIndex: 'maDon', width: 140 },
                    { title: 'Ngày tạo', dataIndex: 'taoLuc', render: (v) => dinhDangNgayGioVn(String(v || '')) },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      render: (v) => <Tag>{String(v || '')}</Tag>,
                    },
                  ]}
                />
              ),
            },
            {
              key: 'cong-no',
              label: 'Tổng hợp công nợ',
              children: (
                <Table
                  size="small"
                  loading={congNo.isLoading}
                  rowKey={(r, i) => String(r.nhaCungCapId || i)}
                  dataSource={congNo.data || []}
                  columns={[
                    { title: 'Nhà cung cấp', dataIndex: 'tenNcc' },
                    {
                      title: 'Tổng nợ',
                      dataIndex: 'congNoHienTai',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(Number(v ?? 0))}</span>,
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title="Thêm nhà cung cấp"
        open={moTaoNcc}
        onCancel={() => setMoTaoNcc(false)}
        onOk={() => void xuLyTaoNcc()}
        confirmLoading={taoNcc.isPending}
      >
        <Form form={formNcc} layout="vertical">
          <Form.Item name="maNcc" label="Mã NCC" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="tenNcc" label="Tên nhà cung cấp" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="soDienThoai" label="Số điện thoại">
            <Input />
          </Form.Item>
          <Form.Item name="diaChi" label="Địa chỉ">
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Thanh toán công nợ: ${nccThanhToan?.tenNcc || ''}`}
        open={Boolean(nccThanhToan)}
        onCancel={() => setNccThanhToan(null)}
        onOk={() => void xuLyThanhToanNo()}
        confirmLoading={thanhToanNo.isPending}
      >
        <Form form={formTraNo} layout="vertical">
          <Form.Item name="soTien" label="Số tiền thanh toán (đồng)" rules={[{ required: true }]}>
            <InputNumber min={1} step={10000} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="ghiChu" label="Ghi chú">
            <Input placeholder="Chuyển khoản / Tiền mặt..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

