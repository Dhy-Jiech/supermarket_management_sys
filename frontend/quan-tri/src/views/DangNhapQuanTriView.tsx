import React, { useState } from 'react';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { useAuthQuanTri } from '../viewmodels/useAuthQuanTri';

export const DangNhapQuanTriView: React.FC = () => {
  const { dangNhap, dangTai, loi } = useAuthQuanTri();
  const [tenDangNhap, setTenDangNhap] = useState('');
  const [matKhau, setMatKhau] = useState('');

  const xuLySubmit = async () => {
    if (!tenDangNhap.trim() || !matKhau) return;
    await dangNhap(tenDangNhap.trim(), matKhau);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0f172a',
        padding: 16,
      }}
    >
      <Card style={{ width: '100%', maxWidth: 400 }} bordered={false}>
        <Typography.Title level={4} style={{ marginTop: 0, marginBottom: 4 }}>
          Quản Trị Siêu Thị Mini
        </Typography.Title>
        <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
          Đăng nhập cổng quản lý kho, mua hàng & báo cáo
        </Typography.Text>

        {loi && (
          <Alert type="error" message={loi} showIcon style={{ marginBottom: 16 }} />
        )}

        <Form layout="vertical" onFinish={xuLySubmit}>
          <Form.Item label="Tên đăng nhập" required>
            <Input
              prefix={<UserOutlined />}
              size="large"
              autoFocus
              value={tenDangNhap}
              onChange={(e) => setTenDangNhap(e.target.value)}
              placeholder="Ví dụ: admin"
            />
          </Form.Item>
          <Form.Item label="Mật khẩu" required>
            <Input.Password
              prefix={<LockOutlined />}
              size="large"
              value={matKhau}
              onChange={(e) => setMatKhau(e.target.value)}
              placeholder="Nhập mật khẩu..."
            />
          </Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            size="large"
            block
            loading={dangTai}
            disabled={!tenDangNhap.trim() || !matKhau}
          >
            Đăng nhập hệ thống
          </Button>
        </Form>
      </Card>
    </div>
  );
};

