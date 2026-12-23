/**
 * @file seed-demo.ts
 * @description Nạp dữ liệu demo đầy đủ cho toàn bộ các báo cáo và chức năng nghiệp vụ (Idempotent — chạy lặp không trùng lặp).
 * Bao gồm:
 * - Nền tảng: Chi nhánh, Vai trò, Quyền, Tài khoản (admin, thungan01, kho01), Lịch làm việc, Cấu hình, Mức Voucher
 * - Danh mục & Kho: 6 Nhóm hàng, 15 Sản phẩm (đa ĐVT, cân ký, Còn hàng / Sắp hết / Hết hàng / Cận date / Hết hạn), Lịch sử đổi giá
 * - Mua hàng & NCC: 4 NCC (liên kết đa NCC cho cùng sản phẩm), 6 Đơn đặt hàng (NHAP/DA_GUI/DU/THIEU),
 *   5 Phiếu nhận hàng (4 HOAN_TAT nhiều mốc giá + 1 CHO_NHAP_GIA_NCC), 2 Phiếu trả hàng NCC, Sổ Công nợ NCC
 * - Bán hàng & Ca: 4 Ca làm việc (3 DA_KET + 1 CHO_XAC_NHAN), 18 Hóa đơn hoàn tất phủ 14 ngày & đủ 7 thứ trong tuần
 *   (Tiền mặt + Chuyển khoản QR + Kết hợp + Tích/Đổi điểm), 1 Hóa đơn hủy, 1 Phiếu đổi trả khách hàng
 * - Kiểm kê & Cận date: 2 Kế hoạch kiểm kê, 2 Phiếu kiểm kê (có chênh lệch thừa/thiếu), 2 Phiếu điều chỉnh (DA_DUYET & CHO_DUYET),
 *   2 Phiếu hủy hàng (HOAN_TAT & CHO_DUYET), Danh sách soát hạn hôm nay
 * - Thông báo & Nhật ký: 8 Cảnh báo/Thông báo đủ 5 nhóm & 3 mức độ, 5 bản ghi Nhật ký hệ thống
 */

import {
  DonViGiamGia,
  HinhThucDoiTra,
  HinhThucNhanHangOnline,
  KenhBanHang,
  KenhGuiDon,
  KetQuaNhanHang,
  KieuKiemKe,
  LoaiBienDongDiem,
  LoaiBienDongTon,
  LoaiCanhBao,
  LoaiCongNoNCC,
  LoaiDieuKienKhuyenMai,
  LoaiHang,
  LoaiKhuyenMai,
  LyDoChiTietHuyHang,
  LyDoTraHang,
  MucDoNghiemTrong,
  NhomThongBao,
  PhuongThucTT,
  PhuongThucThanhToanOnline,
  PrismaClient,
  TrangThaiCa,
  TrangThaiDonHang,
  TrangThaiDonHangOnline,
  TrangThaiHoaDon,
  TrangThaiLo,
  TrangThaiPhieu,
  TrangThaiPhieuNhan,
  TrangThaiQR,
  TrangThaiThanhToanOnline,
} from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();
/** Mốc thời gian trần tuyệt đối của lần chạy seed: mọi dữ liệu giao dịch/lịch sử đều phải <= MOC_HIEN_TAI */
const MOC_HIEN_TAI = new Date();
const MOC_TRAN_AN_TOAN = new Date(MOC_HIEN_TAI.getTime() - 60 * 1000); // lùi 1 phút để không bao giờ vượt hiện tại

function boDauTiengViet(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

/** Trả về Date 00:00:00 UTC cộng/trừ số ngày so với hôm nay (dùng cho cột @db.Date như hạn sử dụng / khuyến mãi). */
function congNgay(soNgay: number): Date {
  const vnNow = new Date(MOC_HIEN_TAI.getTime() + 7 * 3600 * 1000);
  vnNow.setUTCDate(vnNow.getUTCDate() + soNgay);
  const yyyy = vnNow.getUTCFullYear();
  const mm = String(vnNow.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vnNow.getUTCDate()).padStart(2, '0');
  return new Date(`${yyyy}-${mm}-${dd}T00:00:00.000Z`);
}

/**
 * Tạo mốc thời gian quá khứ chính xác theo giờ Việt Nam (UTC+7), cách hôm nay `soNgay` ngày (<= 0).
 * Bắt buộc kẹp trần <= MOC_TRAN_AN_TOAN để KHÔNG BAO GIỜ có bản ghi lịch sử nào vượt quá thời gian hiện tại.
 */
function thoiGianVn(soNgay: number, gioVn: number, phutVn = 0): Date {
  const ngayAnToan = Math.min(0, soNgay);
  const nowVn = new Date(MOC_HIEN_TAI.getTime() + 7 * 3600 * 1000);
  nowVn.setUTCDate(nowVn.getUTCDate() + ngayAnToan);
  const yyyy = nowVn.getUTCFullYear();
  const mm = String(nowVn.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(nowVn.getUTCDate()).padStart(2, '0');
  const hh = String(Math.max(0, Math.min(23, gioVn))).padStart(2, '0');
  const mi = String(Math.max(0, Math.min(59, phutVn))).padStart(2, '0');
  const ketQua = new Date(`${yyyy}-${mm}-${dd}T${hh}:${mi}:00.000+07:00`);
  if (ketQua.getTime() > MOC_TRAN_AN_TOAN.getTime()) {
    return new Date(MOC_TRAN_AN_TOAN.getTime());
  }
  return ketQua;
}

/** Trả về mốc thời gian cách thời điểm hiện tại `soPhutTruoc` phút (luôn < hiện tại). */
function truPhutTuHienTai(soPhutTruoc: number): Date {
  return new Date(MOC_HIEN_TAI.getTime() - Math.max(1, soPhutTruoc) * 60 * 1000);
}

/** Số phút đã trôi qua trong ngày hôm nay theo giờ Việt Nam (0..1439). */
function laySoPhutTrongNgayVnHienTai(): number {
  const vn = new Date(MOC_HIEN_TAI.getTime() + 7 * 3600 * 1000);
  return vn.getUTCHours() * 60 + vn.getUTCMinutes();
}

async function damBaoDuLieuNenTang() {
  // Đảm bảo PostgreSQL extension unaccent luôn tồn tại sau migrate reset
  await prisma.$executeRawUnsafe('CREATE EXTENSION IF NOT EXISTS unaccent;');

  const chiNhanh = await prisma.chiNhanh.upsert({
    where: { ma: 'CN01' },
    update: {},
    create: {
      ma: 'CN01',
      ten: 'Siêu thị Mini Bình An',
      tao_boi: 'SEED_DEMO',
    },
  });

  const vaiTroQuanLy = await prisma.vaiTro.upsert({
    where: { ma: 'QUAN_LY' },
    update: { ten: 'Quản lý / Chủ cửa hàng' },
    create: { ma: 'QUAN_LY', ten: 'Quản lý / Chủ cửa hàng' },
  });

  const vaiTroThuNgan = await prisma.vaiTro.upsert({
    where: { ma: 'THU_NGAN' },
    update: { ten: 'Thu ngân' },
    create: { ma: 'THU_NGAN', ten: 'Thu ngân' },
  });

  const vaiTroKiemKho = await prisma.vaiTro.upsert({
    where: { ma: 'KIEM_KHO' },
    update: { ten: 'Kiểm kho' },
    create: { ma: 'KIEM_KHO', ten: 'Kiểm kho' },
  });

  const danhSachQuyen = [
    { ma: 'danh_muc.ghi', mo_ta: 'Tạo, sửa danh mục, nhóm hàng, loại hàng' },
    { ma: 'gia.sua', mo_ta: 'Sửa giá bán, xem lịch sử đổi giá' },
    { ma: 'gia.giam_tay', mo_ta: 'Giảm giá tay cho đơn hàng/dòng hàng' },
    { ma: 'mua_hang.ghi', mo_ta: 'Lập, sửa, gửi đơn đặt hàng và trả hàng NCC' },
    { ma: 'nhan_hang.ghi', mo_ta: 'Tạo phiếu nhận hàng, đối soát số lượng (ẩn giá nhập)' },
    { ma: 'nhap_hang.nhap_gia', mo_ta: 'Nhập và cập nhật giá nhập nhà cung cấp sau đối soát phiếu nhận' },
    { ma: 'can_date.xu_ly', mo_ta: 'Xử lý hàng cận date (hạ giá, combo)' },
    { ma: 'kiem_ke.ke_hoach', mo_ta: 'Lên kế hoạch kiểm kê' },
    { ma: 'kiem_ke.thuc_hien', mo_ta: 'Kiểm kê, lập phiếu điều chỉnh, soát hạn, lập phiếu hủy chờ duyệt' },
    { ma: 'kho.xem', mo_ta: 'Xem tồn kho, danh sách lô hàng FEFO và cảnh báo cận date (ẩn giá nhập/giá vốn)' },
    { ma: 'kho.duyet', mo_ta: 'Duyệt điều chỉnh, xác nhận hủy hàng' },
    { ma: 'hoa_don.huy_doi_tra_duyet', mo_ta: 'Hủy hóa đơn, duyệt đổi trả' },
    { ma: 'ca.xac_nhan_chenh_lech', mo_ta: 'Xác nhận chênh lệch ca' },
    { ma: 'tai_khoan.quan_ly', mo_ta: 'Tạo tài khoản, đặt lại mật khẩu, khóa tài khoản' },
    { ma: 'ca.lap_lich', mo_ta: 'Lập lịch làm việc ca nhân viên' },
    { ma: 'bao_cao.ban_hang_kho', mo_ta: 'Báo cáo bán hàng và kho' },
    { ma: 'bao_cao.tai_chinh', mo_ta: 'Báo cáo tài chính, dòng tiền, công nợ' },
    { ma: 'cau_hinh.diem_voucher', mo_ta: 'Cấu hình tích điểm, voucher' },
    { ma: 'khach_hang.quan_ly', mo_ta: 'Xem hồ sơ, lịch sử mua và điểm' },
    { ma: 'khach_hang.dieu_chinh_diem', mo_ta: 'Điều chỉnh điểm thủ công' },
    { ma: 'ban_hang.ban', mo_ta: 'Mở/kết ca, tạo hóa đơn bán hàng, thanh toán QR và in lại hóa đơn tại POS' },
    { ma: 'ban_hang.tich_diem', mo_ta: 'Đăng ký khách, tích điểm, đổi điểm tại quầy' },
    { ma: 'don_online.xu_ly', mo_ta: 'Xem và chuẩn bị hàng (soạn hàng FEFO) cho đơn hàng online' },
    { ma: 'don_online.hoan_thanh', mo_ta: 'Hoàn thành xuất hóa đơn, xác nhận thanh toán tay và hủy đơn hàng online' },
  ];

  for (const q of danhSachQuyen) {
    await prisma.quyen.upsert({
      where: { ma: q.ma },
      update: { mo_ta: q.mo_ta },
      create: q,
    });
    await prisma.vaiTroQuyen.upsert({
      where: { vai_tro_id_quyen_ma: { vai_tro_id: vaiTroQuanLy.id, quyen_ma: q.ma } },
      update: {},
      create: { vai_tro_id: vaiTroQuanLy.id, quyen_ma: q.ma },
    });
  }

  const quyenThuNgan = ['ban_hang.ban', 'ban_hang.tich_diem', 'gia.giam_tay'];
  await prisma.vaiTroQuyen.deleteMany({
    where: { vai_tro_id: vaiTroThuNgan.id, quyen_ma: { notIn: quyenThuNgan } },
  });
  for (const qMa of quyenThuNgan) {
    await prisma.vaiTroQuyen.upsert({
      where: { vai_tro_id_quyen_ma: { vai_tro_id: vaiTroThuNgan.id, quyen_ma: qMa } },
      update: {},
      create: { vai_tro_id: vaiTroThuNgan.id, quyen_ma: qMa },
    });
  }

  const quyenKiemKho = ['kiem_ke.thuc_hien', 'kho.xem', 'nhan_hang.ghi', 'don_online.xu_ly'];
  await prisma.vaiTroQuyen.deleteMany({
    where: { vai_tro_id: vaiTroKiemKho.id, quyen_ma: { notIn: quyenKiemKho } },
  });
  for (const qMa of quyenKiemKho) {
    await prisma.vaiTroQuyen.upsert({
      where: { vai_tro_id_quyen_ma: { vai_tro_id: vaiTroKiemKho.id, quyen_ma: qMa } },
      update: {},
      create: { vai_tro_id: vaiTroKiemKho.id, quyen_ma: qMa },
    });
  }

  const adminPass = await argon2.hash('Admin@12345');
  const pinHash = await argon2.hash('123456');
  const nvPass = await argon2.hash('NhanVien@123');

  const admin = await prisma.taiKhoan.upsert({
    where: { ten_dang_nhap: 'admin' },
    update: {},
    create: {
      chi_nhanh_id: chiNhanh.id,
      ma_tk: 'TK-QL01',
      ho_ten: 'Quản lý Hệ thống',
      ten_dang_nhap: 'admin',
      mat_khau_bam: adminPass,
      ma_pin_bam: pinHash,
      vai_tro_id: vaiTroQuanLy.id,
      bat_buoc_doi_mk: true,
      tao_boi: 'SEED_DEMO',
    },
  });

  const thuNgan01 = await prisma.taiKhoan.upsert({
    where: { ten_dang_nhap: 'thungan01' },
    update: { vai_tro_id: vaiTroThuNgan.id },
    create: {
      chi_nhanh_id: chiNhanh.id,
      ma_tk: 'TK-NV01',
      ho_ten: 'Nguyễn Thị Lan (Thu ngân)',
      ten_dang_nhap: 'thungan01',
      mat_khau_bam: nvPass,
      vai_tro_id: vaiTroThuNgan.id,
      so_dien_thoai: '0909111222',
      bat_buoc_doi_mk: false,
      tao_boi: 'SEED_DEMO',
    },
  });

  const kho01 = await prisma.taiKhoan.upsert({
    where: { ten_dang_nhap: 'kho01' },
    update: { vai_tro_id: vaiTroKiemKho.id, ho_ten: 'Trần Văn Minh (Kiểm kho)' },
    create: {
      chi_nhanh_id: chiNhanh.id,
      ma_tk: 'TK-NV02',
      ho_ten: 'Trần Văn Minh (Kiểm kho)',
      ten_dang_nhap: 'kho01',
      mat_khau_bam: nvPass,
      vai_tro_id: vaiTroKiemKho.id,
      so_dien_thoai: '0909333444',
      bat_buoc_doi_mk: false,
      tao_boi: 'SEED_DEMO',
    },
  });

  const thuNgan02 = await prisma.taiKhoan.upsert({
    where: { ten_dang_nhap: 'thungan02' },
    update: { vai_tro_id: vaiTroThuNgan.id },
    create: {
      chi_nhanh_id: chiNhanh.id,
      ma_tk: 'TK-NV03',
      ho_ten: 'Phạm Thị Hoa (Thu ngân)',
      ten_dang_nhap: 'thungan02',
      mat_khau_bam: nvPass,
      vai_tro_id: vaiTroThuNgan.id,
      so_dien_thoai: '0909555666',
      bat_buoc_doi_mk: false,
      tao_boi: 'SEED_DEMO',
    },
  });

  const kho02 = await prisma.taiKhoan.upsert({
    where: { ten_dang_nhap: 'kho02' },
    update: { vai_tro_id: vaiTroKiemKho.id, ho_ten: 'Lê Đức Anh (Kiểm kho & Online)' },
    create: {
      chi_nhanh_id: chiNhanh.id,
      ma_tk: 'TK-NV04',
      ho_ten: 'Lê Đức Anh (Kiểm kho & Online)',
      ten_dang_nhap: 'kho02',
      mat_khau_bam: nvPass,
      vai_tro_id: vaiTroKiemKho.id,
      so_dien_thoai: '0909777888',
      bat_buoc_doi_mk: false,
      tao_boi: 'SEED_DEMO',
    },
  });

  await prisma.taiKhoan.upsert({
    where: { ten_dang_nhap: 'kiemkho01' },
    update: { vai_tro_id: vaiTroKiemKho.id },
    create: {
      chi_nhanh_id: chiNhanh.id,
      ma_tk: 'TK-KK01',
      ho_ten: 'Nguyễn Văn Hùng (Kiểm kho)',
      ten_dang_nhap: 'kiemkho01',
      mat_khau_bam: nvPass,
      vai_tro_id: vaiTroKiemKho.id,
      so_dien_thoai: '0909888999',
      bat_buoc_doi_mk: false,
      tao_boi: 'SEED_DEMO',
    },
  });

  // Dọn lịch làm việc tương lai cũ do SEED_DEMO từng tạo (nếu có) để đảm bảo 100% lịch sử <= hôm nay
  await prisma.lichLamViec.deleteMany({
    where: {
      chi_nhanh_id: chiNhanh.id,
      tao_boi: 'SEED_DEMO',
      ngay: { gt: congNgay(0) },
    },
  });

  // Lịch làm việc 15 ngày quá khứ gần nhất (-14..0, tuyệt đối không vượt qua ngày hôm nay)
  for (let offset = -14; offset <= 0; offset++) {
    const ngay = congNgay(offset);
    for (const [tk, bd, kt, gc] of [
      [thuNgan01, '07:00', '15:00', 'Ca sáng quầy POS-01'],
      [thuNgan02, '14:30', '21:30', 'Ca chiều quầy POS-02'],
      [kho01, '07:30', '15:30', 'Ca sáng kho & nhập hàng'],
      [kho02, '13:00', '21:00', 'Ca chiều kho & xử lý đơn Online'],
    ] as const) {
      const tonTai = await prisma.lichLamViec.findFirst({
        where: { chi_nhanh_id: chiNhanh.id, tai_khoan_id: tk.id, ngay, gio_bat_dau: bd },
      });
      if (!tonTai) {
        await prisma.lichLamViec.create({
          data: {
            chi_nhanh_id: chiNhanh.id,
            tai_khoan_id: tk.id,
            ngay,
            gio_bat_dau: bd,
            gio_ket_thuc: kt,
            ghi_chu: gc,
            tao_boi: 'SEED_DEMO',
          },
        });
      }
    }
  }

  const cauHinhMau = [
    { nhom: 'CA', ten: 'ca.nguong_chenh_lech.tien_mat', giaTri: '50000', kieu: 'NUMBER', moTa: 'Ngưỡng chênh lệch tiền mặt cần duyệt' },
    { nhom: 'CA', ten: 'ca.nguong_chenh_lech.chuyen_khoan', giaTri: '0', kieu: 'NUMBER', moTa: 'Ngưỡng chênh lệch chuyển khoản cần duyệt' },
    { nhom: 'GIAM_GIA', ten: 'giam_gia.tran', giaTri: '20', kieu: 'NUMBER', moTa: 'Trần giảm giá tối đa cho quản lý (%)' },
    { nhom: 'GIAM_GIA', ten: 'giam_gia.han_muc_nhan_vien', giaTri: '5', kieu: 'NUMBER', moTa: 'Hạn mức nhân viên tự giảm (%)' },
    { nhom: 'GIAM_GIA', ten: 'giam_gia.han_muc_nhan_vien_tien', giaTri: '20000', kieu: 'NUMBER', moTa: 'Hạn mức nhân viên tự giảm theo số tiền (VND/dòng)' },
    { nhom: 'TON', ten: 'ton.nguong_an_toan_mac_dinh', giaTri: '5', kieu: 'NUMBER', moTa: 'Ngưỡng tồn an toàn mặc định' },
    { nhom: 'MUA_HANG', ten: 'mua.nguong_bien_dong_gia_phan_tram', giaTri: '10', kieu: 'NUMBER', moTa: 'Ngưỡng cảnh báo biến động giá nhập (%)' },
    { nhom: 'CAN_DATE', ten: 'can_date.chu_ky_soat_muc_1_ngay', giaTri: '1', kieu: 'NUMBER', moTa: 'Chu kỳ soát hạn mức 1 (ngày)' },
    { nhom: 'CAN_DATE', ten: 'can_date.chu_ky_soat_muc_2_ngay', giaTri: '3', kieu: 'NUMBER', moTa: 'Chu kỳ soát hạn mức 2 (ngày)' },
    { nhom: 'DIEM', ten: 'diem.so_tien_moi_diem', giaTri: '10000', kieu: 'NUMBER', moTa: 'Số tiền thanh toán đổi 1 điểm (VND)' },
    { nhom: 'DIEM', ten: 'diem.han_dung_ngay', giaTri: '0', kieu: 'NUMBER', moTa: 'Hạn dùng điểm (0 là không hết hạn)' },
    { nhom: 'QR', ten: 'qr.thoi_gian_hieu_luc_phut', giaTri: '15', kieu: 'NUMBER', moTa: 'Thời gian hiệu lực mã QR (phút)' },
    { nhom: 'QR', ten: 'qr.chu_ky_hoi_sepay_giay', giaTri: '10', kieu: 'NUMBER', moTa: 'Chu kỳ hỏi giao dịch SePay (giây)' },
    { nhom: 'PIN', ten: 'pin.so_lan_sai_toi_da', giaTri: '5', kieu: 'NUMBER', moTa: 'Số lần sai PIN tối đa trước khi khóa tạm' },
    { nhom: 'HE_THONG', ten: 'he_thong.so_ngay_luu_thung_rac', giaTri: '30', kieu: 'NUMBER', moTa: 'Số ngày giữ dữ liệu trong thùng rác trước khi xóa vĩnh viễn' },
    { nhom: 'HE_THONG', ten: 'he_thong.so_ngay_luu_thong_bao', giaTri: '30', kieu: 'NUMBER', moTa: 'Số ngày tự động giữ thông báo/cảnh báo trước khi dọn (15-30 ngày)' },
    { nhom: 'CUA_HANG', ten: 'cua_hang.ten', giaTri: 'Siêu thị Mini KeyMart', kieu: 'STRING', moTa: 'Tên hiển thị cửa hàng trên Website & Hóa đơn' },
    { nhom: 'CUA_HANG', ten: 'cua_hang.dia_chi', giaTri: '128 Nguyễn Đình Chiểu, Phường Đa Kao, Quận 1, TP. Hồ Chí Minh', kieu: 'STRING', moTa: 'Địa chỉ siêu thị hiển thị trên Website' },
    { nhom: 'CUA_HANG', ten: 'cua_hang.hotline', giaTri: '1900 8899', kieu: 'STRING', moTa: 'Số hotline hỗ trợ khách hàng' },
    { nhom: 'CUA_HANG', ten: 'cua_hang.email', giaTri: 'hotro@keymart.vn', kieu: 'STRING', moTa: 'Email liên hệ CSKH' },
    { nhom: 'CUA_HANG', ten: 'cua_hang.gio_mo_cua', giaTri: '07:00 - 22:00 (Thứ 2 - Chủ nhật)', kieu: 'STRING', moTa: 'Khung giờ hoạt động của cửa hàng' },
    { nhom: 'ONLINE', ten: 'online.phi_giao_hang', giaTri: '15000', kieu: 'NUMBER', moTa: 'Phí giao hàng tận nơi mặc định (VND)' },
    { nhom: 'ONLINE', ten: 'online.mien_phi_giao_tu', giaTri: '200000', kieu: 'NUMBER', moTa: 'Giá trị đơn hàng tối thiểu được miễn phí giao hàng (VND)' },
  ];

  for (const ch of cauHinhMau) {
    await prisma.cauHinh.upsert({
      where: { chi_nhanh_id_ten_tham_so: { chi_nhanh_id: chiNhanh.id, ten_tham_so: ch.ten } },
      update: {},
      create: {
        chi_nhanh_id: chiNhanh.id,
        nhom: ch.nhom,
        ten_tham_so: ch.ten,
        gia_tri: ch.giaTri,
        kieu: ch.kieu,
        mo_ta: ch.moTa,
        tao_boi: 'SEED_DEMO',
      },
    });
  }

  const voucherMap = new Map<string, string>();
  for (const vc of [
    { ma: 'VC100', diem: 100, giam: BigInt(20000) },
    { ma: 'VC200', diem: 200, giam: BigInt(30000) },
    { ma: 'VC300', diem: 300, giam: BigInt(50000) },
  ]) {
    let hienCo = await prisma.mucVoucher.findFirst({
      where: { chi_nhanh_id: chiNhanh.id, ma_muc: vc.ma, da_xoa_vinh_vien_luc: null },
    });
    if (!hienCo) {
      hienCo = await prisma.mucVoucher.create({
        data: {
          chi_nhanh_id: chiNhanh.id,
          ma_muc: vc.ma,
          so_diem_can: vc.diem,
          so_tien_giam: vc.giam,
          kich_hoat: true,
          tao_boi: 'SEED_DEMO',
        },
      });
    }
    voucherMap.set(vc.ma, hienCo.id);
  }

  return { chiNhanh, admin, thuNgan01, thuNgan02, kho01, kho02, voucherMap };
}

async function main() {
  console.log('=== BẮT ĐẦU NẠP DỮ LIỆU DEMO ĐẦY ĐỦ (IDEMPOTENT, 100% QUÁ KHỨ <= HIỆN TẠI) ===');
  const { chiNhanh, admin, thuNgan01, thuNgan02, kho01, kho02, voucherMap } = await damBaoDuLieuNenTang();
  const cnId = chiNhanh.id;

  // ============================================================================
  // 1. NHÓM HÀNG (6 nhóm)
  // ============================================================================
  const nhomMau = [
    { ma: 'NH-DOUONG', ten: 'Nước giải khát & Sữa', moTa: 'Sữa tươi, nước suối, trà đóng chai, nước ngọt', lo: true, hsd: true, cb1: 7, cb2: 30 },
    { ma: 'NH-BANHKEO', ten: 'Bánh kẹo & Đồ ăn vặt', moTa: 'Bánh quy, snack, socola, kẹo', lo: true, hsd: true, cb1: 10, cb2: 30 },
    { ma: 'NH-MIANLIEN', ten: 'Mì ăn liền & Đồ khô', moTa: 'Mì gói, miến, phở ăn liền, gạo', lo: true, hsd: true, cb1: 14, cb2: 45 },
    { ma: 'NH-GIAVI', ten: 'Gia vị & Dầu ăn', moTa: 'Nước mắm, dầu ăn, hạt nêm, đường', lo: true, hsd: true, cb1: 15, cb2: 60 },
    { ma: 'NH-RAUCU', ten: 'Rau củ quả & Trái cây', moTa: 'Hàng tươi sống cân ký theo ngày', lo: true, hsd: true, cb1: 2, cb2: 5 },
    { ma: 'NH-HOAMYPHAM', ten: 'Hóa mỹ phẩm & Gia dụng', moTa: 'Nước rửa chén, bột giặt, dầu gội, khăn giấy', lo: false, hsd: false, cb1: 30, cb2: 90 },
  ];

  const nhomMap = new Map<string, string>();
  for (const n of nhomMau) {
    let rec = await prisma.nhomHang.findFirst({
      where: { chi_nhanh_id: cnId, ma_nhom: n.ma, da_xoa_vinh_vien_luc: null },
    });
    if (!rec) {
      rec = await prisma.nhomHang.create({
        data: {
          chi_nhanh_id: cnId,
          ma_nhom: n.ma,
          ten_nhom: n.ten,
          mo_ta: n.moTa,
          bat_buoc_lo: n.lo,
          bat_buoc_han_dung: n.hsd,
          kieu_kiem_ke: KieuKiemKe.NHANH,
          muc_canh_bao_1: n.cb1,
          muc_canh_bao_2: n.cb2,
          chu_ky_kiem_ke: 30,
          trang_thai: 'DANG_BAN',
          tao_boi: 'SEED_DEMO',
        },
      });
    }
    nhomMap.set(n.ma, rec.id);
  }
  console.log(`✓ Đã kiểm tra/tạo ${nhomMap.size} nhóm hàng.`);

  // ============================================================================
  // 2. HÀNG HÓA (15 sản phẩm đa dạng: đa ĐVT, cân ký, Còn hàng / Sắp hết / Hết hàng / Cận date / Hết hạn)
  // ============================================================================
  interface MauSanPham {
    maHang: string;
    tenHang: string;
    nhomMa: string;
    loaiHang: LoaiHang;
    donViCoSo: string;
    maVach: string;
    giaBan: number;
    tonToiThieu: number;
    donViPhu?: Array<{ maDv: string; tenDv: string; heSo: number; maVach: string; giaBan: number }>;
    loList: Array<{ maLo: string; slTon: number; giaVon: number; hanNgay: number | null; trangThai: TrangThaiLo }>;
  }

  const sanPhamMau: MauSanPham[] = [
    {
      maHang: 'SP-DEMO-01',
      tenHang: 'Sữa tươi Vinamilk 100% không đường 180ml',
      nhomMa: 'NH-DOUONG',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Hộp',
      maVach: '8938501000010',
      giaBan: 9000,
      tonToiThieu: 12,
      donViPhu: [
        { maDv: 'LOC4', tenDv: 'Lốc 4', heSo: 4, maVach: '8938502000017', giaBan: 34000 },
        { maDv: 'THUNG48', tenDv: 'Thùng 48', heSo: 48, maVach: '8938503000014', giaBan: 390000 },
      ],
      loList: [
        { maLo: 'LO-DEMO-SUA01-A', slTon: 16, giaVon: 7000, hanNgay: 5, trangThai: TrangThaiLo.CAN_DATE_1 },
        { maLo: 'LO-DEMO-SUA01-B', slTon: 80, giaVon: 7200, hanNgay: 120, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-02',
      tenHang: 'Sữa chua uống Probi lốc 5 chai 65ml',
      nhomMa: 'NH-DOUONG',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Lốc',
      maVach: '8938501000027',
      giaBan: 26000,
      tonToiThieu: 8,
      loList: [
        { maLo: 'LO-DEMO-PROBI-A', slTon: 5, giaVon: 20500, hanNgay: 12, trangThai: TrangThaiLo.CAN_DATE_2 },
        { maLo: 'LO-DEMO-PROBI-EX', slTon: 3, giaVon: 20500, hanNgay: -2, trangThai: TrangThaiLo.HET_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-03',
      tenHang: 'Nước khoáng Lavie 500ml',
      nhomMa: 'NH-DOUONG',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Chai',
      maVach: '8938501000034',
      giaBan: 6000,
      tonToiThieu: 24,
      donViPhu: [
        { maDv: 'THUNG24', tenDv: 'Thùng 24', heSo: 24, maVach: '8938502000031', giaBan: 115000 },
      ],
      loList: [
        { maLo: 'LO-DEMO-LAVIE-A', slTon: 72, giaVon: 4000, hanNgay: 240, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-04',
      tenHang: 'Trà xanh Không Độ 455ml',
      nhomMa: 'NH-DOUONG',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Chai',
      maVach: '8938501000041',
      giaBan: 10000,
      tonToiThieu: 12,
      donViPhu: [
        { maDv: 'LOC6', tenDv: 'Lốc 6', heSo: 6, maVach: '8938502000048', giaBan: 56000 },
      ],
      loList: [
        { maLo: 'LO-DEMO-TRA04-A', slTon: 36, giaVon: 7500, hanNgay: 180, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-05',
      tenHang: 'Nước ngọt Coca-Cola lon 320ml',
      nhomMa: 'NH-DOUONG',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Lon',
      maVach: '8938501000058',
      giaBan: 11000,
      tonToiThieu: 12,
      donViPhu: [
        { maDv: 'LOC6', tenDv: 'Lốc 6', heSo: 6, maVach: '8938502000055', giaBan: 62000 },
        { maDv: 'THUNG24', tenDv: 'Thùng 24', heSo: 24, maVach: '8938503000052', giaBan: 228000 },
      ],
      loList: [
        { maLo: 'LO-DEMO-COCA-A', slTon: 48, giaVon: 8200, hanNgay: 200, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-06',
      tenHang: 'Mì Hảo Hảo tôm chua cay 75g',
      nhomMa: 'NH-MIANLIEN',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Gói',
      maVach: '8938501000065',
      giaBan: 4500,
      tonToiThieu: 30,
      donViPhu: [
        { maDv: 'THUNG30', tenDv: 'Thùng 30', heSo: 30, maVach: '8938502000062', giaBan: 125000 },
      ],
      loList: [
        { maLo: 'LO-DEMO-MIHH-A', slTon: 95, giaVon: 3500, hanNgay: 150, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-07',
      tenHang: 'Phở bò Đệ Nhất gói 65g',
      nhomMa: 'NH-MIANLIEN',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Gói',
      maVach: '8938501000072',
      giaBan: 8500,
      tonToiThieu: 10,
      loList: [
        { maLo: 'LO-DEMO-PHODN-A', slTon: 6, giaVon: 6400, hanNgay: 110, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-08',
      tenHang: 'Bánh quy bơ Danisa hộp 200g',
      nhomMa: 'NH-BANHKEO',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Hộp',
      maVach: '8938501000089',
      giaBan: 62000,
      tonToiThieu: 5,
      loList: [
        { maLo: 'LO-DEMO-DANISA-A', slTon: 18, giaVon: 48000, hanNgay: 210, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-09',
      tenHang: 'Snack khoai tây OStar vị tảo biển 90g',
      nhomMa: 'NH-BANHKEO',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Gói',
      maVach: '8938501000096',
      giaBan: 22000,
      tonToiThieu: 10,
      loList: [], // Hết hàng (0) để test lọc Hết hàng & Đề xuất đặt hàng
    },
    {
      maHang: 'SP-DEMO-10',
      tenHang: 'Dầu ăn Neptune Light 1L',
      nhomMa: 'NH-GIAVI',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Chai',
      maVach: '8938501000102',
      giaBan: 59000,
      tonToiThieu: 6,
      loList: [
        { maLo: 'LO-DEMO-NEPTUNE-A', slTon: 24, giaVon: 47000, hanNgay: 300, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-11',
      tenHang: 'Nước mắm Nam Ngư Đệ Nhị 900ml',
      nhomMa: 'NH-GIAVI',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Chai',
      maVach: '8938501000119',
      giaBan: 32000,
      tonToiThieu: 8,
      loList: [
        { maLo: 'LO-DEMO-NAMNGU-A', slTon: 30, giaVon: 25000, hanNgay: 270, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-12',
      tenHang: 'Táo Fuji nhập khẩu (cân ký)',
      nhomMa: 'NH-RAUCU',
      loaiHang: LoaiHang.CAN_KY,
      donViCoSo: 'Kg',
      maVach: '8938501000126',
      giaBan: 69000,
      tonToiThieu: 5,
      loList: [
        { maLo: 'LO-DEMO-TAO-A', slTon: 14.5, giaVon: 52000, hanNgay: 4, trangThai: TrangThaiLo.CAN_DATE_2 },
      ],
    },
    {
      maHang: 'SP-DEMO-13',
      tenHang: 'Cà chua Đà Lạt loại 1 (cân ký)',
      nhomMa: 'NH-RAUCU',
      loaiHang: LoaiHang.CAN_KY,
      donViCoSo: 'Kg',
      maVach: '8938501000133',
      giaBan: 28000,
      tonToiThieu: 5,
      loList: [
        { maLo: 'LO-DEMO-CACHUA-A', slTon: 9.2, giaVon: 19000, hanNgay: 3, trangThai: TrangThaiLo.CAN_DATE_2 },
      ],
    },
    {
      maHang: 'SP-DEMO-14',
      tenHang: 'Nước rửa chén Sunlight Chanh 750g',
      nhomMa: 'NH-HOAMYPHAM',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Chai',
      maVach: '8938501000140',
      giaBan: 36000,
      tonToiThieu: 6,
      loList: [
        { maLo: 'LO-DEMO-SUNLIGHT-A', slTon: 22, giaVon: 28500, hanNgay: null, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-15',
      tenHang: 'Bột giặt OMO Matic cửa trên 3kg',
      nhomMa: 'NH-HOAMYPHAM',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Túi',
      maVach: '8938501000157',
      giaBan: 145000,
      tonToiThieu: 4,
      loList: [
        { maLo: 'LO-DEMO-OMO-A', slTon: 12, giaVon: 118000, hanNgay: null, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    // --- 15 sản phẩm mở rộng toàn bộ 6 ngành hàng (SP-DEMO-16 -> SP-DEMO-30) ---
    {
      maHang: 'SP-DEMO-16',
      tenHang: 'Sữa tươi tiệt trùng TH True Milk ít đường 180ml',
      nhomMa: 'NH-DOUONG',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Hộp',
      maVach: '8938501000164',
      giaBan: 10000,
      tonToiThieu: 16,
      donViPhu: [
        { maDv: 'LOC4', tenDv: 'Lốc 4', heSo: 4, maVach: '8938502000161', giaBan: 38000 },
        { maDv: 'THUNG48', tenDv: 'Thùng 48', heSo: 48, maVach: '8938503000168', giaBan: 435000 },
      ],
      loList: [
        { maLo: 'LO-DEMO-THTM-A', slTon: 12, giaVon: 7800, hanNgay: 6, trangThai: TrangThaiLo.CAN_DATE_1 },
        { maLo: 'LO-DEMO-THTM-B', slTon: 96, giaVon: 7900, hanNgay: 140, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-17',
      tenHang: 'Nước tăng lực RedBull lon 250ml',
      nhomMa: 'NH-DOUONG',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Lon',
      maVach: '8938501000171',
      giaBan: 14000,
      tonToiThieu: 12,
      donViPhu: [
        { maDv: 'LOC6', tenDv: 'Lốc 6', heSo: 6, maVach: '8938502000178', giaBan: 81000 },
        { maDv: 'THUNG24', tenDv: 'Thùng 24', heSo: 24, maVach: '8938503000175', giaBan: 310000 },
      ],
      loList: [
        { maLo: 'LO-DEMO-REDBULL-A', slTon: 60, giaVon: 10800, hanNgay: 220, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-18',
      tenHang: 'Cà phê sữa Highlands lon 235ml',
      nhomMa: 'NH-DOUONG',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Lon',
      maVach: '8938501000188',
      giaBan: 15000,
      tonToiThieu: 12,
      donViPhu: [
        { maDv: 'LOC6', tenDv: 'Lốc 6', heSo: 6, maVach: '8938502000185', giaBan: 86000 },
      ],
      loList: [
        { maLo: 'LO-DEMO-HLCOFFEE-A', slTon: 42, giaVon: 11200, hanNgay: 175, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-19',
      tenHang: 'Bánh quy kem Oreo Vani gói 119.6g',
      nhomMa: 'NH-BANHKEO',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Gói',
      maVach: '8938501000195',
      giaBan: 19000,
      tonToiThieu: 10,
      donViPhu: [
        { maDv: 'LOC6', tenDv: 'Lốc 6', heSo: 6, maVach: '8938502000192', giaBan: 108000 },
      ],
      loList: [
        { maLo: 'LO-DEMO-OREO-A', slTon: 34, giaVon: 14200, hanNgay: 190, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-20',
      tenHang: 'Hạt điều rang muối Bình Phước hũ 250g',
      nhomMa: 'NH-BANHKEO',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Hũ',
      maVach: '8938501000201',
      giaBan: 98000,
      tonToiThieu: 6,
      loList: [
        { maLo: 'LO-DEMO-HATDIEU-A', slTon: 16, giaVon: 74000, hanNgay: 160, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-21',
      tenHang: 'Kẹo dẻo Haribo Goldbears gói 80g',
      nhomMa: 'NH-BANHKEO',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Gói',
      maVach: '8938501000218',
      giaBan: 28000,
      tonToiThieu: 8,
      loList: [
        { maLo: 'LO-DEMO-HARIBO-A', slTon: 7, giaVon: 20500, hanNgay: 21, trangThai: TrangThaiLo.CAN_DATE_2 },
      ],
    },
    {
      maHang: 'SP-DEMO-22',
      tenHang: 'Mì khoai tây Omachi xốt bò hầm 80g',
      nhomMa: 'NH-MIANLIEN',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Gói',
      maVach: '8938501000225',
      giaBan: 9500,
      tonToiThieu: 24,
      donViPhu: [
        { maDv: 'THUNG30', tenDv: 'Thùng 30', heSo: 30, maVach: '8938502000222', giaBan: 268000 },
      ],
      loList: [
        { maLo: 'LO-DEMO-OMACHI-A', slTon: 84, giaVon: 7400, hanNgay: 165, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-23',
      tenHang: 'Gạo thơm đặc sản ST25 túi 5kg',
      nhomMa: 'NH-MIANLIEN',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Túi',
      maVach: '8938501000232',
      giaBan: 185000,
      tonToiThieu: 6,
      loList: [
        { maLo: 'LO-DEMO-GAOST25-A', slTon: 25, giaVon: 148000, hanNgay: 200, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-24',
      tenHang: 'Nước tương Maggi đậu nành đậm đặc 700ml',
      nhomMa: 'NH-GIAVI',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Chai',
      maVach: '8938501000249',
      giaBan: 34000,
      tonToiThieu: 8,
      loList: [
        { maLo: 'LO-DEMO-MAGGI-A', slTon: 28, giaVon: 26000, hanNgay: 260, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-25',
      tenHang: 'Tương ớt Chin-su chai 500g',
      nhomMa: 'NH-GIAVI',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Chai',
      maVach: '8938501000256',
      giaBan: 29000,
      tonToiThieu: 10,
      loList: [
        { maLo: 'LO-DEMO-CHINSU-A', slTon: 32, giaVon: 22000, hanNgay: 240, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-26',
      tenHang: 'Đường tinh luyện Biên Hòa túi 1kg',
      nhomMa: 'NH-GIAVI',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Gói',
      maVach: '8938501000263',
      giaBan: 31000,
      tonToiThieu: 12,
      loList: [
        { maLo: 'LO-DEMO-DUONGBH-A', slTon: 40, giaVon: 24500, hanNgay: 320, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-27',
      tenHang: 'Cam sành Vĩnh Long loại 1 (cân ký)',
      nhomMa: 'NH-RAUCU',
      loaiHang: LoaiHang.CAN_KY,
      donViCoSo: 'Kg',
      maVach: '8938501000270',
      giaBan: 35000,
      tonToiThieu: 6,
      loList: [
        { maLo: 'LO-DEMO-CAMSANH-A', slTon: 18.5, giaVon: 24000, hanNgay: 5, trangThai: TrangThaiLo.CAN_DATE_2 },
      ],
    },
    {
      maHang: 'SP-DEMO-28',
      tenHang: 'Chuối sứ chín tự nhiên (cân ký)',
      nhomMa: 'NH-RAUCU',
      loaiHang: LoaiHang.CAN_KY,
      donViCoSo: 'Kg',
      maVach: '8938501000287',
      giaBan: 24000,
      tonToiThieu: 5,
      loList: [
        { maLo: 'LO-DEMO-CHUOISU-A', slTon: 11.4, giaVon: 16000, hanNgay: 3, trangThai: TrangThaiLo.CAN_DATE_2 },
      ],
    },
    {
      maHang: 'SP-DEMO-29',
      tenHang: 'Sữa tắm Lifebuoy Bảo vệ vượt trội 800g',
      nhomMa: 'NH-HOAMYPHAM',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Chai',
      maVach: '8938501000294',
      giaBan: 132000,
      tonToiThieu: 5,
      loList: [
        { maLo: 'LO-DEMO-LIFEBUOY-A', slTon: 15, giaVon: 102000, hanNgay: null, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
    {
      maHang: 'SP-DEMO-30',
      tenHang: 'Giấy vệ sinh Pulppy lốc 10 cuộn 3 lớp',
      nhomMa: 'NH-HOAMYPHAM',
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Lốc',
      maVach: '8938501000300',
      giaBan: 78000,
      tonToiThieu: 8,
      loList: [
        { maLo: 'LO-DEMO-PULPPY-A', slTon: 24, giaVon: 61000, hanNgay: null, trangThai: TrangThaiLo.CON_HAN },
      ],
    },
  ];

  const hangMap = new Map<string, string>();
  const dvCoSoMap = new Map<string, { id: string; giaBan: number }>();
  const dvPhuMap = new Map<string, { id: string; giaBan: number; heSo: number }>(); // key: `${maHang}:${maDv}`
  const loMap = new Map<string, { id: string; giaVon: number; hangHoaId: string }>(); // key: maLo
  let tongLoTaoMoi = 0;

  // Đặt mốc nhập tồn đầu kỳ trước cửa sổ 90 ngày để Báo cáo Kho & Vòng quay tồn kho có tồn đầu kỳ dương
  const mocTonDauKy = thoiGianVn(-95, 8, 0);

  for (const sp of sanPhamMau) {
    const nhomId = nhomMap.get(sp.nhomMa)!;
    let hh = await prisma.hangHoa.findFirst({
      where: { chi_nhanh_id: cnId, ma_hang: sp.maHang, da_xoa_vinh_vien_luc: null },
    });

    if (!hh) {
      hh = await prisma.hangHoa.create({
        data: {
          chi_nhanh_id: cnId,
          nhom_hang_id: nhomId,
          ma_hang: sp.maHang,
          ten_hang: sp.tenHang,
          ten_khong_dau: boDauTiengViet(sp.tenHang),
          ma_vach: sp.maVach,
          loai_hang: sp.loaiHang,
          don_vi_co_so: sp.donViCoSo,
          ton_toi_thieu: sp.tonToiThieu,
          trang_thai: 'DANG_BAN',
          tao_boi: 'SEED_DEMO',
        },
      });
    }
    hangMap.set(sp.maHang, hh.id);

    // ĐVT cơ sở
    let dvCoSo = await prisma.donViQuyDoi.findFirst({
      where: { hang_hoa_id: hh.id, la_co_so: true, da_xoa_vinh_vien_luc: null },
    });
    if (!dvCoSo) {
      dvCoSo = await prisma.donViQuyDoi.create({
        data: {
          hang_hoa_id: hh.id,
          ma_dv: 'CO_SO',
          ten_dv: sp.donViCoSo,
          he_so_quy_doi: 1,
          ma_vach: sp.maVach,
          gia_ban: BigInt(sp.giaBan),
          gia_nhap: BigInt(0),
          la_co_so: true,
          tao_boi: 'SEED_DEMO',
        },
      });
    }
    dvCoSoMap.set(sp.maHang, { id: dvCoSo.id, giaBan: Number(dvCoSo.gia_ban) });

    // Các ĐVT quy đổi phụ
    for (const dv of sp.donViPhu ?? []) {
      let dvTonTai = await prisma.donViQuyDoi.findFirst({
        where: { hang_hoa_id: hh.id, ma_dv: dv.maDv, da_xoa_vinh_vien_luc: null },
      });
      if (!dvTonTai) {
        dvTonTai = await prisma.donViQuyDoi.create({
          data: {
            hang_hoa_id: hh.id,
            ma_dv: dv.maDv,
            ten_dv: dv.tenDv,
            he_so_quy_doi: dv.heSo,
            ma_vach: dv.maVach,
            gia_ban: BigInt(dv.giaBan),
            gia_nhap: BigInt(0),
            la_co_so: false,
            tao_boi: 'SEED_DEMO',
          },
        });
      }
      dvPhuMap.set(`${sp.maHang}:${dv.maDv}`, {
        id: dvTonTai.id,
        giaBan: Number(dvTonTai.gia_ban),
        heSo: dv.heSo,
      });
    }

    // Các lô hàng FEFO (chỉ tạo mới nếu chưa có mã lô)
    for (const lo of sp.loList) {
      let loTonTai = await prisma.loHang.findFirst({
        where: { chi_nhanh_id: cnId, hang_hoa_id: hh.id, ma_lo: lo.maLo },
      });
      if (!loTonTai) {
        loTonTai = await prisma.loHang.create({
          data: {
            chi_nhanh_id: cnId,
            hang_hoa_id: hh.id,
            ma_lo: lo.maLo,
            so_luong_ton: lo.slTon,
            han_su_dung: lo.hanNgay !== null ? congNgay(lo.hanNgay) : null,
            gia_von: BigInt(lo.giaVon),
            ngay_nhap: mocTonDauKy,
            trang_thai: lo.trangThai,
            tao_boi: 'SEED_DEMO',
          },
        });
        await prisma.bienDongTon.create({
          data: {
            chi_nhanh_id: cnId,
            thoi_gian: mocTonDauKy,
            lo_hang_id: loTonTai.id,
            hang_hoa_id: hh.id,
            loai: LoaiBienDongTon.NHAP,
            so_luong: lo.slTon,
            ton_sau: lo.slTon,
            chung_tu_loai: 'SEED_DEMO',
            chung_tu_id: loTonTai.id,
            tao_boi: 'SEED_DEMO',
          },
        });
        tongLoTaoMoi++;
      }
      loMap.set(lo.maLo, { id: loTonTai.id, giaVon: Number(loTonTai.gia_von), hangHoaId: hh.id });
    }
  }
  console.log(`✓ Đã kiểm tra/tạo ${hangMap.size} sản phẩm (${tongLoTaoMoi} lô hàng mới).`);

  // Lịch sử đổi giá mẫu (idempotent theo lý do, 100% quá khứ)
  for (const lsg of [
    { maHang: 'SP-DEMO-01', giaCu: 8500, giaMoi: 9000, ngay: -18, lyDo: '[SEED] Điều chỉnh giá bán lẻ theo bảng giá Vinamilk tháng này' },
    { maHang: 'SP-DEMO-10', giaCu: 56000, giaMoi: 59000, ngay: -11, lyDo: '[SEED] Cập nhật giá bán dầu ăn theo đợt nhập mới' },
    { maHang: 'SP-DEMO-16', giaCu: 9500, giaMoi: 10000, ngay: -34, lyDo: '[SEED] Cập nhật giá bán sữa TH True Milk theo bảng giá mới' },
    { maHang: 'SP-DEMO-23', giaCu: 175000, giaMoi: 185000, ngay: -22, lyDo: '[SEED] Điều chỉnh giá gạo đặc sản ST25 vụ mới' },
    { maHang: 'SP-DEMO-17', giaCu: 13500, giaMoi: 14000, ngay: -15, lyDo: '[SEED] Điều chỉnh giá bán lẻ nước tăng lực RedBull' },
    { maHang: 'SP-DEMO-29', giaCu: 125000, giaMoi: 132000, ngay: -6, lyDo: '[SEED] Đồng bộ giá bán sữa tắm Lifebuoy theo giá nhập Unilever' },
  ]) {
    const dv = dvCoSoMap.get(lsg.maHang);
    if (!dv) continue;
    const daCo = await prisma.lichSuDoiGia.findFirst({ where: { don_vi_id: dv.id, ly_do: lsg.lyDo } });
    if (!daCo) {
      await prisma.lichSuDoiGia.create({
        data: {
          don_vi_id: dv.id,
          gia_cu: BigInt(lsg.giaCu),
          gia_moi: BigInt(lsg.giaMoi),
          thoi_gian: thoiGianVn(lsg.ngay, 9, 15),
          nguoi_doi_id: admin.id,
          ly_do: lsg.lyDo,
          tao_boi: 'SEED_DEMO',
        },
      });
    }
  }

  // ============================================================================
  // 3. NHÀ CUNG CẤP (4 NCC) & LIÊN KẾT ĐA NCC (hỗ trợ so sánh giá nhập giữa các NCC)
  // ============================================================================
  const nccMau = [
    {
      ma: 'NCC-VINAMILK',
      ten: 'Công ty CP Sữa Việt Nam (Vinamilk)',
      sdt: '02854155555',
      diaChi: '10 Tân Trào, Quận 7, TP.HCM',
      dieuKhoan: 'Công nợ 15 ngày',
      hangMaList: ['SP-DEMO-01', 'SP-DEMO-02'],
    },
    {
      ma: 'NCC-ACECOOK',
      ten: 'Công ty CP Acecook Việt Nam',
      sdt: '02838154064',
      diaChi: 'KCN Tân Bình, TP.HCM',
      dieuKhoan: 'Thanh toán khi giao hàng / 7 ngày',
      hangMaList: ['SP-DEMO-06', 'SP-DEMO-07', 'SP-DEMO-08', 'SP-DEMO-09'],
    },
    {
      ma: 'NCC-UNILEVER',
      ten: 'Công ty TNHH Phân phối Unilever & FMCG',
      sdt: '02854135686',
      diaChi: '156 Nguyễn Lương Bằng, Quận 7, TP.HCM',
      dieuKhoan: 'Công nợ 30 ngày',
      // Cố tình liên kết thêm SP-DEMO-01 và SP-DEMO-06 để so sánh biến động giá nhập giữa 2 NCC
      hangMaList: ['SP-DEMO-01', 'SP-DEMO-03', 'SP-DEMO-04', 'SP-DEMO-05', 'SP-DEMO-06', 'SP-DEMO-10', 'SP-DEMO-11', 'SP-DEMO-14', 'SP-DEMO-15', 'SP-DEMO-17', 'SP-DEMO-18', 'SP-DEMO-29', 'SP-DEMO-30'],
    },
    {
      ma: 'NCC-DALAT',
      ten: 'HTX Nông sản sạch Đà Lạt',
      sdt: '02633822111',
      diaChi: 'Phường 7, TP. Đà Lạt, Lâm Đồng',
      dieuKhoan: 'Thanh toán cuối tuần',
      hangMaList: ['SP-DEMO-12', 'SP-DEMO-13', 'SP-DEMO-27', 'SP-DEMO-28'],
    },
    {
      ma: 'NCC-TH',
      ten: 'Công ty CP Chuỗi Thực phẩm TH True Milk',
      sdt: '02437955888',
      diaChi: 'Nghĩa Đàn, Nghệ An / Kho phân phối TP.HCM',
      dieuKhoan: 'Công nợ 15 ngày',
      hangMaList: ['SP-DEMO-16', 'SP-DEMO-01', 'SP-DEMO-02'],
    },
    {
      ma: 'NCC-MASAN',
      ten: 'Công ty CP Hàng tiêu dùng Masan Consumer',
      sdt: '02862555660',
      diaChi: '23 Lê Duẩn, Quận 1, TP.HCM',
      dieuKhoan: 'Công nợ 20 ngày',
      hangMaList: ['SP-DEMO-11', 'SP-DEMO-19', 'SP-DEMO-20', 'SP-DEMO-21', 'SP-DEMO-22', 'SP-DEMO-23', 'SP-DEMO-24', 'SP-DEMO-25', 'SP-DEMO-26'],
    },
  ];

  const nccMap = new Map<string, string>();
  for (const n of nccMau) {
    let rec = await prisma.nhaCungCap.findFirst({
      where: { chi_nhanh_id: cnId, ma_ncc: n.ma, da_xoa_vinh_vien_luc: null },
    });
    if (!rec) {
      rec = await prisma.nhaCungCap.create({
        data: {
          chi_nhanh_id: cnId,
          ma_ncc: n.ma,
          ten_ncc: n.ten,
          so_dien_thoai: n.sdt,
          dia_chi: n.diaChi,
          dieu_khoan_tt: n.dieuKhoan,
          tao_boi: 'SEED_DEMO',
        },
      });
    }
    nccMap.set(n.ma, rec.id);

    for (const maHang of n.hangMaList) {
      const hhId = hangMap.get(maHang);
      if (!hhId) continue;
      await prisma.nccHangHoa.upsert({
        where: { nha_cung_cap_id_hang_hoa_id: { nha_cung_cap_id: rec.id, hang_hoa_id: hhId } },
        update: {},
        create: { nha_cung_cap_id: rec.id, hang_hoa_id: hhId },
      });
    }
  }
  console.log(`✓ Đã kiểm tra/tạo ${nccMap.size} nhà cung cấp và liên kết hàng hóa.`);

  // ============================================================================
  // 4. KHÁCH HÀNG THÂN THIẾT (5 khách)
  // ============================================================================
  const khachMau = [
    { ma: 'KH-DEMO-01', sdt: '0901000001', ten: 'Nguyễn Minh Tuấn', diem: 85, tongMua: 850000 },
    { ma: 'KH-DEMO-02', sdt: '0901000002', ten: 'Lê Thị Hương', diem: 165, tongMua: 1650000 },
    { ma: 'KH-DEMO-03', sdt: '0901000003', ten: 'Phạm Quốc Bảo', diem: 280, tongMua: 2800000 },
    { ma: 'KH-DEMO-04', sdt: '0901000004', ten: 'Trần Ngọc Mai', diem: 450, tongMua: 4500000 },
    { ma: 'KH-DEMO-05', sdt: '0901000005', ten: 'Võ Hoàng Nam', diem: 25, tongMua: 250000 },
    { ma: 'KH-DEMO-06', sdt: '0901000006', ten: 'Đặng Thu Thảo', diem: 310, tongMua: 3100000 },
    { ma: 'KH-DEMO-07', sdt: '0901000007', ten: 'Bùi Thanh Tùng', diem: 140, tongMua: 1400000 },
    { ma: 'KH-DEMO-08', sdt: '0901000008', ten: 'Hoàng Mỹ Linh', diem: 220, tongMua: 2200000 },
    { ma: 'KH-DEMO-09', sdt: '0901000009', ten: 'Ngô Văn Khánh', diem: 95, tongMua: 950000 },
    { ma: 'KH-DEMO-10', sdt: '0901000010', ten: 'Đỗ Thị Kim Oanh', diem: 520, tongMua: 5200000 },
    { ma: 'KH-DEMO-11', sdt: '0901000011', ten: 'Trương Minh Hiếu', diem: 60, tongMua: 600000 },
    { ma: 'KH-DEMO-12', sdt: '0901000012', ten: 'Lý Bảo Ngọc', diem: 190, tongMua: 1900000 },
    { ma: 'KH-DEMO-13', sdt: '0901000013', ten: 'Phan Anh Dũng', diem: 375, tongMua: 3750000 },
    { ma: 'KH-DEMO-14', sdt: '0901000014', ten: 'Vũ Thị Bích Trâm', diem: 115, tongMua: 1150000 },
    { ma: 'KH-DEMO-15', sdt: '0901000015', ten: 'Huỳnh Tấn Phát', diem: 260, tongMua: 2600000 },
  ];

  const khachMap = new Map<string, string>();
  let khTaoMoi = 0;
  for (const kh of khachMau) {
    let hienCo = await prisma.khachHang.findFirst({
      where: { chi_nhanh_id: cnId, so_dien_thoai: kh.sdt, da_xoa_vinh_vien_luc: null },
    });
    if (!hienCo) {
      hienCo = await prisma.khachHang.create({
        data: {
          chi_nhanh_id: cnId,
          ma_kh: kh.ma,
          so_dien_thoai: kh.sdt,
          ho_ten: kh.ten,
          diem_hien_co: kh.diem,
          tong_tien_da_mua: BigInt(kh.tongMua),
          tao_boi: 'SEED_DEMO',
        },
      });
      if (kh.diem > 0) {
        await prisma.lichSuDiem.create({
          data: {
            chi_nhanh_id: cnId,
            khach_hang_id: hienCo.id,
            thoi_gian: thoiGianVn(-20, 10, 0),
            loai: LoaiBienDongDiem.DIEU_CHINH,
            so_diem: kh.diem,
            so_du_sau: kh.diem,
            nguoi_thuc_hien_id: admin.id,
            ly_do: 'Điểm khởi tạo mẫu từ seed-demo',
          },
        });
      }
      khTaoMoi++;
    }
    khachMap.set(kh.ma, hienCo.id);
  }
  console.log(`✓ Đã kiểm tra/tạo ${khachMau.length} khách hàng thân thiết (${khTaoMoi} mới).`);

  // ============================================================================
  // 5. KHUYẾN MÃI (4 chương trình: % nhóm, VNĐ SP, hóa đơn toàn bộ, hóa đơn tối thiểu)
  // ============================================================================
  const ngayBd = congNgay(-15);
  const ngayKt = congNgay(60);
  ngayKt.setUTCHours(23, 59, 59, 999);

  const kmMau = [
    {
      ma: 'KM-DEMO-SUA10',
      ten: 'Giảm 10% nhóm Nước giải khát & Sữa',
      loai: LoaiKhuyenMai.GIAM_PHAN_TRAM,
      donViGiam: DonViGiamGia.PHAN_TRAM,
      mucGiam: 10,
      toiDa: BigInt(50000),
      loaiDieuKien: LoaiDieuKienKhuyenMai.TAT_CA,
      donToiThieu: BigInt(0),
      nhomHangId: nhomMap.get('NH-DOUONG') ?? null,
      hangHoaId: null,
    },
    {
      ma: 'KM-DEMO-MI5K',
      ten: 'Giảm 5.000đ cho Mì Hảo Hảo',
      loai: LoaiKhuyenMai.GIAM_SO_TIEN,
      donViGiam: DonViGiamGia.SO_TIEN,
      mucGiam: 5000,
      toiDa: null,
      loaiDieuKien: LoaiDieuKienKhuyenMai.TAT_CA,
      donToiThieu: BigInt(0),
      nhomHangId: null,
      hangHoaId: hangMap.get('SP-DEMO-06') ?? null,
    },
    {
      ma: 'KM-DEMO-HD20K',
      ten: 'Ưu đãi hóa đơn giảm 20.000đ',
      loai: LoaiKhuyenMai.GIAM_THEO_HOA_DON,
      donViGiam: DonViGiamGia.SO_TIEN,
      mucGiam: 20000,
      toiDa: BigInt(20000),
      loaiDieuKien: LoaiDieuKienKhuyenMai.TAT_CA,
      donToiThieu: BigInt(0),
      nhomHangId: null,
      hangHoaId: null,
    },
    {
      ma: 'KM-DEMO-DON200K',
      ten: 'Giảm 10% cho đơn từ 200.000đ (tối đa 30.000đ)',
      loai: LoaiKhuyenMai.GIAM_THEO_HOA_DON,
      donViGiam: DonViGiamGia.PHAN_TRAM,
      mucGiam: 10,
      toiDa: BigInt(30000),
      loaiDieuKien: LoaiDieuKienKhuyenMai.DON_TOI_THIEU,
      donToiThieu: BigInt(200000),
      nhomHangId: null,
      hangHoaId: null,
    },
    {
      ma: 'KM-DEMO-BANH15',
      ten: 'Giảm 15% nhóm Bánh kẹo & Đồ ăn vặt',
      loai: LoaiKhuyenMai.GIAM_PHAN_TRAM,
      donViGiam: DonViGiamGia.PHAN_TRAM,
      mucGiam: 15,
      toiDa: BigInt(40000),
      loaiDieuKien: LoaiDieuKienKhuyenMai.TAT_CA,
      donToiThieu: BigInt(0),
      nhomHangId: nhomMap.get('NH-BANHKEO') ?? null,
      hangHoaId: null,
    },
    {
      ma: 'KM-DEMO-GAO10K',
      ten: 'Giảm ngay 10.000đ cho Gạo thơm ST25 5kg',
      loai: LoaiKhuyenMai.GIAM_SO_TIEN,
      donViGiam: DonViGiamGia.SO_TIEN,
      mucGiam: 10000,
      toiDa: null,
      loaiDieuKien: LoaiDieuKienKhuyenMai.TAT_CA,
      donToiThieu: BigInt(0),
      nhomHangId: null,
      hangHoaId: hangMap.get('SP-DEMO-23') ?? null,
    },
    {
      ma: 'KM-DEMO-DON500K',
      ten: 'Giảm ngay 50.000đ cho đơn gia đình từ 500.000đ',
      loai: LoaiKhuyenMai.GIAM_THEO_HOA_DON,
      donViGiam: DonViGiamGia.SO_TIEN,
      mucGiam: 50000,
      toiDa: BigInt(50000),
      loaiDieuKien: LoaiDieuKienKhuyenMai.DON_TOI_THIEU,
      donToiThieu: BigInt(500000),
      nhomHangId: null,
      hangHoaId: null,
    },
  ];

  const kmMap = new Map<string, string>();
  for (const km of kmMau) {
    let hienCo = await prisma.khuyenMai.findFirst({
      where: { chi_nhanh_id: cnId, ma_km: km.ma, da_xoa_vinh_vien_luc: null },
    });
    if (!hienCo) {
      hienCo = await prisma.khuyenMai.create({
        data: {
          chi_nhanh_id: cnId,
          ma_km: km.ma,
          ten_km: km.ten,
          loai: km.loai,
          don_vi_giam: km.donViGiam,
          muc_giam: km.mucGiam,
          muc_giam_toi_da: km.toiDa,
          loai_dieu_kien: km.loaiDieuKien,
          gia_tri_don_toi_thieu: km.donToiThieu,
          ngay_bd: ngayBd,
          ngay_kt: ngayKt,
          nhom_hang_id: km.nhomHangId,
          hang_hoa_id: km.hangHoaId,
          trang_thai: 'HIEU_LUC',
          tao_boi: 'SEED_DEMO',
        },
      });
    }
    kmMap.set(km.ma, hienCo.id);
  }
  console.log(`✓ Đã kiểm tra/tạo ${kmMau.length} chương trình khuyến mãi.`);

  // ============================================================================
  // 6. ĐƠN ĐẶT HÀNG (6 PO phủ các trạng thái: DA_GUI, DU, THIEU, NHAP)
  // ============================================================================
  interface MauPo {
    maDon: string;
    nccMa: string;
    ngayOffset: number;
    trangThai: TrangThaiDonHang;
    kenhGui?: KenhGuiDon;
    ghiChu: string;
    chiTiets: Array<{ maHang: string; slDeXuat: number; slDat: number; donGia: number }>;
  }

  const poMauList: MauPo[] = [
    {
      maDon: 'PO-DEMO-001',
      nccMa: 'NCC-ACECOOK',
      ngayOffset: -1,
      trangThai: TrangThaiDonHang.DA_GUI,
      kenhGui: KenhGuiDon.ZALO,
      ghiChu: 'Đơn đặt mẫu sẵn sàng nhận hàng ngay',
      chiTiets: [
        { maHang: 'SP-DEMO-06', slDeXuat: 30, slDat: 60, donGia: 3500 },
        { maHang: 'SP-DEMO-09', slDeXuat: 20, slDat: 20, donGia: 16500 },
      ],
    },
    {
      maDon: 'PO-DEMO-002',
      nccMa: 'NCC-VINAMILK',
      ngayOffset: -14,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.ZALO,
      ghiChu: 'Nhập sữa đợt đầu tháng',
      chiTiets: [
        { maHang: 'SP-DEMO-01', slDeXuat: 100, slDat: 120, donGia: 7000 },
        { maHang: 'SP-DEMO-02', slDeXuat: 25, slDat: 30, donGia: 20000 },
      ],
    },
    {
      maDon: 'PO-DEMO-003',
      nccMa: 'NCC-UNILEVER',
      ngayOffset: -10,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.PDF,
      ghiChu: 'Nhập nước giải khát & sữa phân phối bổ sung',
      chiTiets: [
        { maHang: 'SP-DEMO-01', slDeXuat: 60, slDat: 60, donGia: 7300 },
        { maHang: 'SP-DEMO-03', slDeXuat: 100, slDat: 120, donGia: 4000 },
        { maHang: 'SP-DEMO-05', slDeXuat: 80, slDat: 96, donGia: 8200 },
      ],
    },
    {
      maDon: 'PO-DEMO-004',
      nccMa: 'NCC-ACECOOK',
      ngayOffset: -6,
      trangThai: TrangThaiDonHang.THIEU,
      kenhGui: KenhGuiDon.ZALO,
      ghiChu: 'Nhập mì gói & bánh quy (giao thiếu 5 hộp bánh)',
      chiTiets: [
        { maHang: 'SP-DEMO-06', slDeXuat: 120, slDat: 120, donGia: 3500 },
        { maHang: 'SP-DEMO-08', slDeXuat: 20, slDat: 20, donGia: 48000 },
      ],
    },
    {
      maDon: 'PO-DEMO-005',
      nccMa: 'NCC-DALAT',
      ngayOffset: 0,
      trangThai: TrangThaiDonHang.NHAP,
      ghiChu: 'Đơn nháp rau củ tươi tuần tới (chưa gửi)',
      chiTiets: [
        { maHang: 'SP-DEMO-12', slDeXuat: 15, slDat: 20, donGia: 52000 },
        { maHang: 'SP-DEMO-13', slDeXuat: 12, slDat: 15, donGia: 19000 },
      ],
    },
    {
      maDon: 'PO-DEMO-006',
      nccMa: 'NCC-VINAMILK',
      ngayOffset: -3,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.ZALO,
      ghiChu: 'Nhập sữa đợt 2 (giá nhập điều chỉnh nhẹ)',
      chiTiets: [
        { maHang: 'SP-DEMO-01', slDeXuat: 96, slDat: 96, donGia: 7200 },
        { maHang: 'SP-DEMO-02', slDeXuat: 20, slDat: 20, donGia: 20500 },
      ],
    },
    // --- Lịch sử 2 tháng hoạt động (ngày -58 đến -18) ---
    {
      maDon: 'PO-DEMO-2M-01',
      nccMa: 'NCC-VINAMILK',
      ngayOffset: -58,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.ZALO,
      ghiChu: 'Nhập sữa tươi & sữa chua khai trương tháng 1',
      chiTiets: [
        { maHang: 'SP-DEMO-01', slDeXuat: 120, slDat: 120, donGia: 6800 },
        { maHang: 'SP-DEMO-02', slDeXuat: 24, slDat: 24, donGia: 19500 },
      ],
    },
    {
      maDon: 'PO-DEMO-2M-02',
      nccMa: 'NCC-ACECOOK',
      ngayOffset: -54,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.ZALO,
      ghiChu: 'Nhập mì gói, phở & bánh kẹo đợt tháng 1',
      chiTiets: [
        { maHang: 'SP-DEMO-06', slDeXuat: 150, slDat: 150, donGia: 3300 },
        { maHang: 'SP-DEMO-07', slDeXuat: 60, slDat: 60, donGia: 6100 },
        { maHang: 'SP-DEMO-08', slDeXuat: 24, slDat: 24, donGia: 46500 },
      ],
    },
    {
      maDon: 'PO-DEMO-2M-03',
      nccMa: 'NCC-UNILEVER',
      ngayOffset: -48,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.PDF,
      ghiChu: 'Nhập nước giải khát, dầu ăn & hóa mỹ phẩm tháng 1',
      chiTiets: [
        { maHang: 'SP-DEMO-03', slDeXuat: 144, slDat: 144, donGia: 3800 },
        { maHang: 'SP-DEMO-05', slDeXuat: 96, slDat: 96, donGia: 7900 },
        { maHang: 'SP-DEMO-10', slDeXuat: 24, slDat: 24, donGia: 44000 },
        { maHang: 'SP-DEMO-14', slDeXuat: 18, slDat: 18, donGia: 27000 },
      ],
    },
    {
      maDon: 'PO-DEMO-2M-04',
      nccMa: 'NCC-DALAT',
      ngayOffset: -43,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.ZALO,
      ghiChu: 'Nhập rau củ quả tươi tuần 3 tháng 1',
      chiTiets: [
        { maHang: 'SP-DEMO-12', slDeXuat: 25, slDat: 25, donGia: 49000 },
        { maHang: 'SP-DEMO-13', slDeXuat: 20, slDat: 20, donGia: 17500 },
      ],
    },
    {
      maDon: 'PO-DEMO-2M-05',
      nccMa: 'NCC-VINAMILK',
      ngayOffset: -36,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.ZALO,
      ghiChu: 'Nhập bổ sung sữa cuối tháng 1 (giá tăng nhẹ)',
      chiTiets: [
        { maHang: 'SP-DEMO-01', slDeXuat: 108, slDat: 108, donGia: 7000 },
        { maHang: 'SP-DEMO-02', slDeXuat: 24, slDat: 24, donGia: 20000 },
      ],
    },
    {
      maDon: 'PO-DEMO-2M-06',
      nccMa: 'NCC-ACECOOK',
      ngayOffset: -30,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.ZALO,
      ghiChu: 'Nhập mì gói, gia vị & trà đóng chai đầu tháng 2',
      chiTiets: [
        { maHang: 'SP-DEMO-04', slDeXuat: 96, slDat: 96, donGia: 7200 },
        { maHang: 'SP-DEMO-06', slDeXuat: 150, slDat: 150, donGia: 3400 },
        { maHang: 'SP-DEMO-11', slDeXuat: 30, slDat: 30, donGia: 24000 },
      ],
    },
    {
      maDon: 'PO-DEMO-2M-07',
      nccMa: 'NCC-UNILEVER',
      ngayOffset: -24,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.PDF,
      ghiChu: 'Nhập nước ngọt, dầu ăn & bột giặt tháng 2',
      chiTiets: [
        { maHang: 'SP-DEMO-05', slDeXuat: 96, slDat: 96, donGia: 8000 },
        { maHang: 'SP-DEMO-10', slDeXuat: 24, slDat: 24, donGia: 45500 },
        { maHang: 'SP-DEMO-15', slDeXuat: 12, slDat: 12, donGia: 112000 },
      ],
    },
    {
      maDon: 'PO-DEMO-2M-08',
      nccMa: 'NCC-DALAT',
      ngayOffset: -18,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.ZALO,
      ghiChu: 'Nhập trái cây & rau củ tươi giữa tháng 2',
      chiTiets: [
        { maHang: 'SP-DEMO-12', slDeXuat: 22, slDat: 22, donGia: 51000 },
        { maHang: 'SP-DEMO-13', slDeXuat: 18, slDat: 18, donGia: 18500 },
      ],
    },
    // --- Đơn đặt hàng mở rộng 90 ngày & NCC mới (PO-DEMO-EXT-01..06) ---
    {
      maDon: 'PO-DEMO-EXT-01',
      nccMa: 'NCC-TH',
      ngayOffset: -82,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.ZALO,
      ghiChu: 'Nhập sữa tươi TH True Milk đợt khai trương quý',
      chiTiets: [
        { maHang: 'SP-DEMO-16', slDeXuat: 120, slDat: 144, donGia: 7600 },
        { maHang: 'SP-DEMO-01', slDeXuat: 48, slDat: 48, donGia: 6900 },
      ],
    },
    {
      maDon: 'PO-DEMO-EXT-02',
      nccMa: 'NCC-MASAN',
      ngayOffset: -74,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.PDF,
      ghiChu: 'Nhập mì Omachi, gạo ST25 & gia vị Masan đợt 1',
      chiTiets: [
        { maHang: 'SP-DEMO-22', slDeXuat: 90, slDat: 90, donGia: 7100 },
        { maHang: 'SP-DEMO-23', slDeXuat: 20, slDat: 24, donGia: 145000 },
        { maHang: 'SP-DEMO-24', slDeXuat: 24, slDat: 24, donGia: 25000 },
        { maHang: 'SP-DEMO-25', slDeXuat: 30, slDat: 30, donGia: 21000 },
      ],
    },
    {
      maDon: 'PO-DEMO-EXT-03',
      nccMa: 'NCC-UNILEVER',
      ngayOffset: -64,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.PDF,
      ghiChu: 'Nhập nước tăng lực, cà phê lon & hóa mỹ phẩm bổ sung',
      chiTiets: [
        { maHang: 'SP-DEMO-17', slDeXuat: 72, slDat: 72, donGia: 10500 },
        { maHang: 'SP-DEMO-18', slDeXuat: 48, slDat: 48, donGia: 10900 },
        { maHang: 'SP-DEMO-29', slDeXuat: 18, slDat: 18, donGia: 99000 },
        { maHang: 'SP-DEMO-30', slDeXuat: 24, slDat: 24, donGia: 59000 },
      ],
    },
    {
      maDon: 'PO-DEMO-EXT-04',
      nccMa: 'NCC-MASAN',
      ngayOffset: -33,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.ZALO,
      ghiChu: 'Nhập bánh Oreo, hạt điều, kẹo Haribo & đường tinh luyện',
      chiTiets: [
        { maHang: 'SP-DEMO-19', slDeXuat: 36, slDat: 36, donGia: 14200 },
        { maHang: 'SP-DEMO-20', slDeXuat: 18, slDat: 18, donGia: 74000 },
        { maHang: 'SP-DEMO-21', slDeXuat: 15, slDat: 15, donGia: 20500 },
        { maHang: 'SP-DEMO-26', slDeXuat: 40, slDat: 40, donGia: 24500 },
      ],
    },
    {
      maDon: 'PO-DEMO-EXT-05',
      nccMa: 'NCC-TH',
      ngayOffset: -12,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.ZALO,
      ghiChu: 'Nhập bổ sung sữa TH True Milk đợt mới',
      chiTiets: [
        { maHang: 'SP-DEMO-16', slDeXuat: 96, slDat: 96, donGia: 7900 },
      ],
    },
    {
      maDon: 'PO-DEMO-EXT-06',
      nccMa: 'NCC-DALAT',
      ngayOffset: -4,
      trangThai: TrangThaiDonHang.DU,
      kenhGui: KenhGuiDon.ZALO,
      ghiChu: 'Nhập cam sành & chuối sứ tươi đầu tuần',
      chiTiets: [
        { maHang: 'SP-DEMO-27', slDeXuat: 20, slDat: 20, donGia: 24000 },
        { maHang: 'SP-DEMO-28', slDeXuat: 15, slDat: 15, donGia: 16000 },
      ],
    },
  ];

  const poMap = new Map<string, string>();
  let poTaoMoi = 0;
  for (const po of poMauList) {
    let rec = await prisma.donDatHang.findUnique({ where: { ma_don: po.maDon } });
    if (!rec) {
      const tongTien = po.chiTiets.reduce((s, c) => s + Math.round(c.slDat * c.donGia), 0);
      const ngayLap = thoiGianVn(po.ngayOffset, 8, 30);
      rec = await prisma.donDatHang.create({
        data: {
          chi_nhanh_id: cnId,
          ma_don: po.maDon,
          ngay_lap: ngayLap,
          nguoi_lap_id: admin.id,
          ncc_id: nccMap.get(po.nccMa)!,
          tong_tien: BigInt(tongTien),
          trang_thai: po.trangThai,
          kenh_gui: po.kenhGui ?? null,
          gui_luc: po.kenhGui ? thoiGianVn(po.ngayOffset, 9, 0) : null,
          ghi_chu: po.ghiChu,
          tao_boi: 'SEED_DEMO',
          chi_tiet_don_dats: {
            create: po.chiTiets.map((ct) => ({
              hang_hoa_id: hangMap.get(ct.maHang)!,
              sl_de_xuat: ct.slDeXuat,
              sl_dat: ct.slDat,
              don_gia_du_kien: BigInt(ct.donGia),
              da_xem_xet: true,
              tao_boi: 'SEED_DEMO',
            })),
          },
        },
      });
      poTaoMoi++;
    }
    poMap.set(po.maDon, rec.id);
  }
  console.log(`✓ Đã kiểm tra/tạo ${poMauList.length} đơn đặt hàng (${poTaoMoi} mới).`);

  // ============================================================================
  // 7. PHIẾU NHẬN HÀNG (5 phiếu: 4 HOAN_TAT tạo biểu đồ Biến động giá nhập đa NCC + 1 CHO_NHAP_GIA_NCC)
  // ============================================================================
  interface MauPnh {
    maPhieu: string;
    poMa?: string;
    nccMa: string;
    ngayOffset: number;
    ketQua: KetQuaNhanHang;
    trangThai: TrangThaiPhieuNhan;
    chiTiets: Array<{
      maHang: string;
      maLo: string;
      slDat: number;
      slThucNhan: number;
      slThieu?: number;
      giaNhap: number;
      hanNgay?: number | null;
    }>;
  }

  const pnhMauList: MauPnh[] = [
    {
      maPhieu: 'PNH-DEMO-001',
      poMa: 'PO-DEMO-002',
      nccMa: 'NCC-VINAMILK',
      ngayOffset: -13,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-A', slDat: 120, slThucNhan: 120, giaNhap: 7000, hanNgay: 5 },
        { maHang: 'SP-DEMO-02', maLo: 'LO-DEMO-PROBI-A', slDat: 30, slThucNhan: 30, giaNhap: 20000, hanNgay: 12 },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-002',
      poMa: 'PO-DEMO-003',
      nccMa: 'NCC-UNILEVER',
      ngayOffset: -9,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', slDat: 60, slThucNhan: 60, giaNhap: 7300, hanNgay: 120 },
        { maHang: 'SP-DEMO-03', maLo: 'LO-DEMO-LAVIE-A', slDat: 120, slThucNhan: 120, giaNhap: 4000, hanNgay: 240 },
        { maHang: 'SP-DEMO-05', maLo: 'LO-DEMO-COCA-A', slDat: 96, slThucNhan: 96, giaNhap: 8200, hanNgay: 200 },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-003',
      poMa: 'PO-DEMO-004',
      nccMa: 'NCC-ACECOOK',
      ngayOffset: -5,
      ketQua: KetQuaNhanHang.THIEU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-06', maLo: 'LO-DEMO-MIHH-A', slDat: 120, slThucNhan: 120, giaNhap: 3500, hanNgay: 150 },
        { maHang: 'SP-DEMO-08', maLo: 'LO-DEMO-DANISA-A', slDat: 20, slThucNhan: 15, slThieu: 5, giaNhap: 48000, hanNgay: 210 },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-004',
      poMa: 'PO-DEMO-006',
      nccMa: 'NCC-VINAMILK',
      ngayOffset: -2,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', slDat: 96, slThucNhan: 96, giaNhap: 7200, hanNgay: 120 },
        { maHang: 'SP-DEMO-02', maLo: 'LO-DEMO-PROBI-A', slDat: 20, slThucNhan: 20, giaNhap: 20500, hanNgay: 12 },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-005',
      nccMa: 'NCC-UNILEVER',
      ngayOffset: -1,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.CHO_NHAP_GIA_NCC,
      chiTiets: [
        { maHang: 'SP-DEMO-14', maLo: 'LO-DEMO-SUNLIGHT-A', slDat: 12, slThucNhan: 12, giaNhap: 0, hanNgay: null },
        { maHang: 'SP-DEMO-15', maLo: 'LO-DEMO-OMO-A', slDat: 6, slThucNhan: 6, giaNhap: 0, hanNgay: null },
      ],
    },
    // --- Phiếu nhận hàng lịch sử 2 tháng (ngày -57 đến -17) ---
    {
      maPhieu: 'PNH-DEMO-2M-01',
      poMa: 'PO-DEMO-2M-01',
      nccMa: 'NCC-VINAMILK',
      ngayOffset: -57,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', slDat: 120, slThucNhan: 120, giaNhap: 6800, hanNgay: 120 },
        { maHang: 'SP-DEMO-02', maLo: 'LO-DEMO-PROBI-A', slDat: 24, slThucNhan: 24, giaNhap: 19500, hanNgay: 12 },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-2M-02',
      poMa: 'PO-DEMO-2M-02',
      nccMa: 'NCC-ACECOOK',
      ngayOffset: -53,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-06', maLo: 'LO-DEMO-MIHH-A', slDat: 150, slThucNhan: 150, giaNhap: 3300, hanNgay: 150 },
        { maHang: 'SP-DEMO-07', maLo: 'LO-DEMO-PHODN-A', slDat: 60, slThucNhan: 60, giaNhap: 6100, hanNgay: 140 },
        { maHang: 'SP-DEMO-08', maLo: 'LO-DEMO-DANISA-A', slDat: 24, slThucNhan: 24, giaNhap: 46500, hanNgay: 210 },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-2M-03',
      poMa: 'PO-DEMO-2M-03',
      nccMa: 'NCC-UNILEVER',
      ngayOffset: -47,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-03', maLo: 'LO-DEMO-LAVIE-A', slDat: 144, slThucNhan: 144, giaNhap: 3800, hanNgay: 240 },
        { maHang: 'SP-DEMO-05', maLo: 'LO-DEMO-COCA-A', slDat: 96, slThucNhan: 96, giaNhap: 7900, hanNgay: 180 },
        { maHang: 'SP-DEMO-10', maLo: 'LO-DEMO-NEPTUNE-A', slDat: 24, slThucNhan: 24, giaNhap: 44000, hanNgay: 270 },
        { maHang: 'SP-DEMO-14', maLo: 'LO-DEMO-SUNLIGHT-A', slDat: 18, slThucNhan: 18, giaNhap: 27000, hanNgay: null },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-2M-04',
      poMa: 'PO-DEMO-2M-04',
      nccMa: 'NCC-DALAT',
      ngayOffset: -42,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-12', maLo: 'LO-DEMO-TAO-A', slDat: 25, slThucNhan: 25, giaNhap: 49000, hanNgay: 20 },
        { maHang: 'SP-DEMO-13', maLo: 'LO-DEMO-CACHUA-A', slDat: 20, slThucNhan: 20, giaNhap: 17500, hanNgay: 10 },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-2M-05',
      poMa: 'PO-DEMO-2M-05',
      nccMa: 'NCC-VINAMILK',
      ngayOffset: -35,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', slDat: 108, slThucNhan: 108, giaNhap: 7000, hanNgay: 120 },
        { maHang: 'SP-DEMO-02', maLo: 'LO-DEMO-PROBI-A', slDat: 24, slThucNhan: 24, giaNhap: 20000, hanNgay: 12 },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-2M-06',
      poMa: 'PO-DEMO-2M-06',
      nccMa: 'NCC-ACECOOK',
      ngayOffset: -29,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-04', maLo: 'LO-DEMO-TRA04-A', slDat: 96, slThucNhan: 96, giaNhap: 7200, hanNgay: 180 },
        { maHang: 'SP-DEMO-06', maLo: 'LO-DEMO-MIHH-A', slDat: 150, slThucNhan: 150, giaNhap: 3400, hanNgay: 150 },
        { maHang: 'SP-DEMO-11', maLo: 'LO-DEMO-NAMNGU-A', slDat: 30, slThucNhan: 30, giaNhap: 24000, hanNgay: 260 },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-2M-07',
      poMa: 'PO-DEMO-2M-07',
      nccMa: 'NCC-UNILEVER',
      ngayOffset: -23,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-05', maLo: 'LO-DEMO-COCA-A', slDat: 96, slThucNhan: 96, giaNhap: 8000, hanNgay: 180 },
        { maHang: 'SP-DEMO-10', maLo: 'LO-DEMO-NEPTUNE-A', slDat: 24, slThucNhan: 24, giaNhap: 45500, hanNgay: 270 },
        { maHang: 'SP-DEMO-15', maLo: 'LO-DEMO-OMO-A', slDat: 12, slThucNhan: 12, giaNhap: 112000, hanNgay: null },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-2M-08',
      poMa: 'PO-DEMO-2M-08',
      nccMa: 'NCC-DALAT',
      ngayOffset: -17,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-12', maLo: 'LO-DEMO-TAO-A', slDat: 22, slThucNhan: 22, giaNhap: 51000, hanNgay: 20 },
        { maHang: 'SP-DEMO-13', maLo: 'LO-DEMO-CACHUA-A', slDat: 18, slThucNhan: 18, giaNhap: 18500, hanNgay: 10 },
      ],
    },
    // --- Phiếu nhận hàng mở rộng 90 ngày (PNH-DEMO-EXT-01..06) ---
    {
      maPhieu: 'PNH-DEMO-EXT-01',
      poMa: 'PO-DEMO-EXT-01',
      nccMa: 'NCC-TH',
      ngayOffset: -81,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-16', maLo: 'LO-DEMO-THTM-B', slDat: 144, slThucNhan: 144, giaNhap: 7600, hanNgay: 140 },
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', slDat: 48, slThucNhan: 48, giaNhap: 6900, hanNgay: 120 },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-EXT-02',
      poMa: 'PO-DEMO-EXT-02',
      nccMa: 'NCC-MASAN',
      ngayOffset: -73,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-22', maLo: 'LO-DEMO-OMACHI-A', slDat: 90, slThucNhan: 90, giaNhap: 7100, hanNgay: 165 },
        { maHang: 'SP-DEMO-23', maLo: 'LO-DEMO-GAOST25-A', slDat: 24, slThucNhan: 24, giaNhap: 145000, hanNgay: 200 },
        { maHang: 'SP-DEMO-24', maLo: 'LO-DEMO-MAGGI-A', slDat: 24, slThucNhan: 24, giaNhap: 25000, hanNgay: 260 },
        { maHang: 'SP-DEMO-25', maLo: 'LO-DEMO-CHINSU-A', slDat: 30, slThucNhan: 30, giaNhap: 21000, hanNgay: 240 },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-EXT-03',
      poMa: 'PO-DEMO-EXT-03',
      nccMa: 'NCC-UNILEVER',
      ngayOffset: -63,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-17', maLo: 'LO-DEMO-REDBULL-A', slDat: 72, slThucNhan: 72, giaNhap: 10500, hanNgay: 220 },
        { maHang: 'SP-DEMO-18', maLo: 'LO-DEMO-HLCOFFEE-A', slDat: 48, slThucNhan: 48, giaNhap: 10900, hanNgay: 175 },
        { maHang: 'SP-DEMO-29', maLo: 'LO-DEMO-LIFEBUOY-A', slDat: 18, slThucNhan: 18, giaNhap: 99000, hanNgay: null },
        { maHang: 'SP-DEMO-30', maLo: 'LO-DEMO-PULPPY-A', slDat: 24, slThucNhan: 24, giaNhap: 59000, hanNgay: null },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-EXT-04',
      poMa: 'PO-DEMO-EXT-04',
      nccMa: 'NCC-MASAN',
      ngayOffset: -32,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-19', maLo: 'LO-DEMO-OREO-A', slDat: 36, slThucNhan: 36, giaNhap: 14200, hanNgay: 190 },
        { maHang: 'SP-DEMO-20', maLo: 'LO-DEMO-HATDIEU-A', slDat: 18, slThucNhan: 18, giaNhap: 74000, hanNgay: 160 },
        { maHang: 'SP-DEMO-21', maLo: 'LO-DEMO-HARIBO-A', slDat: 15, slThucNhan: 15, giaNhap: 20500, hanNgay: 21 },
        { maHang: 'SP-DEMO-26', maLo: 'LO-DEMO-DUONGBH-A', slDat: 40, slThucNhan: 40, giaNhap: 24500, hanNgay: 320 },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-EXT-05',
      poMa: 'PO-DEMO-EXT-05',
      nccMa: 'NCC-TH',
      ngayOffset: -11,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-16', maLo: 'LO-DEMO-THTM-B', slDat: 96, slThucNhan: 96, giaNhap: 7900, hanNgay: 140 },
      ],
    },
    {
      maPhieu: 'PNH-DEMO-EXT-06',
      poMa: 'PO-DEMO-EXT-06',
      nccMa: 'NCC-DALAT',
      ngayOffset: -3,
      ketQua: KetQuaNhanHang.DU,
      trangThai: TrangThaiPhieuNhan.HOAN_TAT,
      chiTiets: [
        { maHang: 'SP-DEMO-27', maLo: 'LO-DEMO-CAMSANH-A', slDat: 20, slThucNhan: 20, giaNhap: 24000, hanNgay: 5 },
        { maHang: 'SP-DEMO-28', maLo: 'LO-DEMO-CHUOISU-A', slDat: 15, slThucNhan: 15, giaNhap: 16000, hanNgay: 3 },
      ],
    },
  ];

  const pnhMap = new Map<string, string>();
  let pnhTaoMoi = 0;
  for (const pnh of pnhMauList) {
    let rec = await prisma.phieuNhanHang.findUnique({ where: { ma_phieu: pnh.maPhieu } });
    if (!rec) {
      const ngayNhan = thoiGianVn(pnh.ngayOffset, 10, 15);
      const daNhapGia = pnh.trangThai === TrangThaiPhieuNhan.HOAN_TAT;
      rec = await prisma.phieuNhanHang.create({
        data: {
          chi_nhanh_id: cnId,
          ma_phieu: pnh.maPhieu,
          don_dat_hang_id: pnh.poMa ? poMap.get(pnh.poMa) : null,
          ncc_id: nccMap.get(pnh.nccMa)!,
          ngay_nhan: ngayNhan,
          nguoi_nhan_id: kho01.id,
          ket_qua: pnh.ketQua,
          trang_thai: pnh.trangThai,
          da_doi_soat: true,
          doi_soat_luc: ngayNhan,
          nguoi_nhap_gia_id: daNhapGia ? admin.id : null,
          nhap_gia_luc: daNhapGia ? thoiGianVn(pnh.ngayOffset, 11, 0) : null,
          tao_boi: 'SEED_DEMO',
          chi_tiet_phieu_nhans: {
            create: pnh.chiTiets.map((ct) => ({
              hang_hoa_id: hangMap.get(ct.maHang)!,
              lo_hang_id: loMap.get(ct.maLo)?.id ?? null,
              sl_dat: ct.slDat,
              sl_thuc_nhan: ct.slThucNhan,
              sl_thieu: ct.slThieu ?? 0,
              sl_loi: 0,
              han_su_dung: ct.hanNgay !== undefined && ct.hanNgay !== null ? congNgay(ct.hanNgay) : null,
              gia_nhap: BigInt(ct.giaNhap),
              tao_boi: 'SEED_DEMO',
            })),
          },
        },
      });

      // Ghi công nợ NCC (GHI_NO) với phiếu đã nhập giá
      if (daNhapGia) {
        const tongNo = pnh.chiTiets.reduce((s, c) => s + Math.round(c.slThucNhan * c.giaNhap), 0);
        if (tongNo > 0) {
          await prisma.congNoNCC.create({
            data: {
              chi_nhanh_id: cnId,
              ncc_id: nccMap.get(pnh.nccMa)!,
              phieu_nhan_id: rec.id,
              loai: LoaiCongNoNCC.GHI_NO,
              so_tien: BigInt(tongNo),
              ngay_ghi: thoiGianVn(pnh.ngayOffset, 11, 5),
              tao_boi: 'SEED_DEMO',
            },
          });
        }
      }
      pnhTaoMoi++;
    }
    pnhMap.set(pnh.maPhieu, rec.id);
  }

  // Ghi 1 khoản đã thanh toán công nợ cho NCC-VINAMILK để Công nợ NCC có cả GHI_NO & GHI_GIAM
  const nccVnmId = nccMap.get('NCC-VINAMILK')!;
  const daThanhToanVnm = await prisma.congNoNCC.findFirst({
    where: {
      chi_nhanh_id: cnId,
      ncc_id: nccVnmId,
      loai: LoaiCongNoNCC.GHI_GIAM,
      phieu_tra_id: null,
      tao_boi: 'SEED_DEMO',
    },
  });
  if (!daThanhToanVnm) {
    await prisma.congNoNCC.create({
      data: {
        chi_nhanh_id: cnId,
        ncc_id: nccVnmId,
        loai: LoaiCongNoNCC.GHI_GIAM,
        so_tien: BigInt(1000000),
        ngay_ghi: thoiGianVn(-7, 15, 0),
        tao_boi: 'SEED_DEMO',
      },
    });
  }
  console.log(`✓ Đã kiểm tra/tạo ${pnhMauList.length} phiếu nhận hàng (${pnhTaoMoi} mới) và công nợ NCC.`);

  // ============================================================================
  // 8. PHIẾU TRẢ HÀNG NHÀ CUNG CẤP (2 phiếu: 1 HOAN_TAT, 1 CHO_DUYET)
  // ============================================================================
  const pthMauList = [
    {
      maPhieu: 'PTH-DEMO-001',
      pnhMa: 'PNH-DEMO-003',
      nccMa: 'NCC-ACECOOK',
      ngayOffset: -4,
      trangThai: TrangThaiPhieu.HOAN_TAT,
      lyDo: 'Hộp bánh quy Danisa bị móp méo vỏ thiếc khi vận chuyển',
      chiTiets: [{ maHang: 'SP-DEMO-08', maLo: 'LO-DEMO-DANISA-A', soLuong: 2, lyDoTra: LyDoTraHang.LOI, donGiaGiamNo: 48000 }],
    },
    {
      maPhieu: 'PTH-DEMO-002',
      pnhMa: 'PNH-DEMO-004',
      nccMa: 'NCC-VINAMILK',
      ngayOffset: -1,
      trangThai: TrangThaiPhieu.CHO_DUYET,
      lyDo: '4 hộp sữa rách màng co, chờ xác nhận trả NCC',
      chiTiets: [{ maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', soLuong: 4, lyDoTra: LyDoTraHang.LOI, donGiaGiamNo: 7200 }],
    },
  ];

  let pthTaoMoi = 0;
  for (const pth of pthMauList) {
    const hienCo = await prisma.phieuTraHang.findUnique({ where: { ma_phieu: pth.maPhieu } });
    if (!hienCo) {
      const ngayTra = thoiGianVn(pth.ngayOffset, 14, 0);
      const rec = await prisma.phieuTraHang.create({
        data: {
          chi_nhanh_id: cnId,
          ma_phieu: pth.maPhieu,
          phieu_nhan_id: pnhMap.get(pth.pnhMa)!,
          ngay_tra: ngayTra,
          ly_do: pth.lyDo,
          trang_thai: pth.trangThai,
          tao_boi: 'SEED_DEMO',
          chi_tiet_phieu_tras: {
            create: pth.chiTiets.map((ct) => ({
              hang_hoa_id: hangMap.get(ct.maHang)!,
              lo_hang_id: loMap.get(ct.maLo)?.id ?? null,
              so_luong: ct.soLuong,
              ly_do_tra: ct.lyDoTra,
              tao_boi: 'SEED_DEMO',
            })),
          },
        },
      });
      if (pth.trangThai === TrangThaiPhieu.HOAN_TAT) {
        const tongGiam = pth.chiTiets.reduce((s, c) => s + Math.round(c.soLuong * c.donGiaGiamNo), 0);
        await prisma.congNoNCC.create({
          data: {
            chi_nhanh_id: cnId,
            ncc_id: nccMap.get(pth.nccMa)!,
            phieu_tra_id: rec.id,
            loai: LoaiCongNoNCC.GHI_GIAM,
            so_tien: BigInt(tongGiam),
            ngay_ghi: ngayTra,
            tao_boi: 'SEED_DEMO',
          },
        });
      }
      pthTaoMoi++;
    }
  }
  console.log(`✓ Đã kiểm tra/tạo ${pthMauList.length} phiếu trả hàng NCC (${pthTaoMoi} mới).`);

  // ============================================================================
  // 9. CA LÀM VIỆC (4 ca: 3 DA_KET + 1 CHO_XAC_NHAN; không để DANG_MO tránh xung đột test POS)
  // ============================================================================
  interface MauCa {
    maCa: string;
    nhanVienId: string;
    ngayOffset: number;
    trangThai: TrangThaiCa;
    quyDauCa: number;
    chenhLechTm: number;
    lyDoChenhLech?: string;
  }

  const caMauList: MauCa[] = [
    // 10 ca lịch sử tháng thứ 3 (ngày -89 đến -60, mỗi 3 ngày 1 ca đã kết)
    ...Array.from({ length: 10 }, (_, idx): MauCa => ({
      maCa: `CA-DEMO-3M-${String(idx + 1).padStart(2, '0')}`,
      nhanVienId: idx % 3 === 0 ? thuNgan02.id : idx % 3 === 1 ? thuNgan01.id : admin.id,
      ngayOffset: -89 + idx * 3,
      trangThai: TrangThaiCa.DA_KET,
      quyDauCa: idx % 2 === 0 ? 1500000 : 1000000,
      chenhLechTm: idx === 4 ? -20000 : 0,
      lyDoChenhLech: idx === 4 ? 'Thiếu 20.000đ tiền lẻ đã xác nhận kiểm quỹ cuối ca' : undefined,
    })),
    // 15 ca lịch sử 2 tháng (ngày -59 đến -15, mỗi 3 ngày 1 ca đã kết)
    ...Array.from({ length: 15 }, (_, idx): MauCa => ({
      maCa: `CA-DEMO-2M-${String(idx + 1).padStart(2, '0')}`,
      nhanVienId: idx % 4 === 2 ? admin.id : idx % 2 === 0 ? thuNgan01.id : thuNgan02.id,
      ngayOffset: -59 + idx * 3,
      trangThai: TrangThaiCa.DA_KET,
      quyDauCa: idx % 3 === 0 ? 1500000 : 1000000,
      chenhLechTm: idx === 9 ? -10000 : 0,
      lyDoChenhLech: idx === 9 ? 'Thiếu 10.000đ chênh lệch kết ca đã xác nhận' : undefined,
    })),
    { maCa: 'CA-DEMO-001', nhanVienId: thuNgan01.id, ngayOffset: -12, trangThai: TrangThaiCa.DA_KET, quyDauCa: 1000000, chenhLechTm: 0 },
    { maCa: 'CA-DEMO-002', nhanVienId: thuNgan01.id, ngayOffset: -8, trangThai: TrangThaiCa.DA_KET, quyDauCa: 1000000, chenhLechTm: 0 },
    { maCa: 'CA-DEMO-003', nhanVienId: admin.id, ngayOffset: -4, trangThai: TrangThaiCa.DA_KET, quyDauCa: 1500000, chenhLechTm: 0 },
    {
      maCa: 'CA-DEMO-004',
      nhanVienId: thuNgan01.id,
      ngayOffset: -1,
      trangThai: TrangThaiCa.CHO_XAC_NHAN,
      quyDauCa: 1000000,
      chenhLechTm: -15000,
      lyDoChenhLech: 'Thiếu 15.000đ tiền lẻ thối nhầm cho khách giờ cao điểm',
    },
  ];

  const caMap = new Map<string, string>();
  let caTaoMoi = 0;
  for (const ca of caMauList) {
    let rec = await prisma.caLamViec.findUnique({ where: { ma_ca: ca.maCa } });
    if (!rec) {
      rec = await prisma.caLamViec.create({
        data: {
          chi_nhanh_id: cnId,
          ma_ca: ca.maCa,
          nhan_vien_id: ca.nhanVienId,
          may_id: 'POS-01',
          thoi_gian_mo: thoiGianVn(ca.ngayOffset, 7, 30),
          thoi_gian_ket: thoiGianVn(ca.ngayOffset, 21, 30),
          quy_dau_ca: BigInt(ca.quyDauCa),
          tien_mat_dem_duoc: BigInt(ca.quyDauCa + ca.chenhLechTm),
          trang_thai: ca.trangThai,
          tao_boi: 'SEED_DEMO',
        },
      });
      caTaoMoi++;
    }
    caMap.set(ca.maCa, rec.id);
  }
  console.log(`✓ Đã kiểm tra/tạo ${caMauList.length} ca làm việc (${caTaoMoi} mới).`);

  // ============================================================================
  // 10. HÓA ĐƠN BÁN HÀNG (18 hóa đơn phủ 14 ngày & đủ 7 thứ trong tuần + 1 hóa đơn hủy)
  // ============================================================================
  interface DongHdMau {
    maHang: string;
    maLo: string;
    soLuong: number;
    maDvPhu?: string;
    kmMa?: string;
  }

  interface MauHd {
    maHd: string;
    caMa: string;
    ngayOffset: number;
    gioVn: number;
    phutVn: number;
    khachMa?: string;
    pt: 'TIEN_MAT' | 'CHUYEN_KHOAN' | 'SPLIT';
    tienGiam?: number;
    voucherMa?: string;
    diemDung?: number;
    trangThai?: TrangThaiHoaDon;
    huyLyDo?: string;
    dongList: DongHdMau[];
  }

  const hoaDonMauList: MauHd[] = [
    {
      maHd: 'HD-DEMO-001', caMa: 'CA-DEMO-001', ngayOffset: -13, gioVn: 8, phutVn: 45, khachMa: 'KH-DEMO-01', pt: 'TIEN_MAT',
      dongList: [
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', soLuong: 2, maDvPhu: 'LOC4', kmMa: 'KM-DEMO-SUA10' },
        { maHang: 'SP-DEMO-06', maLo: 'LO-DEMO-MIHH-A', soLuong: 5 },
      ],
    },
    {
      maHd: 'HD-DEMO-002', caMa: 'CA-DEMO-001', ngayOffset: -12, gioVn: 11, phutVn: 20, khachMa: 'KH-DEMO-02', pt: 'CHUYEN_KHOAN',
      dongList: [
        { maHang: 'SP-DEMO-10', maLo: 'LO-DEMO-NEPTUNE-A', soLuong: 2 },
        { maHang: 'SP-DEMO-11', maLo: 'LO-DEMO-NAMNGU-A', soLuong: 2 },
        { maHang: 'SP-DEMO-12', maLo: 'LO-DEMO-TAO-A', soLuong: 1.5 },
      ],
    },
    {
      maHd: 'HD-DEMO-003', caMa: 'CA-DEMO-001', ngayOffset: -11, gioVn: 17, phutVn: 10, pt: 'TIEN_MAT',
      dongList: [
        { maHang: 'SP-DEMO-03', maLo: 'LO-DEMO-LAVIE-A', soLuong: 1, maDvPhu: 'THUNG24' },
        { maHang: 'SP-DEMO-05', maLo: 'LO-DEMO-COCA-A', soLuong: 1, maDvPhu: 'LOC6' },
      ],
    },
    {
      maHd: 'HD-DEMO-004', caMa: 'CA-DEMO-001', ngayOffset: -10, gioVn: 19, phutVn: 5, khachMa: 'KH-DEMO-03', pt: 'SPLIT', tienGiam: 10000,
      dongList: [
        { maHang: 'SP-DEMO-08', maLo: 'LO-DEMO-DANISA-A', soLuong: 2 },
        { maHang: 'SP-DEMO-04', maLo: 'LO-DEMO-TRA04-A', soLuong: 1, maDvPhu: 'LOC6' },
        { maHang: 'SP-DEMO-13', maLo: 'LO-DEMO-CACHUA-A', soLuong: 2 },
      ],
    },
    {
      maHd: 'HD-DEMO-005', caMa: 'CA-DEMO-002', ngayOffset: -9, gioVn: 9, phutVn: 30, pt: 'TIEN_MAT',
      dongList: [
        { maHang: 'SP-DEMO-06', maLo: 'LO-DEMO-MIHH-A', soLuong: 1, maDvPhu: 'THUNG30' },
        { maHang: 'SP-DEMO-07', maLo: 'LO-DEMO-PHODN-A', soLuong: 4 },
      ],
    },
    {
      maHd: 'HD-DEMO-006', caMa: 'CA-DEMO-002', ngayOffset: -8, gioVn: 14, phutVn: 40, khachMa: 'KH-DEMO-04', pt: 'CHUYEN_KHOAN',
      voucherMa: 'VC100', diemDung: 100,
      dongList: [
        { maHang: 'SP-DEMO-15', maLo: 'LO-DEMO-OMO-A', soLuong: 1 },
        { maHang: 'SP-DEMO-14', maLo: 'LO-DEMO-SUNLIGHT-A', soLuong: 2 },
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', soLuong: 1, maDvPhu: 'LOC4' },
      ],
    },
    {
      maHd: 'HD-DEMO-007', caMa: 'CA-DEMO-002', ngayOffset: -7, gioVn: 18, phutVn: 15, pt: 'TIEN_MAT',
      dongList: [
        { maHang: 'SP-DEMO-05', maLo: 'LO-DEMO-COCA-A', soLuong: 6 },
        { maHang: 'SP-DEMO-03', maLo: 'LO-DEMO-LAVIE-A', soLuong: 10 },
        { maHang: 'SP-DEMO-12', maLo: 'LO-DEMO-TAO-A', soLuong: 2.2 },
      ],
    },
    {
      maHd: 'HD-DEMO-008', caMa: 'CA-DEMO-002', ngayOffset: -6, gioVn: 10, phutVn: 5, khachMa: 'KH-DEMO-01', pt: 'CHUYEN_KHOAN',
      dongList: [
        { maHang: 'SP-DEMO-02', maLo: 'LO-DEMO-PROBI-A', soLuong: 3 },
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-A', soLuong: 8 },
        { maHang: 'SP-DEMO-13', maLo: 'LO-DEMO-CACHUA-A', soLuong: 1.5 },
      ],
    },
    {
      maHd: 'HD-DEMO-009', caMa: 'CA-DEMO-003', ngayOffset: -5, gioVn: 16, phutVn: 30, pt: 'TIEN_MAT', tienGiam: 5000,
      dongList: [
        { maHang: 'SP-DEMO-06', maLo: 'LO-DEMO-MIHH-A', soLuong: 12, kmMa: 'KM-DEMO-MI5K' },
        { maHang: 'SP-DEMO-11', maLo: 'LO-DEMO-NAMNGU-A', soLuong: 3 },
      ],
    },
    {
      maHd: 'HD-DEMO-010', caMa: 'CA-DEMO-003', ngayOffset: -4, gioVn: 11, phutVn: 50, khachMa: 'KH-DEMO-02', pt: 'CHUYEN_KHOAN',
      dongList: [
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', soLuong: 1, maDvPhu: 'THUNG48' },
        { maHang: 'SP-DEMO-08', maLo: 'LO-DEMO-DANISA-A', soLuong: 1 },
      ],
    },
    {
      maHd: 'HD-DEMO-011', caMa: 'CA-DEMO-003', ngayOffset: -4, gioVn: 19, phutVn: 20, pt: 'TIEN_MAT',
      dongList: [
        { maHang: 'SP-DEMO-04', maLo: 'LO-DEMO-TRA04-A', soLuong: 6 },
        { maHang: 'SP-DEMO-05', maLo: 'LO-DEMO-COCA-A', soLuong: 1, maDvPhu: 'LOC6' },
        { maHang: 'SP-DEMO-12', maLo: 'LO-DEMO-TAO-A', soLuong: 1.8 },
      ],
    },
    {
      maHd: 'HD-DEMO-012', caMa: 'CA-DEMO-003', ngayOffset: -3, gioVn: 15, phutVn: 10, khachMa: 'KH-DEMO-03', pt: 'TIEN_MAT',
      dongList: [
        { maHang: 'SP-DEMO-10', maLo: 'LO-DEMO-NEPTUNE-A', soLuong: 2 },
        { maHang: 'SP-DEMO-14', maLo: 'LO-DEMO-SUNLIGHT-A', soLuong: 3 },
      ],
    },
    {
      maHd: 'HD-DEMO-013', caMa: 'CA-DEMO-004', ngayOffset: -2, gioVn: 9, phutVn: 15, khachMa: 'KH-DEMO-04', pt: 'SPLIT', tienGiam: 20000,
      dongList: [
        { maHang: 'SP-DEMO-05', maLo: 'LO-DEMO-COCA-A', soLuong: 1, maDvPhu: 'THUNG24' },
        { maHang: 'SP-DEMO-03', maLo: 'LO-DEMO-LAVIE-A', soLuong: 1, maDvPhu: 'THUNG24' },
      ],
    },
    {
      maHd: 'HD-DEMO-014', caMa: 'CA-DEMO-004', ngayOffset: -2, gioVn: 17, phutVn: 45, pt: 'TIEN_MAT',
      dongList: [
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', soLuong: 3, maDvPhu: 'LOC4' },
        { maHang: 'SP-DEMO-06', maLo: 'LO-DEMO-MIHH-A', soLuong: 10 },
        { maHang: 'SP-DEMO-13', maLo: 'LO-DEMO-CACHUA-A', soLuong: 2.5 },
      ],
    },
    {
      maHd: 'HD-DEMO-015', caMa: 'CA-DEMO-004', ngayOffset: -1, gioVn: 10, phutVn: 30, khachMa: 'KH-DEMO-05', pt: 'CHUYEN_KHOAN',
      dongList: [
        { maHang: 'SP-DEMO-08', maLo: 'LO-DEMO-DANISA-A', soLuong: 2 },
        { maHang: 'SP-DEMO-02', maLo: 'LO-DEMO-PROBI-A', soLuong: 2 },
      ],
    },
    {
      maHd: 'HD-DEMO-016', caMa: 'CA-DEMO-004', ngayOffset: -1, gioVn: 18, phutVn: 20, pt: 'TIEN_MAT',
      dongList: [
        { maHang: 'SP-DEMO-12', maLo: 'LO-DEMO-TAO-A', soLuong: 2.0 },
        { maHang: 'SP-DEMO-04', maLo: 'LO-DEMO-TRA04-A', soLuong: 4 },
        { maHang: 'SP-DEMO-03', maLo: 'LO-DEMO-LAVIE-A', soLuong: 6 },
      ],
    },
    {
      maHd: 'HD-DEMO-017', caMa: 'CA-DEMO-004', ngayOffset: 0, gioVn: 8, phutVn: 55, khachMa: 'KH-DEMO-01', pt: 'TIEN_MAT',
      dongList: [
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', soLuong: 2, maDvPhu: 'LOC4' },
        { maHang: 'SP-DEMO-07', maLo: 'LO-DEMO-PHODN-A', soLuong: 3 },
      ],
    },
    {
      maHd: 'HD-DEMO-018', caMa: 'CA-DEMO-004', ngayOffset: 0, gioVn: 10, phutVn: 15, khachMa: 'KH-DEMO-02', pt: 'CHUYEN_KHOAN',
      dongList: [
        { maHang: 'SP-DEMO-10', maLo: 'LO-DEMO-NEPTUNE-A', soLuong: 1 },
        { maHang: 'SP-DEMO-11', maLo: 'LO-DEMO-NAMNGU-A', soLuong: 2 },
        { maHang: 'SP-DEMO-14', maLo: 'LO-DEMO-SUNLIGHT-A', soLuong: 1 },
      ],
    },
    {
      maHd: 'HD-DEMO-HUY-01', caMa: 'CA-DEMO-004', ngayOffset: -2, gioVn: 13, phutVn: 10, pt: 'TIEN_MAT',
      trangThai: TrangThaiHoaDon.DA_HUY,
      huyLyDo: 'Khách đổi ý chọn sản phẩm khác trước khi rời quầy',
      dongList: [
        { maHang: 'SP-DEMO-04', maLo: 'LO-DEMO-TRA04-A', soLuong: 2 },
      ],
    },
  ];

  // Bổ sung lịch sử bán hàng liên tục 2 tháng (ngày -59 đến 0: 15-20 đơn/ngày, xen kẽ vài ngày ít khách 6-9 đơn)
  const gioHangMau2Thang: DongHdMau[][] = [
    // Giỏ nhỏ mua nhanh (đồ uống / ăn vặt)
    [
      { maHang: 'SP-DEMO-03', maLo: 'LO-DEMO-LAVIE-A', soLuong: 2 },
      { maHang: 'SP-DEMO-04', maLo: 'LO-DEMO-TRA04-A', soLuong: 2 },
    ],
    [
      { maHang: 'SP-DEMO-05', maLo: 'LO-DEMO-COCA-A', soLuong: 3 },
      { maHang: 'SP-DEMO-06', maLo: 'LO-DEMO-MIHH-A', soLuong: 4 },
    ],
    [
      { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', soLuong: 1, maDvPhu: 'LOC4' },
      { maHang: 'SP-DEMO-07', maLo: 'LO-DEMO-PHODN-A', soLuong: 3 },
    ],
    [
      { maHang: 'SP-DEMO-02', maLo: 'LO-DEMO-PROBI-A', soLuong: 2 },
      { maHang: 'SP-DEMO-13', maLo: 'LO-DEMO-CACHUA-A', soLuong: 0.8 },
    ],
    // Giỏ trung bình đi chợ hằng ngày
    [
      { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', soLuong: 2, maDvPhu: 'LOC4' },
      { maHang: 'SP-DEMO-06', maLo: 'LO-DEMO-MIHH-A', soLuong: 6 },
      { maHang: 'SP-DEMO-13', maLo: 'LO-DEMO-CACHUA-A', soLuong: 1.2 },
    ],
    [
      { maHang: 'SP-DEMO-10', maLo: 'LO-DEMO-NEPTUNE-A', soLuong: 1 },
      { maHang: 'SP-DEMO-11', maLo: 'LO-DEMO-NAMNGU-A', soLuong: 2 },
      { maHang: 'SP-DEMO-12', maLo: 'LO-DEMO-TAO-A', soLuong: 1.5 },
    ],
    [
      { maHang: 'SP-DEMO-14', maLo: 'LO-DEMO-SUNLIGHT-A', soLuong: 1 },
      { maHang: 'SP-DEMO-02', maLo: 'LO-DEMO-PROBI-A', soLuong: 2 },
      { maHang: 'SP-DEMO-05', maLo: 'LO-DEMO-COCA-A', soLuong: 1, maDvPhu: 'LOC6' },
    ],
    // Giỏ lớn gia đình cuối tuần
    [
      { maHang: 'SP-DEMO-03', maLo: 'LO-DEMO-LAVIE-A', soLuong: 1, maDvPhu: 'THUNG24' },
      { maHang: 'SP-DEMO-05', maLo: 'LO-DEMO-COCA-A', soLuong: 2, maDvPhu: 'LOC6' },
      { maHang: 'SP-DEMO-08', maLo: 'LO-DEMO-DANISA-A', soLuong: 1 },
    ],
    [
      { maHang: 'SP-DEMO-15', maLo: 'LO-DEMO-OMO-A', soLuong: 1 },
      { maHang: 'SP-DEMO-14', maLo: 'LO-DEMO-SUNLIGHT-A', soLuong: 2 },
      { maHang: 'SP-DEMO-10', maLo: 'LO-DEMO-NEPTUNE-A', soLuong: 1 },
    ],
    [
      { maHang: 'SP-DEMO-06', maLo: 'LO-DEMO-MIHH-A', soLuong: 1, maDvPhu: 'THUNG30' },
      { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', soLuong: 2, maDvPhu: 'LOC4', kmMa: 'KM-DEMO-SUA10' },
      { maHang: 'SP-DEMO-12', maLo: 'LO-DEMO-TAO-A', soLuong: 1.8 },
    ],
    // Giỏ mở rộng gồm sản phẩm SP-DEMO-16..30
    [
      { maHang: 'SP-DEMO-16', maLo: 'LO-DEMO-THTM-B', soLuong: 2, maDvPhu: 'LOC4', kmMa: 'KM-DEMO-SUA10' },
      { maHang: 'SP-DEMO-19', maLo: 'LO-DEMO-OREO-A', soLuong: 2, kmMa: 'KM-DEMO-BANH15' },
      { maHang: 'SP-DEMO-27', maLo: 'LO-DEMO-CAMSANH-A', soLuong: 1.6 },
    ],
    [
      { maHang: 'SP-DEMO-23', maLo: 'LO-DEMO-GAOST25-A', soLuong: 1, kmMa: 'KM-DEMO-GAO10K' },
      { maHang: 'SP-DEMO-24', maLo: 'LO-DEMO-MAGGI-A', soLuong: 1 },
      { maHang: 'SP-DEMO-25', maLo: 'LO-DEMO-CHINSU-A', soLuong: 1 },
    ],
    [
      { maHang: 'SP-DEMO-17', maLo: 'LO-DEMO-REDBULL-A', soLuong: 1, maDvPhu: 'LOC6' },
      { maHang: 'SP-DEMO-18', maLo: 'LO-DEMO-HLCOFFEE-A', soLuong: 3 },
      { maHang: 'SP-DEMO-22', maLo: 'LO-DEMO-OMACHI-A', soLuong: 5 },
    ],
    [
      { maHang: 'SP-DEMO-29', maLo: 'LO-DEMO-LIFEBUOY-A', soLuong: 1 },
      { maHang: 'SP-DEMO-30', maLo: 'LO-DEMO-PULPPY-A', soLuong: 1 },
      { maHang: 'SP-DEMO-26', maLo: 'LO-DEMO-DUONGBH-A', soLuong: 2 },
    ],
    [
      { maHang: 'SP-DEMO-20', maLo: 'LO-DEMO-HATDIEU-A', soLuong: 1, kmMa: 'KM-DEMO-BANH15' },
      { maHang: 'SP-DEMO-28', maLo: 'LO-DEMO-CHUOISU-A', soLuong: 1.5 },
      { maHang: 'SP-DEMO-16', maLo: 'LO-DEMO-THTM-B', soLuong: 4 },
    ],
  ];
  const dsKhachDemo = [
    'KH-DEMO-01', 'KH-DEMO-02', 'KH-DEMO-03', 'KH-DEMO-04', 'KH-DEMO-05',
    'KH-DEMO-06', 'KH-DEMO-07', 'KH-DEMO-08', 'KH-DEMO-09', 'KH-DEMO-10',
    'KH-DEMO-11', 'KH-DEMO-12', 'KH-DEMO-13', 'KH-DEMO-14', 'KH-DEMO-15',
  ] as const;

  const tinhSoDonMucTieu = (ngay: number): number => {
    const idxNgay = ngay + 89; // 0..89
    const thu = thoiGianVn(ngay, 12, 0).getUTCDay(); // 0=CN, 5=T6, 6=T7
    // Xen kẽ một số ngày mưa / giữa tuần ít khách (6-9 đơn/ngày)
    const laNgayItKhach =
      ngay !== 0 &&
      thu >= 1 &&
      thu <= 4 &&
      (idxNgay % 9 === 2 || idxNgay % 13 === 5);
    if (laNgayItKhach) return 6 + (idxNgay % 4); // 6..9 đơn
    // Cuối tuần đông khách (18-21 đơn/ngày)
    if (thu === 0 || thu === 5 || thu === 6) return 18 + (idxNgay % 4); // 18..21 đơn
    // Ngày thường ổn định (15-17 đơn/ngày)
    return 15 + (idxNgay % 3); // 15..17 đơn
  };

  // Lịch sử tháng thứ 3 (ngày -89 đến -60)
  for (let ngay = -89; ngay <= -60; ngay++) {
    const idxNgay = ngay + 89; // 0..29
    const caIdx = Math.min(9, Math.floor(idxNgay / 3));
    const caMa = `CA-DEMO-3M-${String(caIdx + 1).padStart(2, '0')}`;
    const soDonTrongNgay = tinhSoDonMucTieu(ngay);

    for (let k = 0; k < soDonTrongNgay; k++) {
      const seedIdx = idxNgay * 31 + k;
      const pt: MauHd['pt'] =
        seedIdx % 11 === 0 ? 'SPLIT' : seedIdx % 3 === 1 ? 'CHUYEN_KHOAN' : 'TIEN_MAT';
      const coKhach = seedIdx % 3 !== 2;
      const dungVoucher = coKhach && seedIdx % 19 === 0;
      const giamKmDon = seedIdx % 9 === 0 ? 15000 : 0;
      const tongPhut = 7 * 60 + 30 + Math.floor((k * (13 * 60 + 40)) / Math.max(1, soDonTrongNgay)) + (seedIdx % 17);
      const gioVn = Math.min(21, Math.floor(tongPhut / 60));
      const phutVn = tongPhut % 60;

      hoaDonMauList.push({
        maHd: `HD-DEMO-3M-D${String(Math.abs(ngay)).padStart(2, '0')}-${k + 1}`,
        caMa,
        ngayOffset: ngay,
        gioVn,
        phutVn,
        khachMa: coKhach ? dsKhachDemo[seedIdx % dsKhachDemo.length] : undefined,
        pt,
        tienGiam: giamKmDon > 0 ? giamKmDon : undefined,
        voucherMa: dungVoucher ? 'VC100' : undefined,
        diemDung: dungVoucher ? 100 : undefined,
        dongList: gioHangMau2Thang[seedIdx % gioHangMau2Thang.length],
      });
    }
  }

  for (let ngay = -59; ngay <= -15; ngay++) {
    const idxNgay = ngay + 59; // 0..44
    const caIdx = Math.min(14, Math.floor(idxNgay / 3));
    const caMa = `CA-DEMO-2M-${String(caIdx + 1).padStart(2, '0')}`;
    const soDonTrongNgay = tinhSoDonMucTieu(ngay);

    for (let k = 0; k < soDonTrongNgay; k++) {
      const seedIdx = idxNgay * 23 + k;
      const pt: MauHd['pt'] =
        seedIdx % 11 === 0 ? 'SPLIT' : seedIdx % 3 === 1 ? 'CHUYEN_KHOAN' : 'TIEN_MAT';
      const coKhach = seedIdx % 3 !== 2;
      const dungVoucher = coKhach && seedIdx % 19 === 0;
      const giamKmDon = seedIdx % 9 === 0 ? 15000 : 0;
      // Rải đều khung giờ mở cửa 07:30 -> 21:15
      const tongPhut = 7 * 60 + 30 + Math.floor((k * (13 * 60 + 40)) / Math.max(1, soDonTrongNgay)) + (seedIdx % 17);
      const gioVn = Math.min(21, Math.floor(tongPhut / 60));
      const phutVn = tongPhut % 60;

      hoaDonMauList.push({
        maHd: `HD-DEMO-2M-D${String(Math.abs(ngay)).padStart(2, '0')}-${k + 1}`,
        caMa,
        ngayOffset: ngay,
        gioVn,
        phutVn,
        khachMa: coKhach ? dsKhachDemo[seedIdx % dsKhachDemo.length] : undefined,
        pt,
        tienGiam: giamKmDon > 0 ? giamKmDon : undefined,
        voucherMa: dungVoucher ? 'VC100' : undefined,
        diemDung: dungVoucher ? 100 : undefined,
        dongList: gioHangMau2Thang[seedIdx % gioHangMau2Thang.length],
      });
    }
  }

  // Bổ sung đơn cho 15 ngày gần nhất (-14..0) để đạt 15-20 đơn/ngày (vẫn có ngày ít 6-9 đơn)
  for (let ngay = -14; ngay <= 0; ngay++) {
    const absNgay = Math.abs(ngay);
    const caMa =
      ngay <= -10 ? 'CA-DEMO-001' : ngay <= -6 ? 'CA-DEMO-002' : ngay <= -3 ? 'CA-DEMO-003' : 'CA-DEMO-004';

    // Giữ lại mã cũ HD-DEMO-2M-Rxx cho -13..-1 để tương thích idempotent
    if (ngay <= -1 && ngay >= -13) {
      hoaDonMauList.push({
        maHd: `HD-DEMO-2M-R${String(absNgay).padStart(2, '0')}`,
        caMa,
        ngayOffset: ngay,
        gioVn: 16 + (absNgay % 4),
        phutVn: (absNgay * 13) % 55,
        khachMa: absNgay % 2 === 0 ? dsKhachDemo[absNgay % dsKhachDemo.length] : undefined,
        pt: absNgay % 3 === 0 ? 'CHUYEN_KHOAN' : absNgay % 5 === 0 ? 'SPLIT' : 'TIEN_MAT',
        tienGiam: absNgay % 4 === 0 ? 10000 : undefined,
        dongList: gioHangMau2Thang[(absNgay + 2) % gioHangMau2Thang.length],
      });
    }

    const daCoTrongNgay = hoaDonMauList.filter(
      (h) => h.ngayOffset === ngay && h.trangThai !== TrangThaiHoaDon.DA_HUY,
    ).length;
    const mucTieu = tinhSoDonMucTieu(ngay);
    const canThem = Math.max(0, mucTieu - daCoTrongNgay);

    const phutHienTaiVn = laySoPhutTrongNgayVnHienTai();
    const phutTranHomNay = Math.max(7 * 60 + 15, phutHienTaiVn - 10);
    const soDonCanTao =
      ngay === 0 && phutHienTaiVn < 7 * 60 + 30 ? Math.min(canThem, 2) : canThem;

    for (let k = 0; k < soDonCanTao; k++) {
      const seedIdx = (ngay + 89) * 29 + k;
      const pt: MauHd['pt'] =
        seedIdx % 11 === 0 ? 'SPLIT' : seedIdx % 3 === 1 ? 'CHUYEN_KHOAN' : 'TIEN_MAT';
      const coKhach = seedIdx % 3 !== 2;
      const dungVoucher = coKhach && seedIdx % 17 === 0;
      const giamKmDon = seedIdx % 8 === 0 ? 10000 : 0;

      let tongPhut: number;
      if (ngay === 0) {
        const phutBatDau = Math.min(7 * 60 + 10, Math.max(5, phutHienTaiVn - 30));
        const khoangPhut = Math.max(5, phutTranHomNay - phutBatDau);
        tongPhut = phutBatDau + Math.floor((k * khoangPhut) / Math.max(1, soDonCanTao));
      } else {
        tongPhut = 8 * 60 + Math.floor((k * (12 * 60 + 45)) / Math.max(1, soDonCanTao)) + (seedIdx % 19);
      }
      const gioVn = Math.min(21, Math.floor(tongPhut / 60));
      const phutVn = tongPhut % 60;

      hoaDonMauList.push({
        maHd: `HD-DEMO-2M-N${String(absNgay).padStart(2, '0')}-${k + 1}`,
        caMa,
        ngayOffset: ngay,
        gioVn,
        phutVn,
        khachMa: coKhach ? dsKhachDemo[seedIdx % dsKhachDemo.length] : undefined,
        pt,
        tienGiam: giamKmDon > 0 ? giamKmDon : undefined,
        voucherMa: dungVoucher ? 'VC100' : undefined,
        diemDung: dungVoucher ? 100 : undefined,
        dongList: gioHangMau2Thang[seedIdx % gioHangMau2Thang.length],
      });
    }
  }

  // Cộng dồn doanh thu theo ca để tạo DongDoiSoat & BienBanKetCa khớp 100%
  const tongCaTheoPt = new Map<string, { tm: number; ck: number }>();
  const hdMap = new Map<string, string>();
  const dsHdDaCo = await prisma.hoaDon.findMany({
    where: { chi_nhanh_id: cnId },
    select: { id: true, ma_hd: true },
  });
  const hdDaCoMap = new Map<string, string>(dsHdDaCo.map((x) => [x.ma_hd, x.id]));
  let hdTaoMoi = 0;

  for (const hd of hoaDonMauList) {
    const caId = caMap.get(hd.caMa)!;
    const isHuy = hd.trangThai === TrangThaiHoaDon.DA_HUY;

    // Tính tổng tiền hàng
    const dongDaTinh = hd.dongList.map((d) => {
      const dvInfo = d.maDvPhu
        ? dvPhuMap.get(`${d.maHang}:${d.maDvPhu}`)!
        : { ...dvCoSoMap.get(d.maHang)!, heSo: 1 };
      const loInfo = loMap.get(d.maLo)!;
      const thanhTien = Math.round(d.soLuong * dvInfo.giaBan);
      return {
        ...d,
        hangHoaId: hangMap.get(d.maHang)!,
        donViId: dvInfo.id,
        donGia: dvInfo.giaBan,
        heSo: dvInfo.heSo,
        thanhTien,
        loHangId: loInfo.id,
        giaVon: loInfo.giaVon,
      };
    });

    const tongTien = dongDaTinh.reduce((s, d) => s + d.thanhTien, 0);
    const tienGiam = hd.tienGiam ?? 0;
    const tienGiamVoucher = hd.voucherMa === 'VC100' ? 20000 : 0;
    const thucThu = Math.max(0, tongTien - tienGiam - tienGiamVoucher);
    const diemTich = !isHuy && hd.khachMa ? Math.floor(thucThu / 10000) : 0;

    if (!isHuy) {
      const acc = tongCaTheoPt.get(hd.caMa) || { tm: 0, ck: 0 };
      if (hd.pt === 'TIEN_MAT') acc.tm += thucThu;
      else if (hd.pt === 'CHUYEN_KHOAN') acc.ck += thucThu;
      else {
        const tmPart = Math.round(thucThu / 2);
        acc.tm += tmPart;
        acc.ck += thucThu - tmPart;
      }
      tongCaTheoPt.set(hd.caMa, acc);
    }

    const existingId = hdDaCoMap.get(hd.maHd);
    let rec = existingId ? { id: existingId } : null;
    if (!rec) {
      const thoiGian = thoiGianVn(hd.ngayOffset, hd.gioVn, hd.phutVn);
      rec = await prisma.hoaDon.create({
        data: {
          chi_nhanh_id: cnId,
          ma_hd: hd.maHd,
          thoi_gian: thoiGian,
          nguoi_ban_id: hd.caMa === 'CA-DEMO-003' ? admin.id : thuNgan01.id,
          ca_id: caId,
          may_id: 'POS-01',
          khach_hang_id: hd.khachMa ? khachMap.get(hd.khachMa) : null,
          tong_tien: BigInt(tongTien),
          tien_giam: BigInt(tienGiam),
          tien_giam_voucher: BigInt(tienGiamVoucher),
          muc_voucher_id: hd.voucherMa ? voucherMap.get(hd.voucherMa) : null,
          diem_dung: hd.diemDung ?? 0,
          diem_tich: diemTich,
          trang_thai: hd.trangThai ?? TrangThaiHoaDon.DA_THANH_TOAN,
          huy_boi_id: isHuy ? admin.id : null,
          huy_ly_do: hd.huyLyDo ?? null,
          tao_boi: 'SEED_DEMO',
        },
      });

      for (const d of dongDaTinh) {
        const ct = await prisma.chiTietHoaDon.create({
          data: {
            hoa_don_id: rec.id,
            hang_hoa_id: d.hangHoaId,
            don_vi_id: d.donViId,
            so_luong: d.soLuong,
            don_gia: BigInt(d.donGia),
            thanh_tien: BigInt(d.thanhTien),
            khuyen_mai_id: d.kmMa ? kmMap.get(d.kmMa) : null,
            tao_boi: 'SEED_DEMO',
          },
        });
        const slCoSo = Math.round(d.soLuong * d.heSo * 1000) / 1000;
        await prisma.phanBoLo.create({
          data: {
            chi_tiet_id: ct.id,
            lo_hang_id: d.loHangId,
            so_luong: slCoSo,
            gia_von: BigInt(d.giaVon),
          },
        });
        if (!isHuy) {
          await prisma.bienDongTon.create({
            data: {
              chi_nhanh_id: cnId,
              thoi_gian: thoiGian,
              lo_hang_id: d.loHangId,
              hang_hoa_id: d.hangHoaId,
              loai: LoaiBienDongTon.BAN,
              so_luong: -slCoSo,
              ton_sau: 10,
              chung_tu_loai: 'HOA_DON',
              chung_tu_id: rec.id,
              tao_boi: 'SEED_DEMO',
            },
          });
        }
      }

      // Thanh toán
      if (!isHuy) {
        if (hd.pt === 'TIEN_MAT') {
          const tienDua = Math.ceil(thucThu / 50000) * 50000;
          await prisma.thanhToan.create({
            data: {
              hoa_don_id: rec.id,
              phuong_thuc: PhuongThucTT.TIEN_MAT,
              so_tien: BigInt(thucThu),
              thoi_gian: thoiGian,
              tao_boi: 'SEED_DEMO',
              tien_mat: {
                create: {
                  tien_khach_dua: BigInt(tienDua),
                  tien_thoi_lai: BigInt(Math.max(0, tienDua - thucThu)),
                },
              },
            },
          });
        } else if (hd.pt === 'CHUYEN_KHOAN') {
          const tt = await prisma.thanhToan.create({
            data: {
              hoa_don_id: rec.id,
              phuong_thuc: PhuongThucTT.CHUYEN_KHOAN,
              so_tien: BigInt(thucThu),
              thoi_gian: thoiGian,
              tao_boi: 'SEED_DEMO',
            },
          });
          await prisma.chuyenKhoanQR.create({
            data: {
              chi_nhanh_id: cnId,
              ma_qr: `https://vietqr.app/img?bank=MB&acc=30092005382&amount=${thucThu}&des=ST${hd.maHd.replace(/[^A-Z0-9]/g, '')}`,
              noi_dung_ck: `ST${hd.maHd.replace(/[^A-Z0-9]/g, '')}`,
              so_tien: BigInt(thucThu),
              trang_thai_qr: TrangThaiQR.XAC_NHAN_TU_DONG,
              thoi_gian_het_han: new Date(
                Math.min(thoiGian.getTime() + 15 * 60 * 1000, MOC_TRAN_AN_TOAN.getTime()),
              ),
              ma_giao_dich: `SEPAY-${hd.maHd}`,
              tu_dong: true,
              may_id: 'POS-01',
              thanh_toan_id: tt.id,
              tao_boi: 'SEED_DEMO',
            },
          });
        } else {
          const tmPart = Math.round(thucThu / 2);
          const ckPart = thucThu - tmPart;
          await prisma.thanhToan.create({
            data: {
              hoa_don_id: rec.id,
              phuong_thuc: PhuongThucTT.TIEN_MAT,
              so_tien: BigInt(tmPart),
              thoi_gian: thoiGian,
              tao_boi: 'SEED_DEMO',
              tien_mat: { create: { tien_khach_dua: BigInt(tmPart), tien_thoi_lai: BigInt(0) } },
            },
          });
          const ttCk = await prisma.thanhToan.create({
            data: {
              hoa_don_id: rec.id,
              phuong_thuc: PhuongThucTT.CHUYEN_KHOAN,
              so_tien: BigInt(ckPart),
              thoi_gian: thoiGian,
              tao_boi: 'SEED_DEMO',
            },
          });
          await prisma.chuyenKhoanQR.create({
            data: {
              chi_nhanh_id: cnId,
              ma_qr: `https://vietqr.app/img?bank=MB&acc=30092005382&amount=${ckPart}&des=ST${hd.maHd.replace(/[^A-Z0-9]/g, '')}`,
              noi_dung_ck: `ST${hd.maHd.replace(/[^A-Z0-9]/g, '')}`,
              so_tien: BigInt(ckPart),
              trang_thai_qr: TrangThaiQR.XAC_NHAN_TU_DONG,
              thoi_gian_het_han: new Date(
                Math.min(thoiGian.getTime() + 15 * 60 * 1000, MOC_TRAN_AN_TOAN.getTime()),
              ),
              ma_giao_dich: `SEPAY-${hd.maHd}`,
              tu_dong: true,
              may_id: 'POS-01',
              thanh_toan_id: ttCk.id,
              tao_boi: 'SEED_DEMO',
            },
          });
        }

        if (hd.khachMa && diemTich > 0) {
          await prisma.lichSuDiem.create({
            data: {
              chi_nhanh_id: cnId,
              khach_hang_id: khachMap.get(hd.khachMa)!,
              thoi_gian: thoiGian,
              loai: LoaiBienDongDiem.TICH_DIEM,
              so_diem: diemTich,
              so_du_sau: 100 + diemTich,
              hoa_don_id: rec.id,
              nguoi_thuc_hien_id: thuNgan01.id,
              ly_do: `Tích điểm từ hóa đơn ${hd.maHd}`,
            },
          });
        }
      }

      hdTaoMoi++;
    }
    hdMap.set(hd.maHd, rec.id);
  }
  console.log(`✓ Đã kiểm tra/tạo ${hoaDonMauList.length} hóa đơn (${hdTaoMoi} mới).`);

  // Đồng bộ DongDoiSoat & BienBanKetCa cho 4 ca làm việc (idempotent)
  for (const ca of caMauList) {
    const caId = caMap.get(ca.maCa)!;
    const tong = tongCaTheoPt.get(ca.maCa) || { tm: 0, ck: 0 };
    const tmHeThong = ca.quyDauCa + tong.tm;
    const tmThucTe = tmHeThong + ca.chenhLechTm;

    await prisma.dongDoiSoat.upsert({
      where: { ca_id_phuong_thuc: { ca_id: caId, phuong_thuc: PhuongThucTT.TIEN_MAT } },
      update: {},
      create: {
        ca_id: caId,
        phuong_thuc: PhuongThucTT.TIEN_MAT,
        so_tien_he_thong: BigInt(tmHeThong),
        so_tien_thuc_te: BigInt(tmThucTe),
        chenh_lech: BigInt(ca.chenhLechTm),
        ly_do_giai_trinh: ca.lyDoChenhLech ?? null,
        da_xac_nhan: ca.trangThai === TrangThaiCa.DA_KET,
        nguoi_xac_nhan_id: ca.trangThai === TrangThaiCa.DA_KET ? admin.id : null,
        tao_boi: 'SEED_DEMO',
      },
    });

    await prisma.dongDoiSoat.upsert({
      where: { ca_id_phuong_thuc: { ca_id: caId, phuong_thuc: PhuongThucTT.CHUYEN_KHOAN } },
      update: {},
      create: {
        ca_id: caId,
        phuong_thuc: PhuongThucTT.CHUYEN_KHOAN,
        so_tien_he_thong: BigInt(tong.ck),
        so_tien_thuc_te: BigInt(tong.ck),
        chenh_lech: BigInt(0),
        da_xac_nhan: ca.trangThai === TrangThaiCa.DA_KET,
        nguoi_xac_nhan_id: ca.trangThai === TrangThaiCa.DA_KET ? admin.id : null,
        tao_boi: 'SEED_DEMO',
      },
    });

    if (ca.trangThai === TrangThaiCa.DA_KET) {
      const maBb = `BB-${ca.maCa}`;
      const bbCo = await prisma.bienBanKetCa.findUnique({ where: { ca_id: caId } });
      if (!bbCo) {
        await prisma.bienBanKetCa.create({
          data: {
            ca_id: caId,
            ma_bb: maBb,
            thoi_gian_lap: thoiGianVn(ca.ngayOffset, 21, 35),
            tong_doanh_thu: BigInt(tong.tm + tong.ck),
            tong_chenh_lech: BigInt(ca.chenhLechTm),
            ghi_chu: 'Biên bản kết ca mẫu đã đối soát khớp',
            tao_boi: 'SEED_DEMO',
          },
        });
      }
    }
  }

  // ============================================================================
  // 11. PHIẾU ĐỔI TRẢ KHÁCH HÀNG (1 phiếu để Tab 1 & Tab 4 có số liệu hoàn trả)
  // ============================================================================
  const pdtHienCo = await prisma.phieuDoiTra.findUnique({ where: { ma_phieu: 'PDT-DEMO-001' } });
  if (!pdtHienCo) {
    const hdGocId = hdMap.get('HD-DEMO-012');
    if (hdGocId) {
      const ctGoc = await prisma.chiTietHoaDon.findFirst({
        where: { hoa_don_id: hdGocId, hang_hoa_id: hangMap.get('SP-DEMO-14')! },
      });
      if (ctGoc) {
        const ngayDt = thoiGianVn(-3, 17, 0);
        const pdt = await prisma.phieuDoiTra.create({
          data: {
            chi_nhanh_id: cnId,
            ma_phieu: 'PDT-DEMO-001',
            thoi_gian: ngayDt,
            hoa_don_goc_id: hdGocId,
            hinh_thuc: HinhThucDoiTra.HOAN_TIEN,
            ly_do: 'Khách mua dư 1 chai nước rửa chén, còn nguyên tem',
            nguoi_lap_id: thuNgan01.id,
            nguoi_duyet_id: admin.id,
            tong_tien_hoan: BigInt(36000),
            tao_boi: 'SEED_DEMO',
            chi_tiet_doi_tras: {
              create: [
                {
                  chi_tiet_hoa_don_id: ctGoc.id,
                  so_luong: 1,
                  tinh_trang_hang: 'CON_TOT',
                  thanh_tien: BigInt(36000),
                  tao_boi: 'SEED_DEMO',
                },
              ],
            },
          },
        });
        await prisma.bienDongTon.create({
          data: {
            chi_nhanh_id: cnId,
            thoi_gian: ngayDt,
            lo_hang_id: loMap.get('LO-DEMO-SUNLIGHT-A')!.id,
            hang_hoa_id: hangMap.get('SP-DEMO-14')!,
            loai: LoaiBienDongTon.DOI_TRA,
            so_luong: 1,
            ton_sau: 22,
            chung_tu_loai: 'PHIEU_DOI_TRA',
            chung_tu_id: pdt.id,
            tao_boi: 'SEED_DEMO',
          },
        });
        console.log('✓ Đã tạo phiếu đổi trả khách hàng mẫu PDT-DEMO-001.');
      }
    }
  }

  // ============================================================================
  // 12. KIỂM KÊ & ĐIỀU CHỈNH TỒN (2 đợt kiểm kê + 2 phiếu điều chỉnh cho Tab 3 & trang Kiểm kê)
  // ============================================================================
  const kkDotMau = [
    {
      maKh: 'KHKK-DEMO-001',
      maPhieu: 'PKK-DEMO-001',
      maPdc: 'PDC-DEMO-001',
      nhomMa: 'NH-DOUONG',
      khuVuc: 'Kệ đồ uống & Tủ mát',
      ngayOffset: -9,
      trangThaiPhieu: TrangThaiPhieu.HOAN_TAT,
      trangThaiPdc: TrangThaiPhieu.DA_DUYET,
      lyDoPdc: 'Điều chỉnh tồn kho sau kiểm kê định kỳ nhóm Nước giải khát & Sữa',
      chiTiets: [
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', slSoSach: 82, slThucTe: 80, ghiChu: 'Thiếu 2 hộp (rách hộp khi xếp kệ)' },
        { maHang: 'SP-DEMO-04', maLo: 'LO-DEMO-TRA04-A', slSoSach: 35, slThucTe: 36, ghiChu: 'Thừa 1 chai sót kiểm kỳ trước' },
        { maHang: 'SP-DEMO-03', maLo: 'LO-DEMO-LAVIE-A', slSoSach: 72, slThucTe: 72, ghiChu: 'Khớp sổ sách' },
      ],
    },
    {
      maKh: 'KHKK-DEMO-002',
      maPhieu: 'PKK-DEMO-002',
      maPdc: 'PDC-DEMO-002',
      nhomMa: 'NH-MIANLIEN',
      khuVuc: 'Kệ đồ khô & Mì ăn liền',
      ngayOffset: -2,
      trangThaiPhieu: TrangThaiPhieu.CHO_DUYET,
      trangThaiPdc: TrangThaiPhieu.CHO_DUYET,
      lyDoPdc: 'Đề nghị điều chỉnh hao hụt kiểm kê kệ Mì ăn liền (chờ Quản lý duyệt)',
      chiTiets: [
        { maHang: 'SP-DEMO-06', maLo: 'LO-DEMO-MIHH-A', slSoSach: 98, slThucTe: 95, ghiChu: 'Thiếu 3 gói bị vỡ vụn' },
        { maHang: 'SP-DEMO-07', maLo: 'LO-DEMO-PHODN-A', slSoSach: 6, slThucTe: 6, ghiChu: 'Khớp sổ sách' },
      ],
    },
    {
      maKh: 'KHKK-DEMO-003',
      maPhieu: 'PKK-DEMO-003',
      maPdc: 'PDC-DEMO-003',
      nhomMa: 'NH-BANHKEO',
      khuVuc: 'Kệ bánh kẹo & đồ ăn vặt',
      ngayOffset: -32,
      trangThaiPhieu: TrangThaiPhieu.HOAN_TAT,
      trangThaiPdc: TrangThaiPhieu.DA_DUYET,
      lyDoPdc: 'Điều chỉnh tồn kho sau kiểm kê tháng trước nhóm Bánh kẹo',
      chiTiets: [
        { maHang: 'SP-DEMO-19', maLo: 'LO-DEMO-OREO-A', slSoSach: 36, slThucTe: 34, ghiChu: 'Thiếu 2 gói rách bao bì' },
        { maHang: 'SP-DEMO-20', maLo: 'LO-DEMO-HATDIEU-A', slSoSach: 16, slThucTe: 16, ghiChu: 'Khớp sổ sách' },
      ],
    },
    {
      maKh: 'KHKK-DEMO-004',
      maPhieu: 'PKK-DEMO-004',
      maPdc: 'PDC-DEMO-004',
      nhomMa: 'NH-GIAVI',
      khuVuc: 'Kệ gia vị & dầu ăn',
      ngayOffset: -16,
      trangThaiPhieu: TrangThaiPhieu.HOAN_TAT,
      trangThaiPdc: TrangThaiPhieu.DA_DUYET,
      lyDoPdc: 'Điều chỉnh tồn kho sau kiểm kê định kỳ nhóm Gia vị',
      chiTiets: [
        { maHang: 'SP-DEMO-24', maLo: 'LO-DEMO-MAGGI-A', slSoSach: 29, slThucTe: 28, ghiChu: 'Thiếu 1 chai nứt nắp khi xếp kệ' },
        { maHang: 'SP-DEMO-25', maLo: 'LO-DEMO-CHINSU-A', slSoSach: 32, slThucTe: 32, ghiChu: 'Khớp sổ sách' },
      ],
    },
  ];

  let kkTaoMoi = 0;
  for (const dot of kkDotMau) {
    let kh = await prisma.keHoachKiemKe.findUnique({ where: { ma_kh: dot.maKh } });
    if (!kh) {
      kh = await prisma.keHoachKiemKe.create({
        data: {
          chi_nhanh_id: cnId,
          ma_kh: dot.maKh,
          ngay_bat_dau: congNgay(dot.ngayOffset),
          ngay_ket_thuc: congNgay(dot.ngayOffset),
          loai_kiem_ke: KieuKiemKe.CHI_TIET,
          nhom_hang_id: nhomMap.get(dot.nhomMa)!,
          khu_vuc: dot.khuVuc,
          nguoi_lap_id: admin.id,
          tao_boi: 'SEED_DEMO',
          ke_hoach_thuc_hiens: {
            create: [{ tai_khoan_id: kho01.id }],
          },
        },
      });
    }

    let pkk = await prisma.phieuKiemKe.findUnique({ where: { ma_phieu: dot.maPhieu } });
    if (!pkk) {
      const thoiGianKk = thoiGianVn(dot.ngayOffset, 15, 0);
      pkk = await prisma.phieuKiemKe.create({
        data: {
          chi_nhanh_id: cnId,
          ma_phieu: dot.maPhieu,
          ke_hoach_id: kh.id,
          thoi_gian_bat_dau: thoiGianKk,
          chot_luc: thoiGianVn(dot.ngayOffset, 16, 0),
          nguoi_kiem_id: kho01.id,
          trang_thai: dot.trangThaiPhieu,
          tao_boi: 'SEED_DEMO',
          chi_tiet_kiem_kes: {
            create: dot.chiTiets.map((ct) => ({
              hang_hoa_id: hangMap.get(ct.maHang)!,
              lo_hang_id: loMap.get(ct.maLo)!.id,
              ton_chot: ct.slSoSach,
              thoi_gian_dem: thoiGianKk,
              sl_so_sach: ct.slSoSach,
              sl_thuc_te: ct.slThucTe,
              chenh_lech: ct.slThucTe - ct.slSoSach,
              ghi_chu: ct.ghiChu,
              tao_boi: 'SEED_DEMO',
            })),
          },
        },
      });
      kkTaoMoi++;
    }

    const pdcCo = await prisma.phieuDieuChinh.findUnique({ where: { ma_phieu: dot.maPdc } });
    if (!pdcCo) {
      const dongLech = dot.chiTiets.filter((c) => c.slThucTe !== c.slSoSach);
      const gtTruoc = dongLech.reduce((s, c) => s + Math.round(c.slSoSach * loMap.get(c.maLo)!.giaVon), 0);
      const gtSau = dongLech.reduce((s, c) => s + Math.round(c.slThucTe * loMap.get(c.maLo)!.giaVon), 0);
      await prisma.phieuDieuChinh.create({
        data: {
          chi_nhanh_id: cnId,
          ma_phieu: dot.maPdc,
          phieu_kiem_ke_id: pkk.id,
          ly_do: dot.lyDoPdc,
          gia_tri_truoc: BigInt(gtTruoc),
          gia_tri_sau: BigInt(gtSau),
          nguoi_lap_id: kho01.id,
          nguoi_duyet_id: dot.trangThaiPdc === TrangThaiPhieu.DA_DUYET ? admin.id : null,
          trang_thai: dot.trangThaiPdc,
          tao_boi: 'SEED_DEMO',
          chi_tiet_dieu_chinhs: {
            create: dongLech.map((ct) => ({
              hang_hoa_id: hangMap.get(ct.maHang)!,
              lo_hang_id: loMap.get(ct.maLo)!.id,
              chenh_lech: ct.slThucTe - ct.slSoSach,
              tao_boi: 'SEED_DEMO',
            })),
          },
        },
      });
    }
  }
  console.log(`✓ Đã kiểm tra/tạo ${kkDotMau.length} đợt kiểm kê & phiếu điều chỉnh (${kkTaoMoi} mới).`);

  // ============================================================================
  // 13. PHIẾU HỦY HÀNG & DANH SÁCH SOÁT HẠN KỆ
  // ============================================================================
  const phhMauList = [
    {
      maPhieu: 'PHH-DEMO-001',
      ngayOffset: -5,
      trangThai: TrangThaiPhieu.HOAN_TAT,
      lyDo: 'Hủy 2 hộp sữa tươi bị phồng hộp trong tủ mát',
      loMa: 'LO-DEMO-SUA01-A',
      soLuong: 2,
      lyDoCt: LyDoChiTietHuyHang.LOI,
    },
    {
      maPhieu: 'PHH-DEMO-002',
      ngayOffset: -1,
      trangThai: TrangThaiPhieu.CHO_DUYET,
      lyDo: 'Hủy 3 lốc sữa chua uống Probi quá hạn sử dụng (chờ Quản lý xác nhận)',
      loMa: 'LO-DEMO-PROBI-EX',
      soLuong: 3,
      lyDoCt: LyDoChiTietHuyHang.HET_HAN,
    },
    {
      maPhieu: 'PHH-DEMO-003',
      ngayOffset: -26,
      trangThai: TrangThaiPhieu.HOAN_TAT,
      lyDo: 'Hủy 1.2kg cà chua Đà Lạt dập úng cuối ngày',
      loMa: 'LO-DEMO-CACHUA-A',
      soLuong: 1.2,
      lyDoCt: LyDoChiTietHuyHang.LOI,
    },
    {
      maPhieu: 'PHH-DEMO-004',
      ngayOffset: -11,
      trangThai: TrangThaiPhieu.HOAN_TAT,
      lyDo: 'Hủy 1.5kg chuối sứ chín nhũn không đạt chuẩn bán lẻ',
      loMa: 'LO-DEMO-CHUOISU-A',
      soLuong: 1.5,
      lyDoCt: LyDoChiTietHuyHang.LOI,
    },
  ];

  let phhTaoMoi = 0;
  for (const phh of phhMauList) {
    const hienCo = await prisma.phieuHuyHang.findUnique({ where: { ma_phieu: phh.maPhieu } });
    if (!hienCo) {
      const loInfo = loMap.get(phh.loMa)!;
      const chiPhi = Math.round(phh.soLuong * loInfo.giaVon);
      await prisma.phieuHuyHang.create({
        data: {
          chi_nhanh_id: cnId,
          ma_phieu: phh.maPhieu,
          thoi_gian: thoiGianVn(phh.ngayOffset, 16, 30),
          ly_do: phh.lyDo,
          nguoi_lap_id: kho01.id,
          nguoi_xac_nhan_id: phh.trangThai === TrangThaiPhieu.HOAN_TAT ? admin.id : null,
          chi_phi_hao_hut: BigInt(chiPhi),
          trang_thai: phh.trangThai,
          tao_boi: 'SEED_DEMO',
          chi_tiet_huy_hangs: {
            create: [
              {
                lo_hang_id: loInfo.id,
                so_luong: phh.soLuong,
                ly_do_chi_tiet: phh.lyDoCt,
                tao_boi: 'SEED_DEMO',
              },
            ],
          },
        },
      });
      phhTaoMoi++;
    }
  }

  // Danh sách soát hạn hôm nay
  const ngayHomNay = congNgay(0);
  let dsSoatHan = await prisma.danhSachSoatHan.findUnique({
    where: { chi_nhanh_id_ngay: { chi_nhanh_id: cnId, ngay: ngayHomNay } },
  });
  if (!dsSoatHan) {
    dsSoatHan = await prisma.danhSachSoatHan.create({
      data: {
        chi_nhanh_id: cnId,
        ngay: ngayHomNay,
        trang_thai: 'CHO_SOAT',
        tao_boi: 'SEED_DEMO',
        dong_soat_hans: {
          create: [
            {
              hang_hoa_id: hangMap.get('SP-DEMO-01')!,
              lo_hang_id: loMap.get('LO-DEMO-SUA01-A')!.id,
              han_su_dung: congNgay(5),
              muc: '1',
              sl_so_sach: 16,
              da_soat: false,
              tao_boi: 'SEED_DEMO',
            },
            {
              hang_hoa_id: hangMap.get('SP-DEMO-02')!,
              lo_hang_id: loMap.get('LO-DEMO-PROBI-EX')!.id,
              han_su_dung: congNgay(-2),
              muc: 'QUA_HAN',
              sl_so_sach: 3,
              da_soat: false,
              tao_boi: 'SEED_DEMO',
            },
          ],
        },
      },
    });
  }
  console.log(`✓ Đã kiểm tra/tạo ${phhMauList.length} phiếu hủy hàng (${phhTaoMoi} mới) và danh sách soát hạn.`);

  // ============================================================================
  // 14. THÔNG BÁO / CẢNH BÁO (8 thông báo phủ đủ 5 nhóm & 3 mức độ nghiêm trọng)
  // ============================================================================
  const canhBaoMau = [
    {
      tieuDe: 'Lô sữa chua Probi đã hết hạn sử dụng',
      noiDung: 'Lô LO-DEMO-PROBI-EX (Sữa chua uống Probi lốc 5 chai) đã quá hạn 2 ngày, tồn 3 lốc. Vui lòng xác nhận phiếu hủy PHH-DEMO-002.',
      loai: LoaiCanhBao.HET_HAN,
      nhom: NhomThongBao.TON_KHO,
      mucDoEnum: MucDoNghiemTrong.KHAN_CAP,
      mucDo: 1,
      daXem: false,
      maHang: 'SP-DEMO-02',
      maLo: 'LO-DEMO-PROBI-EX',
      soNgayConLai: -2,
      ngayOffset: 0,
    },
    {
      tieuDe: 'Cảnh báo cận date mức 1: Sữa tươi Vinamilk 180ml',
      noiDung: 'Lô LO-DEMO-SUA01-A chỉ còn 5 ngày sử dụng (tồn 16 hộp). Đề xuất hạ giá cận date hoặc ghép combo.',
      loai: LoaiCanhBao.CAN_DATE,
      nhom: NhomThongBao.TON_KHO,
      mucDoEnum: MucDoNghiemTrong.CANH_BAO,
      mucDo: 1,
      daXem: false,
      maHang: 'SP-DEMO-01',
      maLo: 'LO-DEMO-SUA01-A',
      soNgayConLai: 5,
      ngayOffset: 0,
    },
    {
      tieuDe: 'Hết hàng tồn kho: Snack khoai tây OStar',
      noiDung: 'Sản phẩm SP-DEMO-09 đã về tồn 0 (ngưỡng tối thiểu 10 gói). Đã có trong đơn đặt PO-DEMO-001.',
      loai: LoaiCanhBao.TON_THAP,
      nhom: NhomThongBao.TON_KHO,
      mucDoEnum: MucDoNghiemTrong.KHAN_CAP,
      mucDo: 1,
      daXem: false,
      maHang: 'SP-DEMO-09',
      tonHienTai: 0,
      tonToiThieu: 10,
      slDeXuatMua: 20,
      ngayOffset: -1,
    },
    {
      tieuDe: 'Phiếu nhận hàng PNH-DEMO-005 đang chờ nhập giá NCC',
      noiDung: 'Kho đã hoàn tất kiểm đếm PNH-DEMO-005 từ Unilever. Quản lý vui lòng nhập đơn giá nhập để chốt công nợ.',
      loai: LoaiCanhBao.GIA_NHAP,
      nhom: NhomThongBao.MUA_HANG,
      mucDoEnum: MucDoNghiemTrong.CANH_BAO,
      mucDo: 2,
      daXem: false,
      ngayOffset: -1,
    },
    {
      tieuDe: 'Ca làm việc CA-DEMO-004 có chênh lệch tiền mặt chờ xác nhận',
      noiDung: 'Thu ngân Nguyễn Thị Lan kết ca CA-DEMO-004 lệch -15.000đ tiền mặt. Cần Quản lý xem và xác nhận.',
      loai: LoaiCanhBao.GIAO_DICH_KHONG_KHOP,
      nhom: NhomThongBao.DON_HANG,
      mucDoEnum: MucDoNghiemTrong.CANH_BAO,
      mucDo: 2,
      daXem: false,
      ngayOffset: -1,
    },
    {
      tieuDe: 'Phiếu điều chỉnh kiểm kê PDC-DEMO-002 chờ duyệt',
      noiDung: 'Đợt kiểm kê kệ Mì ăn liền phát hiện thiếu 3 gói Mì Hảo Hảo. Vui lòng kiểm tra và duyệt phiếu PDC-DEMO-002.',
      loai: LoaiCanhBao.TON_THAP,
      nhom: NhomThongBao.TON_KHO,
      mucDoEnum: MucDoNghiemTrong.THONG_TIN,
      mucDo: 2,
      daXem: true,
      maHang: 'SP-DEMO-06',
      ngayOffset: -2,
    },
    {
      tieuDe: 'Chương trình khuyến mãi KM-DEMO-DON200K đang áp dụng',
      noiDung: 'Ưu đãi giảm 10% (tối đa 30.000đ) cho đơn từ 200.000đ đã được kích hoạt trên toàn bộ máy POS.',
      loai: LoaiCanhBao.GIAM_TAY,
      nhom: NhomThongBao.KHUYEN_MAI,
      mucDoEnum: MucDoNghiemTrong.THONG_TIN,
      mucDo: 3,
      daXem: true,
      ngayOffset: -3,
    },
    {
      tieuDe: 'Tác vụ nền quét cận hạn & dọn thông báo hoàn tất',
      noiDung: 'Hệ thống đã tự động kiểm tra toàn bộ lô hàng FEFO và đồng bộ cảnh báo lúc 06:00 sáng nay.',
      loai: LoaiCanhBao.CAN_DATE,
      nhom: NhomThongBao.HE_THONG,
      mucDoEnum: MucDoNghiemTrong.THONG_TIN,
      mucDo: 3,
      daXem: true,
      ngayOffset: 0,
    },
    {
      tieuDe: 'Cảnh báo cận date mức 1: Sữa tươi TH True Milk 180ml',
      noiDung: 'Lô LO-DEMO-THTM-A chỉ còn 6 ngày sử dụng (tồn 12 hộp). Ưu tiên trưng bày đầu kệ FEFO.',
      loai: LoaiCanhBao.CAN_DATE,
      nhom: NhomThongBao.TON_KHO,
      mucDoEnum: MucDoNghiemTrong.CANH_BAO,
      mucDo: 1,
      daXem: false,
      maHang: 'SP-DEMO-16',
      maLo: 'LO-DEMO-THTM-A',
      soNgayConLai: 6,
      ngayOffset: 0,
    },
    {
      tieuDe: 'Đơn hàng Online mới #DHO-DEMO-017 chờ xác nhận',
      noiDung: 'Khách Đặng Thu Thảo (0901000006) vừa đặt đơn hàng trực tuyến trị giá 243.000đ trên Website KeyMart.',
      loai: LoaiCanhBao.DON_ONLINE_MOI,
      nhom: NhomThongBao.DON_HANG,
      mucDoEnum: MucDoNghiemTrong.CANH_BAO,
      mucDo: 1,
      daXem: false,
      ngayOffset: 0,
    },
  ];

  let cbTaoMoi = 0;
  for (const cb of canhBaoMau) {
    const daCo = await prisma.canhBao.findFirst({
      where: { chi_nhanh_id: cnId, tieu_de: cb.tieuDe },
    });
    if (!daCo) {
      await prisma.canhBao.create({
        data: {
          chi_nhanh_id: cnId,
          loai: cb.loai,
          nhom_thong_bao: cb.nhom,
          muc_do_nghiem_trong: cb.mucDoEnum,
          tieu_de: cb.tieuDe,
          thoi_gian: thoiGianVn(cb.ngayOffset, 7, 30),
          muc_do: cb.mucDo,
          noi_dung: cb.noiDung,
          da_xem: cb.daXem,
          hang_hoa_id: cb.maHang ? hangMap.get(cb.maHang) : null,
          lo_hang_id: cb.maLo ? loMap.get(cb.maLo)?.id : null,
          so_ngay_con_lai: cb.soNgayConLai ?? null,
          ton_hien_tai: cb.tonHienTai ?? null,
          ton_toi_thieu: cb.tonToiThieu ?? null,
          sl_de_xuat_mua: cb.slDeXuatMua ?? null,
        },
      });
      cbTaoMoi++;
    }
  }
  console.log(`✓ Đã kiểm tra/tạo ${canhBaoMau.length} cảnh báo/thông báo (${cbTaoMoi} mới).`);

  // ============================================================================
  // 15. NHẬT KÝ HỆ THỐNG MẪU (5 bản ghi để màn hình Nhật ký có dữ liệu ngay)
  // ============================================================================
  const nhatKyMau = [
    { hanhDong: 'TAO_DON_DAT_HANG', doiTuong: 'DonDatHang', doiTuongId: 'PO-DEMO-001', lyDo: 'Lập và gửi đơn đặt hàng Acecook qua Zalo', ngayOffset: -1 },
    { hanhDong: 'NHAP_GIA_NCC', doiTuong: 'PhieuNhanHang', doiTuongId: 'PNH-DEMO-004', lyDo: 'Chốt giá nhập đợt 2 sữa Vinamilk (7.200đ/hộp)', ngayOffset: -2 },
    { hanhDong: 'DUYET_DIEU_CHINH', doiTuong: 'PhieuDieuChinh', doiTuongId: 'PDC-DEMO-001', lyDo: 'Duyệt điều chỉnh chênh lệch sau kiểm kê đồ uống', ngayOffset: -9 },
    { hanhDong: 'XAC_NHAN_HUY_HANG', doiTuong: 'PhieuHuyHang', doiTuongId: 'PHH-DEMO-001', lyDo: 'Xác nhận hủy 2 hộp sữa hỏng bao bì', ngayOffset: -5 },
    { hanhDong: 'CAP_NHAT_GIA_BAN', doiTuong: 'DonViQuyDoi', doiTuongId: 'SP-DEMO-01', lyDo: 'Cập nhật giá bán lẻ Sữa tươi Vinamilk lên 9.000đ', ngayOffset: -18 },
    { hanhDong: 'DUYET_DIEU_CHINH', doiTuong: 'PhieuDieuChinh', doiTuongId: 'PDC-DEMO-003', lyDo: 'Duyệt điều chỉnh kiểm kê nhóm Bánh kẹo', ngayOffset: -32 },
    { hanhDong: 'DUYET_DIEU_CHINH', doiTuong: 'PhieuDieuChinh', doiTuongId: 'PDC-DEMO-004', lyDo: 'Duyệt điều chỉnh kiểm kê nhóm Gia vị', ngayOffset: -16 },
    { hanhDong: 'XAC_NHAN_HUY_HANG', doiTuong: 'PhieuHuyHang', doiTuongId: 'PHH-DEMO-003', lyDo: 'Xác nhận hủy 1.2kg cà chua dập úng', ngayOffset: -26 },
    { hanhDong: 'HOAN_THANH_DON_ONLINE', doiTuong: 'don_hang_online', doiTuongId: 'DHO-DEMO-012', lyDo: 'Hoàn thành đơn hàng online và xuất hóa đơn kênh ONLINE', ngayOffset: -1 },
  ];

  let nkTaoMoi = 0;
  for (const nk of nhatKyMau) {
    const daCo = await prisma.nhatKyHeThong.findFirst({
      where: { chi_nhanh_id: cnId, hanh_dong: nk.hanhDong, doi_tuong_id: nk.doiTuongId },
    });
    if (!daCo) {
      await prisma.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: cnId,
          thoi_gian: thoiGianVn(nk.ngayOffset, 11, 30),
          tai_khoan_id: admin.id,
          hanh_dong: nk.hanhDong,
          doi_tuong: nk.doiTuong,
          doi_tuong_id: nk.doiTuongId,
          ly_do: nk.lyDo,
          may_id: 'QUAN-TRI',
        },
      });
      nkTaoMoi++;
    }
  }
  console.log(`✓ Đã kiểm tra/tạo ${nhatKyMau.length} bản ghi nhật ký hệ thống (${nkTaoMoi} mới).`);

  // ============================================================================
  // 16. KÊNH BÁN HÀNG ONLINE (18 ĐƠN HÀNG ONLINE QUÁ KHỨ + HÓA ĐƠN ONLINE)
  // ============================================================================
  interface MauDonOnline {
    maDon: string;
    ngayOffset: number;
    gioVn: number;
    phutVn: number;
    phutTruocHienTai?: number;
    khachMa: string;
    hoTen: string;
    sdt: string;
    hinhThuc: HinhThucNhanHangOnline;
    diaChi?: string;
    pt: PhuongThucThanhToanOnline;
    trangThai: TrangThaiDonHangOnline;
    trangThaiTt: TrangThaiThanhToanOnline;
    lyDoHuy?: string;
    dongList: Array<{ maHang: string; maLo: string; soLuong: number; maDvPhu?: string }>;
  }

  const dsDonOnlineMau: MauDonOnline[] = [
    // 12 đơn HOAN_THANH trải đều -28..-1 ngày (cả COD, SEPAY_QR, GIAO_TAN_NOI, NHAN_TAI_QUAY)
    {
      maDon: 'DHO-DEMO-001', ngayOffset: -28, gioVn: 9, phutVn: 20, khachMa: 'KH-DEMO-01', hoTen: 'Nguyễn Minh Tuấn', sdt: '0901000001',
      hinhThuc: HinhThucNhanHangOnline.GIAO_TAN_NOI, diaChi: '45 Điện Biên Phủ, Quận 1, TP.HCM', pt: PhuongThucThanhToanOnline.SEPAY_QR,
      trangThai: TrangThaiDonHangOnline.HOAN_THANH, trangThaiTt: TrangThaiThanhToanOnline.DA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-16', maLo: 'LO-DEMO-THTM-B', soLuong: 2, maDvPhu: 'LOC4' },
        { maHang: 'SP-DEMO-23', maLo: 'LO-DEMO-GAOST25-A', soLuong: 1 },
      ],
    },
    {
      maDon: 'DHO-DEMO-002', ngayOffset: -25, gioVn: 14, phutVn: 10, khachMa: 'KH-DEMO-02', hoTen: 'Lê Thị Hương', sdt: '0901000002',
      hinhThuc: HinhThucNhanHangOnline.GIAO_TAN_NOI, diaChi: '122 Hai Bà Trưng, Quận 3, TP.HCM', pt: PhuongThucThanhToanOnline.COD,
      trangThai: TrangThaiDonHangOnline.HOAN_THANH, trangThaiTt: TrangThaiThanhToanOnline.DA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', soLuong: 2, maDvPhu: 'LOC4' },
        { maHang: 'SP-DEMO-19', maLo: 'LO-DEMO-OREO-A', soLuong: 2 },
      ],
    },
    {
      maDon: 'DHO-DEMO-003', ngayOffset: -22, gioVn: 10, phutVn: 35, khachMa: 'KH-DEMO-06', hoTen: 'Đặng Thu Thảo', sdt: '0901000006',
      hinhThuc: HinhThucNhanHangOnline.NHAN_TAI_QUAY, pt: PhuongThucThanhToanOnline.SEPAY_QR,
      trangThai: TrangThaiDonHangOnline.HOAN_THANH, trangThaiTt: TrangThaiThanhToanOnline.DA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-17', maLo: 'LO-DEMO-REDBULL-A', soLuong: 1, maDvPhu: 'LOC6' },
        { maHang: 'SP-DEMO-20', maLo: 'LO-DEMO-HATDIEU-A', soLuong: 1 },
      ],
    },
    {
      maDon: 'DHO-DEMO-004', ngayOffset: -19, gioVn: 16, phutVn: 45, khachMa: 'KH-DEMO-07', hoTen: 'Bùi Thanh Tùng', sdt: '0901000007',
      hinhThuc: HinhThucNhanHangOnline.GIAO_TAN_NOI, diaChi: '88 Cách Mạng Tháng 8, Quận 3, TP.HCM', pt: PhuongThucThanhToanOnline.SEPAY_QR,
      trangThai: TrangThaiDonHangOnline.HOAN_THANH, trangThaiTt: TrangThaiThanhToanOnline.DA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-29', maLo: 'LO-DEMO-LIFEBUOY-A', soLuong: 1 },
        { maHang: 'SP-DEMO-30', maLo: 'LO-DEMO-PULPPY-A', soLuong: 2 },
      ],
    },
    {
      maDon: 'DHO-DEMO-005', ngayOffset: -16, gioVn: 11, phutVn: 15, khachMa: 'KH-DEMO-08', hoTen: 'Hoàng Mỹ Linh', sdt: '0901000008',
      hinhThuc: HinhThucNhanHangOnline.GIAO_TAN_NOI, diaChi: '19 Nguyễn Thị Minh Khai, Quận 1, TP.HCM', pt: PhuongThucThanhToanOnline.COD,
      trangThai: TrangThaiDonHangOnline.HOAN_THANH, trangThaiTt: TrangThaiThanhToanOnline.DA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-10', maLo: 'LO-DEMO-NEPTUNE-A', soLuong: 1 },
        { maHang: 'SP-DEMO-24', maLo: 'LO-DEMO-MAGGI-A', soLuong: 1 },
        { maHang: 'SP-DEMO-25', maLo: 'LO-DEMO-CHINSU-A', soLuong: 1 },
      ],
    },
    {
      maDon: 'DHO-DEMO-006', ngayOffset: -13, gioVn: 18, phutVn: 5, khachMa: 'KH-DEMO-09', hoTen: 'Ngô Văn Khánh', sdt: '0901000009',
      hinhThuc: HinhThucNhanHangOnline.NHAN_TAI_QUAY, pt: PhuongThucThanhToanOnline.COD,
      trangThai: TrangThaiDonHangOnline.HOAN_THANH, trangThaiTt: TrangThaiThanhToanOnline.DA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-05', maLo: 'LO-DEMO-COCA-A', soLuong: 1, maDvPhu: 'THUNG24' },
      ],
    },
    {
      maDon: 'DHO-DEMO-007', ngayOffset: -10, gioVn: 9, phutVn: 50, khachMa: 'KH-DEMO-10', hoTen: 'Đỗ Thị Kim Oanh', sdt: '0901000010',
      hinhThuc: HinhThucNhanHangOnline.GIAO_TAN_NOI, diaChi: '204 Pasteur, Quận 3, TP.HCM', pt: PhuongThucThanhToanOnline.SEPAY_QR,
      trangThai: TrangThaiDonHangOnline.HOAN_THANH, trangThaiTt: TrangThaiThanhToanOnline.DA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-23', maLo: 'LO-DEMO-GAOST25-A', soLuong: 1 },
        { maHang: 'SP-DEMO-22', maLo: 'LO-DEMO-OMACHI-A', soLuong: 6 },
        { maHang: 'SP-DEMO-27', maLo: 'LO-DEMO-CAMSANH-A', soLuong: 2 },
      ],
    },
    {
      maDon: 'DHO-DEMO-008', ngayOffset: -8, gioVn: 15, phutVn: 30, khachMa: 'KH-DEMO-11', hoTen: 'Trương Minh Hiếu', sdt: '0901000011',
      hinhThuc: HinhThucNhanHangOnline.GIAO_TAN_NOI, diaChi: '72 Võ Văn Tần, Quận 3, TP.HCM', pt: PhuongThucThanhToanOnline.COD,
      trangThai: TrangThaiDonHangOnline.HOAN_THANH, trangThaiTt: TrangThaiThanhToanOnline.DA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-18', maLo: 'LO-DEMO-HLCOFFEE-A', soLuong: 1, maDvPhu: 'LOC6' },
        { maHang: 'SP-DEMO-08', maLo: 'LO-DEMO-DANISA-A', soLuong: 1 },
      ],
    },
    {
      maDon: 'DHO-DEMO-009', ngayOffset: -6, gioVn: 10, phutVn: 15, khachMa: 'KH-DEMO-12', hoTen: 'Lý Bảo Ngọc', sdt: '0901000012',
      hinhThuc: HinhThucNhanHangOnline.GIAO_TAN_NOI, diaChi: '15 Phan Xích Long, Phú Nhuận, TP.HCM', pt: PhuongThucThanhToanOnline.SEPAY_QR,
      trangThai: TrangThaiDonHangOnline.HOAN_THANH, trangThaiTt: TrangThaiThanhToanOnline.DA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-15', maLo: 'LO-DEMO-OMO-A', soLuong: 1 },
        { maHang: 'SP-DEMO-14', maLo: 'LO-DEMO-SUNLIGHT-A', soLuong: 2 },
      ],
    },
    {
      maDon: 'DHO-DEMO-010', ngayOffset: -4, gioVn: 17, phutVn: 20, khachMa: 'KH-DEMO-13', hoTen: 'Phan Anh Dũng', sdt: '0901000013',
      hinhThuc: HinhThucNhanHangOnline.NHAN_TAI_QUAY, pt: PhuongThucThanhToanOnline.SEPAY_QR,
      trangThai: TrangThaiDonHangOnline.HOAN_THANH, trangThaiTt: TrangThaiThanhToanOnline.DA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-01', maLo: 'LO-DEMO-SUA01-B', soLuong: 1, maDvPhu: 'THUNG48' },
      ],
    },
    {
      maDon: 'DHO-DEMO-011', ngayOffset: -2, gioVn: 13, phutVn: 40, khachMa: 'KH-DEMO-14', hoTen: 'Vũ Thị Bích Trâm', sdt: '0901000014',
      hinhThuc: HinhThucNhanHangOnline.GIAO_TAN_NOI, diaChi: '310 Lê Văn Sỹ, Quận 3, TP.HCM', pt: PhuongThucThanhToanOnline.SEPAY_QR,
      trangThai: TrangThaiDonHangOnline.HOAN_THANH, trangThaiTt: TrangThaiThanhToanOnline.DA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-12', maLo: 'LO-DEMO-TAO-A', soLuong: 2 },
        { maHang: 'SP-DEMO-28', maLo: 'LO-DEMO-CHUOISU-A', soLuong: 2 },
        { maHang: 'SP-DEMO-16', maLo: 'LO-DEMO-THTM-B', soLuong: 2, maDvPhu: 'LOC4' },
      ],
    },
    {
      maDon: 'DHO-DEMO-012', ngayOffset: -1, gioVn: 16, phutVn: 10, khachMa: 'KH-DEMO-15', hoTen: 'Huỳnh Tấn Phát', sdt: '0901000015',
      hinhThuc: HinhThucNhanHangOnline.GIAO_TAN_NOI, diaChi: '55 Lý Tự Trọng, Quận 1, TP.HCM', pt: PhuongThucThanhToanOnline.COD,
      trangThai: TrangThaiDonHangOnline.HOAN_THANH, trangThaiTt: TrangThaiThanhToanOnline.DA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-06', maLo: 'LO-DEMO-MIHH-A', soLuong: 1, maDvPhu: 'THUNG30' },
        { maHang: 'SP-DEMO-26', maLo: 'LO-DEMO-DUONGBH-A', soLuong: 2 },
      ],
    },
    // 2 đơn DANG_GIAO (quá khứ gần)
    {
      maDon: 'DHO-DEMO-013', ngayOffset: 0, gioVn: 8, phutVn: 0, phutTruocHienTai: 140, khachMa: 'KH-DEMO-03', hoTen: 'Phạm Quốc Bảo', sdt: '0901000003',
      hinhThuc: HinhThucNhanHangOnline.GIAO_TAN_NOI, diaChi: '94 Nguyễn Đình Chiểu, Quận 1, TP.HCM', pt: PhuongThucThanhToanOnline.SEPAY_QR,
      trangThai: TrangThaiDonHangOnline.DANG_GIAO, trangThaiTt: TrangThaiThanhToanOnline.DA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-16', maLo: 'LO-DEMO-THTM-B', soLuong: 2, maDvPhu: 'LOC4' },
        { maHang: 'SP-DEMO-23', maLo: 'LO-DEMO-GAOST25-A', soLuong: 1 },
      ],
    },
    {
      maDon: 'DHO-DEMO-014', ngayOffset: 0, gioVn: 8, phutVn: 0, phutTruocHienTai: 110, khachMa: 'KH-DEMO-04', hoTen: 'Trần Ngọc Mai', sdt: '0901000004',
      hinhThuc: HinhThucNhanHangOnline.GIAO_TAN_NOI, diaChi: '215 Trần Hưng Đạo, Quận 1, TP.HCM', pt: PhuongThucThanhToanOnline.COD,
      trangThai: TrangThaiDonHangOnline.DANG_GIAO, trangThaiTt: TrangThaiThanhToanOnline.CHUA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-10', maLo: 'LO-DEMO-NEPTUNE-A', soLuong: 1 },
        { maHang: 'SP-DEMO-11', maLo: 'LO-DEMO-NAMNGU-A', soLuong: 2 },
      ],
    },
    // 2 đơn DANG_CHUAN_BI (quá khứ gần)
    {
      maDon: 'DHO-DEMO-015', ngayOffset: 0, gioVn: 8, phutVn: 0, phutTruocHienTai: 75, khachMa: 'KH-DEMO-05', hoTen: 'Võ Hoàng Nam', sdt: '0901000005',
      hinhThuc: HinhThucNhanHangOnline.GIAO_TAN_NOI, diaChi: '67 Nam Kỳ Khởi Nghĩa, Quận 1, TP.HCM', pt: PhuongThucThanhToanOnline.SEPAY_QR,
      trangThai: TrangThaiDonHangOnline.DANG_CHUAN_BI, trangThaiTt: TrangThaiThanhToanOnline.DA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-29', maLo: 'LO-DEMO-LIFEBUOY-A', soLuong: 1 },
        { maHang: 'SP-DEMO-30', maLo: 'LO-DEMO-PULPPY-A', soLuong: 1 },
      ],
    },
    {
      maDon: 'DHO-DEMO-016', ngayOffset: 0, gioVn: 8, phutVn: 0, phutTruocHienTai: 50, khachMa: 'KH-DEMO-08', hoTen: 'Hoàng Mỹ Linh', sdt: '0901000008',
      hinhThuc: HinhThucNhanHangOnline.NHAN_TAI_QUAY, pt: PhuongThucThanhToanOnline.COD,
      trangThai: TrangThaiDonHangOnline.DANG_CHUAN_BI, trangThaiTt: TrangThaiThanhToanOnline.CHUA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-19', maLo: 'LO-DEMO-OREO-A', soLuong: 2 },
        { maHang: 'SP-DEMO-18', maLo: 'LO-DEMO-HLCOFFEE-A', soLuong: 2 },
      ],
    },
    // 1 đơn CHO_XAC_NHAN mới đặt cách đây 25 phút
    {
      maDon: 'DHO-DEMO-017', ngayOffset: 0, gioVn: 8, phutVn: 0, phutTruocHienTai: 25, khachMa: 'KH-DEMO-06', hoTen: 'Đặng Thu Thảo', sdt: '0901000006',
      hinhThuc: HinhThucNhanHangOnline.GIAO_TAN_NOI, diaChi: '102 Võ Thị Sáu, Quận 3, TP.HCM', pt: PhuongThucThanhToanOnline.COD,
      trangThai: TrangThaiDonHangOnline.CHO_XAC_NHAN, trangThaiTt: TrangThaiThanhToanOnline.CHUA_THANH_TOAN,
      dongList: [
        { maHang: 'SP-DEMO-20', maLo: 'LO-DEMO-HATDIEU-A', soLuong: 1 },
        { maHang: 'SP-DEMO-23', maLo: 'LO-DEMO-GAOST25-A', soLuong: 1 },
      ],
    },
    // 1 đơn DA_HUY trong quá khứ
    {
      maDon: 'DHO-DEMO-018', ngayOffset: -4, gioVn: 11, phutVn: 25, khachMa: 'KH-DEMO-01', hoTen: 'Nguyễn Minh Tuấn', sdt: '0901000001',
      hinhThuc: HinhThucNhanHangOnline.GIAO_TAN_NOI, diaChi: '45 Điện Biên Phủ, Quận 1, TP.HCM', pt: PhuongThucThanhToanOnline.COD,
      trangThai: TrangThaiDonHangOnline.DA_HUY, trangThaiTt: TrangThaiThanhToanOnline.CHUA_THANH_TOAN,
      lyDoHuy: 'Khách chủ động hủy đơn để gộp chung với đơn mua gạo ST25',
      dongList: [
        { maHang: 'SP-DEMO-03', maLo: 'LO-DEMO-LAVIE-A', soLuong: 1, maDvPhu: 'THUNG24' },
      ],
    },
  ];

  let dhoTaoMoi = 0;
  for (const dho of dsDonOnlineMau) {
    const daCo = await prisma.donHangOnline.findUnique({ where: { ma_don: dho.maDon } });
    if (daCo) continue;

    const thoiGianTao = dho.phutTruocHienTai
      ? truPhutTuHienTai(dho.phutTruocHienTai)
      : thoiGianVn(dho.ngayOffset, dho.gioVn, dho.phutVn);

    const chiTietDaTinh = dho.dongList.map((d) => {
      const spInfo = sanPhamMau.find((x) => x.maHang === d.maHang)!;
      const dvInfo = d.maDvPhu
        ? {
            ...dvPhuMap.get(`${d.maHang}:${d.maDvPhu}`)!,
            tenDv: spInfo.donViPhu!.find((p) => p.maDv === d.maDvPhu)!.tenDv,
          }
        : { ...dvCoSoMap.get(d.maHang)!, heSo: 1, tenDv: spInfo.donViCoSo };
      const loInfo = loMap.get(d.maLo)!;
      const thanhTien = Math.round(d.soLuong * dvInfo.giaBan);
      return {
        ...d,
        tenHang: spInfo.tenHang,
        tenDv: dvInfo.tenDv,
        hangHoaId: hangMap.get(d.maHang)!,
        donViId: dvInfo.id,
        donGia: dvInfo.giaBan,
        heSo: dvInfo.heSo,
        soLuongQuyDoi: Math.round(d.soLuong * dvInfo.heSo * 1000) / 1000,
        thanhTien,
        loHangId: loInfo.id,
        giaVon: loInfo.giaVon,
      };
    });

    const tamTinhGoc = chiTietDaTinh.reduce((s, c) => s + c.thanhTien, 0);
    const phiGiaoHang =
      dho.hinhThuc === HinhThucNhanHangOnline.NHAN_TAI_QUAY || tamTinhGoc >= 200000 ? 0 : 15000;
    const tongThanhToan = tamTinhGoc + phiGiaoHang;
    const diemTich = Math.floor(tongThanhToan / 10000);

    const xacNhanLuc =
      dho.trangThai === TrangThaiDonHangOnline.DANG_CHUAN_BI ||
      dho.trangThai === TrangThaiDonHangOnline.DANG_GIAO ||
      dho.trangThai === TrangThaiDonHangOnline.HOAN_THANH
        ? new Date(Math.min(thoiGianTao.getTime() + 8 * 60 * 1000, MOC_TRAN_AN_TOAN.getTime()))
        : null;
    const giaoHangLuc =
      dho.trangThai === TrangThaiDonHangOnline.DANG_GIAO ||
      dho.trangThai === TrangThaiDonHangOnline.HOAN_THANH
        ? new Date(Math.min(thoiGianTao.getTime() + 20 * 60 * 1000, MOC_TRAN_AN_TOAN.getTime()))
        : null;
    const hoanThanhLuc =
      dho.trangThai === TrangThaiDonHangOnline.HOAN_THANH
        ? new Date(Math.min(thoiGianTao.getTime() + 45 * 60 * 1000, MOC_TRAN_AN_TOAN.getTime()))
        : null;
    const huyLuc =
      dho.trangThai === TrangThaiDonHangOnline.DA_HUY
        ? new Date(Math.min(thoiGianTao.getTime() + 10 * 60 * 1000, MOC_TRAN_AN_TOAN.getTime()))
        : null;

    const donMoi = await prisma.donHangOnline.create({
      data: {
        chi_nhanh_id: cnId,
        ma_don: dho.maDon,
        khach_hang_id: khachMap.get(dho.khachMa) ?? null,
        ho_ten_nguoi_nhan: dho.hoTen,
        so_dien_thoai: dho.sdt,
        hinh_thuc_nhan: dho.hinhThuc,
        dia_chi_giao: dho.diaChi ?? null,
        khung_gio_nhan: 'Giao ngay trong 45 – 60 phút',
        phuong_thuc_thanh_toan: dho.pt,
        trang_thai: dho.trangThai,
        trang_thai_thanh_toan: dho.trangThaiTt,
        tam_tinh_goc: BigInt(tamTinhGoc),
        giam_gia_dong: 0n,
        giam_gia_hoa_don: 0n,
        tong_giam_gia: 0n,
        phi_giao_hang: BigInt(phiGiaoHang),
        tong_thanh_toan: BigInt(tongThanhToan),
        nguoi_xu_ly_id: xacNhanLuc ? kho02.id : null,
        xac_nhan_luc: xacNhanLuc,
        giao_hang_luc: giaoHangLuc,
        hoan_thanh_luc: hoanThanhLuc,
        huy_luc: huyLuc,
        ly_do_huy: dho.lyDoHuy ?? null,
        tao_luc: thoiGianTao,
        tao_boi: 'SEED_DEMO',
        chi_tiets: {
          create: chiTietDaTinh.map((ct) => ({
            chi_nhanh_id: cnId,
            hang_hoa_id: ct.hangHoaId,
            don_vi_id: ct.donViId,
            ten_hang_snapshot: ct.tenHang,
            ten_don_vi_snapshot: ct.tenDv,
            so_luong: ct.soLuong,
            he_so_quy_doi: ct.heSo,
            so_luong_quy_doi: ct.soLuongQuyDoi,
            don_gia_goc: BigInt(ct.donGia),
            tien_giam_dong: 0n,
            thanh_tien: BigInt(ct.thanhTien),
          })),
        },
      },
    });

    // Nếu đơn HOAN_THANH -> tạo kèm HoaDon ONLINE (ca_id = null) để đồng bộ Báo cáo Doanh thu & P&L
    if (dho.trangThai === TrangThaiDonHangOnline.HOAN_THANH && hoanThanhLuc) {
      const maHdOnline = `HD-WEB-${dho.maDon}`;
      const hdOnline = await prisma.hoaDon.create({
        data: {
          chi_nhanh_id: cnId,
          ma_hd: maHdOnline,
          thoi_gian: hoanThanhLuc,
          nguoi_ban_id: kho02.id,
          ca_id: null,
          may_id: 'WEB-ONLINE',
          kenh_ban: KenhBanHang.ONLINE,
          phi_giao_hang: BigInt(phiGiaoHang),
          don_hang_online_id: donMoi.id,
          khach_hang_id: khachMap.get(dho.khachMa) ?? null,
          tong_tien: BigInt(tamTinhGoc),
          tien_giam: 0n,
          tien_giam_voucher: 0n,
          diem_dung: 0,
          diem_tich: diemTich,
          trang_thai: TrangThaiHoaDon.DA_THANH_TOAN,
          tao_boi: 'SEED_DEMO',
        },
      });

      for (const ct of chiTietDaTinh) {
        const ctHd = await prisma.chiTietHoaDon.create({
          data: {
            hoa_don_id: hdOnline.id,
            hang_hoa_id: ct.hangHoaId,
            don_vi_id: ct.donViId,
            so_luong: ct.soLuong,
            don_gia: BigInt(ct.donGia),
            thanh_tien: BigInt(ct.thanhTien),
            tao_boi: 'SEED_DEMO',
          },
        });
        await prisma.phanBoLo.create({
          data: {
            chi_tiet_id: ctHd.id,
            lo_hang_id: ct.loHangId,
            so_luong: ct.soLuongQuyDoi,
            gia_von: BigInt(ct.giaVon),
          },
        });
      }

      const ttOnline = await prisma.thanhToan.create({
        data: {
          hoa_don_id: hdOnline.id,
          phuong_thuc:
            dho.pt === PhuongThucThanhToanOnline.COD
              ? PhuongThucTT.TIEN_MAT
              : PhuongThucTT.CHUYEN_KHOAN,
          so_tien: BigInt(tongThanhToan),
          thoi_gian: hoanThanhLuc,
          tao_boi: 'SEED_DEMO',
        },
      });

      if (dho.pt === PhuongThucThanhToanOnline.SEPAY_QR) {
        await prisma.chuyenKhoanQR.create({
          data: {
            chi_nhanh_id: cnId,
            ma_qr: `https://vietqr.app/img?bank=MB&acc=30092005382&amount=${tongThanhToan}&des=KM${dho.maDon.replace(/[^A-Z0-9]/g, '')}`,
            noi_dung_ck: `KM${dho.maDon.replace(/[^A-Z0-9]/g, '')}`,
            so_tien: BigInt(tongThanhToan),
            trang_thai_qr: TrangThaiQR.XAC_NHAN_TU_DONG,
            thoi_gian_het_han: new Date(
              Math.min(thoiGianTao.getTime() + 15 * 60 * 1000, MOC_TRAN_AN_TOAN.getTime()),
            ),
            ma_giao_dich: `SEPAY-${dho.maDon}`,
            tu_dong: true,
            may_id: 'WEB-ONLINE',
            thanh_toan_id: ttOnline.id,
            hoa_don_id: hdOnline.id,
            don_hang_online_id: donMoi.id,
            tao_boi: 'SEED_DEMO',
          },
        });
      }
    }

    dhoTaoMoi++;
  }
  console.log(`✓ Đã kiểm tra/tạo ${dsDonOnlineMau.length} đơn hàng Online (${dhoTaoMoi} mới).`);

  // ============================================================================
  // 17. BẢO VỆ HẬU KIỂM: Đảm bảo 100% dữ liệu SEED_DEMO <= MOC_HIEN_TAI
  // ============================================================================
  const [suaHd, suaCa, suaCb] = await Promise.all([
    prisma.hoaDon.updateMany({
      where: { chi_nhanh_id: cnId, tao_boi: 'SEED_DEMO', thoi_gian: { gt: MOC_HIEN_TAI } },
      data: { thoi_gian: MOC_TRAN_AN_TOAN },
    }),
    prisma.caLamViec.updateMany({
      where: { chi_nhanh_id: cnId, tao_boi: 'SEED_DEMO', thoi_gian_ket: { gt: MOC_HIEN_TAI } },
      data: { thoi_gian_ket: MOC_TRAN_AN_TOAN },
    }),
    prisma.canhBao.updateMany({
      where: { chi_nhanh_id: cnId, thoi_gian: { gt: MOC_HIEN_TAI } },
      data: { thoi_gian: MOC_TRAN_AN_TOAN },
    }),
  ]);
  if (suaHd.count + suaCa.count + suaCb.count > 0) {
    console.log(
      `✓ Đã tự động kẹp lại ${suaHd.count + suaCa.count + suaCb.count} mốc thời gian cũ vượt hiện tại về <= hiện tại.`,
    );
  }

  console.log('=== HOÀN TẤT NẠP DỮ LIỆU DEMO ĐẦY ĐỦ THÀNH CÔNG (0 BẢN GHI VƯỢT HIỆN TẠI)! ===');
  console.log(
    'Tài khoản đăng nhập: admin / Admin@12345 (PIN: 123456) | thungan01, thungan02, kho01, kho02 / NhanVien@123',
  );
}

main()
  .catch((e) => {
    console.error('Lỗi khi chạy seed-demo:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
