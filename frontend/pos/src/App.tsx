import React, { useEffect } from 'react';
import { useAuthCaStore } from './viewmodels/useAuthCaStore';
import { useChuDePosStore } from './viewmodels/useChuDePos';
import { MobileScannerPage } from './views/MobileScannerPage';
import { DangNhapView } from './views/modals/DangNhapVaCaModals';
import { PosBanHangView } from './views/PosBanHangView';

export const App: React.FC = () => {
  const laTrangQuetDienThoai =
    typeof window !== 'undefined' &&
    window.location.pathname.startsWith('/mobile-scanner');

  const { nguoiDung, khoiPhucPhien } = useAuthCaStore();
  const khoiTaoChuDe = useChuDePosStore((s) => s.khoiTaoChuDe);

  useEffect(() => {
    khoiTaoChuDe();
    if (!laTrangQuetDienThoai) {
      void khoiPhucPhien();
    }
  }, [khoiTaoChuDe, khoiPhucPhien, laTrangQuetDienThoai]);

  // Route /mobile-scanner truy cập bằng session + token từ mã QR, không cần đăng nhập lại
  if (laTrangQuetDienThoai) {
    return <MobileScannerPage />;
  }

  if (!nguoiDung) {
    return <DangNhapView />;
  }

  return <PosBanHangView />;
};

export default App;

