/**
 * @file lich-nhan-hang.ts
 * @description Tiện ích chuẩn hóa Ngày muốn nhận & Khung giờ giao/nhận hàng Online (múi giờ Việt Nam UTC+7).
 * Dùng chung giữa Backend (validate), Website (Checkout/Tracking) và Cổng Quản Trị.
 */

export const SO_NGAY_DAT_TRUOC_TOI_DA = 7;

export const NHAN_GIAO_NHANH = 'Giao nhanh trong 20 – 30 phút';
export const NHAN_TAI_QUAY_NHANH = 'Nhận tại quầy sau 15 – 20 phút';

export interface KhungGioCoDinh {
  ma: 'SANG' | 'CHIEU' | 'TOI';
  nhan: string;
  gioBatDauPhut: number;
  gioKetThucPhut: number;
}

export const KHUNG_GIO_CO_DINH: readonly KhungGioCoDinh[] = [
  {
    ma: 'SANG',
    nhan: 'Khung sáng (08:00 – 11:00)',
    gioBatDauPhut: 8 * 60,
    gioKetThucPhut: 11 * 60,
  },
  {
    ma: 'CHIEU',
    nhan: 'Khung chiều (14:00 – 17:00)',
    gioBatDauPhut: 14 * 60,
    gioKetThucPhut: 17 * 60,
  },
  {
    ma: 'TOI',
    nhan: 'Khung tối (18:00 – 20:30)',
    gioBatDauPhut: 18 * 60,
    gioKetThucPhut: 20 * 60 + 30,
  },
];

export interface TuyChonKhungGioNhan {
  giaTri: string;
  nhan: string;
  laGiaoNhanh: boolean;
  daQuaGio: boolean;
}

export interface KetQuaKiemTraNgayNhan {
  hopLe: boolean;
  maLoi?: 'DINH_DANG_KHONG_HOP_LE' | 'NGAY_QUA_KHU' | 'VUOT_QUA_GIOI_HAN';
  thongDiep?: string;
}

const LECH_MUI_GIO_VN_MS = 7 * 60 * 60 * 1000;

/**
 * Chuyển một thời điểm Date sang các thành phần năm/tháng/ngày/giờ/phút theo múi giờ Việt Nam (UTC+7).
 */
export function layThanhPhanThoiGianVn(hienTai: Date = new Date()): {
  nam: number;
  thang: number;
  ngay: number;
  gio: number;
  phut: number;
  ngayIso: string;
  tongPhutTrongNgay: number;
} {
  const vnDate = new Date(hienTai.getTime() + LECH_MUI_GIO_VN_MS);
  const nam = vnDate.getUTCFullYear();
  const thang = vnDate.getUTCMonth() + 1;
  const ngay = vnDate.getUTCDate();
  const gio = vnDate.getUTCHours();
  const phut = vnDate.getUTCMinutes();
  const ngayIso = `${nam}-${String(thang).padStart(2, '0')}-${String(ngay).padStart(2, '0')}`;
  return {
    nam,
    thang,
    ngay,
    gio,
    phut,
    ngayIso,
    tongPhutTrongNgay: gio * 60 + phut,
  };
}

/**
 * Trả về chuỗi ngày hôm nay theo múi giờ Việt Nam (YYYY-MM-DD).
 */
export function layNgayHienTaiVn(hienTai: Date = new Date()): string {
  return layThanhPhanThoiGianVn(hienTai).ngayIso;
}

/**
 * Cộng thêm `soNgay` ngày vào chuỗi ISO YYYY-MM-DD.
 */
export function congNgayIso(ngayIso: string, soNgay: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ngayIso);
  if (!match) return ngayIso;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + soNgay));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate(),
  ).padStart(2, '0')}`;
}

/**
 * Định dạng YYYY-MM-DD sang dd/MM/yyyy hiển thị cho người dùng Việt Nam.
 */
export function dinhDangNgayNhanVn(ngayIso?: string | null): string {
  if (!ngayIso) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(ngayIso.trim());
  if (!match) return ngayIso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/**
 * Trả về ngày nhận mặc định:
 * - Trước 20:30 (VN): Hôm nay
 * - Từ 20:30 trở đi (đã qua cả 3 khung cố định): Gợi ý chuyển sang Ngày mai (khách vẫn có thể bấm lại Hôm nay)
 */
export function layNgayNhanMacDinh(hienTai: Date = new Date()): {
  ngayMacDinh: string;
  daQuaKhungCoDinhHomNay: boolean;
} {
  const vn = layThanhPhanThoiGianVn(hienTai);
  const daQuaKhungCoDinhHomNay = vn.tongPhutTrongNgay >= 20 * 60 + 30;
  return {
    ngayMacDinh: daQuaKhungCoDinhHomNay ? congNgayIso(vn.ngayIso, 1) : vn.ngayIso,
    daQuaKhungCoDinhHomNay,
  };
}

/**
 * Kiểm tra tính hợp lệ của `ngayMuonNhan` (YYYY-MM-DD) theo múi giờ Việt Nam (UTC+7):
 * - Không được nhỏ hơn ngày hiện tại
 * - Không vượt quá `SO_NGAY_DAT_TRUOC_TOI_DA` (7 ngày)
 */
export function kiemTraNgayMuonNhanHopLe(
  ngayMuonNhan: string,
  hienTai: Date = new Date(),
  soNgayToiDa: number = SO_NGAY_DAT_TRUOC_TOI_DA,
): KetQuaKiemTraNgayNhan {
  const clean = (ngayMuonNhan || '').trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (!match) {
    return {
      hopLe: false,
      maLoi: 'DINH_DANG_KHONG_HOP_LE',
      thongDiep: 'Ngày muốn nhận không đúng định dạng (YYYY-MM-DD).',
    };
  }

  const nam = Number(match[1]);
  const thang = Number(match[2]);
  const ngay = Number(match[3]);
  const check = new Date(Date.UTC(nam, thang - 1, ngay));
  if (
    check.getUTCFullYear() !== nam ||
    check.getUTCMonth() + 1 !== thang ||
    check.getUTCDate() !== ngay
  ) {
    return {
      hopLe: false,
      maLoi: 'DINH_DANG_KHONG_HOP_LE',
      thongDiep: 'Ngày muốn nhận không tồn tại trên lịch.',
    };
  }

  const homNayVn = layNgayHienTaiVn(hienTai);
  if (clean < homNayVn) {
    return {
      hopLe: false,
      maLoi: 'NGAY_QUA_KHU',
      thongDiep: 'Ngày muốn nhận không được nhỏ hơn ngày hôm nay.',
    };
  }

  const ngayToiDa = congNgayIso(homNayVn, soNgayToiDa);
  if (clean > ngayToiDa) {
    return {
      hopLe: false,
      maLoi: 'VUOT_QUA_GIOI_HAN',
      thongDiep: `Chỉ hỗ trợ đặt hẹn nhận hàng trong vòng ${soNgayToiDa} ngày tới (tối đa đến ${dinhDangNgayNhanVn(ngayToiDa)}).`,
    };
  }

  return { hopLe: true };
}

/**
 * Lọc danh sách khung giờ hợp lệ dựa trên Ngày muốn nhận, Hình thức nhận và thời điểm hiện tại (UTC+7):
 * - Chọn Hôm nay: Hiện "Giao nhanh trong 20 – 30 phút" (hoặc "Nhận tại quầy sau 15 – 20 phút") làm mặc định,
 *   và chỉ mở các khung giờ cố định CHƯA kết thúc so với giờ hiện tại.
 * - Chọn Ngày mai trở đi: Ẩn tùy chọn Giao nhanh / Nhận nhanh, mở đầy đủ cả 3 khung giờ (Sáng / Chiều / Tối).
 */
export function layDanhSachKhungGioHopLe(
  ngayMuonNhan: string,
  hinhThucNhan: 'GIAO_TAN_NOI' | 'NHAN_TAI_QUAY' = 'GIAO_TAN_NOI',
  hienTai: Date = new Date(),
): TuyChonKhungGioNhan[] {
  const vn = layThanhPhanThoiGianVn(hienTai);
  const laHomNay = (ngayMuonNhan || '').trim() === vn.ngayIso;

  if (laHomNay) {
    const nhanNhanh =
      hinhThucNhan === 'NHAN_TAI_QUAY' ? NHAN_TAI_QUAY_NHANH : NHAN_GIAO_NHANH;
    const ketQua: TuyChonKhungGioNhan[] = [
      {
        giaTri: nhanNhanh,
        nhan: nhanNhanh,
        laGiaoNhanh: true,
        daQuaGio: false,
      },
    ];
    for (const kg of KHUNG_GIO_CO_DINH) {
      if (vn.tongPhutTrongNgay < kg.gioKetThucPhut) {
        ketQua.push({
          giaTri: kg.nhan,
          nhan: kg.nhan,
          laGiaoNhanh: false,
          daQuaGio: false,
        });
      }
    }
    return ketQua;
  }

  return KHUNG_GIO_CO_DINH.map((kg) => ({
    giaTri: kg.nhan,
    nhan: kg.nhan,
    laGiaoNhanh: false,
    daQuaGio: false,
  }));
}

/**
 * Ghép hiển thị chuẩn Ngày + Khung giờ muốn nhận (tương thích ngược với đơn cũ chưa có ngayMuonNhan).
 * Ví dụ: "04/12/2026 · Giao nhanh trong 20 – 30 phút"
 */
export function dinhDangLichNhanHang(
  ngayMuonNhan?: string | null,
  khungGioNhan?: string | null,
): string {
  const ngayDep = dinhDangNgayNhanVn(ngayMuonNhan);
  const khung = (khungGioNhan || '').trim();
  if (ngayDep && khung) return `${ngayDep} · ${khung}`;
  if (ngayDep) return ngayDep;
  return khung || '—';
}

