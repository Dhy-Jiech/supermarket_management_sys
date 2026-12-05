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
  tachLoDong: (key: string) => void;
  xoaDong: (key: string) => void;
  guiPhieuNhanHang: () => Promise<boolean>;
  xoaThongBao: () => void;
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

    if (kq.length > 0) {
      hangHoaId = kq[0].sanPham.id;
      maHang = kq[0].sanPham.maHang;
      tenHang = kq[0].sanPham.tenHang;
      donViCoSo = kq[0].sanPham.donViCoSo;
    } else {
      try {
        const apiSp = await posApi.quetMaVach(q);
        hangHoaId = apiSp.hangHoaId;
        maHang = apiSp.maHang;
        tenHang = apiSp.tenHang;
        donViCoSo = apiSp.donViCoSo;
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

  tachLoDong(key) {
    set((s) => {
      const idx = s.dongList.findIndex((d) => d.key === key);
      if (idx < 0) return s;
      const goc = s.dongList[idx];
      if (goc.laHangNgoaiDon) return s;

      const cacDongCungHang = s.dongList.filter(
        (d) => d.hangHoaId === goc.hangHoaId && !d.laHangNgoaiDon,
      );
      const tongDaNhap = cacDongCungHang.reduce(
        (acc, d) => acc + Math.max(0, Number((d.slThucNhan - d.slLoi).toFixed(3))),
        0,
      );

      let slGocMoi = goc.slThucNhan;
      let slTachMoi = 0;

      if (goc.slConLai > 0 && tongDaNhap < goc.slConLai) {
        slTachMoi = Math.max(0, Number((goc.slConLai - tongDaNhap).toFixed(3)));
      } else if (goc.slThucNhan > 1) {
        if (Number.isInteger(goc.slThucNhan)) {
          slGocMoi = Math.ceil(goc.slThucNhan / 2);
          slTachMoi = goc.slThucNhan - slGocMoi;
        } else {
          slGocMoi = Number((goc.slThucNhan / 2).toFixed(3));
          slTachMoi = Number((goc.slThucNhan - slGocMoi).toFixed(3));
        }
      } else {
        slTachMoi = 1;
      }

      const existingLoSet = new Set(
        cacDongCungHang.map((d) => d.maLo.trim().toUpperCase()),
      );
      const gocBase = (goc.maLo.trim() || `LO-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`)
        .replace(/-[A-Z0-9]+$/i, (m) => (m.length <= 3 ? '' : m));
      let stt = cacDongCungHang.length + 1;
      let maLoMoi = `${gocBase}-L${stt}`;
      while (existingLoSet.has(maLoMoi.toUpperCase())) {
        stt += 1;
        maLoMoi = `${gocBase}-L${stt}`;
      }

      const dongMoi: DongNhanHangPos = {
        ...goc,
        key: `${goc.hangHoaId}-tach-${Date.now()}-${stt}`,
        slThucNhan: slTachMoi,
        slLoi: 0,
        maLo: maLoMoi,
        hanSuDung: '',
      };

      const nextList = [...s.dongList];
      nextList[idx] = {
        ...goc,
        slThucNhan: slGocMoi,
        slLoi: Math.min(goc.slLoi, slGocMoi),
      };
      nextList.splice(idx + 1, 0, dongMoi);
      return { dongList: nextList, loi: null };
    });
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
    const maLoTheoHang = new Map<string, Set<string>>();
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
        if (d.maLo.trim()) {
          const keyLo = d.maLo.trim().toUpperCase();
          const setLo = maLoTheoHang.get(d.hangHoaId) ?? new Set<string>();
          if (setLo.has(keyLo)) {
            set({
              loi: `"${d.tenHang}" bị trùng mã lô "${d.maLo.trim()}" khi tách lô. Vui lòng nhập mã lô khác nhau.`,
            });
            return false;
          }
          setLo.add(keyLo);
          maLoTheoHang.set(d.hangHoaId, setLo);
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
          })),
        },
        idemKey,
      );
      set({
        thongBao: `Đã lập phiếu ${res.ma_phieu} (Kết quả: ${res.ket_qua}). Chuyển Quản lý đối soát & nhập giá NCC.`,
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

  xoaThongBao() {
    set({ loi: null, thongBao: null });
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
