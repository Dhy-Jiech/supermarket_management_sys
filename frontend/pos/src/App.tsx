import React, { useEffect } from 'react';
import { useAuthCaStore } from './viewmodels/useAuthCaStore';
import { DangNhapView } from './views/modals/DangNhapVaCaModals';
import { PosBanHangView } from './views/PosBanHangView';

export const App: React.FC = () => {
  const { nguoiDung, khoiPhucPhien } = useAuthCaStore();

  useEffect(() => {
    void khoiPhucPhien();
  }, [khoiPhucPhien]);

  if (!nguoiDung) {
    return <DangNhapView />;
  }

  return <PosBanHangView />;
};

export default App;

