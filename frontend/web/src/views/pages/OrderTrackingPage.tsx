import React, { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  Copy,
  History,
  MapPin,
  Package,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Star,
  Truck,
} from 'lucide-react';
import {
  dinhDangLichNhanHang,
  layNhanTrangThai,
  type DonHangOnlineView,
} from '@sieuthi/shared';
import { dinhDangNgayGioVn, dinhDangSoLuong, dinhDangTienVnd } from '../../models/dinhDang';
import { storefrontApi } from '../../models/storefrontApi';
import { useDieuHuongWeb } from '../../viewmodels/useDieuHuongWeb';
import { useGioHangWebStore } from '../../viewmodels/useGioHangWebStore';
import { ProductImageWeb } from '../components/ProductImageWeb';
import {
  DanhGiaSanPhamModal,
  type ThongTinSanPhamCanDanhGia,
} from '../components/DanhGiaSanPhamModal';

const CAC_BUOC_TIEN_TRINH = [
  { ma: 'CHO_XAC_NHAN', nhan: 'Đã đặt hàng', icon: Clock },
  { ma: 'DANG_CHUAN_BI', nhan: 'Đang chuẩn bị', icon: Package },
  { ma: 'DANG_GIAO', nhan: 'Đang giao hàng', icon: Truck },
  { ma: 'HOAN_THANH', nhan: 'Giao thành công', icon: CheckCircle2 },
] as const;

function chiSoTrangThai(trangThai: string): number {
  const idx = CAC_BUOC_TIEN_TRINH.findIndex((b) => b.ma === trangThai);
  return idx >= 0 ? idx : 0;
}

export const OrderTrackingPage: React.FC = () => {
  const { thamSo, dieuHuong } = useDieuHuongWeb();
  const donGanDay = useGioHangWebStore((s) => s.donGanDay);
  const nguoiNhanLuu = useGioHangWebStore((s) => s.nguoiNhanLuu);
  const hienThongBao = useGioHangWebStore((s) => s.hienThongBao);
  const themVaoGio = useGioHangWebStore((s) => s.themVaoGio);

  const [maDonNhap, setMaDonNhap] = useState(thamSo.maDon || donGanDay[0]?.maDon || '');
  const [sdtNhap, setSdtNhap] = useState(
    thamSo.soDienThoai || donGanDay[0]?.soDienThoai || nguoiNhanLuu.soDienThoai || '',
  );

  const [donHang, setDonHang] = useState<DonHangOnlineView | null>(null);
  const [dangTraCuu, setDangTraCuu] = useState(false);
  const [loiTraCuu, setLoiTraCuu] = useState<string | null>(null);
  const [dangHuyDon, setDangHuyDon] = useState(false);
  const [lyDoHuyNhap, setLyDoHuyNhap] = useState('');
  const [hienHopThoaiHuy, setHienHopThoaiHuy] = useState(false);
  const [sanPhamCanDanhGia, setSanPhamCanDanhGia] =
    useState<ThongTinSanPhamCanDanhGia | null>(null);

  const thucHienTraCuu = useCallback(async (maDon: string, sdt: string) => {
    if (!maDon.trim() || !sdt.trim()) return;
    setDangTraCuu(true);
    setLoiTraCuu(null);
    try {
      const kq = await storefrontApi.traCuuDonHang(maDon, sdt);
      setDonHang(kq);
    } catch (err) {
      setDonHang(null);
      setLoiTraCuu(
        err instanceof Error
          ? err.message
          : 'Không tìm thấy đơn hàng khớp với Mã đơn và Số điện thoại này.',
      );
    } finally {
      setDangTraCuu(false);
    }
  }, []);

  useEffect(() => {
    const ma = thamSo.maDon || donGanDay[0]?.maDon;
    const sdt = thamSo.soDienThoai || donGanDay[0]?.soDienThoai;
    if (ma && sdt) {
      setMaDonNhap(ma);
      setSdtNhap(sdt);
      void thucHienTraCuu(ma, sdt);
    }
  }, [thamSo.maDon, thamSo.soDienThoai, donGanDay, thucHienTraCuu]);

  // Kết nối realtime Socket.IO + Polling dự phòng mỗi 2.5s khi đơn SEPAY_QR chưa thanh toán
  useEffect(() => {
    if (!donHang || donHang.trangThai === 'HOAN_THANH' || donHang.trangThai === 'DA_HUY') {
      return;
    }

    let daHuy = false;
    const capNhatImLang = async () => {
      try {
        const moi = await storefrontApi.traCuuDonHang(donHang.maDon, donHang.soDienThoai);
        if (daHuy) return;
        if (
          donHang.trangThaiThanhToan !== 'DA_THANH_TOAN' &&
          moi.trangThaiThanhToan === 'DA_THANH_TOAN'
        ) {
          hienThongBao(
            'thanh_cong',
            `Thanh toán chuyển khoản thành công cho đơn #${moi.maDon}!`,
          );
        }
        setDonHang(moi);
      } catch {
        // Bỏ qua lỗi mạng tạm thời khi polling
      }
    };

    const socket = io('/ws', { transports: ['websocket', 'polling'] });
    socket.on('connect', () => {
      socket.emit('theo-doi-don-online', { maDon: donHang.maDon });
    });
    socket.on('don-online.cap-nhat', () => {
      void capNhatImLang();
    });

    const canPollingQr =
      donHang.phuongThucThanhToan === 'SEPAY_QR' &&
      donHang.trangThaiThanhToan !== 'DA_THANH_TOAN';
    const boDem = canPollingQr
      ? window.setInterval(() => {
          void capNhatImLang();
        }, 2500)
      : null;

    return () => {
      daHuy = true;
      if (boDem !== null) window.clearInterval(boDem);
      socket.disconnect();
    };
  }, [donHang, hienThongBao]);

  const xuLySubmitTraCuu = (e: React.FormEvent) => {
    e.preventDefault();
    if (!maDonNhap.trim() || !sdtNhap.trim()) {
      setLoiTraCuu('Vui lòng nhập đầy đủ cả Mã đơn hàng và Số điện thoại đặt hàng.');
      return;
    }
    dieuHuong(
      'theo-doi-don',
      { maDon: maDonNhap.trim().toUpperCase(), soDienThoai: sdtNhap.trim() },
      false,
    );
    void thucHienTraCuu(maDonNhap, sdtNhap);
  };

  const xuLyKhachTuHuy = async () => {
    if (!donHang) return;
    setDangHuyDon(true);
    try {
      const capNhat = await storefrontApi.tuHuyDonHang(
        donHang.maDon,
        donHang.soDienThoai,
        lyDoHuyNhap || 'Khách hàng chủ động hủy trên website',
      );
      setDonHang(capNhat);
      setHienHopThoaiHuy(false);
      hienThongBao('thanh_cong', `Đã hủy đơn hàng ${donHang.maDon} và hoàn lại tồn giữ chỗ.`);
    } catch (err) {
      hienThongBao(
        'loi',
        err instanceof Error ? err.message : 'Không thể hủy đơn hàng ở trạng thái hiện tại.',
      );
    } finally {
      setDangHuyDon(false);
    }
  };

  const xuLyMuaLaiDon = async () => {
    if (!donHang) return;
    let demThemDuoc = 0;
    for (const ct of donHang.chiTiet) {
      try {
        const spMoi = await storefrontApi.layChiTietSanPham(ct.hangHoaId);
        const dvMoi = spMoi.donViList.find((d) => d.id === ct.donViId);
        if (dvMoi && dvMoi.conHang) {
          const kq = themVaoGio(spMoi, dvMoi, ct.soLuong, false);
          if (kq.thanhCong) demThemDuoc += 1;
        }
      } catch {
        // Bỏ qua mặt hàng đã ngừng kinh doanh
      }
    }
    if (demThemDuoc > 0) {
      useGioHangWebStore.getState().moGioHangDrawer(true);
      hienThongBao('thanh_cong', `Đã thêm lại ${demThemDuoc} mặt hàng khả dụng vào giỏ hàng!`);
    } else {
      hienThongBao('canh_bao', 'Các mặt hàng trong đơn này hiện tạm hết tồn kho khả dụng.');
    }
  };

  const buocHienTai = donHang ? chiSoTrangThai(donHang.trangThai) : 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Khối Tra cứu bảo mật bằng Mã đơn + SĐT */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-bento sm:p-8">
        <h1 className="text-xl font-extrabold text-[#111827] sm:text-2xl">
          Tra cứu &amp; Theo dõi tiến độ đơn hàng
        </h1>
        <p className="mt-1 text-xs text-[#6B7280] sm:text-sm">
          Nhập Mã đơn hàng và đúng Số điện thoại người nhận để bảo mật thông tin cá nhân của bạn.
        </p>

        <form
          onSubmit={xuLySubmitTraCuu}
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-12"
        >
          <div className="sm:col-span-5">
            <label htmlFor="tra-cuu-ma-don" className="sr-only">
              Mã đơn hàng
            </label>
            <input
              id="tra-cuu-ma-don"
              type="text"
              value={maDonNhap}
              onChange={(e) => setMaDonNhap(e.target.value.toUpperCase())}
              placeholder="Mã đơn hàng (VD: DHO-...)"
              className="tabular-nums h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] px-4 text-sm font-bold uppercase text-[#111827] placeholder:font-normal placeholder:normal-case focus:border-[#084824] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-5">
            <label htmlFor="tra-cuu-sdt" className="sr-only">
              Số điện thoại đặt hàng
            </label>
            <input
              id="tra-cuu-sdt"
              type="tel"
              value={sdtNhap}
              onChange={(e) => setSdtNhap(e.target.value)}
              placeholder="Số điện thoại người nhận (VD: 0901234567)"
              className="tabular-nums h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] px-4 text-sm font-medium text-[#111827] focus:border-[#084824] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={dangTraCuu}
              className="flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[#084824] px-4 text-sm font-bold text-white transition hover:bg-[#06361B] disabled:opacity-60"
            >
              <Search className="h-4 w-4" strokeWidth={1.75} />
              <span>{dangTraCuu ? '...' : 'Tra cứu'}</span>
            </button>
          </div>
        </form>

        {/* Chip đơn gần đây lưu trên trình duyệt */}
        {donGanDay.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B7280]">
              <History className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Đơn vừa đặt trên thiết bị này:</span>
            </span>
            {donGanDay.map((d) => (
              <button
                key={d.maDon}
                type="button"
                onClick={() => {
                  setMaDonNhap(d.maDon);
                  setSdtNhap(d.soDienThoai);
                  dieuHuong('theo-doi-don', { maDon: d.maDon, soDienThoai: d.soDienThoai }, false);
                  void thucHienTraCuu(d.maDon, d.soDienThoai);
                }}
                className={`tabular-nums rounded-full px-3 py-1 text-xs font-bold transition ${
                  donHang?.maDon === d.maDon
                    ? 'bg-[#084824] text-white'
                    : 'bg-[#F0FDF4] text-[#084824] ring-1 ring-[#BBF7D0] hover:bg-[#DCFCE7]'
                }`}
              >
                {d.maDon} • {dinhDangTienVnd(d.tongThanhToan)}
              </button>
            ))}
          </div>
        )}

        {loiTraCuu && (
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-[#DC2626]">
            <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>{loiTraCuu}</span>
          </div>
        )}
      </div>

      {/* Chi tiết tiến trình đơn hàng thật từ Backend */}
      {donHang && (
        <div className="mt-6 space-y-6">
          {/* Thẻ Tiến trình 4 bước chuẩn Stitch */}
          <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-bento sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="tabular-nums text-lg font-extrabold text-[#084824]">
                    Đơn hàng #{donHang.maDon}
                  </span>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                      donHang.trangThai === 'HOAN_THANH'
                        ? 'bg-emerald-100 text-[#16A34A]'
                        : donHang.trangThai === 'DA_HUY'
                          ? 'bg-red-100 text-[#DC2626]'
                          : 'bg-[#F0FDF4] text-[#084824] ring-1 ring-[#BBF7D0]'
                    }`}
                  >
                    {layNhanTrangThai(donHang.trangThai).nhan}
                  </span>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                      donHang.trangThaiThanhToan === 'DA_THANH_TOAN'
                        ? 'bg-emerald-100 text-[#16A34A]'
                        : 'bg-amber-100 text-[#D97706]'
                    }`}
                  >
                    {layNhanTrangThai(donHang.trangThaiThanhToan).nhan}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#6B7280]">
                  Đặt lúc {dinhDangNgayGioVn(donHang.taoLuc)}
                  {donHang.maHoaDon ? ` • Hóa đơn bán lẻ: ${donHang.maHoaDon}` : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void thucHienTraCuu(donHang.maDon, donHang.soDienThoai)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F6F7F8] px-3.5 py-1.5 text-xs font-bold text-[#111827] hover:bg-gray-200/60"
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Làm mới</span>
              </button>
            </div>

            {donHang.trangThai === 'DA_HUY' ? (
              <div className="mt-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-[#DC2626]">
                <Ban className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.75} />
                <div>
                  <div className="font-extrabold">Đơn hàng này đã bị hủy</div>
                  <p className="mt-0.5 text-xs text-red-700">
                    Thời gian hủy: {dinhDangNgayGioVn(donHang.huyLuc)}
                    {donHang.lyDoHuy ? ` • Lý do: ${donHang.lyDoHuy}` : ''}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {CAC_BUOC_TIEN_TRINH.map((buoc, idx) => {
                  const Icon = buoc.icon;
                  const daQua = idx <= buocHienTai;
                  const laHienTai = idx === buocHienTai;
                  return (
                    <div
                      key={buoc.ma}
                      className={`flex flex-col items-center rounded-2xl border p-4 text-center transition ${
                        laHienTai
                          ? 'border-[#084824] bg-[#F0FDF4] ring-2 ring-[#084824]/15'
                          : daQua
                            ? 'border-[#BBF7D0] bg-[#F0FDF4]/50'
                            : 'border-[#E5E7EB] bg-[#F6F7F8] opacity-65'
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-full ${
                          daQua ? 'bg-[#084824] text-white' : 'bg-gray-200 text-gray-500'
                        }`}
                      >
                        <Icon className="h-5 w-5" strokeWidth={1.75} />
                      </div>
                      <span className="mt-2.5 text-xs font-extrabold text-[#111827]">
                        {buoc.nhan}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Banner xác nhận khi đơn SEPAY_QR đã thanh toán thành công */}
            {donHang.phuongThucThanhToan === 'SEPAY_QR' &&
              donHang.trangThaiThanhToan === 'DA_THANH_TOAN' &&
              donHang.trangThai !== 'DA_HUY' && (
                <div className="mt-5 flex items-center gap-3 rounded-2xl border border-[#BBF7D0] bg-[#ECFDF3] p-4 text-sm text-[#15803D]">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#16A34A]" strokeWidth={2} />
                  <div>
                    <div className="font-extrabold">Thanh toán chuyển khoản thành công!</div>
                    <p className="mt-0.5 text-xs text-[#166534]">
                      Hệ thống đã ghi nhận giao dịch VietQR cho đơn #{donHang.maDon}. Siêu thị đang xử lý đơn hàng của bạn.
                    </p>
                  </div>
                </div>
              )}

            {/* Nếu đơn SEPAY_QR đang chờ thanh toán -> hiện lại mã QR ngay trên trang theo dõi */}
            {donHang.phuongThucThanhToan === 'SEPAY_QR' &&
              donHang.trangThaiThanhToan === 'CHO_THANH_TOAN' &&
              donHang.trangThai !== 'DA_HUY' &&
              donHang.qrThanhToan && (
                <div className="mt-6 flex flex-col items-center gap-5 rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-5 sm:flex-row">
                  <div className="rounded-xl border border-[#BBF7D0] bg-white p-2.5">
                    {/^https?:\/\//i.test(donHang.qrThanhToan.maQR) ? (
                      <img
                        src={donHang.qrThanhToan.maQR}
                        alt="VietQR"
                        className="h-36 w-36 object-contain"
                      />
                    ) : (
                      <QRCodeSVG
                        value={donHang.qrThanhToan.maQR || donHang.qrThanhToan.noiDungCK}
                        size={140}
                      />
                    )}
                  </div>
                  <div className="flex-1 text-center sm:text-left">
                    <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#084824]">
                      <QrCode className="h-4 w-4 text-[#649C1C]" strokeWidth={1.75} />
                      <span>Đơn hàng đang chờ chuyển khoản VietQR</span>
                    </div>
                    <p className="mt-1 text-xs text-[#374151]">
                      Số tiền:{' '}
                      <strong className="tabular-nums text-sm text-[#084824]">
                        {dinhDangTienVnd(donHang.qrThanhToan.soTien)}
                      </strong>{' '}
                      • Nội dung CK:{' '}
                      <strong className="tabular-nums text-sm text-[#111827]">
                        {donHang.qrThanhToan.noiDungCK}
                      </strong>
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(donHang.qrThanhToan!.noiDungCK);
                        hienThongBao('thanh_cong', 'Đã sao chép nội dung chuyển khoản!');
                      }}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#084824] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#06361B]"
                    >
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Sao chép nội dung CK</span>
                    </button>
                  </div>
                </div>
              )}

            {/* Lịch sử mốc thời gian thật từ DB */}
            {donHang.lichSuMocThoiGian.length > 0 && (
              <div className="mt-6 border-t border-[#F3F4F6] pt-5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#084824]">
                  Nhật ký thời gian thực tế
                </h3>
                <div className="mt-3 space-y-3">
                  {donHang.lichSuMocThoiGian.map((moc, i) => (
                    <div key={`${moc.buoc}-${i}`} className="flex items-start gap-3 text-xs">
                      <div
                        className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                          moc.daHoanThanh ? 'bg-[#649C1C]' : 'bg-gray-300'
                        }`}
                      />
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#111827]">{moc.tieuDe}</span>
                          {moc.thoiGian && (
                            <span className="tabular-nums text-[11px] font-medium text-[#6B7280]">
                              {dinhDangNgayGioVn(moc.thoiGian)}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[#6B7280]">{moc.moTa}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 2 cột: Chi tiết sản phẩm & Thông tin người nhận / Thanh toán */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-bento lg:col-span-7">
              <h2 className="text-base font-extrabold text-[#111827]">
                Sản phẩm trong đơn ({donHang.chiTiet.length})
              </h2>
              <div className="mt-4 divide-y divide-[#F3F4F6]">
                {donHang.chiTiet.map((ct) => (
                  <div key={ct.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F6F7F8]">
                        <ProductImageWeb
                          hinhAnh={ct.hinhAnh}
                          hinhAnhMacDinhNhom={ct.hinhAnhMacDinhNhom}
                          maNhom={ct.maNhom}
                          tenNhom={ct.tenNhom}
                          alt={ct.tenHang}
                          className="h-full w-full"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-[#111827]">
                          {ct.tenHang}
                        </div>
                        <div className="tabular-nums mt-0.5 text-xs text-[#6B7280]">
                          {dinhDangSoLuong(ct.soLuong)} {ct.tenDonVi} ×{' '}
                          {dinhDangTienVnd(ct.donGiaGoc - ct.tienGiamDong)}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className="tabular-nums text-sm font-extrabold text-[#084824]">
                        {dinhDangTienVnd(ct.thanhTien)}
                      </span>
                      {donHang.trangThai === 'HOAN_THANH' &&
                        (ct.daDanhGia ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] px-2.5 py-0.5 text-[11px] font-bold text-[#16A34A] ring-1 ring-[#BBF7D0]">
                            <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                            Đã đánh giá
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setSanPhamCanDanhGia({
                                donHangOnlineId: donHang.id,
                                maDon: donHang.maDon,
                                soDienThoai: donHang.soDienThoai,
                                hangHoaId: ct.hangHoaId,
                                tenHang: ct.tenHang,
                                hinhAnh: ct.hinhAnh,
                                hinhAnhMacDinhNhom: ct.hinhAnhMacDinhNhom,
                                maNhom: ct.maNhom,
                                tenNhom: ct.tenNhom,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-[#084824] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#084824] transition hover:bg-[#F0FDF4]"
                          >
                            <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                            Đánh giá
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-6 lg:col-span-5">
              <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-bento">
                <h2 className="text-base font-extrabold text-[#111827]">
                  Thông tin nhận hàng &amp; Thanh toán
                </h2>

                <div className="mt-3 space-y-2 text-xs text-[#4B5563]">
                  <div>
                    <span className="text-[#6B7280]">Người nhận: </span>
                    <strong className="text-[#111827]">
                      {donHang.hoTenNguoiNhan} ({donHang.soDienThoai})
                    </strong>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#649C1C]" strokeWidth={1.75} />
                    <span>
                      {donHang.hinhThucNhan === 'NHAN_TAI_QUAY' ? (
                        'Nhận trực tiếp tại quầy siêu thị KeyMart'
                      ) : (
                        <>
                          {donHang.diaChiGiao}
                          {donHang.khoangCachKm != null && (
                            <span className="ml-1.5 inline-flex items-center rounded-full bg-[#F0FDF4] px-2 py-0.5 text-[10px] font-bold text-[#084824] ring-1 ring-[#BBF7D0]">
                              ~{donHang.khoangCachKm.toFixed(1).replace('.', ',')} km
                            </span>
                          )}
                        </>
                      )}
                    </span>
                  </div>
                  {(donHang.ngayMuonNhan || donHang.khungGioNhan) && (
                    <div>
                      <span className="text-[#6B7280]">Lịch hẹn nhận: </span>
                      <span className="font-semibold text-[#111827]">
                        {dinhDangLichNhanHang(donHang.ngayMuonNhan, donHang.khungGioNhan)}
                      </span>
                    </div>
                  )}
                  <div>
                    <span className="text-[#6B7280]">Phương thức: </span>
                    <span className="font-semibold text-[#111827]">
                      {layNhanTrangThai(donHang.phuongThucThanhToan).nhan}
                    </span>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 border-t border-[#F3F4F6] pt-4 text-xs text-[#4B5563]">
                  <div className="flex justify-between">
                    <span>Tạm tính</span>
                    <span className="tabular-nums font-semibold text-[#111827]">
                      {dinhDangTienVnd(donHang.tamTinhGoc)}
                    </span>
                  </div>
                  {donHang.tongGiamGia > 0 && (
                    <div className="flex justify-between text-[#16A34A]">
                      <span>Tổng ưu đãi giảm giá</span>
                      <span className="tabular-nums font-bold">
                        -{dinhDangTienVnd(donHang.tongGiamGia)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Phí vận chuyển</span>
                    <span className="tabular-nums font-semibold text-[#111827]">
                      {donHang.phiGiaoHang === 0 ? '0 đ (Miễn phí)' : dinhDangTienVnd(donHang.phiGiaoHang)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between border-t border-[#E5E7EB] pt-3">
                    <span className="text-sm font-extrabold text-[#111827]">Tổng cộng</span>
                    <span className="tabular-nums text-xl font-extrabold text-[#084824]">
                      {dinhDangTienVnd(donHang.tongThanhToan)}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => void xuLyMuaLaiDon()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#084824] py-2.5 text-xs font-bold text-white transition hover:bg-[#06361B]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Mua lại đơn hàng này</span>
                  </button>

                  {donHang.choPhepKhachTuHuy && !hienHopThoaiHuy && (
                    <button
                      type="button"
                      onClick={() => setHienHopThoaiHuy(true)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white py-2.5 text-xs font-bold text-[#DC2626] transition hover:bg-red-50"
                    >
                      <Ban className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Hủy đơn hàng (đang chờ xác nhận)</span>
                    </button>
                  )}

                  {hienHopThoaiHuy && (
                    <div className="rounded-2xl border border-red-200 bg-red-50/60 p-3.5">
                      <label
                        htmlFor="ly-do-khach-huy"
                        className="block text-xs font-bold text-[#DC2626]"
                      >
                        Lý do hủy đơn (tùy chọn)
                      </label>
                      <input
                        id="ly-do-khach-huy"
                        type="text"
                        value={lyDoHuyNhap}
                        onChange={(e) => setLyDoHuyNhap(e.target.value)}
                        placeholder="Ví dụ: Muốn đổi sang sản phẩm khác..."
                        className="mt-1.5 h-9 w-full rounded-xl border border-red-200 bg-white px-3 text-xs text-[#111827] focus:outline-none"
                      />
                      <div className="mt-2.5 flex gap-2">
                        <button
                          type="button"
                          disabled={dangHuyDon}
                          onClick={() => void xuLyKhachTuHuy()}
                          className="flex-1 rounded-xl bg-[#DC2626] py-2 text-xs font-bold text-white hover:bg-red-700"
                        >
                          {dangHuyDon ? 'Đang hủy...' : 'Xác nhận hủy'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setHienHopThoaiHuy(false)}
                          className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-bold text-[#4B5563]"
                        >
                          Đóng
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <DanhGiaSanPhamModal
        sanPham={sanPhamCanDanhGia}
        onClose={() => setSanPhamCanDanhGia(null)}
        onThanhCong={() => {
          hienThongBao('thanh_cong', 'Cảm ơn bạn đã gửi đánh giá sản phẩm!');
          if (donHang) {
            void thucHienTraCuu(donHang.maDon, donHang.soDienThoai);
          }
        }}
      />
    </div>
  );
};
