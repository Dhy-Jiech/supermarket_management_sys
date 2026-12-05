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
  ChiTietDieuChinhQt,
  ChiTietPhieuKiemKeQt,
  HoaDonQt,
  KeHoachKiemKeQt,
  KhachHangQt,
  KhuyenMaiQt,
  MucVoucherQt,
  PhieuDieuChinhQt,
  PhieuKiemKeQt,
} from '../../models/types';
import { dinhDangNgayGioVn, dinhDangNgayVn, dinhDangTienVnd } from '../../models/utils/dinhDang';
import { useAuthQuanTri } from '../../viewmodels/useAuthQuanTri';
import {
  useCaVaHoaDonQueries,
  useDanhMucQueries,
  useKhachHangQueries,
  useKhuyenMaiQueries,
  useKiemKeQueries,
} from '../../viewmodels/useQuanTriQueries';
import { ChipTrangThai, OAnhSanPham, ONguoiPhuTrach } from '../components/BentoTableCells';
import { DieuChinhLoKiemKeModal } from '../components/DieuChinhLoKiemKeModal';
import { ProductImage } from '../components/ProductImage';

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
      <Card className="qt-bento-table-card" bordered={false}>
        <div className="qt-filter-bar">
          <Space wrap>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Tìm mã hoặc tên khuyến mãi..."
              style={{ width: 230 }}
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
          </Space>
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
        </div>
        <Table<KhuyenMaiQt>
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
                  const hh = (hangHoa.data || []).find((h) => h.id === r.hangHoaId);
                  const tenSp = r.tenHang || hh?.tenHang || 'Sản phẩm';
                  return (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <ProductImage
                        tenSanPham={tenSp}
                        hinhAnh={r.hinhAnh ?? hh?.hinhAnh}
                        hinhAnhMacDinhNhom={r.hinhAnhMacDinhNhom ?? hh?.hinhAnhMacDinhNhom}
                        maNhom={r.maNhom ?? hh?.maNhom}
                        tenNhom={r.tenNhom ?? hh?.tenNhom}
                        kichThuoc={30}
                        boGoc={7}
                      />
                      <Tag
                        color="green"
                        style={{
                          maxWidth: 120,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          display: 'inline-block',
                          marginInlineEnd: 0,
                        }}
                        title={tenSp}
                      >
                        {tenSp}
                      </Tag>
                    </div>
                  );
                }
                if (r.nhomHangId) {
                  const tenNh =
                    r.tenNhom ||
                    (nhomHang.data || []).find((n) => n.id === r.nhomHangId)?.tenNhom ||
                    'Nhóm hàng';
                  return (
                    <Tag color="green" style={{ maxWidth: 154, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'inline-block' }}>
                      Nhóm: {tenNh}
                    </Tag>
                  );
                }
                return <ChipTrangThai ma="TAT_CA" nhanTuyChinh="Toàn cửa hàng" bienThe="accent" />;
              },
            },
            {
              title: 'Loại',
              dataIndex: 'loai',
              width: 135,
              render: (v) => <ChipTrangThai ma={v} bienThe="neutral" />,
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
                      <div style={{ fontSize: 11, color: 'var(--ds-text-secondary)' }}>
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
              width: 150,
              render: (_, r) =>
                r.loaiDieuKien === 'DON_TOI_THIEU' && r.giaTriDonToiThieu > 0 ? (
                  <ChipTrangThai
                    ma="DON_TOI_THIEU"
                    nhanTuyChinh={`Đơn từ ${dinhDangTienVnd(r.giaTriDonToiThieu)}`}
                    bienThe="warning"
                  />
                ) : (
                  <ChipTrangThai ma="TAT_CA" nhanTuyChinh="Áp dụng tất cả" bienThe="neutral" />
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
              width: 120,
              render: (v) => <ChipTrangThai ma={v} />,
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
  const {
    keHoach,
    phieuKiemKe,
    phieuDieuChinh,
    taoKeHoach,
    taoPhieuDieuChinh,
    duyetDieuChinh,
    canBangKho,
  } = useKiemKeQueries();
  const { coQuyen } = useAuthQuanTri();
  const coQuyenDuyetKho = coQuyen('kho.duyet');
  const { nhomHang } = useDanhMucQueries();
  const [tuKhoa, setTuKhoa] = useState('');
  const [locTrangThai, setLocTrangThai] = useState<string | undefined>(undefined);
  const [moKeHoach, setMoKeHoach] = useState(false);
  const [moDieuChinhLo, setMoDieuChinhLo] = useState(false);
  const [formKh] = Form.useForm();

  const [phieuDcXem, setPhieuDcXem] = useState<PhieuDieuChinhQt | null>(null);
  const [lyDoTuChoiDc, setLyDoTuChoiDc] = useState('');

  const [phieuKkXem, setPhieuKkXem] = useState<PhieuKiemKeQt | null>(null);
  const [dangTaiChiTietKk, setDangTaiChiTietKk] = useState(false);
  const [chiHienDongLechKk, setChiHienDongLechKk] = useState(false);

  const q = tuKhoa.trim().toLowerCase();
  const dsDieuChinh = useMemo(() => {
    return (phieuDieuChinh.data || []).filter((r) => {
      if (locTrangThai && r.trangThai !== locTrangThai) return false;
      if (!q) return true;
      return (
        r.maPhieu.toLowerCase().includes(q) ||
        r.lyDo.toLowerCase().includes(q) ||
        (r.maPhieuKiemKe || '').toLowerCase().includes(q) ||
        r.chiTietList.some(
          (ct) =>
            ct.tenHang.toLowerCase().includes(q) ||
            ct.maHang.toLowerCase().includes(q) ||
            ct.maLo.toLowerCase().includes(q),
        )
      );
    });
  }, [phieuDieuChinh.data, locTrangThai, q]);

  const dsPhieuKiemKe = useMemo(() => {
    return (phieuKiemKe.data || []).filter((r) => {
      if (locTrangThai && r.trangThai !== locTrangThai) return false;
      if (!q) return true;
      return (
        r.maPhieu.toLowerCase().includes(q) ||
        (r.nguoiKiem || '').toLowerCase().includes(q) ||
        (r.khuVuc || '').toLowerCase().includes(q)
      );
    });
  }, [phieuKiemKe.data, locTrangThai, q]);

  const moChiTietPhieuKiemKe = async (id: string) => {
    setDangTaiChiTietKk(true);
    try {
      const ct = await quanTriApi.layChiTietPhieuKiemKe(id);
      setPhieuKkXem(ct);
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : 'Không tải được chi tiết phiếu kiểm kê',
      );
    } finally {
      setDangTaiChiTietKk(false);
    }
  };

  const xuLyTaoKeHoach = async () => {
    const vals = await formKh.validateFields();
    const ngay = vals.ngay as
      | [{ toISOString: () => string }, { toISOString: () => string }]
      | undefined;
    await taoKeHoach.mutateAsync({
      loaiKiemKe: 'CHI_TIET',
      nhomHangId: vals.nhomHangId || undefined,
      khuVuc: vals.khuVuc || undefined,
      ngayBatDau: ngay?.[0]?.toISOString() || new Date().toISOString(),
      ngayKetThuc:
        ngay?.[1]?.toISOString() || new Date(Date.now() + 86400_000).toISOString(),
    });
    formKh.resetFields();
    setMoKeHoach(false);
  };

  // Xác định các sản phẩm bị lệch lô FEFO (cùng hangHoaId vừa có lô + vừa có lô -) trong Modal Phiếu điều chỉnh
  const tapHangLechLoDc = useMemo(() => {
    const map = new Map<string, { duong: boolean; am: boolean }>();
    for (const ct of phieuDcXem?.chiTietList || []) {
      const entry = map.get(ct.hangHoaId) || { duong: false, am: false };
      if (ct.chenhLech > 0) entry.duong = true;
      if (ct.chenhLech < 0) entry.am = true;
      map.set(ct.hangHoaId, entry);
    }
    const res = new Set<string>();
    for (const [hhId, v] of map) {
      if (v.duong && v.am) res.add(hhId);
    }
    return res;
  }, [phieuDcXem]);

  const tapHangLechLoKk = useMemo(() => {
    const map = new Map<string, { duong: boolean; am: boolean }>();
    for (const ct of phieuKkXem?.chiTietList || []) {
      const entry = map.get(ct.hangHoaId) || { duong: false, am: false };
      if (ct.chenhLech > 0) entry.duong = true;
      if (ct.chenhLech < 0) entry.am = true;
      map.set(ct.hangHoaId, entry);
    }
    const res = new Set<string>();
    for (const [hhId, v] of map) {
      if (v.duong && v.am) res.add(hhId);
    }
    return res;
  }, [phieuKkXem]);

  const dsDongKkHienThi = useMemo(() => {
    const goc = phieuKkXem?.chiTietList || [];
    if (!chiHienDongLechKk) return goc;
    return goc.filter((d) => Math.abs(d.chenhLech) >= 0.001);
  }, [phieuKkXem, chiHienDongLechKk]);

  const soDongLechKk = useMemo(
    () =>
      (phieuKkXem?.chiTietList || []).filter((d) => Math.abs(d.chenhLech) >= 0.001)
        .length,
    [phieuKkXem],
  );

  return (
    <div>
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Kiểm kê cuốn chiếu & Cân bằng tồn kho theo Lô FEFO
        </Typography.Title>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm mã phiếu, sản phẩm, mã lô, lý do..."
            style={{ width: 265 }}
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
              { value: 'CHO_DUYET', label: layNhanTrangThai('CHO_DUYET').nhan },
              { value: 'HOAN_TAT', label: layNhanTrangThai('HOAN_TAT').nhan },
              { value: 'KHONG_DUYET', label: layNhanTrangThai('KHONG_DUYET').nhan },
            ]}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setMoDieuChinhLo(true)}
          >
            Kiểm kê &amp; Điều chỉnh theo lô
          </Button>
          <Button
            icon={<PlusOutlined />}
            onClick={() => {
              formKh.resetFields();
              setMoKeHoach(true);
            }}
          >
            Lập kế hoạch kiểm kê
          </Button>
        </Space>
      </div>
      <Card className="qt-bento-table-card" bordered={false}>
        <Tabs
          items={[
            {
              key: 'dieu-chinh',
              label: `Phiếu điều chỉnh tồn (${dsDieuChinh.length})`,
              children: (
                <Table<PhieuDieuChinhQt>
                  size="middle"
                  loading={phieuDieuChinh.isLoading}
                  rowKey="id"
                  dataSource={dsDieuChinh}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 1020 }}
                  columns={[
                    {
                      title: 'Mã phiếu',
                      dataIndex: 'maPhieu',
                      width: 165,
                      render: (v: string, r) => (
                        <div>
                          <div style={{ fontWeight: 700 }}>{v}</div>
                          {r.maPhieuKiemKe ? (
                            <div style={{ fontSize: 11, color: 'var(--ds-text-secondary)' }}>
                              Từ {r.maPhieuKiemKe}
                            </div>
                          ) : null}
                        </div>
                      ),
                    },
                    {
                      title: 'Số lô điều chỉnh',
                      key: 'soLo',
                      width: 145,
                      render: (_, r) => {
                        const coLechLo = (() => {
                          const m = new Map<string, { d: boolean; a: boolean }>();
                          for (const c of r.chiTietList) {
                            const cur = m.get(c.hangHoaId) || { d: false, a: false };
                            if (c.chenhLech > 0) cur.d = true;
                            if (c.chenhLech < 0) cur.a = true;
                            m.set(c.hangHoaId, cur);
                          }
                          return Array.from(m.values()).some((x) => x.d && x.a);
                        })();
                        return (
                          <Space size={6} wrap>
                            <Tag color="green">{r.chiTietList.length} lô</Tag>
                            {coLechLo ? <Tag color="gold">Lệch lô FEFO</Tag> : null}
                          </Space>
                        );
                      },
                    },
                    {
                      title: 'Lý do điều chỉnh',
                      dataIndex: 'lyDo',
                      ellipsis: true,
                    },
                    {
                      title: 'Giá trị vốn trước → sau',
                      key: 'gt',
                      width: 215,
                      render: (_, r) => {
                        const chenhGt = r.giaTriSau - r.giaTriTruoc;
                        return (
                          <div className="tabular-nums">
                            <div>
                              {dinhDangTienVnd(r.giaTriTruoc)} →{' '}
                              <strong>{dinhDangTienVnd(r.giaTriSau)}</strong>
                            </div>
                            <div
                              style={{
                                fontSize: 11,
                                fontWeight: 600,
                                color:
                                  chenhGt < 0
                                    ? '#DC2626'
                                    : chenhGt > 0
                                      ? '#D97706'
                                      : '#15803D',
                              }}
                            >
                              {chenhGt === 0
                                ? 'Chênh lệch vốn: 0 đ'
                                : `Chênh lệch vốn: ${chenhGt > 0 ? '+' : ''}${dinhDangTienVnd(chenhGt)}`}
                            </div>
                          </div>
                        );
                      },
                    },
                    {
                      title: 'Thời gian',
                      dataIndex: 'taoLuc',
                      width: 145,
                      render: (v) => (
                        <span className="tabular-nums">{dinhDangNgayGioVn(v)}</span>
                      ),
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      width: 130,
                      render: (v) => <ChipTrangThai ma={v} />,
                    },
                    {
                      title: 'Thao tác',
                      key: 'thaoTac',
                      width: 128,
                      render: (_, r) => (
                        <Space direction="vertical" size={4} style={{ width: '100%' }}>
                          <Button
                            size="small"
                            block
                            icon={<EyeOutlined />}
                            onClick={() => {
                              setLyDoTuChoiDc('');
                              setPhieuDcXem(r);
                            }}
                          >
                            Chi tiết
                          </Button>
                          {r.trangThai === 'CHO_DUYET' ? (
                            <Popconfirm
                              title="Duyệt & cân bằng tồn kho theo từng lô FEFO?"
                              description="Hệ thống sẽ cập nhật tồn thực tế từng lô, ghi sổ biến động tồn và tự hoàn tất phiếu kiểm kê."
                              okText="Duyệt & Cân bằng"
                              cancelText="Hủy"
                              onConfirm={() =>
                                duyetDieuChinh.mutate({ id: r.id, dongY: true })
                              }
                            >
                              <Button
                                size="small"
                                block
                                type="primary"
                                icon={<CheckOutlined />}
                                loading={duyetDieuChinh.isPending}
                              >
                                Duyệt
                              </Button>
                            </Popconfirm>
                          ) : null}
                        </Space>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'phieu-kk',
              label: `Phiếu kiểm kê (${dsPhieuKiemKe.length})`,
              children: (
                <Table<PhieuKiemKeQt>
                  size="middle"
                  loading={phieuKiemKe.isLoading}
                  rowKey="id"
                  dataSource={dsPhieuKiemKe}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 960 }}
                  columns={[
                    {
                      title: 'Mã phiếu',
                      dataIndex: 'maPhieu',
                      width: 175,
                      render: (v: string, r) => (
                        <div>
                          <div style={{ fontWeight: 700 }}>{v}</div>
                          <div style={{ fontSize: 11, color: 'var(--ds-text-secondary)' }}>
                            {r.tenNhom || r.khuVuc || 'Toàn cửa hàng'}
                          </div>
                        </div>
                      ),
                    },
                    {
                      title: 'Người kiểm',
                      dataIndex: 'nguoiKiem',
                      width: 155,
                      render: (v) => (v ? <ONguoiPhuTrach ten={v} /> : '—'),
                    },
                    {
                      title: 'Số dòng',
                      dataIndex: 'soDong',
                      width: 95,
                      align: 'right',
                      render: (v) => (
                        <span className="tabular-nums">{Number(v || 0)} dòng</span>
                      ),
                    },
                    {
                      title: 'Bắt đầu lúc',
                      dataIndex: 'thoiGianBatDau',
                      width: 155,
                      render: (v) => (
                        <span className="tabular-nums">{dinhDangNgayGioVn(v)}</span>
                      ),
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      width: 130,
                      render: (v) => <ChipTrangThai ma={v} />,
                    },
                    {
                      title: 'Thao tác',
                      key: 'thaoTac',
                      width: 130,
                      fixed: 'right',
                      render: (_, r) => (
                        <Button
                          size="small"
                          icon={<EyeOutlined />}
                          loading={dangTaiChiTietKk}
                          onClick={() => void moChiTietPhieuKiemKe(r.id)}
                        >
                          Chi tiết lô
                        </Button>
                      ),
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
                  size="middle"
                  loading={keHoach.isLoading}
                  rowKey="id"
                  dataSource={keHoach.data || []}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã kế hoạch', dataIndex: 'maKh', width: 175 },
                    {
                      title: 'Nhóm / Khu vực',
                      key: 'kv',
                      render: (_, r) => r.tenNhom || r.khuVuc || 'Toàn cửa hàng',
                    },
                    {
                      title: 'Thời gian',
                      key: 'tg',
                      width: 210,
                      render: (_, r) =>
                        `${dinhDangNgayVn(r.ngayBatDau)} → ${r.ngayKetThuc ? dinhDangNgayVn(r.ngayKetThuc) : '—'}`,
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>

      {/* Modal Xem chi tiết & Duyệt Phiếu điều chỉnh (Trước điều chỉnh -> Sau điều chỉnh theo từng lô) */}
      <Modal
        title={
          phieuDcXem
            ? `Đối chiếu điều chỉnh tồn theo Lô FEFO — ${phieuDcXem.maPhieu}`
            : 'Chi tiết phiếu điều chỉnh'
        }
        open={Boolean(phieuDcXem)}
        onCancel={() => setPhieuDcXem(null)}
        width={920}
        footer={
          phieuDcXem ? (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              {phieuDcXem.trangThai === 'CHO_DUYET' ? (
                <Input
                  placeholder="Nhập lý do nếu từ chối phiếu điều chỉnh..."
                  value={lyDoTuChoiDc}
                  onChange={(e) => setLyDoTuChoiDc(e.target.value)}
                  style={{ maxWidth: 360 }}
                />
              ) : (
                <span />
              )}
              <Space>
                <Button onClick={() => setPhieuDcXem(null)}>Đóng</Button>
                {phieuDcXem.trangThai === 'CHO_DUYET' ? (
                  <>
                    <Popconfirm
                      title="Từ chối phiếu điều chỉnh này?"
                      description="Tồn kho các lô sẽ giữ nguyên không thay đổi."
                      okText="Xác nhận từ chối"
                      cancelText="Hủy"
                      okButtonProps={{ danger: true }}
                      onConfirm={async () => {
                        await duyetDieuChinh.mutateAsync({
                          id: phieuDcXem.id,
                          dongY: false,
                          lyDoTuChoi:
                            lyDoTuChoiDc.trim() || 'Từ chối trên cổng quản trị',
                        });
                        setPhieuDcXem(null);
                      }}
                    >
                      <Button
                        danger
                        icon={<CloseOutlined />}
                        loading={duyetDieuChinh.isPending}
                      >
                        Từ chối
                      </Button>
                    </Popconfirm>
                    <Button
                      type="primary"
                      icon={<CheckOutlined />}
                      loading={duyetDieuChinh.isPending}
                      onClick={async () => {
                        await duyetDieuChinh.mutateAsync({
                          id: phieuDcXem.id,
                          dongY: true,
                        });
                        setPhieuDcXem(null);
                      }}
                    >
                      Duyệt & Cân bằng kho ngay
                    </Button>
                  </>
                ) : null}
              </Space>
            </div>
          ) : null
        }
      >
        {phieuDcXem ? (
          <div>
            <Descriptions
              bordered
              size="small"
              column={2}
              style={{ marginBottom: 16 }}
            >
              <Descriptions.Item label="Mã phiếu điều chỉnh">
                <strong>{phieuDcXem.maPhieu}</strong>
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <ChipTrangThai ma={phieuDcXem.trangThai} />
              </Descriptions.Item>
              <Descriptions.Item label="Phiếu kiểm kê nguồn">
                {phieuDcXem.maPhieuKiemKe || '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Người lập / Duyệt">
                {phieuDcXem.nguoiLap || '—'}
                {phieuDcXem.nguoiDuyet ? ` → ${phieuDcXem.nguoiDuyet}` : ''}
              </Descriptions.Item>
              <Descriptions.Item label="Giá trị vốn trước → sau" span={2}>
                <span className="tabular-nums">
                  {dinhDangTienVnd(phieuDcXem.giaTriTruoc)} →{' '}
                  <strong>{dinhDangTienVnd(phieuDcXem.giaTriSau)}</strong>
                  {tapHangLechLoDc.size > 0 ? (
                    <Tag color="gold" style={{ marginLeft: 10 }}>
                      Có điều chỉnh lệch lô FEFO ({tapHangLechLoDc.size} sản phẩm)
                    </Tag>
                  ) : null}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="Lý do / Giải trình" span={2}>
                {phieuDcXem.lyDo}
              </Descriptions.Item>
            </Descriptions>

            <Table<ChiTietDieuChinhQt>
              size="small"
              rowKey="id"
              pagination={false}
              dataSource={phieuDcXem.chiTietList}
              scroll={{ y: 360 }}
              columns={[
                {
                  title: 'Sản phẩm',
                  key: 'sp',
                  render: (_, ct) => (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ProductImage
                        tenSanPham={ct.tenHang}
                        hinhAnh={ct.hinhAnh}
                        hinhAnhMacDinhNhom={ct.hinhAnhMacDinhNhom}
                        maNhom={ct.maNhom}
                        tenNhom={ct.tenNhom}
                        kichThuoc={34}
                        boGoc={8}
                      />
                      <div>
                        <div style={{ fontWeight: 600 }}>{ct.tenHang}</div>
                        <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                          {ct.maHang} · ĐVT: {ct.donViCoSo}
                        </div>
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Lô hàng & HSD',
                  key: 'lo',
                  width: 190,
                  render: (_, ct) => (
                    <div>
                      <div style={{ fontWeight: 600 }}>Lô: {ct.maLo}</div>
                      <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                        HSD: {ct.hanSuDung ? dinhDangNgayVn(ct.hanSuDung) : 'Không HSD'}
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Trước điều chỉnh → Sau điều chỉnh',
                  key: 'truocSau',
                  width: 225,
                  align: 'right',
                  render: (_, ct) => (
                    <span className="tabular-nums" style={{ fontSize: 14 }}>
                      <span>{ct.tonTruoc}</span>
                      <span style={{ margin: '0 8px', color: 'var(--ds-text-secondary)' }}>
                        →
                      </span>
                      <strong style={{ color: '#0D3B2E' }}>{ct.tonSau}</strong>{' '}
                      <span style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                        {ct.donViCoSo}
                      </span>
                    </span>
                  ),
                },
                {
                  title: 'Chênh lệch lô',
                  key: 'chenh',
                  width: 155,
                  align: 'right',
                  render: (_, ct) => (
                    <Space direction="vertical" size={2} style={{ alignItems: 'flex-end' }}>
                      <Tag
                        color={
                          ct.chenhLech > 0
                            ? 'orange'
                            : ct.chenhLech < 0
                              ? 'red'
                              : 'green'
                        }
                        style={{ margin: 0, fontWeight: 700 }}
                      >
                        {ct.chenhLech > 0 ? `+${ct.chenhLech}` : ct.chenhLech}{' '}
                        {ct.donViCoSo}
                      </Tag>
                      {tapHangLechLoDc.has(ct.hangHoaId) ? (
                        <span style={{ fontSize: 11, color: '#B45309', fontWeight: 600 }}>
                          Bù trừ lệch lô FEFO
                        </span>
                      ) : null}
                    </Space>
                  ),
                },
              ]}
            />
          </div>
        ) : null}
      </Modal>

      {/* Modal Xem chi tiết Phiếu kiểm kê theo từng lô & Cân bằng kho */}
      <Modal
        title={
          phieuKkXem
            ? `Chi tiết Phiếu kiểm kê theo Lô FEFO — ${phieuKkXem.maPhieu}`
            : 'Chi tiết phiếu kiểm kê'
        }
        open={Boolean(phieuKkXem)}
        onCancel={() => setPhieuKkXem(null)}
        width={960}
        footer={
          phieuKkXem ? (
            <Space>
              <Button onClick={() => setPhieuKkXem(null)}>Đóng</Button>
              {phieuKkXem.trangThai !== 'HOAN_TAT' ? (
                <Button
                  type="primary"
                  icon={<CheckOutlined />}
                  loading={canBangKho.isPending}
                  onClick={async () => {
                    await canBangKho.mutateAsync({
                      id: phieuKkXem.id,
                      lyDo: `Duyệt & cân bằng kho từ phiếu ${phieuKkXem.maPhieu} trên Cổng Quản trị`,
                    });
                    setPhieuKkXem(null);
                  }}
                >
                  {soDongLechKk > 0
                    ? `Duyệt & Cân bằng kho (${soDongLechKk} lô lệch)`
                    : 'Hoàn tất phiếu kiểm kê (Khớp 100%)'}
                </Button>
              ) : null}
            </Space>
          ) : null
        }
      >
        {phieuKkXem ? (
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <Space wrap>
                <ChipTrangThai ma={phieuKkXem.trangThai} />
                <span>
                  Người kiểm: <strong>{phieuKkXem.nguoiKiem || '—'}</strong>
                </span>
                <span>
                  Chốt sổ lúc:{' '}
                  <strong>
                    {phieuKkXem.chotLuc
                      ? dinhDangNgayGioVn(phieuKkXem.chotLuc)
                      : dinhDangNgayGioVn(phieuKkXem.thoiGianBatDau)}
                  </strong>
                </span>
                {tapHangLechLoKk.size > 0 ? (
                  <Tag color="gold">
                    Phát hiện lệch lô FEFO ({tapHangLechLoKk.size} sản phẩm)
                  </Tag>
                ) : null}
              </Space>
              <Space>
                <span style={{ fontSize: 13 }}>Chỉ hiện lô có chênh lệch ({soDongLechKk})</span>
                <Switch
                  size="small"
                  checked={chiHienDongLechKk}
                  onChange={setChiHienDongLechKk}
                />
              </Space>
            </div>

            <Table<ChiTietPhieuKiemKeQt>
              size="small"
              rowKey="id"
              pagination={{ pageSize: 10 }}
              dataSource={dsDongKkHienThi}
              scroll={{ y: 380 }}
              columns={[
                {
                  title: 'Sản phẩm',
                  key: 'sp',
                  render: (_, ct) => (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ProductImage
                        tenSanPham={ct.tenHang}
                        hinhAnh={ct.hinhAnh}
                        hinhAnhMacDinhNhom={ct.hinhAnhMacDinhNhom}
                        maNhom={ct.maNhom}
                        tenNhom={ct.tenNhom}
                        kichThuoc={34}
                        boGoc={8}
                      />
                      <div>
                        <div style={{ fontWeight: 600 }}>{ct.tenHang}</div>
                        <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                          {ct.maHang} · ĐVT: {ct.donViCoSo}
                          {ct.tenNhom ? ` · ${ct.tenNhom}` : ''}
                        </div>
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Lô hàng & Hạn sử dụng',
                  key: 'lo',
                  width: 210,
                  render: (_, ct) => (
                    <div>
                      <div style={{ fontWeight: 600 }}>
                        {ct.maLo ? `Lô: ${ct.maLo}` : 'Tổng sản phẩm'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                        {ct.hanSuDung
                          ? `HSD: ${dinhDangNgayVn(ct.hanSuDung)}`
                          : 'Không quản lý HSD'}
                        {ct.trangThaiHanLo === 'HET_HAN' ? (
                          <Tag color="red" style={{ marginLeft: 6 }}>
                            Quá hạn
                          </Tag>
                        ) : ct.trangThaiHanLo === 'CAN_DATE_1' ||
                          ct.trangThaiHanLo === 'CAN_DATE_2' ? (
                          <Tag color="orange" style={{ marginLeft: 6 }}>
                            Cận hạn
                          </Tag>
                        ) : null}
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Tồn hệ thống → Thực tế',
                  key: 'ton',
                  width: 205,
                  align: 'right',
                  render: (_, ct) => (
                    <span className="tabular-nums" style={{ fontSize: 14 }}>
                      <span>{ct.tonHeThong}</span>
                      <span style={{ margin: '0 8px', color: 'var(--ds-text-secondary)' }}>
                        →
                      </span>
                      <strong>{ct.slThucTe}</strong> {ct.donViCoSo}
                    </span>
                  ),
                },
                {
                  title: 'Chênh lệch',
                  key: 'cl',
                  width: 150,
                  align: 'right',
                  render: (_, ct) => (
                    <Space direction="vertical" size={2} style={{ alignItems: 'flex-end' }}>
                      <Tag
                        color={
                          ct.chenhLech > 0
                            ? 'orange'
                            : ct.chenhLech < 0
                              ? 'red'
                              : 'green'
                        }
                        style={{ margin: 0, fontWeight: 700 }}
                      >
                        {ct.chenhLech === 0
                          ? 'Khớp (0)'
                          : `${ct.chenhLech > 0 ? '+' : ''}${ct.chenhLech} ${ct.donViCoSo}`}
                      </Tag>
                      {tapHangLechLoKk.has(ct.hangHoaId) && ct.chenhLech !== 0 ? (
                        <span style={{ fontSize: 11, color: '#B45309', fontWeight: 600 }}>
                          Lệch lô FEFO
                        </span>
                      ) : null}
                    </Space>
                  ),
                },
              ]}
            />
          </div>
        ) : null}
      </Modal>

      <Modal
        title="Lập kế hoạch kiểm kê mới"
        open={moKeHoach}
        onCancel={() => setMoKeHoach(false)}
        onOk={() => void xuLyTaoKeHoach()}
        confirmLoading={taoKeHoach.isPending}
      >
        <Form form={formKh} layout="vertical">
          <Form.Item name="nhomHangId" label="Nhóm hàng (để trống nếu kiểm toàn cửa hàng)">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Toàn bộ nhóm hàng"
              options={(nhomHang.data || []).map((n) => ({
                value: n.id,
                label: `${n.maNhom} - ${n.tenNhom}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="khuVuc" label="Khu vực / Ghi chú kệ hàng">
            <Input placeholder="Quầy đồ uống / Kệ lạnh..." />
          </Form.Item>
          <Form.Item name="ngay" label="Khoảng thời gian" rules={[{ required: true }]}>
            <DatePicker.RangePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      <DieuChinhLoKiemKeModal
        open={moDieuChinhLo}
        onCancel={() => setMoDieuChinhLo(false)}
        coQuyenDuyetKho={coQuyenDuyetKho}
        dangGui={taoPhieuDieuChinh.isPending}
        onSubmit={async (payload) => {
          await taoPhieuDieuChinh.mutateAsync(payload);
        }}
      />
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

  const { caLamViec, hoaDon, xacNhanChenhLech, xuLyChenhLech, xoaCaLamViec } =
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

  const [caDangXem, setCaDangXem] = useState<CaLamViecQt | null>(null);
  const [trangThaiXuLyForm, setTrangThaiXuLyForm] = useState<
    'CHUA_XU_LY' | 'DA_TIM_DU' | 'DA_XAC_NHAN_CHENH_LECH'
  >('DA_TIM_DU');
  const [ghiChuXuLyForm, setGhiChuXuLyForm] = useState('');

  const moModalChiTietCa = (r: CaLamViecQt) => {
    setCaDangXem(r);
    setTrangThaiXuLyForm(
      r.trangThaiXuLyChenhLech === 'DA_TIM_DU' ||
        r.trangThaiXuLyChenhLech === 'DA_XAC_NHAN_CHENH_LECH' ||
        r.trangThaiXuLyChenhLech === 'CHUA_XU_LY'
        ? r.trangThaiXuLyChenhLech
        : 'DA_TIM_DU',
    );
    setGhiChuXuLyForm(r.ghiChuXuLyChenhLech || '');
  };

  const renderChenhLechCa = (r: CaLamViecQt) => {
    if (r.trangThai === 'DANG_MO' || r.chenhLech === null || r.chenhLech === undefined) {
      return <span style={{ color: 'var(--ds-text-secondary)' }}>—</span>;
    }
    const val = Number(r.chenhLech);
    if (val === 0) {
      return (
        <span className="so-tien" style={{ color: '#15803D', fontWeight: 600 }}>
          0 đ
        </span>
      );
    }
    if (val < 0) {
      return (
        <span className="so-tien" style={{ color: '#DC2626', fontWeight: 700 }}>
          -{dinhDangTienVnd(Math.abs(val))}
        </span>
      );
    }
    return (
      <span className="so-tien" style={{ color: '#D97706', fontWeight: 700 }}>
        +{dinhDangTienVnd(val)}
      </span>
    );
  };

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
      <Card className="qt-bento-table-card" bordered={false}>
        <div className="qt-filter-bar">
          <Space wrap>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Tìm mã ca, máy POS, thu ngân, mã HĐ..."
              style={{ width: 260 }}
              value={tuKhoa}
              onChange={(e) => {
                setTuKhoa(e.target.value);
                setTrangHoaDon(1);
              }}
            />
            <Select
              allowClear
              placeholder="Lọc trạng thái"
              style={{ width: 175 }}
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
        <Tabs
          items={[
            {
              key: 'ca',
              label: `Ca làm việc (${dsCa.length})`,
              children: (
                <Table<CaLamViecQt>
                  rowKey="id"
                  loading={caLamViec.isLoading}
                  dataSource={dsCa}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 860 }}
                  columns={[
                    { title: 'Mã ca', dataIndex: 'maCa', width: 135 },
                    {
                      title: 'Thu ngân',
                      dataIndex: 'tenNhanVien',
                      render: (v, r) => <ONguoiPhuTrach ten={v} phuDe={`Máy ${r.mayId}`} nhanManh />,
                    },
                    { title: 'Mở ca', dataIndex: 'thoiGianMo', width: 155, render: (v) => dinhDangNgayGioVn(v) },
                    {
                      title: 'Quỹ đầu ca',
                      dataIndex: 'quyDauCa',
                      align: 'right',
                      width: 120,
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                    },
                    {
                      title: 'Doanh thu ca',
                      dataIndex: 'tongDoanhThuCa',
                      align: 'right',
                      width: 145,
                      render: (v, r) => (
                        <div>
                          <div className="so-tien" style={{ fontWeight: 600 }}>
                            {dinhDangTienVnd(v ?? 0)}
                          </div>
                          <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                            TM {dinhDangTienVnd(r.doanhThuTienMat ?? 0)} · QR{' '}
                            {dinhDangTienVnd(r.doanhThuChuyenKhoan ?? 0)}
                          </Typography.Text>
                        </div>
                      ),
                    },
                    {
                      title: 'Chênh lệch',
                      dataIndex: 'chenhLech',
                      align: 'right',
                      width: 125,
                      render: (_, r) => renderChenhLechCa(r),
                    },
                    {
                      title: 'Xử lý chênh lệch',
                      dataIndex: 'trangThaiXuLyChenhLech',
                      width: 180,
                      render: (v, r) => (
                        <div>
                          <ChipTrangThai ma={v || 'KHONG_CHENH_LECH'} />
                          {r.lyDoChenhLech && (
                            <Tooltip title={r.lyDoChenhLech}>
                              <div
                                style={{
                                  fontSize: 11,
                                  color: 'var(--ds-text-secondary)',
                                  maxWidth: 165,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  marginTop: 2,
                                }}
                              >
                                {r.lyDoChenhLech}
                              </div>
                            </Tooltip>
                          )}
                        </div>
                      ),
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      width: 135,
                      render: (v) => <ChipTrangThai ma={v} />,
                    },
                    {
                      title: 'Thao tác',
                      width: 126,
                      render: (_, r) => (
                        <Space direction="vertical" size={4} style={{ width: '100%' }}>
                          <Button
                            size="small"
                            block
                            type={r.trangThai === 'CHO_XAC_NHAN' ? 'primary' : 'default'}
                            icon={<EyeOutlined />}
                            onClick={() => moModalChiTietCa(r)}
                          >
                            Chi tiết
                          </Button>
                          {r.trangThai === 'DANG_MO' ? (
                            <Tooltip title="Không thể xóa ca đang mở, vui lòng đóng ca trước">
                              <Button size="small" block danger icon={<DeleteOutlined />} disabled>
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
                                block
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
                      <Tag color="green">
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
                        render: (v) => <ONguoiPhuTrach ten={v} />,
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
                        width: 140,
                        render: (v) => <ChipTrangThai ma={v} />,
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
        title={caDangXem ? `Chi tiết & Đối soát ca làm việc: ${caDangXem.maCa}` : 'Chi tiết ca làm việc'}
        open={Boolean(caDangXem)}
        onCancel={() => setCaDangXem(null)}
        width={680}
        footer={<Button onClick={() => setCaDangXem(null)}>Đóng</Button>}
      >
        {caDangXem && (
          <Space direction="vertical" size={14} style={{ width: '100%' }}>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Mã ca">{caDangXem.maCa}</Descriptions.Item>
              <Descriptions.Item label="Thu ngân">
                {caDangXem.tenNhanVien} (Máy {caDangXem.mayId})
              </Descriptions.Item>
              <Descriptions.Item label="Mở ca">
                {dinhDangNgayGioVn(caDangXem.thoiGianMo)}
              </Descriptions.Item>
              <Descriptions.Item label="Kết ca">
                {caDangXem.thoiGianKet ? dinhDangNgayGioVn(caDangXem.thoiGianKet) : 'Đang mở ca'}
              </Descriptions.Item>
              <Descriptions.Item label="Quỹ đầu ca">
                <strong className="so-tien">{dinhDangTienVnd(caDangXem.quyDauCa)}</strong>
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <ChipTrangThai ma={caDangXem.trangThai} />
              </Descriptions.Item>
              <Descriptions.Item label="Doanh thu tiền mặt">
                <strong className="so-tien">
                  {dinhDangTienVnd(caDangXem.doanhThuTienMat ?? 0)}
                </strong>
              </Descriptions.Item>
              <Descriptions.Item label="Doanh thu QR SePay">
                <strong className="so-tien" style={{ color: '#15803D' }}>
                  {dinhDangTienVnd(caDangXem.doanhThuChuyenKhoan ?? 0)}
                </strong>
              </Descriptions.Item>
              <Descriptions.Item label="Tổng doanh thu ca" span={2}>
                <strong className="so-tien" style={{ fontSize: 15, color: 'var(--ds-accent)' }}>
                  {dinhDangTienVnd(caDangXem.tongDoanhThuCa ?? 0)}
                </strong>
              </Descriptions.Item>
              <Descriptions.Item label="Tiền mặt dự kiến (Quỹ + TM)">
                <strong className="so-tien">
                  {caDangXem.tienDuKien !== null ? dinhDangTienVnd(caDangXem.tienDuKien) : '—'}
                </strong>
              </Descriptions.Item>
              <Descriptions.Item label="Tiền mặt thực tế bàn giao">
                <strong className="so-tien">
                  {caDangXem.tienThucTe !== null ? dinhDangTienVnd(caDangXem.tienThucTe) : '—'}
                </strong>
              </Descriptions.Item>
              <Descriptions.Item label="Chênh lệch">
                {renderChenhLechCa(caDangXem)}
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái xử lý">
                <ChipTrangThai ma={caDangXem.trangThaiXuLyChenhLech || 'KHONG_CHENH_LECH'} />
              </Descriptions.Item>
              <Descriptions.Item label="Lý do chênh lệch (Thu ngân)" span={2}>
                {caDangXem.lyDoChenhLech || '—'}
              </Descriptions.Item>
              {caDangXem.ghiChuXuLyChenhLech && (
                <Descriptions.Item label="Ghi chú xử lý (Quản lý)" span={2}>
                  {caDangXem.ghiChuXuLyChenhLech}
                </Descriptions.Item>
              )}
            </Descriptions>

            {(caDangXem.trangThai === 'CHO_XAC_NHAN' ||
              (caDangXem.trangThai !== 'DANG_MO' && (caDangXem.chenhLech ?? 0) !== 0)) && (
              <div
                style={{
                  padding: 14,
                  borderRadius: 12,
                  border: '1px solid var(--ds-border)',
                  background: 'var(--ds-accent-soft)',
                }}
              >
                <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
                  {caDangXem.trangThai === 'CHO_XAC_NHAN'
                    ? 'Xác nhận kết ca & Xử lý chênh lệch (Quản lý)'
                    : 'Cập nhật xử lý chênh lệch (Quản lý)'}
                </Typography.Text>
                <Space direction="vertical" size={8} style={{ width: '100%' }}>
                  <Select<'CHUA_XU_LY' | 'DA_TIM_DU' | 'DA_XAC_NHAN_CHENH_LECH'>
                    style={{ width: '100%' }}
                    value={trangThaiXuLyForm}
                    onChange={setTrangThaiXuLyForm}
                    options={[
                      { value: 'DA_TIM_DU', label: 'Đã tìm đủ tiền' },
                      {
                        value: 'DA_XAC_NHAN_CHENH_LECH',
                        label: 'Chưa tìm đủ — Xác nhận chênh lệch',
                      },
                      { value: 'CHUA_XU_LY', label: 'Chưa xử lý (để theo dõi tiếp)' },
                    ]}
                  />
                  <Input.TextArea
                    rows={2}
                    placeholder="Nhập ghi chú kết quả xử lý (VD: Đã tìm đủ tiền trong két phụ / Xác nhận thiếu do thối nhầm)..."
                    value={ghiChuXuLyForm}
                    onChange={(e) => setGhiChuXuLyForm(e.target.value)}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    {caDangXem.trangThai === 'CHO_XAC_NHAN' && (caDangXem.chenhLech ?? 0) === 0 && (
                      <Button
                        type="primary"
                        loading={xacNhanChenhLech.isPending}
                        onClick={async () => {
                          await xacNhanChenhLech.mutateAsync({
                            id: caDangXem.id,
                            ghiChu: ghiChuXuLyForm.trim() || undefined,
                          });
                          setCaDangXem(null);
                        }}
                      >
                        Xác nhận kết ca
                      </Button>
                    )}
                    <Button
                      type="primary"
                      loading={xuLyChenhLech.isPending}
                      onClick={async () => {
                        await xuLyChenhLech.mutateAsync({
                          id: caDangXem.id,
                          trangThaiXuLyChenhLech: trangThaiXuLyForm,
                          ghiChuXuLyChenhLech: ghiChuXuLyForm.trim() || undefined,
                        });
                        setCaDangXem(null);
                      }}
                    >
                      {caDangXem.trangThai === 'CHO_XAC_NHAN'
                        ? 'Xác nhận ca & Lưu xử lý'
                        : 'Lưu cập nhật xử lý chênh lệch'}
                    </Button>
                  </div>
                </Space>
              </div>
            )}

            {caDangXem.dongDoiSoat && caDangXem.dongDoiSoat.length > 0 && (
              <Table
                size="small"
                rowKey="id"
                pagination={false}
                dataSource={caDangXem.dongDoiSoat}
                columns={[
                  {
                    title: 'Phương thức',
                    dataIndex: 'phuongThuc',
                    render: (v: string) => layNhanTrangThai(v).nhan,
                  },
                  {
                    title: 'Dự kiến',
                    dataIndex: 'soTienHeThong',
                    align: 'right',
                    render: (v: number) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                  },
                  {
                    title: 'Thực tế',
                    dataIndex: 'soTienThucTe',
                    align: 'right',
                    render: (v: number) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                  },
                  {
                    title: 'Chênh lệch',
                    dataIndex: 'chenhLech',
                    align: 'right',
                    render: (v: number) => (
                      <span
                        className="so-tien"
                        style={{
                          fontWeight: 700,
                          color: v === 0 ? '#15803D' : v < 0 ? '#DC2626' : '#D97706',
                        }}
                      >
                        {v === 0 ? '0 đ' : v < 0 ? `-${dinhDangTienVnd(Math.abs(v))}` : `+${dinhDangTienVnd(v)}`}
                      </span>
                    ),
                  },
                  {
                    title: 'Giải trình',
                    dataIndex: 'lyDoGiaiTrinh',
                    render: (v: string | null) => v || '—',
                  },
                ]}
              />
            )}
          </Space>
        )}
      </Modal>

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
                      <Tag key={tt.id} color="green" className="so-tien">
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
                        <OAnhSanPham
                          ten={r.tenHang}
                          ma={r.maHang}
                          anhUrl={r.hinhAnh}
                          hinhAnhMacDinhNhom={r.hinhAnhMacDinhNhom}
                          maNhom={r.maNhom}
                          tenNhom={r.tenNhom}
                          phuDe={`${r.maHang}${r.maVach ? ` · ${r.maVach}` : ''}${r.tenKhuyenMai ? ` · KM: ${r.tenKhuyenMai}` : ''}`}
                        />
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
      <Card className="qt-bento-table-card" bordered={false}>
        <div className="qt-filter-bar">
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
          </Space>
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
        </div>

        <Tabs
          items={[
            {
              key: 'kh',
              label: `Khách hàng (${(khachHang.data || []).length})`,
              children: (
                <Table<KhachHangQt>
                  rowKey="id"
                  loading={khachHang.isLoading}
                  dataSource={khachHang.data || []}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã KH', dataIndex: 'maKh', width: 120 },
                    {
                      title: 'Khách hàng',
                      dataIndex: 'hoTen',
                      render: (v, r) => (
                        <ONguoiPhuTrach ten={v || r.soDienThoai} phuDe={r.soDienThoai} nhanManh />
                      ),
                    },
                    {
                      title: 'Điểm hiện có',
                      dataIndex: 'diemHienCo',
                      align: 'right',
                      render: (v) => (
                        <strong className="so-tien">{Number(v ?? 0).toLocaleString('vi-VN')}</strong>
                      ),
                    },
                    {
                      title: 'Hạn sử dụng điểm',
                      dataIndex: 'hanSuDungDiem',
                      width: 175,
                      render: (v: string | null | undefined, r) => {
                        if (!r.diemHienCo || !v) {
                          return <Typography.Text type="secondary">—</Typography.Text>;
                        }
                        const han = new Date(v);
                        const conNgay = Math.ceil((han.getTime() - Date.now()) / 86400_000);
                        const ngayText = new Intl.DateTimeFormat('vi-VN', {
                          timeZone: 'Asia/Ho_Chi_Minh',
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        }).format(han);
                        if (conNgay < 0) {
                          return <Tag color="red">Quá hạn ({ngayText})</Tag>;
                        }
                        if (conNgay <= 30) {
                          return <Tag color="orange">Sắp hết hạn · {ngayText}</Tag>;
                        }
                        return <Tag color="green">{ngayText}</Tag>;
                      },
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      width: 140,
                      render: (v) => <ChipTrangThai ma={v} />,
                    },
                    {
                      title: 'Thao tác',
                      width: 138,
                      render: (_, r) =>
                        xemThungRac ? (
                          <Space direction="vertical" size={4} style={{ width: '100%' }}>
                            <Button
                              size="small"
                              block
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
                                setKhSua(r);
                                formKh.setFieldsValue(r);
                                setMoKhModal(true);
                              }}
                            >
                              Sửa
                            </Button>
                            <Button
                              size="small"
                              block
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
                              <Button size="small" block danger icon={<DeleteOutlined />}>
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
                        width: 136,
                        render: (_, r) =>
                          xemThungRac ? (
                            <Space direction="vertical" size={4} style={{ width: '100%' }}>
                              <Button
                                size="small"
                                block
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
                                <Button size="small" block danger icon={<DeleteOutlined />}>
                                  Xóa vĩnh viễn
                                </Button>
                              </Popconfirm>
                            </Space>
                          ) : (
                            <Popconfirm
                              title="Chuyển mức voucher vào Thùng rác?"
                              onConfirm={() => xoaMemMucVoucher.mutate(r.id)}
                            >
                              <Button size="small" block danger icon={<DeleteOutlined />}>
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
