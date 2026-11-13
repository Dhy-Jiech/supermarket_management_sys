import { create } from 'zustand';
import { posApi } from '../models/services/posApi';
import type {
  DongKiemKePos,
  KeHoachKiemKePos,
  NhomHangPos,
  PhieuKiemKePos,
} from '../models/types';

function chuanHoaPhieu(raw: Record<string, unknown>): PhieuKiemKePos {
  const keHoach = (raw.ke_hoach || {}) as Record<string, unknown>;
  const chiTiets = (raw.chi_tiet_kiem_kes || []) as Array<Record<string, unknown>>;
  const dong: DongKiemKePos[] = chiTiets.map((ct) => {
    const hh = (ct.hang_hoa || {}) as Record<string, unknown>;
    const lo = (ct.lo_hang || null) as Record<string, unknown> | null;
    const slSoSach = Number(ct.sl_so_sach ?? ct.ton_chot ?? 0);
    const slThucTe = Number(ct.sl_thuc_te ?? slSoSach);
    return {
      id: String(ct.id || ''),
      hangHoaId: String(ct.hang_hoa_id || hh.id || ''),
      maHang: String(hh.ma_hang || ''),
      tenHang: String(hh.ten_hang || ''),
      maVach: hh.ma_vach != null ? String(hh.ma_vach) : null,
      donViCoSo: String(hh.don_vi_co_so || 'Cái'),
      loHangId: ct.lo_hang_id != null ? String(ct.lo_hang_id) : null,
      maLo: lo?.ma_lo != null ? String(lo.ma_lo) : null,
      hanSuDung: lo?.han_su_dung != null ? String(lo.han_su_dung) : null,
      slSoSach,
      slThucTe,
      chenhLech: Number((slThucTe - slSoSach).toFixed(3)),
      ghiChu: ct.ghi_chu != null ? String(ct.ghi_chu) : '',
    };
  });

  return {
    id: String(raw.id || ''),
    maPhieu: String(raw.ma_phieu || ''),
    trangThai: String(raw.trang_thai || 'CHO_DUYET'),
    loaiKiemKe: (keHoach.loai_kiem_ke as 'NHANH' | 'CHI_TIET') || 'CHI_TIET',
    khuVuc: keHoach.khu_vuc != null ? String(keHoach.khu_vuc) : null,
    chotLuc: String(raw.chot_luc || raw.thoi_gian_bat_dau || ''),
    dong,
  };
}

interface KiemKePosState {
  dsNhomHang: NhomHangPos[];
  dsKeHoach: KeHoachKiemKePos[];
  dsPhieu: Array<{ id: string; maPhieu: string; trangThai: string; chotLuc: string }>;
  phieuHienTai: PhieuKiemKePos | null;
  daSuaIds: Record<string, boolean>;
  dangTai: boolean;
  thongBao: string | null;
  loi: string | null;

  taiDuLieuBanDau: () => Promise<void>;
  batDauPhienKiemKe: (opts: {
    keHoachId?: string;
    nhomHangId?: string;
    khuVuc?: string;
    loaiKiemKe?: 'NHANH' | 'CHI_TIET';
  }) => Promise<void>;
  moPhieuCoSan: (id: string) => Promise<void>;
  capNhatSoLuongDong: (dongId: string, slThucTe: number, ghiChu?: string) => void;
  quetMaVachKiemKe: (maVach: string) => { timThay: boolean; tenHang?: string };
  luuNhapPhieu: () => Promise<void>;
  hoanTatHoacGuiDieuChinh: (lyDo?: string) => Promise<void>;
  dongPhieuHienTai: () => void;
  xoaThongBao: () => void;
}

export const useKiemKePosStore = create<KiemKePosState>((set, get) => ({
  dsNhomHang: [],
  dsKeHoach: [],
  dsPhieu: [],
  phieuHienTai: null,
  daSuaIds: {},
  dangTai: false,
  thongBao: null,
  loi: null,

  taiDuLieuBanDau: async () => {
    set({ dangTai: true, loi: null });
    try {
      const [nhoms, keHoachs, phieus] = await Promise.all([
        posApi.layNhomHang(),
        posApi.layKeHoachKiemKe(),
        posApi.layPhieuKiemKe(),
      ]);
      set({
        dsNhomHang: nhoms,
        dsKeHoach: keHoachs.map((k) => ({
          id: String(k.id || ''),
          ma_kh: String(k.ma_kh || ''),
          loai_kiem_ke: (k.loai_kiem_ke as 'NHANH' | 'CHI_TIET') || 'CHI_TIET',
          khu_vuc: k.khu_vuc != null ? String(k.khu_vuc) : null,
          nhom_hang: (k.nhom_hang as { id: string; ten_nhom: string } | null) ?? null,
        })),
        dsPhieu: phieus.map((p) => ({
          id: String(p.id || ''),
          maPhieu: String(p.ma_phieu || ''),
          trangThai: String(p.trang_thai || 'CHO_DUYET'),
          chotLuc: String(p.chot_luc || p.tao_luc || ''),
        })),
        dangTai: false,
      });
    } catch (err) {
      set({
        dangTai: false,
        loi: err instanceof Error ? err.message : 'Không thể tải dữ liệu kiểm kê',
      });
    }
  },

  batDauPhienKiemKe: async (opts) => {
    set({ dangTai: true, loi: null, thongBao: null });
    try {
      const raw = await posApi.taoPhieuKiemKe(opts);
      const phieu = chuanHoaPhieu(raw);
      set({
        phieuHienTai: phieu,
        daSuaIds: {},
        dangTai: false,
        thongBao: `Đã mở phiếu kiểm kê ${phieu.maPhieu} (${phieu.dong.length} dòng).`,
      });
    } catch (err) {
      set({
        dangTai: false,
        loi: err instanceof Error ? err.message : 'Không thể tạo phiếu kiểm kê',
      });
    }
  },

  moPhieuCoSan: async (id) => {
    set({ dangTai: true, loi: null, thongBao: null });
    try {
      const raw = await posApi.layChiTietPhieuKiemKe(id);
      const phieu = chuanHoaPhieu(raw);
      set({
        phieuHienTai: phieu,
        daSuaIds: {},
        dangTai: false,
      });
    } catch (err) {
      set({
        dangTai: false,
        loi: err instanceof Error ? err.message : 'Không thể tải chi tiết phiếu kiểm kê',
      });
    }
  },

  capNhatSoLuongDong: (dongId, slThucTe, ghiChu) => {
    const phieu = get().phieuHienTai;
    if (!phieu) return;
    const slHopLe = Math.max(0, Number(slThucTe) || 0);
    set({
      phieuHienTai: {
        ...phieu,
        dong: phieu.dong.map((d) =>
          d.id === dongId
            ? {
                ...d,
                slThucTe: slHopLe,
                chenhLech: Number((slHopLe - d.slSoSach).toFixed(3)),
                ghiChu: ghiChu !== undefined ? ghiChu : d.ghiChu,
              }
            : d,
        ),
      },
      daSuaIds: { ...get().daSuaIds, [dongId]: true },
    });
  },

  quetMaVachKiemKe: (maVach) => {
    const phieu = get().phieuHienTai;
    if (!phieu) return { timThay: false };
    const code = maVach.trim().toLowerCase();
    if (!code) return { timThay: false };
    const matched = phieu.dong.find(
      (d) =>
        (d.maVach && d.maVach.toLowerCase() === code) ||
        d.maHang.toLowerCase() === code,
    );
    if (!matched) return { timThay: false };
    get().capNhatSoLuongDong(matched.id, Number((matched.slThucTe + 1).toFixed(3)));
    set({
      thongBao: `Đã +1 "${matched.tenHang}"${matched.maLo ? ` (Lô ${matched.maLo})` : ''}: thực tế ${matched.slThucTe + 1}`,
    });
    return { timThay: true, tenHang: matched.tenHang };
  },

  luuNhapPhieu: async () => {
    const { phieuHienTai, daSuaIds } = get();
    if (!phieuHienTai) return;
    set({ dangTai: true, loi: null, thongBao: null });
    try {
      const dongGui = phieuHienTai.dong.filter(
        (d) => daSuaIds[d.id] || d.chenhLech !== 0,
      );
      if (dongGui.length > 0) {
        const nowIso = new Date().toISOString();
        await posApi.capNhatDongKiemKe(
          phieuHienTai.id,
          dongGui.map((d) => ({
            id: d.id,
            hangHoaId: d.hangHoaId,
            loHangId: d.loHangId,
            slThucTe: d.slThucTe,
            thoiGianDem: nowIso,
            ghiChu: d.ghiChu || undefined,
          })),
        );
      }
      await posApi.doiSoatPhieuKiemKe(phieuHienTai.id);
      const rawCapNhat = await posApi.layChiTietPhieuKiemKe(phieuHienTai.id);
      set({
        phieuHienTai: chuanHoaPhieu(rawCapNhat),
        daSuaIds: {},
        dangTai: false,
        thongBao: 'Đã lưu nháp và đối soát tồn kho theo sổ sách mới nhất.',
      });
    } catch (err) {
      set({
        dangTai: false,
        loi: err instanceof Error ? err.message : 'Không thể lưu nháp phiếu kiểm kê',
      });
    }
  },

  hoanTatHoacGuiDieuChinh: async (lyDo) => {
    const { phieuHienTai, daSuaIds } = get();
    if (!phieuHienTai) return;
    set({ dangTai: true, loi: null, thongBao: null });
    try {
      const dongGui = phieuHienTai.dong.filter(
        (d) => daSuaIds[d.id] || d.chenhLech !== 0,
      );
      if (dongGui.length > 0) {
        const nowIso = new Date().toISOString();
        await posApi.capNhatDongKiemKe(
          phieuHienTai.id,
          dongGui.map((d) => ({
            id: d.id,
            hangHoaId: d.hangHoaId,
            loHangId: d.loHangId,
            slThucTe: d.slThucTe,
            thoiGianDem: nowIso,
            ghiChu: d.ghiChu || undefined,
          })),
        );
      }
      await posApi.doiSoatPhieuKiemKe(phieuHienTai.id);
      const rawMoi = await posApi.layChiTietPhieuKiemKe(phieuHienTai.id);
      const phieuMoi = chuanHoaPhieu(rawMoi);
      const cacDongLech = phieuMoi.dong.filter((d) => d.chenhLech !== 0);

      if (cacDongLech.length === 0) {
        await posApi.hoanTatPhieuKiemKe(phieuMoi.id);
        set({
          phieuHienTai: { ...phieuMoi, trangThai: 'HOAN_TAT' },
          daSuaIds: {},
          dangTai: false,
          thongBao: `Đã hoàn tất phiếu kiểm kê ${phieuMoi.maPhieu} (không có chênh lệch).`,
        });
      } else {
        const lyDoGui = (lyDo || '').trim() || `Chênh lệch kiểm kê từ POS (${phieuMoi.maPhieu})`;
        await posApi.taoPhieuDieuChinh(
          {
            phieuKiemKeId: phieuMoi.id,
            lyDo: lyDoGui,
            dong: cacDongLech.map((d) => ({
              hangHoaId: d.hangHoaId,
              loHangId: d.loHangId,
              slThucTe: d.slThucTe,
              ghiChu: d.ghiChu || undefined,
            })),
          },
          crypto.randomUUID(),
        );
        set({
          phieuHienTai: phieuMoi,
          daSuaIds: {},
          dangTai: false,
          thongBao: `Đã gửi phiếu điều chỉnh (${cacDongLech.length} dòng lệch) sang cổng Quản trị để duyệt.`,
        });
      }
      await get().taiDuLieuBanDau();
    } catch (err) {
      set({
        dangTai: false,
        loi: err instanceof Error ? err.message : 'Không thể hoàn tất phiếu kiểm kê',
      });
    }
  },

  dongPhieuHienTai: () => set({ phieuHienTai: null, daSuaIds: {}, thongBao: null, loi: null }),
  xoaThongBao: () => set({ thongBao: null, loi: null }),
}));

