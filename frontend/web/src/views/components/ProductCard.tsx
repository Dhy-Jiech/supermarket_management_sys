import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Check, Plus } from 'lucide-react';
import type { DonViSanPhamStorefront, SanPhamStorefront } from '@sieuthi/shared';
import { dinhDangNgayVn, dinhDangSoLuong, dinhDangTienVnd } from '../../models/dinhDang';
import {
  tinhSoLuongToiDaChoDonVi,
  useGioHangWebStore,
} from '../../viewmodels/useGioHangWebStore';
import { ProductImageWeb } from './ProductImageWeb';

interface ProductCardProps {
  sanPham: SanPhamStorefront;
}

export const ProductCard: React.FC<ProductCardProps> = ({ sanPham }) => {
  const dongGioHang = useGioHangWebStore((s) => s.dongGioHang);
  const themVaoGio = useGioHangWebStore((s) => s.themVaoGio);
  const moChiTietSanPham = useGioHangWebStore((s) => s.moChiTietSanPham);

  const donViMacDinh = useMemo<DonViSanPhamStorefront | undefined>(() => {
    return (
      sanPham.donViList.find((dv) => dv.laCoSo && dv.conHang) ||
      sanPham.donViList.find((dv) => dv.conHang) ||
      sanPham.donViList[0]
    );
  }, [sanPham.donViList]);

  const [donViIdDangChon, setDonViIdDangChon] = useState<string>(donViMacDinh?.id || '');
  const [vuaThemXong, setVuaThemXong] = useState(false);

  useEffect(() => {
    if (donViMacDinh && !sanPham.donViList.some((d) => d.id === donViIdDangChon)) {
      setDonViIdDangChon(donViMacDinh.id);
    }
  }, [donViMacDinh, donViIdDangChon, sanPham.donViList]);

  const donViDangChon =
    sanPham.donViList.find((d) => d.id === donViIdDangChon) || donViMacDinh;

  if (!donViDangChon) return null;

  const toiDaCoTheDat = tinhSoLuongToiDaChoDonVi({
    danhSachGio: dongGioHang,
    hangHoaId: sanPham.id,
    donViId: donViDangChon.id,
    heSoQuyDoi: donViDangChon.heSoQuyDoi,
    tonKhaDungCoSo: sanPham.tonKhaDungCoSo,
    loaiHang: sanPham.loaiHang,
  });

  const soLuongHienCoTrongGio =
    dongGioHang.find(
      (d) => d.hangHoaId === sanPham.id && d.donViId === donViDangChon.id,
    )?.soLuong ?? 0;

  const daChamTranTon = toiDaCoTheDat <= 0 || soLuongHienCoTrongGio >= toiDaCoTheDat;
  const hetHangToanBo = sanPham.tonKhaDungCoSo <= 0 || sanPham.trangThaiTon === 'HET_HANG';
  const coGiamGiaDonVi = donViDangChon.tienGiamMoiDonVi > 0;

  const xuLyThemNhanh = (e: React.MouseEvent) => {
    e.stopPropagation();
    const kq = themVaoGio(sanPham, donViDangChon, 1, false);
    if (kq.thanhCong) {
      setVuaThemXong(true);
      window.setTimeout(() => setVuaThemXong(false), 900);
    }
  };

  return (
    <article className="group relative flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-bento transition duration-200 hover:-translate-y-0.5 hover:border-[#BBF7D0] hover:shadow-bentoHover">
      {/* Khung ảnh vuông 1:1 */}
      <div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => moChiTietSanPham(sanPham.id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              moChiTietSanPham(sanPham.id);
            }
          }}
          aria-label={`Xem chi tiết ${sanPham.tenHang}`}
          className="relative aspect-square w-full cursor-pointer overflow-hidden rounded-xl bg-[#F6F7F8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#084824]/40"
        >
          <ProductImageWeb
            hinhAnh={sanPham.hinhAnh}
            hinhAnhMacDinhNhom={sanPham.hinhAnhMacDinhNhom}
            maNhom={sanPham.maNhom}
            tenNhom={sanPham.tenNhom}
            alt={sanPham.tenHang}
            className={`h-full w-full transition duration-300 group-hover:scale-105 ${
              hetHangToanBo ? 'opacity-50 grayscale' : ''
            }`}
          />

          {/* Nhãn khuyến mãi góc trái */}
          {(coGiamGiaDonVi || sanPham.nhanKhuyenMai) && !hetHangToanBo && (
            <span className="tabular-nums absolute left-2.5 top-2.5 rounded-full bg-[#DC2626] px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-sm">
              {donViDangChon.phanTramGiam > 0
                ? `-${donViDangChon.phanTramGiam}%`
                : sanPham.nhanKhuyenMai}
            </span>
          )}

          {/* Nhãn trạng thái tồn kho góc phải */}
          {hetHangToanBo ? (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-900/35">
              <span className="rounded-full bg-gray-900/90 px-3 py-1 text-xs font-bold text-white">
                Tạm hết hàng
              </span>
            </div>
          ) : sanPham.trangThaiTon === 'SAP_HET' ? (
            <span className="absolute right-2.5 top-2.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-[#D97706]">
              Sắp hết
            </span>
          ) : null}

          {/* Số lượng đã nằm trong giỏ */}
          {soLuongHienCoTrongGio > 0 && (
            <span className="tabular-nums absolute bottom-2 right-2 rounded-full bg-[#084824] px-2.5 py-0.5 text-[11px] font-bold text-white shadow">
              Trong giỏ: {dinhDangSoLuong(soLuongHienCoTrongGio)} {donViDangChon.tenDv}
            </span>
          )}
        </div>

        {/* Danh mục & Tên sản phẩm */}
        <div className="mt-3">
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#6B7280]">
            <span className="truncate">{sanPham.tenNhom}</span>
            <span className="tabular-nums shrink-0 text-[10px] text-gray-400">
              {sanPham.maHang}
            </span>
          </div>

          <button
            type="button"
            onClick={() => moChiTietSanPham(sanPham.id)}
            className="mt-1 line-clamp-2 min-h-[40px] text-left text-sm font-bold leading-snug text-[#111827] transition hover:text-[#084824] focus:outline-none"
          >
            {sanPham.tenHang}
          </button>

          {/* Bộ chọn Đơn vị tính (UOM: Hộp / Lốc / Thùng...) */}
          <div className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Chọn đơn vị tính">
            {sanPham.donViList.map((dv) => {
              const dangChon = dv.id === donViDangChon.id;
              const khongDuQuyDoi = !dv.conHang;
              return (
                <button
                  key={dv.id}
                  type="button"
                  disabled={khongDuQuyDoi}
                  onClick={(e) => {
                    e.stopPropagation();
                    setDonViIdDangChon(dv.id);
                  }}
                  title={
                    khongDuQuyDoi
                      ? `${dv.tenDv} tạm không đủ tồn quy đổi`
                      : `${dv.tenDv}${dv.heSoQuyDoi > 1 ? ` (=${dv.heSoQuyDoi} ${sanPham.donViCoSo})` : ''}`
                  }
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    dangChon
                      ? 'bg-[#F0FDF4] text-[#084824] ring-1 ring-[#084824]'
                      : khongDuQuyDoi
                        ? 'cursor-not-allowed bg-gray-100 text-gray-400 line-through'
                        : 'bg-[#F6F7F8] text-[#4B5563] hover:bg-[#F0FDF4] hover:text-[#084824]'
                  }`}
                >
                  {dv.tenDv}
                  {dv.heSoQuyDoi > 1 ? ` (${dv.heSoQuyDoi})` : ''}
                </button>
              );
            })}
          </div>

          {/* Thông tin tồn khả dụng & hạn dùng FEFO gần nhất */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#6B7280]">
            <span className="tabular-nums">
              {hetHangToanBo ? (
                <span className="font-semibold text-[#DC2626]">Hết hàng tạm thời</span>
              ) : (
                <>
                  Còn{' '}
                  <strong className="font-semibold text-[#16A34A]">
                    {dinhDangSoLuong(donViDangChon.soLuongKhaDungQuyDoi)} {donViDangChon.tenDv}
                  </strong>
                </>
              )}
            </span>

            {sanPham.hanSuDungGanNhat && !hetHangToanBo && (
              <span
                className="inline-flex items-center gap-1 text-[10px] text-[#6B7280]"
                title="Hạn sử dụng lô xuất trước theo chuẩn FEFO"
              >
                <CalendarClock className="h-3 w-3 text-[#649C1C]" strokeWidth={1.75} />
                <span>HSD: {dinhDangNgayVn(sanPham.hanSuDungGanNhat)}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Giá bán & Nút thêm nhanh */}
      <div className="mt-3 flex items-end justify-between gap-2 border-t border-[#F3F4F6] pt-3">
        <div className="min-w-0">
          <div className="tabular-nums text-base font-extrabold text-[#084824] sm:text-lg">
            {dinhDangTienVnd(donViDangChon.giaSauKhuyenMai)}
          </div>
          {coGiamGiaDonVi ? (
            <div className="tabular-nums text-xs text-[#6B7280] line-through">
              {dinhDangTienVnd(donViDangChon.giaBanGoc)}
            </div>
          ) : (
            <div className="text-[11px] text-[#6B7280]">/{donViDangChon.tenDv}</div>
          )}
        </div>

        <button
          type="button"
          disabled={hetHangToanBo || daChamTranTon}
          onClick={xuLyThemNhanh}
          aria-label={`Thêm ${sanPham.tenHang} (${donViDangChon.tenDv}) vào giỏ`}
          title={
            hetHangToanBo
              ? 'Sản phẩm hiện đã hết hàng'
              : daChamTranTon
                ? 'Đã đạt tối đa số lượng tồn khả dụng trong kho'
                : `Thêm 1 ${donViDangChon.tenDv} vào giỏ`
          }
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#084824]/40 ${
            hetHangToanBo || daChamTranTon
              ? 'cursor-not-allowed bg-gray-100 text-gray-400'
              : vuaThemXong
                ? 'bg-[#649C1C] text-white shadow-sm'
                : 'bg-[#084824] text-white shadow-sm hover:bg-[#649C1C]'
          }`}
        >
          {vuaThemXong ? (
            <Check className="h-5 w-5" strokeWidth={2} />
          ) : (
            <Plus className="h-5 w-5" strokeWidth={2} />
          )}
        </button>
      </div>
    </article>
  );
};

