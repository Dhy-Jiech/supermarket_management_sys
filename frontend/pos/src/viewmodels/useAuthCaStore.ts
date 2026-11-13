import { create } from 'zustand';
import type { CaLamViecPos, ThongTinNguoiDungPos } from '../models/types';
import { docPhienLuu, luuPhien, LoiApiPos } from '../models/services/apiClient';
import { posApi } from '../models/services/posApi';
import { socketPosClient } from '../models/services/socketClient';

const KHOA_NGUOI_DUNG = 'sieuthi_pos_nguoi_dung';

function docNguoiDungLuu(): ThongTinNguoiDungPos | null {
  if (typeof globalThis.localStorage === 'undefined') return null;
  const raw = globalThis.localStorage.getItem(KHOA_NGUOI_DUNG);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ThongTinNguoiDungPos;
  } catch {
    return null;
  }
}

function luuNguoiDung(nd: ThongTinNguoiDungPos | null): void {
  if (typeof globalThis.localStorage === 'undefined') return;
  if (!nd) {
    globalThis.localStorage.removeItem(KHOA_NGUOI_DUNG);
  } else {
    globalThis.localStorage.setItem(KHOA_NGUOI_DUNG, JSON.stringify(nd));
  }
}

export interface KetQuaKetCa {
  ca: Record<string, unknown>;
  dongDoiSoat: Array<{
    id: string;
    phuongThuc: string;
    tienHeThong: number;
    tienThucTe: number;
    chenhLech: number;
    vuotNguong: boolean;
    lyDoGiaiTrinh?: string | null;
  }>;
  bienBan?: Record<string, unknown> | null;
}

interface AuthCaState {
  nguoiDung: ThongTinNguoiDungPos | null;
  mayId: string;
  caHienTai: CaLamViecPos | null;
  dangTai: boolean;
  loi: string | null;
  ketQuaKetCa: KetQuaKetCa | null;
  canhBaoPhienBan: string | null;

  khoiPhucPhien: () => Promise<void>;
  dangNhap: (tenDangNhap: string, matKhau: string, mayId: string) => Promise<boolean>;
  dangXuat: () => void;
  taiCaHienTai: () => Promise<void>;
  moCa: (quyDauCa: number) => Promise<boolean>;
  ketCa: (tienDem: { tienMat: number; chuyenKhoan?: number }) => Promise<KetQuaKetCa | null>;
  giaiTrinhCa: (dong: Array<{ dongDoiSoatId: string; lyDo: string }>) => Promise<boolean>;
  dongKetQuaKetCa: () => void;
  xinTokenDuyetPin: (maPin: string) => Promise<string>;
  coQuyen: (maQuyen: string) => boolean;
}

export const useAuthCaStore = create<AuthCaState>((set, get) => ({
  nguoiDung: docNguoiDungLuu(),
  mayId: docPhienLuu()?.mayId || 'POS-01',
  caHienTai: null,
  dangTai: false,
  loi: null,
  ketQuaKetCa: null,
  canhBaoPhienBan: null,

  khoiPhucPhien: async () => {
    const phien = docPhienLuu();
    const nd = docNguoiDungLuu();
    if (!phien?.accessToken || !nd) return;

    set({ nguoiDung: nd, mayId: phien.mayId || 'POS-01' });
    socketPosClient.ketNoi(phien.accessToken, phien.mayId || 'POS-01', {
      onPhienBan: (pb) => {
        if (pb.phienBanToiThieuPos && pb.phienBanToiThieuPos > '1.0.0') {
          set({
            canhBaoPhienBan: `Phiên bản POS tối thiểu yêu cầu là ${pb.phienBanToiThieuPos}. Vui lòng cập nhật trước khi bán.`,
          });
        }
      },
    });
    await get().taiCaHienTai();
  },

  dangNhap: async (tenDangNhap, matKhau, mayId) => {
    set({ dangTai: true, loi: null });
    try {
      const mayChuan = mayId.trim() || 'POS-01';
      const kq = await posApi.dangNhap(tenDangNhap.trim(), matKhau);
      luuPhien({
        accessToken: kq.accessToken,
        refreshToken: kq.refreshToken,
        mayId: mayChuan,
      });
      luuNguoiDung(kq.nguoiDung);
      set({ nguoiDung: kq.nguoiDung, mayId: mayChuan, dangTai: false });

      socketPosClient.ketNoi(kq.accessToken, mayChuan, {
        onPhienBan: (pb) => {
          if (pb.phienBanToiThieuPos && pb.phienBanToiThieuPos > '1.0.0') {
            set({
              canhBaoPhienBan: `Phiên bản POS tối thiểu yêu cầu là ${pb.phienBanToiThieuPos}. Vui lòng cập nhật trước khi bán.`,
            });
          }
        },
      });

      await get().taiCaHienTai();
      return true;
    } catch (err) {
      const msg =
        err instanceof LoiApiPos
          ? err.thongDiep
          : 'Không thể kết nối máy chủ để đăng nhập';
      set({ dangTai: false, loi: msg });
      return false;
    }
  },

  dangXuat: () => {
    socketPosClient.ngatKetNoi();
    luuPhien(null);
    luuNguoiDung(null);
    set({ nguoiDung: null, caHienTai: null, ketQuaKetCa: null, loi: null });
  },

  taiCaHienTai: async () => {
    try {
      const ca = await posApi.layCaHienTai();
      set({ caHienTai: ca });
    } catch {
      // Giữ trạng thái hiện tại nếu đang offline
    }
  },

  moCa: async (quyDauCa) => {
    set({ dangTai: true, loi: null });
    try {
      const ca = await posApi.moCa(Math.round(quyDauCa), get().mayId);
      set({ caHienTai: ca, dangTai: false });
      return true;
    } catch (err) {
      const msg = err instanceof LoiApiPos ? err.thongDiep : 'Không thể mở ca';
      set({ dangTai: false, loi: msg });
      return false;
    }
  },

  ketCa: async (tienDem) => {
    const ca = get().caHienTai;
    if (!ca) return null;
    set({ dangTai: true, loi: null });
    try {
      const kq = (await posApi.ketCa(ca.id, {
        tienMat: Math.round(tienDem.tienMat),
        ...(tienDem.chuyenKhoan !== undefined
          ? { chuyenKhoan: Math.round(tienDem.chuyenKhoan) }
          : {}),
      })) as unknown as KetQuaKetCa;
      set({
        dangTai: false,
        ketQuaKetCa: kq,
        caHienTai: null,
      });
      return kq;
    } catch (err) {
      const msg = err instanceof LoiApiPos ? err.thongDiep : 'Lỗi kết ca';
      set({ dangTai: false, loi: msg });
      return null;
    }
  },

  giaiTrinhCa: async (dong) => {
    const caId = (get().ketQuaKetCa?.ca as { id?: string } | undefined)?.id;
    if (!caId) return false;
    set({ dangTai: true, loi: null });
    try {
      const kq = (await posApi.giaiTrinhCa(caId, dong)) as unknown as KetQuaKetCa;
      set({ dangTai: false, ketQuaKetCa: kq });
      return true;
    } catch (err) {
      const msg = err instanceof LoiApiPos ? err.thongDiep : 'Lỗi gửi giải trình';
      set({ dangTai: false, loi: msg });
      return false;
    }
  },

  dongKetQuaKetCa: () => set({ ketQuaKetCa: null }),

  xinTokenDuyetPin: async (maPin) => {
    const kq = await posApi.duyetPin(maPin);
    return kq.tokenDuyet;
  },

  coQuyen: (maQuyen) => {
    const nd = get().nguoiDung;
    if (!nd) return false;
    if (nd.vaiTroMa === 'QUAN_LY') return true;
    const dsQuyen =
      nd.quyen ??
      (nd as unknown as { danhSachQuyen?: string[] }).danhSachQuyen ??
      [];
    return Array.isArray(dsQuyen) && dsQuyen.includes(maQuyen);
  },
}));

