export type MauTrangThai =
  | 'green'
  | 'orange'
  | 'red'
  | 'blue'
  | 'purple'
  | 'cyan'
  | 'default';

export interface ThongTinNhanTrangThai {
  nhan: string;
  mau: MauTrangThai;
}

export const NHAN_TRANG_THAI: Record<string, ThongTinNhanTrangThai> = {
  // Trạng thái chung / Tài khoản / Hàng hóa / Khuyến mãi
  HOAT_DONG: { nhan: 'Đang hoạt động', mau: 'green' },
  BI_KHOA: { nhan: 'Đã khóa', mau: 'red' },
  KHOA: { nhan: 'Đã khóa', mau: 'red' },
  NGUNG_HOAT_DONG: { nhan: 'Ngưng hoạt động', mau: 'default' },
  DANG_BAN: { nhan: 'Đang bán', mau: 'green' },
  NGUNG_BAN: { nhan: 'Ngừng bán', mau: 'red' },
  HIEU_LUC: { nhan: 'Đang hiệu lực', mau: 'green' },
  TAM_DUNG: { nhan: 'Tạm dừng', mau: 'orange' },
  HET_HAN: { nhan: 'Hết hạn', mau: 'default' },

  // Loại hàng hóa
  THUONG: { nhan: 'Hàng thường', mau: 'default' },
  CAN_KY: { nhan: 'Hàng cân ký', mau: 'blue' },
  COMBO: { nhan: 'Combo', mau: 'purple' },
  DICH_VU: { nhan: 'Dịch vụ', mau: 'cyan' },

  // Loại khuyến mãi
  GIAM_PHAN_TRAM: { nhan: 'Giảm theo %', mau: 'blue' },
  GIAM_SO_TIEN: { nhan: 'Giảm số tiền', mau: 'green' },
  HA_GIA: { nhan: 'Hạ giá bán', mau: 'orange' },
  GIAM_THEO_HOA_DON: { nhan: 'Giảm theo hóa đơn', mau: 'purple' },

  // Kho, Lô hàng, Cảnh báo
  CON_HAN: { nhan: 'Còn hạn', mau: 'green' },
  CAN_DATE_2: { nhan: 'Cận hạn (Mức 2)', mau: 'orange' },
  CAN_DATE_1: { nhan: 'Sát hạn (Mức 1)', mau: 'red' },
  HET_TON: { nhan: 'Hết tồn', mau: 'default' },
  CON_HANG: { nhan: 'Còn hàng', mau: 'green' },
  HET_HANG: { nhan: 'Hết hàng', mau: 'default' },
  CAN_DATE: { nhan: 'Cận hạn sử dụng', mau: 'orange' },
  DA_HUY: { nhan: 'Đã hủy', mau: 'red' },
  TON_THAP: { nhan: 'Tồn kho thấp', mau: 'orange' },
  LECH_DIEM: { nhan: 'Lệch sổ điểm', mau: 'red' },
  KHAN_CAP: { nhan: 'Khẩn cấp', mau: 'red' },
  NGUY_HIEM: { nhan: 'Nguy hiểm', mau: 'red' },
  CANH_BAO: { nhan: 'Cảnh báo', mau: 'orange' },
  THONG_TIN: { nhan: 'Thông tin', mau: 'blue' },

  // Phiếu / Đơn đặt / Kiểm kê / Điều chỉnh
  NHAP: { nhan: 'Bản nháp', mau: 'default' },
  DA_GUI: { nhan: 'Đã gửi NCC', mau: 'blue' },
  DU: { nhan: 'Nhận đủ', mau: 'green' },
  THIEU: { nhan: 'Nhận thiếu', mau: 'orange' },
  HONG: { nhan: 'Có hàng hỏng', mau: 'red' },
  THIEU_VA_LOI: { nhan: 'Thiếu & Lỗi', mau: 'orange' },
  SAI_HANG: { nhan: 'Sai hàng', mau: 'purple' },
  CHO_DUYET: { nhan: 'Chờ duyệt', mau: 'orange' },
  DA_DUYET: { nhan: 'Đã duyệt', mau: 'green' },
  TU_CHOI: { nhan: 'Từ chối', mau: 'red' },
  CHO_XAC_NHAN: { nhan: 'Chờ xác nhận', mau: 'orange' },
  DA_XAC_NHAN: { nhan: 'Đã xác nhận', mau: 'green' },
  DANG_KIEM: { nhan: 'Đang kiểm kê', mau: 'blue' },
  CHO_DOI_SOAT: { nhan: 'Chờ xác nhận thiếu/lỗi', mau: 'orange' },
  CHO_NHAP_GIA_NCC: { nhan: 'Chờ nhập giá NCC', mau: 'cyan' },
  HOAN_TAT: { nhan: 'Hoàn tất', mau: 'green' },

  // Loại kiểm kê (đã gộp thống nhất 1 luồng theo lô FEFO; giữ tương thích nhãn cũ)
  CHI_TIET: { nhan: 'Kiểm kê theo lô FEFO', mau: 'green' },
  NHANH: { nhan: 'Kiểm kê kho (cũ)', mau: 'default' },
  THEO_NHOM: { nhan: 'Theo nhóm hàng', mau: 'blue' },
  TOAN_BO: { nhan: 'Toàn bộ kho', mau: 'purple' },
  DOT_XUAT: { nhan: 'Kiểm đột xuất', mau: 'orange' },
  THEO_KHU_VUC: { nhan: 'Theo khu vực', mau: 'cyan' },

  // Ca làm việc & Hóa đơn & Thanh toán
  DANG_MO: { nhan: 'Đang mở ca', mau: 'blue' },
  DA_KET: { nhan: 'Đã kết ca', mau: 'green' },
  KHONG_CHENH_LECH: { nhan: 'Không chênh lệch', mau: 'green' },
  CHUA_XU_LY: { nhan: 'Chưa xử lý', mau: 'orange' },
  DA_TIM_DU: { nhan: 'Đã tìm đủ', mau: 'green' },
  DA_XAC_NHAN_CHENH_LECH: { nhan: 'Đã xác nhận chênh lệch', mau: 'blue' },
  DA_THANH_TOAN: { nhan: 'Đã thanh toán', mau: 'green' },
  CHO_THANH_TOAN: { nhan: 'Chờ thanh toán', mau: 'orange' },
  XAC_NHAN_TU_DONG: { nhan: 'Xác nhận tự động', mau: 'green' },
  XAC_NHAN_TAY: { nhan: 'Xác nhận thủ công', mau: 'blue' },
  TIEN_MAT: { nhan: 'Tiền mặt', mau: 'green' },
  CHUYEN_KHOAN: { nhan: 'Chuyển khoản QR', mau: 'blue' },

  // Đồng bộ Offline POS & Vận hành
  CHO_GUI: { nhan: 'Chờ đồng bộ', mau: 'orange' },
  DANG_GUI: { nhan: 'Đang đồng bộ', mau: 'blue' },
  LOI: { nhan: 'Lỗi đồng bộ', mau: 'red' },
  THANH_CONG: { nhan: 'Thành công', mau: 'green' },
  THAT_BAI: { nhan: 'Thất bại', mau: 'red' },
  KHOE: { nhan: 'Hoạt động tốt', mau: 'green' },
  SUY_GIAM: { nhan: 'Suy giảm', mau: 'orange' },

  // Vai trò hệ thống
  QUAN_LY: { nhan: 'Quản lý', mau: 'purple' },
  THU_NGAN: { nhan: 'Thu ngân', mau: 'blue' },
  KIEM_KHO: { nhan: 'Kiểm kho', mau: 'cyan' },
  NHAN_VIEN: { nhan: 'Nhân viên', mau: 'default' },
  THU_KHO: { nhan: 'Thủ kho', mau: 'cyan' },
  KE_TOAN: { nhan: 'Kế toán', mau: 'green' },

  // Kênh bán hàng & Đơn hàng Online
  POS: { nhan: 'Tại quầy (POS)', mau: 'blue' },
  ONLINE: { nhan: 'Bán online (Web)', mau: 'green' },
  DANG_CHUAN_BI: { nhan: 'Đang chuẩn bị', mau: 'blue' },
  DANG_GIAO: { nhan: 'Đang giao hàng', mau: 'cyan' },
  HOAN_THANH: { nhan: 'Hoàn thành', mau: 'green' },
  CHUA_THANH_TOAN: { nhan: 'Chưa thanh toán', mau: 'default' },
  COD: { nhan: 'Tiền mặt khi nhận (COD)', mau: 'green' },
  SEPAY_QR: { nhan: 'Chuyển khoản VietQR', mau: 'blue' },
  GIAO_TAN_NOI: { nhan: 'Giao tận nơi', mau: 'green' },
  NHAN_TAI_QUAY: { nhan: 'Nhận tại siêu thị', mau: 'cyan' },
  DON_ONLINE_MOI: { nhan: 'Đơn online mới', mau: 'green' },
  HIEN_THI: { nhan: 'Đang hiển thị', mau: 'green' },
  DA_AN: { nhan: 'Đã ẩn', mau: 'default' },

  // Lệnh kiểm kê giao ca & trạng thái kiểm đếm
  CHO_KIEM_DEM: { nhan: 'Chờ kiểm đếm', mau: 'orange' },
  DANG_KIEM_DEM: { nhan: 'Đang kiểm đếm', mau: 'blue' },
  GIAO_CA: { nhan: 'Kiểm kê giao ca', mau: 'cyan' },
  HET_HAN_RESET: { nhan: 'Hết hạn tự reset', mau: 'red' },
};

export function layNhanTrangThai(ma?: string | null): ThongTinNhanTrangThai {
  if (!ma) return { nhan: 'Không xác định', mau: 'default' };
  const tim = NHAN_TRANG_THAI[ma];
  if (tim) return tim;
  return { nhan: ma, mau: 'default' };
}

export function layNhanTrangThaiDonHang(ma?: string | null): ThongTinNhanTrangThai {
  if (ma === 'LOI') return { nhan: 'Có hàng lỗi', mau: 'red' };
  return layNhanTrangThai(ma);
}

