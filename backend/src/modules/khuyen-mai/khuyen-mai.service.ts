import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  khoiPhucBanGhi,
  xoaMemBanGhi,
  xoaVinhVienBanGhi,
} from '../../common/utils/xoa-mem.util';
import {
  TaoKhuyenMaiDto,
  CapNhatKhuyenMaiDto,
  TaoComboDto,
} from './dto/khuyen-mai.dto';

@Injectable()
export class KhuyenMaiService {
  constructor(private prisma: PrismaService) {}

  // ============================================================================
  // 1. CHƯƠNG TRÌNH KHUYẾN MÃI (FR-DM-07)
  // ============================================================================
  async layDanhSachKhuyenMai(
    chiNhanhId: string,
    chiDangHoatDong = false,
    chiLayDaXoa = false,
  ) {
    const where: any = {
      chi_nhanh_id: chiNhanhId,
      da_xoa_luc: chiLayDaXoa ? { not: null } : null,
    };
    if (chiDangHoatDong && !chiLayDaXoa) {
      const now = new Date();
      where.trang_thai = 'HIEU_LUC';
      where.ngay_bd = { lte: now };
      where.ngay_kt = { gte: now };
    }

    const danhSach = await this.prisma.khuyenMai.findMany({
      where,
      include: {
        hang_hoa: { select: { id: true, ten_hang: true, ma_hang: true } },
        lo_hang: { select: { id: true, ma_lo: true, han_su_dung: true } },
      },
      orderBy: chiLayDaXoa ? { da_xoa_luc: 'desc' } : { ngay_bd: 'desc' },
    });

    return danhSach.map((km) => ({
      ...km,
      muc_giam: Number(km.muc_giam),
      muc_giam_toi_da: km.muc_giam_toi_da ? Number(km.muc_giam_toi_da) : null,
    }));
  }

  async xoaMemKhuyenMai(chiNhanhId: string, id: string) {
    return xoaMemBanGhi(this.prisma.khuyenMai, chiNhanhId, id, 'Khuyến mãi');
  }

  async khoiPhucKhuyenMai(chiNhanhId: string, id: string) {
    return khoiPhucBanGhi(this.prisma.khuyenMai, chiNhanhId, id, 'Khuyến mãi');
  }

  async xoaVinhVienKhuyenMai(chiNhanhId: string, id: string) {
    return xoaVinhVienBanGhi(this.prisma.khuyenMai, chiNhanhId, id, 'Khuyến mãi');
  }

  async taoKhuyenMai(chiNhanhId: string, creatorName: string, dto: TaoKhuyenMaiDto) {
    const tonTai = await this.prisma.khuyenMai.findFirst({
      where: { chi_nhanh_id: chiNhanhId, ma_km: dto.maKm },
    });

    if (tonTai) {
      throw new ConflictException({
        maLoi: 'TRUNG_MA',
        thongDiep: `Mã chương trình khuyến mãi '${dto.maKm}' đã tồn tại`,
      });
    }

    const km = await this.prisma.khuyenMai.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_km: dto.maKm,
        ten_km: dto.tenKm,
        loai: dto.loai,
        muc_giam: dto.mucGiam,
        muc_giam_toi_da: dto.mucGiamToiDa
          ? BigInt(Math.round(dto.mucGiamToiDa))
          : null,
        hang_hoa_id: dto.hangHoaId,
        lo_hang_id: dto.loHangId,
        ap_dung_theo_lo: dto.apDungTheoLo ?? false,
        ngay_bd: new Date(dto.ngayBd),
        ngay_kt: new Date(dto.ngayKt),
        trang_thai: 'HIEU_LUC',
        tao_boi: creatorName,
      },
    });

    return {
      ...km,
      muc_giam: Number(km.muc_giam),
      muc_giam_toi_da: km.muc_giam_toi_da ? Number(km.muc_giam_toi_da) : null,
    };
  }

  async capNhatKhuyenMai(id: string, dto: CapNhatKhuyenMaiDto) {
    const km = await this.prisma.khuyenMai.findUnique({ where: { id } });
    if (!km) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Chương trình khuyến mãi không tồn tại',
      });
    }

    const updated = await this.prisma.khuyenMai.update({
      where: { id },
      data: {
        ten_km: dto.tenKm,
        muc_giam: dto.mucGiam !== undefined ? dto.mucGiam : undefined,
        muc_giam_toi_da: dto.mucGiamToiDa !== undefined ? BigInt(Math.round(dto.mucGiamToiDa)) : undefined,
        ngay_bd: dto.ngayBd ? new Date(dto.ngayBd) : undefined,
        ngay_kt: dto.ngayKt ? new Date(dto.ngayKt) : undefined,
        trang_thai: dto.trangThai,
      },
    });

    return {
      ...updated,
      muc_giam: Number(updated.muc_giam),
      muc_giam_toi_da: updated.muc_giam_toi_da ? Number(updated.muc_giam_toi_da) : null,
    };
  }

  // ============================================================================
  // 2. QUẢN LÝ COMBO (FR-DM-06)
  // ============================================================================
  async layDanhSachCombo(chiNhanhId: string) {
    const combos = await this.prisma.combo.findMany({
      where: {
        hang_hoa: { chi_nhanh_id: chiNhanhId },
      },
      include: {
        hang_hoa: true,
        chi_tiet_combos: {
          include: {
            hang_hoa: true,
          },
        },
      },
    });

    return combos.map((c) => ({
      id: c.id,
      hangHoaId: c.hang_hoa_id,
      tenCombo: c.hang_hoa.ten_hang,
      maCombo: c.hang_hoa.ma_hang,
      giaCombo: Number(c.gia_combo),
      ngayBatDau: c.ngay_bat_dau,
      ngayKetThuc: c.ngay_ket_thuc,
      chiTiet: c.chi_tiet_combos.map((ct) => ({
        id: ct.id,
        hangHoaId: ct.hang_hoa_id,
        tenHang: ct.hang_hoa.ten_hang,
        soLuong: Number(ct.so_luong),
      })),
    }));
  }

  async taoCombo(creatorName: string, dto: TaoComboDto) {
    return this.prisma.$transaction(async (tx) => {
      // 1. Tạo hoặc cập nhật Combo
      const combo = await tx.combo.upsert({
        where: { hang_hoa_id: dto.hangHoaId },
        update: {
          gia_combo: BigInt(Math.round(dto.giaCombo)),
          ngay_bat_dau: new Date(dto.ngayBatDau),
          ngay_ket_thuc: dto.ngayKetThuc ? new Date(dto.ngayKetThuc) : null,
        },
        create: {
          hang_hoa_id: dto.hangHoaId,
          gia_combo: BigInt(Math.round(dto.giaCombo)),
          ngay_bat_dau: new Date(dto.ngayBatDau),
          ngay_ket_thuc: dto.ngayKetThuc ? new Date(dto.ngayKetThuc) : null,
          tao_boi: creatorName,
        },
      });

      // 2. Cập nhật chi tiết combo
      await tx.chiTietCombo.deleteMany({ where: { combo_id: combo.id } });

      for (const ct of dto.chiTietList) {
        await tx.chiTietCombo.create({
          data: {
            combo_id: combo.id,
            hang_hoa_id: ct.hangHoaId,
            so_luong: ct.soLuong,
            tao_boi: creatorName,
          },
        });
      }

      // 3. Đảm bảo HangHoa đại diện có loai_hang = 'COMBO'
      await tx.hangHoa.update({
        where: { id: dto.hangHoaId },
        data: {
          loai_hang: 'COMBO',
        },
      });

      // 4. Cập nhật giá bán của đơn vị cơ sở tương ứng
      const dvCoSo = await tx.donViQuyDoi.findFirst({
        where: { hang_hoa_id: dto.hangHoaId, la_co_so: true },
      });
      if (dvCoSo) {
        await tx.donViQuyDoi.update({
          where: { id: dvCoSo.id },
          data: { gia_ban: BigInt(Math.round(dto.giaCombo)) },
        });
      }

      return {
        id: combo.id,
        hangHoaId: combo.hang_hoa_id,
        giaCombo: Number(combo.gia_combo),
        thongDiep: 'Thiết lập Combo thành công',
      };
    });
  }
}
