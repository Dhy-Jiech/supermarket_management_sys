import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Filter,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useDieuHuongWeb } from '../../viewmodels/useDieuHuongWeb';
import {
  useDanhMucStorefrontQuery,
  useSanPhamStorefrontQuery,
} from '../../viewmodels/useStorefrontQueries';
import { ProductCard } from '../components/ProductCard';

const MUC_KHOANG_GIA: Array<{ nhan: string; giaTu?: number; giaDen?: number }> = [
  { nhan: 'Tất cả mức giá' },
  { nhan: 'Dưới 30.000 đ', giaDen: 30000 },
  { nhan: '30.000 đ – 100.000 đ', giaTu: 30000, giaDen: 100000 },
  { nhan: '100.000 đ – 250.000 đ', giaTu: 100000, giaDen: 250000 },
  { nhan: 'Trên 250.000 đ', giaTu: 250000 },
];

export const CatalogPage: React.FC = () => {
  const { thamSo, dieuHuong } = useDieuHuongWeb();
  const { data: danhMucList = [] } = useDanhMucStorefrontQuery();

  const [nhomHangId, setNhomHangId] = useState<string>(thamSo.nhomHangId || '');
  const [chiKhuyenMai, setChiKhuyenMai] = useState<boolean>(Boolean(thamSo.chiKhuyenMai));
  const [chiConHang, setChiConHang] = useState<boolean>(false);
  const [chiSoKhoangGia, setChiSoKhoangGia] = useState<number>(0);
  const [sapXep, setSapXep] = useState<'MOI_NHAT' | 'GIA_TANG' | 'GIA_GIAM' | 'TEN_AZ'>('MOI_NHAT');
  const [page, setPage] = useState<number>(1);
  const [moBoLocMobile, setMoBoLocMobile] = useState(false);

  useEffect(() => {
    setNhomHangId(thamSo.nhomHangId || '');
    setChiKhuyenMai(Boolean(thamSo.chiKhuyenMai));
    setPage(1);
  }, [thamSo.nhomHangId, thamSo.chiKhuyenMai, thamSo.tuKhoa]);

  const khoangGia = MUC_KHOANG_GIA[chiSoKhoangGia] || MUC_KHOANG_GIA[0];
  const limit = 16;

  const {
    data: ketQua,
    isLoading,
    isError,
    error,
    refetch,
  } = useSanPhamStorefrontQuery({
    tuKhoa: thamSo.tuKhoa,
    nhomHangId: nhomHangId || undefined,
    chiKhuyenMai: chiKhuyenMai || undefined,
    chiConHang: chiConHang || undefined,
    giaTu: khoangGia.giaTu,
    giaDen: khoangGia.giaDen,
    sapXep,
    page,
    limit,
  });

  const sanPhamList = ketQua?.items ?? [];
  const tongSoTrang = Math.max(1, Math.ceil((ketQua?.total ?? 0) / limit));

  const xoaTatCaBoLoc = () => {
    setNhomHangId('');
    setChiKhuyenMai(false);
    setChiConHang(false);
    setChiSoKhoangGia(0);
    setSapXep('MOI_NHAT');
    setPage(1);
    dieuHuong('san-pham', {});
  };

  const danhMucDangChon = danhMucList.find((d) => d.id === nhomHangId);

  const NoiDungBoLoc = (
    <div className="space-y-6">
      {/* Trạng thái nhanh */}
      <div>
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#084824]">
          Tiêu chí nhanh
        </h3>
        <div className="mt-3 space-y-2.5">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[#111827]">
            <input
              type="checkbox"
              checked={chiKhuyenMai}
              onChange={(e) => {
                setChiKhuyenMai(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-gray-300 accent-[#084824]"
            />
            <span>Đang có khuyến mãi</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[#111827]">
            <input
              type="checkbox"
              checked={chiConHang}
              onChange={(e) => {
                setChiConHang(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-gray-300 accent-[#084824]"
            />
            <span>Chỉ hiện hàng còn tồn</span>
          </label>
        </div>
      </div>

      {/* Nhóm hàng */}
      <div className="border-t border-[#F3F4F6] pt-5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#084824]">
          Danh mục sản phẩm
        </h3>
        <div className="mt-3 space-y-1.5">
          <button
            type="button"
            onClick={() => {
              setNhomHangId('');
              setPage(1);
            }}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
              nhomHangId === ''
                ? 'bg-[#F0FDF4] text-[#084824] ring-1 ring-[#BBF7D0]'
                : 'text-[#4B5563] hover:bg-[#F6F7F8]'
            }`}
          >
            <span>Tất cả ngành hàng</span>
          </button>
          {danhMucList.map((dm) => (
            <button
              key={dm.id}
              type="button"
              onClick={() => {
                setNhomHangId(dm.id);
                setPage(1);
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
                nhomHangId === dm.id
                  ? 'bg-[#F0FDF4] text-[#084824] ring-1 ring-[#BBF7D0]'
                  : 'text-[#4B5563] hover:bg-[#F6F7F8]'
              }`}
            >
              <span className="truncate">{dm.tenNhom}</span>
              <span className="tabular-nums rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-[#6B7280]">
                {dm.soSanPhamOnline}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Khoảng giá */}
      <div className="border-t border-[#F3F4F6] pt-5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#084824]">
          Khoảng giá bán
        </h3>
        <div className="mt-3 space-y-2">
          {MUC_KHOANG_GIA.map((muc, idx) => (
            <label
              key={muc.nhan}
              className="flex cursor-pointer items-center gap-2.5 text-sm text-[#374151]"
            >
              <input
                type="radio"
                name="khoang-gia"
                checked={chiSoKhoangGia === idx}
                onChange={() => {
                  setChiSoKhoangGia(idx);
                  setPage(1);
                }}
                className="h-4 w-4 accent-[#084824]"
              />
              <span>{muc.nhan}</span>
            </label>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={xoaTatCaBoLoc}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] py-2.5 text-xs font-bold text-[#4B5563] transition hover:bg-gray-200/70 hover:text-[#111827]"
      >
        <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
        <span>Đặt lại bộ lọc</span>
      </button>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Tiêu đề & Thanh công cụ trên cùng */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-bento sm:flex-row sm:items-center sm:p-6">
        <div>
          <div className="text-xs font-medium text-[#6B7280]">
            <button
              type="button"
              onClick={() => dieuHuong('trang-chu')}
              className="hover:text-[#084824]"
            >
              Trang chủ
            </button>{' '}
            /{' '}
            <span className="font-semibold text-[#111827]">
              {danhMucDangChon ? danhMucDangChon.tenNhom : 'Tất cả sản phẩm'}
            </span>
          </div>

          <h1 className="mt-1 text-xl font-extrabold text-[#111827] sm:text-2xl">
            {thamSo.tuKhoa
              ? `Kết quả tìm kiếm cho "${thamSo.tuKhoa}"`
              : danhMucDangChon
                ? danhMucDangChon.tenNhom
                : 'Kệ hàng trực tuyến KeyMart'}
          </h1>
          <p className="tabular-nums mt-0.5 text-xs text-[#6B7280]">
            Tìm thấy <strong className="font-bold text-[#084824]">{ketQua?.total ?? 0}</strong> mặt
            hàng đang mở bán online
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMoBoLocMobile(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] px-3.5 py-2 text-xs font-bold text-[#111827] lg:hidden"
          >
            <Filter className="h-4 w-4 text-[#084824]" strokeWidth={1.75} />
            <span>Bộ lọc</span>
          </button>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#6B7280]" strokeWidth={1.75} />
            <label htmlFor="sap-xep-sp" className="text-xs font-semibold text-[#6B7280]">
              Sắp xếp:
            </label>
            <select
              id="sap-xep-sp"
              value={sapXep}
              onChange={(e) => {
                setSapXep(e.target.value as typeof sapXep);
                setPage(1);
              }}
              className="rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] px-3 py-2 text-xs font-bold text-[#111827] focus:border-[#084824] focus:bg-white focus:outline-none"
            >
              <option value="MOI_NHAT">Phổ biến &amp; Mới nhất</option>
              <option value="GIA_TANG">Giá thấp đến cao</option>
              <option value="GIA_GIAM">Giá cao đến thấp</option>
              <option value="TEN_AZ">Tên sản phẩm A → Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Bố cục 12 cột: 3 cột Sidebar lọc + 9 cột Lưới sản phẩm */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-32 rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-bento">
            {NoiDungBoLoc}
          </div>
        </aside>

        <div className="lg:col-span-9">
          {/* Chip lọc đang kích hoạt */}
          {(thamSo.tuKhoa || nhomHangId || chiKhuyenMai || chiConHang || chiSoKhoangGia > 0) && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {thamSo.tuKhoa && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0FDF4] px-3 py-1 text-xs font-bold text-[#084824] ring-1 ring-[#BBF7D0]">
                  Từ khóa: {thamSo.tuKhoa}
                  <button
                    type="button"
                    onClick={() => dieuHuong('san-pham', { ...thamSo, tuKhoa: undefined })}
                    aria-label="Xóa từ khóa"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                </span>
              )}
              {chiKhuyenMai && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0FDF4] px-3 py-1 text-xs font-bold text-[#084824] ring-1 ring-[#BBF7D0]">
                  Đang khuyến mãi
                  <button
                    type="button"
                    onClick={() => setChiKhuyenMai(false)}
                    aria-label="Bỏ lọc khuyến mãi"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                </span>
              )}
            </div>
          )}

          {isLoading ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx} className="h-80 animate-pulse rounded-2xl bg-white" />
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-3xl border border-red-200 bg-red-50/70 p-10 text-center shadow-bento">
              <AlertTriangle className="mx-auto h-8 w-8 text-[#DC2626]" strokeWidth={1.75} />
              <h2 className="mt-3 text-base font-extrabold text-[#DC2626]">
                Không thể tải danh sách sản phẩm
              </h2>
              <p className="mt-1 text-xs text-red-700">
                {error instanceof Error ? error.message : 'Lỗi kết nối máy chủ KeyMart'}
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#084824] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#06361B]"
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Thử tải lại</span>
              </button>
            </div>
          ) : sanPhamList.length === 0 ? (
            <div className="rounded-3xl border border-[#E5E7EB] bg-white p-12 text-center shadow-bento">
              <h2 className="text-base font-extrabold text-[#111827]">
                Không tìm thấy sản phẩm phù hợp
              </h2>
              <p className="mt-1 text-sm text-[#6B7280]">
                Bạn hãy thử nới lỏng khoảng giá hoặc xóa bớt điều kiện lọc nhé.
              </p>
              <button
                type="button"
                onClick={xoaTatCaBoLoc}
                className="mt-4 rounded-full bg-[#084824] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#06361B]"
              >
                Xem lại tất cả sản phẩm
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3">
                {sanPhamList.map((sp) => (
                  <ProductCard key={sp.id} sanPham={sp} />
                ))}
              </div>

              {/* Phân trang */}
              {tongSoTrang > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => {
                      setPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    aria-label="Trang trước"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#111827] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <span className="tabular-nums px-4 text-sm font-bold text-[#111827]">
                    Trang {page} / {tongSoTrang}
                  </span>
                  <button
                    type="button"
                    disabled={page >= tongSoTrang}
                    onClick={() => {
                      setPage((p) => Math.min(tongSoTrang, p + 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    aria-label="Trang tiếp"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#111827] disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Ngăn kéo bộ lọc trên Mobile */}
      {moBoLocMobile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bộ lọc sản phẩm"
          className="fixed inset-0 z-50 flex justify-end bg-gray-900/50 lg:hidden"
          onClick={() => setMoBoLocMobile(false)}
        >
          <div
            className="h-full w-full max-w-xs overflow-y-auto bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <span className="text-base font-extrabold text-[#111827]">Bộ lọc sản phẩm</span>
              <button
                type="button"
                onClick={() => setMoBoLocMobile(false)}
                aria-label="Đóng bộ lọc"
                className="rounded-full p-1.5 hover:bg-gray-100"
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>
            {NoiDungBoLoc}
          </div>
        </div>
      )}
    </div>
  );
};

