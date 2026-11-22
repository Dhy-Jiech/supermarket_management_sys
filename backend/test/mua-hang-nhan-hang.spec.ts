import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { MuaHangService } from '../src/modules/mua-hang/mua-hang.service';
import { MuaHangController } from '../src/modules/mua-hang/mua-hang.controller';
import { KhoService } from '../src/modules/kho/kho.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { QuyenGuard } from '../src/common/guards/quyen.guard';
import {
  KenhGuiDon,
  KetQuaNhanHang,
  TrangThaiDonHang,
  TrangThaiPhieuNhan,
} from '@prisma/client';

describe('Mua hàng, Nhận hàng, Đối soát & Nhập giá NCC sau đối soát (FR-MH-01..08)', () => {
  let prisma: PrismaService;
  let muaHangService: MuaHangService;
  let khoService: KhoService;
  let danhMucService: DanhMucService;

  let chiNhanhId: string;
  let adminId: string;
  let nhomHangId: string;
  let nccId: string;
  let hangId: string;
  let donId: string;
  let phieu1Id: string;

  const suf = Date.now().toString().slice(-6);

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    khoService = new KhoService(prisma);
    muaHangService = new MuaHangService(prisma, khoService);
    danhMucService = new DanhMucService(prisma);

    const cn = await prisma.chiNhanh.findFirst();
    const admin = await prisma.taiKhoan.findFirst();
    if (!cn || !admin) {
      throw new Error('Thiếu dữ liệu Chi nhánh hoặc Tài khoản trong DB');
    }
    chiNhanhId = cn.id;
    adminId = admin.id;

    const nhom = await prisma.nhomHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_nhom: `NH_MH_${suf}`,
        ten_nhom: 'Nhóm test mua nhận hàng mới',
        bat_buoc_lo: true,
        bat_buoc_han_dung: true,
        tao_boi: 'test',
      },
    });
    nhomHangId = nhom.id;

    const hh = await prisma.hangHoa.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        nhom_hang_id: nhomHangId,
        ma_hang: `HH_MH_${suf}`,
        ten_hang: 'Sữa tươi test nhận hàng',
        ten_khong_dau: 'sua tuoi test nhan hang',
        don_vi_co_so: 'Hộp',
        ton_toi_thieu: 5,
        tao_boi: 'test',
        don_vi_quy_dois: {
          create: {
            ma_dv: `HOP_${suf}`,
            ten_dv: 'Hộp',
            ma_vach: `MV_MH_${suf}`,
            he_so_quy_doi: 1,
            gia_ban: 25000,
            la_co_so: true,
            tao_boi: 'test',
          },
        },
      },
    });
    hangId = hh.id;

    const ncc = await muaHangService.taoNcc(chiNhanhId, 'test', {
      maNcc: `NCC_MH_${suf}`,
      tenNcc: 'NCC Test Quy Trình Mới',
    });
    nccId = ncc.id;
  }, 30000);

  afterAll(async () => {
    try {
      if (nccId) {
        await prisma.nccHangHoa.deleteMany({ where: { nha_cung_cap_id: nccId } });
        await prisma.congNoNCC.deleteMany({ where: { ncc_id: nccId } });
        await prisma.phieuTraHang.deleteMany({
          where: { phieu_nhan: { ncc_id: nccId } },
        });
        await prisma.phieuNhanHang.deleteMany({ where: { ncc_id: nccId } });
        await prisma.donDatHang.deleteMany({ where: { ncc_id: nccId } });
        await prisma.nhaCungCap.deleteMany({ where: { id: nccId } });
      }
      if (hangId) {
        await prisma.bienDongTon.deleteMany({ where: { hang_hoa_id: hangId } });
        await prisma.loHang.deleteMany({ where: { hang_hoa_id: hangId } });
        await prisma.donViQuyDoi.deleteMany({ where: { hang_hoa_id: hangId } });
        await prisma.hangHoa.deleteMany({ where: { id: hangId } });
      }
      if (nhomHangId) {
        await prisma.nhomHang.deleteMany({ where: { id: nhomHangId } });
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  it('1. Liên kết NCC – Hàng hóa chỉ lưu quan hệ 2 chiều (không lưu giá cố định) và tạo PO không cần giá nhập', async () => {
    await muaHangService.ganHangHoaChoNcc(nccId, {
      hangHoaIds: [hangId],
    });

    const dsHangTheoNcc = await muaHangService.layHangHoaTheoNcc(nccId);
    expect(dsHangTheoNcc.some((h) => h.hangHoaId === hangId)).toBe(true);
    expect((dsHangTheoNcc[0] as any).donGiaNcc).toBeUndefined();

    const dsNccTheoHang = await muaHangService.layNccTheoHangHoa(hangId);
    expect(dsNccTheoHang.some((n) => n.nccId === nccId)).toBe(true);

    // Tạo PO không truyền bất kỳ trường giá nhập nào
    const don = await muaHangService.taoDonDatHang(chiNhanhId, adminId, 'test', {
      nccId,
      chiTietList: [{ hangHoaId: hangId, slDat: 10, daXemXet: true }],
    });
    expect(don.tong_tien).toBe(0);
    donId = don.id;

    // Chặn nhận hàng khi đơn còn NHAP
    await expect(
      muaHangService.taoPhieuNhanHang(chiNhanhId, adminId, 'test', {
        donDatHangId: donId,
        nccId,
        chiTietList: [
          {
            hangHoaId: hangId,
            slThucNhan: 10,
            maLo: `LO-${suf}-BLK`,
            hanSuDung: '2027-12-31',
          },
        ],
      }),
    ).rejects.toThrow(ConflictException);

    const guiRes = await muaHangService.guiDonDatHang(donId, {
      kenhGui: KenhGuiDon.ZALO,
      xacNhanDaXemXet: true,
    });
    expect(guiRes.trangThai).toBe(TrangThaiDonHang.DA_GUI);
  });

  it('2. Nhận hàng không cần giá nhập -> CHO_DOI_SOAT, chưa ghi công nợ, chặn gọi nhập giá NCC (409) trước khi xác nhận thiếu/lỗi', async () => {
    await expect(
      muaHangService.taoPhieuNhanHang(chiNhanhId, adminId, 'test', {
        donDatHangId: donId,
        nccId,
        chiTietList: [
          {
            hangHoaId: hangId,
            slThucNhan: 3,
            slLoi: 5,
            maLo: `LO-${suf}-ERR`,
            hanSuDung: '2027-12-31',
          },
        ],
      }),
    ).rejects.toThrow(BadRequestException);

    // Đặt 10, giao 8 trong đó 2 lỗi -> đạt chuẩn 6, thiếu 4
    const p1 = await muaHangService.taoPhieuNhanHang(chiNhanhId, adminId, 'test', {
      donDatHangId: donId,
      nccId,
      chiTietList: [
        {
          hangHoaId: hangId,
          slThucNhan: 8,
          slLoi: 2,
          loaiLoi: 'LOI',
          maLo: `LO-${suf}-D1`,
          hanSuDung: '2027-12-31',
        },
      ],
    });
    expect(p1.ket_qua).toBe(KetQuaNhanHang.THIEU_VA_LOI);
    expect(p1.trangThai).toBe(TrangThaiPhieuNhan.CHO_DOI_SOAT);
    expect(p1.tongTienNhap).toBe(0);
    phieu1Id = p1.id;

    // Lô đã nhập tồn = 6 với giá vốn tạm = 0; công nợ NCC vẫn = 0
    const lo1 = await prisma.loHang.findFirstOrThrow({
      where: { hang_hoa_id: hangId },
    });
    expect(Number(lo1.so_luong_ton)).toBe(6);
    expect(Number(lo1.gia_von)).toBe(0);

    const noTruocGia = await muaHangService.layTongHopCongNo(chiNhanhId);
    const noNccTruoc = noTruocGia.danhSachNcc.find((n) => n.nccId === nccId);
    expect(noNccTruoc?.tongGhiNo ?? 0).toBe(0);

    // Gate: Chặn 409 CHUA_XAC_NHAN_DOI_SOAT nếu gọi nhapGiaPhieuNhan khi chưa chốt thiếu/lỗi
    const dsPreview = await muaHangService.doiSoatPhieuNhan(phieu1Id);
    try {
      await muaHangService.nhapGiaPhieuNhan(chiNhanhId, phieu1Id, adminId, 'Admin', {
        chiTietList: [
          { chiTietId: dsPreview.dongDoiSoat[0].chiTietId, donGia: 20000 },
        ],
      });
      expect.unreachable('Phải chặn nhập giá khi chưa xác nhận thiếu/lỗi');
    } catch (e: any) {
      expect(e).toBeInstanceOf(ConflictException);
      expect(e.getResponse?.().maLoi).toBe('CHUA_XAC_NHAN_DOI_SOAT');
    }
  });

  it('3. Phân quyền chặt (@Quyen nhap_hang.nhap_gia): Chặn Nhân viên (403 Forbidden), cho phép Quản lý', () => {
    const reflector = new Reflector();
    const guard = new QuyenGuard(reflector);
    const handler = MuaHangController.prototype.nhapGiaPhieuNhan;

    const taoContext = (danhSachQuyen: string[]) =>
      ({
        getHandler: () => handler,
        getClass: () => MuaHangController,
        switchToHttp: () => ({
          getRequest: () => ({
            headers: {},
            nguoiDung: {
              id: 'u-test',
              vaiTroMa: danhSachQuyen.includes('nhap_hang.nhap_gia')
                ? 'QUAN_LY'
                : 'NHAN_VIEN',
              danhSachQuyen,
            },
          }),
        }),
      }) as any;

    // Nhân viên chỉ có nhan_hang.ghi (không có nhap_hang.nhap_gia) -> 403 Forbidden
    expect(() =>
      guard.canActivate(taoContext(['nhan_hang.ghi', 'kiem_ke.thuc_hien'])),
    ).toThrow(ForbiddenException);

    // Quản lý có nhap_hang.nhap_gia -> được phép
    expect(
      guard.canActivate(taoContext(['nhan_hang.ghi', 'nhap_hang.nhap_gia'])),
    ).toBe(true);
  });

  it('4. Xác nhận hàng thiếu & lỗi -> CHO_NHAP_GIA_NCC -> Quản lý nhập giá NCC (tính đúng công nợ & giá vốn CHỈ trên hàng đạt) + hỗ trợ mở sửa lại giá', async () => {
    const dsPreview = await muaHangService.doiSoatPhieuNhan(phieu1Id);

    // Xác nhận thiếu/lỗi: sửa giao 9, lỗi 1 -> hàng đạt = 8 (thiếu 2)
    const kqChot = await muaHangService.chotDoiSoatPhieuNhan(
      chiNhanhId,
      phieu1Id,
      'test',
      {
        chiTietList: [
          {
            chiTietId: dsPreview.dongDoiSoat[0].chiTietId,
            hangHoaId: hangId,
            slThucNhan: 9,
            slLoi: 1,
            loaiLoi: 'LOI',
            maLo: `LO-${suf}-D1`,
            hanSuDung: '2027-12-31',
          },
        ],
      },
    );
    expect(kqChot.daDoiSoat).toBe(true);
    expect(kqChot.trangThai).toBe(TrangThaiPhieuNhan.CHO_NHAP_GIA_NCC);
    expect(kqChot.tongCongNo).toBe(0); // Chưa chốt công nợ khi chưa có giá NCC

    const tonSauChot = await khoService.layTonKho(chiNhanhId, hangId);
    expect(tonSauChot[0].tongTonCoSo).toBe(8);

    // Quản lý nhập giá NCC báo: 20.000đ/Hộp -> chỉ tính trên 8 hộp đạt = 160.000đ (loại trừ 1 lỗi & 2 thiếu)
    const kqNhapGia = await muaHangService.nhapGiaPhieuNhan(
      chiNhanhId,
      phieu1Id,
      adminId,
      'Quản lý',
      {
        chiTietList: [
          { chiTietId: dsPreview.dongDoiSoat[0].chiTietId, donGia: 20000 },
        ],
      },
    );
    expect(kqNhapGia.trangThai).toBe(TrangThaiPhieuNhan.HOAN_TAT);
    expect(kqNhapGia.tongTienHangDat).toBe(160000);
    expect(kqNhapGia.chenhLechCongNo).toBe(160000);

    // Kiểm tra giá vốn lô đã cập nhật = 20.000đ
    const loSauGia = await prisma.loHang.findFirstOrThrow({
      where: { hang_hoa_id: hangId },
    });
    expect(Number(loSauGia.gia_von)).toBe(20000);

    // Kiểm tra công nợ NCC = 160.000đ
    const tongNo1 = await muaHangService.layTongHopCongNo(chiNhanhId);
    const noNcc1 = tongNo1.danhSachNcc.find((n) => n.nccId === nccId);
    expect(noNcc1?.duNoHienTai).toBe(160000);

    // Chặn gọi nhapGiaPhieuNhan lần 2 nếu không bật choPhepCapNhatLai
    try {
      await muaHangService.nhapGiaPhieuNhan(
        chiNhanhId,
        phieu1Id,
        adminId,
        'Quản lý',
        {
          chiTietList: [
            { chiTietId: dsPreview.dongDoiSoat[0].chiTietId, donGia: 21000 },
          ],
        },
      );
      expect.unreachable('Phải chặn nhập giá trùng khi không bật choPhepCapNhatLai');
    } catch (e: any) {
      expect(e).toBeInstanceOf(ConflictException);
      expect(e.getResponse?.().maLoi).toBe('DA_CHOT_GIA_NCC');
    }

    // Quản lý chủ động mở sửa lại giá bằng Thành tiền dòng = 168.000đ (8 hộp -> 21.000đ/hộp, chênh +8.000đ)
    const kqSuaGia = await muaHangService.nhapGiaPhieuNhan(
      chiNhanhId,
      phieu1Id,
      adminId,
      'Quản lý',
      {
        choPhepCapNhatLai: true,
        chiTietList: [
          { chiTietId: dsPreview.dongDoiSoat[0].chiTietId, thanhTien: 168000 },
        ],
      },
    );
    expect(kqSuaGia.tongTienHangDat).toBe(168000);
    expect(kqSuaGia.chenhLechCongNo).toBe(8000);

    const loSauSua = await prisma.loHang.findFirstOrThrow({
      where: { hang_hoa_id: hangId },
    });
    expect(Number(loSauSua.gia_von)).toBe(21000);

    const tongNo2 = await muaHangService.layTongHopCongNo(chiNhanhId);
    expect(tongNo2.danhSachNcc.find((n) => n.nccId === nccId)?.duNoHienTai).toBe(
      168000,
    );
  });

  it('5. Nhập giá theo Đơn vị quy đổi (Cọc = 6 Hộp) tự quy đổi chuẩn về giá vốn đơn vị cơ sở', async () => {
    const dvs = await danhMucService.capNhatDanhSachDonViQuyDoi(hangId, 'test', [
      { tenDv: 'Cọc', heSoQuyDoi: 6, giaBan: 150000, giaNhap: 0 },
    ]);
    const dvCoc = dvs.find((d) => d.ten_dv === 'Cọc')!;
    expect(dvCoc).toBeDefined();

    // Tạo PO đặt 2 Cọc (= 12 Hộp cơ sở) không cần giá
    const donCoc = await muaHangService.taoDonDatHang(chiNhanhId, adminId, 'test', {
      nccId,
      chiTietList: [{ hangHoaId: hangId, donViId: dvCoc.id, slDat: 2, daXemXet: true }],
    });
    expect(donCoc.tong_tien).toBe(0);
    await muaHangService.guiDonDatHang(donCoc.id, {
      kenhGui: KenhGuiDon.ZALO,
      xacNhanDaXemXet: true,
    });

    // Nhận đủ 2 Cọc (= 12 Hộp cơ sở) không cần giá
    const pnCoc = await muaHangService.taoPhieuNhanHang(chiNhanhId, adminId, 'test', {
      donDatHangId: donCoc.id,
      nccId,
      chiTietList: [
        {
          hangHoaId: hangId,
          donViId: dvCoc.id,
          slThucNhan: 2,
          maLo: `LO-${suf}-COC`,
          hanSuDung: '2028-03-01',
        },
      ],
    });
    await muaHangService.chotDoiSoatPhieuNhan(chiNhanhId, pnCoc.id, 'test', {});
    const dsCoc = await muaHangService.doiSoatPhieuNhan(pnCoc.id);

    // Quản lý nhập giá NCC theo Cọc = 120.000đ/Cọc -> giá vốn cơ sở = 20.000đ/Hộp, tổng 2 Cọc = 240.000đ
    const kqGiaCoc = await muaHangService.nhapGiaPhieuNhan(
      chiNhanhId,
      pnCoc.id,
      adminId,
      'Quản lý',
      {
        chiTietList: [
          {
            chiTietId: dsCoc.dongDoiSoat[0].chiTietId,
            donViId: dvCoc.id,
            donGia: 120000,
          },
        ],
      },
    );
    expect(kqGiaCoc.tongTienHangDat).toBe(240000);

    const loCoc = await prisma.loHang.findFirstOrThrow({
      where: { ma_lo: `LO-${suf}-COC` },
    });
    expect(Number(loCoc.so_luong_ton)).toBe(12);
    expect(Number(loCoc.gia_von)).toBe(20000);
  });
});
