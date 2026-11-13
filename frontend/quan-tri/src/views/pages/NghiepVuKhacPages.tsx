import React, { useMemo, useState } from 'react';
import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  RollbackOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { layNhanTrangThai } from '@sieuthi/shared';
import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Switch,
  Tabs,
  Table,
  Tag,
  Typography,
} from 'antd';
import type {
  CaLamViecQt,
  HoaDonQt,
  KeHoachKiemKeQt,
  KhachHangQt,
  KhuyenMaiQt,
  MucVoucherQt,
  PhieuDieuChinhQt,
  PhieuKiemKeQt,
} from '../../models/types';
import { dinhDangNgayGioVn, dinhDangNgayVn, dinhDangTienVnd } from '../../models/utils/dinhDang';
import {
  useCaVaHoaDonQueries,
  useKhachHangQueries,
  useKhuyenMaiQueries,
  useKiemKeQueries,
} from '../../viewmodels/useQuanTriQueries';

export const KhuyenMaiPage: React.FC = () => {
  const [xemThungRac, setXemThungRac] = useState(false);
  const {
    khuyenMai,
    taoKhuyenMai,
    capNhatKhuyenMai,
    xoaMemKhuyenMai,
    khoiPhucKhuyenMai,
    xoaVinhVienKhuyenMai,
  } = useKhuyenMaiQueries(xemThungRac);
  const [tuKhoa, setTuKhoa] = useState('');
  const [locTrangThai, setLocTrangThai] = useState<string | undefined>(undefined);
  const [moModal, setMoModal] = useState(false);
  const [kmSua, setKmSua] = useState<KhuyenMaiQt | null>(null);
  const [form] = Form.useForm();

  const dsLoc = useMemo(() => {
    const q = tuKhoa.trim().toLowerCase();
    return (khuyenMai.data || []).filter((r) => {
      if (locTrangThai && r.trangThai !== locTrangThai) return false;
      if (!q) return true;
      return r.maKm.toLowerCase().includes(q) || r.tenKm.toLowerCase().includes(q);
    });
  }, [khuyenMai.data, locTrangThai, tuKhoa]);

  const xuLyLuu = async () => {
    const vals = await form.validateFields();
    const ngayRange = vals.thoiGian as [{ toISOString: () => string }, { toISOString: () => string }] | undefined;
    if (kmSua) {
      await capNhatKhuyenMai.mutateAsync({
        id: kmSua.id,
        body: {
          tenKm: vals.tenKm,
          mucGiam: Number(vals.mucGiam),
          mucGiamToiDa: vals.mucGiamToiDa ? Number(vals.mucGiamToiDa) : undefined,
        },
      });
    } else {
      await taoKhuyenMai.mutateAsync({
        maKm: vals.maKm,
        tenKm: vals.tenKm,
        loai: vals.loai,
        mucGiam: Number(vals.mucGiam),
        mucGiamToiDa: vals.mucGiamToiDa ? Number(vals.mucGiamToiDa) : undefined,
        ngayBd: ngayRange?.[0]?.toISOString() || new Date().toISOString(),
        ngayKt: ngayRange?.[1]?.toISOString() || new Date(Date.now() + 7 * 86400_000).toISOString(),
      });
    }
    form.resetFields();
    setKmSua(null);
    setMoModal(false);
  };

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Khuyến mãi & Combo
        </Typography.Title>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm mã hoặc tên khuyến mãi..."
            style={{ width: 220 }}
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
          />
          <Select
            allowClear
            placeholder="Lọc trạng thái"
            style={{ width: 160 }}
            value={locTrangThai}
            onChange={setLocTrangThai}
            options={[
              { value: 'HIEU_LUC', label: layNhanTrangThai('HIEU_LUC').nhan },
              { value: 'TAM_DUNG', label: layNhanTrangThai('TAM_DUNG').nhan },
              { value: 'HET_HAN', label: layNhanTrangThai('HET_HAN').nhan },
            ]}
          />
          <Segmented
            value={xemThungRac ? 'thung-rac' : 'dang-dung'}
            onChange={(val) => setXemThungRac(val === 'thung-rac')}
            options={[
              { label: 'Đang sử dụng', value: 'dang-dung' },
              { label: 'Thùng rác', value: 'thung-rac' },
            ]}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setKmSua(null);
              form.resetFields();
              setMoModal(true);
            }}
          >
            Thêm khuyến mãi
          </Button>
        </Space>
      </div>
      <Card>
        <Table<KhuyenMaiQt>
          size="small"
          rowKey="id"
          loading={khuyenMai.isLoading}
          dataSource={dsLoc}
          pagination={{ pageSize: 10 }}
          columns={[
            { title: 'Mã KM', dataIndex: 'maKm', width: 110 },
            { title: 'Tên chương trình', dataIndex: 'tenKm' },
            {
              title: 'Loại',
              dataIndex: 'loai',
              width: 145,
              render: (v) => {
                const t = layNhanTrangThai(v);
                return <Tag color={t.mau}>{t.nhan}</Tag>;
              },
            },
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
              render: (v) => {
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
                      onClick={() => khoiPhucKhuyenMai.mutate(r.id)}
                    >
                      Khôi phục
                    </Button>
                    <Popconfirm
                      title="Xóa vĩnh viễn khuyến mãi này?"
                      onConfirm={() => xoaVinhVienKhuyenMai.mutate(r.id)}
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
                        setKmSua(r);
                        form.setFieldsValue(r);
                        setMoModal(true);
                      }}
                    >
                      Sửa
                    </Button>
                    <Button
                      size="small"
                      onClick={() =>
                        capNhatKhuyenMai.mutate({
                          id: r.id,
                          body: { trangThai: r.trangThai === 'HIEU_LUC' ? 'TAM_DUNG' : 'HIEU_LUC' },
                        })
                      }
                    >
                      {r.trangThai === 'HIEU_LUC' ? 'Tạm dừng' : 'Kích hoạt'}
                    </Button>
                    <Popconfirm
                      title="Chuyển khuyến mãi vào Thùng rác?"
                      onConfirm={() => xoaMemKhuyenMai.mutate(r.id)}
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
      </Card>

      <Modal
        title={kmSua ? `Sửa khuyến mãi: ${kmSua.tenKm}` : 'Tạo khuyến mãi mới'}
        open={moModal}
        onCancel={() => setMoModal(false)}
        onOk={() => void xuLyLuu()}
        confirmLoading={taoKhuyenMai.isPending || capNhatKhuyenMai.isPending}
      >
        <Form form={form} layout="vertical">
          {!kmSua && (
            <Form.Item name="maKm" label="Mã khuyến mãi" rules={[{ required: true }]}>
              <Input placeholder="KM_TET" />
            </Form.Item>
          )}
          <Form.Item name="tenKm" label="Tên chương trình" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          {!kmSua && (
            <Form.Item name="loai" label="Hình thức giảm" initialValue="GIAM_PHAN_TRAM" rules={[{ required: true }]}>
              <Select
                options={[
                  { value: 'GIAM_PHAN_TRAM', label: layNhanTrangThai('GIAM_PHAN_TRAM').nhan },
                  { value: 'GIAM_SO_TIEN', label: layNhanTrangThai('GIAM_SO_TIEN').nhan },
                  { value: 'HA_GIA', label: layNhanTrangThai('HA_GIA').nhan },
                ]}
              />
            </Form.Item>
          )}
          <Form.Item name="mucGiam" label="Mức giảm (% hoặc đồng)" rules={[{ required: true }]}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="mucGiamToiDa" label="Giảm tối đa (tùy chọn)">
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          {!kmSua && (
            <Form.Item name="thoiGian" label="Thời gian áp dụng" rules={[{ required: true }]}>
              <DatePicker.RangePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  );
};

export const KiemKePage: React.FC = () => {
  const { keHoach, phieuKiemKe, phieuDieuChinh, taoKeHoach, duyetDieuChinh } = useKiemKeQueries();
  const [tuKhoa, setTuKhoa] = useState('');
  const [locTrangThai, setLocTrangThai] = useState<string | undefined>(undefined);
  const [moKeHoach, setMoKeHoach] = useState(false);
  const [formKh] = Form.useForm();

  const q = tuKhoa.trim().toLowerCase();
  const dsDieuChinh = useMemo(() => {
    return (phieuDieuChinh.data || []).filter((r) => {
      if (locTrangThai && r.trangThai !== locTrangThai) return false;
      if (!q) return true;
      return r.maPhieu.toLowerCase().includes(q) || r.lyDo.toLowerCase().includes(q);
    });
  }, [phieuDieuChinh.data, locTrangThai, q]);

  const xuLyTaoKeHoach = async () => {
    const vals = await formKh.validateFields();
    const ngay = vals.ngay as [{ toISOString: () => string }, { toISOString: () => string }] | undefined;
    await taoKeHoach.mutateAsync({
      maKh: vals.maKh,
      loaiKiemKe: vals.loaiKiemKe || 'DOT_XUAT',
      khuVuc: vals.khuVuc,
      ngayBatDau: ngay?.[0]?.toISOString() || new Date().toISOString(),
      ngayKetThuc: ngay?.[1]?.toISOString() || new Date(Date.now() + 86400_000).toISOString(),
    });
    formKh.resetFields();
    setMoKeHoach(false);
  };

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Kiểm kê cuốn chiếu & Phiếu điều chỉnh tồn
        </Typography.Title>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm mã phiếu, lý do..."
            style={{ width: 220 }}
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
          />
          <Select
            allowClear
            placeholder="Lọc trạng thái"
            style={{ width: 160 }}
            value={locTrangThai}
            onChange={setLocTrangThai}
            options={[
              { value: 'CHO_DUYET', label: layNhanTrangThai('CHO_DUYET').nhan },
              { value: 'DA_DUYET', label: layNhanTrangThai('DA_DUYET').nhan },
              { value: 'TU_CHOI', label: layNhanTrangThai('TU_CHOI').nhan },
            ]}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setMoKeHoach(true)}>
            Lập kế hoạch kiểm kê
          </Button>
        </Space>
      </div>
      <Card>
        <Tabs
          items={[
            {
              key: 'dieu-chinh',
              label: `Phiếu điều chỉnh (${dsDieuChinh.length})`,
              children: (
                <Table<PhieuDieuChinhQt>
                  size="small"
                  loading={phieuDieuChinh.isLoading}
                  rowKey="id"
                  dataSource={dsDieuChinh}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã phiếu', dataIndex: 'maPhieu', width: 140 },
                    { title: 'Lý do điều chỉnh', dataIndex: 'lyDo' },
                    {
                      title: 'Giá trị trước → sau',
                      key: 'gt',
                      render: (_, r) =>
                        `${dinhDangTienVnd(r.giaTriTruoc)} → ${dinhDangTienVnd(r.giaTriSau)}`,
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
                      title: 'Duyệt điều chỉnh',
                      width: 175,
                      render: (_, r) =>
                        r.trangThai === 'CHO_DUYET' ? (
                          <Space size={4}>
                            <Popconfirm
                              title="Xác nhận duyệt phiếu điều chỉnh tồn kho này?"
                              onConfirm={() => duyetDieuChinh.mutate({ id: r.id, dongY: true })}
                            >
                              <Button size="small" type="primary" icon={<CheckOutlined />}>
                                Duyệt
                              </Button>
                            </Popconfirm>
                            <Popconfirm
                              title="Từ chối phiếu điều chỉnh này?"
                              onConfirm={() =>
                                duyetDieuChinh.mutate({
                                  id: r.id,
                                  dongY: false,
                                  lyDoTuChoi: 'Từ chối trên cổng quản trị',
                                })
                              }
                            >
                              <Button size="small" danger icon={<CloseOutlined />}>
                                Từ chối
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
            {
              key: 'phieu-kk',
              label: `Phiếu kiểm kê (${(phieuKiemKe.data || []).length})`,
              children: (
                <Table<PhieuKiemKeQt>
                  size="small"
                  loading={phieuKiemKe.isLoading}
                  rowKey="id"
                  dataSource={phieuKiemKe.data || []}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã phiếu', dataIndex: 'maPhieu', width: 150 },
                    { title: 'Người kiểm', dataIndex: 'nguoiKiem', render: (v) => v || '—' },
                    { title: 'Bắt đầu lúc', dataIndex: 'thoiGianBatDau', render: (v) => dinhDangNgayGioVn(v) },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      render: (v) => {
                        const t = layNhanTrangThai(v);
                        return <Tag color={t.mau}>{t.nhan}</Tag>;
                      },
                    },
                  ]}
                />
              ),
            },
            {
              key: 'ke-hoach',
              label: `Kế hoạch kiểm kê (${(keHoach.data || []).length})`,
              children: (
                <Table<KeHoachKiemKeQt>
                  size="small"
                  loading={keHoach.isLoading}
                  rowKey="id"
                  dataSource={keHoach.data || []}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã kế hoạch', dataIndex: 'maKh', width: 140 },
                    {
                      title: 'Loại kiểm kê',
                      dataIndex: 'loaiKiemKe',
                      render: (v) => {
                        const t = layNhanTrangThai(v);
                        return <Tag color={t.mau}>{t.nhan}</Tag>;
                      },
                    },
                    { title: 'Nhóm / Khu vực', key: 'kv', render: (_, r) => r.tenNhom || r.khuVuc || 'Toàn cửa hàng' },
                    { title: 'Thời gian', key: 'tg', render: (_, r) => `${dinhDangNgayVn(r.ngayBatDau)} → ${dinhDangNgayVn(r.ngayKetThuc)}` },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title="Lập kế hoạch kiểm kê mới"
        open={moKeHoach}
        onCancel={() => setMoKeHoach(false)}
        onOk={() => void xuLyTaoKeHoach()}
        confirmLoading={taoKeHoach.isPending}
      >
        <Form form={formKh} layout="vertical">
          <Form.Item name="maKh" label="Mã kế hoạch" rules={[{ required: true }]}>
            <Input placeholder="KK-2026-01" />
          </Form.Item>
          <Form.Item name="loaiKiemKe" label="Loại kiểm kê" initialValue="DOT_XUAT">
            <Select
              options={[
                { value: 'THEO_NHOM', label: layNhanTrangThai('THEO_NHOM').nhan },
                { value: 'TOAN_BO', label: layNhanTrangThai('TOAN_BO').nhan },
                { value: 'DOT_XUAT', label: layNhanTrangThai('DOT_XUAT').nhan },
              ]}
            />
          </Form.Item>
          <Form.Item name="khuVuc" label="Khu vực / Ghi chú">
            <Input placeholder="Quầy đồ uống / Kệ lạnh..." />
          </Form.Item>
          <Form.Item name="ngay" label="Khoảng thời gian" rules={[{ required: true }]}>
            <DatePicker.RangePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export const CaHoaDonPage: React.FC = () => {
  const { caLamViec, hoaDon, xacNhanChenhLech } = useCaVaHoaDonQueries();
  const [tuKhoa, setTuKhoa] = useState('');
  const [locTrangThai, setLocTrangThai] = useState<string | undefined>(undefined);

  const q = tuKhoa.trim().toLowerCase();
  const dsCa = useMemo(() => {
    return (caLamViec.data || []).filter((r) => {
      if (locTrangThai && r.trangThai !== locTrangThai) return false;
      if (!q) return true;
      return (
        r.maCa.toLowerCase().includes(q) ||
        r.mayId.toLowerCase().includes(q) ||
        r.tenNhanVien.toLowerCase().includes(q)
      );
    });
  }, [caLamViec.data, locTrangThai, q]);

  const dsHoaDon = useMemo(() => {
    return (hoaDon.data || []).filter((r) => {
      if (locTrangThai && r.trangThai !== locTrangThai) return false;
      if (!q) return true;
      return r.maHd.toLowerCase().includes(q);
    });
  }, [hoaDon.data, locTrangThai, q]);

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Ca làm việc & Hóa đơn bán hàng
        </Typography.Title>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm mã ca, máy POS, thu ngân, mã HĐ..."
            style={{ width: 250 }}
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
          />
          <Select
            allowClear
            placeholder="Lọc trạng thái"
            style={{ width: 170 }}
            value={locTrangThai}
            onChange={setLocTrangThai}
            options={[
              { value: 'DANG_MO', label: layNhanTrangThai('DANG_MO').nhan },
              { value: 'CHO_XAC_NHAN', label: layNhanTrangThai('CHO_XAC_NHAN').nhan },
              { value: 'DA_KET', label: layNhanTrangThai('DA_KET').nhan },
              { value: 'DA_THANH_TOAN', label: layNhanTrangThai('DA_THANH_TOAN').nhan },
            ]}
          />
        </Space>
      </div>
      <Card>
        <Tabs
          items={[
            {
              key: 'ca',
              label: `Ca làm việc (${dsCa.length})`,
              children: (
                <Table<CaLamViecQt>
                  size="small"
                  rowKey="id"
                  loading={caLamViec.isLoading}
                  dataSource={dsCa}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã ca', dataIndex: 'maCa', width: 130 },
                    { title: 'Máy POS', dataIndex: 'mayId', width: 90 },
                    { title: 'Thu ngân', dataIndex: 'tenNhanVien' },
                    { title: 'Mở ca', dataIndex: 'thoiGianMo', render: (v) => dinhDangNgayGioVn(v) },
                    {
                      title: 'Quỹ đầu ca',
                      dataIndex: 'quyDauCa',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      render: (v) => {
                        const t = layNhanTrangThai(v);
                        return <Tag color={t.mau}>{t.nhan}</Tag>;
                      },
                    },
                    {
                      title: 'Thao tác',
                      width: 150,
                      render: (_, r) =>
                        r.trangThai === 'CHO_XAC_NHAN' ? (
                          <Popconfirm
                            title="Xác nhận kết ca có chênh lệch này?"
                            onConfirm={() => xacNhanChenhLech.mutate({ id: r.id })}
                          >
                            <Button size="small" type="primary">
                              Xác nhận ca
                            </Button>
                          </Popconfirm>
                        ) : (
                          '—'
                        ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'hoa-don',
              label: `Hóa đơn (${dsHoaDon.length})`,
              children: (
                <Table<HoaDonQt>
                  size="small"
                  loading={hoaDon.isLoading}
                  rowKey="id"
                  dataSource={dsHoaDon}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã HĐ', dataIndex: 'maHd', width: 160 },
                    { title: 'Thời gian', dataIndex: 'thoiGian', render: (v) => dinhDangNgayGioVn(v) },
                    {
                      title: 'Tổng tiền',
                      dataIndex: 'tongTien',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                    },
                    {
                      title: 'Khách phải trả',
                      dataIndex: 'soTienPhaiTra',
                      align: 'right',
                      render: (v) => <strong className="so-tien">{dinhDangTienVnd(v)}</strong>,
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      render: (v) => {
                        const t = layNhanTrangThai(v);
                        return <Tag color={t.mau}>{t.nhan}</Tag>;
                      },
                    },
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
  const [xemThungRac, setXemThungRac] = useState(false);
  const {
    khachHang,
    mucVoucher,
    taoKhachHang,
    capNhatKhachHang,
    xoaMemKhachHang,
    khoiPhucKhachHang,
    xoaVinhVienKhachHang,
    dieuChinhDiem,
    taoMucVoucher,
    capNhatMucVoucher,
    xoaMemMucVoucher,
    khoiPhucMucVoucher,
    xoaVinhVienMucVoucher,
  } = useKhachHangQueries(tuKhoa, xemThungRac);

  const [khSuaDiem, setKhSuaDiem] = useState<KhachHangQt | null>(null);
  const [moKhModal, setMoKhModal] = useState(false);
  const [khSua, setKhSua] = useState<KhachHangQt | null>(null);
  const [moVoucherModal, setMoVoucherModal] = useState(false);

  const [formDiem] = Form.useForm();
  const [formKh] = Form.useForm();
  const [formVc] = Form.useForm();

  const xuLyLuuKh = async () => {
    const vals = await formKh.validateFields();
    if (khSua) {
      await capNhatKhachHang.mutateAsync({
        id: khSua.id,
        hoTen: vals.hoTen,
        soDienThoai: vals.soDienThoai,
      });
    } else {
      await taoKhachHang.mutateAsync({
        hoTen: vals.hoTen,
        soDienThoai: vals.soDienThoai,
      });
    }
    formKh.resetFields();
    setKhSua(null);
    setMoKhModal(false);
  };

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

  const xuLyTaoVoucher = async () => {
    const vals = await formVc.validateFields();
    await taoMucVoucher.mutateAsync({
      maMuc: vals.maMuc,
      soDiemCan: Number(vals.soDiemCan),
      soTienGiam: Number(vals.soTienGiam),
    });
    formVc.resetFields();
    setMoVoucherModal(false);
  };

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Khách hàng thân thiết & Mức đổi Voucher
        </Typography.Title>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm theo tên hoặc SĐT..."
            style={{ width: 240 }}
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
          />
          <Segmented
            value={xemThungRac ? 'thung-rac' : 'dang-dung'}
            onChange={(val) => setXemThungRac(val === 'thung-rac')}
            options={[
              { label: 'Đang sử dụng', value: 'dang-dung' },
              { label: 'Thùng rác', value: 'thung-rac' },
            ]}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setKhSua(null);
              formKh.resetFields();
              setMoKhModal(true);
            }}
          >
            Thêm khách hàng
          </Button>
        </Space>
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
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã KH', dataIndex: 'maKh', width: 120 },
                    { title: 'Họ tên', dataIndex: 'hoTen', render: (v) => v || '—' },
                    { title: 'SĐT', dataIndex: 'soDienThoai', width: 130 },
                    {
                      title: 'Điểm hiện có',
                      dataIndex: 'diemHienCo',
                      align: 'right',
                      render: (v) => (
                        <strong className="so-tien">{Number(v ?? 0).toLocaleString('vi-VN')}</strong>
                      ),
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      width: 135,
                      render: (v) => {
                        const t = layNhanTrangThai(v);
                        return <Tag color={t.mau}>{t.nhan}</Tag>;
                      },
                    },
                    {
                      title: 'Thao tác',
                      width: 260,
                      render: (_, r) =>
                        xemThungRac ? (
                          <Space size={4}>
                            <Button
                              size="small"
                              type="primary"
                              icon={<RollbackOutlined />}
                              onClick={() => khoiPhucKhachHang.mutate(r.id)}
                            >
                              Khôi phục
                            </Button>
                            <Popconfirm
                              title="Xóa vĩnh viễn khách hàng này?"
                              onConfirm={() => xoaVinhVienKhachHang.mutate(r.id)}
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
                                setKhSua(r);
                                formKh.setFieldsValue(r);
                                setMoKhModal(true);
                              }}
                            >
                              Sửa
                            </Button>
                            <Button
                              size="small"
                              onClick={() => {
                                setKhSuaDiem(r);
                                formDiem.resetFields();
                              }}
                            >
                              Chỉnh điểm
                            </Button>
                            <Popconfirm
                              title="Chuyển khách hàng vào Thùng rác?"
                              onConfirm={() => xoaMemKhachHang.mutate(r.id)}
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
              ),
            },
            {
              key: 'voucher',
              label: `Mức đổi Voucher (${(mucVoucher.data || []).length})`,
              children: (
                <div>
                  <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end' }}>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => setMoVoucherModal(true)}
                    >
                      Thêm mức voucher
                    </Button>
                  </div>
                  <Table<MucVoucherQt>
                    size="small"
                    rowKey="id"
                    loading={mucVoucher.isLoading}
                    dataSource={mucVoucher.data || []}
                    pagination={{ pageSize: 10 }}
                    columns={[
                      { title: 'Mã mức', dataIndex: 'maMuc', width: 130 },
                      { title: 'Điểm cần đổi', dataIndex: 'soDiemCan', align: 'right' },
                      {
                        title: 'Giá trị giảm',
                        dataIndex: 'soTienGiam',
                        align: 'right',
                        render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                      },
                      {
                        title: 'Kích hoạt',
                        dataIndex: 'kichHoat',
                        render: (v, r) => (
                          <Switch
                            checked={v}
                            disabled={xemThungRac}
                            checkedChildren="Đang bật"
                            unCheckedChildren="Đã tắt"
                            onChange={(checked) =>
                              capNhatMucVoucher.mutate({ id: r.id, kichHoat: checked })
                            }
                          />
                        ),
                      },
                      {
                        title: 'Thao tác',
                        width: 200,
                        render: (_, r) =>
                          xemThungRac ? (
                            <Space size={4}>
                              <Button
                                size="small"
                                type="primary"
                                icon={<RollbackOutlined />}
                                onClick={() => khoiPhucMucVoucher.mutate(r.id)}
                              >
                                Khôi phục
                              </Button>
                              <Popconfirm
                                title="Xóa vĩnh viễn mức voucher này?"
                                onConfirm={() => xoaVinhVienMucVoucher.mutate(r.id)}
                              >
                                <Button size="small" danger icon={<DeleteOutlined />}>
                                  Xóa vĩnh viễn
                                </Button>
                              </Popconfirm>
                            </Space>
                          ) : (
                            <Popconfirm
                              title="Chuyển mức voucher vào Thùng rác?"
                              onConfirm={() => xoaMemMucVoucher.mutate(r.id)}
                            >
                              <Button size="small" danger icon={<DeleteOutlined />}>
                                Xóa
                              </Button>
                            </Popconfirm>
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
        title={khSua ? `Sửa khách hàng: ${khSua.hoTen || khSua.soDienThoai}` : 'Thêm khách hàng mới'}
        open={moKhModal}
        onCancel={() => setMoKhModal(false)}
        onOk={() => void xuLyLuuKh()}
        confirmLoading={taoKhachHang.isPending || capNhatKhachHang.isPending}
      >
        <Form form={formKh} layout="vertical">
          <Form.Item name="hoTen" label="Họ tên khách hàng" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="soDienThoai" label="Số điện thoại" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
        </Form>
      </Modal>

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

      <Modal
        title="Thêm mức đổi voucher mới"
        open={moVoucherModal}
        onCancel={() => setMoVoucherModal(false)}
        onOk={() => void xuLyTaoVoucher()}
        confirmLoading={taoMucVoucher.isPending}
      >
        <Form form={formVc} layout="vertical">
          <Form.Item name="maMuc" label="Mã mức" rules={[{ required: true }]}>
            <Input placeholder="VC50K" />
          </Form.Item>
          <Form.Item name="soDiemCan" label="Số điểm cần để đổi" rules={[{ required: true }]}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="soTienGiam" label="Số tiền giảm (đồng)" rules={[{ required: true }]}>
            <InputNumber min={1000} step={5000} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
