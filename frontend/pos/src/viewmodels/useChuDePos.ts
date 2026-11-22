import {
  docCheDoGiaoDienDaLuu,
  luuVaApDungCheDoGiaoDien,
  type CheDoGiaoDien,
} from '@sieuthi/shared';
import { create } from 'zustand';

interface StateChuDePos {
  cheDo: CheDoGiaoDien;
  khoiTaoChuDe: () => void;
  datCheDo: (cheDo: CheDoGiaoDien) => void;
  chuyenCheDo: () => void;
}

export const useChuDePosStore = create<StateChuDePos>((set, get) => ({
  cheDo: docCheDoGiaoDienDaLuu(),

  khoiTaoChuDe: () => {
    const hienTai = docCheDoGiaoDienDaLuu();
    luuVaApDungCheDoGiaoDien(hienTai);
    set({ cheDo: hienTai });
  },

  datCheDo: (cheDoMoi) => {
    luuVaApDungCheDoGiaoDien(cheDoMoi);
    set({ cheDo: cheDoMoi });
  },

  chuyenCheDo: () => {
    const tiepTheo: CheDoGiaoDien = get().cheDo === 'sang' ? 'toi' : 'sang';
    luuVaApDungCheDoGiaoDien(tiepTheo);
    set({ cheDo: tiepTheo });
  },
}));

