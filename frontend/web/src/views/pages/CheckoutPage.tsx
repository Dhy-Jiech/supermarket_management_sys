import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Banknote,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  LocateFixed,
  MapPin,
  PackageCheck,
  QrCode,
  ShieldCheck,
  Store,
  Truck,
  X,
} from 'lucide-react';
import {
  SO_NGAY_DAT_TRUOC_TOI_DA,
  congNgayIso,
  dinhDangLichNhanHang,
  dinhDangNgayNhanVn,
  kiemTraNgayMuonNhanHopLe,
  layDanhSachKhungGioHopLe,
  layNgayHienTaiVn,
  layNgayNhanMacDinh,
  type DonHangOnlineView,
  type PhuongThucThanhToanOnlineType,
} from '@sieuthi/shared';
import { dinhDangSoLuong, dinhDangTienVnd, taoUuidV7 } from '../../models/dinhDang';
import {
  storefrontApi,
  type KetQuaTinhPhiShipOnline,
} from '../../models/storefrontApi';
import { useDieuHuongWeb } from '../../viewmodels/useDieuHuongWeb';
import { useGioHangWebStore } from '../../viewmodels/useGioHangWebStore';
import {
  useThongTinCuaHangQuery,
  useTinhThuGioHangQuery,
} from '../../viewmodels/useStorefrontQueries';
import { ProductImageWeb } from '../components/ProductImageWeb';

function laUrlHinhAnhQr(maQr: string): boolean {
  return /^https?:\/\//i.test(maQr) || maQr.startsWith('data:image/');
}

export const CheckoutPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { dieuHuong } = useDieuHuongWeb();
  const { data: cuaHang } = useThongTinCuaHangQuery();
  const { data: tinhThu, isFetching: dangTinhThu } = useTinhThuGioHangQuery();

  const dongGioHang = useGioHangWebStore((s) => s.dongGioHang);
  const hinhThucNhan = useGioHangWebStore((s) => s.hinhThucNhan);
  const datHinhThucNhan = useGioHangWebStore((s) => s.datHinhThucNhan);
  const maKhuyenMai = useGioHangWebStore((s) => s.maKhuyenMai);
  const nguoiNhanLuu = useGioHangWebStore((s) => s.nguoiNhanLuu);
  const luuThongTinNguoiNhan = useGioHangWebStore((s) => s.luuThongTinNguoiNhan);
  const ghiNhanDonGanDay = useGioHangWebStore((s) => s.ghiNhanDonGanDay);
  const xoaSachGioHang = useGioHangWebStore((s) => s.xoaSachGioHang);
  const hienThongBao = useGioHangWebStore((s) => s.hienThongBao);

  const homNayVn = useMemo(() => layNgayHienTaiVn(), []);
  const ngayMaiVn = useMemo(() => congNgayIso(homNayVn, 1), [homNayVn]);
  const ngayToiDaVn = useMemo(
    () => congNgayIso(homNayVn, SO_NGAY_DAT_TRUOC_TOI_DA),
    [homNayVn],
  );
  const { ngayMacDinh, daQuaKhungCoDinhHomNay } = useMemo(() => layNgayNhanMacDinh(), []);

  const [hoTen, setHoTen] = useState(nguoiNhanLuu.hoTenNguoiNhan || '');
  const [soDienThoai, setSoDienThoai] = useState(nguoiNhanLuu.soDienThoai || '');
  const [diaChiGiao, setDiaChiGiao] = useState(nguoiNhanLuu.diaChiGiao || '');
  const [viDoGiao, setViDoGiao] = useState<number | null>(null);
  const [kinhDoGiao, setKinhDoGiao] = useState<number | null>(null);
  const [dangLayGps, setDangLayGps] = useState(false);
  const [loiGps, setLoiGps] = useState<string | null>(null);
  const [phiShipTinh, setPhiShipTinh] = useState<KetQuaTinhPhiShipOnline | null>(null);
  const [dangTinhPhiShip, setDangTinhPhiShip] = useState(false);
  const reqPhiShipRef = useRef(0);
  const [ngayMuonNhan, setNgayMuonNhan] = useState(ngayMacDinh);
  const dsKhungGioHopLe = useMemo(
    () => layDanhSachKhungGioHopLe(ngayMuonNhan, hinhThucNhan),
    [ngayMuonNhan, hinhThucNhan],
  );
  const [khungGioNhan, setKhungGioNhan] = useState(() => {
    const ds = layDanhSachKhungGioHopLe(ngayMacDinh, hinhThucNhan);
    return ds[0]?.giaTri || '';
  });
  const [ghiChu, setGhiChu] = useState('');
  const [phuongThucThanhToan, setPhuongThucThanhToan] =
    useState<PhuongThucThanhToanOnlineType>('SEPAY_QR');

  // Đồng bộ khung giờ hợp lệ mỗi khi khách đổi Ngày muốn nhận hoặc Hình thức nhận
  useEffect(() => {
    if (!dsKhungGioHopLe.some((kg) => kg.giaTri === khungGioNhan)) {
      setKhungGioNhan(dsKhungGioHopLe[0]?.giaTri || '');
    }
  }, [dsKhungGioHopLe, khungGioNhan]);

  const [dangGuiDon, setDangGuiDon] = useState(false);
  const [loiDatDon, setLoiDatDon] = useState<string | null>(null);
  const [donVuaTao, setDonVuaTao] = useState<DonHangOnlineView | null>(null);
  const [daSaoChepNoiDung, setDaSaoChepNoiDung] = useState(false);

  const khoaChongTrungRef = useRef<string>(taoUuidV7());

  // Khi thay đổi nội dung giỏ hoặc thông tin giao hàng, tạo Idempotency-Key mới cho lần bấm mới
  useEffect(() => {
    khoaChongTrungRef.current = taoUuidV7();
  }, [dongGioHang, hinhThucNhan, phuongThucThanhToan, maKhuyenMai, diaChiGiao, viDoGiao, kinhDoGiao]);

  // Tổng tiền hàng sau giảm (chưa gồm phí vận chuyển) dùng để tính phí ship & freeship
  const tienHangSauGiam = useMemo(() => {
    if (!tinhThu) return 0;
    return Math.max(0, tinhThu.tamTinhGoc - tinhThu.tongGiamGia);
  }, [tinhThu]);

  // Tự động gọi API tính phí ship theo khoảng cách (debounce 600ms khi gõ địa chỉ)
  useEffect(() => {
    if (hinhThucNhan !== 'GIAO_TAN_NOI') {
      setPhiShipTinh(null);
      setDangTinhPhiShip(false);
      return;
    }

    const coGps = typeof viDoGiao === 'number' && typeof kinhDoGiao === 'number';
    const diaChiSach = diaChiGiao.trim();
    if (!coGps && diaChiSach.length < 5) {
      setPhiShipTinh(null);
      setDangTinhPhiShip(false);
      return;
    }

    const reqId = ++reqPhiShipRef.current;
    const goiApi = async () => {
      setDangTinhPhiShip(true);
      try {
        const kq = await storefrontApi.tinhPhiShipOnline({
          diaChi: coGps ? undefined : diaChiSach,
          viDo: coGps ? viDoGiao : undefined,
          kinhDo: coGps ? kinhDoGiao : undefined,
          tongTienHang: tienHangSauGiam,
          hinhThucNhan: 'GIAO_TAN_NOI',
        });
        if (reqPhiShipRef.current === reqId) {
          setPhiShipTinh(kq);
        }
      } catch {
        // Giữ fallback giá trị cũ / mặc định từ tinhThu nếu mạng tạm lỗi
      } finally {
        if (reqPhiShipRef.current === reqId) {
          setDangTinhPhiShip(false);
        }
      }
    };

    if (coGps) {
      void goiApi();
      return;
    }

    const timer = window.setTimeout(() => {
      void goiApi();
    }, 600);
    return () => window.clearTimeout(timer);
  }, [hinhThucNhan, diaChiGiao, viDoGiao, kinhDoGiao, tienHangSauGiam]);

  const xuLyLayViTriHienTai = () => {
    setLoiGps(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLoiGps('Trình duyệt của bạn không hỗ trợ định vị GPS. Vui lòng nhập địa chỉ thủ công.');
      return;
    }

    setDangLayGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Math.round(pos.coords.latitude * 1e7) / 1e7;
        const lng = Math.round(pos.coords.longitude * 1e7) / 1e7;
        setViDoGiao(lat);
        setKinhDoGiao(lng);

        if (!diaChiGiao.trim()) {
          try {
            const kq = await storefrontApi.dinhViNguocOnline(lat, lng);
            if (kq?.diaChiGoiY) {
              setDiaChiGiao(kq.diaChiGoiY);
            }
          } catch {
            // Không chặn luồng nếu reverse geocoding lỗi
          }
        }
        setDangLayGps(false);
      },
      (err) => {
        setDangLayGps(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLoiGps('Bạn đã từ chối quyền vị trí. Vui lòng cấp quyền hoặc nhập địa chỉ chi tiết.');
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setLoiGps('Không thể xác định vị trí GPS lúc này. Vui lòng nhập địa chỉ chi tiết.');
        } else if (err.code === err.TIMEOUT) {
          setLoiGps('Hết thời gian chờ GPS. Vui lòng thử lại hoặc nhập địa chỉ thủ công.');
        } else {
          setLoiGps('Không thể lấy vị trí hiện tại. Vui lòng nhập địa chỉ thủ công.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const phiShipHienThi =
    hinhThucNhan === 'NHAN_TAI_QUAY'
      ? 0
      : (phiShipTinh?.phiShip ?? tinhThu?.phiGiaoHang ?? 0);
  const tongThanhToanHienThi = Math.max(0, tienHangSauGiam + phiShipHienThi);
  const biVuotBanKinh =
    hinhThucNhan === 'GIAO_TAN_NOI' && Boolean(phiShipTinh?.vuotBanKinh);

  // Lắng nghe Socket.IO + Polling tự động cập nhật khi khách quét mã SePay QR thành công
  useEffect(() => {
    if (
      !donVuaTao ||
      donVuaTao.phuongThucThanhToan !== 'SEPAY_QR' ||
      donVuaTao.trangThaiThanhToan === 'DA_THANH_TOAN'
    ) {
      return;
    }

    let daHuy = false;
    const kiemTraTrangThaiMoi = async () => {
      try {
        const capNhat = await storefrontApi.traCuuDonHang(
          donVuaTao.maDon,
          donVuaTao.soDienThoai,
        );
        if (!daHuy) {
          setDonVuaTao(capNhat);
          if (capNhat.trangThaiThanhToan === 'DA_THANH_TOAN') {
            hienThongBao(
              'thanh_cong',
              `Đã nhận thanh toán chuyển khoản cho đơn ${capNhat.maDon}!`,
            );
          }
        }
      } catch {
        // Bỏ qua lỗi mạng tạm thời khi polling
      }
    };

    const socket = io('/ws', {
      transports: ['websocket', 'polling'],
    });
    socket.on('connect', () => {
      socket.emit('theo-doi-don-online', { maDon: donVuaTao.maDon });
    });
    socket.on('don-online.cap-nhat', () => {
      void kiemTraTrangThaiMoi();
    });

    const boDem = window.setInterval(() => {
      void kiemTraTrangThaiMoi();
    }, 2500);

    return () => {
      daHuy = true;
      window.clearInterval(boDem);
      socket.disconnect();
    };
  }, [donVuaTao, hienThongBao]);

  const xuLyDatHang = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoiDatDon(null);

    if (dongGioHang.length === 0) {
      setLoiDatDon('Giỏ hàng của bạn đang trống.');
      return;
    }
    if (!hoTen.trim() || hoTen.trim().length < 2) {
      setLoiDatDon('Vui lòng nhập họ tên người nhận (tối thiểu 2 ký tự).');
      return;
    }
    if (!/^(0|\+84)\d{8,10}$/.test(soDienThoai.trim())) {
      setLoiDatDon('Số điện thoại không hợp lệ (ví dụ hợp lệ: 0901234567).');
      return;
    }
    if (hinhThucNhan === 'GIAO_TAN_NOI' && diaChiGiao.trim().length < 5) {
      setLoiDatDon('Vui lòng nhập địa chỉ nhận hàng chi tiết để nhân viên giao đúng nơi.');
      return;
    }
    if (hinhThucNhan === 'GIAO_TAN_NOI' && biVuotBanKinh) {
      setLoiDatDon(
        phiShipTinh?.lyDo ||
          'Địa chỉ giao hàng vượt quá phạm vi giao hàng tối đa của siêu thị.',
      );
      return;
    }
    const kqNgay = kiemTraNgayMuonNhanHopLe(ngayMuonNhan);
    if (!kqNgay.hopLe) {
      setLoiDatDon(kqNgay.thongDiep || 'Ngày muốn nhận không hợp lệ.');
      return;
    }

    setDangGuiDon(true);
    try {
      luuThongTinNguoiNhan({
        hoTenNguoiNhan: hoTen.trim(),
        soDienThoai: soDienThoai.trim(),
        diaChiGiao: diaChiGiao.trim(),
      });

      const ketQuaDon = await storefrontApi.datHangOnline(
        {
          hoTenNguoiNhan: hoTen.trim(),
          soDienThoai: soDienThoai.trim(),
          hinhThucNhan,
          diaChiGiao: hinhThucNhan === 'GIAO_TAN_NOI' ? diaChiGiao.trim() : undefined,
          viDoGiao: hinhThucNhan === 'GIAO_TAN_NOI' ? viDoGiao : undefined,
          kinhDoGiao: hinhThucNhan === 'GIAO_TAN_NOI' ? kinhDoGiao : undefined,
          ngayMuonNhan,
          khungGioNhan,
          ghiChu: ghiChu.trim() || undefined,
          phuongThucThanhToan,
          maKhuyenMai: tinhThu?.khuyenMaiHoaDonApDung?.maKm || undefined,
          dong: dongGioHang.map((d) => ({
            hangHoaId: d.hangHoaId,
            donViId: d.donViId,
            soLuong: d.soLuong,
          })),
        },
        khoaChongTrungRef.current,
      );

      ghiNhanDonGanDay({
        maDon: ketQuaDon.maDon,
        soDienThoai: ketQuaDon.soDienThoai,
        hoTenNguoiNhan: ketQuaDon.hoTenNguoiNhan,
        tongThanhToan: ketQuaDon.tongThanhToan,
        taoLuc: ketQuaDon.taoLuc,
      });

      xoaSachGioHang();
      void queryClient.invalidateQueries({ queryKey: ['storefront', 'san-pham'] });

      if (ketQuaDon.phuongThucThanhToan === 'SEPAY_QR') {
        setDonVuaTao(ketQuaDon);
      } else {
        hienThongBao('thanh_cong', `Đặt hàng thành công! Mã đơn của bạn là ${ketQuaDon.maDon}.`);
        dieuHuong('theo-doi-don', {
          maDon: ketQuaDon.maDon,
          soDienThoai: ketQuaDon.soDienThoai,
        });
      }
    } catch (err) {
      setLoiDatDon(
        err instanceof Error ? err.message : 'Không thể tạo đơn hàng, vui lòng thử lại.',
      );
      khoaChongTrungRef.current = taoUuidV7();
    } finally {
      setDangGuiDon(false);
    }
  };

  // Màn hình chờ quét mã VietQR SePay sau khi tạo đơn thành công
  if (donVuaTao) {
    const daThanhToan = donVuaTao.trangThaiThanhToan === 'DA_THANH_TOAN';
    const qr = donVuaTao.qrThanhToan;

    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="rounded-3xl border border-[#BBF7D0] bg-white p-6 shadow-bento sm:p-10">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F0FDF4] text-[#084824] ring-1 ring-[#BBF7D0]">
              {daThanhToan ? (
                <CheckCircle2 className="h-8 w-8 text-[#16A34A]" strokeWidth={1.75} />
              ) : (
                <QrCode className="h-7 w-7 text-[#084824]" strokeWidth={1.75} />
              )}
            </div>

            <span className="tabular-nums mt-3 inline-block rounded-full bg-[#F0FDF4] px-3.5 py-1 text-xs font-extrabold text-[#084824]">
              Mã đơn hàng: {donVuaTao.maDon}
            </span>

            <h1 className="mt-2 text-2xl font-extrabold text-[#111827]">
              {daThanhToan
                ? 'Thanh toán thành công — Siêu thị đang chuẩn bị đơn!'
                : 'Quét mã VietQR để hoàn tất thanh toán'}
            </h1>
            <p className="mt-1 text-sm text-[#6B7280]">
              {daThanhToan
                ? 'Hệ thống SePay đã xác nhận giao dịch chuyển khoản của bạn tự động.'
                : 'Mở ứng dụng Ngân hàng bất kỳ và quét mã QR bên dưới — Hệ thống sẽ tự động xác nhận ngay sau vài giây.'}
            </p>
          </div>

          {!daThanhToan && qr && (
            <div className="mt-6 grid grid-cols-1 items-center gap-6 rounded-2xl border border-[#E5E7EB] bg-[#F6F7F8] p-5 sm:grid-cols-12">
              <div className="flex flex-col items-center sm:col-span-5">
                <div className="rounded-2xl border border-[#BBF7D0] bg-white p-3 shadow-sm">
                  {laUrlHinhAnhQr(qr.maQR) ? (
                    <img
                      src={qr.maQR}
                      alt={`Mã VietQR đơn ${donVuaTao.maDon}`}
                      className="h-48 w-48 object-contain"
                    />
                  ) : (
                    <QRCodeSVG value={qr.maQR || qr.noiDungCK} size={184} level="M" />
                  )}
                </div>
                <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#084824]">
                  <Clock className="h-3.5 w-3.5 animate-pulse text-[#649C1C]" strokeWidth={1.75} />
                  <span>Đang chờ xác nhận tự động...</span>
                </span>
              </div>

              <div className="space-y-3 sm:col-span-7">
                <div className="rounded-xl bg-white p-3.5 ring-1 ring-[#E5E7EB]">
                  <span className="text-xs text-[#6B7280]">Số tiền chuyển khoản chính xác</span>
                  <div className="tabular-nums mt-0.5 text-2xl font-extrabold text-[#084824]">
                    {dinhDangTienVnd(qr.soTien)}
                  </div>
                </div>

                <div className="rounded-xl bg-white p-3.5 ring-1 ring-[#E5E7EB]">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-xs text-[#6B7280]">Nội dung chuyển khoản bắt buộc</span>
                      <div className="tabular-nums mt-0.5 text-base font-extrabold text-[#111827]">
                        {qr.noiDungCK}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(qr.noiDungCK);
                        setDaSaoChepNoiDung(true);
                        window.setTimeout(() => setDaSaoChepNoiDung(false), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#084824] ring-1 ring-[#BBF7D0] hover:bg-[#DCFCE7]"
                    >
                      {daSaoChepNoiDung ? (
                        <>
                          <Check className="h-3.5 w-3.5" strokeWidth={2} />
                          <span>Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Sao chép</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[#6B7280]">
                  Lưu ý: Vui lòng giữ nguyên nội dung chuyển khoản{' '}
                  <strong className="text-[#111827]">{qr.noiDungCK}</strong> để hệ thống khớp tự
                  động 24/7.
                </p>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() =>
                dieuHuong('theo-doi-don', {
                  maDon: donVuaTao.maDon,
                  soDienThoai: donVuaTao.soDienThoai,
                })
              }
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#084824] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#06361B]"
            >
              <PackageCheck className="h-4 w-4" strokeWidth={1.75} />
              <span>Xem trang Theo dõi đơn hàng</span>
            </button>

            <button
              type="button"
              onClick={() => dieuHuong('san-pham')}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-6 py-3 text-sm font-bold text-[#111827] hover:bg-[#F6F7F8]"
            >
              <span>Tiếp tục mua sắm</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Nếu giỏ hàng trống khi vào trang thanh toán
  if (dongGioHang.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 text-center">
        <div className="rounded-3xl border border-[#E5E7EB] bg-white p-10 shadow-bento">
          <h1 className="text-xl font-extrabold text-[#111827]">
            Chưa có sản phẩm nào để thanh toán
          </h1>
          <p className="mt-2 text-sm text-[#6B7280]">
            Bạn hãy chọn sản phẩm vào giỏ hàng trước khi tiến hành đặt đơn nhé.
          </p>
          <button
            type="button"
            onClick={() => dieuHuong('san-pham')}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#084824] px-6 py-3 text-sm font-bold text-white hover:bg-[#06361B]"
          >
            <span>Quay lại kệ hàng</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => dieuHuong('san-pham')}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4B5563] hover:text-[#084824]"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
        <span>Tiếp tục chọn thêm sản phẩm</span>
      </button>

      <h1 className="mt-3 text-2xl font-extrabold text-[#111827] sm:text-3xl">
        Thanh toán &amp; Đặt hàng trực tuyến
      </h1>

      <form onSubmit={xuLyDatHang} className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Cột trái 8 cột: Hình thức nhận, Thông tin người nhận & Phương thức thanh toán */}
        <div className="space-y-6 lg:col-span-8">
          {/* Bước 1: Hình thức nhận hàng */}
          <section className="rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-bento sm:p-7">
            <h2 className="text-base font-extrabold text-[#111827] sm:text-lg">
              1. Hình thức nhận hàng &amp; Thông tin liên hệ
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => datHinhThucNhan('GIAO_TAN_NOI')}
                className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                  hinhThucNhan === 'GIAO_TAN_NOI'
                    ? 'border-[#084824] bg-[#F0FDF4] ring-2 ring-[#084824]/15'
                    : 'border-[#E5E7EB] bg-white hover:border-[#BBF7D0]'
                }`}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#084824] text-white">
                  <Truck className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#111827]">Giao hàng tận nơi</div>
                  <p className="mt-0.5 text-xs text-[#6B7280]">
                    Từ {dinhDangTienVnd(cuaHang?.phiGiaoHangCoBan ?? 15000)} ({cuaHang?.kmCoBan ?? 2} km đầu) •
                    Tối đa {cuaHang?.banKinhToiDaKm ?? 15} km • Freeship từ{' '}
                    {dinhDangTienVnd(cuaHang?.mienPhiGiaoTu ?? 200000)}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => datHinhThucNhan('NHAN_TAI_QUAY')}
                className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                  hinhThucNhan === 'NHAN_TAI_QUAY'
                    ? 'border-[#084824] bg-[#F0FDF4] ring-2 ring-[#084824]/15'
                    : 'border-[#E5E7EB] bg-white hover:border-[#BBF7D0]'
                }`}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#649C1C] text-white">
                  <Store className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#111827]">Nhận tại quầy siêu thị</div>
                  <p className="mt-0.5 text-xs text-[#6B7280]">
                    Miễn phí 0 đ • Đóng gói sẵn, ghé nhận ngay
                  </p>
                </div>
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="ho-ten-nhan"
                  className="block text-xs font-bold text-[#374151]"
                >
                  Họ và tên người nhận <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="ho-ten-nhan"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={hoTen}
                  onChange={(e) => setHoTen(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Minh Anh"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] px-3.5 text-sm text-[#111827] focus:border-[#084824] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="sdt-nhan"
                  className="block text-xs font-bold text-[#374151]"
                >
                  Số điện thoại (nhận mã đơn &amp; tích điểm) <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="sdt-nhan"
                  name="tel"
                  type="tel"
                  autoComplete="tel"
                  required
                  value={soDienThoai}
                  onChange={(e) => setSoDienThoai(e.target.value)}
                  placeholder="Ví dụ: 0901234567"
                  className="tabular-nums mt-1.5 h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] px-3.5 text-sm text-[#111827] focus:border-[#084824] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {hinhThucNhan === 'GIAO_TAN_NOI' ? (
              <div className="mt-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="dia-chi-giao"
                    className="block text-xs font-bold text-[#374151]"
                  >
                    Địa chỉ giao hàng chi tiết <span className="text-[#DC2626]">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={xuLyLayViTriHienTai}
                    disabled={dangLayGps}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#084824]/25 bg-[#F0FDF4] px-3.5 py-1.5 text-xs font-bold text-[#084824] transition hover:border-[#084824] hover:bg-[#DCFCE7] disabled:opacity-60"
                  >
                    {dangLayGps ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{dangLayGps ? 'Đang lấy vị trí...' : 'Lấy vị trí hiện tại'}</span>
                  </button>
                </div>

                <input
                  id="dia-chi-giao"
                  name="street-address"
                  type="text"
                  autoComplete="street-address"
                  required
                  value={diaChiGiao}
                  onChange={(e) => {
                    setDiaChiGiao(e.target.value);
                    // Nếu khách tự gõ địa chỉ mới khi chưa khóa GPS thì tính lại theo địa chỉ
                    if (viDoGiao !== null || kinhDoGiao !== null) {
                      setViDoGiao(null);
                      setKinhDoGiao(null);
                    }
                  }}
                  placeholder="Số nhà, tên đường, phường/xã, quận/huyện..."
                  className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] px-3.5 text-sm text-[#111827] focus:border-[#084824] focus:bg-white focus:outline-none"
                />

                {viDoGiao !== null && kinhDoGiao !== null && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-1 font-semibold text-[#084824]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Đã định vị GPS ({viDoGiao.toFixed(4)}, {kinhDoGiao.toFixed(4)})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setViDoGiao(null);
                        setKinhDoGiao(null);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#4B5563] underline hover:text-[#111827]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                      Dùng địa chỉ nhập tay
                    </button>
                  </div>
                )}

                {loiGps && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                    <span>{loiGps}</span>
                  </div>
                )}

                {/* Khối thông báo khoảng cách & phí ship thời gian thực */}
                <div aria-live="polite">
                  {dangTinhPhiShip && (
                    <div className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] px-3.5 py-2.5 text-xs text-[#4B5563]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#084824]" aria-hidden="true" />
                      <span>Đang tính khoảng cách và phí giao hàng...</span>
                    </div>
                  )}

                  {!dangTinhPhiShip && phiShipTinh && phiShipTinh.vuotBanKinh && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-[#991B1B]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
                      <div>
                        <div className="font-bold">Ngoài phạm vi giao hàng tận nơi</div>
                        <p className="mt-0.5">{phiShipTinh.lyDo}</p>
                        <button
                          type="button"
                          onClick={() => datHinhThucNhan('NHAN_TAI_QUAY')}
                          className="mt-1.5 font-bold text-[#084824] underline"
                        >
                          Chuyển sang Nhận tại quầy siêu thị (Miễn phí)
                        </button>
                      </div>
                    </div>
                  )}

                  {!dangTinhPhiShip && phiShipTinh && !phiShipTinh.vuotBanKinh && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D1E7D8] bg-[#F6FBF8] px-3.5 py-2.5 text-xs">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {phiShipTinh.khoangCachKm !== null && (
                            <span className="tabular-nums font-extrabold text-[#084824]">
                              Khoảng cách ước tính: {phiShipTinh.khoangCachKm.toFixed(1).replace('.', ',')} km
                            </span>
                          )}
                          {phiShipTinh.duocMienPhiShip && (
                            <span className="rounded-full bg-[#16A34A] px-2.5 py-0.5 text-[11px] font-bold text-white">
                              Miễn phí giao hàng
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#4B5563]">{phiShipTinh.lyDo}</p>
                        {!phiShipTinh.duocMienPhiShip && phiShipTinh.conThieuDeMienPhi > 0 && (
                          <p className="mt-0.5 text-[11px] font-semibold text-[#084824]">
                            Mua thêm{' '}
                            <span className="tabular-nums">
                              {dinhDangTienVnd(phiShipTinh.conThieuDeMienPhi)}
                            </span>{' '}
                            để được miễn phí giao hàng!
                          </p>
                        )}
                      </div>
                      <span className="tabular-nums shrink-0 text-sm font-extrabold text-[#084824]">
                        {phiShipTinh.duocMienPhiShip ? '0 đ' : dinhDangTienVnd(phiShipTinh.phiShip)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 text-xs text-[#084824]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#649C1C]" strokeWidth={1.75} />
                <div>
                  <span className="font-bold">Địa điểm nhận hàng tại quầy: </span>
                  <span>
                    {cuaHang?.tenCuaHang || 'Siêu thị Mini KeyMart'} —{' '}
                    {cuaHang?.diaChi || 'Quầy Dịch vụ Khách hàng'}
                  </span>
                </div>
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="ngay-muon-nhan"
                  className="block text-xs font-bold text-[#374151]"
                >
                  Ngày muốn nhận <span className="text-[#DC2626]">*</span>
                </label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNgayMuonNhan(homNayVn)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      ngayMuonNhan === homNayVn
                        ? 'border-[#084824] bg-[#084824] text-white'
                        : 'border-[#E5E7EB] bg-[#F6F7F8] text-[#374151] hover:border-[#BBF7D0] hover:bg-[#F0FDF4]'
                    }`}
                  >
                    Hôm nay ({dinhDangNgayNhanVn(homNayVn).slice(0, 5)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setNgayMuonNhan(ngayMaiVn)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      ngayMuonNhan === ngayMaiVn
                        ? 'border-[#084824] bg-[#084824] text-white'
                        : 'border-[#E5E7EB] bg-[#F6F7F8] text-[#374151] hover:border-[#BBF7D0] hover:bg-[#F0FDF4]'
                    }`}
                  >
                    Ngày mai ({dinhDangNgayNhanVn(ngayMaiVn).slice(0, 5)})
                  </button>
                </div>
                <div className="relative mt-2 flex items-center">
                  <Calendar
                    className="pointer-events-none absolute left-3 h-4 w-4 text-[#6B7280]"
                    strokeWidth={1.75}
                  />
                  <input
                    id="ngay-muon-nhan"
                    type="date"
                    min={homNayVn}
                    max={ngayToiDaVn}
                    value={ngayMuonNhan}
                    onChange={(e) => {
                      if (e.target.value) setNgayMuonNhan(e.target.value);
                    }}
                    className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] pl-9 pr-3 text-sm font-medium text-[#111827] focus:border-[#084824] focus:bg-white focus:outline-none"
                  />
                </div>
                {daQuaKhungCoDinhHomNay && ngayMuonNhan === ngayMaiVn && (
                  <p className="mt-1 text-[11px] text-[#6B7280]">
                    Đã qua các khung hẹn hôm nay — gợi ý đặt cho ngày mai (vẫn có thể chọn lại Hôm nay để giao nhanh).
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="khung-gio-nhan"
                  className="block text-xs font-bold text-[#374151]"
                >
                  Khung giờ mong muốn
                </label>
                <select
                  id="khung-gio-nhan"
                  value={khungGioNhan}
                  onChange={(e) => setKhungGioNhan(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] px-3.5 text-sm font-medium text-[#111827] focus:border-[#084824] focus:bg-white focus:outline-none"
                >
                  {dsKhungGioHopLe.map((kg) => (
                    <option key={kg.giaTri} value={kg.giaTri}>
                      {kg.nhan}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11.5px] font-medium text-[#084824]">
                  Lịch hẹn: {dinhDangLichNhanHang(ngayMuonNhan, khungGioNhan)}
                </p>
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="ghi-chu-don"
                className="block text-xs font-bold text-[#374151]"
              >
                Ghi chú cho siêu thị (tùy chọn)
              </label>
              <input
                id="ghi-chu-don"
                type="text"
                value={ghiChu}
                onChange={(e) => setGhiChu(e.target.value)}
                placeholder="Ví dụ: Gọi điện trước khi giao, chọn quả chín vừa..."
                className="mt-1.5 h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F6F7F8] px-3.5 text-sm text-[#111827] focus:border-[#084824] focus:bg-white focus:outline-none"
              />
            </div>
          </section>

          {/* Bước 2: Phương thức thanh toán */}
          <section className="rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-bento sm:p-7">
            <h2 className="text-base font-extrabold text-[#111827] sm:text-lg">
              2. Phương thức thanh toán
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                  phuongThucThanhToan === 'SEPAY_QR'
                    ? 'border-[#084824] bg-[#F0FDF4] ring-2 ring-[#084824]/15'
                    : 'border-[#E5E7EB] bg-white hover:border-[#BBF7D0]'
                }`}
              >
                <input
                  type="radio"
                  name="pt-thanh-toan"
                  checked={phuongThucThanhToan === 'SEPAY_QR'}
                  onChange={() => setPhuongThucThanhToan('SEPAY_QR')}
                  className="mt-1 h-4 w-4 accent-[#084824]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <QrCode className="h-4 w-4 text-[#084824]" strokeWidth={1.75} />
                    <span className="text-sm font-bold text-[#111827]">
                      Chuyển khoản VietQR (SePay)
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                    Sinh mã QR động đúng số tiền đơn hàng, tự động duyệt thanh toán ngay sau khi
                    chuyển khoản.
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                  phuongThucThanhToan === 'COD'
                    ? 'border-[#084824] bg-[#F0FDF4] ring-2 ring-[#084824]/15'
                    : 'border-[#E5E7EB] bg-white hover:border-[#BBF7D0]'
                }`}
              >
                <input
                  type="radio"
                  name="pt-thanh-toan"
                  checked={phuongThucThanhToan === 'COD'}
                  onChange={() => setPhuongThucThanhToan('COD')}
                  className="mt-1 h-4 w-4 accent-[#084824]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Banknote className="h-4 w-4 text-[#649C1C]" strokeWidth={1.75} />
                    <span className="text-sm font-bold text-[#111827]">
                      Tiền mặt khi nhận hàng (COD)
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                    Kiểm tra sản phẩm khi nhận tận nơi hoặc tại quầy rồi thanh toán tiền mặt.
                  </p>
                </div>
              </label>
            </div>
          </section>
        </div>

        {/* Cột phải 4 cột: Tóm tắt đơn hàng */}
        <div className="lg:col-span-4">
          <div className="sticky top-32 rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-bento sm:p-6">
            <h2 className="text-base font-extrabold text-[#111827]">
              Tóm tắt đơn hàng ({dongGioHang.length} món)
            </h2>

            <div className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
              {dongGioHang.map((muc) => {
                const dongServer = tinhThu?.dong.find(
                  (d) => d.hangHoaId === muc.hangHoaId && d.donViId === muc.donViId,
                );
                return (
                  <div
                    key={`${muc.hangHoaId}-${muc.donViId}`}
                    className="flex items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F6F7F8]">
                        <ProductImageWeb
                          hinhAnh={muc.hinhAnh}
                          hinhAnhMacDinhNhom={muc.hinhAnhMacDinhNhom}
                          maNhom={muc.maNhom}
                          tenNhom={muc.tenNhom}
                          alt={muc.tenHang}
                          className="h-full w-full"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-bold text-[#111827]">{muc.tenHang}</div>
                        <div className="tabular-nums text-[11px] text-[#6B7280]">
                          {dinhDangSoLuong(muc.soLuong)} {muc.tenDonVi}
                        </div>
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 font-bold text-[#111827]">
                      {dinhDangTienVnd(
                        dongServer?.thanhTienSauGiam ??
                          Math.round(muc.giaSauKhuyenMai * muc.soLuong),
                      )}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 space-y-2 border-t border-[#F3F4F6] pt-4 text-xs text-[#4B5563]">
              <div className="flex justify-between">
                <span>Tạm tính giá gốc</span>
                <span className="tabular-nums font-semibold text-[#111827]">
                  {dinhDangTienVnd(tinhThu?.tamTinhGoc ?? 0)}
                </span>
              </div>

              {(tinhThu?.giamGiaDong ?? 0) > 0 && (
                <div className="flex justify-between text-[#16A34A]">
                  <span>Giảm trực tiếp sản phẩm</span>
                  <span className="tabular-nums font-bold">
                    -{dinhDangTienVnd(tinhThu?.giamGiaDong ?? 0)}
                  </span>
                </div>
              )}

              {(tinhThu?.giamGiaHoaDon ?? 0) > 0 && (
                <div className="flex justify-between text-[#16A34A]">
                  <span>Voucher hóa đơn ({tinhThu?.khuyenMaiHoaDonApDung?.maKm})</span>
                  <span className="tabular-nums font-bold">
                    -{dinhDangTienVnd(tinhThu?.giamGiaHoaDon ?? 0)}
                  </span>
                </div>
              )}

              <div className="flex justify-between">
                <span>
                  Phí vận chuyển (
                  {hinhThucNhan === 'NHAN_TAI_QUAY'
                    ? 'Tại quầy'
                    : phiShipTinh?.khoangCachKm != null
                      ? `~${phiShipTinh.khoangCachKm.toFixed(1).replace('.', ',')} km`
                      : 'Giao tận nơi'}
                  )
                </span>
                <span className="tabular-nums font-semibold text-[#111827]">
                  {dangTinhPhiShip ? (
                    <span className="text-[#6B7280]">Đang tính...</span>
                  ) : biVuotBanKinh ? (
                    <span className="font-bold text-[#DC2626]">Ngoài phạm vi</span>
                  ) : phiShipHienThi === 0 ? (
                    <span className="font-bold text-[#16A34A]">0 đ (Miễn phí)</span>
                  ) : (
                    dinhDangTienVnd(phiShipHienThi)
                  )}
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-baseline justify-between border-t border-[#E5E7EB] pt-4">
              <span className="text-sm font-extrabold text-[#111827]">Tổng thanh toán</span>
              <span className="tabular-nums text-2xl font-extrabold text-[#084824]">
                {dangTinhThu && !tinhThu ? '...' : dinhDangTienVnd(tongThanhToanHienThi)}
              </span>
            </div>

            {(tinhThu?.diemTichDuKien ?? 0) > 0 && (
              <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-[#F0FDF4] px-3 py-2 text-xs font-semibold text-[#084824]">
                <Award className="h-4 w-4 shrink-0 text-[#649C1C]" strokeWidth={1.75} />
                <span>
                  Cộng tự động{' '}
                  <strong className="tabular-nums">+{tinhThu?.diemTichDuKien} điểm KeyClub</strong>{' '}
                  khi hoàn tất đơn
                </span>
              </div>
            )}

            {loiDatDon && (
              <div className="mt-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-[#DC2626]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{loiDatDon}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={
                dangGuiDon ||
                dangTinhPhiShip ||
                biVuotBanKinh ||
                Boolean(tinhThu && !tinhThu.hopLe && tinhThu.dong.some((d) => !d.duTon))
              }
              className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#084824] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#06361B] disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              <span>
                {biVuotBanKinh
                  ? 'Ngoài phạm vi giao hàng'
                  : dangGuiDon
                    ? 'Đang xử lý đơn hàng...'
                    : phuongThucThanhToan === 'SEPAY_QR'
                      ? 'Đặt hàng & Lấy mã VietQR'
                      : 'Xác nhận Đặt hàng (COD)'}
              </span>
            </button>

            <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[#6B7280]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#649C1C]" strokeWidth={1.75} />
              <span>Bảo vệ đơn hàng an toàn, tự động chống đặt trùng</span>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};

