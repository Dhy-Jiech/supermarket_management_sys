import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, LayoutGrid, RefreshCw, Sparkles } from 'lucide-react';
import { layAnhDuPhongTheoDanhMuc } from '@sieuthi/shared';
import { useDieuHuongWeb } from '../../viewmodels/useDieuHuongWeb';
import {
  useDanhMucStorefrontQuery,
  useKhuyenMaiStorefrontQuery,
  useSanPhamStorefrontQuery,
  useThongTinCuaHangQuery,
} from '../../viewmodels/useStorefrontQueries';
import { HeroBento } from '../components/HeroBento';
import { ProductCard } from '../components/ProductCard';
import { StoreIntroSection } from '../components/StoreIntroSection';
import { VoucherCard } from '../components/VoucherCard';

export const HomePage: React.FC = () => {
  const { dieuHuong } = useDieuHuongWeb();
  const { data: cuaHang } = useThongTinCuaHangQuery();
  const {
    data: danhMucList = [],
    isLoading: dangTaiDanhMuc,
    isError: loiDanhMuc,
    error: chiTietLoiDanhMuc,
    refetch: taiLaiDanhMuc,
  } = useDanhMucStorefrontQuery();
  const { data: khuyenMaiList = [] } = useKhuyenMaiStorefrontQuery();

  const [nhomLocNhanh, setNhomLocNhanh] = useState<string>('');

  const {
    data: ketQuaSanPham,
    isLoading: dangTaiSanPham,
    isError: loiSanPham,
    error: chiTietLoiSanPham,
    refetch: taiLaiSanPham,
  } = useSanPhamStorefrontQuery({
    nhomHangId: nhomLocNhanh || undefined,
    limit: 12,
    page: 1,
  });

  const sanPhamList = ketQuaSanPham?.items ?? [];

  return (
    <div>
      {/* 1. Hero Bento 8 + 4 */}
      <HeroBento cuaHang={cuaHang} khuyenMaiNoiBat={khuyenMaiList} />

      {/* 2. Danh mục ngành hàng nhanh */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#111827] sm:text-2xl">
              Danh mục ngành hàng
            </h2>
            <p className="mt-1 text-xs text-[#6B7280] sm:text-sm">
              Chọn nhanh nhóm sản phẩm gia đình bạn đang cần hôm nay
            </p>
          </div>
          <button
            type="button"
            onClick={() => dieuHuong('san-pham')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#084824] transition hover:text-[#649C1C] sm:text-sm"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {dangTaiDanhMuc ? (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-32 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        ) : loiDanhMuc ? (
          <div className="mt-5 flex flex-col items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50/70 p-5 text-center sm:flex-row sm:text-left">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-[#DC2626]">
              <AlertTriangle className="h-5 w-5 shrink-0" strokeWidth={1.75} />
              <span>
                Không thể tải danh mục ngành hàng:{' '}
                {chiTietLoiDanhMuc instanceof Error
                  ? chiTietLoiDanhMuc.message
                  : 'Lỗi kết nối máy chủ'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void taiLaiDanhMuc()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#084824] px-4 py-2 text-xs font-bold text-white hover:bg-[#06361B]"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Thử tải lại</span>
            </button>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {danhMucList.slice(0, 6).map((dm) => {
              const anhMinhHoa = layAnhDuPhongTheoDanhMuc({
                hinhAnhMacDinh: dm.hinhAnhMacDinh,
                maNhom: dm.maNhom,
                tenNhom: dm.tenNhom,
              });
              return (
                <button
                  key={dm.id}
                  type="button"
                  onClick={() => dieuHuong('san-pham', { nhomHangId: dm.id })}
                  className="group flex flex-col items-center rounded-2xl border border-[#E5E7EB] bg-white p-4 text-center shadow-bento transition hover:-translate-y-0.5 hover:border-[#BBF7D0] hover:bg-[#F0FDF4]/60"
                >
                  <img
                    src={anhMinhHoa}
                    alt={dm.tenNhom}
                    className="h-14 w-14 rounded-2xl object-contain transition duration-200 group-hover:scale-105"
                  />
                  <span className="mt-3 line-clamp-1 text-sm font-bold text-[#111827] group-hover:text-[#084824]">
                    {dm.tenNhom}
                  </span>
                  <span className="tabular-nums mt-0.5 text-[11px] font-medium text-[#6B7280]">
                    {dm.soSanPhamOnline} sản phẩm
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Khu vực Khuyến mãi & Mã ưu đãi thật từ CSDL */}
      {khuyenMaiList.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] px-2.5 py-0.5 text-[11px] font-bold text-[#084824] ring-1 ring-[#BBF7D0]">
                <Sparkles className="h-3 w-3 text-[#649C1C]" strokeWidth={1.75} />
                Ưu đãi trực tiếp từ hệ thống
              </span>
              <h2 className="mt-1.5 text-xl font-extrabold tracking-tight text-[#111827] sm:text-2xl">
                Khuyến mãi &amp; Voucher đang áp dụng
              </h2>
            </div>

            <button
              type="button"
              onClick={() => dieuHuong('uu-dai')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#084824] transition hover:text-[#649C1C] sm:text-sm"
            >
              <span>Tất cả ưu đãi</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {khuyenMaiList.slice(0, 3).map((km) => (
              <VoucherCard key={km.id} khuyenMai={km} />
            ))}
          </div>
        </section>
      )}

      {/* 4. Kệ hàng nổi bật hôm nay */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#111827] sm:text-2xl">
              Kệ hàng tươi sạch hôm nay
            </h2>
            <p className="mt-1 text-xs text-[#6B7280] sm:text-sm">
              Chọn ngay đơn vị tính phù hợp — Tồn kho cập nhật tức thì
            </p>
          </div>

          {/* Filter Pills nhanh */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setNhomLocNhanh('')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                nhomLocNhanh === ''
                  ? 'bg-[#084824] text-white'
                  : 'border border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#BBF7D0] hover:text-[#084824]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Tất cả</span>
            </button>
            {danhMucList.slice(0, 5).map((dm) => (
              <button
                key={dm.id}
                type="button"
                onClick={() => setNhomLocNhanh(dm.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  nhomLocNhanh === dm.id
                    ? 'bg-[#084824] text-white'
                    : 'border border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#BBF7D0] hover:text-[#084824]'
                }`}
              >
                {dm.tenNhom}
              </button>
            ))}
          </div>
        </div>

        {dangTaiSanPham ? (
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="h-80 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        ) : loiSanPham ? (
          <div className="mt-6 rounded-3xl border border-red-200 bg-red-50/70 p-10 text-center">
            <AlertTriangle
              className="mx-auto h-8 w-8 text-[#DC2626]"
              strokeWidth={1.75}
            />
            <p className="mt-3 text-base font-extrabold text-[#DC2626]">
              Không thể tải danh sách sản phẩm từ máy chủ
            </p>
            <p className="mt-1 text-xs text-red-700">
              {chiTietLoiSanPham instanceof Error
                ? chiTietLoiSanPham.message
                : 'Vui lòng kiểm tra kết nối máy chủ Backend KeyMart rồi thử lại.'}
            </p>
            <button
              type="button"
              onClick={() => void taiLaiSanPham()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#084824] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#06361B]"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Thử tải lại dữ liệu</span>
            </button>
          </div>
        ) : sanPhamList.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-[#E5E7EB] bg-white p-12 text-center">
            <p className="text-base font-bold text-[#111827]">
              Chưa có sản phẩm nào trong danh mục này
            </p>
            <button
              type="button"
              onClick={() => setNhomLocNhanh('')}
              className="mt-3 rounded-full bg-[#084824] px-5 py-2 text-xs font-bold text-white"
            >
              Xem toàn bộ sản phẩm
            </button>
          </div>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
              {sanPhamList.map((sp) => (
                <ProductCard key={sp.id} sanPham={sp} />
              ))}
            </div>

            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() =>
                  dieuHuong('san-pham', nhomLocNhanh ? { nhomHangId: nhomLocNhanh } : {})
                }
                className="inline-flex items-center gap-2 rounded-full border-2 border-[#084824] bg-white px-7 py-3 text-sm font-bold text-[#084824] transition hover:bg-[#F0FDF4]"
              >
                <span>Xem toàn bộ kệ hàng ({ketQuaSanPham?.total ?? sanPhamList.length})</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          </>
        )}
      </section>

      {/* 5. Khối Giới thiệu Về KeyMart */}
      <StoreIntroSection cuaHang={cuaHang} />
    </div>
  );
};

