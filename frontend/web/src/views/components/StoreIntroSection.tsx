import React from 'react';
import { BadgePercent, Leaf, ShieldCheck, Store } from 'lucide-react';
import type { ThongTinCuaHangStorefront } from '@sieuthi/shared';

interface StoreIntroSectionProps {
  cuaHang?: ThongTinCuaHangStorefront;
}

export const StoreIntroSection: React.FC<StoreIntroSectionProps> = ({ cuaHang }) => {
  const cacGiaTriCotLoi = [
    {
      icon: Leaf,
      tieuDe: 'Nguồn hàng chọn lọc mỗi sáng',
      moTa: 'Thực phẩm, sữa, đồ uống và nhu yếu phẩm nhập chính ngạch từ nhà cung cấp uy tín, bảo quản đúng chuẩn nhiệt độ siêu thị.',
    },
    {
      icon: ShieldCheck,
      tieuDe: 'Quản trị hạn dùng FEFO nghiêm ngặt',
      moTa: 'Hệ thống phần mềm KeyMart kiểm soát hạn sử dụng theo từng lô hàng, tự động chặn tuyệt đối lô hết hạn ngay từ kho.',
    },
    {
      icon: BadgePercent,
      tieuDe: 'Giá bán đồng nhất Quầy & Website',
      moTa: 'Niêm yết đúng giá kệ siêu thị, tự động tính khuyến mãi % / VNĐ và cộng điểm thành viên KeyClub theo số điện thoại.',
    },
    {
      icon: Store,
      tieuDe: 'Đặt Online — Giao nhanh hoặc Ghé nhận',
      moTa: 'Đặt trước trên điện thoại, chọn nhận tận cửa hoặc ghé quầy lấy ngay trong 15 phút mà không cần xếp hàng chờ thanh toán.',
    },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-bento sm:p-10">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full bg-[#F0FDF4] px-3 py-1 text-xs font-bold text-[#084824] ring-1 ring-[#BBF7D0]">
            Về {cuaHang?.tenCuaHang || 'Siêu thị Mini KeyMart'}
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl">
            Siêu thị khu phố hiện đại — Tươi sạch, minh bạch &amp; tận tâm
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#6B7280] sm:text-base">
            KeyMart kết hợp trải nghiệm mua sắm trực tiếp thân thiện với nền tảng quản trị tồn kho
            thời gian thực, giúp gia đình bạn an tâm đi chợ mỗi ngày.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {cacGiaTriCotLoi.map((muc) => {
            const Icon = muc.icon;
            return (
              <div
                key={muc.tieuDe}
                className="rounded-2xl border border-[#E5E7EB] bg-[#F6F7F8] p-5 transition hover:border-[#BBF7D0] hover:bg-[#F0FDF4]/60"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#084824] text-white">
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#111827]">{muc.tieuDe}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563] sm:text-sm">
                  {muc.moTa}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

