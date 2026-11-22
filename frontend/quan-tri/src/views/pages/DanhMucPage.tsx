import React, { useMemo, useRef, useState } from 'react';
import {
  BarcodeOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  RollbackOutlined,
  SearchOutlined,
  StopOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { layNhanTrangThai } from '@sieuthi/shared';
import {
  Alert,
  Button,
  Card,
  Divider,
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
    capNhatDonViQuyDoi,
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
  const [donViQuyDoiForm, setDonViQuyDoiForm] = useState<
    {
      key: string;
      id?: string;
      tenDv: string;
      heSoQuyDoi: number;
      giaBan: number;
      giaNhap: number;
      maVach: string;
    }[]
  >([]);
  const [hangQuyDoiModal, setHangQuyDoiModal] = useState<HangHoaQt | null>(null);
  const [dsQuyDoiRieng, setDsQuyDoiRieng] = useState<
    {
      key: string;
      id?: string;
      tenDv: string;
      heSoQuyDoi: number;
      giaBan: number;
      giaNhap: number;
      maVach: string;
    }[]
  >([]);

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
    return (nhomHang.data || []).filter((n) => {
      if (locTrangThai && (n.trangThai || 'DANG_BAN') !== locTrangThai) return false;
      if (!q) return true;
      return n.maNhom.toLowerCase().includes(q) || n.tenNhom.toLowerCase().includes(q);
    });
  }, [nhomHang.data, tuKhoa, locTrangThai]);

  const xuLyLuuHang = async () => {
    const vals = await formHang.validateFields();
    const dsQuyDoiHopLe = donViQuyDoiForm
      .filter((d) => d.tenDv.trim() && d.heSoQuyDoi > 0)
      .map((d) => ({
        id: d.id,
        tenDv: d.tenDv.trim(),
        heSoQuyDoi: Number(d.heSoQuyDoi),
        giaBan: Number(d.giaBan ?? 0),
        giaNhap: Number(d.giaNhap ?? 0),
        maVach: d.maVach.trim() || undefined,
      }));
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
          donViQuyDoiList: dsQuyDoiHopLe,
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
        donViQuyDoiList: dsQuyDoiHopLe,
      });
    }
    formHang.resetFields();
    setHangDangSua(null);
    setDonViQuyDoiForm([]);
    setMoHangModal(false);
  };

  const moModalQuyDoiRieng = (r: HangHoaQt) => {
    setHangQuyDoiModal(r);
    setDsQuyDoiRieng(
      r.donViQuyDoi
        .filter((d) => !d.laCoSo)
        .map((d) => ({
          key: d.id,
          id: d.id,
          tenDv: d.tenDV,
          heSoQuyDoi: d.heSoQuyDoi,
          giaBan: d.giaBan,
          giaNhap: d.giaNhap ?? 0,
          maVach: d.maVach || '',
        })),
    );
  };

  const xuLyLuuQuyDoiRieng = async () => {
    if (!hangQuyDoiModal) return;
    for (const d of dsQuyDoiRieng) {
      if (!d.tenDv.trim()) {
        message.warning('Vui lòng nhập đầy đủ Tên đơn vị quy đổi');
        return;
      }
      if (d.heSoQuyDoi <= 0) {
        message.warning(`Hệ số quy đổi của "${d.tenDv}" phải lớn hơn 0`);
        return;
      }
    }
    await capNhatDonViQuyDoi.mutateAsync({
      hangHoaId: hangQuyDoiModal.id,
      danhSach: dsQuyDoiRieng.map((d) => ({
        id: d.id,
        tenDv: d.tenDv.trim(),
        heSoQuyDoi: Number(d.heSoQuyDoi),
        giaBan: Number(d.giaBan ?? 0),
        giaNhap: Number(d.giaNhap ?? 0),
        maVach: d.maVach.trim() || undefined,
      })),
    });
    setHangQuyDoiModal(null);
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
                        setDonViQuyDoiForm([]);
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
                        width: 155,
                        render: (v: string, r) => {
                          if (xemThungRac) return v ? dinhDangNgayGioVn(v) : '—';
                          const t = layNhanTrangThai(v);
                          return (
                            <Space direction="vertical" size={2}>
                              <Tag color={t.mau}>{t.nhan}</Tag>
                              {r.trangThaiNhom === 'NGUNG_BAN' && (
                                <Tag color="error">Nhóm ngừng bán</Tag>
                              )}
                            </Space>
                          );
                        },
                      },
                      {
                        title: 'Thao tác',
                        width: 195,
                        render: (_, r) =>
                          xemThungRac ? (
                            <Space size={4} wrap>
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
                                description="Mục này sẽ bị xóa khỏi danh mục quản lý và không thể khôi phục. Dữ liệu lịch sử hóa đơn/báo cáo cũ vẫn được giữ nguyên."
                                okText="Xóa vĩnh viễn"
                                cancelText="Hủy"
                                okButtonProps={{ danger: true }}
                                onConfirm={() => xoaVinhVienHangHoa.mutate(r.id)}
                              >
                                <Button size="small" danger icon={<DeleteOutlined />}>
                                  Xóa vĩnh viễn
                                </Button>
                              </Popconfirm>
                            </Space>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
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
                                    setDonViQuyDoiForm(
                                      r.donViQuyDoi
                                        .filter((d) => !d.laCoSo)
                                        .map((d) => ({
                                          key: d.id,
                                          id: d.id,
                                          tenDv: d.tenDV,
                                          heSoQuyDoi: d.heSoQuyDoi,
                                          giaBan: d.giaBan,
                                          giaNhap: d.giaNhap ?? 0,
                                          maVach: d.maVach || '',
                                        })),
                                    );
                                    setMoHangModal(true);
                                  }}
                                >
                                  Sửa
                                </Button>
                                <Button
                                  size="small"
                                  icon={<SwapOutlined />}
                                  onClick={() => moModalQuyDoiRieng(r)}
                                >
                                  Quy đổi ĐVT
                                </Button>
                              </Space>
                              <Space size={4}>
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
                            </div>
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
                        title: xemThungRac ? 'Đã xóa lúc' : 'Trạng thái',
                        dataIndex: xemThungRac ? 'daXoaLuc' : 'trangThai',
                        width: 135,
                        render: (v: string) => {
                          if (xemThungRac) return v ? dinhDangNgayGioVn(v) : '—';
                          const t = layNhanTrangThai(v || 'DANG_BAN');
                          return <Tag color={t.mau}>{t.nhan}</Tag>;
                        },
                      },
                      {
                        title: 'Thao tác',
                        width: 245,
                        render: (_, r) =>
                          xemThungRac ? (
                            <Space size={4} wrap>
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
                                description="Nhóm hàng sẽ bị xóa khỏi danh mục quản lý và không thể khôi phục. Dữ liệu lịch sử hóa đơn/báo cáo cũ vẫn được giữ nguyên."
                                okText="Xóa vĩnh viễn"
                                cancelText="Hủy"
                                okButtonProps={{ danger: true }}
                                onConfirm={() => xoaVinhVienNhomHang.mutate(r.id)}
                              >
                                <Button size="small" danger icon={<DeleteOutlined />}>
                                  Xóa vĩnh viễn
                                </Button>
                              </Popconfirm>
                            </Space>
                          ) : (
                            <Space size={4} wrap>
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
                                title={
                                  (r.trangThai || 'DANG_BAN') === 'DANG_BAN'
                                    ? `Ngừng bán danh mục "${r.tenNhom}"?`
                                    : `Mở bán lại danh mục "${r.tenNhom}"?`
                                }
                                description={
                                  (r.trangThai || 'DANG_BAN') === 'DANG_BAN'
                                    ? `Toàn bộ ${r.soHangHoa} sản phẩm thuộc danh mục này sẽ tự động bị chặn bán trên máy POS.`
                                    : 'Các sản phẩm đang bán trong danh mục này sẽ được phép bán trở lại trên POS.'
                                }
                                onConfirm={() =>
                                  capNhatNhomHang.mutate({
                                    id: r.id,
                                    trangThai:
                                      (r.trangThai || 'DANG_BAN') === 'DANG_BAN'
                                        ? 'NGUNG_BAN'
                                        : 'DANG_BAN',
                                  })
                                }
                              >
                                <Button
                                  size="small"
                                  danger={(r.trangThai || 'DANG_BAN') === 'DANG_BAN'}
                                  icon={<StopOutlined />}
                                >
                                  {(r.trangThai || 'DANG_BAN') === 'DANG_BAN' ? 'Ngừng' : 'Mở bán'}
                                </Button>
                              </Popconfirm>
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

        <Divider orientation="left" style={{ margin: '12px 0' }}>
          Đơn vị quy đổi khác (VD: 1 Cọc = 6 Chai)
        </Divider>
        <Space direction="vertical" size={8} style={{ width: '100%' }}>
          <Button
            icon={<PlusOutlined />}
            onClick={() =>
              setDonViQuyDoiForm((prev) => [
                ...prev,
                {
                  key: `qd-${Date.now()}-${prev.length}`,
                  tenDv: '',
                  heSoQuyDoi: 6,
                  giaBan: 0,
                  giaNhap: 0,
                  maVach: '',
                },
              ])
            }
          >
            Thêm đơn vị quy đổi
          </Button>
          {donViQuyDoiForm.length > 0 && (
            <Table
              size="small"
              rowKey="key"
              pagination={false}
              dataSource={donViQuyDoiForm}
              columns={[
                {
                  title: 'Tên ĐVT',
                  width: 110,
                  render: (_, r, idx) => (
                    <Input
                      size="small"
                      placeholder="Cọc / Thùng"
                      value={r.tenDv}
                      onChange={(e) =>
                        setDonViQuyDoiForm((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, tenDv: e.target.value } : x)),
                        )
                      }
                    />
                  ),
                },
                {
                  title: 'Hệ số QĐ',
                  width: 90,
                  render: (_, r, idx) => (
                    <InputNumber
                      size="small"
                      min={0.001}
                      step={1}
                      style={{ width: '100%' }}
                      value={r.heSoQuyDoi}
                      onChange={(v) =>
                        setDonViQuyDoiForm((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, heSoQuyDoi: Number(v ?? 1) } : x,
                          ),
                        )
                      }
                    />
                  ),
                },
                {
                  title: 'Giá bán (đ)',
                  width: 120,
                  render: (_, r, idx) => (
                    <InputNumber
                      size="small"
                      min={0}
                      step={1000}
                      style={{ width: '100%' }}
                      value={r.giaBan}
                      onChange={(v) =>
                        setDonViQuyDoiForm((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, giaBan: Number(v ?? 0) } : x)),
                        )
                      }
                    />
                  ),
                },
                {
                  title: 'Giá nhập (đ)',
                  width: 120,
                  render: (_, r, idx) => (
                    <InputNumber
                      size="small"
                      min={0}
                      step={1000}
                      style={{ width: '100%' }}
                      value={r.giaNhap}
                      onChange={(v) =>
                        setDonViQuyDoiForm((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, giaNhap: Number(v ?? 0) } : x)),
                        )
                      }
                    />
                  ),
                },
                {
                  title: 'Mã vạch (tùy chọn)',
                  width: 130,
                  render: (_, r, idx) => (
                    <Input
                      size="small"
                      placeholder="Tự sinh nếu trống"
                      value={r.maVach}
                      onChange={(e) =>
                        setDonViQuyDoiForm((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, maVach: e.target.value } : x)),
                        )
                      }
                    />
                  ),
                },
                {
                  title: '',
                  width: 45,
                  render: (_, r) => (
                    <Button
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() =>
                        setDonViQuyDoiForm((prev) => prev.filter((x) => x.key !== r.key))
                      }
                    />
                  ),
                },
              ]}
            />
          )}
        </Space>
      </Modal>

      <Modal
        title={`Đơn vị quy đổi: ${hangQuyDoiModal?.tenHang || ''} (Đơn vị gốc: ${hangQuyDoiModal?.donViCoSo || ''})`}
        open={Boolean(hangQuyDoiModal)}
        onCancel={() => setHangQuyDoiModal(null)}
        onOk={() => void xuLyLuuQuyDoiRieng()}
        okText="Lưu đơn vị quy đổi"
        confirmLoading={capNhatDonViQuyDoi.isPending}
        width={780}
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Alert
            type="info"
            showIcon
            message={`Đơn vị cơ sở hiện tại: "${hangQuyDoiModal?.donViCoSo || ''}" (hệ số = 1). Thêm các đơn vị lớn hơn (VD: Cọc = 6, Thùng = 24) kèm giá bán & giá nhập dự kiến.`}
          />
          <Button
            type="dashed"
            icon={<PlusOutlined />}
            onClick={() =>
              setDsQuyDoiRieng((prev) => [
                ...prev,
                {
                  key: `qd-r-${Date.now()}-${prev.length}`,
                  tenDv: '',
                  heSoQuyDoi: 6,
                  giaBan: 0,
                  giaNhap: 0,
                  maVach: '',
                },
              ])
            }
          >
            Thêm đơn vị quy đổi
          </Button>
          <Table
            size="small"
            rowKey="key"
            pagination={false}
            dataSource={dsQuyDoiRieng}
            columns={[
              {
                title: 'Tên đơn vị',
                width: 120,
                render: (_, r, idx) => (
                  <Input
                    placeholder="Cọc / Lốc / Thùng"
                    value={r.tenDv}
                    onChange={(e) =>
                      setDsQuyDoiRieng((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, tenDv: e.target.value } : x)),
                      )
                    }
                  />
                ),
              },
              {
                title: `Hệ số (1 ĐVT = ? ${hangQuyDoiModal?.donViCoSo || 'cơ sở'})`,
                width: 130,
                render: (_, r, idx) => (
                  <InputNumber
                    min={0.001}
                    step={1}
                    style={{ width: '100%' }}
                    value={r.heSoQuyDoi}
                    onChange={(v) =>
                      setDsQuyDoiRieng((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, heSoQuyDoi: Number(v ?? 1) } : x,
                        ),
                      )
                    }
                  />
                ),
              },
              {
                title: 'Giá bán (đ)',
                width: 135,
                render: (_, r, idx) => (
                  <InputNumber
                    min={0}
                    step={1000}
                    style={{ width: '100%' }}
                    value={r.giaBan}
                    onChange={(v) =>
                      setDsQuyDoiRieng((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, giaBan: Number(v ?? 0) } : x)),
                      )
                    }
                  />
                ),
              },
              {
                title: 'Giá nhập (đ)',
                width: 135,
                render: (_, r, idx) => (
                  <InputNumber
                    min={0}
                    step={1000}
                    style={{ width: '100%' }}
                    value={r.giaNhap}
                    onChange={(v) =>
                      setDsQuyDoiRieng((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, giaNhap: Number(v ?? 0) } : x)),
                      )
                    }
                  />
                ),
              },
              {
                title: 'Mã vạch (tùy chọn)',
                width: 140,
                render: (_, r, idx) => (
                  <Input
                    placeholder="Tự sinh nếu trống"
                    value={r.maVach}
                    onChange={(e) =>
                      setDsQuyDoiRieng((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, maVach: e.target.value } : x)),
                      )
                    }
                  />
                ),
              },
              {
                title: '',
                width: 45,
                render: (_, r) => (
                  <Button
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() =>
                      setDsQuyDoiRieng((prev) => prev.filter((x) => x.key !== r.key))
                    }
                  />
                ),
              },
            ]}
          />
        </Space>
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
