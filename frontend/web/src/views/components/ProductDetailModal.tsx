import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  CalendarClock,
  CheckCircle2,
  MessageSquareText,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tag,
  X,
} from 'lucide-react';
import { tinhDoRongOInputSoLuong, type DonViSanPhamStorefront } from '@sieuthi/shared';
import {
  dinhDangNgayGioVn,
  dinhDangNgayVn,
  dinhDangSoLuong,
  dinhDangTienVnd,
} from '../../models/dinhDang';
import { useDieuHuongWeb } from '../../viewmodels/useDieuHuongWeb';
import {
  tinhSoLuongToiDaChoDonVi,
  useGioHangWebStore,
} from '../../viewmodels/useGioHangWebStore';
import {
  useChiTietSanPhamQuery,
  useDanhGiaSanPhamQuery,
  useDuDieuKienDanhGiaQuery,
  useGuiDanhGiaMutation,
  useThongTinCuaHangQuery,
} from '../../viewmodels/useStorefrontQueries';
import { ProductImageWeb } from './ProductImageWeb';
import { StarRatingDisplay, StarRatingInput } from './StarRatingInput';

export const ProductDetailModal: React.FC = () => {
  const sanPhamId = useGioHangWebStore((s) => s.sanPhamDangXemId);
  const moChiTietSanPham = useGioHangWebStore((s) => s.moChiTietSanPham);
  const dongGioHang = useGioHangWebStore((s) => s.dongGioHang);
  const themVaoGio = useGioHangWebStore((s) => s.themVaoGio);
  const nguoiNhanLuu = useGioHangWebStore((s) => s.nguoiNhanLuu);
  const donGanDay = useGioHangWebStore((s) => s.donGanDay);
  const hienThongBao = useGioHangWebStore((s) => s.hienThongBao);
  const { dieuHuong } = useDieuHuongWeb();

  const { data: sanPham, isLoading, isError } = useChiTietSanPhamQuery(sanPhamId);
  const { data: cuaHang } = useThongTinCuaHangQuery();

  const [locSao, setLocSao] = useState<number | undefined>(undefined);
  const [sdtKiemTra, setSdtKiemTra] = useState<string>('');
  const [sdtDaXacNhan, setSdtDaXacNhan] = useState<string>('');
  const [donChonId, setDonChonId] = useState<string>('');
  const [soSaoGui, setSoSaoGui] = useState<number>(5);
  const [noiDungGui, setNoiDungGui] = useState<string>('');
  const [loiGuiDanhGia, setLoiGuiDanhGia] = useState<string | null>(null);

  const sdtMacDinh = nguoiNhanLuu.soDienThoai || donGanDay[0]?.soDienThoai || '';

  useEffect(() => {
    if (sanPhamId) {
      setLocSao(undefined);
      setSdtKiemTra(sdtMacDinh);
      setSdtDaXacNhan(sdtMacDinh);
      setSoSaoGui(5);
      setNoiDungGui('');
      setLoiGuiDanhGia(null);
      setDonChonId('');
    }
  }, [sanPhamId, sdtMacDinh]);

  const { data: duLieuDanhGia, isLoading: dangTaiDanhGia } = useDanhGiaSanPhamQuery(
    sanPhamId,
    { soSao: locSao, page: 1, limit: 10 },
  );
  const { data: duDieuKienData, isFetching: dangKiemTraDieuKien } = useDuDieuKienDanhGiaQuery(
    sanPhamId,
    sdtDaXacNhan,
  );
  const guiDanhGiaMut = useGuiDanhGiaMutation();

  useEffect(() => {
    if (duDieuKienData?.danhSachDon?.length && !donChonId) {
      setDonChonId(duDieuKienData.danhSachDon[0].donHangOnlineId);
    }
  }, [duDieuKienData, donChonId]);

  const donViMacDinh = useMemo<DonViSanPhamStorefront | undefined>(() => {
    if (!sanPham) return undefined;
    return (
      sanPham.donViList.find((dv) => dv.laCoSo && dv.conHang) ||
      sanPham.donViList.find((dv) => dv.conHang) ||
      sanPham.donViList[0]
    );
  }, [sanPham]);

  const [donViId, setDonViId] = useState<string>('');
  const [soLuongChon, setSoLuongChon] = useState<number>(1);

  useEffect(() => {
    if (donViMacDinh) {
      setDonViId(donViMacDinh.id);
      setSoLuongChon(1);
    }
  }, [donViMacDinh, sanPhamId]);

  useEffect(() => {
    if (!sanPhamId) return;
    const xuLyEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') moChiTietSanPham(null);
    };
    window.addEventListener('keydown', xuLyEsc);
    return () => window.removeEventListener('keydown', xuLyEsc);
  }, [sanPhamId, moChiTietSanPham]);

  if (!sanPhamId) return null;

  const donViDangChon =
    sanPham?.donViList.find((d) => d.id === donViId) || donViMacDinh;

  const toiDaCoTheThemMoi = (() => {
    if (!sanPham || !donViDangChon) return 0;
    const tongToiDaDonVi = tinhSoLuongToiDaChoDonVi({
      danhSachGio: dongGioHang,
      hangHoaId: sanPham.id,
      donViId: donViDangChon.id,
      heSoQuyDoi: donViDangChon.heSoQuyDoi,
      tonKhaDungCoSo: sanPham.tonKhaDungCoSo,
      loaiHang: sanPham.loaiHang,
    });
    const hienCoTrongGio =
      dongGioHang.find(
        (d) => d.hangHoaId === sanPham.id && d.donViId === donViDangChon.id,
      )?.soLuong ?? 0;
    return Math.max(0, tongToiDaDonVi - hienCoTrongGio);
  })();

  const soTienMoiDiem = cuaHang?.soTienMoiDiem || 10000;
  const thanhTienTam = donViDangChon ? Math.round(donViDangChon.giaSauKhuyenMai * soLuongChon) : 0;
  const diemDuKien = soTienMoiDiem > 0 ? Math.floor(thanhTienTam / soTienMoiDiem) : 0;

  const xuLyThemVaoGio = (muaNgay: boolean) => {
    if (!sanPham || !donViDangChon) return;
    const kq = themVaoGio(sanPham, donViDangChon, soLuongChon, false);
    if (kq.thanhCong) {
      moChiTietSanPham(null);
      if (muaNgay) {
        dieuHuong('thanh-toan');
      }
    }
  };

  const xuLyGuiDanhGiaTrongModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sanPham || !donChonId) return;
    setLoiGuiDanhGia(null);
    const noiDungSach = noiDungGui.trim();
    if (noiDungSach.length > 0 && noiDungSach.length < 5) {
      setLoiGuiDanhGia('Nội dung nhận xét cần tối thiểu 5 ký tự (hoặc để trống nếu chỉ chọn số sao).');
      return;
    }
    try {
      await guiDanhGiaMut.mutateAsync({
        donHangOnlineId: donChonId,
        hangHoaId: sanPham.id,
        soDienThoai: sdtDaXacNhan,
        soSao: soSaoGui,
        noiDung: noiDungSach || undefined,
      });
      setNoiDungGui('');
      setSoSaoGui(5);
      setDonChonId('');
      hienThongBao('thanh_cong', 'Cảm ơn bạn đã gửi đánh giá sản phẩm!');
    } catch (err) {
      setLoiGuiDanhGia(
        err instanceof Error ? err.message : 'Không thể gửi đánh giá. Vui lòng thử lại.',
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chi tiết sản phẩm"
      className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/55 p-3 backdrop-blur-xs sm:p-6"
      onClick={() => moChiTietSanPham(null)}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => moChiTietSanPham(null)}
          aria-label="Đóng chi tiết sản phẩm"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#111827] transition hover:bg-[#F6F7F8]"
        >
          <X className="h-5 w-5" strokeWidth={1.75} />
        </button>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="aspect-square animate-pulse rounded-2xl bg-gray-100 md:col-span-5" />
            <div className="space-y-4 md:col-span-7">
              <div className="h-5 w-32 animate-pulse rounded bg-gray-100" />
              <div className="h-8 w-3/4 animate-pulse rounded bg-gray-100" />
              <div className="h-12 w-48 animate-pulse rounded-xl bg-gray-100" />
              <div className="h-24 w-full animate-pulse rounded-2xl bg-gray-100" />
            </div>
          </div>
        ) : isError || !sanPham || !donViDangChon ? (
          <div className="py-12 text-center">
            <p className="text-base font-bold text-[#111827]">
              Không thể tải thông tin sản phẩm này
            </p>
            <p className="mt-1 text-sm text-[#6B7280]">
              Sản phẩm có thể vừa tạm ngưng bán trực tuyến hoặc kết nối bị gián đoạn.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:gap-8">
            {/* Cột trái: Ảnh sản phẩm 3 lớp */}
            <div className="md:col-span-5">
              <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F6F7F8]">
                <ProductImageWeb
                  hinhAnh={sanPham.hinhAnh}
                  hinhAnhMacDinhNhom={sanPham.hinhAnhMacDinhNhom}
                  maNhom={sanPham.maNhom}
                  tenNhom={sanPham.tenNhom}
                  alt={sanPham.tenHang}
                  className="h-full w-full"
                />
                {donViDangChon.tienGiamMoiDonVi > 0 && (
                  <span className="tabular-nums absolute left-3 top-3 rounded-full bg-[#DC2626] px-3 py-1 text-xs font-extrabold text-white shadow">
                    Tiết kiệm {dinhDangTienVnd(donViDangChon.tienGiamMoiDonVi)}/{donViDangChon.tenDv}
                  </span>
                )}
              </div>

              {/* Thẻ cam kết chất lượng thật từ hệ thống FEFO */}
              <div className="mt-4 rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 text-xs text-[#084824]">
                <div className="flex items-center gap-2 font-bold">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#649C1C]" strokeWidth={1.75} />
                  <span>Đảm bảo xuất kho chuẩn FEFO</span>
                </div>
                <p className="mt-1 leading-relaxed text-[#374151]">
                  Hệ thống tự động chọn lô còn hạn sử dụng tốt nhất và khóa tồn ngay khi bạn đặt
                  đơn.
                </p>
              </div>
            </div>

            {/* Cột phải: Thông tin, Chọn UOM, Giá & Hành động */}
            <div className="flex flex-col justify-between md:col-span-7">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-[#F0FDF4] px-3 py-1 font-bold text-[#084824] ring-1 ring-[#BBF7D0]">
                    {sanPham.tenNhom}
                  </span>
                  <span className="tabular-nums text-[#6B7280]">Mã SKU: {sanPham.maHang}</span>
                  {sanPham.trangThaiTon === 'CON_HANG' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-[#16A34A]">
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Còn hàng
                    </span>
                  )}
                  {sanPham.trangThaiTon === 'SAP_HET' && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-[#D97706]">
                      Sắp hết hàng
                    </span>
                  )}
                  {sanPham.trangThaiTon === 'HET_HANG' && (
                    <span className="rounded-full bg-red-100 px-2.5 py-0.5 font-semibold text-[#DC2626]">
                      Tạm hết hàng
                    </span>
                  )}
                </div>

                <h2 className="mt-3 pr-8 text-xl font-extrabold leading-snug text-[#111827] sm:text-2xl">
                  {sanPham.tenHang}
                </h2>
                <div className="mt-2 flex items-center gap-2 text-xs text-[#6B7280]">
                  {sanPham.soLuotDanhGia > 0 && sanPham.diemTrungBinh != null ? (
                    <StarRatingDisplay
                      diem={sanPham.diemTrungBinh}
                      soLuot={sanPham.soLuotDanhGia}
                      size="sm"
                    />
                  ) : (
                    <span>Chưa có đánh giá nào</span>
                  )}
                </div>

                {/* Khối giá bán theo đơn vị đang chọn */}
                <div className="mt-4 rounded-2xl border border-[#E5E7EB] bg-[#F6F7F8] p-4">
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="tabular-nums text-2xl font-extrabold text-[#084824] sm:text-3xl">
                      {dinhDangTienVnd(donViDangChon.giaSauKhuyenMai)}
                    </span>
                    <span className="text-sm font-medium text-[#6B7280]">
                      / {donViDangChon.tenDv}
                    </span>
                    {donViDangChon.tienGiamMoiDonVi > 0 && (
                      <span className="tabular-nums text-sm text-[#6B7280] line-through">
                        {dinhDangTienVnd(donViDangChon.giaBanGoc)}
                      </span>
                    )}
                  </div>

                  {donViDangChon.tenKhuyenMai && (
                    <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#084824] ring-1 ring-[#BBF7D0]">
                      <Tag className="h-3.5 w-3.5 text-[#649C1C]" strokeWidth={1.75} />
                      <span>Ưu đãi đang áp dụng: {donViDangChon.tenKhuyenMai}</span>
                    </div>
                  )}

                  {diemDuKien > 0 && (
                    <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#4B5563]">
                      <Award className="h-4 w-4 text-[#649C1C]" strokeWidth={1.75} />
                      <span>
                        Tích lũy dự kiến{' '}
                        <strong className="tabular-nums font-bold text-[#084824]">
                          +{diemDuKien} điểm KeyClub
                        </strong>{' '}
                        theo số điện thoại nhận hàng
                      </span>
                    </div>
                  )}
                </div>

                {/* Chọn Đơn vị tính (UOM) */}
                <div className="mt-5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                    Chọn quy cách / Đơn vị tính
                  </label>
                  <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {sanPham.donViList.map((dv) => {
                      const dangChon = dv.id === donViDangChon.id;
                      const hetQuyDoi = !dv.conHang;
                      return (
                        <button
                          key={dv.id}
                          type="button"
                          disabled={hetQuyDoi}
                          onClick={() => {
                            setDonViId(dv.id);
                            setSoLuongChon(1);
                          }}
                          className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                            dangChon
                              ? 'border-[#084824] bg-[#F0FDF4] ring-2 ring-[#084824]/15'
                              : hetQuyDoi
                                ? 'cursor-not-allowed border-gray-200 bg-gray-50 opacity-60'
                                : 'border-[#E5E7EB] bg-white hover:border-[#BBF7D0]'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-1">
                            <span className="text-sm font-bold text-[#111827]">{dv.tenDv}</span>
                            {dv.heSoQuyDoi > 1 && (
                              <span className="tabular-nums rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#084824] ring-1 ring-[#BBF7D0]">
                                x{dv.heSoQuyDoi} {sanPham.donViCoSo}
                              </span>
                            )}
                          </div>
                          <span className="tabular-nums mt-1 text-sm font-extrabold text-[#084824]">
                            {dinhDangTienVnd(dv.giaSauKhuyenMai)}
                          </span>
                          <span className="mt-0.5 text-[11px] text-[#6B7280]">
                            {hetQuyDoi
                              ? 'Tạm hết quy cách này'
                              : sanPham.trangThaiTon === 'SAP_HET' || sanPham.tonKhaDungCoSo <= 10
                                ? 'Sắp hết hàng'
                                : 'Còn hàng'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hạn sử dụng lô xuất gần nhất (FEFO) — không lộ số lượng tồn nội bộ */}
                {sanPham.hanSuDungGanNhat && (
                  <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[#4B5563]">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock className="h-4 w-4 text-[#649C1C]" strokeWidth={1.75} />
                      <span>
                        HSD lô xuất gần nhất:{' '}
                        <strong className="font-bold text-[#111827]">
                          {dinhDangNgayVn(sanPham.hanSuDungGanNhat)}
                        </strong>
                      </span>
                    </span>
                  </div>
                )}
              </div>

              {/* Bộ chọn số lượng & 2 nút CTA */}
              <div className="mt-6 border-t border-[#E5E7EB] pt-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="block text-xs font-semibold text-[#6B7280]">Số lượng đặt</span>
                    <div className="mt-1.5 inline-flex items-center rounded-full border border-[#E5E7EB] bg-[#F6F7F8] p-1">
                      <button
                        type="button"
                        disabled={soLuongChon <= 1 || toiDaCoTheThemMoi <= 0}
                        onClick={() => setSoLuongChon((v) => Math.max(1, v - 1))}
                        aria-label="Giảm số lượng"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#111827] shadow-xs transition hover:bg-[#F0FDF4] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Minus className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={Math.max(1, toiDaCoTheThemMoi)}
                        value={soLuongChon}
                        onChange={(e) => {
                          const val = Math.floor(Number(e.target.value) || 1);
                          setSoLuongChon(Math.max(1, Math.min(Math.max(1, toiDaCoTheThemMoi), val)));
                        }}
                        aria-label="Số lượng"
                        style={{
                          width: tinhDoRongOInputSoLuong(soLuongChon, {
                            toiThieuCh: 4.8,
                            demThemCh: 2.4,
                          }),
                        }}
                        className="tabular-nums bg-transparent px-2 text-center text-sm font-bold text-[#111827] focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        disabled={soLuongChon >= toiDaCoTheThemMoi || toiDaCoTheThemMoi <= 0}
                        onClick={() =>
                          setSoLuongChon((v) => Math.min(toiDaCoTheThemMoi, v + 1))
                        }
                        aria-label="Tăng số lượng"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#111827] shadow-xs transition hover:bg-[#F0FDF4] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Plus className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>
                    {toiDaCoTheThemMoi > 0 && soLuongChon >= toiDaCoTheThemMoi && (
                      <p className="mt-1.5 text-[11px] font-semibold text-[#D97706]">
                        Sản phẩm này hiện chỉ còn tối đa {dinhDangSoLuong(toiDaCoTheThemMoi)}{' '}
                        {donViDangChon.tenDv}
                      </p>
                    )}
                  </div>

                  <div className="text-right">
                    <span className="text-xs text-[#6B7280]">Tạm tính mục này</span>
                    <div className="tabular-nums text-xl font-extrabold text-[#084824]">
                      {dinhDangTienVnd(thanhTienTam)}
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={toiDaCoTheThemMoi <= 0}
                    onClick={() => xuLyThemVaoGio(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#084824] bg-white px-5 py-3 text-sm font-bold text-[#084824] transition hover:bg-[#F0FDF4] disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-400"
                  >
                    <ShoppingBag className="h-4 w-4" strokeWidth={1.75} />
                    <span>
                      {toiDaCoTheThemMoi <= 0 ? 'Đã đạt tối đa tồn kho' : 'Thêm vào giỏ hàng'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={toiDaCoTheThemMoi <= 0}
                    onClick={() => xuLyThemVaoGio(true)}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#084824] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#06361B] disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400"
                  >
                    <span>Mua ngay</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Khu vực Đánh giá từ khách hàng đã mua */}
            <div className="border-t border-[#E5E7EB] pt-6 md:col-span-12">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-base font-extrabold text-[#111827] sm:text-lg">
                  <MessageSquareText className="h-5 w-5 text-[#084824]" strokeWidth={1.75} />
                  <span>Đánh giá từ khách hàng đã mua</span>
                </h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] px-2.5 py-1 text-[11px] font-bold text-[#084824] ring-1 ring-[#BBF7D0]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" strokeWidth={1.75} />
                  <span>Chỉ khách hoàn thành đơn Online mới được đánh giá</span>
                </span>
              </div>

              {/* Tổng quan điểm sao & phân bổ 1-5 sao */}
              <div className="mt-4 grid grid-cols-1 gap-4 rounded-2xl border border-[#E5E7EB] bg-[#F6F7F8] p-4 sm:grid-cols-12 sm:p-5">
                <div className="flex flex-col items-center justify-center sm:col-span-4 sm:border-r sm:border-[#E5E7EB] sm:pr-4">
                  <div className="tabular-nums text-4xl font-extrabold text-[#084824]">
                    {duLieuDanhGia?.diemTrungBinh != null
                      ? duLieuDanhGia.diemTrungBinh.toFixed(1)
                      : '—'}
                  </div>
                  <div className="mt-1 flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-4 w-4 ${
                          duLieuDanhGia?.diemTrungBinh != null &&
                          s <= Math.round(duLieuDanhGia.diemTrungBinh)
                            ? 'fill-[#F59E0B] text-[#F59E0B]'
                            : 'text-[#D1D5DB]'
                        }`}
                        strokeWidth={1.75}
                      />
                    ))}
                  </div>
                  <div className="tabular-nums mt-1 text-xs font-medium text-[#6B7280]">
                    {duLieuDanhGia?.tongLuot ?? 0} lượt đánh giá
                  </div>
                </div>

                <div className="space-y-1.5 sm:col-span-8">
                  {[5, 4, 3, 2, 1].map((sao) => {
                    const count = duLieuDanhGia?.phanBoSao?.[sao as 1 | 2 | 3 | 4 | 5] ?? 0;
                    const tong = duLieuDanhGia?.tongLuot ?? 0;
                    const phanTram = tong > 0 ? Math.round((count * 100) / tong) : 0;
                    return (
                      <button
                        key={sao}
                        type="button"
                        onClick={() => setLocSao(locSao === sao ? undefined : sao)}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-0.5 text-xs transition ${
                          locSao === sao ? 'bg-[#F0FDF4] ring-1 ring-[#084824]/30' : 'hover:bg-white'
                        }`}
                      >
                        <span className="tabular-nums flex w-10 shrink-0 items-center gap-0.5 font-bold text-[#374151]">
                          {sao}
                          <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E5E7EB]">
                          <div
                            className="h-full rounded-full bg-[#F59E0B] transition-all"
                            style={{ width: `${phanTram}%` }}
                          />
                        </div>
                        <span className="tabular-nums w-8 text-right font-semibold text-[#6B7280]">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Kiểm tra quyền đánh giá & Form (chỉ hiển thị khi đủ điều kiện) */}
              <div className="mt-4 rounded-2xl border border-[#E5E7EB] bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#111827]">
                    Bạn đã mua sản phẩm này trên KeyMart Online?
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="tel"
                      value={sdtKiemTra}
                      onChange={(e) => setSdtKiemTra(e.target.value)}
                      placeholder="Nhập SĐT đặt hàng..."
                      aria-label="Số điện thoại kiểm tra quyền đánh giá"
                      className="tabular-nums h-9 w-44 rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] px-3 text-xs font-medium text-[#111827] focus:border-[#084824] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setDonChonId('');
                        setSdtDaXacNhan(sdtKiemTra.trim());
                      }}
                      className="h-9 rounded-xl bg-[#084824] px-3.5 text-xs font-bold text-white transition hover:bg-[#06361B]"
                    >
                      {dangKiemTraDieuKien ? '...' : 'Kiểm tra'}
                    </button>
                  </div>
                </div>

                {duDieuKienData?.duDieuKien ? (
                  <form
                    onSubmit={(e) => void xuLyGuiDanhGiaTrongModal(e)}
                    className="mt-4 space-y-3 border-t border-[#F3F4F6] pt-4"
                  >
                    {duDieuKienData.danhSachDon.length > 1 && (
                      <div>
                        <label
                          htmlFor="chon-don-danh-gia"
                          className="mb-1 block text-xs font-semibold text-[#4B5563]"
                        >
                          Chọn đơn hàng đã hoàn thành
                        </label>
                        <select
                          id="chon-don-danh-gia"
                          value={donChonId}
                          onChange={(e) => setDonChonId(e.target.value)}
                          className="h-9 w-full max-w-xs rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] px-3 text-xs font-semibold text-[#111827]"
                        >
                          {duDieuKienData.danhSachDon.map((d) => (
                            <option key={d.donHangOnlineId} value={d.donHangOnlineId}>
                              Đơn #{d.maDon}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <StarRatingInput
                      value={soSaoGui}
                      onChange={setSoSaoGui}
                      disabled={guiDanhGiaMut.isPending}
                    />

                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={noiDungGui}
                      onChange={(e) => setNoiDungGui(e.target.value)}
                      placeholder="Chia sẻ cảm nhận về chất lượng sản phẩm (tùy chọn, tối thiểu 5 ký tự nếu nhập)..."
                      className="w-full resize-none rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] p-3 text-xs text-[#111827] focus:border-[#084824] focus:bg-white focus:outline-none"
                    />

                    {loiGuiDanhGia && (
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#DC2626]">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{loiGuiDanhGia}</span>
                      </div>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={guiDanhGiaMut.isPending || !donChonId}
                        className="rounded-full bg-[#084824] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#06361B] disabled:opacity-60"
                      >
                        {guiDanhGiaMut.isPending ? 'Đang gửi...' : 'Gửi đánh giá'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="mt-2.5 text-xs text-[#6B7280]">
                    {sdtDaXacNhan
                      ? 'Số điện thoại này hiện chưa có đơn hàng Online hoàn thành nào chứa sản phẩm này (hoặc bạn đã đánh giá rồi).'
                      : 'Chỉ khách hàng đã mua và hoàn thành đơn hàng Online mới có thể gửi đánh giá. Bạn cũng có thể đánh giá nhanh trong trang Theo dõi đơn hàng.'}
                  </p>
                )}
              </div>

              {/* Bộ lọc số sao */}
              <div className="mt-4 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setLocSao(undefined)}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    locSao === undefined
                      ? 'bg-[#084824] text-white'
                      : 'bg-[#F6F7F8] text-[#4B5563] hover:bg-[#F0FDF4]'
                  }`}
                >
                  Tất cả ({duLieuDanhGia?.tongLuot ?? 0})
                </button>
                {[5, 4, 3, 2, 1].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setLocSao(s)}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      locSao === s
                        ? 'bg-[#084824] text-white'
                        : 'bg-[#F6F7F8] text-[#4B5563] hover:bg-[#F0FDF4]'
                    }`}
                  >
                    {s} ★
                  </button>
                ))}
              </div>

              {/* Danh sách đánh giá */}
              <div className="mt-4 space-y-3">
                {dangTaiDanhGia ? (
                  <div className="h-20 animate-pulse rounded-2xl bg-gray-100" />
                ) : !duLieuDanhGia?.items?.length ? (
                  <div className="rounded-2xl border border-dashed border-[#E5E7EB] py-8 text-center text-xs text-[#6B7280]">
                    {locSao
                      ? `Chưa có đánh giá ${locSao} sao nào cho sản phẩm này.`
                      : 'Chưa có đánh giá nào. Hãy là người đầu tiên chia sẻ trải nghiệm sau khi nhận hàng!'}
                  </div>
                ) : (
                  duLieuDanhGia.items.map((dg) => (
                    <div
                      key={dg.id}
                      className="rounded-2xl border border-[#E5E7EB] bg-white p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#111827]">
                            {dg.tenKhachHang}
                          </span>
                          <span className="tabular-nums text-[11px] text-[#6B7280]">
                            ({dg.soDienThoaiAn})
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] px-2 py-0.5 text-[10px] font-bold text-[#16A34A]">
                            <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                            Đã mua hàng
                          </span>
                        </div>
                        <span className="tabular-nums text-[11px] text-[#6B7280]">
                          {dinhDangNgayGioVn(dg.taoLuc)}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= dg.soSao
                                ? 'fill-[#F59E0B] text-[#F59E0B]'
                                : 'text-[#D1D5DB]'
                            }`}
                          />
                        ))}
                      </div>

                      {dg.noiDung && (
                        <p className="mt-2 text-xs leading-relaxed text-[#374151]">
                          {dg.noiDung}
                        </p>
                      )}

                      {dg.phanHoiCuaHang && (
                        <div className="mt-3 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs">
                          <div className="font-bold text-[#084824]">
                            Phản hồi từ KeyMart
                          </div>
                          <p className="mt-1 text-[#374151]">{dg.phanHoiCuaHang}</p>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

