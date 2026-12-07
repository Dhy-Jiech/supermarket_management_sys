import React from 'react';
import { BadgePercent, Calendar, Check, Ticket } from 'lucide-react';
import type { KhuyenMaiStorefront } from '@sieuthi/shared';
import { dinhDangNgayVn, dinhDangTienVnd } from '../../models/dinhDang';
import { useDieuHuongWeb } from '../../viewmodels/useDieuHuongWeb';
import { useGioHangWebStore } from '../../viewmodels/useGioHangWebStore';

interface VoucherCardProps {
  khuyenMai: KhuyenMaiStorefront;
}

export const VoucherCard: React.FC<VoucherCardProps> = ({ khuyenMai }) => {
  const { dieuHuong } = useDieuHuongWeb();
  const maDangChon = useGioHangWebStore((s) => s.maKhuyenMai);
  const datMaKhuyenMai = useGioHangWebStore((s) => s.datMaKhuyenMai);
  const moGioHangDrawer = useGioHangWebStore((s) => s.moGioHangDrawer);
  const hienThongBao = useGioHangWebStore((s) => s.hienThongBao);

  const laVoucherHoaDon = khuyenMai.loai === 'GIAM_THEO_HOA_DON';
  const dangDuocChon =
    laVoucherHoaDon &&
    Boolean(maDangChon) &&
    maDangChon!.toUpperCase() === khuyenMai.maKm.toUpperCase();

  const nhanMucGiam =
    khuyenMai.donViGiam === 'PHAN_TRAM'
      ? `Giảm ${khuyenMai.mucGiam}%`
      : `Giảm ${dinhDangTienVnd(khuyenMai.mucGiam)}`;

  const nhanDieuKien =
    khuyenMai.loaiDieuKien === 'DON_TOI_THIEU' && khuyenMai.giaTriDonToiThieu > 0
      ? `Đơn tối thiểu ${dinhDangTienVnd(khuyenMai.giaTriDonToiThieu)}`
      : 'Áp dụng mọi giá trị đơn hàng';

  const nhanPhamVi =
    khuyenMai.phamVi === 'SAN_PHAM' && khuyenMai.tenHang
      ? `Sản phẩm: ${khuyenMai.tenHang}`
      : khuyenMai.phamVi === 'NHOM_HANG' && khuyenMai.tenNhom
        ? `Danh mục: ${khuyenMai.tenNhom}`
        : 'Toàn cửa hàng KeyMart';

  const xuLyBamNut = () => {
    if (laVoucherHoaDon) {
      if (dangDuocChon) {
        datMaKhuyenMai(null);
        hienThongBao('canh_bao', `Đã gỡ mã ưu đãi ${khuyenMai.maKm} khỏi giỏ hàng.`);
      } else {
        datMaKhuyenMai(khuyenMai.maKm);
        hienThongBao('thanh_cong', `Đã chọn mã ${khuyenMai.maKm} cho giỏ hàng!`);
        moGioHangDrawer(true);
      }
      return;
    }

    // Khuyến mãi trực tiếp trên sản phẩm/nhóm hàng -> mở danh sách sản phẩm ưu đãi
    dieuHuong('san-pham', {
      nhomHangId: khuyenMai.nhomHangId || undefined,
      chiKhuyenMai: true,
    });
  };

  return (
    <div
      className={`relative flex items-stretch overflow-hidden rounded-2xl border bg-white shadow-bento transition ${
        dangDuocChon
          ? 'border-[#084824] ring-2 ring-[#084824]/15'
          : 'border-[#BBF7D0] hover:border-[#084824]'
      }`}
    >
      {/* Cuống vé bên trái kiểu Ticket Notch chuẩn Stitch */}
      <div className="relative flex w-28 shrink-0 flex-col items-center justify-center bg-[#F0FDF4] px-3 py-4 text-center border-r border-dashed border-[#BBF7D0]">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#084824] text-white">
          {laVoucherHoaDon ? (
            <Ticket className="h-5 w-5" strokeWidth={1.75} />
          ) : (
            <BadgePercent className="h-5 w-5" strokeWidth={1.75} />
          )}
        </div>
        <span className="tabular-nums mt-2 text-xs font-extrabold text-[#084824]">
          {nhanMucGiam}
        </span>
        {khuyenMai.mucGiamToiDa ? (
          <span className="tabular-nums mt-0.5 text-[10px] font-medium text-[#6B7280]">
            Tối đa {dinhDangTienVnd(khuyenMai.mucGiamToiDa)}
          </span>
        ) : null}
      </div>

      {/* Nội dung vé bên phải */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-bold text-[#084824] ring-1 ring-[#BBF7D0]">
              {khuyenMai.maKm}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#6B7280]">
              <Calendar className="h-3 w-3" strokeWidth={1.75} />
              <span>Đến {dinhDangNgayVn(khuyenMai.ngayKt)}</span>
            </span>
          </div>

          <h3 className="mt-1.5 line-clamp-1 text-sm font-bold text-[#111827]">
            {khuyenMai.tenKm}
          </h3>
          <p className="mt-0.5 text-xs font-medium text-[#4B5563]">{nhanDieuKien}</p>
          <p className="mt-0.5 line-clamp-1 text-[11px] text-[#6B7280]">{nhanPhamVi}</p>
        </div>

        <div className="mt-3 flex items-center justify-end">
          <button
            type="button"
            onClick={xuLyBamNut}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#084824]/40 ${
              dangDuocChon
                ? 'bg-[#649C1C] text-white hover:bg-[#548516]'
                : 'bg-[#084824] text-white hover:bg-[#06361B]'
            }`}
          >
            {laVoucherHoaDon ? (
              dangDuocChon ? (
                <>
                  <Check className="h-3.5 w-3.5" strokeWidth={2} />
                  <span>Đang áp dụng</span>
                </>
              ) : (
                <span>Áp dụng vào giỏ</span>
              )
            ) : (
              <span>Xem hàng giảm tự động</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

