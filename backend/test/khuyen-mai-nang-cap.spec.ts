import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Reflector } from '@nestjs/core';
import {
  DonViGiamGia,
  LoaiDieuKienKhuyenMai,
  LoaiKhuyenMai,
} from '@prisma/client';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { KhuyenMaiService } from '../src/modules/khuyen-mai/khuyen-mai.service';
import { KhuyenMaiController } from '../src/modules/khuyen-mai/khuyen-mai.controller';
import { QuyenGuard } from '../src/common/guards/quyen.guard';

describe('Nâng cấp Khuyến mãi: % cho Giảm theo đơn & Hạ giá, Điều kiện áp dụng & API Xem KM POS', () => {
  let prisma: PrismaService;
  let khuyenMaiService: KhuyenMaiService;
  let chiNhanhId: string;
  const suffix = Date.now();
  const createdIds: string[] = [];

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    khuyenMaiService = new KhuyenMaiService(prisma);

    const cn = await prisma.chiNhanh.findFirst();
    chiNhanhId = cn!.id;
  });

  afterAll(async () => {
    if (createdIds.length > 0) {
      await prisma.khuyenMai.deleteMany({ where: { id: { in: createdIds } } });
    }
    await prisma.$disconnect();
  });

  it('1. Cho phép tạo GIAM_THEO_HOA_DON theo % kèm điều kiện DON_TOI_THIEU và HA_GIA theo %', async () => {
    const homNay = new Date();
    const ngayKt = new Date(Date.now() + 7 * 86400_000);

    const kmDonPt = await khuyenMaiService.taoKhuyenMai(chiNhanhId, 'admin', {
      maKm: `KM_DON_PT_${suffix}`,
      tenKm: `Giảm 15% đơn từ 200k ${suffix}`,
      loai: LoaiKhuyenMai.GIAM_THEO_HOA_DON,
      donViGiam: DonViGiamGia.PHAN_TRAM,
      mucGiam: 15,
      mucGiamToiDa: 50000,
      loaiDieuKien: LoaiDieuKienKhuyenMai.DON_TOI_THIEU,
      giaTriDonToiThieu: 200000,
      ngayBd: homNay.toISOString(),
      ngayKt: ngayKt.toISOString(),
    });
    createdIds.push(kmDonPt.id);

    expect(kmDonPt.don_vi_giam).toBe(DonViGiamGia.PHAN_TRAM);
    expect(kmDonPt.muc_giam).toBe(15);
    expect(kmDonPt.muc_giam_toi_da).toBe(50000);
    expect(kmDonPt.loai_dieu_kien).toBe(LoaiDieuKienKhuyenMai.DON_TOI_THIEU);
    expect(kmDonPt.gia_tri_don_toi_thieu).toBe(200000);

    const kmHaGiaPt = await khuyenMaiService.taoKhuyenMai(chiNhanhId, 'admin', {
      maKm: `KM_HG_PT_${suffix}`,
      tenKm: `Hạ giá 20% cuối tuần ${suffix}`,
      loai: LoaiKhuyenMai.HA_GIA,
      donViGiam: DonViGiamGia.PHAN_TRAM,
      mucGiam: 20,
      loaiDieuKien: LoaiDieuKienKhuyenMai.TAT_CA,
      ngayBd: homNay.toISOString(),
      ngayKt: ngayKt.toISOString(),
    });
    createdIds.push(kmHaGiaPt.id);

    expect(kmHaGiaPt.don_vi_giam).toBe(DonViGiamGia.PHAN_TRAM);
    expect(kmHaGiaPt.loai_dieu_kien).toBe(LoaiDieuKienKhuyenMai.TAT_CA);
    expect(kmHaGiaPt.gia_tri_don_toi_thieu).toBe(0);
  });

  it('2. Chặn mức giảm % ngoài khoảng (0, 100], mức giảm VNĐ <= 0 và điều kiện DON_TOI_THIEU không có ngưỡng > 0', async () => {
    const homNay = new Date().toISOString();
    const ngayKt = new Date(Date.now() + 86400_000).toISOString();

    await expect(
      khuyenMaiService.taoKhuyenMai(chiNhanhId, 'admin', {
        maKm: `KM_ERR1_${suffix}`,
        tenKm: 'KM lỗi > 100%',
        loai: LoaiKhuyenMai.GIAM_THEO_HOA_DON,
        donViGiam: DonViGiamGia.PHAN_TRAM,
        mucGiam: 120,
        ngayBd: homNay,
        ngayKt,
      }),
    ).rejects.toThrow();

    await expect(
      khuyenMaiService.taoKhuyenMai(chiNhanhId, 'admin', {
        maKm: `KM_ERR2_${suffix}`,
        tenKm: 'KM lỗi <= 0%',
        loai: LoaiKhuyenMai.HA_GIA,
        donViGiam: DonViGiamGia.PHAN_TRAM,
        mucGiam: 0,
        ngayBd: homNay,
        ngayKt,
      }),
    ).rejects.toThrow();

    await expect(
      khuyenMaiService.taoKhuyenMai(chiNhanhId, 'admin', {
        maKm: `KM_ERR3_${suffix}`,
        tenKm: 'KM lỗi thiếu đơn tối thiểu',
        loai: LoaiKhuyenMai.GIAM_THEO_HOA_DON,
        donViGiam: DonViGiamGia.SO_TIEN,
        mucGiam: 10000,
        loaiDieuKien: LoaiDieuKienKhuyenMai.DON_TOI_THIEU,
        giaTriDonToiThieu: 0,
        ngayBd: homNay,
        ngayKt,
      }),
    ).rejects.toThrow();
  });

  it('3. API POS layKhuyenMaiChoPos lọc đúng loại, tìm kiếm tiếng Việt không dấu và cho phép Nhân viên (NHAN_VIEN) truy cập', async () => {
    const dsTim = await khuyenMaiService.layKhuyenMaiChoPos(chiNhanhId, {
      search: `ha gia 20% cuoi tuan ${suffix}`,
      loai: LoaiKhuyenMai.HA_GIA,
    });
    expect(dsTim.length).toBe(1);
    expect(dsTim[0].donViGiam).toBe('PHAN_TRAM');
    expect(dsTim[0].mucGiam).toBe(20);
    expect(dsTim[0].loaiDieuKien).toBe('TAT_CA');

    const reflector = new Reflector();
    const guard = new QuyenGuard(reflector, prisma);
    const mockContext = {
      getHandler: () => KhuyenMaiController.prototype.layKhuyenMaiChoPos,
      getClass: () => KhuyenMaiController,
      switchToHttp: () => ({
        getRequest: () => ({
          nguoiDung: {
            id: 'nv-pos-km',
            vaiTro: 'NHAN_VIEN',
            quyen: ['ban_hang.tich_diem'],
          },
          headers: {},
        }),
      }),
    } as any;

    expect(await guard.canActivate(mockContext)).toBe(true);
  });
});

