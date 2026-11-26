import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, X, XCircle } from 'lucide-react';
import { useDieuHuongWeb } from './viewmodels/useDieuHuongWeb';
import { useGioHangWebStore } from './viewmodels/useGioHangWebStore';
import { useThongTinCuaHangQuery } from './viewmodels/useStorefrontQueries';
import { CartDrawer } from './views/components/CartDrawer';
import { Footer } from './views/components/Footer';
import { Navbar } from './views/components/Navbar';
import { ProductDetailModal } from './views/components/ProductDetailModal';
import { StoreIntroSection } from './views/components/StoreIntroSection';
import { CatalogPage } from './views/pages/CatalogPage';
import { CheckoutPage } from './views/pages/CheckoutPage';
import { HomePage } from './views/pages/HomePage';
import { OrderTrackingPage } from './views/pages/OrderTrackingPage';
import { PromotionsPage } from './views/pages/PromotionsPage';

export const App: React.FC = () => {
  const { trang, dongBoTuPopState } = useDieuHuongWeb();
  const { data: cuaHang } = useThongTinCuaHangQuery();
  const thongBaoNhanh = useGioHangWebStore((s) => s.thongBaoNhanh);
  const xoaThongBao = useGioHangWebStore((s) => s.xoaThongBao);

  useEffect(() => {
    const onPopState = () => dongBoTuPopState();
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [dongBoTuPopState]);

  useEffect(() => {
    if (!thongBaoNhanh) return;
    const timer = window.setTimeout(() => xoaThongBao(), 3400);
    return () => window.clearTimeout(timer);
  }, [thongBaoNhanh, xoaThongBao]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F7F8] text-[#111827]">
      <Navbar cuaHang={cuaHang} />

      {/* Thông báo nhanh nổi góc phải */}
      {thongBaoNhanh && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-2xl border bg-white px-4 py-3 text-xs font-bold shadow-xl ring-1 ring-black/5"
        >
          {thongBaoNhanh.loai === 'thanh_cong' && (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" strokeWidth={2} />
          )}
          {thongBaoNhanh.loai === 'canh_bao' && (
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" strokeWidth={2} />
          )}
          {thongBaoNhanh.loai === 'loi' && (
            <XCircle className="h-4 w-4 shrink-0 text-[#DC2626]" strokeWidth={2} />
          )}
          <span className="flex-1 text-[#111827]">{thongBaoNhanh.noiDung}</span>
          <button
            type="button"
            onClick={xoaThongBao}
            aria-label="Đóng thông báo"
            className="rounded p-0.5 text-gray-400 hover:text-gray-700"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      )}

      <main className="flex-1">
        {trang === 'trang-chu' && <HomePage />}
        {trang === 'san-pham' && <CatalogPage />}
        {trang === 'uu-dai' && <PromotionsPage />}
        {trang === 'thanh-toan' && <CheckoutPage />}
        {trang === 'theo-doi-don' && <OrderTrackingPage />}
        {trang === 've-keymart' && <StoreIntroSection cuaHang={cuaHang} />}
      </main>

      <Footer cuaHang={cuaHang} />
      <CartDrawer />
      <ProductDetailModal />
    </div>
  );
};

