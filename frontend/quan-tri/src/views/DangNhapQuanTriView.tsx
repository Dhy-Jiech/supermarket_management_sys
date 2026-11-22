import React, { useState } from 'react';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import logoIcon from '@sieuthi/shared/logo/logo1.png';
import logoChu from '@sieuthi/shared/logo/logo2.png';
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
        background: 'linear-gradient(135deg, #0D3B2E 0%, #14533F 100%)',
        padding: 16,
      }}
    >
      <Card style={{ width: '100%', maxWidth: 400 }} bordered={false}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 14,
            padding: '8px 12px',
            borderRadius: 14,
            background: '#ECFDF3',
            border: '1px solid #BBF7D0',
            width: 'fit-content',
          }}
        >
          <img src={logoIcon} alt="KeyMart" style={{ width: 42, height: 42, objectFit: 'contain', transform: 'scale(1.18)' }} />
          <img src={logoChu} alt="KeyMart" style={{ height: 30, width: 'auto', objectFit: 'contain' }} />
        </div>
        <Typography.Title level={4} style={{ marginTop: 0, marginBottom: 4 }}>
          Cổng Quản Trị Siêu Thị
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

