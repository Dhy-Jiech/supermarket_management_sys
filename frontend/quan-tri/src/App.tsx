import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthQuanTriProvider, useAuthQuanTri } from './viewmodels/useAuthQuanTri';
import { ChuDeQuanTriProvider } from './viewmodels/useChuDeQuanTri';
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
    <ChuDeQuanTriProvider>
      <QueryClientProvider client={queryClient}>
        <AuthQuanTriProvider>
          <NoiDungUngDung />
        </AuthQuanTriProvider>
      </QueryClientProvider>
    </ChuDeQuanTriProvider>
  );
};

export default App;
