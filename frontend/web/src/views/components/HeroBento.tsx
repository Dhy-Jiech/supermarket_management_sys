import React from 'react';
import {
  ArrowRight,
  BadgePercent,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react';
import type { KhuyenMaiStorefront, ThongTinCuaHangStorefront } from '@sieuthi/shared';
import { dinhDangTienVnd } from '../../models/dinhDang';
import { useDieuHuongWeb } from '../../viewmodels/useDieuHuongWeb';
import { useGioHangWebStore } from '../../viewmodels/useGioHangWebStore';

interface HeroBentoProps {
  cuaHang?: ThongTinCuaHangStorefront;
  khuyenMaiNoiBat?: KhuyenMaiStorefront[];
}

export const HeroBento: React.FC<HeroBentoProps> = ({ cuaHang, khuyenMaiNoiBat = [] }) => {
  const { dieuHuong } = useDieuHuongWeb();
  const datMaKhuyenMai = useGioHangWebStore((s) => s.datMaKhuyenMai);
  const hienThongBao = useGioHangWebStore((s) => s.hienThongBao);

  const kmDauTien = khuyenMaiNoiBat[0];

  return (
    <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
      {/* Khối Bento 8 + 4 chuẩn Stitch */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Khối chính 8 cột */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#084824] via-[#00401C] to-[#0A5C2E] p-6 text-white shadow-bento sm:p-10 lg:col-span-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#649C1C]/25 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 right-12 h-56 w-56 rounded-full bg-emerald-300/10 blur-2xl" />

          <div className="relative z-10 flex h-full flex-col justify-between gap-8">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-[#DCFCE7]">
                <Sparkles className="h-3.5 w-3.5 text-[#A3E635]" strokeWidth={1.75} />
                <span>{cuaHang?.tenCuaHang || 'Siêu thị Mini KeyMart'} • Tươi mới mỗi ngày</span>
              </span>

              <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
                Đi chợ thông minh,{' '}
                <span className="text-[#A3E635]">trọn vẹn tươi ngon</span> ngay tại nhà
              </h1>

              <p className="mt-4 text-sm leading-relaxed text-emerald-100/95 sm:text-base">
                100% sản phẩm đồng bộ tồn kho thực tế từ kệ siêu thị KeyMart, xuất hàng tự động theo
                chuẩn hạn dùng <strong className="font-semibold text-white">FEFO</strong>, chọn linh
                hoạt theo Hộp / Lốc / Thùng với giá niêm yết minh bạch.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => dieuHuong('san-pham')}
                className="inline-flex items-center gap-2 rounded-full bg-[#649C1C] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#548516] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Mua sắm ngay</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </button>

              <button
                type="button"
                onClick={() => dieuHuong('uu-dai')}
                className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <BadgePercent className="h-4 w-4 text-[#A3E635]" strokeWidth={1.75} />
                <span>Xem ưu đãi hôm nay</span>
              </button>
            </div>
          </div>
        </div>

        {/* Khối phụ 4 cột xếp chồng 2 thẻ Bento */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1">
          {/* Thẻ 1: Ưu đãi thật từ CSDL */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#BBF7D0] bg-[#F0FDF4] p-6 shadow-bento">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#084824] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                  <BadgePercent className="h-3.5 w-3.5 text-[#A3E635]" strokeWidth={1.75} />
                  Ưu đãi đang mở
                </span>
                {kmDauTien && (
                  <span className="tabular-nums rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#084824] ring-1 ring-[#BBF7D0]">
                    {kmDauTien.maKm}
                  </span>
                )}
              </div>

              {kmDauTien ? (
                <>
                  <h2 className="mt-3 line-clamp-2 text-lg font-extrabold text-[#084824]">
                    {kmDauTien.tenKm}
                  </h2>
                  <p className="mt-1.5 text-xs font-medium text-[#374151]">
                    {kmDauTien.donViGiam === 'PHAN_TRAM'
                      ? `Giảm ${kmDauTien.mucGiam}%`
                      : `Giảm ngay ${dinhDangTienVnd(kmDauTien.mucGiam)}`}
                    {kmDauTien.loaiDieuKien === 'DON_TOI_THIEU' && kmDauTien.giaTriDonToiThieu > 0
                      ? ` • Áp dụng đơn từ ${dinhDangTienVnd(kmDauTien.giaTriDonToiThieu)}`
                      : ' • Áp dụng cho mọi đơn hàng'}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="mt-3 text-lg font-extrabold text-[#084824]">
                    Giá tốt trực tiếp tại kệ siêu thị
                  </h2>
                  <p className="mt-1.5 text-xs font-medium text-[#374151]">
                    Tích điểm thành viên KeyClub tự động theo số điện thoại cho mọi đơn hoàn tất.
                  </p>
                </>
              )}
            </div>

            <div className="mt-4">
              {kmDauTien && kmDauTien.loai === 'GIAM_THEO_HOA_DON' ? (
                <button
                  type="button"
                  onClick={() => {
                    datMaKhuyenMai(kmDauTien.maKm);
                    hienThongBao(
                      'thanh_cong',
                      `Đã lưu mã ưu đãi ${kmDauTien.maKm} vào giỏ hàng của bạn!`,
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#084824] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#06361B]"
                >
                  <span>Lưu mã {kmDauTien.maKm}</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => dieuHuong('san-pham', { chiKhuyenMai: true })}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#084824] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#06361B]"
                >
                  <span>Săn sản phẩm giảm giá</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              )}
            </div>
          </div>

          {/* Thẻ 2: Giao nhanh & Nhận tại quầy */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-bento">
            <div>
              <div className="flex items-center gap-2 text-[#084824]">
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#F0FDF4] text-[#084824] ring-1 ring-[#BBF7D0]">
                  <Truck className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-[#111827]">
                    Giao tận nơi hoặc Nhận tại quầy
                  </h2>
                  <p className="text-xs text-[#6B7280]">Giao nhanh 20 – 30 phút hoặc nhận tại quầy</p>
                </div>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[#4B5563]">
                Phí giao chỉ{' '}
                <strong className="tabular-nums font-bold text-[#111827]">
                  {dinhDangTienVnd(cuaHang?.phiGiaoHangCoBan ?? 15000)}
                </strong>
                , miễn phí cho đơn từ{' '}
                <strong className="tabular-nums font-bold text-[#084824]">
                  {dinhDangTienVnd(cuaHang?.mienPhiGiaoTu ?? 200000)}
                </strong>
                , hoặc chọn <strong className="font-semibold text-[#111827]">Nhận tại siêu thị (0 đ)</strong>.
              </p>
            </div>

            <button
              type="button"
              onClick={() => dieuHuong('theo-doi-don')}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#084824] transition hover:text-[#649C1C]"
            >
              <span>Tra cứu tiến độ đơn hàng</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>

      {/* Thanh 4 cam kết nhanh chuẩn Bento */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            icon: ShieldCheck,
            tieuDe: 'Kiểm soát hạn FEFO',
            moTa: 'Luôn giao lô hàng hạn dùng tốt, rõ ràng ngày hết hạn',
          },
          {
            icon: CheckCircle2,
            tieuDe: 'Tồn kho thời gian thực',
            moTa: 'Đồng bộ trực tiếp với quầy POS siêu thị KeyMart',
          },
          {
            icon: Store,
            tieuDe: 'Đa đơn vị tính tiện lợi',
            moTa: 'Mua lẻ từng Hộp, Lốc hoặc nguyên Thùng giá tiết kiệm',
          },
          {
            icon: Clock,
            tieuDe: 'Thanh toán VietQR & COD',
            moTa: 'Tự động xác nhận chuyển khoản SePay trong vài giây',
          },
        ].map((muc) => {
          const Icon = muc.icon;
          return (
            <div
              key={muc.tieuDe}
              className="flex items-start gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-bento"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0FDF4] text-[#084824]">
                <Icon className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-[#111827] sm:text-sm">{muc.tieuDe}</h3>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#6B7280] sm:text-xs">
                  {muc.moTa}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

