import { create } from 'zustand';
import type {
  DonViPosTraCuu,
  KetQuaTraCuuHangHoaPos,
  NhomHangPosTraCuu,
  SanPhamPosTraCuu,
  TrangThaiTonPos,
} from '@sieuthi/shared';
import {
  danhMucPosRepo,
  type KetQuaTraMaVach,
} from '../models/repositories/danhMucKhoRepository';
import { posApi } from '../models/services/posApi';
import type { DonViPos, LoaiHangPos, SanPhamPos } from '../models/types';
import { boDauTiengViet } from '../models/utils/chuanHoa';
import { useGioHangStore } from './useGioHangStore';

export interface TraCuuHangState {
  danhMucList: NhomHangPosTraCuu[];
  ketQua: KetQuaTraCuuHangHoaPos;
  tuKhoa: string;
  danhMucId: string;
  trangThaiTon: TrangThaiTonPos;
  trang: number;
  gioiHan: number;
  dangTai: boolean;
  loi: string | null;
  chiTietDangXem: SanPhamPosTraCuu | null;
  dangTaiChiTiet: boolean;
  thongBaoThemNhanh: string | null;

  napDanhMuc: () => Promise<void>;
  taiDanhSach: (override?: {
    tuKhoa?: string;
    danhMucId?: string;
    trangThaiTon?: TrangThaiTonPos;
    trang?: number;
  }) => Promise<void>;
  datTuKhoa: (tuKhoa: string) => void;
  datDanhMuc: (danhMucId: string) => Promise<void>;
  datTrangThaiTon: (trangThaiTon: TrangThaiTonPos) => Promise<void>;
  datTrang: (trang: number) => Promise<void>;
  moChiTiet: (sanPham: SanPhamPosTraCuu) => Promise<void>;
  dongChiTiet: () => void;
  xoaThongBaoThemNhanh: () => void;
  themVaoGioTuTraCuu: (
    sanPham: SanPhamPosTraCuu,
    donViChon?: DonViPosTraCuu,
  ) => { thanhCong: boolean; thongDiep: string };
}

const KET_QUA_RONG: KetQuaTraCuuHangHoaPos = {
  danhSach: [],
  tongSo: 0,
  trang: 1,
  gioiHan: 20,
  tongTrang: 1,
  thongKe: {
    tatCa: 0,
    conHang: 0,
    sapHet: 0,
    hetHang: 0,
  },
};

export function coTheThemVaoGioTuTraCuu(sp: SanPhamPosTraCuu): boolean {
  return (
    sp.tonKhaDung > 0 &&
    sp.trangThai === 'DANG_BAN' &&
    sp.trangThaiNhom !== 'NGUNG_BAN' &&
    sp.donViList.length > 0
  );
}

function taoKetQuaTraMaVachTuTraCuu(
  sp: SanPhamPosTraCuu,
  donViChon?: DonViPosTraCuu,
): KetQuaTraMaVach | null {
  const dv =
    donViChon ??
    sp.donViList.find((d) => d.laCoSo) ??
    sp.donViList[0];
  if (!dv) return null;

  const now = new Date().toISOString();
  const loaiHangHopLe: LoaiHangPos =
    sp.loaiHang === 'CAN_KY' ||
    sp.loaiHang === 'COMBO' ||
    sp.loaiHang === 'DICH_VU'
      ? sp.loaiHang
      : 'THUONG';

  const sanPhamPos: SanPhamPos = {
    id: sp.id,
    maHang: sp.maHang,
    tenHang: sp.tenHang,
    tenKhongDau: boDauTiengViet(sp.tenHang),
    maVach: sp.maVachChinh,
    loaiHang: loaiHangHopLe,
    donViCoSo: sp.donViCoSo,
    nhomHangId: sp.nhomHangId,
    tenNhom: sp.tenNhom,
    trangThai: sp.trangThai,
    trangThaiSanPham: sp.trangThai,
    trangThaiNhom: sp.trangThaiNhom,
    daXoa: false,
    daXoaMem: false,
    giaCombo: null,
    capNhatLuc: now,
  };

  const donViPos: DonViPos = {
    id: dv.id,
    hangHoaId: sp.id,
    maDV: dv.maDv,
    tenDV: dv.tenDv,
    heSoQuyDoi: dv.heSoQuyDoi,
    maVach: dv.maVach || null,
    giaBan: dv.giaBan,
    laCoSo: dv.laCoSo,
    capNhatLuc: now,
  };

  return {
    sanPham: sanPhamPos,
    donVi: donViPos,
    khuyenMaiList: danhMucPosRepo.layKhuyenMaiCuaHang(sp.id),
  };
}

let timerAnThongBao: ReturnType<typeof setTimeout> | null = null;

export const useTraCuuHangStore = create<TraCuuHangState>((set, get) => ({
  danhMucList: [],
  ketQua: KET_QUA_RONG,
  tuKhoa: '',
  danhMucId: '',
  trangThaiTon: 'TAT_CA',
  trang: 1,
  gioiHan: 20,
  dangTai: false,
  loi: null,
  chiTietDangXem: null,
  dangTaiChiTiet: false,
  thongBaoThemNhanh: null,

  async napDanhMuc() {
    try {
      const ds = await posApi.layNhomHangTraCuuPos();
      set({ danhMucList: ds });
    } catch {
      // Bỏ qua nếu offline — trạng thái lỗi chính sẽ hiển thị khi tải danh sách
    }
  },

  async taiDanhSach(override) {
    const cur = get();
    const tuKhoa = override?.tuKhoa !== undefined ? override.tuKhoa : cur.tuKhoa;
    const danhMucId = override?.danhMucId !== undefined ? override.danhMucId : cur.danhMucId;
    const trangThaiTon =
      override?.trangThaiTon !== undefined ? override.trangThaiTon : cur.trangThaiTon;
    const trang = override?.trang !== undefined ? override.trang : cur.trang;

    set({ dangTai: true, loi: null, tuKhoa, danhMucId, trangThaiTon, trang });
    try {
      const ketQua = await posApi.traCuuHangHoaPos({
        search: tuKhoa,
        danhMucId: danhMucId || undefined,
        trangThaiTon,
        page: trang,
        limit: cur.gioiHan,
      });
      set({ ketQua, dangTai: false, loi: null });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể tải tồn kho thời gian thực. Vui lòng kiểm tra kết nối mạng.';
      set({ dangTai: false, loi: msg });
    }
  },

  datTuKhoa(tuKhoa) {
    set({ tuKhoa, trang: 1 });
  },

  async datDanhMuc(danhMucId) {
    await get().taiDanhSach({ danhMucId, trang: 1 });
  },

  async datTrangThaiTon(trangThaiTon) {
    await get().taiDanhSach({ trangThaiTon, trang: 1 });
  },

  async datTrang(trang) {
    const tongTrang = Math.max(1, get().ketQua.tongTrang);
    const trangHopLe = Math.max(1, Math.min(tongTrang, trang));
    await get().taiDanhSach({ trang: trangHopLe });
  },

  async moChiTiet(sanPham) {
    set({ chiTietDangXem: sanPham, dangTaiChiTiet: true });
    try {
      const chiTiet = await posApi.layChiTietTraCuuHangHoaPos(sanPham.id);
      set({ chiTietDangXem: chiTiet, dangTaiChiTiet: false });
    } catch {
      set({ dangTaiChiTiet: false });
    }
  },

  dongChiTiet() {
    set({ chiTietDangXem: null, dangTaiChiTiet: false });
  },

  xoaThongBaoThemNhanh() {
    set({ thongBaoThemNhanh: null });
  },

  themVaoGioTuTraCuu(sanPham, donViChon) {
    if (!coTheThemVaoGioTuTraCuu(sanPham)) {
      const lyDo =
        sanPham.trangThai !== 'DANG_BAN' || sanPham.trangThaiNhom === 'NGUNG_BAN'
          ? 'Mặt hàng đang ngừng bán.'
          : 'Mặt hàng hiện đã hết tồn kho khả dụng.';
      return { thanhCong: false, thongDiep: lyDo };
    }

    const kq = taoKetQuaTraMaVachTuTraCuu(sanPham, donViChon);
    if (!kq) {
      return { thanhCong: false, thongDiep: 'Sản phẩm chưa có đơn vị tính hợp lệ.' };
    }

    useGioHangStore.getState().themHangTuKetQuaTraCuu(kq, 1);

    const thongDiep = `Đã thêm "${sanPham.tenHang}" (${kq.donVi.tenDV}) vào giỏ hàng hiện tại.`;
    set({ thongBaoThemNhanh: thongDiep });
    if (timerAnThongBao) clearTimeout(timerAnThongBao);
    timerAnThongBao = setTimeout(() => {
      set({ thongBaoThemNhanh: null });
    }, 3200);

    return { thanhCong: true, thongDiep };
  },
}));

