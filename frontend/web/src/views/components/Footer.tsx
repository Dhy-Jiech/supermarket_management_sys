import React from 'react';
import { Clock, Mail, MapPin, PhoneCall } from 'lucide-react';
import logoIcon from '@sieuthi/shared/logo/logo1.png';
import logoChu from '@sieuthi/shared/logo/logo2.png';
import type { ThongTinCuaHangStorefront } from '@sieuthi/shared';
import { useDieuHuongWeb } from '../../viewmodels/useDieuHuongWeb';

interface FooterProps {
  cuaHang?: ThongTinCuaHangStorefront;
}

export const Footer: React.FC<FooterProps> = ({ cuaHang }) => {
  const { dieuHuong } = useDieuHuongWeb();

  return (
    <footer className="mt-12 border-t border-[#E5E7EB] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Cột thương hiệu */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <img src={logoIcon} alt="KeyMart" className="h-10 w-10 rounded-xl object-contain" />
              <img src={logoChu} alt="KeyMart" className="h-6 w-auto object-contain" />
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#6B7280]">
              {cuaHang?.tenCuaHang || 'Siêu thị Mini KeyMart'} — Hệ thống bán lẻ thực phẩm &amp; tiêu
              dùng thiết yếu kiểm soát chất lượng theo lô hạn dùng FEFO, phục vụ nhanh chóng tại
              quầy và đặt hàng trực tuyến.
            </p>
          </div>

          {/* Liên kết mua sắm */}
          <div className="md:col-span-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#084824]">
              Mua sắm trực tuyến
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#4B5563]">
              <li>
                <button
                  type="button"
                  onClick={() => dieuHuong('san-pham')}
                  className="transition hover:text-[#084824]"
                >
                  Tất cả sản phẩm
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => dieuHuong('uu-dai')}
                  className="transition hover:text-[#084824]"
                >
                  Khuyến mãi &amp; Ưu đãi đang mở
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => dieuHuong('theo-doi-don')}
                  className="transition hover:text-[#084824]"
                >
                  Tra cứu &amp; Theo dõi đơn hàng
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => dieuHuong('ve-keymart')}
                  className="transition hover:text-[#084824]"
                >
                  Giới thiệu về KeyMart
                </button>
              </li>
            </ul>
          </div>

          {/* Thông tin liên hệ thật từ Cấu hình hệ thống */}
          <div className="md:col-span-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#084824]">
              Thông tin cửa hàng
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#4B5563]">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#649C1C]" strokeWidth={1.75} />
                <span>{cuaHang?.diaChi || '128 Nguyễn Thị Minh Khai, Quận 3, TP. Hồ Chí Minh'}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <PhoneCall className="h-4 w-4 shrink-0 text-[#649C1C]" strokeWidth={1.75} />
                <a
                  href={`tel:${(cuaHang?.hotline || '19006868').replace(/\s+/g, '')}`}
                  className="font-semibold text-[#111827] hover:text-[#084824]"
                >
                  {cuaHang?.hotline || '1900 6868'}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#649C1C]" strokeWidth={1.75} />
                <span>{cuaHang?.email || 'cskh@keymart.vn'}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-[#649C1C]" strokeWidth={1.75} />
                <span>Giờ mở cửa: {cuaHang?.gioMoCua || '06:30 – 22:00 (Thứ 2 – Chủ nhật)'}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-[#F3F4F6] pt-6 text-xs text-[#6B7280] sm:flex-row">
          <span>
            © {new Date().getFullYear()} {cuaHang?.tenCuaHang || 'KeyMart'}. Mọi giá bán hiển thị đã
            đồng bộ trực tiếp từ hệ thống siêu thị.
          </span>
          <span>Thanh toán an toàn qua Tiền mặt (COD) &amp; Chuyển khoản VietQR SePay</span>
        </div>
      </div>
    </footer>
  );
};

