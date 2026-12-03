import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Gift,
  Minus,
  Plus,
  ShoppingBag,
  Ticket,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { dinhDangSoLuong, dinhDangTienVnd } from '../../models/dinhDang';
import { useDieuHuongWeb } from '../../viewmodels/useDieuHuongWeb';
import {
  tinhSoLuongToiDaChoDonVi,
  useGioHangWebStore,
} from '../../viewmodels/useGioHangWebStore';
import {
  useKhuyenMaiStorefrontQuery,
  useTinhThuGioHangQuery,
} from '../../viewmodels/useStorefrontQueries';
import { ProductImageWeb } from './ProductImageWeb';

export const CartDrawer: React.FC = () => {
  const dangMoDrawer = useGioHangWebStore((s) => s.dangMoDrawer);
  const moGioHangDrawer = useGioHangWebStore((s) => s.moGioHangDrawer);
  const dongGioHang = useGioHangWebStore((s) => s.dongGioHang);
  const maKhuyenMai = useGioHangWebStore((s) => s.maKhuyenMai);
  const datMaKhuyenMai = useGioHangWebStore((s) => s.datMaKhuyenMai);
  const capNhatSoLuongDong = useGioHangWebStore((s) => s.capNhatSoLuongDong);
  const xoaDongGioHang = useGioHangWebStore((s) => s.xoaDongGioHang);

  const { dieuHuong } = useDieuHuongWeb();
  const { data: tinhThu, isFetching, isError: loiTinhThu, refetch: thuLaiTinhThu } =
    useTinhThuGioHangQuery();
  const { data: danhSachKm = [] } = useKhuyenMaiStorefrontQuery();

  const tamTinhGocDuPhong = dongGioHang.reduce(
    (tong, muc) => tong + Math.round(muc.donGiaGoc * muc.soLuong),
    0,
  );
  const tongSauKmDongDuPhong = dongGioHang.reduce(
    (tong, muc) => tong + Math.round(muc.giaSauKhuyenMai * muc.soLuong),
    0,
  );
  const giamDongDuPhong = Math.max(0, tamTinhGocDuPhong - tongSauKmDongDuPhong);

  const [maNhapTay, setMaNhapTay] = useState(maKhuyenMai || '');

  useEffect(() => {
    setMaNhapTay(maKhuyenMai || '');
  }, [maKhuyenMai]);

  useEffect(() => {
    if (!dangMoDrawer) return;
    const xuLyEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') moGioHangDrawer(false);
    };
    window.addEventListener('keydown', xuLyEsc);
    return () => window.removeEventListener('keydown', xuLyEsc);
  }, [dangMoDrawer, moGioHangDrawer]);

  if (!dangMoDrawer) return null;

  const voucherHoaDonList = danhSachKm.filter((km) => km.loai === 'GIAM_THEO_HOA_DON');
  const thanhTienDo = tinhThu?.tienDoKhuyenMai || tinhThu?.tienDoMienPhiGiao;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Giỏ hàng KeyMart"
      className="fixed inset-0 z-50 flex justify-end bg-gray-900/50 backdrop-blur-xs"
      onClick={() => moGioHangDrawer(false)}
    >
      <aside
        className="flex h-full w-full max-w-[460px] flex-col bg-white shadow-drawer"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Đầu Drawer */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F0FDF4] text-[#084824]">
              <ShoppingBag className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#111827]">Giỏ hàng của bạn</h2>
              <p className="tabular-nums text-xs text-[#6B7280]">
                {dongGioHang.length} mặt hàng đang chọn
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => moGioHangDrawer(false)}
            aria-label="Đóng giỏ hàng"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] text-[#4B5563] transition hover:bg-[#F6F7F8]"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Thanh tiến độ ưu đãi / miễn phí giao hàng tính động từ DB */}
        {dongGioHang.length > 0 && thanhTienDo && (
          <div className="border-b border-[#BBF7D0] bg-[#F0FDF4] px-5 py-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-bold text-[#084824]">
                {thanhTienDo.loai === 'KHUYEN_MAI_HOA_DON' ? (
                  <Gift className="h-4 w-4 shrink-0 text-[#649C1C]" strokeWidth={1.75} />
                ) : (
                  <Truck className="h-4 w-4 shrink-0 text-[#649C1C]" strokeWidth={1.75} />
                )}
                <span>
                  {thanhTienDo.daDat ? (
                    thanhTienDo.moTaLoiIch
                  ) : (
                    <>
                      Mua thêm{' '}
                      <strong className="tabular-nums text-[#084824]">
                        {dinhDangTienVnd(thanhTienDo.conThieu)}
                      </strong>{' '}
                      để {thanhTienDo.moTaLoiIch.toLowerCase()}
                    </>
                  )}
                </span>
              </span>
              <span className="tabular-nums font-extrabold text-[#084824]">
                {Math.min(100, Math.round(thanhTienDo.phanTramTienDo))}%
              </span>
            </div>

            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white ring-1 ring-[#BBF7D0]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#084824] to-[#649C1C] transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(4, thanhTienDo.phanTramTienDo))}%` }}
              />
            </div>

            {thanhTienDo.daDat &&
              thanhTienDo.maKmGoiY &&
              (!maKhuyenMai || maKhuyenMai !== thanhTienDo.maKmGoiY) && (
                <button
                  type="button"
                  onClick={() => datMaKhuyenMai(thanhTienDo.maKmGoiY)}
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-extrabold text-[#084824] underline hover:text-[#649C1C]"
                >
                  Bấm để áp dụng ngay mã {thanhTienDo.maKmGoiY}
                </button>
              )}
          </div>
        )}

        {/* Nội dung giỏ hàng */}
        {dongGioHang.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-[#F0FDF4] text-[#084824]">
              <ShoppingBag className="h-8 w-8" strokeWidth={1.75} />
            </div>
            <h3 className="mt-4 text-base font-bold text-[#111827]">Giỏ hàng đang trống</h3>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#6B7280]">
              Hãy khám phá các sản phẩm tươi ngon và ưu đãi hấp dẫn hôm nay tại KeyMart nhé!
            </p>
            <button
              type="button"
              onClick={() => {
                moGioHangDrawer(false);
                dieuHuong('san-pham');
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#084824] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#06361B]"
            >
              <span>Khám phá sản phẩm</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              {/* Cảnh báo khi không đồng bộ được giá từ máy chủ */}
              {loiTinhThu && !tinhThu && (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]"
                      strokeWidth={1.75}
                    />
                    <span>Không thể đồng bộ khuyến mãi &amp; phí giao từ máy chủ. Đang hiển thị tạm tính tại quầy.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void thuLaiTinhThu()}
                    className="shrink-0 rounded-lg bg-white px-2.5 py-1 font-bold text-[#084824] ring-1 ring-amber-300 hover:bg-amber-100"
                  >
                    Thử lại
                  </button>
                </div>
              )}

              {/* Cảnh báo từ server nếu có thay đổi tồn kho hoặc điều kiện mã KM */}
              {tinhThu?.danhSachLoi && tinhThu.danhSachLoi.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  {tinhThu.danhSachLoi.map((loi, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]"
                        strokeWidth={1.75}
                      />
                      <span>{loi}</span>
                    </div>
                  ))}
                </div>
              )}

              {dongGioHang.map((muc) => {
                const dongServer = tinhThu?.dong.find(
                  (d) => d.hangHoaId === muc.hangHoaId && d.donViId === muc.donViId,
                );
                const toiDaDonVi = tinhSoLuongToiDaChoDonVi({
                  danhSachGio: dongGioHang,
                  hangHoaId: muc.hangHoaId,
                  donViId: muc.donViId,
                  heSoQuyDoi: muc.heSoQuyDoi,
                  tonKhaDungCoSo: dongServer?.tonKhaDungCoSo ?? muc.tonKhaDungCoSo,
                  loaiHang: muc.loaiHang,
                });

                const thanhTienDong =
                  dongServer?.thanhTienSauGiam ?? Math.round(muc.giaSauKhuyenMai * muc.soLuong);
                const thanhTienGoc =
                  dongServer?.thanhTienGoc ?? Math.round(muc.donGiaGoc * muc.soLuong);

                return (
                  <div
                    key={`${muc.hangHoaId}-${muc.donViId}`}
                    className={`flex gap-3 rounded-2xl border p-3 transition ${
                      dongServer && !dongServer.duTon
                        ? 'border-red-300 bg-red-50/40'
                        : 'border-[#E5E7EB] bg-white'
                    }`}
                  >
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F6F7F8]">
                      <ProductImageWeb
                        hinhAnh={muc.hinhAnh}
                        hinhAnhMacDinhNhom={muc.hinhAnhMacDinhNhom}
                        maNhom={muc.maNhom}
                        tenNhom={muc.tenNhom}
                        alt={muc.tenHang}
                        className="h-full w-full"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="line-clamp-2 text-xs font-bold leading-snug text-[#111827] sm:text-sm">
                          {muc.tenHang}
                        </h3>
                        <button
                          type="button"
                          onClick={() => xoaDongGioHang(muc.hangHoaId, muc.donViId)}
                          aria-label={`Xóa ${muc.tenHang} khỏi giỏ`}
                          className="shrink-0 rounded-lg p-1 text-gray-400 transition hover:bg-red-50 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B7280]">
                        <span className="rounded bg-[#F0FDF4] px-2 py-0.5 font-semibold text-[#084824]">
                          ĐVT: {muc.tenDonVi}
                          {muc.heSoQuyDoi > 1 ? ` (x${muc.heSoQuyDoi})` : ''}
                        </span>
                        {muc.soLuong >= toiDaDonVi && (
                          <span className="tabular-nums font-semibold text-[#D97706]">
                            Chỉ còn tối đa {dinhDangSoLuong(toiDaDonVi)} {muc.tenDonVi}
                          </span>
                        )}
                        {dongServer?.tenKhuyenMai && dongServer.tienGiamDong > 0 && (
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-[#16A34A] ring-1 ring-emerald-200">
                            {dongServer.tenKhuyenMai}
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        {/* Stepper tăng giảm */}
                        <div className="inline-flex items-center rounded-full border border-[#E5E7EB] bg-[#F6F7F8] p-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              capNhatSoLuongDong(muc.hangHoaId, muc.donViId, muc.soLuong - 1)
                            }
                            aria-label="Giảm số lượng"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#111827] shadow-2xs hover:bg-[#F0FDF4]"
                          >
                            <Minus className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                          <span className="tabular-nums min-w-[2.5rem] w-auto whitespace-nowrap px-2.5 text-center text-xs font-bold text-[#111827]">
                            {dinhDangSoLuong(muc.soLuong)}
                          </span>
                          <button
                            type="button"
                            disabled={muc.soLuong >= toiDaDonVi}
                            onClick={() =>
                              capNhatSoLuongDong(muc.hangHoaId, muc.donViId, muc.soLuong + 1)
                            }
                            aria-label="Tăng số lượng"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#111827] shadow-2xs hover:bg-[#F0FDF4] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                        </div>

                        <div className="text-right">
                          <div className="tabular-nums text-sm font-extrabold text-[#084824]">
                            {dinhDangTienVnd(thanhTienDong)}
                          </div>
                          {thanhTienGoc > thanhTienDong && (
                            <div className="tabular-nums text-[11px] text-[#6B7280] line-through">
                              {dinhDangTienVnd(thanhTienGoc)}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Khối chọn hoặc nhập Mã khuyến mãi hóa đơn */}
              <div className="rounded-2xl border border-[#E5E7EB] bg-[#F6F7F8] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#111827]">
                  <Ticket className="h-4 w-4 text-[#649C1C]" strokeWidth={1.75} />
                  <span>Mã ưu đãi hóa đơn</span>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    datMaKhuyenMai(maNhapTay || null);
                  }}
                  className="mt-2 flex gap-2"
                >
                  <input
                    type="text"
                    value={maNhapTay}
                    onChange={(e) => setMaNhapTay(e.target.value.toUpperCase())}
                    placeholder="Nhập mã ưu đãi (VD: KM...)"
                    className="h-9 flex-1 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold uppercase text-[#111827] placeholder:normal-case focus:border-[#084824] focus:outline-none"
                  />
                  {maKhuyenMai ? (
                    <button
                      type="button"
                      onClick={() => {
                        datMaKhuyenMai(null);
                        setMaNhapTay('');
                      }}
                      className="rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-bold text-[#DC2626] hover:bg-red-50"
                    >
                      Gỡ mã
                    </button>
                  ) : (
                    <button
                      type="submit"
                      className="rounded-xl bg-[#084824] px-3.5 text-xs font-bold text-white hover:bg-[#06361B]"
                    >
                      Áp dụng
                    </button>
                  )}
                </form>

                {voucherHoaDonList.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {voucherHoaDonList.map((v) => {
                      const tamTinhGocHienTai =
                        tinhThu?.tamTinhGoc ??
                        dongGioHang.reduce(
                          (tong, item) => tong + Math.round(item.donGiaGoc * item.soLuong),
                          0,
                        );
                      const nguongToiThieu = v.giaTriDonToiThieu ?? 0;
                      const duDieuKien =
                        v.loaiDieuKien !== 'DON_TOI_THIEU' ||
                        tamTinhGocHienTai >= nguongToiThieu;
                      const dangApDung =
                        tinhThu?.khuyenMaiHoaDonApDung?.maKm === v.maKm;
                      const dangChonNhungChuaDu =
                        maKhuyenMai === v.maKm && !duDieuKien;
                      const nhanNguong =
                        v.loaiDieuKien === 'DON_TOI_THIEU' && nguongToiThieu > 0
                          ? nguongToiThieu >= 1000 && nguongToiThieu % 1000 === 0
                            ? `Từ ${nguongToiThieu / 1000}k`
                            : `Từ ${dinhDangTienVnd(nguongToiThieu)}`
                          : null;
                      const conThieu = Math.max(0, nguongToiThieu - tamTinhGocHienTai);

                      return (
                        <button
                          key={v.id}
                          type="button"
                          disabled={!duDieuKien && !dangChonNhungChuaDu}
                          title={
                            !duDieuKien
                              ? `Cần mua thêm ${dinhDangTienVnd(conThieu)} để áp dụng mã ${v.maKm}`
                              : dangApDung
                                ? `Đang áp dụng mã ${v.maKm} (bấm để gỡ)`
                                : `Bấm để áp dụng mã ${v.maKm}`
                          }
                          onClick={() => {
                            if (dangChonNhungChuaDu) {
                              datMaKhuyenMai(null);
                              setMaNhapTay('');
                              return;
                            }
                            if (!duDieuKien) return;
                            datMaKhuyenMai(dangApDung ? null : v.maKm);
                          }}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            dangApDung
                              ? 'bg-[#084824] text-white'
                              : dangChonNhungChuaDu
                                ? 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                : !duDieuKien
                                  ? 'cursor-not-allowed bg-gray-100 text-gray-400 ring-1 ring-gray-200'
                                  : 'bg-white text-[#084824] ring-1 ring-[#BBF7D0] hover:bg-[#F0FDF4]'
                          }`}
                        >
                          {v.maKm} (
                          {v.donViGiam === 'PHAN_TRAM'
                            ? `-${v.mucGiam}%`
                            : `-${dinhDangTienVnd(v.mucGiam)}`}
                          )
                          {nhanNguong && !duDieuKien && (
                            <span className="ml-1 font-semibold opacity-90">
                              · {nhanNguong}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Chân Drawer: Tổng cộng & Đặt hàng */}
            <div className="border-t border-[#E5E7EB] bg-white px-5 py-4">
              <div className="space-y-1.5 text-xs text-[#4B5563]">
                <div className="flex justify-between">
                  <span>Tạm tính giá niêm yết</span>
                  <span className="tabular-nums font-semibold text-[#111827]">
                    {dinhDangTienVnd(tinhThu ? tinhThu.tamTinhGoc : tamTinhGocDuPhong)}
                  </span>
                </div>

                {(tinhThu ? tinhThu.giamGiaDong : giamDongDuPhong) > 0 && (
                  <div className="flex justify-between text-[#16A34A]">
                    <span>Giảm trực tiếp sản phẩm</span>
                    <span className="tabular-nums font-bold">
                      -{dinhDangTienVnd(tinhThu ? tinhThu.giamGiaDong : giamDongDuPhong)}
                    </span>
                  </div>
                )}

                {(tinhThu?.giamGiaHoaDon ?? 0) > 0 && (
                  <div className="flex justify-between text-[#16A34A]">
                    <span>
                      Ưu đãi hóa đơn
                      {tinhThu?.khuyenMaiHoaDonApDung?.maKm
                        ? ` (${tinhThu.khuyenMaiHoaDonApDung.maKm})`
                        : ''}
                    </span>
                    <span className="tabular-nums font-bold">
                      -{dinhDangTienVnd(tinhThu?.giamGiaHoaDon ?? 0)}
                    </span>
                  </div>
                )}

                {maKhuyenMai && (tinhThu?.giamGiaHoaDon ?? 0) === 0 && (
                  <div className="flex justify-between text-[#B45309]">
                    <span>Ưu đãi hóa đơn ({maKhuyenMai})</span>
                    <span className="tabular-nums font-semibold">Chưa đủ ĐK (0 đ)</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span>Phí giao hàng dự kiến</span>
                  <span className="tabular-nums font-semibold text-[#111827]">
                    {!tinhThu ? (
                      <span className="text-[#6B7280]">Đang tính...</span>
                    ) : tinhThu.phiGiaoHang === 0 ? (
                      <span className="font-bold text-[#16A34A]">Miễn phí (0 đ)</span>
                    ) : (
                      dinhDangTienVnd(tinhThu.phiGiaoHang)
                    )}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-baseline justify-between border-t border-[#F3F4F6] pt-3">
                <span className="text-sm font-bold text-[#111827]">Tổng thanh toán</span>
                <span className="tabular-nums text-xl font-extrabold text-[#084824]">
                  {isFetching && !tinhThu
                    ? '...'
                    : dinhDangTienVnd(
                        tinhThu ? tinhThu.tongThanhToan : tongSauKmDongDuPhong,
                      )}
                </span>
              </div>

              <button
                type="button"
                disabled={Boolean(tinhThu && !tinhThu.hopLe && tinhThu.dong.some((d) => !d.duTon))}
                onClick={() => {
                  moGioHangDrawer(false);
                  dieuHuong('thanh-toan');
                }}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#084824] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#06361B] disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                <span>Tiến hành đặt hàng</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
};

