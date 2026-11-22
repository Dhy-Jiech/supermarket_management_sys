import React, { useEffect, useMemo, useState } from 'react';
import {
  AppstoreOutlined,
  AuditOutlined,
  BarChartOutlined,
  BellOutlined,
  CheckOutlined,
  ClockCircleOutlined,
  DatabaseOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  GiftOutlined,
  InfoCircleOutlined,
  KeyOutlined,
  LogoutOutlined,
  SettingOutlined,
  ShoppingCartOutlined,
  TeamOutlined,
  UserOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { layNhanTrangThai } from '@sieuthi/shared';
import {
  Badge,
  Button,
  Descriptions,
  Divider,
  Empty,
  Form,
  Input,
  Layout,
  List,
  Menu,
  Modal,
  Popconfirm,
  Popover,
  Segmented,
  Space,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import type { MucDoNghiemTrongQt, NhomThongBaoQt } from '../models/types';
import { dinhDangNgayGioVn } from '../models/utils/dinhDang';
import { useAuthQuanTri } from '../viewmodels/useAuthQuanTri';
import { useHeThongVanHanhQueries, useThongBaoHeaderQueries } from '../viewmodels/useQuanTriQueries';
import { DanhMucPage } from './pages/DanhMucPage';
import { ChatbotWidget } from './components/ChatbotWidget';
import { HeThongVanHanhPage } from './pages/HeThongVanHanhPage';
import { KhoCanDatePage } from './pages/KhoCanDatePage';
import { MuaHangPage } from './pages/MuaHangPage';
import {
  CaHoaDonPage,
  KhachHangPage,
  KhuyenMaiPage,
  KiemKePage,
} from './pages/NghiepVuKhacPages';
import { TongQuanPage } from './pages/TongQuanPage';

export type MucMenu =
  | 'tong-quan'
  | 'danh-muc'
  | 'mua-hang'
  | 'kho-can-date'
  | 'khuyen-mai'
  | 'kiem-ke'
  | 'ca-hoa-don'
  | 'khach-hang'
  | 'he-thong';

export interface ThietLapMucMenu {
  key: MucMenu;
  icon: React.ReactNode;
  label: string;
  quyen: string | string[];
}

export const CAC_MUC_MENU: ThietLapMucMenu[] = [
  {
    key: 'tong-quan',
    icon: <BarChartOutlined />,
    label: 'Tổng quan & Báo cáo',
    quyen: ['bao_cao.ban_hang_kho', 'bao_cao.tai_chinh'],
  },
  {
    key: 'danh-muc',
    icon: <AppstoreOutlined />,
    label: 'Danh mục & Giá',
    quyen: ['danh_muc.ghi', 'gia.sua'],
  },
  {
    key: 'mua-hang',
    icon: <ShoppingCartOutlined />,
    label: 'Mua hàng & Công nợ',
    quyen: ['mua_hang.ghi', 'nhan_hang.ghi'],
  },
  {
    key: 'kho-can-date',
    icon: <DatabaseOutlined />,
    label: 'Kho & Cận date',
    quyen: ['kho.duyet', 'can_date.xu_ly'],
  },
  {
    key: 'khuyen-mai',
    icon: <GiftOutlined />,
    label: 'Khuyến mãi & Combo',
    quyen: ['danh_muc.ghi', 'gia.giam_tay'],
  },
  {
    key: 'kiem-ke',
    icon: <AuditOutlined />,
    label: 'Kiểm kê & Điều chỉnh',
    quyen: ['kiem_ke.thuc_hien', 'kiem_ke.ke_hoach'],
  },
  {
    key: 'ca-hoa-don',
    icon: <ClockCircleOutlined />,
    label: 'Ca làm việc & Hóa đơn',
    quyen: [
      'ca.xac_nhan_chenh_lech',
      'hoa_don.huy_doi_tra_duyet',
      'ca.lap_lich',
    ],
  },
  {
    key: 'khach-hang',
    icon: <TeamOutlined />,
    label: 'Khách hàng & Điểm',
    quyen: [
      'khach_hang.quan_ly',
      'khach_hang.dieu_chinh_diem',
      'ban_hang.tich_diem',
    ],
  },
  {
    key: 'he-thong',
    icon: <SettingOutlined />,
    label: 'Hệ thống & Vận hành',
    quyen: ['tai_khoan.quan_ly', 'cau_hinh.diem_voucher'],
  },
];

export function layMucMenuMacDinh(coQuyen: (ma: string) => boolean): MucMenu {
  const allowed = CAC_MUC_MENU.find((m) =>
    Array.isArray(m.quyen)
      ? m.quyen.some((q) => coQuyen(q))
      : coQuyen(m.quyen),
  );
  return allowed ? allowed.key : 'tong-quan';
}

export const KhungQuanTriView: React.FC = () => {
  const { nguoiDung, dangXuat, coQuyen } = useAuthQuanTri();
  const [mucDangChon, setMucDangChon] = useState<MucMenu>(() => layMucMenuMacDinh(coQuyen));

  useEffect(() => {
    const hopLe = CAC_MUC_MENU.some((m) => {
      if (m.key !== mucDangChon) return false;
      return Array.isArray(m.quyen)
        ? m.quyen.some((q) => coQuyen(q))
        : coQuyen(m.quyen);
    });
    if (!hopLe) {
      setMucDangChon(layMucMenuMacDinh(coQuyen));
    }
  }, [coQuyen, mucDangChon]);

  const [moThongBao, setMoThongBao] = useState(false);
  const [nhomThongBaoDangChon, setNhomThongBaoDangChon] = useState<
    'TAT_CA' | NhomThongBaoQt
  >('TAT_CA');
  const [mucDoDangChon, setMucDoDangChon] = useState<
    'TAT_CA' | MucDoNghiemTrongQt
  >('TAT_CA');
  const [chiChuaDoc, setChiChuaDoc] = useState(false);
  const [moTaiKhoanCaNhan, setMoTaiKhoanCaNhan] = useState(false);
  const [formDoiMk] = Form.useForm();

  const {
    canhBao,
    thongKe,
    danhDauDaXem,
    danhDauDaXemTatCa,
    xoaCanhBao,
    xoaHangLoatCanhBao,
  } = useThongBaoHeaderQueries({
    nhomThongBao: nhomThongBaoDangChon,
    mucDoNghiemTrong: mucDoDangChon,
    daXem: chiChuaDoc ? false : undefined,
  });
  const { doiMatKhauCaNhan } = useHeThongVanHanhQueries();

  const dsThongBao = useMemo(() => {
    const list = [...(canhBao.data || [])];
    return list.sort((a, b) => Number(a.daXem) - Number(b.daXem));
  }, [canhBao.data]);

  const soChuaDoc = useMemo(
    () =>
      thongKe.data?.tongChuaDoc ??
      dsThongBao.filter((item) => !item.daXem).length,
    [thongKe.data, dsThongBao],
  );

  const menuItems = useMemo(() => {
    const loc = CAC_MUC_MENU.filter((m) =>
      Array.isArray(m.quyen)
        ? m.quyen.some((q) => coQuyen(q))
        : coQuyen(m.quyen),
    );
    const hopLe = loc.length > 0 ? loc : CAC_MUC_MENU;
    const mapTheoKey = new Map(hopLe.map((m) => [m.key, m]));

    const nhomCauHinh: Array<{ key: string; label: string; keys: MucMenu[] }> = [
      { key: 'grp-bao-cao', label: 'Tổng quan & Báo cáo', keys: ['tong-quan'] },
      { key: 'grp-ban-hang', label: 'Bán hàng', keys: ['ca-hoa-don', 'khuyen-mai', 'khach-hang'] },
      { key: 'grp-kho', label: 'Kho & Kiểm kê', keys: ['kho-can-date', 'kiem-ke'] },
      { key: 'grp-mua-hang', label: 'Nhập hàng & NCC', keys: ['mua-hang'] },
      { key: 'grp-he-thong', label: 'Danh mục & Hệ thống', keys: ['danh-muc', 'he-thong'] },
    ];

    return nhomCauHinh
      .map((nhom) => {
        const children = nhom.keys
          .map((k) => mapTheoKey.get(k))
          .filter((item): item is ThietLapMucMenu => Boolean(item))
          .map(({ key, icon, label }) => ({ key, icon, label }));
        if (children.length === 0) return null;
        return {
          type: 'group' as const,
          key: nhom.key,
          label: nhom.label,
          children,
        };
      })
      .filter((g): g is NonNullable<typeof g> => g !== null);
  }, [coQuyen]);

  const nhanTrangHienTai = useMemo(
    () => CAC_MUC_MENU.find((m) => m.key === mucDangChon)?.label || 'Cổng Quản Trị Vận Hành',
    [mucDangChon],
  );

  const noiDungTrang = () => {
    switch (mucDangChon) {
      case 'tong-quan':
        return <TongQuanPage />;
      case 'danh-muc':
        return <DanhMucPage />;
      case 'mua-hang':
        return <MuaHangPage />;
      case 'kho-can-date':
        return <KhoCanDatePage />;
      case 'khuyen-mai':
        return <KhuyenMaiPage />;
      case 'kiem-ke':
        return <KiemKePage />;
      case 'ca-hoa-don':
        return <CaHoaDonPage />;
      case 'khach-hang':
        return <KhachHangPage />;
      case 'he-thong':
        return <HeThongVanHanhPage />;
    }
  };

  const xuLyDoiMatKhauCaNhan = async () => {
    try {
      const values = await formDoiMk.validateFields();
      await doiMatKhauCaNhan.mutateAsync({
        matKhauHienTai: values.matKhauHienTai,
        matKhauMoi: values.matKhauMoi,
      });
      message.success('Đổi mật khẩu thành công.');
      formDoiMk.resetFields();
      setMoTaiKhoanCaNhan(false);
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      message.error(err instanceof Error ? err.message : 'Đổi mật khẩu thất bại');
    }
  };

  const xuLyDocTatCa = async (nhom?: NhomThongBaoQt) => {
    try {
      await danhDauDaXemTatCa.mutateAsync(nhom);
      message.success(
        nhom
          ? 'Đã đánh dấu đã đọc toàn bộ thông báo trong mục này.'
          : 'Đã đánh dấu tất cả thông báo là đã đọc.',
      );
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Không thể cập nhật thông báo');
    }
  };

  const NHOM_META: Record<
    NhomThongBaoQt,
    { nhan: string; mau: string; icon: React.ReactNode }
  > = {
    TON_KHO: { nhan: 'Tồn kho/FEFO', mau: 'volcano', icon: <DatabaseOutlined /> },
    MUA_HANG: { nhan: 'Nhập hàng', mau: 'blue', icon: <ShoppingCartOutlined /> },
    DON_HANG: { nhan: 'Đơn hàng', mau: 'green', icon: <AuditOutlined /> },
    KHUYEN_MAI: { nhan: 'Khuyến mãi', mau: 'purple', icon: <GiftOutlined /> },
    HE_THONG: { nhan: 'Hệ thống', mau: 'geekblue', icon: <SettingOutlined /> },
  };

  const MUC_DO_META: Record<
    MucDoNghiemTrongQt,
    { nhan: string; mau: string; icon: React.ReactNode }
  > = {
    KHAN_CAP: {
      nhan: 'Khẩn cấp',
      mau: 'red',
      icon: <ExclamationCircleOutlined />,
    },
    CANH_BAO: { nhan: 'Cảnh báo', mau: 'orange', icon: <WarningOutlined /> },
    THONG_TIN: { nhan: 'Thông tin', mau: 'blue', icon: <InfoCircleOutlined /> },
  };

  const demTheoNhom = thongKe.data?.theoNhom;
  const soChuaDocMucDangChon =
    nhomThongBaoDangChon === 'TAT_CA'
      ? soChuaDoc
      : (demTheoNhom?.[nhomThongBaoDangChon] ?? 0);

  const tabItems = [
    {
      key: 'TAT_CA',
      label: (
        <Space size={4}>
          <span>Tất cả</span>
          {soChuaDoc > 0 && <Badge count={soChuaDoc} size="small" />}
        </Space>
      ),
    },
    ...(
      ['TON_KHO', 'MUA_HANG', 'DON_HANG', 'KHUYEN_MAI', 'HE_THONG'] as NhomThongBaoQt[]
    ).map((nhom) => {
      const count = demTheoNhom?.[nhom] ?? 0;
      const meta = NHOM_META[nhom];
      return {
        key: nhom,
        label: (
          <Space size={4}>
            {meta.icon}
            <span>{meta.nhan}</span>
            {count > 0 && <Badge count={count} size="small" />}
          </Space>
        ),
      };
    }),
  ];

  const noiDungThongBao = (
    <div style={{ width: 520 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 4,
        }}
      >
        <Typography.Text strong>
          Thông báo & Cảnh báo ({soChuaDoc} chưa đọc)
        </Typography.Text>
        <Space size={4}>
          {nhomThongBaoDangChon !== 'TAT_CA' && soChuaDocMucDangChon > 0 && (
            <Button
              type="link"
              size="small"
              icon={<CheckOutlined />}
              loading={danhDauDaXemTatCa.isPending}
              onClick={() => void xuLyDocTatCa(nhomThongBaoDangChon)}
            >
              Đọc mục này
            </Button>
          )}
          {soChuaDoc > 0 && (
            <Button
              type="link"
              size="small"
              icon={<CheckOutlined />}
              loading={danhDauDaXemTatCa.isPending}
              onClick={() => void xuLyDocTatCa()}
            >
              Đọc tất cả
            </Button>
          )}
        </Space>
      </div>

      <Tabs
        size="small"
        activeKey={nhomThongBaoDangChon}
        onChange={(k) => setNhomThongBaoDangChon(k as 'TAT_CA' | NhomThongBaoQt)}
        items={tabItems}
        style={{ marginBottom: 6 }}
      />

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
          gap: 8,
        }}
      >
        <Segmented
          size="small"
          value={mucDoDangChon}
          onChange={(v) => setMucDoDangChon(v as 'TAT_CA' | MucDoNghiemTrongQt)}
          options={[
            { label: 'Mọi mức', value: 'TAT_CA' },
            { label: 'Khẩn cấp', value: 'KHAN_CAP' },
            { label: 'Cảnh báo', value: 'CANH_BAO' },
            { label: 'Thông tin', value: 'THONG_TIN' },
          ]}
        />
        <Button
          size="small"
          type={chiChuaDoc ? 'primary' : 'default'}
          onClick={() => setChiChuaDoc((prev) => !prev)}
        >
          {chiChuaDoc ? 'Đang lọc chưa đọc' : 'Chỉ chưa đọc'}
        </Button>
      </div>

      <div style={{ maxHeight: 360, overflowY: 'auto' }}>
        {dsThongBao.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Không có thông báo phù hợp"
          />
        ) : (
          <List
            size="small"
            dataSource={dsThongBao.slice(0, 25)}
            renderItem={(item) => {
              const mucDoMeta =
                MUC_DO_META[item.mucDoNghiemTrong] ?? MUC_DO_META.CANH_BAO;
              const nhomMeta =
                NHOM_META[item.nhomThongBao] ?? NHOM_META.TON_KHO;
              return (
                <List.Item
                  style={{
                    background: item.daXem ? 'transparent' : '#f0f9ff',
                    padding: '8px 10px',
                    borderRadius: 6,
                    marginBottom: 4,
                    borderLeft: item.daXem
                      ? '3px solid transparent'
                      : `3px solid ${
                          item.mucDoNghiemTrong === 'KHAN_CAP'
                            ? '#ef4444'
                            : item.mucDoNghiemTrong === 'CANH_BAO'
                              ? '#f59e0b'
                              : '#3b82f6'
                        }`,
                  }}
                  actions={[
                    item.daXem ? (
                      <Tag key="read" style={{ marginInlineEnd: 0 }}>
                        Đã đọc
                      </Tag>
                    ) : (
                      <Button
                        key="mark"
                        type="link"
                        size="small"
                        onClick={async () => {
                          try {
                            await danhDauDaXem.mutateAsync(item.id);
                          } catch (err) {
                            message.error(
                              err instanceof Error
                                ? err.message
                                : 'Không thể đánh dấu đã đọc',
                            );
                          }
                        }}
                      >
                        Đã đọc
                      </Button>
                    ),
                    <Popconfirm
                      key="del"
                      title="Xóa thông báo này?"
                      okText="Xóa"
                      okButtonProps={{ danger: true }}
                      cancelText="Hủy"
                      onConfirm={() => xoaCanhBao.mutate(item.id)}
                    >
                      <Button
                        type="text"
                        size="small"
                        danger
                        aria-label="Xóa thông báo"
                        icon={<DeleteOutlined />}
                      />
                    </Popconfirm>,
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Space size={4} wrap>
                        <Tag color={mucDoMeta.mau} icon={mucDoMeta.icon}>
                          {mucDoMeta.nhan}
                        </Tag>
                        <Tag color={nhomMeta.mau} icon={nhomMeta.icon}>
                          {nhomMeta.nhan}
                        </Tag>
                        <Typography.Text
                          strong={!item.daXem}
                          style={{ fontSize: 13 }}
                        >
                          {item.tieuDe ||
                            item.tenHang ||
                            layNhanTrangThai(item.loai).nhan}
                        </Typography.Text>
                      </Space>
                    }
                    description={
                      <div>
                        <div style={{ fontSize: 12, color: '#334155' }}>
                          {item.noiDung}
                        </div>
                        {item.thoiGian && (
                          <Typography.Text
                            type="secondary"
                            style={{ fontSize: 11 }}
                          >
                            {dinhDangNgayGioVn(item.thoiGian)}
                          </Typography.Text>
                        )}
                      </div>
                    }
                  />
                </List.Item>
              );
            }}
          />
        )}
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          marginTop: 8,
          paddingTop: 8,
          borderTop: '1px solid #e2e8f0',
        }}
      >
        <Typography.Text type="secondary" style={{ fontSize: 11 }}>
          Tự động xóa sau 15–30 ngày
        </Typography.Text>
        <Space size={4}>
          <Popconfirm
            title="Xóa tất cả thông báo đã đọc?"
            okText="Xóa"
            cancelText="Hủy"
            onConfirm={() =>
              xoaHangLoatCanhBao.mutate({
                chiDaXem: true,
                nhomThongBao: nhomThongBaoDangChon,
              })
            }
          >
            <Button
              size="small"
              type="text"
              icon={<DeleteOutlined />}
              disabled={!dsThongBao.some((i) => i.daXem)}
              loading={xoaHangLoatCanhBao.isPending}
            >
              Xóa đã đọc
            </Button>
          </Popconfirm>
          <Popconfirm
            title="Xóa tất cả thông báo trong mục này?"
            okText="Xóa tất cả"
            okButtonProps={{ danger: true }}
            cancelText="Hủy"
            onConfirm={() =>
              xoaHangLoatCanhBao.mutate({
                chiDaXem: false,
                nhomThongBao: nhomThongBaoDangChon,
              })
            }
          >
            <Button
              size="small"
              type="text"
              danger
              icon={<DeleteOutlined />}
              disabled={dsThongBao.length === 0}
              loading={xoaHangLoatCanhBao.isPending}
            >
              Xóa tất cả
            </Button>
          </Popconfirm>
        </Space>
      </div>
    </div>
  );

  const vaiTroNhan = layNhanTrangThai(nguoiDung?.vaiTroMa || 'QUAN_LY');

  return (
    <Layout className="qt-shell-layout">
      <Layout.Sider
        breakpoint="lg"
        collapsedWidth={68}
        width={256}
        className="qt-shell-sider"
      >
        <div className="qt-sider-brand">
          <span className="qt-sider-logo-mark" aria-hidden="true">
            BA
          </span>
          <div style={{ lineHeight: 1.25, overflow: 'hidden' }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#f8fafc', whiteSpace: 'nowrap' }}>
              Siêu Thị Bình An
            </div>
            <div style={{ fontSize: 11, color: '#94a3b8', whiteSpace: 'nowrap' }}>
              Quản Trị Vận Hành
            </div>
          </div>
        </div>
        <Menu
          className="qt-sider-menu"
          theme="dark"
          mode="inline"
          style={{ background: '#0b1628', borderInlineEnd: 0, paddingInline: 6 }}
          selectedKeys={[mucDangChon]}
          onClick={(e) => setMucDangChon(e.key as MucMenu)}
          items={menuItems}
        />
      </Layout.Sider>

      <Layout className="qt-shell-main">
        <Layout.Header className="qt-shell-header">
          <Space size={10}>
            <Typography.Text strong style={{ fontSize: 16, color: '#0b1628' }}>
              {nhanTrangHienTai}
            </Typography.Text>
          </Space>
          <Space size="middle">
            <Popover
              content={noiDungThongBao}
              trigger="click"
              placement="bottomRight"
              open={moThongBao}
              onOpenChange={setMoThongBao}
            >
              <Badge count={soChuaDoc} size="small" overflowCount={99}>
                <Button
                  type="text"
                  icon={<BellOutlined style={{ fontSize: 18 }} />}
                  aria-label="Thông báo"
                />
              </Badge>
            </Popover>

            <Button
              type="text"
              icon={<UserOutlined />}
              onClick={() => {
                formDoiMk.resetFields();
                setMoTaiKhoanCaNhan(true);
              }}
            >
              <Space size={6}>
                <Tag color={vaiTroNhan.mau} style={{ marginInlineEnd: 0 }}>
                  {vaiTroNhan.nhan}
                </Tag>
                <span>{nguoiDung?.hoTen || nguoiDung?.tenDangNhap}</span>
              </Space>
            </Button>

            <Button icon={<LogoutOutlined />} onClick={dangXuat}>
              Đăng xuất
            </Button>
          </Space>
        </Layout.Header>

        <Layout.Content className="qt-shell-content">
          {noiDungTrang()}
        </Layout.Content>
      </Layout>

      <Modal
        open={moTaiKhoanCaNhan}
        title="Tài khoản cá nhân"
        footer={null}
        onCancel={() => setMoTaiKhoanCaNhan(false)}
      >
        <Descriptions bordered size="small" column={1}>
          <Descriptions.Item label="Họ và tên">
            {nguoiDung?.hoTen || '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Tên đăng nhập">
            {nguoiDung?.tenDangNhap || '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Vai trò">
            <Tag color={vaiTroNhan.mau}>{vaiTroNhan.nhan}</Tag>
          </Descriptions.Item>
        </Descriptions>

        <Divider orientation="left">Đổi mật khẩu</Divider>

        <Form form={formDoiMk} layout="vertical" onFinish={() => void xuLyDoiMatKhauCaNhan()}>
          <Form.Item
            name="matKhauHienTai"
            label="Mật khẩu hiện tại"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại' }]}
          >
            <Input.Password prefix={<KeyOutlined />} placeholder="Nhập mật khẩu hiện tại" />
          </Form.Item>
          <Form.Item
            name="matKhauMoi"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu mới' },
              { min: 6, message: 'Mật khẩu mới phải có ít nhất 6 ký tự' },
            ]}
          >
            <Input.Password prefix={<KeyOutlined />} placeholder="Ít nhất 6 ký tự" />
          </Form.Item>
          <Form.Item
            name="xacNhanMatKhau"
            label="Xác nhận mật khẩu mới"
            dependencies={['matKhauMoi']}
            rules={[
              { required: true, message: 'Vui lòng xác nhận mật khẩu mới' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('matKhauMoi') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Mật khẩu xác nhận không khớp'));
                },
              }),
            ]}
          >
            <Input.Password prefix={<KeyOutlined />} placeholder="Nhập lại mật khẩu mới" />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setMoTaiKhoanCaNhan(false)}>Đóng</Button>
              <Button type="primary" htmlType="submit" loading={doiMatKhauCaNhan.isPending}>
                Cập nhật mật khẩu
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <ChatbotWidget />
    </Layout>
  );
};
