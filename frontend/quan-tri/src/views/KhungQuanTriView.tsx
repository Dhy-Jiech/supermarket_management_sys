import React, { useMemo, useState } from 'react';
import {
  AppstoreOutlined,
  AuditOutlined,
  BarChartOutlined,
  ClockCircleOutlined,
  DatabaseOutlined,
  GiftOutlined,
  LogoutOutlined,
  SettingOutlined,
  ShoppingCartOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { Button, Layout, Menu, Space, Tag, Typography } from 'antd';
import { useAuthQuanTri } from '../viewmodels/useAuthQuanTri';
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

type MucMenu =
  | 'tong-quan'
  | 'danh-muc'
  | 'mua-hang'
  | 'kho-can-date'
  | 'khuyen-mai'
  | 'kiem-ke'
  | 'ca-hoa-don'
  | 'khach-hang'
  | 'he-thong';

export const KhungQuanTriView: React.FC = () => {
  const { nguoiDung, dangXuat, coQuyen } = useAuthQuanTri();
  const [mucDangChon, setMucDangChon] = useState<MucMenu>('tong-quan');

  const menuItems = useMemo(() => {
    const all = [
      { key: 'tong-quan', icon: <BarChartOutlined />, label: 'Tổng quan & Báo cáo', quyen: 'bao_cao.xem' },
      { key: 'danh-muc', icon: <AppstoreOutlined />, label: 'Danh mục & Giá', quyen: 'hang_hoa.xem' },
      { key: 'mua-hang', icon: <ShoppingCartOutlined />, label: 'Mua hàng & Công nợ', quyen: 'mua_hang.xem' },
      { key: 'kho-can-date', icon: <DatabaseOutlined />, label: 'Kho & Cận date', quyen: 'kho.xem' },
      { key: 'khuyen-mai', icon: <GiftOutlined />, label: 'Khuyến mãi & Combo', quyen: 'khuyen_mai.xem' },
      { key: 'kiem-ke', icon: <AuditOutlined />, label: 'Kiểm kê & Điều chỉnh', quyen: 'kiem_ke.xem' },
      { key: 'ca-hoa-don', icon: <ClockCircleOutlined />, label: 'Ca làm việc & Hóa đơn', quyen: 'ca.xem' },
      { key: 'khach-hang', icon: <TeamOutlined />, label: 'Khách hàng & Điểm', quyen: 'khach_hang.xem' },
      { key: 'he-thong', icon: <SettingOutlined />, label: 'Hệ thống & Vận hành', quyen: 'cau_hinh.xem' },
    ];
    const loc = all.filter((m) => coQuyen(m.quyen));
    return (loc.length > 0 ? loc : all).map(({ key, icon, label }) => ({ key, icon, label }));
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
          <Typography.Text strong>
            Cổng Quản Trị Vận Hành (React + Ant Design + TanStack Query)
          </Typography.Text>
          <Space>
            <Tag color="green">{nguoiDung?.vaiTroMa || 'QUAN_LY'}</Tag>
            <Typography.Text>{nguoiDung?.hoTen || nguoiDung?.tenDangNhap}</Typography.Text>
            <Button icon={<LogoutOutlined />} onClick={dangXuat}>
              Đăng xuất
            </Button>
          </Space>
        </Layout.Header>

        <Layout.Content style={{ padding: 20, background: '#f1f5f9' }}>
          {noiDungTrang()}
        </Layout.Content>
      </Layout>
    </Layout>
  );
};

