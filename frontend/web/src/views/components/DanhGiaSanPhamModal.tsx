import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { useGuiDanhGiaMutation } from '../../viewmodels/useStorefrontQueries';
import { ProductImageWeb } from './ProductImageWeb';
import { StarRatingInput } from './StarRatingInput';

export interface ThongTinSanPhamCanDanhGia {
  donHangOnlineId: string;
  maDon: string;
  soDienThoai: string;
  hangHoaId: string;
  tenHang: string;
  hinhAnh: string | null;
  hinhAnhMacDinhNhom: string | null;
  maNhom: string;
  tenNhom: string;
}

interface DanhGiaSanPhamModalProps {
  sanPham: ThongTinSanPhamCanDanhGia | null;
  onClose: () => void;
  onThanhCong: () => void;
}

export const DanhGiaSanPhamModal: React.FC<DanhGiaSanPhamModalProps> = ({
  sanPham,
  onClose,
  onThanhCong,
}) => {
  const [soSao, setSoSao] = useState<number>(5);
  const [noiDung, setNoiDung] = useState<string>('');
  const [loi, setLoi] = useState<string | null>(null);
  const guiDanhGiaMut = useGuiDanhGiaMutation();

  useEffect(() => {
    if (sanPham) {
      setSoSao(5);
      setNoiDung('');
      setLoi(null);
    }
  }, [sanPham]);

  useEffect(() => {
    if (!sanPham) return;
    const xuLyEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', xuLyEsc);
    return () => window.removeEventListener('keydown', xuLyEsc);
  }, [sanPham, onClose]);

  if (!sanPham) return null;

  const xuLySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoi(null);
    const noiDungSach = noiDung.trim();
    if (noiDungSach.length > 0 && noiDungSach.length < 5) {
      setLoi('Nhận xét cần tối thiểu 5 ký tự (hoặc để trống nếu chỉ chọn số sao).');
      return;
    }

    try {
      await guiDanhGiaMut.mutateAsync({
        donHangOnlineId: sanPham.donHangOnlineId,
        hangHoaId: sanPham.hangHoaId,
        soDienThoai: sanPham.soDienThoai,
        soSao,
        noiDung: noiDungSach || undefined,
      });
      onThanhCong();
      onClose();
    } catch (err) {
      setLoi(
        err instanceof Error
          ? err.message
          : 'Không thể gửi đánh giá lúc này. Vui lòng thử lại.',
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Đánh giá sản phẩm"
      className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại đánh giá"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] text-[#4B5563] transition hover:bg-[#F6F7F8]"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>

        <h2 className="pr-8 text-lg font-extrabold text-[#111827]">
          Đánh giá sản phẩm đã mua
        </h2>
        <p className="mt-0.5 text-xs text-[#6B7280]">
          Đơn hàng <strong className="tabular-nums text-[#084824]">#{sanPham.maDon}</strong>
        </p>

        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-[#F6F7F8] p-3">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
            <ProductImageWeb
              hinhAnh={sanPham.hinhAnh}
              hinhAnhMacDinhNhom={sanPham.hinhAnhMacDinhNhom}
              maNhom={sanPham.maNhom}
              tenNhom={sanPham.tenNhom}
              alt={sanPham.tenHang}
              className="h-full w-full"
            />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-[#111827]">
              {sanPham.tenHang}
            </div>
            <div className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-semibold text-[#084824]">
              <CheckCircle2 className="h-3 w-3 text-[#16A34A]" strokeWidth={1.75} />
              <span>Đã mua hàng</span>
            </div>
          </div>
        </div>

        <form onSubmit={(e) => void xuLySubmit(e)} className="mt-5 space-y-4">
          <div>
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
              Mức độ hài lòng
            </span>
            <StarRatingInput
              value={soSao}
              onChange={setSoSao}
              disabled={guiDanhGiaMut.isPending}
              size="lg"
            />
          </div>

          <div>
            <label
              htmlFor="modal-noi-dung-danh-gia"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#4B5563]"
            >
              Nhận xét chi tiết (tùy chọn)
            </label>
            <textarea
              id="modal-noi-dung-danh-gia"
              rows={4}
              maxLength={1000}
              value={noiDung}
              onChange={(e) => setNoiDung(e.target.value)}
              placeholder="Chia sẻ trải nghiệm về chất lượng sản phẩm, hạn sử dụng, đóng gói..."
              className="w-full resize-none rounded-2xl border border-[#E5E7EB] bg-[#F6F7F8] p-3 text-sm text-[#111827] focus:border-[#084824] focus:bg-white focus:outline-none"
            />
            <div className="mt-1 flex justify-between text-[11px] text-[#6B7280]">
              <span>Tối thiểu 5 ký tự nếu có nhập</span>
              <span className="tabular-nums">{noiDung.length}/1000</span>
            </div>
          </div>

          {loi && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-[#DC2626]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>{loi}</span>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#E5E7EB] bg-white px-5 py-2.5 text-xs font-bold text-[#4B5563] hover:bg-[#F6F7F8]"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={guiDanhGiaMut.isPending}
              className="rounded-full bg-[#084824] px-6 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#06361B] disabled:opacity-60"
            >
              {guiDanhGiaMut.isPending ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

