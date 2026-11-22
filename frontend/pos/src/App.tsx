import React, { useEffect } from 'react';
import { useAuthCaStore } from './viewmodels/useAuthCaStore';
import { useChuDePosStore } from './viewmodels/useChuDePos';
import { DangNhapView } from './views/modals/DangNhapVaCaModals';
import { PosBanHangView } from './views/PosBanHangView';

export const App: React.FC = () => {
  const { nguoiDung, khoiPhucPhien } = useAuthCaStore();
  const khoiTaoChuDe = useChuDePosStore((s) => s.khoiTaoChuDe);

  useEffect(() => {
    khoiTaoChuDe();
    void khoiPhucPhien();
  }, [khoiTaoChuDe, khoiPhucPhien]);

  if (!nguoiDung) {
    return <DangNhapView />;
  }

  return <PosBanHangView />;
};

export default App;

