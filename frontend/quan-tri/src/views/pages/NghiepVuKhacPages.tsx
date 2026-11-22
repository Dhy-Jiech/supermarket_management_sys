import React, { useMemo, useState } from 'react';
import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  RollbackOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { layNhanTrangThai } from '@sieuthi/shared';
import {
  Button,
  Card,
  DatePicker,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Spin,
  Switch,
  Tabs,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import { quanTriApi } from '../../models/services/quanTriApi';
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
  useDanhMucQueries,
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
  const { nhomHang, hangHoa } = useDanhMucQueries();
  const [tuKhoa, setTuKhoa] = useState('');
  const [locTrangThai, setLocTrangThai] = useState<string | undefined>(undefined);
  const [moModal, setMoModal] = useState(false);
  const [kmSua, setKmSua] = useState<KhuyenMaiQt | null>(null);
  const [form] = Form.useForm();
  const phamViChon = Form.useWatch('phamVi', form) || 'TOAN_CUA_HANG';
  const loaiChon = Form.useWatch('loai', form) || 'GIAM_PHAN_TRAM';
  const donViGiamForm = Form.useWatch('donViGiam', form);
  const donViGiamHieuLuc: 'PHAN_TRAM' | 'SO_TIEN' =
    loaiChon === 'GIAM_PHAN_TRAM'
      ? 'PHAN_TRAM'
      : loaiChon === 'GIAM_SO_TIEN'
        ? 'SO_TIEN'
        : donViGiamForm === 'PHAN_TRAM'
          ? 'PHAN_TRAM'
          : 'SO_TIEN';
  const loaiDieuKienChon = Form.useWatch('loaiDieuKien', form) || 'TAT_CA';

  const dsLoc = useMemo(() => {
    const q = tuKhoa.trim().toLowerCase();
    return (khuyenMai.data || []).filter((r) => {
      if (locTrangThai && r.trangThai !== locTrangThai) return false;
      if (!q) return true;
      return r.maKm.toLowerCase().includes(q) || r.tenKm.toLowerCase().includes(q);
    });
  }, [khuyenMai.data, locTrangThai, tuKhoa]);

  const chuanHoaNgayBatDau = (iso?: string) => {
    const d = iso ? new Date(iso) : new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  };

  const chuanHoaNgayKetThuc = (iso?: string) => {
    const d = iso ? new Date(iso) : new Date(Date.now() + 7 * 86400_000);
    d.setHours(23, 59, 59, 999);
    return d.toISOString();
  };

  const xuLyLuu = async () => {
    const vals = await form.validateFields();
    const ngayRange = vals.thoiGian as [{ toISOString: () => string }, { toISOString: () => string }] | undefined;
    const laGiamHoaDon = vals.loai === 'GIAM_THEO_HOA_DON';
    const nhomHangId = !laGiamHoaDon && vals.phamVi === 'THEO_NHOM' ? (vals.nhomHangId || null) : null;
    const hangHoaId = !laGiamHoaDon && vals.phamVi === 'THEO_SAN_PHAM' ? (vals.hangHoaId || null) : null;
    const donViGiam: 'PHAN_TRAM' | 'SO_TIEN' =
      vals.loai === 'GIAM_PHAN_TRAM'
        ? 'PHAN_TRAM'
        : vals.loai === 'GIAM_SO_TIEN'
          ? 'SO_TIEN'
          : vals.donViGiam === 'PHAN_TRAM'
            ? 'PHAN_TRAM'
            : 'SO_TIEN';
    const loaiDieuKien: 'TAT_CA' | 'DON_TOI_THIEU' =
      vals.loaiDieuKien === 'DON_TOI_THIEU' ? 'DON_TOI_THIEU' : 'TAT_CA';
    const giaTriDonToiThieu =
      loaiDieuKien === 'DON_TOI_THIEU' ? Number(vals.giaTriDonToiThieu || 0) : 0;

    if (kmSua) {
      await capNhatKhuyenMai.mutateAsync({
        id: kmSua.id,
        body: {
          tenKm: vals.tenKm,
          loai: vals.loai,
          donViGiam,
          mucGiam: Number(vals.mucGiam),
          mucGiamToiDa: vals.mucGiamToiDa != null ? Number(vals.mucGiamToiDa) : null,
          loaiDieuKien,
          giaTriDonToiThieu,
          nhomHangId,
          hangHoaId,
          ...(ngayRange?.[0] && ngayRange?.[1]
            ? {
                ngayBd: chuanHoaNgayBatDau(ngayRange[0].toISOString()),
                ngayKt: chuanHoaNgayKetThuc(ngayRange[1].toISOString()),
              }
            : {}),
        },
      });
    } else {
      await taoKhuyenMai.mutateAsync({
        tenKm: vals.tenKm,
        loai: vals.loai,
        donViGiam,
        mucGiam: Number(vals.mucGiam),
        mucGiamToiDa: vals.mucGiamToiDa != null ? Number(vals.mucGiamToiDa) : undefined,
        loaiDieuKien,
        giaTriDonToiThieu,
        nhomHangId: nhomHangId || undefined,
        hangHoaId: hangHoaId || undefined,
        ngayBd: chuanHoaNgayBatDau(ngayRange?.[0]?.toISOString()),
        ngayKt: chuanHoaNgayKetThuc(ngayRange?.[1]?.toISOString()),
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
          scroll={{ x: 1120 }}
          columns={[
            { title: 'Mã KM', dataIndex: 'maKm', width: 105, ellipsis: true },
            { title: 'Tên chương trình', dataIndex: 'tenKm', width: 190, ellipsis: true },
            {
              title: 'Phạm vi áp dụng',
              key: 'phamVi',
              width: 170,
              render: (_, r) => {
                if (r.hangHoaId) {
                  const tenSp =
                    r.tenHang ||
                    (hangHoa.data || []).find((h) => h.id === r.hangHoaId)?.tenHang ||
                    'Sản phẩm';
                  return (
                    <Tag color="blue" style={{ maxWidth: 154, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'inline-block' }}>
                      SP: {tenSp}
                    </Tag>
                  );
                }
                if (r.nhomHangId) {
                  const tenNh =
                    r.tenNhom ||
                    (nhomHang.data || []).find((n) => n.id === r.nhomHangId)?.tenNhom ||
                    'Nhóm hàng';
                  return (
                    <Tag color="cyan" style={{ maxWidth: 154, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'inline-block' }}>
                      Nhóm: {tenNh}
                    </Tag>
                  );
                }
                return <Tag color="green">Toàn cửa hàng</Tag>;
              },
            },
            {
              title: 'Loại',
              dataIndex: 'loai',
              width: 135,
              render: (v) => {
                const t = layNhanTrangThai(v);
                return <Tag color={t.mau}>{t.nhan}</Tag>;
              },
            },
            {
              title: 'Mức giảm',
              dataIndex: 'mucGiam',
              width: 120,
              align: 'right',
              render: (v, r) => {
                const chinh =
                  r.donViGiam === 'PHAN_TRAM' || r.loai === 'GIAM_PHAN_TRAM'
                    ? `${v}%`
                    : dinhDangTienVnd(v);
                return (
                  <div className="tabular-nums">
                    <strong>{chinh}</strong>
                    {r.mucGiamToiDa && r.mucGiamToiDa > 0 ? (
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        Tối đa {dinhDangTienVnd(r.mucGiamToiDa)}
                      </div>
                    ) : null}
                  </div>
                );
              },
            },
            {
              title: 'Điều kiện áp dụng',
              key: 'dieuKien',
              width: 145,
              render: (_, r) =>
                r.loaiDieuKien === 'DON_TOI_THIEU' && r.giaTriDonToiThieu > 0 ? (
                  <Tag color="orange">Đơn từ {dinhDangTienVnd(r.giaTriDonToiThieu)}</Tag>
                ) : (
                  <Tag color="green">Áp dụng tất cả</Tag>
                ),
            },
            {
              title: 'Hiệu lực',
              key: 'hieuLuc',
              width: 175,
              render: (_, r) => (
                <span className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                  {dinhDangNgayVn(r.ngayBd)} → {dinhDangNgayVn(r.ngayKt)}
                </span>
              ),
            },
            {
              title: 'Trạng thái',
              dataIndex: 'trangThai',
              width: 110,
              render: (v) => {
                const t = layNhanTrangThai(v);
                return <Tag color={t.mau}>{t.nhan}</Tag>;
              },
            },
            {
              title: 'Thao tác',
              key: 'thaoTac',
              width: 116,
              fixed: 'right',
              render: (_, r) =>
                xemThungRac ? (
                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                    <Button
                      size="small"
                      block
                      type="primary"
                      icon={<RollbackOutlined />}
                      onClick={() => khoiPhucKhuyenMai.mutate(r.id)}
                    >
                      Khôi phục
                    </Button>
                    <Popconfirm
                      title="Xóa vĩnh viễn khuyến mãi này?"
                      description="Chương trình khuyến mãi sẽ bị xóa khỏi danh mục quản lý và không thể khôi phục. Dữ liệu lịch sử hóa đơn/báo cáo cũ vẫn được giữ nguyên."
                      okText="Xóa vĩnh viễn"
                      cancelText="Hủy"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => xoaVinhVienKhuyenMai.mutate(r.id)}
                    >
                      <Button size="small" block danger icon={<DeleteOutlined />}>
                        Xóa vĩnh viễn
                      </Button>
                    </Popconfirm>
                  </Space>
                ) : (
                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                    <Button
                      size="small"
                      block
                      icon={<EditOutlined />}
                      onClick={() => {
                        setKmSua(r);
                        const phamVi = r.hangHoaId
                          ? 'THEO_SAN_PHAM'
                          : r.nhomHangId
                            ? 'THEO_NHOM'
                            : 'TOAN_CUA_HANG';
                        form.setFieldsValue({
                          ...r,
                          phamVi,
                          donViGiam:
                            r.donViGiam ??
                            (r.loai === 'GIAM_PHAN_TRAM' ? 'PHAN_TRAM' : 'SO_TIEN'),
                          loaiDieuKien: r.loaiDieuKien ?? 'TAT_CA',
                          giaTriDonToiThieu:
                            r.giaTriDonToiThieu > 0 ? r.giaTriDonToiThieu : undefined,
                        });
                        setMoModal(true);
                      }}
                    >
                      Sửa
                    </Button>
                    <Button
                      size="small"
                      block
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
                      <Button size="small" block danger icon={<DeleteOutlined />}>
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
          <Form.Item name="tenKm" label="Tên chương trình" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item
            name="loai"
            label="Hình thức giảm"
            initialValue="GIAM_PHAN_TRAM"
            rules={[{ required: true }]}
          >
            <Select
              onChange={(loaiMoi) => {
                if (loaiMoi === 'GIAM_PHAN_TRAM') {
                  form.setFieldValue('donViGiam', 'PHAN_TRAM');
                } else if (loaiMoi === 'GIAM_SO_TIEN') {
                  form.setFieldValue('donViGiam', 'SO_TIEN');
                }
              }}
              options={[
                { value: 'GIAM_PHAN_TRAM', label: layNhanTrangThai('GIAM_PHAN_TRAM').nhan },
                { value: 'GIAM_SO_TIEN', label: layNhanTrangThai('GIAM_SO_TIEN').nhan },
                { value: 'HA_GIA', label: layNhanTrangThai('HA_GIA').nhan },
                { value: 'GIAM_THEO_HOA_DON', label: layNhanTrangThai('GIAM_THEO_HOA_DON').nhan },
              ]}
            />
          </Form.Item>

          {(loaiChon === 'HA_GIA' || loaiChon === 'GIAM_THEO_HOA_DON') && (
            <Form.Item
              name="donViGiam"
              label="Đơn vị giảm giá"
              initialValue="SO_TIEN"
              rules={[{ required: true, message: 'Vui lòng chọn đơn vị giảm giá' }]}
            >
              <Segmented
                block
                options={[
                  { value: 'PHAN_TRAM', label: 'Theo phần trăm (%)' },
                  { value: 'SO_TIEN', label: 'Theo số tiền cố định (VNĐ)' },
                ]}
              />
            </Form.Item>
          )}

          {loaiChon !== 'GIAM_THEO_HOA_DON' && (
            <Form.Item
              name="phamVi"
              label="Phạm vi áp dụng"
              initialValue="TOAN_CUA_HANG"
              rules={[{ required: true }]}
            >
              <Select
                options={[
                  { value: 'TOAN_CUA_HANG', label: 'Toàn cửa hàng (Tất cả sản phẩm)' },
                  { value: 'THEO_NHOM', label: 'Theo Nhóm hàng (Danh mục)' },
                  { value: 'THEO_SAN_PHAM', label: 'Theo Sản phẩm cụ thể' },
                ]}
              />
            </Form.Item>
          )}
          {loaiChon !== 'GIAM_THEO_HOA_DON' && phamViChon === 'THEO_NHOM' && (
            <Form.Item
              name="nhomHangId"
              label="Chọn Nhóm hàng áp dụng"
              rules={[{ required: true, message: 'Vui lòng chọn nhóm hàng' }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="Chọn nhóm hàng..."
                options={(nhomHang.data || []).map((n) => ({
                  value: n.id,
                  label: `${n.maNhom} - ${n.tenNhom}`,
                }))}
              />
            </Form.Item>
          )}
          {loaiChon !== 'GIAM_THEO_HOA_DON' && phamViChon === 'THEO_SAN_PHAM' && (
            <Form.Item
              name="hangHoaId"
              label="Chọn Sản phẩm áp dụng"
              rules={[{ required: true, message: 'Vui lòng chọn sản phẩm' }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="Tìm mã hoặc tên sản phẩm..."
                options={(hangHoa.data || []).map((h) => {
                  const giaBanCoSo =
                    h.donViQuyDoi?.find((d) => d.laCoSo)?.giaBan ??
                    h.donViQuyDoi?.[0]?.giaBan ??
                    0;
                  return {
                    value: h.id,
                    label: `${h.maHang} - ${h.tenHang} (${dinhDangTienVnd(giaBanCoSo)})`,
                  };
                })}
              />
            </Form.Item>
          )}

          <Form.Item
            name="mucGiam"
            label={donViGiamHieuLuc === 'PHAN_TRAM' ? 'Mức giảm (%)' : 'Mức giảm (VNĐ)'}
            rules={[
              { required: true, message: 'Vui lòng nhập mức giảm' },
              {
                validator: (_, val) => {
                  const n = Number(val);
                  if (!Number.isFinite(n) || n <= 0) {
                    return Promise.reject(new Error('Mức giảm phải lớn hơn 0'));
                  }
                  if (donViGiamHieuLuc === 'PHAN_TRAM' && n > 100) {
                    return Promise.reject(new Error('Mức giảm theo % không được vượt quá 100%'));
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <InputNumber
              min={donViGiamHieuLuc === 'PHAN_TRAM' ? 0.1 : 1}
              max={donViGiamHieuLuc === 'PHAN_TRAM' ? 100 : undefined}
              addonAfter={donViGiamHieuLuc === 'PHAN_TRAM' ? '%' : 'đ'}
              style={{ width: '100%' }}
              placeholder={donViGiamHieuLuc === 'PHAN_TRAM' ? 'VD: 10' : 'VD: 20000'}
            />
          </Form.Item>

          {donViGiamHieuLuc === 'PHAN_TRAM' && (
            <Form.Item name="mucGiamToiDa" label="Mức giảm tối đa (VNĐ — tùy chọn)">
              <InputNumber min={0} addonAfter="đ" style={{ width: '100%' }} placeholder="Để trống nếu không giới hạn" />
            </Form.Item>
          )}

          <Form.Item
            name="loaiDieuKien"
            label="Điều kiện áp dụng"
            initialValue="TAT_CA"
            rules={[{ required: true }]}
          >
            <Select
              options={[
                { value: 'TAT_CA', label: 'Áp dụng tất cả (mọi đơn hàng)' },
                { value: 'DON_TOI_THIEU', label: 'Mua từ mức giá tiền tối thiểu trở lên' },
              ]}
            />
          </Form.Item>

          {loaiDieuKienChon === 'DON_TOI_THIEU' && (
            <Form.Item
              name="giaTriDonToiThieu"
              label="Giá trị đơn tối thiểu (VNĐ)"
              rules={[
                { required: true, message: 'Vui lòng nhập giá trị đơn tối thiểu' },
                {
                  validator: (_, val) =>
                    Number(val) > 0
                      ? Promise.resolve()
                      : Promise.reject(new Error('Giá trị đơn tối thiểu phải lớn hơn 0đ')),
                },
              ]}
            >
              <InputNumber
                min={1}
                addonAfter="đ"
                style={{ width: '100%' }}
                placeholder="VD: 200000"
              />
            </Form.Item>
          )}
          <Form.Item
            name="thoiGian"
            label={kmSua ? 'Đổi thời gian áp dụng (bỏ trống nếu giữ nguyên)' : 'Thời gian áp dụng'}
            rules={kmSua ? [] : [{ required: true, message: 'Vui lòng chọn thời gian áp dụng' }]}
          >
            <DatePicker.RangePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
          </Form.Item>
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
  const [tuKhoa, setTuKhoa] = useState('');
  const [locTrangThai, setLocTrangThai] = useState<string | undefined>(undefined);
  const [loaiLocHd, setLoaiLocHd] = useState<'NGAY' | 'THANG' | 'NAM'>('NGAY');
  const [giaTriLocHd, setGiaTriLocHd] = useState<string | undefined>(undefined);
  const [pickerKey, setPickerKey] = useState(0);
  const [trangHoaDon, setTrangHoaDon] = useState(1);

  const [chiTietHd, setChiTietHd] = useState<Awaited<
    ReturnType<typeof quanTriApi.layChiTietHoaDon>
  > | null>(null);
  const [dangTaiChiTietHd, setDangTaiChiTietHd] = useState(false);

  const boLocHoaDon = useMemo(() => {
    if (!giaTriLocHd) return undefined;
    if (loaiLocHd === 'NGAY') return { loaiLoc: 'NGAY' as const, ngay: giaTriLocHd };
    if (loaiLocHd === 'THANG') return { loaiLoc: 'THANG' as const, thang: giaTriLocHd };
    return { loaiLoc: 'NAM' as const, nam: giaTriLocHd };
  }, [loaiLocHd, giaTriLocHd]);

  const { caLamViec, hoaDon, xacNhanChenhLech, xoaCaLamViec } =
    useCaVaHoaDonQueries(boLocHoaDon);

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
      return (
        r.maHd.toLowerCase().includes(q) ||
        (r.tenThuNgan || '').toLowerCase().includes(q)
      );
    });
  }, [hoaDon.data, locTrangThai, q]);

  const moChiTietHoaDon = async (id: string) => {
    setDangTaiChiTietHd(true);
    try {
      const data = await quanTriApi.layChiTietHoaDon(id);
      setChiTietHd(data);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Không thể tải chi tiết hóa đơn');
    } finally {
      setDangTaiChiTietHd(false);
    }
  };

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Ca làm việc &amp; Hóa đơn bán hàng
        </Typography.Title>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm mã ca, máy POS, thu ngân, mã HĐ..."
            style={{ width: 250 }}
            value={tuKhoa}
            onChange={(e) => {
              setTuKhoa(e.target.value);
              setTrangHoaDon(1);
            }}
          />
          <Select
            allowClear
            placeholder="Lọc trạng thái"
            style={{ width: 170 }}
            value={locTrangThai}
            onChange={(v) => {
              setLocTrangThai(v);
              setTrangHoaDon(1);
            }}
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
                    { title: 'Mã ca', dataIndex: 'maCa', width: 135 },
                    { title: 'Máy POS', dataIndex: 'mayId', width: 95 },
                    { title: 'Thu ngân', dataIndex: 'tenNhanVien' },
                    { title: 'Mở ca', dataIndex: 'thoiGianMo', width: 155, render: (v) => dinhDangNgayGioVn(v) },
                    {
                      title: 'Quỹ đầu ca',
                      dataIndex: 'quyDauCa',
                      align: 'right',
                      width: 130,
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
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
                      width: 195,
                      render: (_, r) => (
                        <Space size={6}>
                          {r.trangThai === 'CHO_XAC_NHAN' && (
                            <Popconfirm
                              title="Xác nhận kết ca có chênh lệch này?"
                              onConfirm={() => xacNhanChenhLech.mutate({ id: r.id })}
                            >
                              <Button size="small" type="primary">
                                Xác nhận ca
                              </Button>
                            </Popconfirm>
                          )}
                          {r.trangThai === 'DANG_MO' ? (
                            <Tooltip title="Không thể xóa ca đang mở, vui lòng đóng ca trước">
                              <Button size="small" danger icon={<DeleteOutlined />} disabled>
                                Xóa
                              </Button>
                            </Tooltip>
                          ) : (
                            <Popconfirm
                              title={`Xóa ca làm việc ${r.maCa}?`}
                              description="Ca sẽ được ẩn khỏi danh sách. Lịch sử hóa đơn và báo cáo cũ vẫn được giữ nguyên."
                              okText="Xóa"
                              okButtonProps={{ danger: true }}
                              cancelText="Hủy"
                              onConfirm={() => xoaCaLamViec.mutate(r.id)}
                            >
                              <Button
                                size="small"
                                danger
                                icon={<DeleteOutlined />}
                                loading={xoaCaLamViec.isPending}
                              >
                                Xóa
                              </Button>
                            </Popconfirm>
                          )}
                        </Space>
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
                    <Space wrap>
                      <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                        Lọc thời gian (UTC+7):
                      </Typography.Text>
                      <Select<'NGAY' | 'THANG' | 'NAM'>
                        style={{ width: 135 }}
                        value={loaiLocHd}
                        onChange={(v) => {
                          setLoaiLocHd(v);
                          setGiaTriLocHd(undefined);
                          setPickerKey((k) => k + 1);
                          setTrangHoaDon(1);
                        }}
                        options={[
                          { value: 'NGAY', label: 'Theo ngày' },
                          { value: 'THANG', label: 'Theo tháng' },
                          { value: 'NAM', label: 'Theo năm' },
                        ]}
                      />
                      <DatePicker
                        key={`${loaiLocHd}-${pickerKey}`}
                        picker={
                          loaiLocHd === 'NGAY'
                            ? 'date'
                            : loaiLocHd === 'THANG'
                              ? 'month'
                              : 'year'
                        }
                        format={
                          loaiLocHd === 'NGAY'
                            ? 'DD/MM/YYYY'
                            : loaiLocHd === 'THANG'
                              ? 'MM/YYYY'
                              : 'YYYY'
                        }
                        placeholder={
                          loaiLocHd === 'NGAY'
                            ? 'Chọn ngày...'
                            : loaiLocHd === 'THANG'
                              ? 'Chọn tháng/năm...'
                              : 'Chọn năm...'
                        }
                        onChange={(d) => {
                          if (!d) {
                            setGiaTriLocHd(undefined);
                          } else if (loaiLocHd === 'NGAY') {
                            setGiaTriLocHd(d.format('YYYY-MM-DD'));
                          } else if (loaiLocHd === 'THANG') {
                            setGiaTriLocHd(d.format('YYYY-MM'));
                          } else {
                            setGiaTriLocHd(d.format('YYYY'));
                          }
                          setTrangHoaDon(1);
                        }}
                      />
                      {giaTriLocHd && (
                        <Button
                          onClick={() => {
                            setGiaTriLocHd(undefined);
                            setPickerKey((k) => k + 1);
                            setTrangHoaDon(1);
                          }}
                        >
                          Xóa lọc ngày
                        </Button>
                      )}
                    </Space>
                    {giaTriLocHd && (
                      <Tag color="cyan">
                        Đang lọc:{' '}
                        {loaiLocHd === 'NGAY'
                          ? `Ngày ${giaTriLocHd.split('-').reverse().join('/')}`
                          : loaiLocHd === 'THANG'
                            ? `Tháng ${giaTriLocHd.split('-').reverse().join('/')}`
                            : `Năm ${giaTriLocHd}`}
                      </Tag>
                    )}
                  </div>
                  <Table<HoaDonQt>
                    size="small"
                    loading={hoaDon.isLoading}
                    rowKey="id"
                    dataSource={dsHoaDon}
                    pagination={{
                      current: trangHoaDon,
                      pageSize: 10,
                      onChange: (p) => setTrangHoaDon(p),
                    }}
                    columns={[
                      { title: 'Mã HĐ', dataIndex: 'maHd', width: 175 },
                      {
                        title: 'Thời gian',
                        dataIndex: 'thoiGian',
                        width: 155,
                        render: (v) => dinhDangNgayGioVn(v),
                      },
                      {
                        title: 'Thu ngân',
                        dataIndex: 'tenThuNgan',
                        render: (v) => v || '—',
                      },
                      {
                        title: 'Tổng tiền',
                        dataIndex: 'tongTien',
                        align: 'right',
                        width: 130,
                        render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                      },
                      {
                        title: 'Khách phải trả',
                        dataIndex: 'soTienPhaiTra',
                        align: 'right',
                        width: 135,
                        render: (v) => <strong className="so-tien">{dinhDangTienVnd(v)}</strong>,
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
                        width: 120,
                        render: (_, r) => (
                          <Button
                            size="small"
                            icon={<EyeOutlined />}
                            onClick={() => void moChiTietHoaDon(r.id)}
                          >
                            Xem chi tiết
                          </Button>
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
        title={`Chi tiết hóa đơn: ${chiTietHd?.maHd || ''}`}
        open={Boolean(chiTietHd) || dangTaiChiTietHd}
        onCancel={() => setChiTietHd(null)}
        footer={<Button onClick={() => setChiTietHd(null)}>Đóng</Button>}
        width={880}
      >
        <Spin spinning={dangTaiChiTietHd}>
          {chiTietHd && (
            <Space direction="vertical" size={14} style={{ width: '100%' }}>
              <Descriptions bordered size="small" column={2}>
                <Descriptions.Item label="Mã hóa đơn">{chiTietHd.maHd}</Descriptions.Item>
                <Descriptions.Item label="Thời gian">
                  {dinhDangNgayGioVn(chiTietHd.thoiGian)}
                </Descriptions.Item>
                <Descriptions.Item label="Thu ngân">{chiTietHd.tenThuNgan}</Descriptions.Item>
                <Descriptions.Item label="Máy POS">{chiTietHd.mayId}</Descriptions.Item>
                <Descriptions.Item label="Khách hàng">
                  {chiTietHd.khachHang
                    ? `${chiTietHd.khachHang.hoTen || chiTietHd.khachHang.maKh} (${chiTietHd.khachHang.soDienThoai})`
                    : 'Khách lẻ'}
                </Descriptions.Item>
                <Descriptions.Item label="Trạng thái">
                  <Tag color={layNhanTrangThai(chiTietHd.trangThai).mau}>
                    {layNhanTrangThai(chiTietHd.trangThai).nhan}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="Phương thức thanh toán" span={2}>
                  <Space wrap size={6}>
                    {chiTietHd.thanhToan.map((tt) => (
                      <Tag key={tt.id} color="blue" className="so-tien">
                        {layNhanTrangThai(tt.phuongThuc).nhan}: {dinhDangTienVnd(tt.soTien)}
                      </Tag>
                    ))}
                  </Space>
                </Descriptions.Item>
                <Descriptions.Item label="Tạm tính gốc">
                  <span className="so-tien">{dinhDangTienVnd(chiTietHd.tongThanhTienGoc)}</span>
                </Descriptions.Item>
                <Descriptions.Item label="Giảm giá KM / Tay">
                  <span className="so-tien">-{dinhDangTienVnd(chiTietHd.tienGiam)}</span>
                </Descriptions.Item>
                <Descriptions.Item label="Giảm Voucher điểm">
                  <span className="so-tien">-{dinhDangTienVnd(chiTietHd.tienGiamVoucher)}</span>
                </Descriptions.Item>
                <Descriptions.Item label="Khách phải trả">
                  <strong className="so-tien" style={{ color: '#0d9488', fontSize: 15 }}>
                    {dinhDangTienVnd(chiTietHd.soTienPhaiTra)}
                  </strong>
                </Descriptions.Item>
              </Descriptions>

              <div>
                <Typography.Text strong style={{ display: 'block', marginBottom: 6 }}>
                  Danh sách sản phẩm trong hóa đơn ({chiTietHd.chiTiet.length} sản phẩm)
                </Typography.Text>
                <Table
                  size="small"
                  rowKey="id"
                  pagination={false}
                  scroll={{ x: 720 }}
                  dataSource={chiTietHd.chiTiet}
                  columns={[
                    {
                      title: 'Sản phẩm',
                      render: (_, r) => (
                        <div>
                          <div style={{ fontWeight: 600 }}>{r.tenHang}</div>
                          <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                            {r.maHang}
                            {r.maVach ? ` · ${r.maVach}` : ''}
                            {r.tenKhuyenMai ? ` · KM: ${r.tenKhuyenMai}` : ''}
                          </Typography.Text>
                        </div>
                      ),
                    },
                    { title: 'ĐVT', dataIndex: 'tenDonVi', width: 85 },
                    {
                      title: 'Số lượng',
                      dataIndex: 'soLuong',
                      align: 'right',
                      width: 85,
                      render: (v: number) => <span className="so-tien">{v}</span>,
                    },
                    {
                      title: 'Đơn giá',
                      dataIndex: 'donGia',
                      align: 'right',
                      width: 115,
                      render: (v: number) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                    },
                    {
                      title: 'Giảm giá',
                      dataIndex: 'giamGiaDong',
                      align: 'right',
                      width: 105,
                      render: (v: number) => (
                        <span className="so-tien" style={{ color: v > 0 ? '#0d9488' : '#94a3b8' }}>
                          {v > 0 ? `-${dinhDangTienVnd(v)}` : '—'}
                        </span>
                      ),
                    },
                    {
                      title: 'Thành tiền',
                      dataIndex: 'thanhTien',
                      align: 'right',
                      width: 125,
                      render: (v: number) => (
                        <strong className="so-tien">{dinhDangTienVnd(v)}</strong>
                      ),
                    },
                  ]}
                />
              </div>
            </Space>
          )}
        </Spin>
      </Modal>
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
                              description="Khách hàng sẽ bị xóa khỏi danh mục quản lý và không thể khôi phục. Dữ liệu lịch sử hóa đơn/báo cáo cũ vẫn được giữ nguyên."
                              okText="Xóa vĩnh viễn"
                              cancelText="Hủy"
                              okButtonProps={{ danger: true }}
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
                                description="Mức voucher sẽ bị xóa khỏi danh mục quản lý và không thể khôi phục. Dữ liệu lịch sử hóa đơn/báo cáo cũ vẫn được giữ nguyên."
                                okText="Xóa vĩnh viễn"
                                cancelText="Hủy"
                                okButtonProps={{ danger: true }}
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
