/**
 * @file seed.ts
 * @description Dữ liệu khởi tạo hệ thống (Seed)
 * Căn cứ: docs/SRS.md mục 2.2, 2.5, 5.4 & 10.6
 */

import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('--- Bắt đầu khởi tạo dữ liệu mẫu (Seed)... ---');

  // 1. Tạo chi nhánh duy nhất
  const chiNhanh = await prisma.chiNhanh.upsert({
    where: { ma: 'CN01' },
    update: {},
    create: {
      ma: 'CN01',
      ten: 'Siêu thị Mini Bình An',
      tao_boi: 'SYSTEM'
    }
  });
  console.log(`✓ Đã tạo/kiểm tra Chi nhánh: ${chiNhanh.ten} (${chiNhanh.ma})`);

  // 2. Tạo 2 vai trò cơ bản (QUAN_LY, NHAN_VIEN)
  const vaiTroQuanLy = await prisma.vaiTro.upsert({
    where: { ma: 'QUAN_LY' },
    update: {},
    create: {
      ma: 'QUAN_LY',
      ten: 'Quản lý / Chủ cửa hàng'
    }
  });

  const vaiTroNhanVien = await prisma.vaiTro.upsert({
    where: { ma: 'NHAN_VIEN' },
    update: {},
    create: {
      ma: 'NHAN_VIEN',
      ten: 'Nhân viên thu ngân / Kho'
    }
  });
  console.log('✓ Đã tạo 2 vai trò: QUAN_LY và NHAN_VIEN');

  // 3. Toàn bộ bảng quyền mặc định theo Mục 2.2 SRS
  const danhSachQuyen = [
    { ma: 'danh_muc.ghi', mo_ta: 'Tạo, sửa danh mục, nhóm hàng, loại hàng' },
    { ma: 'gia.sua', mo_ta: 'Sửa giá bán, xem lịch sử đổi giá' },
    { ma: 'gia.giam_tay', mo_ta: 'Giảm giá tay cho đơn hàng/dòng hàng' },
    { ma: 'mua_hang.ghi', mo_ta: 'Lập, sửa, gửi đơn đặt hàng' },
    { ma: 'nhan_hang.ghi', mo_ta: 'Tạo phiếu nhận hàng, đối soát' },
    { ma: 'nhap_hang.nhap_gia', mo_ta: 'Nhập và cập nhật giá nhập nhà cung cấp sau đối soát phiếu nhận' },
    { ma: 'can_date.xu_ly', mo_ta: 'Xử lý hàng cận date (hạ giá, combo)' },
    { ma: 'kiem_ke.ke_hoach', mo_ta: 'Lên kế hoạch kiểm kê' },
    { ma: 'kiem_ke.thuc_hien', mo_ta: 'Kiểm kê, lập phiếu điều chỉnh, soát hạn' },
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
    { ma: 'ban_hang.tich_diem', mo_ta: 'Đăng ký khách, tích điểm, đổi điểm tại quầy' },
    { ma: 'don_online.xu_ly', mo_ta: 'Xem và xử lý đơn hàng đặt từ Website Online' }
  ];

  for (const q of danhSachQuyen) {
    await prisma.quyen.upsert({
      where: { ma: q.ma },
      update: { mo_ta: q.mo_ta },
      create: q
    });
  }
  console.log(`✓ Đã nạp ${danhSachQuyen.length} mã quyền hệ thống.`);

  // 4. Gán quyền cho QUAN_LY (toàn bộ 19 quyền)
  for (const q of danhSachQuyen) {
    await prisma.vaiTroQuyen.upsert({
      where: {
        vai_tro_id_quyen_ma: {
          vai_tro_id: vaiTroQuanLy.id,
          quyen_ma: q.ma
        }
      },
      update: {},
      create: {
        vai_tro_id: vaiTroQuanLy.id,
        quyen_ma: q.ma
      }
    });
  }

  // Gán quyền cho NHAN_VIEN (quyền vận hành tại quầy theo mục 2.2)
  const quyenNhanVien = [
    'nhan_hang.ghi',
    'kiem_ke.thuc_hien',
    'ban_hang.tich_diem',
    'gia.giam_tay', // Trong hạn mức thấp
    'don_online.xu_ly'
  ];

  for (const qMa of quyenNhanVien) {
    await prisma.vaiTroQuyen.upsert({
      where: {
        vai_tro_id_quyen_ma: {
          vai_tro_id: vaiTroNhanVien.id,
          quyen_ma: qMa
        }
      },
      update: {},
      create: {
        vai_tro_id: vaiTroNhanVien.id,
        quyen_ma: qMa
      }
    });
  }
  console.log('✓ Đã phân quyền chi tiết cho vai trò QUAN_LY và NHAN_VIEN');

  // 5. Tài khoản quản lý đầu tiên (bắt buộc đổi mật khẩu)
  // Mật khẩu ban đầu: Admin@12345, PIN ban đầu: 123456
  const matKhauHash = await argon2.hash('Admin@12345');
  const pinHash = await argon2.hash('123456');

  const admin = await prisma.taiKhoan.upsert({
    where: { ten_dang_nhap: 'admin' },
    update: {},
    create: {
      chi_nhanh_id: chiNhanh.id,
      ma_tk: 'TK-QL01',
      ho_ten: 'Quản lý Hệ thống',
      ten_dang_nhap: 'admin',
      mat_khau_bam: matKhauHash,
      ma_pin_bam: pinHash,
      vai_tro_id: vaiTroQuanLy.id,
      bat_buoc_doi_mk: true, // Bắt buộc đổi mật khẩu lần đầu (SRS 10.6)
      tao_boi: 'SYSTEM'
    }
  });
  console.log(`✓ Đã tạo tài khoản Quản lý đầu tiên: ${admin.ten_dang_nhap} (bắt buộc đổi MK)`);

  // 6. Cấu hình hệ thống mẫu (bảng cau_hinh) theo mục 5.4 & 6.11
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
    { nhom: 'HE_THONG', ten: 'he_thong.so_ngay_luu_thung_rac', giaTri: '30', kieu: 'NUMBER', moTa: 'Số ngày giữ dữ liệu trong thùng rác trước khi xóa vĩnh viễn (mặc định: 30 ngày)' },
    { nhom: 'HE_THONG', ten: 'he_thong.so_ngay_luu_thong_bao', giaTri: '30', kieu: 'NUMBER', moTa: 'Số ngày tự động giữ thông báo/cảnh báo trước khi dọn (15-30 ngày, mặc định: 30 ngày)' },
    { nhom: 'CUA_HANG', ten: 'cua_hang.ten', giaTri: 'KeyMart — Siêu thị tươi sạch mỗi ngày', kieu: 'STRING', moTa: 'Tên hiển thị chính thức của cửa hàng trên Website & Hóa đơn' },
    { nhom: 'CUA_HANG', ten: 'cua_hang.dia_chi', giaTri: '128 Nguyễn Đình Chiểu, Phường Đa Kao, Quận 1, TP. Hồ Chí Minh', kieu: 'STRING', moTa: 'Địa chỉ cửa hàng hiển thị trên Website' },
    { nhom: 'CUA_HANG', ten: 'cua_hang.hotline', giaTri: '1900 8899', kieu: 'STRING', moTa: 'Số điện thoại Hotline CSKH trên Website' },
    { nhom: 'CUA_HANG', ten: 'cua_hang.email', giaTri: 'hotro@keymart.vn', kieu: 'STRING', moTa: 'Email liên hệ CSKH trên Website' },
    { nhom: 'CUA_HANG', ten: 'cua_hang.gio_mo_cua', giaTri: '07:00 - 22:00 (Thứ 2 - Chủ nhật)', kieu: 'STRING', moTa: 'Khung giờ hoạt động cửa hàng trên Website' },
    { nhom: 'ONLINE', ten: 'online.phi_giao_hang', giaTri: '15000', kieu: 'NUMBER', moTa: 'Phí giao hàng tận nơi mặc định cho đơn online (VND)' },
    { nhom: 'ONLINE', ten: 'online.mien_phi_giao_tu', giaTri: '200000', kieu: 'NUMBER', moTa: 'Mức tạm tính tối thiểu được miễn phí giao hàng tận nơi (VND)' }
  ];

  for (const ch of cauHinhMau) {
    await prisma.cauHinh.upsert({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanh.id,
          ten_tham_so: ch.ten
        }
      },
      update: {
        gia_tri: ch.giaTri,
        mo_ta: ch.moTa
      },
      create: {
        chi_nhanh_id: chiNhanh.id,
        nhom: ch.nhom,
        ten_tham_so: ch.ten,
        gia_tri: ch.giaTri,
        kieu: ch.kieu,
        mo_ta: ch.moTa,
        tao_boi: 'SYSTEM'
      }
    });
  }
  console.log(`✓ Đã nạp ${cauHinhMau.length} khóa cấu hình hệ thống.`);

  // 7. Mức voucher mẫu theo mục 2.5 (D06)
  const voucherMau = [
    { ma: 'VC100', diem: 100, giam: BigInt(20000) },
    { ma: 'VC200', diem: 200, giam: BigInt(30000) },
    { ma: 'VC300', diem: 300, giam: BigInt(50000) }
  ];

  for (const vc of voucherMau) {
    const hienCo = await prisma.mucVoucher.findFirst({
      where: { ma_muc: vc.ma, da_xoa_vinh_vien_luc: null },
    });
    if (hienCo) {
      await prisma.mucVoucher.update({
        where: { id: hienCo.id },
        data: {
          so_diem_can: vc.diem,
          so_tien_giam: vc.giam,
        },
      });
    } else {
      await prisma.mucVoucher.create({
        data: {
          chi_nhanh_id: chiNhanh.id,
          ma_muc: vc.ma,
          so_diem_can: vc.diem,
          so_tien_giam: vc.giam,
          kich_hoat: true,
          tao_boi: 'SYSTEM',
        },
      });
    }
  }
  console.log(`✓ Đã nạp ${voucherMau.length} mức voucher mẫu.`);
  console.log('--- Hoàn tất khởi tạo dữ liệu mẫu thành công! ---');
}

main()
  .catch((e) => {
    console.error('Lỗi khi seed dữ liệu:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
