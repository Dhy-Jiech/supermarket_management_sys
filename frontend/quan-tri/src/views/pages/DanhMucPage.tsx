import React, { useMemo, useRef, useState } from 'react';
import {
  BarcodeOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  RollbackOutlined,
  SearchOutlined,
  StopOutlined,
} from '@ant-design/icons';
import { layNhanTrangThai } from '@sieuthi/shared';
import {
  Button,
  Card,
  Form,
  Input,
  type InputRef,
  InputNumber,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Tabs,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { DonViQuyDoiQt, HangHoaQt, NhomHangQt } from '../../models/types';
import { dinhDangNgayGioVn, dinhDangTienVnd } from '../../models/utils/dinhDang';
import { quanTriApi } from '../../models/services/quanTriApi';
import { useDanhMucQueries } from '../../viewmodels/useQuanTriQueries';

export const DanhMucPage: React.FC = () => {
  const [tuKhoa, setTuKhoa] = useState('');
  const [locNhom, setLocNhom] = useState<string | undefined>(undefined);
  const [locTrangThai, setLocTrangThai] = useState<string | undefined>(undefined);
  const [xemThungRac, setXemThungRac] = useState(false);

  const {
    nhomHang,
    hangHoa,
    taoNhomHang,
    capNhatNhomHang,
    xoaMemNhomHang,
    khoiPhucNhomHang,
    xoaVinhVienNhomHang,
    doiGia,
    taoHangHoa,
    capNhatHangHoa,
    xoaMemHangHoa,
    khoiPhucHangHoa,
    xoaVinhVienHangHoa,
  } = useDanhMucQueries(tuKhoa, xemThungRac);

  const [moHangModal, setMoHangModal] = useState(false);
  const [hangDangSua, setHangDangSua] = useState<HangHoaQt | null>(null);
  const [moNhomModal, setMoNhomModal] = useState(false);
  const [nhomDangSua, setNhomDangSua] = useState<NhomHangQt | null>(null);
  const [donViDoiGia, setDonViDoiGia] = useState<{ donVi: DonViQuyDoiQt; tenHang: string } | null>(
    null,
  );

  const [formHang] = Form.useForm();
  const [formNhom] = Form.useForm();
  const [formGia] = Form.useForm();
  const inputTenHangRef = useRef<InputRef>(null);
  const [dangQuetMa, setDangQuetMa] = useState(false);

  const xuLyQuetMaVachForm = async (maVachValue?: string) => {
    const mv = (maVachValue ?? formHang.getFieldValue('maVach'))?.toString().trim();
    if (!mv) return;
    setDangQuetMa(true);
    try {
      const res = await quanTriApi.quetMaVach(mv);
      if (res) {
        formHang.setFieldsValue({
          tenHang: res.tenHang || formHang.getFieldValue('tenHang'),
          nhomHangId: res.nhomHangId || formHang.getFieldValue('nhomHangId'),
          giaBanCoSo: res.giaBan != null ? Number(res.giaBan) : formHang.getFieldValue('giaBanCoSo'),
          donViCoSo: res.donViCoSo || res.tenDonVi || formHang.getFieldValue('donViCoSo') || 'Cái',
          loaiHang: res.loaiHang || formHang.getFieldValue('loaiHang') || 'THUONG',
        });
        message.success(
          res.nguonTraCuu === 'MO_RONG'
            ? `Đã tìm thấy thông tin sản phẩm mở rộng cho mã "${mv}"!`
            : `Đã tìm thấy sản phẩm "${res.tenHang}" và tự động điền danh mục, giá bán!`
        );
      }
    } catch {
      message.info(`Mã vạch "${mv}" chưa có trong hệ thống. Vui lòng nhập thông tin để tạo mới.`);
      setTimeout(() => {
        inputTenHangRef.current?.focus();
      }, 100);
    } finally {
      setDangQuetMa(false);
    }
  };

  const dsHangLoc = useMemo(() => {
    return (hangHoa.data || []).filter((h) => {
      if (locNhom && h.nhomHangId !== locNhom) return false;
      if (locTrangThai && h.trangThai !== locTrangThai) return false;
      return true;
    });
  }, [hangHoa.data, locNhom, locTrangThai]);

  const dsNhomLoc = useMemo(() => {
    const q = tuKhoa.trim().toLowerCase();
    if (!q) return nhomHang.data || [];
    return (nhomHang.data || []).filter(
      (n) => n.maNhom.toLowerCase().includes(q) || n.tenNhom.toLowerCase().includes(q),
    );
  }, [nhomHang.data, tuKhoa]);

  const xuLyLuuHang = async () => {
    const vals = await formHang.validateFields();
    if (hangDangSua) {
      await capNhatHangHoa.mutateAsync({
        id: hangDangSua.id,
        body: {
          tenHang: vals.tenHang,
          maVach: vals.maVach || undefined,
          nhomHangId: vals.nhomHangId,
          loaiHang: vals.loaiHang,
          donViCoSo: vals.donViCoSo,
          tonToiThieu: Number(vals.tonToiThieu ?? 0),
        },
      });
    } else {
      await taoHangHoa.mutateAsync({
        maHang: vals.maHang,
        tenHang: vals.tenHang,
        maVach: vals.maVach || undefined,
        nhomHangId: vals.nhomHangId,
        loaiHang: vals.loaiHang || 'THUONG',
        donViCoSo: vals.donViCoSo || 'Cái',
        giaBan: Number(vals.giaBanCoSo),
        giaBanCoSo: Number(vals.giaBanCoSo),
        tonToiThieu: Number(vals.tonToiThieu ?? 5),
      });
    }
    formHang.resetFields();
    setHangDangSua(null);
    setMoHangModal(false);
  };

  const xuLyLuuNhom = async () => {
    const vals = await formNhom.validateFields();
    if (nhomDangSua) {
      await capNhatNhomHang.mutateAsync({
        id: nhomDangSua.id,
        tenNhom: vals.tenNhom,
        moTa: vals.moTa,
        mucCanhBao1: Number(vals.mucCanhBao1 ?? 30),
        mucCanhBao2: Number(vals.mucCanhBao2 ?? 7),
      });
    } else {
      await taoNhomHang.mutateAsync({
        maNhom: vals.maNhom,
        tenNhom: vals.tenNhom,
        moTa: vals.moTa,
        mucCanhBao1: Number(vals.mucCanhBao1 ?? 30),
        mucCanhBao2: Number(vals.mucCanhBao2 ?? 7),
      });
    }
    formNhom.resetFields();
    setNhomDangSua(null);
    setMoNhomModal(false);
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
          Danh mục Hàng hóa, Nhóm hàng & Bảng giá
        </Typography.Title>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm mã, tên, mã vạch..."
            style={{ width: 240 }}
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
          />
          <Select
            allowClear
            placeholder="Lọc nhóm hàng"
            style={{ width: 180 }}
            value={locNhom}
            onChange={setLocNhom}
            options={(nhomHang.data || []).map((n) => ({ value: n.id, label: n.tenNhom }))}
          />
          <Select
            allowClear
            placeholder="Trạng thái"
            style={{ width: 150 }}
            value={locTrangThai}
            onChange={setLocTrangThai}
            options={[
              { value: 'DANG_BAN', label: layNhanTrangThai('DANG_BAN').nhan },
              { value: 'NGUNG_BAN', label: layNhanTrangThai('NGUNG_BAN').nhan },
            ]}
          />
          {(tuKhoa || locNhom || locTrangThai) && (
            <Button
              onClick={() => {
                setTuKhoa('');
                setLocNhom(undefined);
                setLocTrangThai(undefined);
              }}
            >
              Xóa lọc
            </Button>
          )}
          <Segmented
            value={xemThungRac ? 'thung-rac' : 'dang-dung'}
            onChange={(val) => setXemThungRac(val === 'thung-rac')}
            options={[
              { label: 'Đang sử dụng', value: 'dang-dung' },
              { label: 'Thùng rác (Đã xóa gần đây)', value: 'thung-rac' },
            ]}
          />
        </Space>
      </div>

      <Card>
        <Tabs
          items={[
            {
              key: 'hang-hoa',
              label: `Hàng hóa (${dsHangLoc.length})`,
              children: (
                <div>
                  <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end' }}>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => {
                        setHangDangSua(null);
                        formHang.resetFields();
                        setMoHangModal(true);
                      }}
                    >
                      Thêm hàng hóa
                    </Button>
                  </div>
                  <Table<HangHoaQt>
                    size="small"
                    rowKey="id"
                    loading={hangHoa.isLoading}
                    dataSource={dsHangLoc}
                    pagination={{ pageSize: 10 }}
                    columns={[
                      { title: 'Mã hàng', dataIndex: 'maHang', width: 110 },
                      { title: 'Tên hàng hóa', dataIndex: 'tenHang' },
                      { title: 'Nhóm', dataIndex: 'tenNhom', width: 140, render: (v) => v || '—' },
                      { title: 'Mã vạch', dataIndex: 'maVach', width: 130, render: (v) => v || '—' },
                      {
                        title: 'Loại',
                        dataIndex: 'loaiHang',
                        width: 120,
                        render: (v) => {
                          const t = layNhanTrangThai(v);
                          return <Tag color={t.mau}>{t.nhan}</Tag>;
                        },
                      },
                      {
                        title: 'Đơn vị & Giá bán',
                        key: 'donVi',
                        render: (_, r) => (
                          <Space direction="vertical" size={2}>
                            {r.donViQuyDoi.map((dv) => (
                              <Space key={dv.id} size={6}>
                                <span className="so-tien">
                                  {dv.tenDV} (x{dv.heSoQuyDoi}):{' '}
                                  <strong>{dinhDangTienVnd(dv.giaBan)}</strong>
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
                        title: xemThungRac ? 'Đã xóa lúc' : 'Trạng thái',
                        dataIndex: xemThungRac ? 'daXoaLuc' : 'trangThai',
                        width: 145,
                        render: (v: string) => {
                          if (xemThungRac) return v ? dinhDangNgayGioVn(v) : '—';
                          const t = layNhanTrangThai(v);
                          return <Tag color={t.mau}>{t.nhan}</Tag>;
                        },
                      },
                      {
                        title: 'Thao tác',
                        width: 245,
                        render: (_, r) =>
                          xemThungRac ? (
                            <Space size={4}>
                              <Button
                                size="small"
                                type="primary"
                                icon={<RollbackOutlined />}
                                onClick={() => khoiPhucHangHoa.mutate(r.id)}
                              >
                                Khôi phục
                              </Button>
                              <Popconfirm
                                title="Xóa vĩnh viễn hàng hóa này?"
                                description="Hành động này không thể hoàn tác."
                                onConfirm={() => xoaVinhVienHangHoa.mutate(r.id)}
                              >
                                <Button size="small" danger icon={<DeleteOutlined />}>
                                  Xóa vĩnh viễn
                                </Button>
                              </Popconfirm>
                            </Space>
                          ) : (
                            <Space size={4}>
                              <Button
                                size="small"
                                icon={<EditOutlined />}
                                onClick={() => {
                                  setHangDangSua(r);
                                  formHang.setFieldsValue({
                                    maHang: r.maHang,
                                    tenHang: r.tenHang,
                                    maVach: r.maVach,
                                    nhomHangId: r.nhomHangId,
                                    loaiHang: r.loaiHang,
                                    donViCoSo: r.donViCoSo,
                                    tonToiThieu: r.tonToiThieu,
                                  });
                                  setMoHangModal(true);
                                }}
                              >
                                Sửa
                              </Button>
                              <Popconfirm
                                title={
                                  r.trangThai === 'DANG_BAN'
                                    ? 'Chuyển hàng này sang Ngừng bán?'
                                    : 'Mở bán lại hàng này?'
                                }
                                onConfirm={() =>
                                  capNhatHangHoa.mutate({
                                    id: r.id,
                                    body: {
                                      trangThai: r.trangThai === 'DANG_BAN' ? 'NGUNG_BAN' : 'DANG_BAN',
                                    },
                                  })
                                }
                              >
                                <Button
                                  size="small"
                                  danger={r.trangThai === 'DANG_BAN'}
                                  icon={<StopOutlined />}
                                >
                                  {r.trangThai === 'DANG_BAN' ? 'Ngừng' : 'Mở bán'}
                                </Button>
                              </Popconfirm>
                              <Popconfirm
                                title="Chuyển hàng hóa vào Thùng rác?"
                                description="Có thể khôi phục trong mục Thùng rác."
                                onConfirm={() => xoaMemHangHoa.mutate(r.id)}
                              >
                                <Button size="small" danger icon={<DeleteOutlined />}>
                                  Xóa
                                </Button>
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
              key: 'nhom-hang',
              label: `Nhóm hàng (${dsNhomLoc.length})`,
              children: (
                <div>
                  <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end' }}>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => {
                        setNhomDangSua(null);
                        formNhom.resetFields();
                        setMoNhomModal(true);
                      }}
                    >
                      Thêm nhóm hàng
                    </Button>
                  </div>
                  <Table<NhomHangQt>
                    size="small"
                    rowKey="id"
                    loading={nhomHang.isLoading}
                    dataSource={dsNhomLoc}
                    pagination={{ pageSize: 10 }}
                    columns={[
                      { title: 'Mã nhóm', dataIndex: 'maNhom', width: 120 },
                      { title: 'Tên nhóm hàng', dataIndex: 'tenNhom' },
                      { title: 'Số mặt hàng', dataIndex: 'soHangHoa', align: 'right', width: 120 },
                      {
                        title: 'Cảnh báo hạn mặc định (ngày)',
                        key: 'cb',
                        width: 210,
                        render: (_, r) => `Mức 1: ${r.mucCanhBao1} | Mức 2: ${r.mucCanhBao2}`,
                      },
                      {
                        title: 'Thao tác',
                        width: 220,
                        render: (_, r) =>
                          xemThungRac ? (
                            <Space size={4}>
                              <Button
                                size="small"
                                type="primary"
                                icon={<RollbackOutlined />}
                                onClick={() => khoiPhucNhomHang.mutate(r.id)}
                              >
                                Khôi phục
                              </Button>
                              <Popconfirm
                                title="Xóa vĩnh viễn nhóm hàng này?"
                                onConfirm={() => xoaVinhVienNhomHang.mutate(r.id)}
                              >
                                <Button size="small" danger icon={<DeleteOutlined />}>
                                  Xóa vĩnh viễn
                                </Button>
                              </Popconfirm>
                            </Space>
                          ) : (
                            <Space size={4}>
                              <Button
                                size="small"
                                icon={<EditOutlined />}
                                onClick={() => {
                                  setNhomDangSua(r);
                                  formNhom.setFieldsValue(r);
                                  setMoNhomModal(true);
                                }}
                              >
                                Sửa
                              </Button>
                              <Popconfirm
                                title="Chuyển nhóm hàng vào Thùng rác?"
                                onConfirm={() => xoaMemNhomHang.mutate(r.id)}
                              >
                                <Button size="small" danger icon={<DeleteOutlined />}>
                                  Xóa
                                </Button>
                              </Popconfirm>
                            </Space>
                          ),
                      },
                    ]}
                  />
                </div>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={hangDangSua ? `Cập nhật hàng hóa: ${hangDangSua.tenHang}` : 'Thêm hàng hóa mới'}
        open={moHangModal}
        onCancel={() => {
          setMoHangModal(false);
          setHangDangSua(null);
        }}
        onOk={() => void xuLyLuuHang()}
        confirmLoading={taoHangHoa.isPending || capNhatHangHoa.isPending}
      >
        <Form form={formHang} layout="vertical">
          {!hangDangSua && (
            <Form.Item name="maHang" label="Mã hàng" rules={[{ required: true }]}>
              <Input placeholder="SP001" />
            </Form.Item>
          )}
          <Form.Item name="tenHang" label="Tên hàng hóa" rules={[{ required: true }]}>
            <Input ref={inputTenHangRef} placeholder="Nước suối Aquafina 500ml" />
          </Form.Item>
          <Form.Item name="nhomHangId" label="Nhóm hàng" rules={[{ required: true }]}>
            <Select
              options={(nhomHang.data || []).map((n) => ({ value: n.id, label: n.tenNhom }))}
              placeholder="Chọn nhóm hàng"
            />
          </Form.Item>
          <Form.Item
            name="maVach"
            label="Mã vạch (Quét hoặc nhấn Enter để tự động điền)"
            extra="Nhấn Enter sau khi quét để tự động tra cứu danh mục & giá"
          >
            <Input
              placeholder="893... (nhấn Enter để tra cứu)"
              prefix={<BarcodeOutlined />}
              onPressEnter={(e) => {
                e.preventDefault();
                void xuLyQuetMaVachForm((e.target as HTMLInputElement).value);
              }}
              disabled={dangQuetMa}
            />
          </Form.Item>
          <Form.Item name="loaiHang" label="Loại hàng" initialValue="THUONG">
            <Select
              options={[
                { value: 'THUONG', label: layNhanTrangThai('THUONG').nhan },
                { value: 'CAN_KY', label: layNhanTrangThai('CAN_KY').nhan },
                { value: 'COMBO', label: layNhanTrangThai('COMBO').nhan },
              ]}
            />
          </Form.Item>
          <Form.Item name="donViCoSo" label="Đơn vị cơ sở" initialValue="Cái" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="tonToiThieu" label="Tồn tối thiểu cảnh báo" initialValue={5}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          {!hangDangSua && (
            <Form.Item name="giaBanCoSo" label="Giá bán cơ sở (đồng)" rules={[{ required: true }]}>
              <InputNumber min={0} step={500} style={{ width: '100%' }} />
            </Form.Item>
          )}
        </Form>
      </Modal>

      <Modal
        title={nhomDangSua ? `Sửa nhóm hàng: ${nhomDangSua.tenNhom}` : 'Thêm nhóm hàng mới'}
        open={moNhomModal}
        onCancel={() => {
          setMoNhomModal(false);
          setNhomDangSua(null);
        }}
        onOk={() => void xuLyLuuNhom()}
        confirmLoading={taoNhomHang.isPending || capNhatNhomHang.isPending}
      >
        <Form form={formNhom} layout="vertical">
          {!nhomDangSua && (
            <Form.Item name="maNhom" label="Mã nhóm" rules={[{ required: true }]}>
              <Input placeholder="DO_UONG" />
            </Form.Item>
          )}
          <Form.Item name="tenNhom" label="Tên nhóm hàng" rules={[{ required: true }]}>
            <Input placeholder="Đồ uống giải khát" />
          </Form.Item>
          <Form.Item name="moTa" label="Mô tả">
            <Input />
          </Form.Item>
          <Form.Item name="mucCanhBao1" label="Cảnh báo cận hạn mức 1 (ngày)" initialValue={30}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="mucCanhBao2" label="Cảnh báo cận hạn mức 2 (ngày)" initialValue={7}>
            <InputNumber min={1} style={{ width: '100%' }} />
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
