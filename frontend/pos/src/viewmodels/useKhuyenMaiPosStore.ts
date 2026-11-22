import { create } from 'zustand';
import type { KhuyenMaiPosXem } from '@sieuthi/shared';
import { posApi } from '../models/services/posApi';

export interface KhuyenMaiPosState {
  danhSach: KhuyenMaiPosXem[];
  tuKhoa: string;
  loaiLoc: string;
  dangTai: boolean;
  loi: string | null;

  taiDanhSach: (override?: { tuKhoa?: string; loaiLoc?: string }) => Promise<void>;
  datTuKhoa: (tuKhoa: string) => void;
  datLoaiLoc: (loaiLoc: string) => Promise<void>;
}

export const useKhuyenMaiPosStore = create<KhuyenMaiPosState>((set, get) => ({
  danhSach: [],
  tuKhoa: '',
  loaiLoc: 'TAT_CA',
  dangTai: false,
  loi: null,

  async taiDanhSach(override) {
    const cur = get();
    const tuKhoa = override?.tuKhoa !== undefined ? override.tuKhoa : cur.tuKhoa;
    const loaiLoc = override?.loaiLoc !== undefined ? override.loaiLoc : cur.loaiLoc;

    set({ dangTai: true, loi: null, tuKhoa, loaiLoc });
    try {
      const ds = await posApi.layKhuyenMaiPos({
        search: tuKhoa,
        loai: loaiLoc,
      });
      set({ danhSach: ds, dangTai: false, loi: null });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể tải danh sách khuyến mãi. Vui lòng kiểm tra kết nối mạng.';
      set({ dangTai: false, loi: msg });
    }
  },

  datTuKhoa(tuKhoa) {
    set({ tuKhoa });
  },

  async datLoaiLoc(loaiLoc) {
    await get().taiDanhSach({ loaiLoc });
  },
}));

