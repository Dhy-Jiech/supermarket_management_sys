import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { QuyenGuard } from './quyen.guard';
import { BanHangController } from '../../modules/ban-hang/ban-hang.controller';
import { CaLamViecController } from '../../modules/ca-lam-viec/ca-lam-viec.controller';
import { ThanhToanController } from '../../modules/thanh-toan/thanh-toan.controller';
import { KiemKeController } from '../../modules/kiem-ke/kiem-ke.controller';
import { KhoController } from '../../modules/kho/kho.controller';
import { MuaHangController } from '../../modules/mua-hang/mua-hang.controller';
import { DonHangOnlineController } from '../../modules/ban-hang-online/don-hang-online.controller';
import { BaoCaoController } from '../../modules/bao-cao/bao-cao.controller';

const QUYEN_THU_NGAN = ['ban_hang.ban', 'ban_hang.tich_diem', 'gia.giam_tay'];
const QUYEN_KIEM_KHO = [
  'kiem_ke.thuc_hien',
  'kho.xem',
  'nhan_hang.ghi',
  'don_online.xu_ly',
];
const QUYEN_QUAN_LY = [
  'danh_muc.ghi',
  'gia.sua',
  'gia.giam_tay',
  'mua_hang.ghi',
  'nhan_hang.ghi',
  'nhap_hang.nhap_gia',
  'can_date.xu_ly',
  'kiem_ke.ke_hoach',
  'kiem_ke.thuc_hien',
  'kho.xem',
  'kho.duyet',
  'hoa_don.huy_doi_tra_duyet',
  'ca.xac_nhan_chenh_lech',
  'tai_khoan.quan_ly',
  'ca.lap_lich',
  'bao_cao.ban_hang_kho',
  'bao_cao.tai_chinh',
  'cau_hinh.diem_voucher',
  'khach_hang.quan_ly',
  'khach_hang.dieu_chinh_diem',
  'ban_hang.ban',
  'ban_hang.tich_diem',
  'don_online.xu_ly',
  'don_online.hoan_thanh',
];

function taoContext(
  controllerClass: any,
  methodName: string,
  vaiTroMa: string,
  danhSachQuyen: string[],
) {
  const handler = controllerClass.prototype[methodName];
  if (!handler) {
    throw new Error(`Không tìm thấy method ${controllerClass.name}.${methodName}`);
  }
  const req = {
    nguoiDung: {
      id: `user-${vaiTroMa.toLowerCase()}`,
      chiNhanhId: 'cn-01',
      hoTen: vaiTroMa,
      vaiTroMa,
      danhSachQuyen,
    },
    headers: {},
  };
  return {
    getHandler: () => handler,
    getClass: () => controllerClass,
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as any;
}

describe('Ma trận phân quyền 3 vai trò (QUAN_LY / THU_NGAN / KIEM_KHO)', () => {
  const reflector = new Reflector();
  const guard = new QuyenGuard(reflector, {} as any);

  const kiemTraGuard = async (
    controllerClass: any,
    methodName: string,
    vaiTroMa: string,
    danhSachQuyen: string[],
  ) => {
    const ctx = taoContext(controllerClass, methodName, vaiTroMa, danhSachQuyen);
    return guard.canActivate(ctx);
  };

  describe('Vai trò THU_NGAN', () => {
    it('được phép mở ca, chốt hóa đơn, tạo QR SePay và in lại hóa đơn', async () => {
      await expect(
        kiemTraGuard(CaLamViecController, 'moCa', 'THU_NGAN', QUYEN_THU_NGAN),
      ).resolves.toBe(true);
      await expect(
        kiemTraGuard(BanHangController, 'taoHoaDon', 'THU_NGAN', QUYEN_THU_NGAN),
      ).resolves.toBe(true);
      await expect(
        kiemTraGuard(ThanhToanController, 'taoQr', 'THU_NGAN', QUYEN_THU_NGAN),
      ).resolves.toBe(true);
      await expect(
        kiemTraGuard(BanHangController, 'inLaiHoaDon', 'THU_NGAN', QUYEN_THU_NGAN),
      ).resolves.toBe(true);
    });

    it('bị chặn (403) khi kiểm kê, xem lô kho, nhận hàng, lập phiếu hủy, xem đơn online hoặc báo cáo', async () => {
      await expect(
        kiemTraGuard(KiemKeController, 'taoPhieuKiemKe', 'THU_NGAN', QUYEN_THU_NGAN),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        kiemTraGuard(KhoController, 'layDanhSachLoHang', 'THU_NGAN', QUYEN_THU_NGAN),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        kiemTraGuard(KhoController, 'taoPhieuHuyHang', 'THU_NGAN', QUYEN_THU_NGAN),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        kiemTraGuard(MuaHangController, 'taoPhieuNhanHang', 'THU_NGAN', QUYEN_THU_NGAN),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        kiemTraGuard(DonHangOnlineController, 'layDanhSach', 'THU_NGAN', QUYEN_THU_NGAN),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        kiemTraGuard(BaoCaoController, 'baoCaoDoanhThu', 'THU_NGAN', QUYEN_THU_NGAN),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Vai trò KIEM_KHO', () => {
    it('được phép kiểm kê, xem lô kho, lập phiếu nhận hàng, lập phiếu hủy chờ duyệt và soạn đơn Online', async () => {
      await expect(
        kiemTraGuard(KiemKeController, 'taoPhieuKiemKe', 'KIEM_KHO', QUYEN_KIEM_KHO),
      ).resolves.toBe(true);
      await expect(
        kiemTraGuard(KhoController, 'layDanhSachLoHang', 'KIEM_KHO', QUYEN_KIEM_KHO),
      ).resolves.toBe(true);
      await expect(
        kiemTraGuard(KhoController, 'taoPhieuHuyHang', 'KIEM_KHO', QUYEN_KIEM_KHO),
      ).resolves.toBe(true);
      await expect(
        kiemTraGuard(MuaHangController, 'taoPhieuNhanHang', 'KIEM_KHO', QUYEN_KIEM_KHO),
      ).resolves.toBe(true);
      await expect(
        kiemTraGuard(DonHangOnlineController, 'layDanhSach', 'KIEM_KHO', QUYEN_KIEM_KHO),
      ).resolves.toBe(true);
    });

    it('bị chặn (403) khi bán hàng POS, mở ca, tạo QR, tự duyệt cân bằng kho, nhập giá NCC, trả hàng NCC, công nợ & báo cáo', async () => {
      await expect(
        kiemTraGuard(BanHangController, 'taoHoaDon', 'KIEM_KHO', QUYEN_KIEM_KHO),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        kiemTraGuard(CaLamViecController, 'moCa', 'KIEM_KHO', QUYEN_KIEM_KHO),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        kiemTraGuard(ThanhToanController, 'taoQr', 'KIEM_KHO', QUYEN_KIEM_KHO),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        kiemTraGuard(
          KiemKeController,
          'canBangKhoTuPhieuKiemKe',
          'KIEM_KHO',
          QUYEN_KIEM_KHO,
        ),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        kiemTraGuard(KhoController, 'xacNhanPhieuHuyHang', 'KIEM_KHO', QUYEN_KIEM_KHO),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        kiemTraGuard(MuaHangController, 'nhapGiaPhieuNhan', 'KIEM_KHO', QUYEN_KIEM_KHO),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        kiemTraGuard(MuaHangController, 'taoPhieuTraHang', 'KIEM_KHO', QUYEN_KIEM_KHO),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        kiemTraGuard(MuaHangController, 'laySoCongNo', 'KIEM_KHO', QUYEN_KIEM_KHO),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        kiemTraGuard(BaoCaoController, 'baoCaoTaiChinh', 'KIEM_KHO', QUYEN_KIEM_KHO),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        kiemTraGuard(
          DonHangOnlineController,
          'xacNhanThanhToanTay',
          'KIEM_KHO',
          QUYEN_KIEM_KHO,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('bị chặn (403) khi bấm Hoàn thành hoặc Hủy đơn Online, nhưng được chuyển sang Đang chuẩn bị', () => {
      const mockService = {
        chuyenTrangThaiDonQuanTri: vi.fn().mockResolvedValue({ ok: true }),
      };
      const controller = new DonHangOnlineController(mockService as any);
      const userKiemKho: any = {
        id: 'kk-1',
        chiNhanhId: 'cn-01',
        vaiTroMa: 'KIEM_KHO',
        danhSachQuyen: QUYEN_KIEM_KHO,
      };

      expect(() =>
        controller.chuyenTrangThai(userKiemKho, 'don-1', {
          trangThai: 'HOAN_THANH',
        } as any),
      ).toThrow(ForbiddenException);

      expect(() =>
        controller.chuyenTrangThai(userKiemKho, 'don-1', {
          trangThai: 'DA_HUY',
          lyDoHuy: 'test',
        } as any),
      ).toThrow(ForbiddenException);

      controller.chuyenTrangThai(userKiemKho, 'don-1', {
        trangThai: 'DANG_CHUAN_BI',
      } as any);
      expect(mockService.chuyenTrangThaiDonQuanTri).toHaveBeenCalledTimes(1);
    });

    it('ẩn hoàn toàn giaNhap trên API lô hàng và tongTien/giaNhap trên API phiếu nhận hàng đối với KIEM_KHO', async () => {
      const khoCtrl = new KhoController({
        layDanhSachLoHang: vi
          .fn()
          .mockResolvedValue([{ id: 'lo-1', maLo: 'L01', giaNhap: 18000, slTon: 12 }]),
      } as any);
      const muaHangCtrl = new MuaHangController({
        layDanhSachPhieuNhanHang: vi.fn().mockResolvedValue([
          {
            id: 'pn-1',
            tongTien: 1200000,
            dong: [{ id: 'd-1', giaNhap: 20000, thanhTien: 200000 }],
          },
        ]),
      } as any);

      const userKiemKho: any = {
        chiNhanhId: 'cn-01',
        danhSachQuyen: QUYEN_KIEM_KHO,
      };
      const userQuanLy: any = {
        chiNhanhId: 'cn-01',
        danhSachQuyen: QUYEN_QUAN_LY,
      };

      const loKiemKho: any = await khoCtrl.layDanhSachLoHang(userKiemKho);
      expect(loKiemKho[0].giaNhap).toBeNull();

      const loQuanLy: any = await khoCtrl.layDanhSachLoHang(userQuanLy);
      expect(loQuanLy[0].giaNhap).toBe(18000);

      const pnKiemKho: any = await muaHangCtrl.layDanhSachPhieuNhanHang(userKiemKho);
      expect(pnKiemKho[0].tongTien).toBeNull();
      expect(pnKiemKho[0].dong[0].giaNhap).toBeNull();

      const pnQuanLy: any = await muaHangCtrl.layDanhSachPhieuNhanHang(userQuanLy);
      expect(pnQuanLy[0].tongTien).toBe(1200000);
      expect(pnQuanLy[0].dong[0].giaNhap).toBe(20000);
    });
  });

  describe('Vai trò QUAN_LY', () => {
    it('có toàn quyền trên tất cả endpoint nghiệp vụ', async () => {
      await expect(
        kiemTraGuard(BanHangController, 'taoHoaDon', 'QUAN_LY', QUYEN_QUAN_LY),
      ).resolves.toBe(true);
      await expect(
        kiemTraGuard(
          KiemKeController,
          'canBangKhoTuPhieuKiemKe',
          'QUAN_LY',
          QUYEN_QUAN_LY,
        ),
      ).resolves.toBe(true);
      await expect(
        kiemTraGuard(MuaHangController, 'nhapGiaPhieuNhan', 'QUAN_LY', QUYEN_QUAN_LY),
      ).resolves.toBe(true);
      await expect(
        kiemTraGuard(BaoCaoController, 'baoCaoTaiChinh', 'QUAN_LY', QUYEN_QUAN_LY),
      ).resolves.toBe(true);
      await expect(
        kiemTraGuard(
          DonHangOnlineController,
          'xacNhanThanhToanTay',
          'QUAN_LY',
          QUYEN_QUAN_LY,
        ),
      ).resolves.toBe(true);
    });
  });
});

