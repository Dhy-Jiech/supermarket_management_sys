import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  DonViSanPhamStorefront,
  HinhThucNhanOnlineType,
  SanPhamStorefront,
} from '@sieuthi/shared';

export interface MucGioHangWeb {
  hangHoaId: string;
  donViId: string;
  maHang: string;
  tenHang: string;
  tenDonVi: string;
  heSoQuyDoi: number;
  loaiHang: 'THUONG' | 'CAN_KY' | 'COMBO';
  donViCoSo: string;
  tonKhaDungCoSo: number;
  donGiaGoc: number;
  giaSauKhuyenMai: number;
  hinhAnh: string | null;
  hinhAnhMacDinhNhom: string | null;
  maNhom: string;
  tenNhom: string;
  soLuong: number;
}

export interface DonGanDayLuuTrinhDuyet {
  maDon: string;
  soDienThoai: string;
  hoTenNguoiNhan: string;
  tongThanhToan: number;
  taoLuc: string;
}

export interface ThongTinNguoiNhanLuu {
  hoTenNguoiNhan: string;
  soDienThoai: string;
  diaChiGiao: string;
}

/**
 * Tính tổng lượng đơn vị cơ sở đã nằm trong giỏ của cùng 1 sản phẩm (trên mọi đơn vị tính Hộp/Lốc/Thùng).
 */
export function tinhTonCoSoDangNamTrongGio(
  danhSach: MucGioHangWeb[],
  hangHoaId: string,
  boQuaDonViId?: string,
): number {
  return danhSach.reduce((tong, dong) => {
    if (dong.hangHoaId !== hangHoaId) return tong;
    if (boQuaDonViId && dong.donViId === boQuaDonViId) return tong;
    return tong + dong.soLuong * dong.heSoQuyDoi;
  }, 0);
}

/**
 * Tính số lượng tối đa theo đơn vị đang chọn có thể đặt (tính cả lượng đã nằm ở các UOM khác trong giỏ).
 */
export function tinhSoLuongToiDaChoDonVi(thamSo: {
  danhSachGio: MucGioHangWeb[];
  hangHoaId: string;
  donViId: string;
  heSoQuyDoi: number;
  tonKhaDungCoSo: number;
  loaiHang?: 'THUONG' | 'CAN_KY' | 'COMBO';
}): number {
  const heSo = Number(thamSo.heSoQuyDoi) > 0 ? Number(thamSo.heSoQuyDoi) : 1;
  const tonCoSo = Math.max(0, Number(thamSo.tonKhaDungCoSo) || 0);
  const daChiemBoiDonViKhac = tinhTonCoSoDangNamTrongGio(
    thamSo.danhSachGio,
    thamSo.hangHoaId,
    thamSo.donViId,
  );
  const conLaiCoSo = Math.max(0, tonCoSo - daChiemBoiDonViKhac);
  if (thamSo.loaiHang === 'CAN_KY') {
    return Math.floor((conLaiCoSo / heSo) * 1000) / 1000;
  }
  return Math.floor(conLaiCoSo / heSo + 1e-9);
}

interface TrangThaiGioHangWeb {
  dongGioHang: MucGioHangWeb[];
  hinhThucNhan: HinhThucNhanOnlineType;
  maKhuyenMai: string | null;
  nguoiNhanLuu: ThongTinNguoiNhanLuu;
  donGanDay: DonGanDayLuuTrinhDuyet[];
  dangMoDrawer: boolean;
  sanPhamDangXemId: string | null;
  thongBaoNhanh: { loai: 'thanh_cong' | 'canh_bao' | 'loi'; noiDung: string } | null;

  moGioHangDrawer: (mo: boolean) => void;
  moChiTietSanPham: (sanPhamId: string | null) => void;
  hienThongBao: (loai: 'thanh_cong' | 'canh_bao' | 'loi', noiDung: string) => void;
  xoaThongBao: () => void;

  datHinhThucNhan: (hinhThuc: HinhThucNhanOnlineType) => void;
  datMaKhuyenMai: (maKm: string | null) => void;
  luuThongTinNguoiNhan: (thongTin: Partial<ThongTinNguoiNhanLuu>) => void;
  ghiNhanDonGanDay: (don: DonGanDayLuuTrinhDuyet) => void;

  themVaoGio: (
    sanPham: SanPhamStorefront,
    donVi: DonViSanPhamStorefront,
    soLuongThem?: number,
    moDrawerSauKhiThem?: boolean,
  ) => { thanhCong: boolean; lyDo?: string };

  capNhatSoLuongDong: (hangHoaId: string, donViId: string, soLuongMoi: number) => void;
  dongBoTonMoiTuServer: (
    capNhat: Array<{ hangHoaId: string; donViId: string; tonKhaDungCoSo: number }>,
  ) => void;
  xoaDongGioHang: (hangHoaId: string, donViId: string) => void;
  xoaSachGioHang: () => void;
}

export const useGioHangWebStore = create<TrangThaiGioHangWeb>()(
  persist(
    (set, get) => ({
      dongGioHang: [],
      hinhThucNhan: 'GIAO_TAN_NOI',
      maKhuyenMai: null,
      nguoiNhanLuu: {
        hoTenNguoiNhan: '',
        soDienThoai: '',
        diaChiGiao: '',
      },
      donGanDay: [],
      dangMoDrawer: false,
      sanPhamDangXemId: null,
      thongBaoNhanh: null,

      moGioHangDrawer: (mo) => set({ dangMoDrawer: mo }),
      moChiTietSanPham: (sanPhamId) => set({ sanPhamDangXemId: sanPhamId }),
      hienThongBao: (loai, noiDung) => set({ thongBaoNhanh: { loai, noiDung } }),
      xoaThongBao: () => set({ thongBaoNhanh: null }),

      datHinhThucNhan: (hinhThucNhan) => set({ hinhThucNhan }),
      datMaKhuyenMai: (maKm) =>
        set({ maKhuyenMai: maKm && maKm.trim() ? maKm.trim().toUpperCase() : null }),
      luuThongTinNguoiNhan: (thongTin) =>
        set((s) => ({
          nguoiNhanLuu: {
            ...s.nguoiNhanLuu,
            ...thongTin,
          },
        })),

      ghiNhanDonGanDay: (don) =>
        set((s) => {
          const locTrung = s.donGanDay.filter((d) => d.maDon !== don.maDon);
          return {
            donGanDay: [don, ...locTrung].slice(0, 8),
          };
        }),

      themVaoGio: (sanPham, donVi, soLuongThem = 1, moDrawerSauKhiThem = false) => {
        const state = get();
        const luongThem = Math.max(0, Number(soLuongThem) || 0);
        if (luongThem <= 0) {
          return { thanhCong: false, lyDo: 'Số lượng thêm phải lớn hơn 0' };
        }

        const toiDa = tinhSoLuongToiDaChoDonVi({
          danhSachGio: state.dongGioHang,
          hangHoaId: sanPham.id,
          donViId: donVi.id,
          heSoQuyDoi: donVi.heSoQuyDoi,
          tonKhaDungCoSo: sanPham.tonKhaDungCoSo,
          loaiHang: sanPham.loaiHang,
        });

        const hienCo = state.dongGioHang.find(
          (d) => d.hangHoaId === sanPham.id && d.donViId === donVi.id,
        );
        const soLuongHienTai = hienCo?.soLuong ?? 0;

        if (toiDa <= 0 || soLuongHienTai >= toiDa) {
          const thongDiep = `Sản phẩm "${sanPham.tenHang}" chỉ còn tối đa ${toiDa} ${donVi.tenDv} khả dụng trong kho.`;
          set({ thongBaoNhanh: { loai: 'canh_bao', noiDung: thongDiep } });
          return { thanhCong: false, lyDo: thongDiep };
        }

        const soLuongCapNhat = Math.min(toiDa, soLuongHienTai + luongThem);
        const biGioiHan = soLuongHienTai + luongThem > toiDa;

        const dongMoi: MucGioHangWeb = {
          hangHoaId: sanPham.id,
          donViId: donVi.id,
          maHang: sanPham.maHang,
          tenHang: sanPham.tenHang,
          tenDonVi: donVi.tenDv,
          heSoQuyDoi: donVi.heSoQuyDoi,
          loaiHang: sanPham.loaiHang,
          donViCoSo: sanPham.donViCoSo,
          tonKhaDungCoSo: sanPham.tonKhaDungCoSo,
          donGiaGoc: donVi.giaBanGoc,
          giaSauKhuyenMai: donVi.giaSauKhuyenMai,
          hinhAnh: sanPham.hinhAnh,
          hinhAnhMacDinhNhom: sanPham.hinhAnhMacDinhNhom,
          maNhom: sanPham.maNhom,
          tenNhom: sanPham.tenNhom,
          soLuong:
            sanPham.loaiHang === 'CAN_KY'
              ? Math.round(soLuongCapNhat * 1000) / 1000
              : Math.floor(soLuongCapNhat),
        };

        const danhSachMoi = hienCo
          ? state.dongGioHang.map((d) =>
              d.hangHoaId === sanPham.id && d.donViId === donVi.id ? dongMoi : d,
            )
          : [...state.dongGioHang, dongMoi];

        set({
          dongGioHang: danhSachMoi.map((d) =>
            d.hangHoaId === sanPham.id ? { ...d, tonKhaDungCoSo: sanPham.tonKhaDungCoSo } : d,
          ),
          dangMoDrawer: moDrawerSauKhiThem ? true : state.dangMoDrawer,
          thongBaoNhanh: {
            loai: biGioiHan ? 'canh_bao' : 'thanh_cong',
            noiDung: biGioiHan
              ? `Đã cập nhật tối đa ${dongMoi.soLuong} ${donVi.tenDv} "${sanPham.tenHang}" theo tồn kho khả dụng.`
              : `Đã thêm ${luongThem} ${donVi.tenDv} "${sanPham.tenHang}" vào giỏ hàng.`,
          },
        });

        return { thanhCong: true };
      },

      capNhatSoLuongDong: (hangHoaId, donViId, soLuongMoi) =>
        set((s) => {
          if (soLuongMoi <= 0) {
            return {
              dongGioHang: s.dongGioHang.filter(
                (d) => !(d.hangHoaId === hangHoaId && d.donViId === donViId),
              ),
            };
          }
          const muc = s.dongGioHang.find(
            (d) => d.hangHoaId === hangHoaId && d.donViId === donViId,
          );
          if (!muc) return s;

          const toiDa = tinhSoLuongToiDaChoDonVi({
            danhSachGio: s.dongGioHang,
            hangHoaId,
            donViId,
            heSoQuyDoi: muc.heSoQuyDoi,
            tonKhaDungCoSo: muc.tonKhaDungCoSo,
            loaiHang: muc.loaiHang,
          });

          if (toiDa <= 0) {
            return {
              dongGioHang: s.dongGioHang.filter(
                (d) => !(d.hangHoaId === hangHoaId && d.donViId === donViId),
              ),
              thongBaoNhanh: {
                loai: 'canh_bao',
                noiDung: `"${muc.tenHang}" vừa hết tồn kho khả dụng cho đơn vị ${muc.tenDonVi}.`,
              },
            };
          }

          const gioiHan = Math.min(toiDa, soLuongMoi);
          const chuan =
            muc.loaiHang === 'CAN_KY'
              ? Math.round(gioiHan * 1000) / 1000
              : Math.max(1, Math.floor(gioiHan));

          return {
            dongGioHang: s.dongGioHang.map((d) =>
              d.hangHoaId === hangHoaId && d.donViId === donViId
                ? { ...d, soLuong: chuan }
                : d,
            ),
            thongBaoNhanh:
              soLuongMoi > toiDa
                ? {
                    loai: 'canh_bao',
                    noiDung: `Kho hiện chỉ còn tối đa ${toiDa} ${muc.tenDonVi} "${muc.tenHang}".`,
                  }
                : s.thongBaoNhanh,
          };
        }),

      dongBoTonMoiTuServer: (capNhat) =>
        set((s) => {
          const mapTon = new Map(capNhat.map((c) => [c.hangHoaId, c.tonKhaDungCoSo]));
          return {
            dongGioHang: s.dongGioHang.map((d) =>
              mapTon.has(d.hangHoaId)
                ? { ...d, tonKhaDungCoSo: mapTon.get(d.hangHoaId)! }
                : d,
            ),
          };
        }),

      xoaDongGioHang: (hangHoaId, donViId) =>
        set((s) => ({
          dongGioHang: s.dongGioHang.filter(
            (d) => !(d.hangHoaId === hangHoaId && d.donViId === donViId),
          ),
        })),

      xoaSachGioHang: () =>
        set({
          dongGioHang: [],
          maKhuyenMai: null,
        }),
    }),
    {
      name: 'keymart_web_gio_hang_v1',
      partialize: (state) => ({
        dongGioHang: state.dongGioHang,
        hinhThucNhan: state.hinhThucNhan,
        maKhuyenMai: state.maKhuyenMai,
        nguoiNhanLuu: state.nguoiNhanLuu,
        donGanDay: state.donGanDay,
      }),
    },
  ),
);

