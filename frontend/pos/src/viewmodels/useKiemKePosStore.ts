import { create } from 'zustand';
import { posApi } from '../models/services/posApi';
import type {
  DongKiemKePos,
  KeHoachKiemKePos,
  KetQuaBienDongLoKiemKe,
  NhomHangPos,
  PhieuKiemKePos,
} from '../models/types';
import { useDongBoStore } from './useDongBoStore';

/**
 * Ép kiểu số an toàn tuyệt đối (kể cả chuỗi, null, undefined hoặc Decimal { s, e, d } từ Prisma)
 * Không bao giờ trả về NaN hay Infinity.
 */
export function epSoKiemKeAnToan(val: unknown, macDinh = 0): number {
  if (val === null || val === undefined || val === '') return macDinh;
  if (typeof val === 'number') return Number.isFinite(val) ? val : macDinh;
  if (typeof val === 'bigint') return Number(val);
  if (typeof val === 'string') {
    const n = Number(val.trim());
    return Number.isFinite(n) ? n : macDinh;
  }
  if (typeof val === 'object') {
    const obj = val as {
      toNumber?: () => number;
      s?: unknown;
      e?: unknown;
      d?: unknown;
    };
    if (typeof obj.toNumber === 'function') {
      const n = obj.toNumber();
      return Number.isFinite(n) ? n : macDinh;
    }
    if (typeof obj.s === 'number' && typeof obj.e === 'number' && Array.isArray(obj.d)) {
      const digits = obj.d.map((seg, idx) =>
        idx === 0 ? String(seg) : String(seg).padStart(7, '0'),
      ).join('');
      const exp = obj.e - (String(obj.d[0] ?? '0').length - 1);
      const valNum = Number(digits) * 10 ** (exp - (digits.length - String(obj.d[0] ?? '0').length));
      const signed = obj.s < 0 ? -valNum : valNum;
      return Number.isFinite(signed) ? Number(signed.toFixed(3)) : macDinh;
    }
  }
  return macDinh;
}

export function chuanHoaPhieuKiemKePos(raw: Record<string, unknown>): PhieuKiemKePos {
  const keHoach = (raw.ke_hoach || raw.keHoach || {}) as Record<string, unknown>;
  const nhomKh = (keHoach.nhom_hang || keHoach.nhomHang || null) as Record<string, unknown> | null;
  const chiTiets = (raw.chi_tiet_kiem_kes || raw.chiTietKiemKes || []) as Array<
    Record<string, unknown>
  >;

  const dauNgay = new Date();
  dauNgay.setHours(0, 0, 0, 0);

  const dong: DongKiemKePos[] = chiTiets.map((ct) => {
    const hh = (ct.hang_hoa || ct.hangHoa || {}) as Record<string, unknown>;
    const nhomSp = (hh.nhom_hang || hh.nhomHang || null) as Record<string, unknown> | null;
    const lo = (ct.lo_hang || ct.loHang || null) as Record<string, unknown> | null;

    const tonChot = epSoKiemKeAnToan(ct.ton_chot ?? ct.tonChot, 0);
    const slSoSach = epSoKiemKeAnToan(
      ct.sl_so_sach ?? ct.slSoSach ?? ct.tonHeThong ?? ct.ton_chot,
      tonChot,
    );
    const slThucTe = epSoKiemKeAnToan(ct.sl_thuc_te ?? ct.slThucTe, slSoSach);
    const chenhLech = Number((slThucTe - slSoSach).toFixed(3));

    const dsMaVach = new Set<string>();
    if (Array.isArray(ct.danhSachMaVach)) {
      for (const mv of ct.danhSachMaVach) {
        if (mv) dsMaVach.add(String(mv));
      }
    }
    if (hh.ma_vach != null && String(hh.ma_vach).trim()) {
      dsMaVach.add(String(hh.ma_vach).trim());
    }
    if (Array.isArray(hh.don_vi_quy_dois)) {
      for (const dv of hh.don_vi_quy_dois as Array<Record<string, unknown>>) {
        if (dv?.ma_vach) dsMaVach.add(String(dv.ma_vach).trim());
      }
    }

    const hanSuDung = lo?.han_su_dung != null ? String(lo.han_su_dung) : null;
    let soNgayConLai: number | null =
      typeof ct.soNgayConLai === 'number' && Number.isFinite(ct.soNgayConLai)
        ? ct.soNgayConLai
        : null;
    let trangThaiHanLo: string | null =
      ct.trangThaiHanLo != null
        ? String(ct.trangThaiHanLo)
        : lo?.trang_thai != null
          ? String(lo.trang_thai)
          : null;

    if (hanSuDung && soNgayConLai === null) {
      const hsdDate = new Date(hanSuDung);
      if (!Number.isNaN(hsdDate.getTime())) {
        hsdDate.setHours(0, 0, 0, 0);
        soNgayConLai = Math.ceil((hsdDate.getTime() - dauNgay.getTime()) / 86400_000);
        const muc1 = epSoKiemKeAnToan(lo?.muc_canh_bao_1, 7);
        const muc2 = epSoKiemKeAnToan(lo?.muc_canh_bao_2, 15);
        if (soNgayConLai < 0) trangThaiHanLo = 'HET_HAN';
        else if (soNgayConLai <= muc1) trangThaiHanLo = 'CAN_DATE_1';
        else if (soNgayConLai <= muc2) trangThaiHanLo = 'CAN_DATE_2';
        else trangThaiHanLo = 'CON_HAN';
      }
    }

    return {
      id: String(ct.id || ''),
      hangHoaId: String(ct.hang_hoa_id || ct.hangHoaId || hh.id || ''),
      maHang: String(hh.ma_hang || hh.maHang || ''),
      tenHang: String(hh.ten_hang || hh.tenHang || ''),
      maVach: hh.ma_vach != null ? String(hh.ma_vach) : null,
      danhSachMaVach: Array.from(dsMaVach),
      nhomHangId:
        ct.nhomHangId != null
          ? String(ct.nhomHangId)
          : hh.nhom_hang_id != null
            ? String(hh.nhom_hang_id)
            : nhomSp?.id != null
              ? String(nhomSp.id)
              : null,
      tenNhom:
        ct.tenNhom != null
          ? String(ct.tenNhom)
          : nhomSp?.ten_nhom != null
            ? String(nhomSp.ten_nhom)
            : null,
      donViCoSo: String(hh.don_vi_co_so || hh.donViCoSo || 'Cái'),
      loHangId:
        (ct.lo_hang_id ?? ct.loHangId) != null ? String(ct.lo_hang_id ?? ct.loHangId) : null,
      maLo: lo?.ma_lo != null ? String(lo.ma_lo) : null,
      hanSuDung,
      trangThaiHanLo,
      soNgayConLai,
      slSoSach,
      slThucTe,
      chenhLech,
      ghiChu: ct.ghi_chu != null ? String(ct.ghi_chu) : '',
    };
  });

  return {
    id: String(raw.id || ''),
    maPhieu: String(raw.ma_phieu || raw.maPhieu || ''),
    trangThai: String(raw.trang_thai || raw.trangThai || 'CHO_DUYET'),
    loaiKiemKe: ((keHoach.loai_kiem_ke || keHoach.loaiKiemKe) as 'NHANH' | 'CHI_TIET') || 'CHI_TIET',
    nhomHangId: nhomKh?.id != null ? String(nhomKh.id) : null,
    tenNhom: nhomKh?.ten_nhom != null ? String(nhomKh.ten_nhom) : null,
    khuVuc: keHoach.khu_vuc != null ? String(keHoach.khu_vuc) : null,
    chotLuc: String(raw.chot_luc || raw.thoi_gian_bat_dau || ''),
    dong,
  };
}

export interface KetQuaQuetMaKiemKe {
  timThay: boolean;
  soLoKhop?: number;
  dongId?: string;
  hangHoaId?: string;
  tenHang?: string;
  thongDiep?: string;
}

interface KiemKePosState {
  dangMoModalKiemKe: boolean;
  dsNhomHang: NhomHangPos[];
  dsKeHoach: KeHoachKiemKePos[];
  dsPhieu: Array<{ id: string; maPhieu: string; trangThai: string; chotLuc: string }>;
  phieuHienTai: PhieuKiemKePos | null;
  daSuaIds: Record<string, boolean>;
  daDemIds: Record<string, boolean>;
  hangHoaDangQuetId: string | null;
  dongVuaQuetId: string | null;
  ketQuaCanBangGanNhat: KetQuaBienDongLoKiemKe[] | null;
  dangTai: boolean;
  thongBao: string | null;
  loi: string | null;

  datTrangThaiMoModal: (mo: boolean) => void;
  taiDuLieuBanDau: () => Promise<void>;
  batDauPhienKiemKe: (opts: {
    keHoachId?: string;
    nhomHangId?: string;
    khuVuc?: string;
    loaiKiemKe?: 'NHANH' | 'CHI_TIET';
  }) => Promise<void>;
  moPhieuCoSan: (id: string) => Promise<void>;
  capNhatSoLuongDong: (dongId: string, slThucTe: number, ghiChu?: string) => void;
  danhDauDaKiemDong: (dongId: string) => void;
  xoaLocSanPhamQuet: () => void;
  quetMaVachKiemKe: (maVach: string) => KetQuaQuetMaKiemKe;
  luuNhapPhieu: () => Promise<void>;
  hoanTatHoacGuiDieuChinh: (lyDo?: string, duyetCanBangNgay?: boolean) => Promise<boolean>;
  dongPhieuHienTai: () => void;
  xoaThongBao: () => void;
}

export const useKiemKePosStore = create<KiemKePosState>((set, get) => ({
  dangMoModalKiemKe: false,
  dsNhomHang: [],
  dsKeHoach: [],
  dsPhieu: [],
  phieuHienTai: null,
  daSuaIds: {},
  daDemIds: {},
  hangHoaDangQuetId: null,
  dongVuaQuetId: null,
  ketQuaCanBangGanNhat: null,
  dangTai: false,
  thongBao: null,
  loi: null,

  datTrangThaiMoModal: (mo) => set({ dangMoModalKiemKe: mo }),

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
    set({ dangTai: true, loi: null, thongBao: null, ketQuaCanBangGanNhat: null });
    try {
      const raw = await posApi.taoPhieuKiemKe({
        ...opts,
        loaiKiemKe: 'CHI_TIET',
      });
      const phieu = chuanHoaPhieuKiemKePos(raw);
      set({
        phieuHienTai: phieu,
        daSuaIds: {},
        daDemIds: {},
        hangHoaDangQuetId: null,
        dongVuaQuetId: null,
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
    set({ dangTai: true, loi: null, thongBao: null, ketQuaCanBangGanNhat: null });
    try {
      const raw = await posApi.layChiTietPhieuKiemKe(id);
      const phieu = chuanHoaPhieuKiemKePos(raw);
      const daDemSan: Record<string, boolean> = {};
      for (const d of phieu.dong) {
        if (d.chenhLech !== 0 || d.ghiChu) {
          daDemSan[d.id] = true;
        }
      }
      set({
        phieuHienTai: phieu,
        daSuaIds: {},
        daDemIds: daDemSan,
        hangHoaDangQuetId: null,
        dongVuaQuetId: null,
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
    const slHopLe = Math.max(0, epSoKiemKeAnToan(slThucTe, 0));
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
      daDemIds: { ...get().daDemIds, [dongId]: true },
    });
  },

  danhDauDaKiemDong: (dongId) => {
    set({
      daDemIds: { ...get().daDemIds, [dongId]: true },
      daSuaIds: { ...get().daSuaIds, [dongId]: true },
    });
  },

  xoaLocSanPhamQuet: () => set({ hangHoaDangQuetId: null, dongVuaQuetId: null }),

  quetMaVachKiemKe: (maVach) => {
    const phieu = get().phieuHienTai;
    if (!phieu) return { timThay: false, thongDiep: 'Chưa mở phiếu kiểm kê' };
    const code = maVach.trim().toLowerCase();
    if (!code) return { timThay: false, thongDiep: 'Mã vạch trống' };

    const cacDongKhop = phieu.dong.filter((d) => {
      if (d.maVach && d.maVach.toLowerCase() === code) return true;
      if (d.maHang.toLowerCase() === code) return true;
      if (d.maLo && d.maLo.toLowerCase() === code) return true;
      if (Array.isArray(d.danhSachMaVach)) {
        return d.danhSachMaVach.some((mv) => mv.toLowerCase() === code);
      }
      return false;
    });

    if (cacDongKhop.length === 0) {
      const msg = `Mã "${maVach.trim()}" không có trong danh sách của phiếu kiểm kê này`;
      set({ loi: msg });
      return { timThay: false, thongDiep: msg };
    }

    // Nếu quét trúng mã lô trực tiếp -> cộng đúng lô đó; ngược lại gom toàn bộ các lô của sản phẩm vừa khớp
    const khopMaLoTrucTiep = cacDongKhop.find(
      (d) => d.maLo && d.maLo.toLowerCase() === code,
    );
    const tatCaLoCuaSanPham = khopMaLoTrucTiep
      ? [khopMaLoTrucTiep]
      : phieu.dong.filter((d) => d.hangHoaId === cacDongKhop[0].hangHoaId);

    if (khopMaLoTrucTiep || tatCaLoCuaSanPham.length === 1) {
      const target = khopMaLoTrucTiep || tatCaLoCuaSanPham[0];
      if (phieu.trangThai !== 'HOAN_TAT') {
        const slMoi = Number((target.slThucTe + 1).toFixed(3));
        get().capNhatSoLuongDong(target.id, slMoi);
        const msg = `Đã +1 "${target.tenHang}"${target.maLo ? ` (Lô ${target.maLo})` : ''}: thực tế ${slMoi} ${target.donViCoSo}`;
        set({
          hangHoaDangQuetId: null,
          dongVuaQuetId: target.id,
          thongBao: msg,
          loi: null,
        });
        return {
          timThay: true,
          soLoKhop: 1,
          dongId: target.id,
          hangHoaId: target.hangHoaId,
          tenHang: target.tenHang,
          thongDiep: msg,
        };
      }
      return {
        timThay: true,
        soLoKhop: 1,
        dongId: target.id,
        hangHoaId: target.hangHoaId,
        tenHang: target.tenHang,
      };
    }

    // Khi sản phẩm có từ 2 lô trở lên -> tự động lọc gom tất cả các lô của sản phẩm và focus lô hạn gần nhất (FEFO)
    const loDauTien = tatCaLoCuaSanPham[0];
    const msg = `"${loDauTien.tenHang}" có ${tatCaLoCuaSanPham.length} lô hàng — hãy xem HSD trên bao bì để nhập đúng lô`;
    set({
      hangHoaDangQuetId: loDauTien.hangHoaId,
      dongVuaQuetId: loDauTien.id,
      thongBao: msg,
      loi: null,
    });
    return {
      timThay: true,
      soLoKhop: tatCaLoCuaSanPham.length,
      dongId: loDauTien.id,
      hangHoaId: loDauTien.hangHoaId,
      tenHang: loDauTien.tenHang,
      thongDiep: msg,
    };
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
        phieuHienTai: chuanHoaPhieuKiemKePos(rawCapNhat),
        daSuaIds: {},
        dangTai: false,
        thongBao: 'Đã lưu nháp và đối soát lại tồn sổ sách mới nhất.',
      });
    } catch (err) {
      set({
        dangTai: false,
        loi: err instanceof Error ? err.message : 'Không thể lưu nháp phiếu kiểm kê',
      });
    }
  },

  hoanTatHoacGuiDieuChinh: async (lyDo, duyetCanBangNgay = false) => {
    const { phieuHienTai, daSuaIds } = get();
    if (!phieuHienTai) return false;
    set({ dangTai: true, loi: null, thongBao: null });
    try {
      const nowIso = new Date().toISOString();
      const dongGui = phieuHienTai.dong
        .filter((d) => daSuaIds[d.id] || d.chenhLech !== 0)
        .map((d) => ({
          id: d.id,
          hangHoaId: d.hangHoaId,
          loHangId: d.loHangId,
          slThucTe: d.slThucTe,
          thoiGianDem: nowIso,
          ghiChu: d.ghiChu || undefined,
        }));

      // Nếu Quản lý bấm "Duyệt & Cân bằng kho ngay" -> gọi thẳng API 1 bước trong transaction
      if (duyetCanBangNgay) {
        const lyDoChuan =
          (lyDo || '').trim() ||
          `Cân bằng tồn kho theo lô FEFO tại POS (${phieuHienTai.maPhieu})`;
        const kqCanBang = await posApi.canBangKhoKiemKe(
          phieuHienTai.id,
          {
            lyDo: lyDoChuan,
            dong: dongGui.length > 0 ? dongGui : undefined,
          },
          crypto.randomUUID(),
        );
        const phieuSauRaw = (kqCanBang.phieuKiemKe || phieuHienTai) as Record<
          string,
          unknown
        >;
        const phieuSau = chuanHoaPhieuKiemKePos(phieuSauRaw);
        const bienDongList = Array.isArray(kqCanBang.chiTietBienDong)
          ? (kqCanBang.chiTietBienDong as Array<Record<string, unknown>>).map((b) => ({
              loHangId: String(b.loHangId || ''),
              maLo: String(b.maLo || ''),
              hanSuDung: b.hanSuDung != null ? String(b.hanSuDung) : null,
              trangThaiLo: b.trangThaiLo != null ? String(b.trangThaiLo) : null,
              hangHoaId: String(b.hangHoaId || ''),
              maHang: String(b.maHang || ''),
              tenHang: String(b.tenHang || ''),
              donViCoSo: String(b.donViCoSo || 'Cái'),
              tonTruoc: epSoKiemKeAnToan(b.tonTruoc, 0),
              tonSau: epSoKiemKeAnToan(b.tonSau, 0),
              chenhLech: epSoKiemKeAnToan(b.chenhLech, 0),
            }))
          : [];

        set({
          phieuHienTai: { ...phieuSau, trangThai: 'HOAN_TAT' },
          ketQuaCanBangGanNhat: bienDongList,
          daSuaIds: {},
          dangTai: false,
          thongBao:
            bienDongList.length > 0
              ? `Đã cân bằng tồn kho thành công cho ${bienDongList.length} lô hàng FEFO!`
              : `Đã hoàn tất phiếu kiểm kê ${phieuSau.maPhieu} (khớp tồn hệ thống).`,
        });
        await get().taiDuLieuBanDau();
        void useDongBoStore.getState().dongBoDanhMuc(true);
        return true;
      }

      if (dongGui.length > 0) {
        await posApi.capNhatDongKiemKe(phieuHienTai.id, dongGui);
      }
      await posApi.doiSoatPhieuKiemKe(phieuHienTai.id);
      const rawMoi = await posApi.layChiTietPhieuKiemKe(phieuHienTai.id);
      const phieuMoi = chuanHoaPhieuKiemKePos(rawMoi);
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
        const lyDoGui =
          (lyDo || '').trim() ||
          `Điều chỉnh lệch lô FEFO / kiểm kê từ POS (${phieuMoi.maPhieu})`;
        await posApi.taoPhieuDieuChinh(
          {
            phieuKiemKeId: phieuMoi.id,
            lyDo: lyDoGui,
            dong: cacDongLech.map((d) => ({
              hangHoaId: d.hangHoaId,
              loHangId: d.loHangId,
              chenhLech: d.chenhLech,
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
          thongBao: `Đã gửi phiếu điều chỉnh (${cacDongLech.length} lô lệch) sang cổng Quản trị để Quản lý duyệt cân bằng kho.`,
        });
      }
      await get().taiDuLieuBanDau();
      return true;
    } catch (err) {
      set({
        dangTai: false,
        loi: err instanceof Error ? err.message : 'Không thể hoàn tất phiếu kiểm kê',
      });
      return false;
    }
  },

  dongPhieuHienTai: () =>
    set({
      phieuHienTai: null,
      daSuaIds: {},
      daDemIds: {},
      hangHoaDangQuetId: null,
      dongVuaQuetId: null,
      ketQuaCanBangGanNhat: null,
      thongBao: null,
      loi: null,
    }),
  xoaThongBao: () => set({ thongBao: null, loi: null }),
}));
