import React, { useMemo, useState } from 'react';
import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { layNhanTrangThai } from '@sieuthi/shared';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Tabs,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { CanhBaoKhoQt, LoHangQt, PhieuHuyHangQt, TonKhoQt } from '../../models/types';
import {
  dinhDangNgayGioVn,
  dinhDangNgayVn,
  dinhDangSoLuong,
  dinhDangTienVnd,
} from '../../models/utils/dinhDang';
import { useKhoCanDateQueries } from '../../viewmodels/useQuanTriQueries';

export const KhoCanDatePage: React.FC = () => {
  const {
    tonKho,
    loHang,
    canhBao,
    phieuHuy,
    capNhatMucCanhBao,
    danhDauDaXem,
    xoaCanhBao,
    xoaHangLoatCanhBao,
    xacNhanHuy,
    huyPhieuHuy,
  } = useKhoCanDateQueries();

  const [tuKhoa, setTuKhoa] = useState('');
  const [locTrangThai, setLocTrangThai] = useState<string | undefined>(undefined);
  const [loSuaCanhBao, setLoSuaCanhBao] = useState<LoHangQt | null>(null);
  const [formLo] = Form.useForm();

  const q = tuKhoa.trim().toLowerCase();

  const dsLoLoc = useMemo(() => {
    return (loHang.data || []).filter((r) => {
      if (locTrangThai && r.trangThai !== locTrangThai) return false;
      if (!q) return true;
      return (
        r.maLo.toLowerCase().includes(q) ||
        r.tenHang.toLowerCase().includes(q) ||
        r.maHang.toLowerCase().includes(q)
      );
    });
  }, [loHang.data, locTrangThai, q]);

  const dsTonLoc = useMemo(() => {
    return (tonKho.data || []).filter((r) => {
      if (!q) return true;
      return r.maHang.toLowerCase().includes(q) || r.tenHang.toLowerCase().includes(q);
    });
  }, [tonKho.data, q]);

  const dsCanhBaoLoc = useMemo(() => {
    return (canhBao.data || []).filter((r) => {
      if (locTrangThai && r.mucDo !== locTrangThai && r.loai !== locTrangThai) return false;
      if (!q) return true;
      return (
        r.noiDung.toLowerCase().includes(q) ||
        (r.tenHang || '').toLowerCase().includes(q) ||
        (r.maLo || '').toLowerCase().includes(q)
      );
    });
  }, [canhBao.data, locTrangThai, q]);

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
          Kho, Lô FEFO & Cảnh báo Cận hạn
        </Typography.Title>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm mã lô, tên hàng, nội dung..."
            style={{ width: 240 }}
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
          />
          <Select
            allowClear
            placeholder="Lọc trạng thái / mức độ"
            style={{ width: 190 }}
            value={locTrangThai}
            onChange={setLocTrangThai}
            options={[
              { value: 'CON_HANG', label: layNhanTrangThai('CON_HANG').nhan },
              { value: 'CAN_DATE', label: layNhanTrangThai('CAN_DATE').nhan },
              { value: 'HET_HAN', label: layNhanTrangThai('HET_HAN').nhan },
              { value: 'KHAN_CAP', label: layNhanTrangThai('KHAN_CAP').nhan },
              { value: 'CANH_BAO', label: layNhanTrangThai('CANH_BAO').nhan },
            ]}
          />
          {(tuKhoa || locTrangThai) && (
            <Button
              onClick={() => {
                setTuKhoa('');
                setLocTrangThai(undefined);
              }}
            >
              Xóa lọc
            </Button>
          )}
        </Space>
      </div>

      <Card>
        <Tabs
          items={[
            {
              key: 'lo-hang',
              label: `Lô hàng FEFO (${dsLoLoc.length})`,
              children: (
                <Table<LoHangQt>
                  size="small"
                  rowKey="id"
                  loading={loHang.isLoading}
                  dataSource={dsLoLoc}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã lô', dataIndex: 'maLo', width: 120 },
                    { title: 'Hàng hóa', dataIndex: 'tenHang' },
                    {
                      title: 'Hạn sử dụng',
                      dataIndex: 'hanSuDung',
                      width: 110,
                      render: (v) => dinhDangNgayVn(v),
                    },
                    {
                      title: 'Tồn lô',
                      dataIndex: 'slTon',
                      align: 'right',
                      render: (v, r) => (
                        <span className="so-tien">
                          {dinhDangSoLuong(v)} {r.donViCoSo}
                        </span>
                      ),
                    },
                    {
                      title: 'Giá vốn',
                      dataIndex: 'giaNhap',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                    },
                    {
                      title: 'Mức CB 1 / 2',
                      key: 'mucCb',
                      width: 120,
                      render: (_, r) => `${r.mucCanhBao1 ?? '—'} / ${r.mucCanhBao2 ?? '—'} ngày`,
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      width: 130,
                      render: (v) => {
                        const t = layNhanTrangThai(v);
                        return <Tag color={t.mau}>{t.nhan}</Tag>;
                      },
                    },
                    {
                      title: 'Thao tác',
                      width: 110,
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
              label: `Tổng tồn theo mặt hàng (${dsTonLoc.length})`,
              children: (
                <Table<TonKhoQt>
                  size="small"
                  loading={tonKho.isLoading}
                  rowKey="hangHoaId"
                  dataSource={dsTonLoc}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã hàng', dataIndex: 'maHang', width: 110 },
                    { title: 'Tên hàng', dataIndex: 'tenHang' },
                    {
                      title: 'Tổng tồn',
                      dataIndex: 'tongTonCoSo',
                      align: 'right',
                      render: (v, r) => (
                        <span className="so-tien">
                          {dinhDangSoLuong(v)} {r.donViCoSo}
                        </span>
                      ),
                    },
                    { title: 'Tồn tối thiểu', dataIndex: 'tonToiThieu', align: 'right' },
                    {
                      title: 'Giá trị tồn',
                      dataIndex: 'tongGiaTriTon',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                    },
                  ]}
                />
              ),
            },
            {
              key: 'canh-bao',
              label: `Cảnh báo kho (${dsCanhBaoLoc.filter((c) => !c.daXem).length} mới)`,
              children: (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      marginBottom: 12,
                    }}
                  >
                    <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
                      Hiển thị tối đa 30 thông báo gần nhất. Thông báo cũ hơn 15–30 ngày sẽ được hệ thống tự động dọn dẹp hằng ngày.
                    </Typography.Text>
                    <Space size={8}>
                      <Popconfirm
                        title="Xóa tất cả cảnh báo đã đọc?"
                        okText="Xóa"
                        cancelText="Hủy"
                        onConfirm={() => xoaHangLoatCanhBao.mutate({ chiDaXem: true })}
                      >
                        <Button
                          size="small"
                          icon={<DeleteOutlined />}
                          disabled={!dsCanhBaoLoc.some((c) => c.daXem)}
                          loading={xoaHangLoatCanhBao.isPending}
                        >
                          Xóa đã đọc
                        </Button>
                      </Popconfirm>
                      <Popconfirm
                        title="Xóa toàn bộ cảnh báo kho?"
                        description="Hành động này không thể hoàn tác."
                        okText="Xóa tất cả"
                        okButtonProps={{ danger: true }}
                        cancelText="Hủy"
                        onConfirm={() => xoaHangLoatCanhBao.mutate({ chiDaXem: false })}
                      >
                        <Button
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          disabled={dsCanhBaoLoc.length === 0}
                          loading={xoaHangLoatCanhBao.isPending}
                        >
                          Xóa tất cả
                        </Button>
                      </Popconfirm>
                    </Space>
                  </div>
                  <Table<CanhBaoKhoQt>
                    size="small"
                    rowKey="id"
                    loading={canhBao.isLoading}
                    dataSource={dsCanhBaoLoc}
                    pagination={{ pageSize: 10 }}
                    columns={[
                      {
                        title: 'Loại',
                        dataIndex: 'loai',
                        width: 140,
                        render: (v) => {
                          const t = layNhanTrangThai(v);
                          return <Tag color={t.mau}>{t.nhan}</Tag>;
                        },
                      },
                      {
                        title: 'Mức độ',
                        dataIndex: 'mucDo',
                        width: 115,
                        render: (v) => {
                          const t = layNhanTrangThai(v);
                          return <Tag color={t.mau}>{t.nhan}</Tag>;
                        },
                      },
                      { title: 'Nội dung cảnh báo', dataIndex: 'noiDung' },
                      {
                        title: 'Thời gian',
                        dataIndex: 'thoiGian',
                        width: 155,
                        render: (v) => dinhDangNgayGioVn(v),
                      },
                      {
                        title: 'Thao tác',
                        width: 170,
                        render: (_, r) => (
                          <Space size={6}>
                            {r.daXem ? (
                              <Tag color="default" style={{ marginInlineEnd: 0 }}>
                                Đã xem
                              </Tag>
                            ) : (
                              <Button
                                size="small"
                                icon={<CheckOutlined />}
                                onClick={() => danhDauDaXem.mutate(r.id)}
                              >
                                Đã xem
                              </Button>
                            )}
                            <Popconfirm
                              title="Xóa cảnh báo này?"
                              okText="Xóa"
                              okButtonProps={{ danger: true }}
                              cancelText="Hủy"
                              onConfirm={() => xoaCanhBao.mutate(r.id)}
                            >
                              <Button
                                size="small"
                                danger
                                type="text"
                                aria-label="Xóa cảnh báo"
                                icon={<DeleteOutlined />}
                              />
                            </Popconfirm>
                          </Space>
                        ),
                      },
                    ]}
                  />
                </div>
              ),
            },
            {
              key: 'phieu-huy',
              label: `Phiếu hủy hàng (${(phieuHuy.data || []).length})`,
              children: (
                <Table<PhieuHuyHangQt>
                  size="small"
                  loading={phieuHuy.isLoading}
                  rowKey="id"
                  dataSource={phieuHuy.data || []}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã phiếu', dataIndex: 'maPhieu', width: 140 },
                    { title: 'Thời gian', dataIndex: 'thoiGian', width: 155, render: (v) => dinhDangNgayGioVn(v) },
                    { title: 'Lý do hủy', dataIndex: 'lyDo' },
                    {
                      title: 'Chi phí hao hụt',
                      dataIndex: 'chiPhiHaoHut',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      width: 130,
                      render: (v) => {
                        const t = layNhanTrangThai(v);
                        return <Tag color={t.mau}>{t.nhan}</Tag>;
                      },
                    },
                    {
                      title: 'Thao tác',
                      width: 165,
                      render: (_, r) =>
                        r.trangThai === 'CHO_XAC_NHAN' ? (
                          <Space size={4}>
                            <Popconfirm
                              title="Xác nhận hủy lô hàng này và trừ tồn kho?"
                              onConfirm={() => xacNhanHuy.mutate(r.id)}
                            >
                              <Button size="small" type="primary" icon={<CheckOutlined />}>
                                Xác nhận
                              </Button>
                            </Popconfirm>
                            <Popconfirm
                              title="Hủy bỏ phiếu này?"
                              onConfirm={() => huyPhieuHuy.mutate(r.id)}
                            >
                              <Button size="small" danger icon={<CloseOutlined />}>
                                Hủy
                              </Button>
                            </Popconfirm>
                          </Space>
                        ) : (
                          '—'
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
