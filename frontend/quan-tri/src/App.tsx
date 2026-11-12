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
          colorPrimary: '#0d7a5f',
          borderRadius: 6,
          fontFamily: "'Be Vietnam Pro', 'Segoe UI', system-ui, -apple-system, sans-serif",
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

