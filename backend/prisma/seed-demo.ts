/**
 * @file seed-demo.ts
 * @description Nạp dữ liệu cơ bản đầy đủ để thao tác ngay (Idempotent — chạy lặp không trùng lặp)
 * Bao gồm: Chi nhánh, Vai trò, Quyền, Tài khoản (admin + thungan01 + kho01),
 * Cấu hình, Voucher, 6 Nhóm hàng, 15 Sản phẩm (đa ĐVT + cân ký + Còn hàng / Sắp hết / Hết hàng / Cận date),
 * 4 Nhà cung cấp & liên kết NCC-Hàng hóa, 5 Khách hàng thân thiết, 3 Khuyến mãi và 1 Đơn đặt hàng (DA_GUI).
 */

import {
  KenhGuiDon,
  KieuKiemKe,
  LoaiBienDongDiem,
  LoaiBienDongTon,
  LoaiHang,
  LoaiKhuyenMai,
  PrismaClient,
  TrangThaiDonHang,
  TrangThaiLo,
} from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

function boDauTiengViet(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function congNgay(soNgay: number): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + soNgay);
  return d;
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
    update: {},
    create: { ma: 'QUAN_LY', ten: 'Quản lý / Chủ cửa hàng' },
  });

  const vaiTroNhanVien = await prisma.vaiTro.upsert({
    where: { ma: 'NHAN_VIEN' },
    update: {},
    create: { ma: 'NHAN_VIEN', ten: 'Nhân viên thu ngân / Kho' },
  });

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

  for (const qMa of ['nhan_hang.ghi', 'kiem_ke.thuc_hien', 'ban_hang.tich_diem', 'gia.giam_tay']) {
    await prisma.vaiTroQuyen.upsert({
      where: { vai_tro_id_quyen_ma: { vai_tro_id: vaiTroNhanVien.id, quyen_ma: qMa } },
      update: {},
      create: { vai_tro_id: vaiTroNhanVien.id, quyen_ma: qMa },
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

  await prisma.taiKhoan.upsert({
    where: { ten_dang_nhap: 'thungan01' },
    update: {},
    create: {
      chi_nhanh_id: chiNhanh.id,
      ma_tk: 'TK-NV01',
      ho_ten: 'Nguyễn Thị Lan (Thu ngân)',
      ten_dang_nhap: 'thungan01',
      mat_khau_bam: nvPass,
      vai_tro_id: vaiTroNhanVien.id,
      so_dien_thoai: '0909111222',
      bat_buoc_doi_mk: false,
      tao_boi: 'SEED_DEMO',
    },
  });

  await prisma.taiKhoan.upsert({
    where: { ten_dang_nhap: 'kho01' },
    update: {},
    create: {
      chi_nhanh_id: chiNhanh.id,
      ma_tk: 'TK-NV02',
      ho_ten: 'Trần Văn Minh (Kho)',
      ten_dang_nhap: 'kho01',
      mat_khau_bam: nvPass,
      vai_tro_id: vaiTroNhanVien.id,
      so_dien_thoai: '0909333444',
      bat_buoc_doi_mk: false,
      tao_boi: 'SEED_DEMO',
    },
  });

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

  for (const vc of [
    { ma: 'VC100', diem: 100, giam: BigInt(20000) },
    { ma: 'VC200', diem: 200, giam: BigInt(30000) },
    { ma: 'VC300', diem: 300, giam: BigInt(50000) },
  ]) {
    const hienCo = await prisma.mucVoucher.findFirst({
      where: { chi_nhanh_id: chiNhanh.id, ma_muc: vc.ma, da_xoa_vinh_vien_luc: null },
    });
    if (!hienCo) {
      await prisma.mucVoucher.create({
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
  }

  return { chiNhanh, admin };
}

async function main() {
  console.log('=== BẮT ĐẦU NẠP DỮ LIỆU DEMO CƠ BẢN (IDEMPOTENT) ===');
  const { chiNhanh, admin } = await damBaoDuLieuNenTang();
  const cnId = chiNhanh.id;

  // 1. Nhóm hàng (6 nhóm)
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

  // 2. Hàng hóa (15 sản phẩm đa dạng: đa ĐVT, cân ký, Còn hàng / Sắp hết / Hết hàng / Cận date)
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
        { maLo: 'LO-DEMO-PROBI-A', slTon: 5, giaVon: 20500, hanNgay: 12, trangThai: TrangThaiLo.CAN_DATE_2 }, // Sắp hết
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
        { maLo: 'LO-DEMO-PHODN-A', slTon: 6, giaVon: 6400, hanNgay: 110, trangThai: TrangThaiLo.CON_HAN }, // Sắp hết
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
  ];

  const hangMap = new Map<string, string>();
  let tongLoTaoMoi = 0;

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
    const dvCoSo = await prisma.donViQuyDoi.findFirst({
      where: { hang_hoa_id: hh.id, la_co_so: true, da_xoa_vinh_vien_luc: null },
    });
    if (!dvCoSo) {
      await prisma.donViQuyDoi.create({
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

    // Các ĐVT quy đổi phụ
    for (const dv of sp.donViPhu ?? []) {
      const dvTonTai = await prisma.donViQuyDoi.findFirst({
        where: { hang_hoa_id: hh.id, ma_dv: dv.maDv, da_xoa_vinh_vien_luc: null },
      });
      if (!dvTonTai) {
        await prisma.donViQuyDoi.create({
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
    }

    // Các lô hàng FEFO (chỉ tạo mới nếu chưa có mã lô)
    for (const lo of sp.loList) {
      const loTonTai = await prisma.loHang.findFirst({
        where: { chi_nhanh_id: cnId, hang_hoa_id: hh.id, ma_lo: lo.maLo },
      });
      if (!loTonTai) {
        const loMoi = await prisma.loHang.create({
          data: {
            chi_nhanh_id: cnId,
            hang_hoa_id: hh.id,
            ma_lo: lo.maLo,
            so_luong_ton: lo.slTon,
            han_su_dung: lo.hanNgay !== null ? congNgay(lo.hanNgay) : null,
            gia_von: BigInt(lo.giaVon),
            trang_thai: lo.trangThai,
            tao_boi: 'SEED_DEMO',
          },
        });
        await prisma.bienDongTon.create({
          data: {
            chi_nhanh_id: cnId,
            lo_hang_id: loMoi.id,
            hang_hoa_id: hh.id,
            loai: LoaiBienDongTon.NHAP,
            so_luong: lo.slTon,
            ton_sau: lo.slTon,
            chung_tu_loai: 'SEED_DEMO',
            chung_tu_id: loMoi.id,
            tao_boi: 'SEED_DEMO',
          },
        });
        tongLoTaoMoi++;
      }
    }
  }
  console.log(`✓ Đã kiểm tra/tạo ${hangMap.size} sản phẩm (${tongLoTaoMoi} lô hàng mới).`);

  // 3. Nhà cung cấp (4 NCC) & Liên kết NCC - Hàng hóa (không lưu giá cố định)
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
      ten: 'Công ty TNHH Unilever Việt Nam',
      sdt: '02854135686',
      diaChi: '156 Nguyễn Lương Bằng, Quận 7, TP.HCM',
      dieuKhoan: 'Công nợ 30 ngày',
      hangMaList: ['SP-DEMO-03', 'SP-DEMO-04', 'SP-DEMO-05', 'SP-DEMO-10', 'SP-DEMO-11', 'SP-DEMO-14', 'SP-DEMO-15'],
    },
    {
      ma: 'NCC-DALAT',
      ten: 'HTX Nông sản sạch Đà Lạt',
      sdt: '02633822111',
      diaChi: 'Phường 7, TP. Đà Lạt, Lâm Đồng',
      dieuKhoan: 'Thanh toán cuối tuần',
      hangMaList: ['SP-DEMO-12', 'SP-DEMO-13'],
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

  // 4. Khách hàng thân thiết (5 khách)
  const khachMau = [
    { ma: 'KH-DEMO-01', sdt: '0901000001', ten: 'Nguyễn Minh Tuấn', diem: 50, tongMua: 520000 },
    { ma: 'KH-DEMO-02', sdt: '0901000002', ten: 'Lê Thị Hương', diem: 150, tongMua: 1650000 },
    { ma: 'KH-DEMO-03', sdt: '0901000003', ten: 'Phạm Quốc Bảo', diem: 260, tongMua: 2800000 },
    { ma: 'KH-DEMO-04', sdt: '0901000004', ten: 'Trần Ngọc Mai', diem: 420, tongMua: 4500000 },
    { ma: 'KH-DEMO-05', sdt: '0901000005', ten: 'Võ Hoàng Nam', diem: 0, tongMua: 0 },
  ];

  let khTaoMoi = 0;
  for (const kh of khachMau) {
    const hienCo = await prisma.khachHang.findFirst({
      where: { chi_nhanh_id: cnId, so_dien_thoai: kh.sdt, da_xoa_vinh_vien_luc: null },
    });
    if (!hienCo) {
      const khMoi = await prisma.khachHang.create({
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
            khach_hang_id: khMoi.id,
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
  }
  console.log(`✓ Đã kiểm tra/tạo ${khachMau.length} khách hàng thân thiết (${khTaoMoi} mới).`);

  // 5. Khuyến mãi (3 chương trình đang hiệu lực)
  const ngayBd = congNgay(-1);
  const ngayKt = congNgay(60);
  ngayKt.setUTCHours(23, 59, 59, 999);

  const kmMau = [
    {
      ma: 'KM-DEMO-SUA10',
      ten: 'Giảm 10% nhóm Nước giải khát & Sữa',
      loai: LoaiKhuyenMai.GIAM_PHAN_TRAM,
      mucGiam: 10,
      toiDa: BigInt(50000),
      nhomHangId: nhomMap.get('NH-DOUONG') ?? null,
      hangHoaId: null,
    },
    {
      ma: 'KM-DEMO-MI5K',
      ten: 'Giảm 5.000đ cho Mì Hảo Hảo',
      loai: LoaiKhuyenMai.GIAM_SO_TIEN,
      mucGiam: 5000,
      toiDa: null,
      nhomHangId: null,
      hangHoaId: hangMap.get('SP-DEMO-06') ?? null,
    },
    {
      ma: 'KM-DEMO-HD20K',
      ten: 'Ưu đãi hóa đơn giảm 20.000đ',
      loai: LoaiKhuyenMai.GIAM_THEO_HOA_DON,
      mucGiam: 20000,
      toiDa: BigInt(20000),
      nhomHangId: null,
      hangHoaId: null,
    },
  ];

  for (const km of kmMau) {
    const hienCo = await prisma.khuyenMai.findFirst({
      where: { chi_nhanh_id: cnId, ma_km: km.ma, da_xoa_vinh_vien_luc: null },
    });
    if (!hienCo) {
      await prisma.khuyenMai.create({
        data: {
          chi_nhanh_id: cnId,
          ma_km: km.ma,
          ten_km: km.ten,
          loai: km.loai,
          muc_giam: km.mucGiam,
          muc_giam_toi_da: km.toiDa,
          ngay_bd: ngayBd,
          ngay_kt: ngayKt,
          nhom_hang_id: km.nhomHangId,
          hang_hoa_id: km.hangHoaId,
          trang_thai: 'HIEU_LUC',
          tao_boi: 'SEED_DEMO',
        },
      });
    }
  }
  console.log(`✓ Đã kiểm tra/tạo ${kmMau.length} chương trình khuyến mãi.`);

  // 6. 1 Đơn đặt hàng (PO) đã gửi sẵn (DA_GUI) để test ngay Nhận hàng -> Đối soát -> Nhập giá NCC
  const poHienCo = await prisma.donDatHang.findUnique({ where: { ma_don: 'PO-DEMO-001' } });
  if (!poHienCo) {
    const nccAcecookId = nccMap.get('NCC-ACECOOK')!;
    const spMiId = hangMap.get('SP-DEMO-06')!;
    const spSnackId = hangMap.get('SP-DEMO-09')!;
    await prisma.donDatHang.create({
      data: {
        chi_nhanh_id: cnId,
        ma_don: 'PO-DEMO-001',
        nguoi_lap_id: admin.id,
        ncc_id: nccAcecookId,
        tong_tien: BigInt(0),
        trang_thai: TrangThaiDonHang.DA_GUI,
        kenh_gui: KenhGuiDon.ZALO,
        gui_luc: new Date(),
        ghi_chu: 'Đơn đặt mẫu sẵn sàng nhận hàng & đối soát',
        tao_boi: 'SEED_DEMO',
        chi_tiet_don_dats: {
          create: [
            {
              hang_hoa_id: spMiId,
              sl_de_xuat: 30,
              sl_dat: 60,
              don_gia_du_kien: BigInt(0),
              da_xem_xet: true,
              tao_boi: 'SEED_DEMO',
            },
            {
              hang_hoa_id: spSnackId,
              sl_de_xuat: 20,
              sl_dat: 20,
              don_gia_du_kien: BigInt(0),
              da_xem_xet: true,
              tao_boi: 'SEED_DEMO',
            },
          ],
        },
      },
    });
    console.log('✓ Đã tạo đơn đặt hàng mẫu PO-DEMO-001 (DA_GUI).');
  } else {
    console.log('✓ Đơn đặt hàng mẫu PO-DEMO-001 đã tồn tại (bỏ qua).');
  }

  console.log('=== HOÀN TẤT NẠP DỮ LIỆU DEMO THÀNH CÔNG! ===');
}

main()
  .catch((e) => {
    console.error('Lỗi khi chạy seed-demo:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
