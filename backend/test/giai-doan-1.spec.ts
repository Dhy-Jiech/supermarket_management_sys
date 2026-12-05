import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { TaiKhoanService } from '../src/modules/tai-khoan/tai-khoan.service';
import { CauHinhService } from '../src/modules/cau-hinh/cau-hinh.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { KhuyenMaiService } from '../src/modules/khuyen-mai/khuyen-mai.service';
import { LoaiHang, LoaiKhuyenMai } from '@prisma/client';
import * as XLSX from 'xlsx';

describe('Giai đoạn 1: Nền tảng (TaiKhoan, CauHinh, DanhMuc, KhuyenMai)', () => {
  let prisma: PrismaService;
  let taiKhoanService: TaiKhoanService;
  let cauHinhService: CauHinhService;
  let danhMucService: DanhMucService;
  let khuyenMaiService: KhuyenMaiService;

  let chiNhanhId: string;
  let adminId: string;
  let nhomId: string;
  let hangHoaId: string;
  let donViCoSoId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    taiKhoanService = new TaiKhoanService(prisma);
    cauHinhService = new CauHinhService(prisma);
    danhMucService = new DanhMucService(prisma);
    khuyenMaiService = new KhuyenMaiService(prisma);

    const cn = await prisma.chiNhanh.findFirst();
    chiNhanhId = cn!.id;

    const ad = await prisma.taiKhoan.findUnique({ where: { ten_dang_nhap: 'admin' } });
    adminId = ad!.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  // ============================================================================
  // 1. TÀI KHOẢN & XÁC THỰC (FR-TK-01 -> FR-TK-06)
  // ============================================================================
  describe('Module TaiKhoan', () => {
    it('FR-TK-01: Đăng nhập thành công với tài khoản admin', async () => {
      const res = await taiKhoanService.dangNhap({
        tenDangNhap: 'admin',
        matKhau: 'Admin@12345',
      });

      expect(res.accessToken).toBeDefined();
      expect(res.refreshToken).toBeDefined();
      expect(res.nguoiDung.tenDangNhap).toBe('admin');
      expect(res.nguoiDung.batBuocDoiMk).toBe(true);
      expect(res.nguoiDung.danhSachQuyen.length).toBe(24);
      expect(res.nguoiDung.danhSachQuyen).toContain('nhap_hang.nhap_gia');
      expect(res.nguoiDung.danhSachQuyen).toContain('don_online.xu_ly');
      expect(res.nguoiDung.danhSachQuyen).toContain('ban_hang.ban');
      expect(res.nguoiDung.danhSachQuyen).toContain('kho.xem');
      expect(res.nguoiDung.danhSachQuyen).toContain('don_online.hoan_thanh');
    });

    it('FR-TK-01: Đăng nhập thất bại khi sai mật khẩu -> tăng số lần sai', async () => {
      try {
        await taiKhoanService.dangNhap({
          tenDangNhap: 'admin',
          matKhau: 'SaiMatKhau123',
        });
        expect.unreachable('Phải ném lỗi');
      } catch (e: any) {
        expect(e.getResponse?.().maLoi).toBe('SAI_THONG_TIN');
      }

      const admin = await prisma.taiKhoan.findUnique({ where: { ten_dang_nhap: 'admin' } });
      expect(admin?.so_lan_sai).toBeGreaterThan(0);

      // Reset lại cho các test sau
      await prisma.taiKhoan.update({
        where: { id: adminId },
        data: { so_lan_sai: 0, khoa_den: null },
      });
    });

    it('FR-TK-02: Làm mới token (Refresh Token Rotation)', async () => {
      const loginRes = await taiKhoanService.dangNhap({
        tenDangNhap: 'admin',
        matKhau: 'Admin@12345',
      });

      const refreshRes = await taiKhoanService.lamMoiToken({
        refreshToken: loginRes.refreshToken,
      });

      expect(refreshRes.accessToken).toBeDefined();
      expect(refreshRes.refreshToken).toBeDefined();
      expect(refreshRes.refreshToken).not.toBe(loginRes.refreshToken);
    });

    it('FR-TK-03: Xác thực PIN duyệt trả về X-Token-Duyet 2 phút', async () => {
      const pinRes = await taiKhoanService.duyetPin(adminId, { maPin: '123456' });
      expect(pinRes.xTokenDuyet).toBeDefined();
      expect(pinRes.thoiGianHieuLucGiay).toBe(120);
    });

    it('FR-TK-03: Nhập sai PIN duyệt báo lỗi SAI_PIN', async () => {
      try {
        await taiKhoanService.duyetPin(adminId, { maPin: '999999' });
        expect.unreachable('Phải ném lỗi');
      } catch (e: any) {
        expect(e.getResponse?.().maLoi).toBe('SAI_PIN');
      }
    });

    it('FR-TK-05 & FR-TK-06: Tạo tài khoản nhân viên mới, khóa và mở khóa', async () => {
      const vaiTroNhanVien = await prisma.vaiTro.findUnique({ where: { ma: 'THU_NGAN' } });
      const testUser = `nv_test_${Date.now()}`;

      const tkMoi = await taiKhoanService.taoTaiKhoan(chiNhanhId, 'admin', {
        hoTen: 'Nhân viên Test',
        tenDangNhap: testUser,
        matKhau: 'Pass@123456',
        vaiTroId: vaiTroNhanVien!.id,
      });

      expect(tkMoi.ten_dang_nhap).toBe(testUser);
      expect(tkMoi.trang_thai).toBe('HOAT_DONG');

      // Khóa tài khoản
      await taiKhoanService.khoaTaiKhoan(tkMoi.id);
      const tkKhoa = await prisma.taiKhoan.findUnique({ where: { id: tkMoi.id } });
      expect(tkKhoa?.trang_thai).toBe('BI_KHOA');

      // Đăng nhập khi bị khóa báo lỗi
      try {
        await taiKhoanService.dangNhap({
          tenDangNhap: testUser,
          matKhau: 'Pass@123456',
        });
        expect.unreachable('Phải ném lỗi');
      } catch (e: any) {
        expect(e.getResponse?.().maLoi).toBe('TAI_KHOAN_BI_KHOA');
      }

      // Mở khóa lại
      await taiKhoanService.moKhoaTaiKhoan(tkMoi.id);
      const tkMo = await prisma.taiKhoan.findUnique({ where: { id: tkMoi.id } });
      expect(tkMo?.trang_thai).toBe('HOAT_DONG');
    });
  });

  // ============================================================================
  // 2. CẤU HÌNH HỆ THỐNG (FR-TK-10)
  // ============================================================================
  describe('Module CauHinh', () => {
    it('FR-TK-10: Đọc danh sách 12 khóa cấu hình mẫu đã seed', async () => {
      const danhSach = await cauHinhService.layDanhSach(chiNhanhId);
      expect(danhSach.length).toBeGreaterThanOrEqual(12);
      expect(danhSach.some((c) => c.ten_tham_so === 'ca.nguong_chenh_lech.tien_mat')).toBe(true);
    });

    it('FR-TK-10: Cập nhật giá trị tham số cấu hình', async () => {
      const updated = await cauHinhService.capNhat(
        chiNhanhId,
        'ca.nguong_chenh_lech.tien_mat',
        '60000',
      );
      expect(updated.gia_tri).toBe('60000');

      // Khôi phục lại
      await cauHinhService.capNhat(
        chiNhanhId,
        'ca.nguong_chenh_lech.tien_mat',
        '50000',
      );
    });
  });

  // ============================================================================
  // 3. DANH MỤC HÀNG HÓA & GIÁ (FR-DM-01 -> FR-DM-05, FR-DM-08)
  // ============================================================================
  describe('Module DanhMuc', () => {
    it('FR-DM-01: Tạo nhóm hàng mới và chặn trùng mã', async () => {
      const maNhom = `NH_${Date.now()}`;
      const nhom = await danhMucService.taoNhom(chiNhanhId, 'admin', {
        maNhom,
        tenNhom: 'Bánh kẹo & Nước ngọt',
        batBuocLo: true,
        batBuocHanDung: true,
        mucCanhBao1: 10,
        mucCanhBao2: 30,
      });

      expect(nhom.id).toBeDefined();
      expect(nhom.ma_nhom).toBe(maNhom);
      nhomId = nhom.id;

      // Chặn trùng mã
      try {
        await danhMucService.taoNhom(chiNhanhId, 'admin', {
          maNhom,
          tenNhom: 'Trùng mã',
        });
        expect.unreachable('Phải ném lỗi');
      } catch (e: any) {
        expect(e.getResponse?.().maLoi).toBe('TRUNG_MA');
      }
    });

    it('FR-DM-02 & FR-DM-03: Tạo hàng hóa kèm đơn vị quy đổi', async () => {
      const maHang = `SP_${Date.now()}`;
      const maVach = `893${Date.now().toString().slice(-9)}`;
      const maVachThung = `894${Date.now().toString().slice(-9)}`;

      const sp = await danhMucService.taoHangHoa(chiNhanhId, 'admin', {
        maHang,
        tenHang: 'Nước ngọt Coca-Cola 330ml',
        maVach,
        nhomHangId: nhomId,
        loaiHang: LoaiHang.THUONG,
        donViCoSo: 'Lon',
        giaBan: 10000,
        tonToiThieu: 10,
        donViQuyDoiList: [
          {
            maDv: 'THUNG',
            tenDv: 'Thùng 24 lon',
            heSoQuyDoi: 24,
            maVach: maVachThung,
            giaBan: 230000,
          },
        ],
      });

      expect(sp.id).toBeDefined();
      expect(sp.ten_khong_dau).toBe('nuoc ngot coca-cola 330ml');
      hangHoaId = sp.id;

      // Kiểm tra đơn vị cơ sở đã được tự động tạo
      const ct = await danhMucService.layChiTietHang(hangHoaId);
      expect(ct.don_vi_quy_dois.length).toBe(2);
      const dvCoSo = ct.don_vi_quy_dois.find((d) => d.la_co_so);
      expect(dvCoSo).toBeDefined();
      expect(dvCoSo?.gia_ban).toBe(10000);
      donViCoSoId = dvCoSo!.id;
    });

    it('FR-DM-05: Tìm kiếm không dấu qua unaccent (coca -> Nước ngọt Coca-Cola)', async () => {
      const res: any = await danhMucService.layDanhSachHang(chiNhanhId, 'coca');
      expect(Array.isArray(res)).toBe(true);
      expect(res.some((h: any) => h.id === hangHoaId)).toBe(true);
    });

    it('FR-DM-05: Quét mã vạch đơn vị quy đổi (Thùng)', async () => {
      const ct = await danhMucService.layChiTietHang(hangHoaId);
      const dvThung = ct.don_vi_quy_dois.find((d) => !d.la_co_so);
      expect(dvThung).toBeDefined();

      const scanRes = await danhMucService.quetMaVach(chiNhanhId, dvThung!.ma_vach);
      expect(scanRes.hangHoaId).toBe(hangHoaId);
      expect(scanRes.tenDonVi).toBe('Thùng 24 lon');
      expect(scanRes.giaBan).toBe(230000);
      expect(scanRes.heSoQuyDoi).toBe(24);
    });

    it('FR-DM-04: Đổi giá bán đơn vị và lưu lịch sử đổi giá', async () => {
      const doiGiaRes = await danhMucService.doiGiaDonVi(donViCoSoId, adminId, {
        giaBanMoi: 12000,
        lyDo: 'Điều chỉnh giá theo thị trường',
      });

      expect(doiGiaRes.giaCu).toBe(10000);
      expect(doiGiaRes.giaMoi).toBe(12000);

      const ct = await danhMucService.layChiTietHang(hangHoaId);
      const dvCoSo = ct.don_vi_quy_dois.find((d) => d.id === donViCoSoId);
      expect(dvCoSo?.gia_ban).toBe(12000);
      expect(dvCoSo?.lich_su_doi_gias.length).toBeGreaterThanOrEqual(1);
      expect(dvCoSo?.lich_su_doi_gias[0].gia_moi).toBe(12000);
    });

    it('FR-DM-08: Nhập Excel 2 bước (Validate -> Import)', async () => {
      // 1. Tạo buffer Excel mẫu
      const mockData = [
        {
          'Mã hàng': `EX_${Date.now()}`,
          'Tên hàng': 'Bánh Chocopie Hộp 12 Cái',
          'Mã vạch': `893_${Date.now()}`,
          'Nhóm hàng': 'Bánh kẹo & Nước ngọt',
          'Đơn vị': 'Hộp',
          'Giá bán': 55000,
          'Loại hàng': 'THUONG',
        },
      ];

      const ws = XLSX.utils.json_to_sheet(mockData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Danh mục');
      const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Bước 1: Kiểm tra hợp lệ (Validate)
      const validateRes = await danhMucService.kiemTraExcel(chiNhanhId, buffer);
      expect(validateRes.hopLe).toBe(true);
      expect(validateRes.soDongHopLe).toBe(1);
      expect(validateRes.soDongLoi).toBe(0);

      // Bước 2: Xác nhận nhập vào CSDL
      const importRes = await danhMucService.xacNhanNhapExcel(chiNhanhId, 'admin', {
        danhSachDong: validateRes.danhSachHopLe,
      });

      expect(importRes.soTaoMoi).toBe(1);
    });

    it('FR-DM-02/03: Đổi tên đơn vị cơ sở đồng bộ & tái sử dụng mã hàng/mã vạch/mã nhóm sau khi xóa mềm', async () => {
      const ts = Date.now();
      const nhom = await danhMucService.taoNhom(chiNhanhId, 'admin', {
        maNhom: `NH-TAI-${ts}`,
        tenNhom: 'Nhóm test xóa mềm',
      });
      const sp = await danhMucService.taoHangHoa(chiNhanhId, 'admin', {
        maHang: `SP-TAI-${ts}`,
        tenHang: 'Nước test ĐVT',
        maVach: `89399${ts}`,
        nhomHangId: nhom.id,
        loaiHang: LoaiHang.THUONG,
        donViCoSo: 'Chai',
        giaBan: 10000,
      });

      // 1. Đổi tên đơn vị cơ sở từ Chai -> Lon
      await danhMucService.capNhatHangHoa(sp.id, {
        donViCoSo: 'Lon',
      });
      const ctSauSua = await danhMucService.layChiTietHang(sp.id);
      expect(ctSauSua.don_vi_co_so).toBe('Lon');
      const dvCoSo = ctSauSua.don_vi_quy_dois.filter((d) => d.la_co_so);
      expect(dvCoSo).toHaveLength(1);
      expect(dvCoSo[0].ten_dv).toBe('Lon');

      // 2. Xóa mềm sản phẩm & nhóm rồi tạo lại đúng mã cũ
      await danhMucService.xoaMemHangHoa(chiNhanhId, sp.id);
      await danhMucService.xoaMemNhom(chiNhanhId, nhom.id);

      const nhomMoi = await danhMucService.taoNhom(chiNhanhId, 'admin', {
        maNhom: `NH-TAI-${ts}`,
        tenNhom: 'Nhóm tạo lại',
      });
      const spMoi = await danhMucService.taoHangHoa(chiNhanhId, 'admin', {
        maHang: `SP-TAI-${ts}`,
        tenHang: 'Nước tạo lại',
        maVach: `89399${ts}`,
        nhomHangId: nhomMoi.id,
        loaiHang: LoaiHang.THUONG,
        donViCoSo: 'Lon',
        giaBan: 12000,
      });
      expect(spMoi.ma_hang).toBe(`SP-TAI-${ts}`);
      expect(spMoi.ma_vach).toBe(`89399${ts}`);
    });
  });

  // ============================================================================
  // 4. KHUYẾN MÃI & COMBO (FR-DM-06, FR-DM-07)
  // ============================================================================
  describe('Module KhuyenMai', () => {
    it('FR-DM-07: Tạo chương trình khuyến mãi giảm giá', async () => {
      const maKm = `KM_${Date.now()}`;
      const km = await khuyenMaiService.taoKhuyenMai(chiNhanhId, 'admin', {
        maKm,
        tenKm: 'Giảm giá cuối tuần',
        loai: LoaiKhuyenMai.GIAM_PHAN_TRAM,
        mucGiam: 10,
        mucGiamToiDa: 50000,
        hangHoaId,
        ngayBd: new Date().toISOString(),
        ngayKt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      });

      expect(km.id).toBeDefined();
      expect(km.ma_km).toBe(maKm);
      expect(km.muc_giam).toBe(10);
    });

    it('FR-DM-06: Thiết lập combo sản phẩm', async () => {
      // Tạo sản phẩm đại diện combo
      const spCombo = await danhMucService.taoHangHoa(chiNhanhId, 'admin', {
        maHang: `CB_${Date.now()}`,
        tenHang: 'Combo Tiệc Vui',
        nhomHangId: nhomId,
        loaiHang: LoaiHang.COMBO,
        donViCoSo: 'Combo',
        giaBan: 30000,
      });

      const comboRes = await khuyenMaiService.taoCombo('admin', {
        hangHoaId: spCombo.id,
        giaCombo: 25000,
        ngayBatDau: new Date().toISOString(),
        chiTietList: [
          {
            hangHoaId,
            soLuong: 2,
          },
        ],
      });

      expect(comboRes.hangHoaId).toBe(spCombo.id);
      expect(comboRes.giaCombo).toBe(25000);

      const danhSachCombo = await khuyenMaiService.layDanhSachCombo(chiNhanhId);
      expect(danhSachCombo.some((c) => c.hangHoaId === spCombo.id)).toBe(true);
    });
  });
});
