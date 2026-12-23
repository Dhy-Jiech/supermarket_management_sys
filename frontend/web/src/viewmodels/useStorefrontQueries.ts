import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storefrontApi, type ThamSoLocSanPhamStorefront } from '../models/storefrontApi';
import { useGioHangWebStore } from './useGioHangWebStore';

export function useThongTinCuaHangQuery() {
  return useQuery({
    queryKey: ['storefront', 'thong-tin-cua-hang'],
    queryFn: () => storefrontApi.layThongTinCuaHang(),
    staleTime: 60_000,
  });
}

export function useDanhMucStorefrontQuery() {
  return useQuery({
    queryKey: ['storefront', 'danh-muc'],
    queryFn: () => storefrontApi.layDanhSachDanhMuc(),
    staleTime: 30_000,
  });
}

export function useSanPhamStorefrontQuery(thamSo: ThamSoLocSanPhamStorefront) {
  return useQuery({
    queryKey: ['storefront', 'san-pham', thamSo],
    queryFn: () => storefrontApi.layDanhSachSanPham(thamSo),
    staleTime: 15_000,
  });
}

export function useChiTietSanPhamQuery(sanPhamId: string | null) {
  return useQuery({
    queryKey: ['storefront', 'chi-tiet-san-pham', sanPhamId],
    queryFn: () => storefrontApi.layChiTietSanPham(sanPhamId!),
    enabled: Boolean(sanPhamId),
    staleTime: 10_000,
  });
}

export function useKhuyenMaiStorefrontQuery() {
  return useQuery({
    queryKey: ['storefront', 'khuyen-mai'],
    queryFn: () => storefrontApi.layDanhSachKhuyenMai(),
    staleTime: 30_000,
  });
}

export function useTinhThuGioHangQuery() {
  const dongGioHang = useGioHangWebStore((s) => s.dongGioHang);
  const hinhThucNhan = useGioHangWebStore((s) => s.hinhThucNhan);
  const maKhuyenMai = useGioHangWebStore((s) => s.maKhuyenMai);
  const dongBoTonMoiTuServer = useGioHangWebStore((s) => s.dongBoTonMoiTuServer);

  const dongInput = dongGioHang.map((d) => ({
    hangHoaId: d.hangHoaId,
    donViId: d.donViId,
    soLuong: d.soLuong,
  }));

  const query = useQuery({
    queryKey: ['storefront', 'tinh-thu-gio', dongInput, hinhThucNhan, maKhuyenMai],
    queryFn: () =>
      storefrontApi.tinhThuGioHang({
        dong: dongInput,
        hinhThucNhan,
        maKhuyenMai,
      }),
    staleTime: 5_000,
  });

  useEffect(() => {
    if (query.data?.dong?.length) {
      dongBoTonMoiTuServer(
        query.data.dong.map((d) => ({
          hangHoaId: d.hangHoaId,
          donViId: d.donViId,
          tonKhaDungCoSo: d.tonKhaDungCoSo,
        })),
      );
    }
  }, [query.data, dongBoTonMoiTuServer]);

  return query;
}

export function useDanhGiaSanPhamQuery(
  hangHoaId: string | null,
  thamSo: { soSao?: number; page?: number; limit?: number } = {},
) {
  return useQuery({
    queryKey: ['storefront', 'danh-gia', hangHoaId, thamSo.soSao ?? 'ALL', thamSo.page ?? 1],
    queryFn: () => storefrontApi.layDanhGiaSanPham(hangHoaId!, thamSo),
    enabled: Boolean(hangHoaId),
    staleTime: 10_000,
  });
}

export function useDuDieuKienDanhGiaQuery(
  hangHoaId: string | null,
  soDienThoai: string,
) {
  const sdt = soDienThoai.trim();
  return useQuery({
    queryKey: ['storefront', 'danh-gia-du-dieu-kien', hangHoaId, sdt],
    queryFn: () => storefrontApi.kiemTraDuDieuKienDanhGia(hangHoaId!, sdt),
    enabled: Boolean(hangHoaId && sdt.length >= 9),
    staleTime: 10_000,
  });
}

export function useGuiDanhGiaMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      donHangOnlineId: string;
      hangHoaId: string;
      soDienThoai: string;
      soSao: number;
      noiDung?: string;
    }) => storefrontApi.guiDanhGiaSanPham(payload),
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['storefront', 'danh-gia', vars.hangHoaId] });
      void queryClient.invalidateQueries({
        queryKey: ['storefront', 'danh-gia-du-dieu-kien', vars.hangHoaId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['storefront', 'chi-tiet-san-pham', vars.hangHoaId],
      });
      void queryClient.invalidateQueries({ queryKey: ['storefront', 'san-pham'] });
    },
  });
}

