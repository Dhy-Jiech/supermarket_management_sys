import React, { useState } from 'react';
import { CheckOutlined, EditOutlined } from '@ant-design/icons';
import { Button, Card, Form, InputNumber, Modal, Tabs, Table, Tag, Typography } from 'antd';
import type { CanhBaoKhoQt, LoHangQt } from '../../models/types';
import {
  dinhDangNgayGioVn,
  dinhDangNgayVn,
  dinhDangSoLuong,
  dinhDangTienVnd,
} from '../../models/utils/dinhDang';
import { useKhoCanDateQueries } from '../../viewmodels/useQuanTriQueries';

export const KhoCanDatePage: React.FC = () => {
  const { tonKho, loHang, canhBao, phieuHuy, capNhatMucCanhBao, danhDauDaXem } =
    useKhoCanDateQueries();
  const [loSuaCanhBao, setLoSuaCanhBao] = useState<LoHangQt | null>(null);
  const [formLo] = Form.useForm();

  const xuLyLuuMucCanhBao = async () => {
    if (!loSuaCanhBao) return;
    const vals = await formLo.validateFields();
    await capNhatMucCanhBao.mutateAsync({
      loId: loSuaCanhBao.id,
      mucCanhBao1: Number(vals.mucCanhBao1),
      mucCanhBao2: Number(vals.mucCanhBao2),
    });
    setLoSuaCanhBao(null);
  };

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Kho, Lô FEFO & Cảnh báo Cận date (FR-KHO-01..08, D11)
        </Typography.Title>
      </div>

      <Card>
        <Tabs
          items={[
            {
              key: 'lo-hang',
              label: `Lô hàng FEFO (${(loHang.data || []).length})`,
              children: (
                <Table<LoHangQt>
                  size="small"
                  rowKey="id"
                  loading={loHang.isLoading}
                  dataSource={loHang.data || []}
                  columns={[
                    { title: 'Mã lô', dataIndex: 'maLo', width: 120 },
                    {
                      title: 'Hàng hóa',
                      key: 'hangHoa',
                      render: (_, r) => r.hangHoa?.tenHang || r.hangHoaId,
                    },
                    {
                      title: 'Hạn sử dụng',
                      dataIndex: 'hanSuDung',
                      width: 120,
                      render: (v) => dinhDangNgayVn(v),
                    },
                    {
                      title: 'Tồn lô',
                      dataIndex: 'slTon',
                      align: 'right',
                      render: (v, r) => (
                        <span className="so-tien">
                          {dinhDangSoLuong(v)} {r.hangHoa?.donViCoSo || ''}
                        </span>
                      ),
                    },
                    {
                      title: 'Giá nhập',
                      dataIndex: 'giaNhap',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                    },
                    {
                      title: 'Mức CB 1 / 2 (ngày)',
                      key: 'mucCb',
                      render: (_, r) => `${r.mucCanhBao1 ?? '—'} / ${r.mucCanhBao2 ?? '—'}`,
                    },
                    {
                      title: 'Thao tác',
                      width: 120,
                      render: (_, r) => (
                        <Button
                          size="small"
                          icon={<EditOutlined />}
                          onClick={() => {
                            setLoSuaCanhBao(r);
                            formLo.setFieldsValue({
                              mucCanhBao1: r.mucCanhBao1 ?? 30,
                              mucCanhBao2: r.mucCanhBao2 ?? 7,
                            });
                          }}
                        >
                          Sửa CB
                        </Button>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'ton-kho',
              label: `Tổng tồn theo mặt hàng (${(tonKho.data || []).length})`,
              children: (
                <Table
                  size="small"
                  loading={tonKho.isLoading}
                  rowKey={(r, i) => String(r.hangHoaId || i)}
                  dataSource={tonKho.data || []}
                  columns={[
                    { title: 'Mã hàng', dataIndex: 'maHang', width: 110 },
                    { title: 'Tên hàng', dataIndex: 'tenHang' },
                    {
                      title: 'Tổng tồn',
                      dataIndex: 'tongTon',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangSoLuong(Number(v ?? 0))}</span>,
                    },
                    { title: 'Ngưỡng an toàn', dataIndex: 'nguongAnToan', align: 'right' },
                  ]}
                />
              ),
            },
            {
              key: 'canh-bao',
              label: `Cảnh báo kho (${(canhBao.data || []).filter((c) => !c.daXem).length} mới)`,
              children: (
                <Table<CanhBaoKhoQt>
                  size="small"
                  rowKey="id"
                  loading={canhBao.isLoading}
                  dataSource={canhBao.data || []}
                  columns={[
                    {
                      title: 'Mức độ',
                      dataIndex: 'mucDo',
                      width: 110,
                      render: (v) => (
                        <Tag color={v === 'NGUY_HIEM' || v === 'KHAN_CAP' ? 'red' : 'orange'}>
                          {v}
                        </Tag>
                      ),
                    },
                    { title: 'Tiêu đề', dataIndex: 'tieuDe' },
                    { title: 'Nội dung', dataIndex: 'noiDung' },
                    {
                      title: 'Thời gian',
                      dataIndex: 'taoLuc',
                      width: 160,
                      render: (v) => dinhDangNgayGioVn(v),
                    },
                    {
                      title: 'Trạng thái',
                      width: 120,
                      render: (_, r) =>
                        r.daXem ? (
                          <Tag color="default">Đã xem</Tag>
                        ) : (
                          <Button
                            size="small"
                            icon={<CheckOutlined />}
                            onClick={() => danhDauDaXem.mutate(r.id)}
                          >
                            Đã xem
                          </Button>
                        ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'phieu-huy',
              label: `Phiếu hủy hàng (${(phieuHuy.data || []).length})`,
              children: (
                <Table
                  size="small"
                  loading={phieuHuy.isLoading}
                  rowKey={(r, i) => String(r.id || i)}
                  dataSource={phieuHuy.data || []}
                  columns={[
                    { title: 'Mã phiếu', dataIndex: 'maPhieu', width: 140 },
                    { title: 'Lý do', dataIndex: 'lyDo' },
                    {
                      title: 'Giá trị hủy',
                      dataIndex: 'tongGiaTriHuy',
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

      <Modal
        title={`Cập nhật mức cảnh báo hạn — Lô ${loSuaCanhBao?.maLo || ''}`}
        open={Boolean(loSuaCanhBao)}
        onCancel={() => setLoSuaCanhBao(null)}
        onOk={() => void xuLyLuuMucCanhBao()}
        confirmLoading={capNhatMucCanhBao.isPending}
      >
        <Form form={formLo} layout="vertical">
          <Form.Item name="mucCanhBao1" label="Mức cảnh báo 1 (số ngày trước HSD)" rules={[{ required: true }]}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="mucCanhBao2" label="Mức cảnh báo 2 (số ngày khẩn cấp)" rules={[{ required: true }]}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

