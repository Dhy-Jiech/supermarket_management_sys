import React, { useMemo, useState } from 'react';
import { DollarOutlined, EditOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Button, Card, Form, Input, InputNumber, Modal, Space, Tabs, Table, Typography } from 'antd';
import type { CongNoNccQt, NhaCungCapQt } from '../../models/types';
import { dinhDangNgayGioVn, dinhDangTienVnd } from '../../models/utils/dinhDang';
import { useMuaHangQueries } from '../../viewmodels/useQuanTriQueries';

export const MuaHangPage: React.FC = () => {
  const { nhaCungCap, deXuat, lichSu, congNo, taoNcc, capNhatNcc, thanhToanNo } =
    useMuaHangQueries();

  const [tuKhoa, setTuKhoa] = useState('');
  const [moNccModal, setMoNccModal] = useState(false);
  const [nccDangSua, setNccDangSua] = useState<NhaCungCapQt | null>(null);
  const [nccThanhToan, setNccThanhToan] = useState<{ id: string; tenNcc: string } | null>(null);
  const [formNcc] = Form.useForm();
  const [formTraNo] = Form.useForm();

  const q = tuKhoa.trim().toLowerCase();

  const dsDeXuat = useMemo(() => {
    const list = deXuat.data || [];
    if (!q) return list;
    return list.filter(
      (x) => x.maHang.toLowerCase().includes(q) || x.tenHang.toLowerCase().includes(q),
    );
  }, [deXuat.data, q]);

  const dsNcc = useMemo(() => {
    const list = nhaCungCap.data || [];
    if (!q) return list;
    return list.filter(
      (x) =>
        x.maNcc.toLowerCase().includes(q) ||
        x.tenNcc.toLowerCase().includes(q) ||
        (x.soDienThoai || '').includes(q),
    );
  }, [nhaCungCap.data, q]);

  const dsCongNo = useMemo(() => {
    const list = congNo.data?.danhSach || [];
    if (!q) return list;
    return list.filter(
      (x) => x.maNcc.toLowerCase().includes(q) || x.tenNcc.toLowerCase().includes(q),
    );
  }, [congNo.data, q]);

  const xuLyLuuNcc = async () => {
    const vals = await formNcc.validateFields();
    if (nccDangSua) {
      await capNhatNcc.mutateAsync({
        id: nccDangSua.id,
        body: {
          tenNcc: vals.tenNcc,
          soDienThoai: vals.soDienThoai,
          diaChi: vals.diaChi,
          dieuKhoanTt: vals.dieuKhoanTt,
        },
      });
    } else {
      await taoNcc.mutateAsync(vals);
    }
    formNcc.resetFields();
    setNccDangSua(null);
    setMoNccModal(false);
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
          Mua hàng & Công nợ Nhà cung cấp
        </Typography.Title>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm hàng hóa, mã/tên NCC, SĐT..."
            style={{ width: 250 }}
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setNccDangSua(null);
              formNcc.resetFields();
              setMoNccModal(true);
            }}
          >
            Thêm NCC
          </Button>
        </Space>
      </div>

      <Card>
        <Tabs
          items={[
            {
              key: 'de-xuat',
              label: `Đề xuất đặt hàng (${dsDeXuat.length})`,
              children: (
                <Table
                  size="small"
                  loading={deXuat.isLoading}
                  rowKey="hangHoaId"
                  dataSource={dsDeXuat}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã hàng', dataIndex: 'maHang', width: 110 },
                    { title: 'Tên hàng', dataIndex: 'tenHang' },
                    { title: 'Đơn vị', dataIndex: 'donViCoSo', width: 80 },
                    { title: 'Tồn hiện tại', dataIndex: 'tonHienTai', align: 'right' },
                    { title: 'Tồn tối thiểu', dataIndex: 'tonToiThieu', align: 'right' },
                    {
                      title: 'Đề xuất nhập',
                      dataIndex: 'slDeXuat',
                      align: 'right',
                      render: (v) => <strong>{Number(v ?? 0)}</strong>,
                    },
                    {
                      title: 'Đơn giá ước tính',
                      dataIndex: 'donGiaUocTinh',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(Number(v ?? 0))}</span>,
                    },
                  ]}
                />
              ),
            },
            {
              key: 'ncc',
              label: `Nhà cung cấp (${dsNcc.length})`,
              children: (
                <Table<NhaCungCapQt>
                  size="small"
                  rowKey="id"
                  loading={nhaCungCap.isLoading}
                  dataSource={dsNcc}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã NCC', dataIndex: 'maNcc', width: 110 },
                    { title: 'Tên NCC', dataIndex: 'tenNcc' },
                    { title: 'SĐT', dataIndex: 'soDienThoai', width: 130, render: (v) => v || '—' },
                    { title: 'Địa chỉ', dataIndex: 'diaChi', render: (v) => v || '—' },
                    {
                      title: 'Thao tác',
                      width: 210,
                      render: (_, r) => (
                        <Space size={4}>
                          <Button
                            size="small"
                            icon={<EditOutlined />}
                            onClick={() => {
                              setNccDangSua(r);
                              formNcc.setFieldsValue(r);
                              setMoNccModal(true);
                            }}
                          >
                            Sửa
                          </Button>
                          <Button
                            size="small"
                            icon={<DollarOutlined />}
                            onClick={() => {
                              setNccThanhToan({ id: r.id, tenNcc: r.tenNcc });
                              formTraNo.setFieldsValue({ soTien: 100000 });
                            }}
                          >
                            Trả nợ
                          </Button>
                        </Space>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'lich-su-nhap',
              label: `Lịch sử nhập hàng (${(lichSu.data || []).length})`,
              children: (
                <Table
                  size="small"
                  loading={lichSu.isLoading}
                  rowKey={(r, i) => String(r.id || i)}
                  dataSource={lichSu.data || []}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã phiếu nhận', dataIndex: 'maPhieuNhan', width: 150 },
                    { title: 'Ngày nhận', dataIndex: 'ngayNhan', width: 160, render: (v) => dinhDangNgayGioVn(String(v || '')) },
                    {
                      title: 'Nhà cung cấp',
                      key: 'ncc',
                      render: (_, r) => {
                        const n = (r.ncc || {}) as Record<string, unknown>;
                        return String(n.tenNcc || n.ten_ncc || '—');
                      },
                    },
                    {
                      title: 'Hàng hóa',
                      key: 'hh',
                      render: (_, r) => {
                        const h = (r.hangHoa || {}) as Record<string, unknown>;
                        return String(h.tenHang || h.ten_hang || '—');
                      },
                    },
                    {
                      title: 'SL nhập',
                      dataIndex: 'soLuongNhap',
                      align: 'right',
                    },
                  ]}
                />
              ),
            },
            {
              key: 'cong-no',
              label: `Tổng hợp công nợ (${dinhDangTienVnd(congNo.data?.tongDuNo ?? 0)})`,
              children: (
                <Table<CongNoNccQt>
                  size="small"
                  loading={congNo.isLoading}
                  rowKey="nccId"
                  dataSource={dsCongNo}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã NCC', dataIndex: 'maNcc', width: 110 },
                    { title: 'Nhà cung cấp', dataIndex: 'tenNcc' },
                    {
                      title: 'Tổng phát sinh nợ',
                      dataIndex: 'tongGhiNo',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                    },
                    {
                      title: 'Đã thanh toán',
                      dataIndex: 'tongGhiGiam',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                    },
                    {
                      title: 'Dư nợ hiện tại',
                      dataIndex: 'duNoHienTai',
                      align: 'right',
                      render: (v) => (
                        <strong className="so-tien">{dinhDangTienVnd(v)}</strong>
                      ),
                    },
                    {
                      title: 'Thao tác',
                      width: 120,
                      render: (_, r) => (
                        <Button
                          size="small"
                          type="primary"
                          disabled={r.duNoHienTai <= 0}
                          onClick={() => {
                            setNccThanhToan({ id: r.nccId, tenNcc: r.tenNcc });
                            formTraNo.setFieldsValue({ soTien: r.duNoHienTai });
                          }}
                        >
                          Thanh toán
                        </Button>
                      ),
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={nccDangSua ? `Sửa nhà cung cấp: ${nccDangSua.tenNcc}` : 'Thêm nhà cung cấp'}
        open={moNccModal}
        onCancel={() => {
          setMoNccModal(false);
          setNccDangSua(null);
        }}
        onOk={() => void xuLyLuuNcc()}
        confirmLoading={taoNcc.isPending || capNhatNcc.isPending}
      >
        <Form form={formNcc} layout="vertical">
          {!nccDangSua && (
            <Form.Item name="maNcc" label="Mã NCC" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
          )}
          <Form.Item name="tenNcc" label="Tên nhà cung cấp" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="soDienThoai" label="Số điện thoại">
            <Input />
          </Form.Item>
          <Form.Item name="diaChi" label="Địa chỉ">
            <Input />
          </Form.Item>
          <Form.Item name="dieuKhoanTt" label="Điều khoản thanh toán">
            <Input placeholder="Ví dụ: Công nợ 30 ngày" />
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
