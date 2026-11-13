import React, { useEffect, useMemo, useState } from 'react';
import {
  AppstoreOutlined,
  AuditOutlined,
  BarChartOutlined,
  BellOutlined,
  CheckOutlined,
  ClockCircleOutlined,
  DatabaseOutlined,
  GiftOutlined,
  KeyOutlined,
  LogoutOutlined,
  SettingOutlined,
  ShoppingCartOutlined,
  TeamOutlined,
  UserOutlined,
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
  Popover,
  Space,
  Tag,
  Typography,
  message,
} from 'antd';
import { dinhDangNgayGioVn } from '../models/utils/dinhDang';
import { useAuthQuanTri } from '../viewmodels/useAuthQuanTri';
import { useHeThongVanHanhQueries, useThongBaoHeaderQueries } from '../viewmodels/useQuanTriQueries';
import { DanhMucPage } from './pages/DanhMucPage';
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
  const [moTaiKhoanCaNhan, setMoTaiKhoanCaNhan] = useState(false);
  const [formDoiMk] = Form.useForm();

  const { canhBao, danhDauDaXem } = useThongBaoHeaderQueries();
  const { doiMatKhauCaNhan } = useHeThongVanHanhQueries();

  const dsThongBao = useMemo(() => {
    const list = [...(canhBao.data || [])];
    return list.sort((a, b) => Number(a.daXem) - Number(b.daXem));
  }, [canhBao.data]);

  const soChuaDoc = useMemo(
    () => dsThongBao.filter((item) => !item.daXem).length,
    [dsThongBao],
  );

  const menuItems = useMemo(() => {
    const loc = CAC_MUC_MENU.filter((m) =>
      Array.isArray(m.quyen)
        ? m.quyen.some((q) => coQuyen(q))
        : coQuyen(m.quyen),
    );
    return (loc.length > 0 ? loc : CAC_MUC_MENU).map(({ key, icon, label }) => ({
      key,
      icon,
      label,
    }));
  }, [coQuyen]);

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

  const xuLyDocTatCa = async () => {
    const chuaDoc = dsThongBao.filter((item) => !item.daXem);
    if (chuaDoc.length === 0) return;
    try {
      await Promise.all(chuaDoc.map((item) => danhDauDaXem.mutateAsync(item.id)));
      message.success('Đã đánh dấu tất cả thông báo là đã đọc.');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Không thể cập nhật thông báo');
    }
  };

  const noiDungThongBao = (
    <div style={{ width: 380, maxHeight: 420, overflowY: 'auto' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
        }}
      >
        <Typography.Text strong>Thông báo & Cảnh báo ({soChuaDoc} chưa đọc)</Typography.Text>
        {soChuaDoc > 0 && (
          <Button
            type="link"
            size="small"
            icon={<CheckOutlined />}
            onClick={() => void xuLyDocTatCa()}
          >
            Đọc tất cả
          </Button>
        )}
      </div>
      {dsThongBao.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có thông báo mới" />
      ) : (
        <List
          size="small"
          dataSource={dsThongBao.slice(0, 15)}
          renderItem={(item) => {
            const mucDo = layNhanTrangThai(item.mucDo);
            return (
              <List.Item
                style={{
                  background: item.daXem ? 'transparent' : '#f0f9ff',
                  padding: '8px 10px',
                  borderRadius: 6,
                  marginBottom: 4,
                }}
                actions={
                  item.daXem
                    ? [<Tag key="read">Đã đọc</Tag>]
                    : [
                        <Button
                          key="mark"
                          type="link"
                          size="small"
                          onClick={async () => {
                            try {
                              await danhDauDaXem.mutateAsync(item.id);
                            } catch (err) {
                              message.error(
                                err instanceof Error ? err.message : 'Không thể đánh dấu đã đọc',
                              );
                            }
                          }}
                        >
                          Đã đọc
                        </Button>,
                      ]
                }
              >
                <List.Item.Meta
                  title={
                    <Space size={6}>
                      <Tag color={mucDo.mau}>{mucDo.nhan}</Tag>
                      <Typography.Text strong={!item.daXem} style={{ fontSize: 13 }}>
                        {item.tenHang || layNhanTrangThai(item.loai).nhan}
                      </Typography.Text>
                    </Space>
                  }
                  description={
                    <div>
                      <div style={{ fontSize: 12, color: '#334155' }}>{item.noiDung}</div>
                      {item.thoiGian && (
                        <Typography.Text type="secondary" style={{ fontSize: 11 }}>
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
  );

  const vaiTroNhan = layNhanTrangThai(nguoiDung?.vaiTroMa || 'QUAN_LY');

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Layout.Sider
        breakpoint="lg"
        collapsedWidth={64}
        width={240}
        style={{ background: '#0f172a' }}
      >
        <div
          style={{
            padding: '16px 16px 12px',
            color: '#f8fafc',
            fontWeight: 700,
            fontSize: 15,
            borderBottom: '1px solid #1e293b',
          }}
        >
          Siêu Thị Mini — Quản Trị
        </div>
        <Menu
          theme="dark"
          mode="inline"
          style={{ background: '#0f172a' }}
          selectedKeys={[mucDangChon]}
          onClick={(e) => setMucDangChon(e.key as MucMenu)}
          items={menuItems}
        />
      </Layout.Sider>

      <Layout>
        <Layout.Header
          style={{
            background: '#ffffff',
            padding: '0 20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <Typography.Text strong style={{ fontSize: 16 }}>
            Cổng Quản Trị Vận Hành
          </Typography.Text>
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

        <Layout.Content style={{ padding: 20, background: '#f1f5f9' }}>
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
    </Layout>
  );
};
