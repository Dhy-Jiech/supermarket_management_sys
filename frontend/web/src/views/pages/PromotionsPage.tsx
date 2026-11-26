import React from 'react';
import { Sparkles, Ticket } from 'lucide-react';
import {
  useKhuyenMaiStorefrontQuery,
  useSanPhamStorefrontQuery,
} from '../../viewmodels/useStorefrontQueries';
import { ProductCard } from '../components/ProductCard';
import { VoucherCard } from '../components/VoucherCard';

export const PromotionsPage: React.FC = () => {
  const { data: khuyenMaiList = [], isLoading: dangTaiKm } = useKhuyenMaiStorefrontQuery();
  const { data: spGiamGia, isLoading: dangTaiSp } = useSanPhamStorefrontQuery({
    chiKhuyenMai: true,
    limit: 24,
    page: 1,
  });

  const sanPhamList = spGiamGia?.items ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-gradient-to-r from-[#084824] to-[#00401C] p-6 text-white shadow-bento sm:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-[#DCFCE7]">
          <Sparkles className="h-3.5 w-3.5 text-[#A3E635]" strokeWidth={1.75} />
          Đồng bộ 100% từ chương trình khuyến mãi siêu thị
        </span>
        <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">
          Ưu đãi &amp; Khuyến mãi đang mở hôm nay
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-emerald-100">
          Áp dụng linh hoạt cả giảm giá theo phần trăm (%) và giảm tiền trực tiếp (VNĐ), tự động
          tính theo điều kiện giá trị đơn hàng ngay trong giỏ của bạn.
        </p>
      </div>

      {/* Danh sách thẻ Voucher / Chương trình KM */}
      <section className="mt-8">
        <div className="flex items-center gap-2">
          <Ticket className="h-5 w-5 text-[#649C1C]" strokeWidth={1.75} />
          <h2 className="text-lg font-extrabold text-[#111827] sm:text-xl">
            Chương trình &amp; Mã ưu đãi ({khuyenMaiList.length})
          </h2>
        </div>

        {dangTaiKm ? (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-36 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        ) : khuyenMaiList.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#6B7280]">
            Hiện chưa có mã voucher hóa đơn nào đang mở. Mời bạn xem kệ hàng giá tốt bên dưới!
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {khuyenMaiList.map((km) => (
              <VoucherCard key={km.id} khuyenMai={km} />
            ))}
          </div>
        )}
      </section>

      {/* Sản phẩm đang giảm giá trực tiếp */}
      <section className="mt-10">
        <h2 className="text-lg font-extrabold text-[#111827] sm:text-xl">
          Sản phẩm đang giảm giá trực tiếp ({spGiamGia?.total ?? 0})
        </h2>

        {dangTaiSp ? (
          <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        ) : sanPhamList.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#6B7280]">
            Các chương trình ưu đãi hiện áp dụng theo tổng hóa đơn trong giỏ hàng.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {sanPhamList.map((sp) => (
              <ProductCard key={sp.id} sanPham={sp} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

