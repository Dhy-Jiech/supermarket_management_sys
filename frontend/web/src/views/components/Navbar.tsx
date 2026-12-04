import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Loader2,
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
import type { SanPhamStorefront, ThongTinCuaHangStorefront } from '@sieuthi/shared';
import { dinhDangTienVnd } from '../../models/dinhDang';
import { storefrontApi } from '../../models/storefrontApi';
import { useDieuHuongWeb, type TrangWebKeyMart } from '../../viewmodels/useDieuHuongWeb';
import { useGioHangWebStore } from '../../viewmodels/useGioHangWebStore';
import { ProductImageWeb } from './ProductImageWeb';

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
  const moChiTietSanPham = useGioHangWebStore((s) => s.moChiTietSanPham);

  const [tuKhoaNhap, setTuKhoaNhap] = useState(thamSo.tuKhoa || '');
  const [tuKhoaDebounce, setTuKhoaDebounce] = useState('');
  const [moGoiY, setMoGoiY] = useState(false);
  const [chiSoGoiYChon, setChiSoGoiYChon] = useState(-1);
  const [moMenuMobile, setMoMenuMobile] = useState(false);

  const khungTimDesktopRef = useRef<HTMLFormElement>(null);
  const khungTimMobileRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setTuKhoaNhap(thamSo.tuKhoa || '');
  }, [thamSo.tuKhoa]);

  // Debounce 220ms để gợi ý sản phẩm mượt khi người dùng đang gõ
  useEffect(() => {
    const q = tuKhoaNhap.trim();
    if (!q) {
      setTuKhoaDebounce('');
      setChiSoGoiYChon(-1);
      return;
    }
    const timer = window.setTimeout(() => {
      setTuKhoaDebounce(q);
      setChiSoGoiYChon(-1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [tuKhoaNhap]);

  // Đóng hộp gợi ý khi bấm ra ngoài
  useEffect(() => {
    if (!moGoiY) return;
    const xuLyClickNgoai = (e: MouseEvent) => {
      const target = e.target as Node;
      const trongDesktop = khungTimDesktopRef.current?.contains(target);
      const trongMobile = khungTimMobileRef.current?.contains(target);
      if (!trongDesktop && !trongMobile) {
        setMoGoiY(false);
      }
    };
    document.addEventListener('mousedown', xuLyClickNgoai);
    return () => document.removeEventListener('mousedown', xuLyClickNgoai);
  }, [moGoiY]);

  const goiYQuery = useQuery({
    queryKey: ['storefront', 'goi-y-tim-kiem', tuKhoaDebounce],
    queryFn: () =>
      storefrontApi.layDanhSachSanPham({
        tuKhoa: tuKhoaDebounce,
        limit: 6,
        page: 1,
      }),
    enabled: moGoiY && tuKhoaDebounce.length >= 1,
    staleTime: 15_000,
  });

  const dsGoiY = goiYQuery.data?.items || [];
  const tongKetQuaGoiY = goiYQuery.data?.total ?? 0;

  const tongSoMonTrongGio = dongGioHang.reduce((tong, d) => tong + d.soLuong, 0);
  const tamTinhNhanh = dongGioHang.reduce(
    (tong, d) => tong + Math.round(d.giaSauKhuyenMai * d.soLuong),
    0,
  );

  const chonSanPhamGoiY = (sp: SanPhamStorefront) => {
    setMoGoiY(false);
    setMoMenuMobile(false);
    moChiTietSanPham(sp.id);
  };

  const xuLyTimKiem = (e: React.FormEvent) => {
    e.preventDefault();
    if (moGoiY && chiSoGoiYChon >= 0 && dsGoiY[chiSoGoiYChon]) {
      chonSanPhamGoiY(dsGoiY[chiSoGoiYChon]);
      return;
    }
    setMoGoiY(false);
    dieuHuong('san-pham', {
      ...thamSo,
      tuKhoa: tuKhoaNhap.trim() || undefined,
    });
    setMoMenuMobile(false);
  };

  const xuLyPhimTimKiem = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!moGoiY || dsGoiY.length === 0) {
      if (e.key === 'Escape') setMoGoiY(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setChiSoGoiYChon((prev) => (prev + 1) % dsGoiY.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setChiSoGoiYChon((prev) => (prev <= 0 ? dsGoiY.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      setMoGoiY(false);
    }
  };

  const renderHopGoiY = () => {
    if (!moGoiY || !tuKhoaNhap.trim()) return null;

    return (
      <div
        role="listbox"
        aria-label="Gợi ý sản phẩm tìm kiếm"
        className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-xl ring-1 ring-black/5"
      >
        {goiYQuery.isFetching && dsGoiY.length === 0 ? (
          <div className="flex items-center justify-center gap-2 px-4 py-5 text-xs font-medium text-[#6B7280]">
            <Loader2 className="h-4 w-4 animate-spin text-[#084824]" />
            <span>Đang tìm sản phẩm phù hợp...</span>
          </div>
        ) : dsGoiY.length === 0 && tuKhoaDebounce ? (
          <div className="px-4 py-5 text-center text-xs text-[#6B7280]">
            Không tìm thấy sản phẩm nào khớp với{' '}
            <strong className="text-[#111827]">"{tuKhoaDebounce}"</strong>
          </div>
        ) : (
          <>
            <ul className="max-h-80 divide-y divide-[#F3F4F6] overflow-y-auto py-1">
              {dsGoiY.map((sp, idx) => {
                const dvGoc = sp.donViList.find((d) => d.laCoSo) || sp.donViList[0];
                const giaHienThi = dvGoc?.giaSauKhuyenMai ?? sp.giaHienThiThapNhat;
                const coGiam = dvGoc && dvGoc.giaBanGoc > dvGoc.giaSauKhuyenMai;
                const dangActive = idx === chiSoGoiYChon;

                return (
                  <li key={sp.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={dangActive}
                      onMouseDown={(ev) => {
                        ev.preventDefault();
                        chonSanPhamGoiY(sp);
                      }}
                      onMouseEnter={() => setChiSoGoiYChon(idx)}
                      className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition ${
                        dangActive ? 'bg-[#F0FDF4]' : 'hover:bg-[#F9FAFB]'
                      }`}
                    >
                      <ProductImageWeb
                        alt={sp.tenHang}
                        hinhAnh={sp.hinhAnh}
                        hinhAnhMacDinhNhom={sp.hinhAnhMacDinhNhom}
                        maNhom={sp.maNhom}
                        tenNhom={sp.tenNhom}
                        className="h-11 w-11 shrink-0 rounded-xl border border-[#E5E7EB]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-[#111827]">
                          {sp.tenHang}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[#6B7280]">
                          <span className="truncate">{sp.tenNhom}</span>
                          {sp.trangThaiTon === 'HET_HANG' && (
                            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-500">
                              Hết hàng
                            </span>
                          )}
                          {sp.coKhuyenMai && sp.nhanKhuyenMai && (
                            <span className="rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                              {sp.nhanKhuyenMai}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="tabular-nums text-sm font-extrabold text-[#084824]">
                          {dinhDangTienVnd(giaHienThi)}
                        </div>
                        {coGiam && (
                          <div className="tabular-nums text-[11px] text-[#9CA3AF] line-through">
                            {dinhDangTienVnd(dvGoc.giaBanGoc)}
                          </div>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            <button
              type="submit"
              onMouseDown={(ev) => {
                ev.preventDefault();
                setMoGoiY(false);
                dieuHuong('san-pham', {
                  ...thamSo,
                  tuKhoa: tuKhoaNhap.trim() || undefined,
                });
                setMoMenuMobile(false);
              }}
              className="flex w-full items-center justify-center gap-1.5 border-t border-[#F3F4F6] bg-[#F9FAFB] px-4 py-2.5 text-xs font-bold text-[#084824] transition hover:bg-[#F0FDF4]"
            >
              <span>
                Xem tất cả {tongKetQuaGoiY > 0 ? `${tongKetQuaGoiY} ` : ''}kết quả cho "
                {tuKhoaNhap.trim()}"
              </span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </>
        )}
      </div>
    );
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

          {/* Thanh tìm kiếm Pill thông minh kèm gợi ý trực tiếp */}
          <form
            ref={khungTimDesktopRef}
            onSubmit={xuLyTimKiem}
            className="hidden max-w-xl flex-1 md:block"
          >
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-4 h-4 w-4 text-[#6B7280]"
                strokeWidth={1.75}
              />
              <input
                type="text"
                inputMode="search"
                autoComplete="off"
                value={tuKhoaNhap}
                onFocus={() => setMoGoiY(true)}
                onChange={(e) => {
                  setTuKhoaNhap(e.target.value);
                  setMoGoiY(true);
                }}
                onKeyDown={xuLyPhimTimKiem}
                placeholder="Tìm thực phẩm tươi, sữa, đồ uống, bánh kẹo..."
                aria-label="Tìm kiếm sản phẩm"
                className="h-11 w-full rounded-full border border-[#E5E7EB] bg-[#F6F7F8] pl-11 pr-28 text-sm text-[#111827] placeholder-[#6B7280] transition focus:border-[#084824] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#084824]/15"
              />
              {tuKhoaNhap && (
                <button
                  type="button"
                  onClick={() => {
                    setTuKhoaNhap('');
                    setTuKhoaDebounce('');
                    setMoGoiY(false);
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
              {renderHopGoiY()}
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
          <form
            ref={khungTimMobileRef}
            onSubmit={xuLyTimKiem}
            className="relative flex items-center"
          >
            <Search
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#6B7280]"
              strokeWidth={1.75}
            />
            <input
              type="text"
              inputMode="search"
              autoComplete="off"
              value={tuKhoaNhap}
              onFocus={() => setMoGoiY(true)}
              onChange={(e) => {
                setTuKhoaNhap(e.target.value);
                setMoGoiY(true);
              }}
              onKeyDown={xuLyPhimTimKiem}
              placeholder="Tìm sản phẩm tại KeyMart..."
              aria-label="Tìm kiếm sản phẩm trên di động"
              className="h-10 w-full rounded-full border border-[#E5E7EB] bg-[#F6F7F8] pl-10 pr-24 text-sm text-[#111827] placeholder-[#6B7280] focus:border-[#084824] focus:bg-white focus:outline-none"
            />
            {tuKhoaNhap && (
              <button
                type="button"
                onClick={() => {
                  setTuKhoaNhap('');
                  setTuKhoaDebounce('');
                  setMoGoiY(false);
                }}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-14 rounded-full p-1 text-[#6B7280] hover:bg-gray-200/70"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            )}
            <button
              type="submit"
              className="absolute right-1.5 h-7 rounded-full bg-[#084824] px-3 text-xs font-semibold text-white"
            >
              Tìm
            </button>
            {renderHopGoiY()}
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

