import { create } from 'zustand';
import type { CaLamViecPos, ThongTinNguoiDungPos } from '../models/types';
import { docPhienLuu, luuPhien, LoiApiPos } from '../models/services/apiClient';
import { posApi } from '../models/services/posApi';
import { socketPosClient } from '../models/services/socketClient';

const KHOA_NGUOI_DUNG = 'sieuthi_pos_nguoi_dung';

export function layDanhSachQuyenPos(nd: ThongTinNguoiDungPos | null): string[] {
  if (!nd) return [];
  if (Array.isArray(nd.quyen) && nd.quyen.length > 0) return nd.quyen;
  if (Array.isArray(nd.danhSachQuyen)) return nd.danhSachQuyen;
  return Array.isArray(nd.quyen) ? nd.quyen : [];
}

export function chuanHoaNguoiDungPos(
  nd: ThongTinNguoiDungPos | null,
): ThongTinNguoiDungPos | null {
  if (!nd) return null;
  const dsQuyen = layDanhSachQuyenPos(nd);
  return {
    ...nd,
    quyen: dsQuyen,
    danhSachQuyen: dsQuyen,
  };
}

export function coQuyenPos(nd: ThongTinNguoiDungPos | null, maQuyen: string): boolean {
  if (!nd) return false;
  if (nd.vaiTroMa === 'QUAN_LY' || nd.vaiTroMa === 'ADMIN') return true;
  return layDanhSachQuyenPos(nd).includes(maQuyen);
}

function docNguoiDungLuu(): ThongTinNguoiDungPos | null {
  if (typeof globalThis.localStorage === 'undefined') return null;
  const raw = globalThis.localStorage.getItem(KHOA_NGUOI_DUNG);
  if (!raw) return null;
  try {
    return chuanHoaNguoiDungPos(JSON.parse(raw) as ThongTinNguoiDungPos);
  } catch {
    return null;
  }
}

function luuNguoiDung(nd: ThongTinNguoiDungPos | null): void {
  if (typeof globalThis.localStorage === 'undefined') return;
  if (!nd) {
    globalThis.localStorage.removeItem(KHOA_NGUOI_DUNG);
  } else {
    globalThis.localStorage.setItem(KHOA_NGUOI_DUNG, JSON.stringify(chuanHoaNguoiDungPos(nd)));
  }
}

export interface KetQuaKetCa {
  id?: string;
  maCa?: string;
  trangThai?: string;
  yeuCauGiaiTrinh?: boolean;
  quyDauCa?: number;
  doanhThuTienMat?: number;
  doanhThuChuyenKhoan?: number;
  tongDoanhThuCa?: number;
  tienMatDuKien?: number;
  tienMatThucTe?: number;
  chenhLech?: number;
  lyDoChenhLech?: string | null;
  trangThaiXuLyChenhLech?: string;
  ca?: Record<string, unknown>;
  dongDoiSoat: Array<{
    id: string;
    phuongThuc: string;
    tienHeThong: number;
    tienThucTe: number;
    soTienHeThong?: number;
    soTienThucTe?: number;
    chenhLech: number;
    vuotNguong: boolean;
    daXacNhan?: boolean;
    lyDoGiaiTrinh?: string | null;
  }>;
  bienBan?: Record<string, unknown> | null;
  bienBanKetCa?: Record<string, unknown> | null;
}

export interface KetQuaDangXuatPos {
  thanhCong: boolean;
  maLoi?: string;
  maCa?: string;
  thongDiep?: string;
}

interface AuthCaState {
  nguoiDung: ThongTinNguoiDungPos | null;
  mayId: string;
  caHienTai: CaLamViecPos | null;
  caChoXacNhan: { id: string; maCa: string; thoiGianMo: string } | null;
  dangTai: boolean;
  loi: string | null;
  ketQuaKetCa: KetQuaKetCa | null;
  canhBaoPhienBan: string | null;

  khoiPhucPhien: () => Promise<void>;
  dangNhap: (tenDangNhap: string, matKhau: string, mayId: string) => Promise<boolean>;
  dangXuat: () => Promise<KetQuaDangXuatPos>;
  taiCaHienTai: () => Promise<void>;
  moCa: (quyDauCa: number) => Promise<boolean>;
  ketCa: (tienDem: { tienMat: number; chuyenKhoan?: number; mocKetCa?: string }) => Promise<KetQuaKetCa | null>;
  giaiTrinhCa: (dong: Array<{ dongDoiSoatId: string; lyDo: string }>) => Promise<boolean>;
  dongKetQuaKetCa: () => void;
  xinTokenDuyetPin: (maPin: string) => Promise<string>;
  coQuyen: (maQuyen: string) => boolean;
  xoaLoi: () => void;
}

function coQuyenBanHangPos(nd: ThongTinNguoiDungPos | null): boolean {
  return coQuyenPos(nd, 'ban_hang.ban');
}

export const useAuthCaStore = create<AuthCaState>((set, get) => ({
  nguoiDung: docNguoiDungLuu(),
  mayId: docPhienLuu()?.mayId || 'POS-01',
  caHienTai: null,
  caChoXacNhan: null,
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
    if (coQuyenBanHangPos(nd)) {
      await get().taiCaHienTai();
    } else {
      set({ caHienTai: null, caChoXacNhan: null });
    }
  },

  dangNhap: async (tenDangNhap, matKhau, mayId) => {
    set({ dangTai: true, loi: null });
    try {
      const mayChuan = mayId.trim() || 'POS-01';
      const kq = await posApi.dangNhap(tenDangNhap.trim(), matKhau);
      const ndChuan = chuanHoaNguoiDungPos(kq.nguoiDung);
      luuPhien({
        accessToken: kq.accessToken,
        refreshToken: kq.refreshToken,
        mayId: mayChuan,
      });
      luuNguoiDung(ndChuan);
      set({ nguoiDung: ndChuan, mayId: mayChuan, dangTai: false });

      socketPosClient.ketNoi(kq.accessToken, mayChuan, {
        onPhienBan: (pb) => {
          if (pb.phienBanToiThieuPos && pb.phienBanToiThieuPos > '1.0.0') {
            set({
              canhBaoPhienBan: `Phiên bản POS tối thiểu yêu cầu là ${pb.phienBanToiThieuPos}. Vui lòng cập nhật trước khi bán.`,
            });
          }
        },
      });

      if (coQuyenBanHangPos(ndChuan)) {
        await get().taiCaHienTai();
      } else {
        set({ caHienTai: null, caChoXacNhan: null });
      }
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

  dangXuat: async () => {
    const caHienTai = get().caHienTai;
    if (caHienTai && caHienTai.trangThai === 'DANG_MO') {
      const maCa = caHienTai.maCa || caHienTai.id.slice(0, 8);
      return {
        thanhCong: false,
        maLoi: 'DANG_MO_CA',
        maCa,
        thongDiep: `Bạn đang trong ca làm việc (${maCa}). Vui lòng thực hiện kết ca trước khi đăng xuất.`,
      };
    }

    try {
      await posApi.dangXuat();
    } catch (err) {
      if (err instanceof LoiApiPos && err.status === 409 && err.maLoi === 'DANG_MO_CA') {
        await get().taiCaHienTai();
        const maCaMoi = get().caHienTai?.maCa || '';
        return {
          thanhCong: false,
          maLoi: 'DANG_MO_CA',
          maCa: maCaMoi,
          thongDiep: err.thongDiep,
        };
      }
      // Nếu mất mạng / token hết hạn mà không có ca mở thì vẫn cho đăng xuất local
    }

    socketPosClient.ngatKetNoi();
    luuPhien(null);
    luuNguoiDung(null);
    set({ nguoiDung: null, caHienTai: null, ketQuaKetCa: null, loi: null });
    return { thanhCong: true };
  },

  taiCaHienTai: async () => {
    try {
      const ca = await posApi.layCaHienTai();
      if (ca && ca.trangThai === 'CHO_XAC_NHAN') {
        // Ca cũ đang chờ Quản lý xác nhận -> giữ cảnh báo và cho phép mở ca mới ngay
        set({
          caHienTai: null,
          caChoXacNhan: ca.caChoXacNhan ?? {
            id: ca.id,
            maCa: ca.maCa || ca.id.slice(0, 8),
            thoiGianMo: ca.thoiGianMo,
          },
        });
      } else {
        set({
          caHienTai: ca,
          caChoXacNhan: ca?.caChoXacNhan ?? null,
        });
      }
    } catch {
      // Giữ trạng thái hiện tại nếu đang offline
    }
  },

  moCa: async (quyDauCa) => {
    set({ dangTai: true, loi: null });
    try {
      const ca = await posApi.moCa(Math.round(quyDauCa), get().mayId);
      set({
        caHienTai: ca,
        caChoXacNhan: ca?.caChoXacNhan ?? get().caChoXacNhan,
        dangTai: false,
      });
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
      const dongChuan = (kq.dongDoiSoat || []).map((d) => ({
        ...d,
        tienHeThong: d.tienHeThong ?? d.soTienHeThong ?? 0,
        tienThucTe: d.tienThucTe ?? d.soTienThucTe ?? 0,
        vuotNguong: d.vuotNguong ?? (d.chenhLech !== 0 && !d.daXacNhan),
      }));
      const kqChuan: KetQuaKetCa = {
        ...kq,
        id: kq.id || (kq.ca as { id?: string } | undefined)?.id || ca.id,
        maCa: kq.maCa || ca.maCa,
        dongDoiSoat: dongChuan,
      };
      set({
        dangTai: false,
        ketQuaKetCa: kqChuan,
        caHienTai: kqChuan.trangThai === 'DA_KET' || kqChuan.trangThai === 'CHO_XAC_NHAN' ? null : ca,
        caChoXacNhan:
          kqChuan.trangThai === 'CHO_XAC_NHAN'
            ? { id: ca.id, maCa: ca.maCa || ca.id.slice(0, 8), thoiGianMo: ca.thoiGianMo }
            : get().caChoXacNhan,
      });
      return kqChuan;
    } catch (err) {
      const msg = err instanceof LoiApiPos ? err.thongDiep : 'Lỗi kết ca';
      set({ dangTai: false, loi: msg });
      return null;
    }
  },

  giaiTrinhCa: async (dong) => {
    const kqHienTai = get().ketQuaKetCa;
    const caId =
      kqHienTai?.id || (kqHienTai?.ca as { id?: string } | undefined)?.id || get().caHienTai?.id;
    if (!caId) return false;
    set({ dangTai: true, loi: null });
    try {
      const kq = (await posApi.giaiTrinhCa(caId, dong)) as unknown as KetQuaKetCa;
      const kqChuan: KetQuaKetCa = {
        ...kqHienTai,
        ...kq,
        id: kq.id || caId,
        dongDoiSoat: (kq.dongDoiSoat || kqHienTai?.dongDoiSoat || []).map((d) => ({
          ...d,
          tienHeThong: d.tienHeThong ?? d.soTienHeThong ?? 0,
          tienThucTe: d.tienThucTe ?? d.soTienThucTe ?? 0,
          vuotNguong: d.vuotNguong ?? false,
        })),
      };
      set({
        dangTai: false,
        ketQuaKetCa: kqChuan,
        caHienTai: null,
        caChoXacNhan:
          kqChuan.trangThai === 'CHO_XAC_NHAN'
            ? {
                id: caId,
                maCa: kqChuan.maCa || caId.slice(0, 8),
                thoiGianMo: new Date().toISOString(),
              }
            : get().caChoXacNhan,
      });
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

  coQuyen: (maQuyen) => coQuyenPos(get().nguoiDung, maQuyen),

  xoaLoi: () => set({ loi: null }),
}));

