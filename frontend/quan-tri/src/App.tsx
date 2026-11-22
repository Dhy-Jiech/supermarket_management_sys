import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { AuthQuanTriProvider, useAuthQuanTri } from './viewmodels/useAuthQuanTri';
import { DangNhapQuanTriView } from './views/DangNhapQuanTriView';
import { KhungQuanTriView } from './views/KhungQuanTriView';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

const NoiDungUngDung: React.FC = () => {
  const { nguoiDung } = useAuthQuanTri();
  return nguoiDung ? <KhungQuanTriView /> : <DangNhapQuanTriView />;
};

export const App: React.FC = () => {
  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        token: {
          colorPrimary: '#0d9488',
          colorInfo: '#0284c7',
          colorSuccess: '#0d9488',
          colorWarning: '#d97706',
          colorError: '#dc2626',
          colorTextBase: '#0b1628',
          colorBgLayout: '#f4f7fb',
          colorBorderSecondary: '#e2e8f0',
          borderRadius: 8,
          fontSize: 14,
          fontFamily: "'Be Vietnam Pro', 'Segoe UI', system-ui, -apple-system, sans-serif",
        },
        components: {
          Layout: {
            siderBg: '#0b1628',
            headerBg: '#ffffff',
            bodyBg: '#f4f7fb',
          },
          Menu: {
            darkItemBg: '#0b1628',
            darkSubMenuItemBg: '#0f1f36',
            darkItemSelectedBg: '#0d9488',
            darkItemHoverBg: '#132238',
            darkItemColor: '#cbd5e1',
            darkItemSelectedColor: '#ffffff',
            darkGroupTitleColor: '#94a3b8',
          },
          Card: {
            borderRadiusLG: 10,
            paddingLG: 18,
          },
          Table: {
            headerBg: '#f8fafc',
            headerColor: '#334155',
            rowHoverBg: '#f0fdfa',
            borderColor: '#e2e8f0',
          },
          Button: {
            controlHeight: 36,
            borderRadius: 8,
          },
          Input: {
            controlHeight: 36,
          },
          Select: {
            controlHeight: 36,
          },
        },
      }}
    >
      <QueryClientProvider client={queryClient}>
        <AuthQuanTriProvider>
          <NoiDungUngDung />
        </AuthQuanTriProvider>
      </QueryClientProvider>
    </ConfigProvider>
  );
};

export default App;
