import React, { useEffect, useState } from 'react';
import {
  MapPin,
  Menu,
  PackageSearch,
  PhoneCall,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import logoIcon from '@sieuthi/shared/logo/logo1.png';
import logoChu from '@sieuthi/shared/logo/logo2.png';
import type { ThongTinCuaHangStorefront } from '@sieuthi/shared';
import { dinhDangTienVnd } from '../../models/dinhDang';
import { useDieuHuongWeb, type TrangWebKeyMart } from '../../viewmodels/useDieuHuongWeb';
import { useGioHangWebStore } from '../../viewmodels/useGioHangWebStore';

interface NavbarProps {
  cuaHang?: ThongTinCuaHangStorefront;
}

const MENU_CHINH: Array<{ ma: TrangWebKeyMart; nhan: string }> = [
  { ma: 'trang-chu', nhan: 'Trang chủ' },
  { ma: 'san-pham', nhan: 'Sản phẩm' },
  { ma: 'uu-dai', nhan: 'Ưu đãi hôm nay' },
  { ma: 'theo-doi-don', nhan: 'Theo dõi đơn' },
  { ma: 've-keymart', nhan: 'Về KeyMart' },
];

export const Navbar: React.FC<NavbarProps> = ({ cuaHang }) => {
  const { trang, thamSo, dieuHuong } = useDieuHuongWeb();
  const dongGioHang = useGioHangWebStore((s) => s.dongGioHang);
  const moGioHangDrawer = useGioHangWebStore((s) => s.moGioHangDrawer);

  const [tuKhoaNhap, setTuKhoaNhap] = useState(thamSo.tuKhoa || '');
  const [moMenuMobile, setMoMenuMobile] = useState(false);

  useEffect(() => {
    setTuKhoaNhap(thamSo.tuKhoa || '');
  }, [thamSo.tuKhoa]);

  const tongSoMonTrongGio = dongGioHang.reduce((tong, d) => tong + d.soLuong, 0);
  const tamTinhNhanh = dongGioHang.reduce(
    (tong, d) => tong + Math.round(d.giaSauKhuyenMai * d.soLuong),
    0,
  );

  const xuLyTimKiem = (e: React.FormEvent) => {
    e.preventDefault();
    dieuHuong('san-pham', {
      ...thamSo,
      tuKhoa: tuKhoaNhap.trim() || undefined,
    });
    setMoMenuMobile(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-md">
      {/* Thanh thông báo tiện ích trên cùng */}
      <div className="bg-[#084824] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-1.5 text-xs font-medium sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 truncate">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#A3E635]" strokeWidth={1.75} />
            <span className="truncate">
              Miễn phí giao tận nơi cho đơn từ{' '}
              <strong className="font-bold text-[#DCFCE7]">
                {dinhDangTienVnd(cuaHang?.mienPhiGiaoTu ?? 200000)}
              </strong>{' '}
              • Kiểm soát hạn dùng FEFO 100%
            </span>
          </div>
          <div className="hidden items-center gap-5 md:flex">
            {cuaHang?.diaChi && (
              <span className="flex items-center gap-1.5 text-emerald-100">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#A3E635]" strokeWidth={1.75} />
                <span className="max-w-[280px] truncate">{cuaHang.diaChi}</span>
              </span>
            )}
            <a
              href={`tel:${(cuaHang?.hotline || '19006868').replace(/\s+/g, '')}`}
              className="flex items-center gap-1.5 font-semibold text-white transition hover:text-[#BBF7D0]"
            >
              <PhoneCall className="h-3.5 w-3.5 shrink-0 text-[#A3E635]" strokeWidth={1.75} />
              <span>Hotline: {cuaHang?.hotline || '1900 6868'}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Thanh điều hướng chính */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-3 sm:h-20 sm:gap-6">
          {/* Logo KeyMart */}
          <button
            type="button"
            onClick={() => dieuHuong('trang-chu')}
            className="flex shrink-0 items-center gap-2.5 rounded-xl py-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#084824]/40"
            aria-label="Về trang chủ KeyMart"
          >
            <img
              src={logoIcon}
              alt="Biểu tượng KeyMart"
              className="h-10 w-10 rounded-xl object-contain sm:h-11 sm:w-11"
            />
            <div className="flex flex-col">
              <img
                src={logoChu}
                alt="KeyMart"
                className="h-5 w-auto object-contain object-left sm:h-6"
              />
              <span className="mt-0.5 hidden text-[11px] font-medium text-[#6B7280] sm:block">
                Tươi sạch &amp; Minh bạch mỗi ngày
              </span>
            </div>
          </button>

          {/* Thanh tìm kiếm Pill thông minh */}
          <form onSubmit={xuLyTimKiem} className="hidden max-w-xl flex-1 md:block">
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-4 h-4 w-4 text-[#6B7280]"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={tuKhoaNhap}
                onChange={(e) => setTuKhoaNhap(e.target.value)}
                placeholder="Tìm thực phẩm tươi, sữa, đồ uống, mã SKU..."
                aria-label="Tìm kiếm sản phẩm"
                className="h-11 w-full rounded-full border border-[#E5E7EB] bg-[#F6F7F8] pl-11 pr-28 text-sm text-[#111827] placeholder-[#6B7280] transition focus:border-[#084824] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#084824]/15"
              />
              {tuKhoaNhap && (
                <button
                  type="button"
                  onClick={() => {
                    setTuKhoaNhap('');
                    if (trang === 'san-pham') {
                      dieuHuong('san-pham', { ...thamSo, tuKhoa: undefined });
                    }
                  }}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-24 rounded-full p-1 text-[#6B7280] hover:bg-gray-200/70 hover:text-[#111827]"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              )}
              <button
                type="submit"
                className="absolute right-1.5 h-8 rounded-full bg-[#084824] px-4 text-xs font-semibold text-white transition hover:bg-[#06361B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#084824]/40"
              >
                Tìm kiếm
              </button>
            </div>
          </form>

          {/* Hành động nhanh bên phải */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => dieuHuong('uu-dai')}
              className={`hidden items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition lg:inline-flex ${
                trang === 'uu-dai'
                  ? 'border-[#084824] bg-[#F0FDF4] text-[#084824]'
                  : 'border-[#E5E7EB] bg-white text-[#111827] hover:border-[#BBF7D0] hover:bg-[#F0FDF4] hover:text-[#084824]'
              }`}
            >
              <Tag className="h-4 w-4 text-[#649C1C]" strokeWidth={1.75} />
              <span>Khuyến mãi</span>
            </button>

            <button
              type="button"
              onClick={() => dieuHuong('theo-doi-don')}
              className={`hidden items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition sm:inline-flex ${
                trang === 'theo-doi-don'
                  ? 'border-[#084824] bg-[#F0FDF4] text-[#084824]'
                  : 'border-[#E5E7EB] bg-white text-[#111827] hover:border-[#BBF7D0] hover:bg-[#F0FDF4] hover:text-[#084824]'
              }`}
            >
              <PackageSearch className="h-4 w-4 text-[#084824]" strokeWidth={1.75} />
              <span>Tra cứu đơn</span>
            </button>

            {/* Nút Giỏ hàng trượt */}
            <button
              type="button"
              onClick={() => moGioHangDrawer(true)}
              aria-label={`Mở giỏ hàng (${tongSoMonTrongGio} sản phẩm)`}
              className="group relative inline-flex items-center gap-2.5 rounded-full bg-[#084824] px-3.5 py-2.5 text-white shadow-sm transition hover:bg-[#06361B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#084824]/40 sm:px-4"
            >
              <div className="relative">
                <ShoppingBag className="h-5 w-5" strokeWidth={1.75} />
                <span className="tabular-nums absolute -right-2 -top-2 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#649C1C] px-1 text-[11px] font-bold text-white ring-2 ring-[#084824]">
                  {tongSoMonTrongGio > 99 ? '99+' : Math.round(tongSoMonTrongGio * 100) / 100}
                </span>
              </div>
              <div className="hidden flex-col text-left leading-tight sm:flex">
                <span className="text-[11px] font-medium text-emerald-100">Giỏ hàng</span>
                <span className="tabular-nums text-xs font-bold text-white">
                  {dinhDangTienVnd(tamTinhNhanh)}
                </span>
              </div>
            </button>

            {/* Nút Menu Mobile */}
            <button
              type="button"
              onClick={() => setMoMenuMobile((v) => !v)}
              aria-label={moMenuMobile ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#111827] hover:bg-[#F6F7F8] md:hidden"
            >
              {moMenuMobile ? (
                <X className="h-5 w-5" strokeWidth={1.75} />
              ) : (
                <Menu className="h-5 w-5" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>

        {/* Hàng liên kết điều hướng Desktop */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden items-center justify-between border-t border-[#F3F4F6] py-2.5 md:flex"
        >
          <div className="flex items-center gap-1.5">
            {MENU_CHINH.map((muc) => {
              const dangChon = trang === muc.ma;
              return (
                <button
                  key={muc.ma}
                  type="button"
                  onClick={() => dieuHuong(muc.ma)}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#084824]/40 ${
                    dangChon
                      ? 'bg-[#F0FDF4] text-[#084824] ring-1 ring-[#BBF7D0]'
                      : 'text-[#4B5563] hover:bg-[#F6F7F8] hover:text-[#084824]'
                  }`}
                >
                  {muc.nhan}
                </button>
              );
            })}
          </div>
          <span className="text-xs font-medium text-[#6B7280]">
            Giờ mở cửa:{' '}
            <strong className="font-semibold text-[#111827]">
              {cuaHang?.gioMoCua || '06:30 – 22:00 hàng ngày'}
            </strong>
          </span>
        </nav>

        {/* Thanh tìm kiếm & Menu trên Mobile (390px) */}
        <div className="pb-3 md:hidden">
          <form onSubmit={xuLyTimKiem} className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#6B7280]"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={tuKhoaNhap}
              onChange={(e) => setTuKhoaNhap(e.target.value)}
              placeholder="Tìm sản phẩm tại KeyMart..."
              aria-label="Tìm kiếm sản phẩm trên di động"
              className="h-10 w-full rounded-full border border-[#E5E7EB] bg-[#F6F7F8] pl-10 pr-20 text-sm text-[#111827] placeholder-[#6B7280] focus:border-[#084824] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="absolute right-1.5 h-7 rounded-full bg-[#084824] px-3 text-xs font-semibold text-white"
            >
              Tìm
            </button>
          </form>

          {moMenuMobile && (
            <nav
              aria-label="Menu di động"
              className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-[#E5E7EB] bg-white p-3 shadow-bento"
            >
              {MENU_CHINH.map((muc) => {
                const dangChon = trang === muc.ma;
                return (
                  <button
                    key={muc.ma}
                    type="button"
                    onClick={() => {
                      dieuHuong(muc.ma);
                      setMoMenuMobile(false);
                    }}
                    className={`rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                      dangChon
                        ? 'bg-[#F0FDF4] text-[#084824] ring-1 ring-[#BBF7D0]'
                        : 'bg-[#F6F7F8] text-[#111827] hover:bg-[#F0FDF4]'
                    }`}
                  >
                    {muc.nhan}
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      </div>
    </header>
  );
};

