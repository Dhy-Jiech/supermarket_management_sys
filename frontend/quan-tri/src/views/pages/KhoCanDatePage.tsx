import React, { useEffect, useMemo, useState } from 'react';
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
import { ChipTrangThai, OAnhSanPham } from '../components/BentoTableCells';

interface KhoCanDatePageProps {
  tabBanDau?: string;
  thongBaoNoiBatId?: string | null;
}

export const KhoCanDatePage: React.FC<KhoCanDatePageProps> = ({
  tabBanDau,
  thongBaoNoiBatId,
}) => {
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

  const [tabDangChon, setTabDangChon] = useState<string>(tabBanDau || 'lo-hang');

  useEffect(() => {
    if (tabBanDau) {
      setTabDangChon(tabBanDau);
    }
  }, [tabBanDau, thongBaoNoiBatId]);

  useEffect(() => {
    if (tabDangChon !== 'canh-bao' || !thongBaoNoiBatId) return;
    const t = setTimeout(() => {
      const el = document.querySelector(`[data-row-key="${thongBaoNoiBatId}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
    return () => clearTimeout(t);
  }, [tabDangChon, thongBaoNoiBatId, canhBao.data]);
  const [tuKhoa, setTuKhoa] = useState('');
  const [locTrangThai, setLocTrangThai] = useState<string | undefined>(undefined);
  const [locTon, setLocTon] = useState<'tat-ca' | 'con-ton' | 'het-ton'>('tat-ca');
  const [trangLo, setTrangLo] = useState(1);
  const [loSuaCanhBao, setLoSuaCanhBao] = useState<LoHangQt | null>(null);
  const [formLo] = Form.useForm();

  const chuanHoaTim = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();

  const q = chuanHoaTim(tuKhoa.trim());

  const dsLoLoc = useMemo(() => {
    return (loHang.data || []).filter((r) => {
      if (locTon === 'con-ton' && r.slTon <= 0) return false;
      if (locTon === 'het-ton' && r.slTon > 0) return false;

      if (locTrangThai) {
        if (locTrangThai === 'CAN_DATE') {
          if (r.trangThai !== 'CAN_DATE_1' && r.trangThai !== 'CAN_DATE_2') return false;
        } else if (locTrangThai === 'HET_TON') {
          if (r.slTon > 0) return false;
        } else if (locTrangThai === 'CON_HAN' || locTrangThai === 'CON_HANG') {
          if (r.trangThai !== 'CON_HAN') return false;
        } else if (
          locTrangThai === 'CAN_DATE_1' ||
          locTrangThai === 'CAN_DATE_2' ||
          locTrangThai === 'HET_HAN'
        ) {
          if (r.trangThai !== locTrangThai) return false;
        }
      }
      if (!q) return true;
      return (
        chuanHoaTim(r.maLo).includes(q) ||
        chuanHoaTim(r.tenHang).includes(q) ||
        chuanHoaTim(r.maHang).includes(q)
      );
    });
  }, [loHang.data, locTrangThai, locTon, q]);

  const dsTonLoc = useMemo(() => {
    return (tonKho.data || []).filter((r) => {
      if (!q) return true;
      return chuanHoaTim(r.maHang).includes(q) || chuanHoaTim(r.tenHang).includes(q);
    });
  }, [tonKho.data, q]);

  const dsCanhBaoLoc = useMemo(() => {
    return (canhBao.data || []).filter((r) => {
      if (locTrangThai && r.mucDo !== locTrangThai && r.loai !== locTrangThai) return false;
      if (!q) return true;
      return (
        chuanHoaTim(r.noiDung).includes(q) ||
        chuanHoaTim(r.tenHang || '').includes(q) ||
        chuanHoaTim(r.maLo || '').includes(q)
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
      <Card className="qt-bento-table-card" bordered={false}>
        <div className="qt-filter-bar">
          <Space wrap>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Tìm mã lô, mã hàng, tên sản phẩm..."
              style={{ width: 260 }}
              value={tuKhoa}
              onChange={(e) => {
                setTuKhoa(e.target.value);
                setTrangLo(1);
              }}
            />
            {tabDangChon === 'canh-bao' ? (
              <Select
                allowClear
                placeholder="Lọc mức độ cảnh báo"
                style={{ width: 190 }}
                value={locTrangThai}
                onChange={(v) => {
                  setLocTrangThai(v);
                  setTrangLo(1);
                }}
                options={[
                  { value: 'KHAN_CAP', label: layNhanTrangThai('KHAN_CAP').nhan },
                  { value: 'CANH_BAO', label: layNhanTrangThai('CANH_BAO').nhan },
                  { value: 'CAN_DATE', label: layNhanTrangThai('CAN_DATE').nhan },
                  { value: 'HET_HAN', label: layNhanTrangThai('HET_HAN').nhan },
                  { value: 'TON_THAP', label: layNhanTrangThai('TON_THAP').nhan },
                ]}
              />
            ) : (
              <>
                <Select
                  allowClear
                  placeholder="Lọc trạng thái lô"
                  style={{ width: 200 }}
                  value={locTrangThai}
                  onChange={(v) => {
                    setLocTrangThai(v);
                    setTrangLo(1);
                  }}
                  options={[
                    { value: 'CON_HAN', label: layNhanTrangThai('CON_HAN').nhan },
                    { value: 'CAN_DATE', label: 'Cận hạn (Mức 1 & 2)' },
                    { value: 'CAN_DATE_1', label: layNhanTrangThai('CAN_DATE_1').nhan },
                    { value: 'CAN_DATE_2', label: layNhanTrangThai('CAN_DATE_2').nhan },
                    { value: 'HET_HAN', label: layNhanTrangThai('HET_HAN').nhan },
                    { value: 'HET_TON', label: layNhanTrangThai('HET_TON').nhan },
                  ]}
                />
                <Select
                  style={{ width: 150 }}
                  value={locTon}
                  onChange={(v) => {
                    setLocTon(v);
                    setTrangLo(1);
                  }}
                  options={[
                    { value: 'tat-ca', label: 'Tất cả tồn lô' },
                    { value: 'con-ton', label: 'Chỉ lô còn tồn' },
                    { value: 'het-ton', label: 'Chỉ lô hết tồn' },
                  ]}
                />
              </>
            )}
            {(tuKhoa || locTrangThai || locTon !== 'tat-ca') && (
              <Button
                onClick={() => {
                  setTuKhoa('');
                  setLocTrangThai(undefined);
                  setLocTon('tat-ca');
                  setTrangLo(1);
                }}
              >
                Xóa lọc
              </Button>
            )}
          </Space>
        </div>

        <Tabs
          activeKey={tabDangChon}
          onChange={(k) => {
            setTabDangChon(k);
            setLocTrangThai(undefined);
            setTrangLo(1);
          }}
          items={[
            {
              key: 'lo-hang',
              label: `Lô hàng FEFO (${dsLoLoc.length})`,
              children: (
                <Table<LoHangQt>
                  rowKey="id"
                  loading={loHang.isLoading}
                  dataSource={dsLoLoc}
                  pagination={{
                    current: trangLo,
                    pageSize: 10,
                    onChange: (page) => setTrangLo(page),
                  }}
                  scroll={{ x: 860 }}
                  columns={[
                    {
                      title: 'Sản phẩm & Lô',
                      dataIndex: 'tenHang',
                      width: 280,
                      render: (_, r) => (
                        <OAnhSanPham
                          ten={r.tenHang}
                          ma={r.maHang}
                          phuDe={`Lô ${r.maLo} · ${r.maHang} · ${r.donViCoSo}`}
                        />
                      ),
                    },
                    {
                      title: 'Hạn sử dụng',
                      dataIndex: 'hanSuDung',
                      width: 115,
                      render: (v) => dinhDangNgayVn(v),
                    },
                    {
                      title: 'Tồn lô',
                      dataIndex: 'slTon',
                      align: 'right',
                      render: (v, r) => (
                        <span className="so-tien">
                          <strong>{dinhDangSoLuong(v)}</strong> {r.donViCoSo}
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
                      width: 140,
                      render: (v) => <ChipTrangThai ma={v} />,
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
                  loading={tonKho.isLoading}
                  rowKey="hangHoaId"
                  dataSource={dsTonLoc}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 760 }}
                  columns={[
                    {
                      title: 'Sản phẩm',
                      dataIndex: 'tenHang',
                      render: (_, r) => (
                        <OAnhSanPham
                          ten={r.tenHang}
                          ma={r.maHang}
                          phuDe={`${r.maHang} · ĐVT: ${r.donViCoSo}`}
                        />
                      ),
                    },
                    {
                      title: 'Tổng tồn',
                      dataIndex: 'tongTonCoSo',
                      align: 'right',
                      render: (v, r) => (
                        <span className="so-tien">
                          <strong>{dinhDangSoLuong(v)}</strong> {r.donViCoSo}
                        </span>
                      ),
                    },
                    { title: 'Tồn tối thiểu', dataIndex: 'tonToiThieu', align: 'right' },
                    {
                      title: 'Giá trị tồn',
                      dataIndex: 'tongGiaTriTon',
                      align: 'right',
                      render: (v) => <strong className="so-tien">{dinhDangTienVnd(v)}</strong>,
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
                    rowKey="id"
                    loading={canhBao.isLoading}
                    dataSource={dsCanhBaoLoc}
                    pagination={{ pageSize: 10 }}
                    scroll={{ x: 820 }}
                    onRow={(record) => ({
                      style:
                        thongBaoNoiBatId && record.id === thongBaoNoiBatId
                          ? {
                              background: 'var(--ds-accent-soft)',
                              boxShadow: 'inset 3px 0 0 var(--ds-accent)',
                            }
                          : undefined,
                    })}
                    columns={[
                      {
                        title: 'Loại',
                        dataIndex: 'loai',
                        width: 145,
                        render: (v) => <ChipTrangThai ma={v} />,
                      },
                      {
                        title: 'Mức độ',
                        dataIndex: 'mucDo',
                        width: 120,
                        render: (v) => <ChipTrangThai ma={v} />,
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
                              <ChipTrangThai ma="DA_XEM" nhanTuyChinh="Đã xem" bienThe="neutral" />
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
                  loading={phieuHuy.isLoading}
                  rowKey="id"
                  dataSource={phieuHuy.data || []}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 820 }}
                  columns={[
                    { title: 'Mã phiếu', dataIndex: 'maPhieu', width: 140 },
                    { title: 'Thời gian', dataIndex: 'thoiGian', width: 155, render: (v) => dinhDangNgayGioVn(v) },
                    { title: 'Lý do hủy', dataIndex: 'lyDo' },
                    {
                      title: 'Chi phí hao hụt',
                      dataIndex: 'chiPhiHaoHut',
                      align: 'right',
                      render: (v) => <strong className="so-tien">{dinhDangTienVnd(v)}</strong>,
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      width: 135,
                      render: (v) => <ChipTrangThai ma={v} />,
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
