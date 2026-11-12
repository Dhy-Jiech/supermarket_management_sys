import React, { useState } from 'react';
import { EditOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { DonViQuyDoiQt, HangHoaQt } from '../../models/types';
import { dinhDangTienVnd } from '../../models/utils/dinhDang';
import { useDanhMucQueries } from '../../viewmodels/useQuanTriQueries';

export const DanhMucPage: React.FC = () => {
  const [tuKhoa, setTuKhoa] = useState('');
  const { nhomHang, hangHoa, doiGia, taoHangHoa } = useDanhMucQueries(tuKhoa);

  const [moTaoHang, setMoTaoHang] = useState(false);
  const [donViDoiGia, setDonViDoiGia] = useState<{ donVi: DonViQuyDoiQt; tenHang: string } | null>(
    null,
  );
  const [formHang] = Form.useForm();
  const [formGia] = Form.useForm();

  const xuLyTaoHang = async () => {
    const vals = await formHang.validateFields();
    await taoHangHoa.mutateAsync({
      maHang: vals.maHang,
      tenHang: vals.tenHang,
      maVach: vals.maVach || undefined,
      nhomHangId: vals.nhomHangId,
      loaiHang: vals.loaiHang || 'THUONG',
      donViCoSo: vals.donViCoSo || 'Cái',
      giaBanCoSo: Number(vals.giaBanCoSo),
    });
    formHang.resetFields();
    setMoTaoHang(false);
  };

  const xuLyDoiGia = async () => {
    if (!donViDoiGia) return;
    const vals = await formGia.validateFields();
    await doiGia.mutateAsync({
      donViId: donViDoiGia.donVi.id,
      giaMoi: Number(vals.giaMoi),
      lyDo: vals.lyDo,
    });
    formGia.resetFields();
    setDonViDoiGia(null);
  };

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Danh mục Hàng hóa & Bảng giá (FR-DM-01..06)
        </Typography.Title>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm mã, tên, mã vạch..."
            style={{ width: 260 }}
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setMoTaoHang(true)}>
            Thêm hàng hóa
          </Button>
        </Space>
      </div>

      <Card>
        <Table<HangHoaQt>
          rowKey="id"
          loading={hangHoa.isLoading}
          dataSource={hangHoa.data || []}
          pagination={{ pageSize: 10 }}
          columns={[
            { title: 'Mã hàng', dataIndex: 'maHang', width: 110 },
            { title: 'Tên hàng hóa', dataIndex: 'tenHang' },
            { title: 'Mã vạch', dataIndex: 'maVach', width: 140, render: (v) => v || '—' },
            {
              title: 'Loại',
              dataIndex: 'loaiHang',
              width: 100,
              render: (v) => <Tag color={v === 'CAN_KY' ? 'blue' : 'default'}>{v}</Tag>,
            },
            {
              title: 'Đơn vị & Giá bán',
              key: 'donVi',
              render: (_, r) => (
                <Space direction="vertical" size={2}>
                  {(r.donViQuyDoi || []).map((dv) => (
                    <Space key={dv.id} size={6}>
                      <span className="so-tien">
                        {dv.tenDV} (x{dv.heSoQuyDoi}): <strong>{dinhDangTienVnd(dv.giaBan)}</strong>
                      </span>
                      <Button
                        size="small"
                        type="link"
                        icon={<EditOutlined />}
                        onClick={() => {
                          setDonViDoiGia({ donVi: dv, tenHang: r.tenHang });
                          formGia.setFieldsValue({ giaMoi: dv.giaBan, lyDo: '' });
                        }}
                      >
                        Đổi giá
                      </Button>
                    </Space>
                  ))}
                </Space>
              ),
            },
            {
              title: 'Trạng thái',
              dataIndex: 'trangThai',
              width: 110,
              render: (v) => <Tag color={v === 'DANG_BAN' ? 'green' : 'red'}>{v}</Tag>,
            },
          ]}
        />
      </Card>

      <Modal
        title="Thêm hàng hóa mới"
        open={moTaoHang}
        onCancel={() => setMoTaoHang(false)}
        onOk={() => void xuLyTaoHang()}
        confirmLoading={taoHangHoa.isPending}
      >
        <Form form={formHang} layout="vertical">
          <Form.Item name="maHang" label="Mã hàng" rules={[{ required: true }]}>
            <Input placeholder="SP001" />
          </Form.Item>
          <Form.Item name="tenHang" label="Tên hàng hóa" rules={[{ required: true }]}>
            <Input placeholder="Nước suối Aquafina 500ml" />
          </Form.Item>
          <Form.Item name="nhomHangId" label="Nhóm hàng" rules={[{ required: true }]}>
            <Select
              options={(nhomHang.data || []).map((n) => ({ value: n.id, label: n.tenNhom }))}
              placeholder="Chọn nhóm hàng"
            />
          </Form.Item>
          <Form.Item name="maVach" label="Mã vạch">
            <Input placeholder="893..." />
          </Form.Item>
          <Form.Item name="loaiHang" label="Loại hàng" initialValue="THUONG">
            <Select
              options={[
                { value: 'THUONG', label: 'Hàng thường' },
                { value: 'CAN_KY', label: 'Hàng cân ký (CAN_KY)' },
                { value: 'COMBO', label: 'Combo' },
              ]}
            />
          </Form.Item>
          <Form.Item name="donViCoSo" label="Đơn vị cơ sở" initialValue="Cái" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="giaBanCoSo" label="Giá bán cơ sở (đồng)" rules={[{ required: true }]}>
            <InputNumber min={0} step={500} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Đổi giá: ${donViDoiGia?.tenHang || ''} (${donViDoiGia?.donVi.tenDV || ''})`}
        open={Boolean(donViDoiGia)}
        onCancel={() => setDonViDoiGia(null)}
        onOk={() => void xuLyDoiGia()}
        confirmLoading={doiGia.isPending}
      >
        <Form form={formGia} layout="vertical">
          <Form.Item name="giaMoi" label="Giá bán mới (đồng)" rules={[{ required: true }]}>
            <InputNumber min={0} step={500} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="lyDo" label="Lý do đổi giá" rules={[{ required: true }]}>
            <Input placeholder="Ví dụ: Cập nhật giá nhập mới từ NCC" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

