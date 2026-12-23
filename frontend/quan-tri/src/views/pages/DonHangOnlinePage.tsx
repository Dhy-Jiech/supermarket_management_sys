import React, { useState } from 'react';
import {
  CheckCircleOutlined,
  CarOutlined,
  CloseCircleOutlined,
  DollarOutlined,
  EyeOutlined,
  ReloadOutlined,
  SearchOutlined,
  ShopOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import {
  dinhDangLichNhanHang,
  layNhanTrangThai,
  type DonHangOnlineView,
} from '@sieuthi/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Segmented,
  Select,
  Space,
  Steps,
  Table,
  Tabs,
  Tag,
  Timeline,
  Typography,
  message,
} from 'antd';
import { Badge } from 'antd';
import { quanTriApi } from '../../models/services/quanTriApi';
import type { DonHangOnlineTomTatQt } from '../../models/types';
import { dinhDangNgayGioVn, dinhDangTienVnd } from '../../models/utils/dinhDang';
import { useAuthQuanTri } from '../../viewmodels/useAuthQuanTri';
import { ProductImage } from '../components/ProductImage';
import { DanhGiaSanPhamTab } from '../components/DanhGiaSanPhamTab';

function buocStepperDonOnline(trangThai: string): number {
  switch (trangThai) {
    case 'CHO_XAC_NHAN':
      return 0;
    case 'DANG_CHUAN_BI':
      return 1;
    case 'DANG_GIAO':
      return 2;
    case 'HOAN_THANH':
      return 3;
    default:
      return 0;
  }
}

export const DonHangOnlinePage: React.FC = () => {
  const queryClient = useQueryClient();
  const { coQuyen } = useAuthQuanTri();
  const coQuyenHoanThanh = coQuyen('don_online.hoan_thanh');

  const [tabHienTai, setTabHienTai] = useState<string>('DON_HANG');
  const [locTrangThai, setLocTrangThai] = useState<string>('TAT_CA');
  const [locThanhToan, setLocThanhToan] = useState<string>('TAT_CA');
  const [tuKhoa, setTuKhoa] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [donDangXemId, setDonDangXemId] = useState<string | null>(null);

  const [donCanHuy, setDonCanHuy] = useState<{ id: string; maDon: string } | null>(null);
  const [donXacNhanTienTay, setDonXacNhanTienTay] = useState<{
    id: string;
    maDon: string;
    soTien: number;
  } | null>(null);

  const [formHuy] = Form.useForm();
  const [formTienTay] = Form.useForm();

  const danhSachQuery = useQuery({
    queryKey: ['don-hang-online', 'danh-sach', locTrangThai, locThanhToan, tuKhoa, page],
    queryFn: () =>
      quanTriApi.layDanhSachDonOnline({
        trangThai: locTrangThai !== 'TAT_CA' ? locTrangThai : undefined,
        trangThaiThanhToan: locThanhToan !== 'TAT_CA' ? locThanhToan : undefined,
        tuKhoa: tuKhoa.trim() || undefined,
        page,
        limit: 15,
      }),
    refetchInterval: 15_000,
  });

  const chiTietQuery = useQuery({
    queryKey: ['don-hang-online', 'chi-tiet', donDangXemId],
    queryFn: () => quanTriApi.layChiTietDonOnline(donDangXemId!),
    enabled: Boolean(donDangXemId),
  });

  const thongKeDanhGiaQuery = useQuery({
    queryKey: ['danh-gia-san-pham', 'badge'],
    queryFn: () => quanTriApi.layDanhSachDanhGiaSanPham({ page: 1, limit: 1 }),
    staleTime: 30_000,
  });
  const soChuaPhanHoi = thongKeDanhGiaQuery.data?.thongKe?.chuaPhanHoi ?? 0;

  const lamMoiTatCa = () => {
    void queryClient.invalidateQueries({ queryKey: ['don-hang-online'] });
    void queryClient.invalidateQueries({ queryKey: ['thong-bao-header'] });
  };

  const chuyenTrangThaiMut = useMutation({
    mutationFn: (thamSo: {
      id: string;
      trangThaiMoi: 'DANG_CHUAN_BI' | 'DANG_GIAO' | 'HOAN_THANH' | 'DA_HUY';
      lyDoHuy?: string;
    }) =>
      quanTriApi.chuyenTrangThaiDonOnline(thamSo.id, {
        trangThaiMoi: thamSo.trangThaiMoi,
        lyDoHuy: thamSo.lyDoHuy,
      }),
    onSuccess: (kq) => {
      const nhan = layNhanTrangThai(kq.trangThai).nhan;
      message.success(
        kq.trangThai === 'HOAN_THANH' && kq.maHoaDon
          ? `Đã hoàn tất đơn ${kq.maDon}, trừ kho FEFO và phát hành hóa đơn ${kq.maHoaDon}!`
          : `Đã chuyển đơn ${kq.maDon} sang trạng thái "${nhan}".`,
      );
      setDonCanHuy(null);
      formHuy.resetFields();
      lamMoiTatCa();
    },
    onError: (err) => {
      message.error(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái đơn hàng');
    },
  });

  const xacNhanTienTayMut = useMutation({
    mutationFn: (thamSo: { id: string; lyDo: string; maThamChieuNganHang?: string }) =>
      quanTriApi.xacNhanThanhToanTayDonOnline(thamSo.id, {
        lyDo: thamSo.lyDo,
        maThamChieuNganHang: thamSo.maThamChieuNganHang,
      }),
    onSuccess: (kq) => {
      message.success(`Đã xác nhận thanh toán cho đơn ${kq.maDon}.`);
      setDonXacNhanTienTay(null);
      formTienTay.resetFields();
      lamMoiTatCa();
    },
    onError: (err) => {
      message.error(err instanceof Error ? err.message : 'Không thể xác nhận thanh toán');
    },
  });

  const tk = danhSachQuery.data?.thongKe ?? {
    choXacNhan: 0,
    dangChuanBi: 0,
    dangGiao: 0,
    hoanThanh: 0,
    daHuy: 0,
    canXuLy: 0,
  };

  const donChiTiet: DonHangOnlineView | undefined = chiTietQuery.data;

  return (
    <div>
      <Tabs
        activeKey={tabHienTai}
        onChange={setTabHienTai}
        style={{ marginBottom: 12 }}
        items={[
          {
            key: 'DON_HANG',
            label: (
              <span style={{ fontWeight: 700 }}>
                Đơn hàng Online{' '}
                {tk.canXuLy > 0 && (
                  <Badge
                    count={tk.canXuLy}
                    style={{ backgroundColor: '#0D3B2E', marginLeft: 4 }}
                  />
                )}
              </span>
            ),
          },
          {
            key: 'DANH_GIA',
            label: (
              <span style={{ fontWeight: 700 }}>
                Đánh giá sản phẩm{' '}
                {soChuaPhanHoi > 0 && (
                  <Badge
                    count={soChuaPhanHoi}
                    style={{ backgroundColor: '#D97706', marginLeft: 4 }}
                  />
                )}
              </span>
            ),
          },
        ]}
      />

      {tabHienTai === 'DANH_GIA' ? (
        <DanhGiaSanPhamTab />
      ) : (
      <>
      {/* 4 Thẻ KPI Tóm tắt Đơn Online */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 14,
          marginBottom: 16,
        }}
      >
        {[
          {
            nhan: 'Chờ xác nhận mới',
            giaTri: tk.choXacNhan,
            mauSo: '#D97706',
            nen: '#FFFBEB',
            vien: '#FDE68A',
            trangThaiLoc: 'CHO_XAC_NHAN',
          },
          {
            nhan: 'Đang chuẩn bị hàng',
            giaTri: tk.dangChuanBi,
            mauSo: '#084824',
            nen: '#F0FDF4',
            vien: '#BBF7D0',
            trangThaiLoc: 'DANG_CHUAN_BI',
          },
          {
            nhan: 'Đang giao cho khách',
            giaTri: tk.dangGiao,
            mauSo: '#0D9488',
            nen: '#F0FDFA',
            vien: '#99F6E4',
            trangThaiLoc: 'DANG_GIAO',
          },
          {
            nhan: 'Đã hoàn thành & Xuất HĐ',
            giaTri: tk.hoanThanh,
            mauSo: '#16A34A',
            nen: '#ECFDF5',
            vien: '#A7F3D0',
            trangThaiLoc: 'HOAN_THANH',
          },
        ].map((kpi) => (
          <div
            key={kpi.nhan}
            onClick={() => {
              setLocTrangThai(kpi.trangThaiLoc);
              setPage(1);
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setLocTrangThai(kpi.trangThaiLoc);
                setPage(1);
              }
            }}
            style={{
              background: kpi.nen,
              border: `1px solid ${kpi.vien}`,
              borderRadius: 18,
              padding: '14px 18px',
              cursor: 'pointer',
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 600, color: '#4B5563' }}>{kpi.nhan}</div>
            <div
              className="so-tien"
              style={{ fontSize: 26, fontWeight: 800, color: kpi.mauSo, marginTop: 4 }}
            >
              {kpi.giaTri}
            </div>
          </div>
        ))}
      </div>

      <Card className="qt-bento-table-card" bordered={false}>
        <div className="qt-filter-bar" style={{ marginBottom: 14 }}>
          <Space wrap>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Tìm mã đơn (DH...), SĐT hoặc tên khách..."
              style={{ width: 280 }}
              value={tuKhoa}
              onChange={(e) => {
                setTuKhoa(e.target.value);
                setPage(1);
              }}
            />
            <Select
              style={{ width: 185 }}
              value={locThanhToan}
              onChange={(v) => {
                setLocThanhToan(v);
                setPage(1);
              }}
              options={[
                { value: 'TAT_CA', label: 'Mọi TT thanh toán' },
                { value: 'CHO_THANH_TOAN', label: 'Chờ thanh toán' },
                { value: 'DA_THANH_TOAN', label: 'Đã thanh toán' },
              ]}
            />
            <Button icon={<ReloadOutlined />} onClick={lamMoiTatCa}>
              Làm mới
            </Button>
          </Space>

          <Segmented
            value={locTrangThai}
            onChange={(val) => {
              setLocTrangThai(String(val));
              setPage(1);
            }}
            options={[
              { label: 'Tất cả', value: 'TAT_CA' },
              { label: `Chờ xác nhận (${tk.choXacNhan})`, value: 'CHO_XAC_NHAN' },
              { label: `Đang chuẩn bị (${tk.dangChuanBi})`, value: 'DANG_CHUAN_BI' },
              { label: `Đang giao (${tk.dangGiao})`, value: 'DANG_GIAO' },
              { label: 'Hoàn thành', value: 'HOAN_THANH' },
              { label: 'Đã hủy', value: 'DA_HUY' },
            ]}
          />
        </div>

        {danhSachQuery.isError && (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 14, borderRadius: 12 }}
            message="Không thể tải danh sách Đơn hàng Online"
            description={
              danhSachQuery.error instanceof Error
                ? danhSachQuery.error.message
                : 'Kết nối máy chủ bị gián đoạn hoặc phiên đăng nhập đã hết hạn.'
            }
            action={
              <Button size="small" onClick={() => void danhSachQuery.refetch()}>
                Thử tải lại
              </Button>
            }
          />
        )}

        <Table<DonHangOnlineTomTatQt>
          rowKey="id"
          loading={danhSachQuery.isLoading}
          dataSource={danhSachQuery.data?.items ?? []}
          scroll={{ x: 1060 }}
          pagination={{
            current: page,
            pageSize: 15,
            total: danhSachQuery.data?.total ?? 0,
            onChange: (p) => setPage(p),
            showTotal: (t) => `Tổng ${t} đơn hàng trực tuyến`,
          }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Chưa có đơn hàng online nào khớp với bộ lọc hiện tại"
              />
            ),
          }}
          columns={[
            {
              title: 'Mã đơn & Thời gian',
              key: 'maDon',
              width: 185,
              render: (_, r) => (
                <div>
                  <Typography.Text strong style={{ color: '#084824', fontSize: 13.5 }}>
                    {r.maDon}
                  </Typography.Text>
                  <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                    {dinhDangNgayGioVn(r.taoLuc)}
                  </div>
                  {r.maHoaDon && (
                    <Tag color="green" style={{ marginTop: 4, fontSize: 11 }}>
                      HĐ: {r.maHoaDon}
                    </Tag>
                  )}
                </div>
              ),
            },
            {
              title: 'Khách hàng & Nhận hàng',
              key: 'khach',
              width: 260,
              render: (_, r) => (
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {r.hoTenNguoiNhan} · <span className="so-tien">{r.soDienThoai}</span>
                  </div>
                  <Space size={4} style={{ marginTop: 3 }}>
                    <Tag
                      color={r.hinhThucNhan === 'NHAN_TAI_QUAY' ? 'cyan' : 'green'}
                      icon={
                        r.hinhThucNhan === 'NHAN_TAI_QUAY' ? <ShopOutlined /> : <CarOutlined />
                      }
                      style={{ margin: 0, fontSize: 11 }}
                    >
                      {layNhanTrangThai(r.hinhThucNhan).nhan}
                    </Tag>
                    <span style={{ fontSize: 11.5, color: 'var(--ds-text-secondary)' }}>
                      {r.soDongSanPham} món
                    </span>
                  </Space>
                  {(r.ngayMuonNhan || r.khungGioNhan) && (
                    <div
                      style={{
                        fontSize: 12,
                        color: '#084824',
                        fontWeight: 600,
                        marginTop: 3,
                      }}
                    >
                      Hẹn: {dinhDangLichNhanHang(r.ngayMuonNhan, r.khungGioNhan)}
                    </div>
                  )}
                  {r.diaChiGiao && r.hinhThucNhan === 'GIAO_TAN_NOI' && (
                    <div
                      style={{
                        fontSize: 12,
                        color: 'var(--ds-text-secondary)',
                        marginTop: 3,
                      }}
                    >
                      <span>{r.diaChiGiao}</span>
                      {r.khoangCachKm != null && (
                        <Tag
                          color="green"
                          style={{
                            marginLeft: 6,
                            marginRight: 0,
                            fontSize: 11,
                            lineHeight: '16px',
                          }}
                        >
                          {r.khoangCachKm.toFixed(1).replace('.', ',')} km
                        </Tag>
                      )}
                    </div>
                  )}
                </div>
              ),
            },
            {
              title: 'Thanh toán',
              key: 'tt',
              width: 175,
              render: (_, r) => {
                const pt = layNhanTrangThai(r.phuongThucThanhToan);
                const tt = layNhanTrangThai(r.trangThaiThanhToan);
                return (
                  <Space direction="vertical" size={3}>
                    <Tag color={pt.mau} style={{ margin: 0 }}>
                      {pt.nhan}
                    </Tag>
                    <Tag color={tt.mau} style={{ margin: 0 }}>
                      {tt.nhan}
                    </Tag>
                  </Space>
                );
              },
            },
            {
              title: 'Tổng thanh toán',
              key: 'tien',
              align: 'right',
              width: 150,
              render: (_, r) => (
                <div>
                  <div className="so-tien" style={{ fontWeight: 700, color: '#084824' }}>
                    {dinhDangTienVnd(r.tongThanhToan)}
                  </div>
                  {r.phiGiaoHang > 0 && (
                    <div style={{ fontSize: 11, color: 'var(--ds-text-secondary)' }}>
                      Gồm ship {dinhDangTienVnd(r.phiGiaoHang)}
                    </div>
                  )}
                </div>
              ),
            },
            {
              title: 'Trạng thái đơn',
              dataIndex: 'trangThai',
              width: 150,
              render: (v: string) => {
                const t = layNhanTrangThai(v);
                return <Tag color={t.mau}>{t.nhan}</Tag>;
              },
            },
            {
              title: 'Thao tác',
              key: 'action',
              width: 136,
              render: (_, r) => (
                <Space direction="vertical" size={4} style={{ width: '100%' }}>
                  <Button
                    size="small"
                    block
                    icon={<EyeOutlined />}
                    onClick={() => setDonDangXemId(r.id)}
                  >
                    Chi tiết
                  </Button>

                  {r.trangThai === 'CHO_XAC_NHAN' && (
                    <Button
                      size="small"
                      block
                      type="primary"
                      icon={<SyncOutlined />}
                      loading={chuyenTrangThaiMut.isPending}
                      onClick={() =>
                        chuyenTrangThaiMut.mutate({
                          id: r.id,
                          trangThaiMoi: 'DANG_CHUAN_BI',
                        })
                      }
                    >
                      Chuẩn bị
                    </Button>
                  )}

                  {r.trangThai === 'DANG_CHUAN_BI' && r.hinhThucNhan === 'GIAO_TAN_NOI' && (
                    <Button
                      size="small"
                      block
                      type="primary"
                      icon={<CarOutlined />}
                      loading={chuyenTrangThaiMut.isPending}
                      onClick={() =>
                        chuyenTrangThaiMut.mutate({
                          id: r.id,
                          trangThaiMoi: 'DANG_GIAO',
                        })
                      }
                    >
                      Giao hàng
                    </Button>
                  )}

                  {coQuyenHoanThanh &&
                    (r.trangThai === 'DANG_GIAO' ||
                      (r.trangThai === 'DANG_CHUAN_BI' && r.hinhThucNhan === 'NHAN_TAI_QUAY')) && (
                    <Button
                      size="small"
                      block
                      type="primary"
                      style={{ background: '#649C1C', borderColor: '#649C1C' }}
                      icon={<CheckCircleOutlined />}
                      loading={chuyenTrangThaiMut.isPending}
                      onClick={() =>
                        chuyenTrangThaiMut.mutate({
                          id: r.id,
                          trangThaiMoi: 'HOAN_THANH',
                        })
                      }
                    >
                      Hoàn thành
                    </Button>
                  )}
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {/* Ngăn kéo Chi tiết & Xử lý Đơn hàng Online */}
      <Drawer
        open={Boolean(donDangXemId)}
        onClose={() => setDonDangXemId(null)}
        width={680}
        title={
          donChiTiet
            ? `Chi tiết đơn hàng Online #${donChiTiet.maDon}`
            : 'Chi tiết đơn hàng Online'
        }
      >
        {chiTietQuery.isLoading || !donChiTiet ? (
          <div style={{ padding: 24, textAlign: 'center' }}>Đang tải chi tiết đơn hàng...</div>
        ) : (
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            {donChiTiet.trangThai === 'DA_HUY' ? (
              <Alert
                type="error"
                showIcon
                message="Đơn hàng đã hủy — Tồn giữ chỗ đã hoàn trả về kho khả dụng"
                description={`Lý do: ${donChiTiet.lyDoHuy || 'Không ghi chú'} (${dinhDangNgayGioVn(donChiTiet.huyLuc)})`}
              />
            ) : (
              <Steps
                size="small"
                current={buocStepperDonOnline(donChiTiet.trangThai)}
                items={[
                  { title: 'Chờ xác nhận' },
                  { title: 'Đang chuẩn bị' },
                  { title: 'Đang giao hàng' },
                  { title: 'Hoàn thành & Xuất HĐ' },
                ]}
              />
            )}

            {/* Các nút hành động nghiệp vụ */}
            {donChiTiet.trangThai !== 'HOAN_THANH' && donChiTiet.trangThai !== 'DA_HUY' && (
              <Card
                size="small"
                style={{ background: '#F0FDF4', borderColor: '#BBF7D0', borderRadius: 14 }}
              >
                <Space wrap>
                  {donChiTiet.trangThai === 'CHO_XAC_NHAN' && (
                    <Button
                      type="primary"
                      icon={<SyncOutlined />}
                      loading={chuyenTrangThaiMut.isPending}
                      onClick={() =>
                        chuyenTrangThaiMut.mutate({
                          id: donChiTiet.id,
                          trangThaiMoi: 'DANG_CHUAN_BI',
                        })
                      }
                    >
                      Xác nhận &amp; Bắt đầu chuẩn bị hàng
                    </Button>
                  )}

                  {donChiTiet.trangThai === 'DANG_CHUAN_BI' && (
                    <Button
                      type="primary"
                      icon={<CarOutlined />}
                      loading={chuyenTrangThaiMut.isPending}
                      onClick={() =>
                        chuyenTrangThaiMut.mutate({
                          id: donChiTiet.id,
                          trangThaiMoi: 'DANG_GIAO',
                        })
                      }
                    >
                      Bàn giao đi giao hàng
                    </Button>
                  )}

                  {coQuyenHoanThanh &&
                    (donChiTiet.trangThai === 'DANG_CHUAN_BI' ||
                      donChiTiet.trangThai === 'DANG_GIAO') && (
                    <Button
                      type="primary"
                      style={{ background: '#649C1C', borderColor: '#649C1C' }}
                      icon={<CheckCircleOutlined />}
                      loading={chuyenTrangThaiMut.isPending}
                      onClick={() =>
                        chuyenTrangThaiMut.mutate({
                          id: donChiTiet.id,
                          trangThaiMoi: 'HOAN_THANH',
                        })
                      }
                    >
                      Hoàn thành đơn (Trừ lô FEFO &amp; Tạo Hóa đơn)
                    </Button>
                  )}

                  {coQuyenHoanThanh &&
                    donChiTiet.phuongThucThanhToan === 'SEPAY_QR' &&
                    donChiTiet.trangThaiThanhToan !== 'DA_THANH_TOAN' && (
                      <Button
                        icon={<DollarOutlined />}
                        onClick={() =>
                          setDonXacNhanTienTay({
                            id: donChiTiet.id,
                            maDon: donChiTiet.maDon,
                            soTien: donChiTiet.tongThanhToan,
                          })
                        }
                      >
                        Xác nhận đã nhận CK tay
                      </Button>
                    )}

                  {coQuyenHoanThanh && (
                    <Button
                      danger
                      icon={<CloseCircleOutlined />}
                      onClick={() => setDonCanHuy({ id: donChiTiet.id, maDon: donChiTiet.maDon })}
                    >
                      Hủy đơn
                    </Button>
                  )}
                </Space>
              </Card>
            )}

            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Người nhận">
                <strong>{donChiTiet.hoTenNguoiNhan}</strong>
              </Descriptions.Item>
              <Descriptions.Item label="Số điện thoại">
                <span className="so-tien">{donChiTiet.soDienThoai}</span>
              </Descriptions.Item>
              <Descriptions.Item label="Hình thức nhận">
                {layNhanTrangThai(donChiTiet.hinhThucNhan).nhan}
              </Descriptions.Item>
              <Descriptions.Item label="Lịch hẹn nhận hàng">
                <strong>
                  {dinhDangLichNhanHang(donChiTiet.ngayMuonNhan, donChiTiet.khungGioNhan)}
                </strong>
              </Descriptions.Item>
              <Descriptions.Item label="Địa chỉ giao" span={2}>
                {donChiTiet.hinhThucNhan === 'NHAN_TAI_QUAY' ? (
                  'Khách ghé nhận trực tiếp tại quầy siêu thị'
                ) : (
                  <Space size={8} wrap>
                    <span>{donChiTiet.diaChiGiao || '—'}</span>
                    {donChiTiet.khoangCachKm != null && (
                      <Tag color="green">
                        Ước tính {donChiTiet.khoangCachKm.toFixed(1).replace('.', ',')} km
                      </Tag>
                    )}
                  </Space>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Phương thức TT">
                <Tag color={layNhanTrangThai(donChiTiet.phuongThucThanhToan).mau}>
                  {layNhanTrangThai(donChiTiet.phuongThucThanhToan).nhan}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái TT">
                <Tag color={layNhanTrangThai(donChiTiet.trangThaiThanhToan).mau}>
                  {layNhanTrangThai(donChiTiet.trangThaiThanhToan).nhan}
                </Tag>
              </Descriptions.Item>
              {donChiTiet.qrThanhToan && (
                <Descriptions.Item label="Nội dung CK SePay" span={2}>
                  <code>{donChiTiet.qrThanhToan.noiDungCK}</code> ·{' '}
                  <strong>{dinhDangTienVnd(donChiTiet.qrThanhToan.soTien)}</strong>
                </Descriptions.Item>
              )}
              {donChiTiet.maHoaDon && (
                <Descriptions.Item label="Hóa đơn đã phát hành" span={2}>
                  <Tag color="green">{donChiTiet.maHoaDon}</Tag> (Đã đồng bộ vào Báo cáo Doanh thu
                  &amp; Lãi lỗ)
                </Descriptions.Item>
              )}
              {donChiTiet.ghiChu && (
                <Descriptions.Item label="Ghi chú của khách" span={2}>
                  {donChiTiet.ghiChu}
                </Descriptions.Item>
              )}
            </Descriptions>

            <Divider orientation="left" style={{ margin: '4px 0' }}>
              Danh sách mặt hàng đặt mua ({donChiTiet.chiTiet.length})
            </Divider>

            <Table
              size="small"
              rowKey="id"
              pagination={false}
              dataSource={donChiTiet.chiTiet}
              columns={[
                {
                  title: 'Sản phẩm',
                  key: 'sp',
                  render: (_, ct) => (
                    <Space size={10}>
                      <ProductImage
                        tenSanPham={ct.tenHang}
                        hinhAnh={ct.hinhAnh}
                        hinhAnhMacDinhNhom={ct.hinhAnhMacDinhNhom}
                        maNhom={ct.maNhom}
                        tenNhom={ct.tenNhom}
                        kichThuoc={38}
                        boGoc={8}
                      />
                      <div>
                        <div style={{ fontWeight: 600 }}>{ct.tenHang}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--ds-text-secondary)' }}>
                          {ct.maHang} · ĐVT: <strong>{ct.tenDonVi}</strong>
                          {ct.heSoQuyDoi > 1 ? ` (=${ct.soLuongQuyDoi} cơ sở)` : ''}
                        </div>
                      </div>
                    </Space>
                  ),
                },
                {
                  title: 'SL',
                  dataIndex: 'soLuong',
                  align: 'right',
                  width: 70,
                },
                {
                  title: 'Đơn giá sau giảm',
                  key: 'dg',
                  align: 'right',
                  width: 130,
                  render: (_, ct) => dinhDangTienVnd(ct.donGiaGoc - ct.tienGiamDong),
                },
                {
                  title: 'Thành tiền',
                  dataIndex: 'thanhTien',
                  align: 'right',
                  width: 130,
                  render: (v: number) => <strong>{dinhDangTienVnd(v)}</strong>,
                },
              ]}
            />

            <div style={{ textAlign: 'right', lineHeight: 1.8 }}>
              <div>Tạm tính gốc: {dinhDangTienVnd(donChiTiet.tamTinhGoc)}</div>
              {donChiTiet.tongGiamGia > 0 && (
                <div style={{ color: '#16A34A' }}>
                  Tổng khuyến mãi: -{dinhDangTienVnd(donChiTiet.tongGiamGia)}
                </div>
              )}
              <div>Phí giao hàng: {dinhDangTienVnd(donChiTiet.phiGiaoHang)}</div>
              <div style={{ fontSize: 17, fontWeight: 800, color: '#084824' }}>
                Tổng thanh toán: {dinhDangTienVnd(donChiTiet.tongThanhToan)}
              </div>
            </div>

            {donChiTiet.lichSuMocThoiGian.length > 0 && (
              <>
                <Divider orientation="left" style={{ margin: '4px 0' }}>
                  Mốc thời gian xử lý
                </Divider>
                <Timeline
                  items={donChiTiet.lichSuMocThoiGian.map((m) => ({
                    color: m.daHoanThanh ? 'green' : 'gray',
                    children: (
                      <div>
                        <strong>{m.tieuDe}</strong>
                        {m.thoiGian ? ` — ${dinhDangNgayGioVn(m.thoiGian)}` : ''}
                        <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                          {m.moTa}
                        </div>
                      </div>
                    ),
                  }))}
                />
              </>
            )}
          </Space>
        )}
      </Drawer>

      {/* Modal Hủy đơn Online */}
      <Modal
        open={Boolean(donCanHuy)}
        title={`Hủy đơn hàng Online ${donCanHuy?.maDon || ''}`}
        onCancel={() => setDonCanHuy(null)}
        onOk={async () => {
          const vals = await formHuy.validateFields();
          if (!donCanHuy) return;
          chuyenTrangThaiMut.mutate({
            id: donCanHuy.id,
            trangThaiMoi: 'DA_HUY',
            lyDoHuy: vals.lyDoHuy,
          });
        }}
        okText="Xác nhận hủy đơn"
        okButtonProps={{ danger: true, loading: chuyenTrangThaiMut.isPending }}
      >
        <Form form={formHuy} layout="vertical">
          <Form.Item
            name="lyDoHuy"
            label="Lý do hủy đơn (bắt buộc để ghi nhật ký hệ thống)"
            rules={[
              { required: true, message: 'Vui lòng nhập lý do hủy đơn' },
              { min: 3, message: 'Lý do tối thiểu 3 ký tự' },
            ]}
          >
            <Input.TextArea
              rows={3}
              placeholder="Ví dụ: Khách gọi báo đổi ý / Không liên hệ được người nhận..."
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Xác nhận thanh toán chuyển khoản thủ công */}
      <Modal
        open={Boolean(donXacNhanTienTay)}
        title={`Xác nhận đã nhận chuyển khoản — ${donXacNhanTienTay?.maDon || ''}`}
        onCancel={() => setDonXacNhanTienTay(null)}
        onOk={async () => {
          const vals = await formTienTay.validateFields();
          if (!donXacNhanTienTay) return;
          xacNhanTienTayMut.mutate({
            id: donXacNhanTienTay.id,
            lyDo: vals.lyDo,
            maThamChieuNganHang: vals.maThamChieuNganHang,
          });
        }}
        okText="Xác nhận đã nhận tiền"
        confirmLoading={xacNhanTienTayMut.isPending}
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message={`Số tiền cần đối chiếu sao kê: ${dinhDangTienVnd(donXacNhanTienTay?.soTien ?? 0)}`}
        />
        <Form form={formTienTay} layout="vertical">
          <Form.Item name="maThamChieuNganHang" label="Mã giao dịch ngân hàng (nếu có)">
            <Input placeholder="Ví dụ: FT26330..." />
          </Form.Item>
          <Form.Item
            name="lyDo"
            label="Lý do xác nhận thủ công"
            rules={[
              { required: true, message: 'Vui lòng nhập lý do đối soát thủ công' },
              { min: 3, message: 'Tối thiểu 3 ký tự' },
            ]}
          >
            <Input.TextArea
              rows={2}
              placeholder="Ví dụ: Đã kiểm tra biến động số dư VietQR trên app ngân hàng cửa hàng"
            />
          </Form.Item>
        </Form>
      </Modal>
      </>
      )}
    </div>
  );
};

