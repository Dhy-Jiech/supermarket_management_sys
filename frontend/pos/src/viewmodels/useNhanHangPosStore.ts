import { create } from 'zustand';
import { posApi } from '../models/services/posApi';
import { danhMucPosRepo } from '../models/repositories/danhMucKhoRepository';

export interface DonChoNhanPos {
  id: string;
  maDon: string;
  trangThai: string;
  nccId: string;
  tenNcc: string;
  chiTietList: Array<{
    hangHoaId: string;
    maHang: string;
    tenHang: string;
    donViCoSo: string;
    batBuocLo: boolean;
    batBuocHanDung: boolean;
    slConLai: number;
    donGiaDuKien: number;
  }>;
}

export interface DongNhanHangPos {
  key: string;
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  donViCoSo: string;
  batBuocLo: boolean;
  batBuocHanDung: boolean;
  slConLai: number;
  slThucNhan: number;
  slLoi: number;
  loaiLoi: 'HONG' | 'LOI';
  maLo: string;
  hanSuDung: string;
  giaNhap: number;
  laHangNgoaiDon: boolean;
}

interface NhanHangPosState {
  danhSachDon: DonChoNhanPos[];
  danhSachNcc: Array<{ id: string; maNcc: string; tenNcc: string }>;
  donId: string;
  nccId: string;
  dongList: DongNhanHangPos[];
  dangTai: boolean;
  dangGui: boolean;
  thongBao: string | null;
  loi: string | null;

  napDuLieuBanDau: () => Promise<void>;
  chonDon: (donId: string) => void;
  chonNcc: (nccId: string) => void;
  quetHoacThemHang: (tuKhoa: string) => Promise<void>;
  capNhatDong: (key: string, patch: Partial<DongNhanHangPos>) => void;
  xoaDong: (key: string) => void;
  guiPhieuNhanHang: () => Promise<boolean>;
  datLai: () => void;
}

const TRANG_THAI_CHO_NHAN = new Set(['DA_GUI', 'THIEU', 'HONG', 'LOI']);

export const useNhanHangPosStore = create<NhanHangPosState>((set, get) => ({
  danhSachDon: [],
  danhSachNcc: [],
  donId: '',
  nccId: '',
  dongList: [],
  dangTai: false,
  dangGui: false,
  thongBao: null,
  loi: null,

  async napDuLieuBanDau() {
    set({ dangTai: true, loi: null, thongBao: null });
    try {
      const [dons, nccs] = await Promise.all([
        posApi.layDonDatHangChoNhan(),
        posApi.layNhaCungCapPos(),
      ]);
      const donLoc: DonChoNhanPos[] = dons
        .filter((d) => {
          const raw = d as typeof d & { coTheNhanHang?: boolean; choPhepNhanBoSung?: boolean; phieuNhanHangs?: unknown[] };
          const coTheNhan =
            raw.coTheNhanHang !== undefined
              ? raw.coTheNhanHang
              : (raw.phieuNhanHangs?.length ?? 0) === 0 || Boolean(raw.choPhepNhanBoSung);
          return TRANG_THAI_CHO_NHAN.has(d.trangThai) && coTheNhan;
        })
        .map((d) => ({
          id: d.id,
          maDon: d.maDon,
          trangThai: d.trangThai,
          nccId: d.nccId,
          tenNcc: d.ncc?.tenNcc || '—',
          chiTietList: d.chiTietList,
        }));
      const nccLoc = nccs.map((n) => ({
        id: n.id,
        maNcc: n.maNcc || n.ma_ncc || '',
        tenNcc: n.tenNcc || n.ten_ncc || '',
      }));
      set({
        danhSachDon: donLoc,
        danhSachNcc: nccLoc,
        nccId: donLoc[0]?.nccId || nccLoc[0]?.id || '',
      });
      if (donLoc.length > 0) {
        get().chonDon(donLoc[0].id);
      } else {
        set({ donId: '', dongList: [] });
      }
    } catch (err) {
      set({ loi: err instanceof Error ? err.message : 'Không tải được dữ liệu nhận hàng' });
    } finally {
      set({ dangTai: false });
    }
  },

  chonDon(donId) {
    if (!donId) {
      set({ donId: '', dongList: [] });
      return;
    }
    const don = get().danhSachDon.find((d) => d.id === donId);
    if (!don) return;
    const today = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    set({
      donId: don.id,
      nccId: don.nccId,
      loi: null,
      dongList: don.chiTietList
        .filter((c) => c.slConLai > 0)
        .map((c, idx) => ({
          key: `${c.hangHoaId}-${idx}`,
          hangHoaId: c.hangHoaId,
          maHang: c.maHang,
          tenHang: c.tenHang,
          donViCoSo: c.donViCoSo,
          batBuocLo: c.batBuocLo,
          batBuocHanDung: c.batBuocHanDung,
          slConLai: c.slConLai,
          slThucNhan: c.slConLai,
          slLoi: 0,
          loaiLoi: 'LOI',
          maLo: `LO-${today}-${idx + 1}`,
          hanSuDung: '',
          giaNhap: c.donGiaDuKien,
          laHangNgoaiDon: false,
        })),
    });
  },

  chonNcc(nccId) {
    set({ nccId });
  },

  async quetHoacThemHang(tuKhoa) {
    const q = tuKhoa.trim();
    if (!q) return;
    set({ loi: null });
    const kq = danhMucPosRepo.timKiemKhongDau(q, 5);
    let hangHoaId = '';
    let maHang = '';
    let tenHang = '';
    let donViCoSo = 'Cái';
    let giaBan = 0;

    if (kq.length > 0) {
      hangHoaId = kq[0].sanPham.id;
      maHang = kq[0].sanPham.maHang;
      tenHang = kq[0].sanPham.tenHang;
      donViCoSo = kq[0].sanPham.donViCoSo;
      giaBan = kq[0].donVi.giaBan;
    } else {
      try {
        const apiSp = await posApi.quetMaVach(q);
        hangHoaId = apiSp.hangHoaId;
        maHang = apiSp.maHang;
        tenHang = apiSp.tenHang;
        donViCoSo = apiSp.donViCoSo;
        giaBan = apiSp.giaBan;
      } catch {
        set({ loi: `Không tìm thấy hàng hóa với mã "${q}"` });
        return;
      }
    }

    const don = get().danhSachDon.find((d) => d.id === get().donId);
    const coTrongDon = don?.chiTietList.some((c) => c.hangHoaId === hangHoaId) ?? false;
    const today = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    set((s) => ({
      dongList: [
        ...s.dongList,
        {
          key: `${hangHoaId}-${Date.now()}`,
          hangHoaId,
          maHang,
          tenHang,
          donViCoSo,
          batBuocLo: false,
          batBuocHanDung: false,
          slConLai: 0,
          slThucNhan: 1,
          slLoi: 0,
          loaiLoi: 'LOI',
          maLo: `LO-${today}-${s.dongList.length + 1}`,
          hanSuDung: '',
          giaNhap: giaBan,
          laHangNgoaiDon: Boolean(don && !coTrongDon),
        },
      ],
    }));
  },

  capNhatDong(key, patch) {
    set((s) => ({
      dongList: s.dongList.map((d) => (d.key === key ? { ...d, ...patch } : d)),
    }));
  },

  xoaDong(key) {
    set((s) => ({
      dongList: s.dongList.filter((d) => d.key !== key),
    }));
  },

  async guiPhieuNhanHang() {
    const { donId, nccId, dongList } = get();
    if (!nccId) {
      set({ loi: 'Vui lòng chọn nhà cung cấp' });
      return false;
    }
    if (dongList.length === 0) {
      set({ loi: 'Danh sách nhận hàng không được để trống' });
      return false;
    }
    for (const d of dongList) {
      if (d.slLoi > d.slThucNhan) {
        set({ loi: `"${d.tenHang}": SL lỗi không được vượt quá SL thực nhận` });
        return false;
      }
      const slNhap = Math.max(0, d.slThucNhan - d.slLoi);
      if (!d.laHangNgoaiDon && slNhap > 0) {
        if (d.batBuocLo && !d.maLo.trim()) {
          set({ loi: `"${d.tenHang}" bắt buộc nhập mã lô` });
          return false;
        }
        if (d.batBuocHanDung && !d.hanSuDung.trim()) {
          set({ loi: `"${d.tenHang}" bắt buộc nhập hạn sử dụng` });
          return false;
        }
      }
    }

    set({ dangGui: true, loi: null, thongBao: null });
    try {
      const idemKey = `PNH-POS-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await posApi.taoPhieuNhanHangPos(
        {
          donDatHangId: donId || undefined,
          nccId,
          chiTietList: dongList.map((d) => ({
            hangHoaId: d.hangHoaId,
            slDat: d.slConLai > 0 ? d.slConLai : undefined,
            slThucNhan: d.slThucNhan,
            slLoi: d.slLoi > 0 ? d.slLoi : undefined,
            loaiLoi: d.slLoi > 0 ? d.loaiLoi : undefined,
            maLo: d.maLo.trim() || undefined,
            hanSuDung: d.hanSuDung.trim() || undefined,
            giaNhap: d.giaNhap,
          })),
        },
        idemKey,
      );
      set({
        thongBao: `Đã lập phiếu ${res.ma_phieu} (Kết quả: ${res.ket_qua}${
          res.trangThaiDonHang ? ` · Trạng thái đơn: ${res.trangThaiDonHang}` : ''
        })`,
      });
      await get().napDuLieuBanDau();
      return true;
    } catch (err) {
      set({ loi: err instanceof Error ? err.message : 'Không thể lập phiếu nhận hàng' });
      return false;
    } finally {
      set({ dangGui: false });
    }
  },

  datLai() {
    set({
      donId: '',
      dongList: [],
      loi: null,
      thongBao: null,
    });
  },
}));
