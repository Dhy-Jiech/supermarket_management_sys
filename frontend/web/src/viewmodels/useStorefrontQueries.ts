import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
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

