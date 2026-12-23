import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  DonViGiamGia,
  LoaiDieuKienKhuyenMai,
  LoaiKhuyenMai,
} from '@prisma/client';
import type { KhuyenMaiPosXem } from '@sieuthi/shared';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  khoiPhucBanGhi,
  xoaMemBanGhi,
  xoaVinhVienBanGhi,
} from '../../common/utils/xoa-mem.util';
import { sinhMaTuDong } from '../../common/utils/sinh-ma.util';
import {
  TaoKhuyenMaiDto,
  CapNhatKhuyenMaiDto,
  TaoComboDto,
} from './dto/khuyen-mai.dto';

@Injectable()
export class KhuyenMaiService {
  constructor(private prisma: PrismaService) {}

  private chuanHoaMocThoiGian(ngayChuoi: string, laKetThuc: boolean): Date {
    const raw = (ngayChuoi || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      return new Date(`${raw}T${laKetThuc ? '23:59:59.999' : '00:00:00.000'}+07:00`);
    }
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) {
      return new Date();
    }
    if (laKetThuc) {
      // Nếu giờ truyền lên là đầu ngày (00:00:00 theo giờ địa phương hoặc UTC), đẩy về cuối ngày 23:59:59.999
      if (
        (d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0) ||
        (d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0)
      ) {
        d.setHours(23, 59, 59, 999);
      }
    } else {
      // Nếu ngày bắt đầu cùng ngày hôm nay nhưng giờ lệch về sau do picker, lùi về 00:00:00 đầu ngày để có hiệu lực ngay
      const now = new Date();
      if (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate() &&
        d.getTime() > now.getTime()
      ) {
        d.setHours(0, 0, 0, 0);
      }
    }
    return d;
  }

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
      da_xoa_vinh_vien_luc: null,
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
        nhom_hang: {
          select: { id: true, ten_nhom: true, ma_nhom: true, hinh_anh_mac_dinh: true },
        },
        hang_hoa: {
          select: {
            id: true,
            ten_hang: true,
            ma_hang: true,
            hinh_anh: true,
            nhom_hang: {
              select: { ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
            },
          },
        },
        lo_hang: { select: { id: true, ma_lo: true, han_su_dung: true } },
      },
      orderBy: chiLayDaXoa ? { da_xoa_luc: 'desc' } : { ngay_bd: 'desc' },
    });

    return danhSach.map((km) => ({
      ...km,
      muc_giam: Number(km.muc_giam),
      muc_giam_toi_da: km.muc_giam_toi_da ? Number(km.muc_giam_toi_da) : null,
      gia_tri_don_toi_thieu: Number(km.gia_tri_don_toi_thieu),
    }));
  }

  private boDau(str: string): string {
    return (str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();
  }

  private chuanHoaVaKiemTraKhuyenMai(params: {
    loai: LoaiKhuyenMai;
    donViGiam?: DonViGiamGia;
    mucGiam: number;
    loaiDieuKien?: LoaiDieuKienKhuyenMai;
    giaTriDonToiThieu?: number;
  }): {
    donViGiam: DonViGiamGia;
    loaiDieuKien: LoaiDieuKienKhuyenMai;
    giaTriDonToiThieu: bigint;
  } {
    let donViGiam: DonViGiamGia;
    if (params.loai === LoaiKhuyenMai.GIAM_PHAN_TRAM) {
      donViGiam = DonViGiamGia.PHAN_TRAM;
    } else if (params.loai === LoaiKhuyenMai.GIAM_SO_TIEN) {
      donViGiam = DonViGiamGia.SO_TIEN;
    } else {
      donViGiam = params.donViGiam ?? DonViGiamGia.SO_TIEN;
    }

    if (donViGiam === DonViGiamGia.PHAN_TRAM) {
      if (!Number.isFinite(params.mucGiam) || params.mucGiam <= 0 || params.mucGiam > 100) {
        throw new BadRequestException({
          maLoi: 'DU_LIEU_KHONG_HOP_LE',
          thongDiep: 'Mức giảm theo phần trăm (%) phải lớn hơn 0 và không vượt quá 100%',
        });
      }
    } else {
      if (!Number.isFinite(params.mucGiam) || params.mucGiam <= 0) {
        throw new BadRequestException({
          maLoi: 'DU_LIEU_KHONG_HOP_LE',
          thongDiep: 'Mức giảm theo số tiền (VNĐ) phải lớn hơn 0',
        });
      }
    }

    const loaiDieuKien = params.loaiDieuKien ?? LoaiDieuKienKhuyenMai.TAT_CA;
    let giaTriDonToiThieu = BigInt(0);
    if (loaiDieuKien === LoaiDieuKienKhuyenMai.DON_TOI_THIEU) {
      const nguong = Number(params.giaTriDonToiThieu ?? 0);
      if (!Number.isFinite(nguong) || nguong <= 0) {
        throw new BadRequestException({
          maLoi: 'DU_LIEU_KHONG_HOP_LE',
          thongDiep: 'Vui lòng nhập giá trị đơn tối thiểu lớn hơn 0đ',
        });
      }
      giaTriDonToiThieu = BigInt(Math.round(nguong));
    }

    return { donViGiam, loaiDieuKien, giaTriDonToiThieu };
  }

  /**
   * Danh sách khuyến mãi đang hiệu lực (chỉ đọc) dành cho nhân viên & quản lý tại POS
   */
  async layKhuyenMaiChoPos(
    chiNhanhId: string,
    thamSo?: { search?: string; loai?: string },
  ): Promise<KhuyenMaiPosXem[]> {
    const now = new Date();
    const dauNgay = new Date(now);
    dauNgay.setHours(0, 0, 0, 0);

    const where: any = {
      chi_nhanh_id: chiNhanhId,
      da_xoa_luc: null,
      da_xoa_vinh_vien_luc: null,
      trang_thai: 'HIEU_LUC',
      ngay_bd: { lte: now },
      ngay_kt: { gte: dauNgay },
    };

    if (thamSo?.loai && thamSo.loai !== 'TAT_CA') {
      where.loai = thamSo.loai;
    }

    const danhSach = await this.prisma.khuyenMai.findMany({
      where,
      include: {
        nhom_hang: {
          select: { id: true, ten_nhom: true, ma_nhom: true, hinh_anh_mac_dinh: true },
        },
        hang_hoa: {
          select: {
            id: true,
            ten_hang: true,
            ma_hang: true,
            hinh_anh: true,
            nhom_hang: {
              select: { ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
            },
          },
        },
        lo_hang: { select: { id: true, ma_lo: true, han_su_dung: true } },
      },
      orderBy: [{ loai: 'asc' }, { ngay_kt: 'asc' }],
    });

    const q = this.boDau(thamSo?.search || '');

    return danhSach
      .filter((km) => {
        const kt = new Date(km.ngay_kt);
        if (
          kt.getHours() === 0 &&
          kt.getMinutes() === 0 &&
          kt.getSeconds() === 0 &&
          kt.getMilliseconds() === 0
        ) {
          kt.setHours(23, 59, 59, 999);
        }
        if (kt.getTime() < now.getTime()) return false;
        if (!q) return true;
        const nguonTim = [
          km.ma_km,
          km.ten_km,
          km.hang_hoa?.ten_hang || '',
          km.hang_hoa?.ma_hang || '',
          km.nhom_hang?.ten_nhom || '',
        ]
          .map((s) => this.boDau(s))
          .join(' ');
        return nguonTim.includes(q);
      })
      .map((km) => {
        const phamVi: KhuyenMaiPosXem['phamVi'] = km.ap_dung_theo_lo
          ? 'THEO_LO'
          : km.hang_hoa_id
            ? 'THEO_SAN_PHAM'
            : km.nhom_hang_id
              ? 'THEO_NHOM'
              : 'TOAN_CUA_HANG';
        return {
          id: km.id,
          maKm: km.ma_km,
          tenKm: km.ten_km,
          loai: km.loai as KhuyenMaiPosXem['loai'],
          donViGiam: km.don_vi_giam as KhuyenMaiPosXem['donViGiam'],
          mucGiam: Number(km.muc_giam),
          mucGiamToiDa: km.muc_giam_toi_da !== null ? Number(km.muc_giam_toi_da) : null,
          loaiDieuKien: km.loai_dieu_kien as KhuyenMaiPosXem['loaiDieuKien'],
          giaTriDonToiThieu: Number(km.gia_tri_don_toi_thieu),
          ngayBd: km.ngay_bd.toISOString(),
          ngayKt: km.ngay_kt.toISOString(),
          phamVi,
          nhomHangId: km.nhom_hang_id,
          tenNhom: km.nhom_hang?.ten_nhom ?? null,
          hangHoaId: km.hang_hoa_id,
          tenHang: km.hang_hoa?.ten_hang ?? null,
          maHang: km.hang_hoa?.ma_hang ?? null,
          loHangId: km.lo_hang_id,
          maLo: km.lo_hang?.ma_lo ?? null,
          trangThai: km.trang_thai,
        };
      });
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
    const maKmChuan =
      dto.maKm && dto.maKm.trim()
        ? dto.maKm.trim()
        : await sinhMaTuDong(this.prisma.khuyenMai, 'ma_km', 'KM');

    const tonTai = await this.prisma.khuyenMai.findFirst({
      where: { ma_km: maKmChuan, da_xoa_vinh_vien_luc: null },
    });

    if (tonTai && tonTai.da_xoa_luc === null) {
      throw new ConflictException({
        maLoi: 'TRUNG_MA',
        thongDiep: `Mã chương trình khuyến mãi '${maKmChuan}' đã tồn tại`,
      });
    }

    const hopLe = this.chuanHoaVaKiemTraKhuyenMai({
      loai: dto.loai,
      donViGiam: dto.donViGiam,
      mucGiam: dto.mucGiam,
      loaiDieuKien: dto.loaiDieuKien,
      giaTriDonToiThieu: dto.giaTriDonToiThieu,
    });

    const km = await this.prisma.$transaction(async (tx) => {
      if (tonTai && tonTai.da_xoa_luc !== null) {
        const suffix = Date.now().toString(36);
        await tx.khuyenMai.update({
          where: { id: tonTai.id },
          data: { ma_km: `${tonTai.ma_km.slice(0, 30)}_DEL_${suffix}` },
        });
      }

      return tx.khuyenMai.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_km: maKmChuan,
          ten_km: dto.tenKm,
          loai: dto.loai,
          don_vi_giam: hopLe.donViGiam,
          muc_giam: dto.mucGiam,
          muc_giam_toi_da: dto.mucGiamToiDa
            ? BigInt(Math.round(dto.mucGiamToiDa))
            : null,
          loai_dieu_kien: hopLe.loaiDieuKien,
          gia_tri_don_toi_thieu: hopLe.giaTriDonToiThieu,
          nhom_hang_id: dto.nhomHangId || null,
          hang_hoa_id: dto.hangHoaId || null,
          lo_hang_id: dto.loHangId || null,
          ap_dung_theo_lo: dto.apDungTheoLo ?? false,
          ngay_bd: this.chuanHoaMocThoiGian(dto.ngayBd, false),
          ngay_kt: this.chuanHoaMocThoiGian(dto.ngayKt, true),
          trang_thai: 'HIEU_LUC',
          tao_boi: creatorName,
        },
      });
    });

    return {
      ...km,
      muc_giam: Number(km.muc_giam),
      muc_giam_toi_da: km.muc_giam_toi_da ? Number(km.muc_giam_toi_da) : null,
      gia_tri_don_toi_thieu: Number(km.gia_tri_don_toi_thieu),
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

    const canKiemTraGiaTri =
      dto.loai !== undefined ||
      dto.donViGiam !== undefined ||
      dto.mucGiam !== undefined ||
      dto.loaiDieuKien !== undefined ||
      dto.giaTriDonToiThieu !== undefined;

    const hopLe = canKiemTraGiaTri
      ? this.chuanHoaVaKiemTraKhuyenMai({
          loai: dto.loai ?? km.loai,
          donViGiam: dto.donViGiam ?? km.don_vi_giam,
          mucGiam: dto.mucGiam ?? Number(km.muc_giam),
          loaiDieuKien: dto.loaiDieuKien ?? km.loai_dieu_kien,
          giaTriDonToiThieu:
            dto.giaTriDonToiThieu !== undefined
              ? dto.giaTriDonToiThieu
              : Number(km.gia_tri_don_toi_thieu),
        })
      : null;

    const updated = await this.prisma.khuyenMai.update({
      where: { id },
      data: {
        ten_km: dto.tenKm,
        loai: dto.loai,
        don_vi_giam: hopLe ? hopLe.donViGiam : undefined,
        muc_giam: dto.mucGiam !== undefined ? dto.mucGiam : undefined,
        muc_giam_toi_da:
          dto.mucGiamToiDa !== undefined
            ? dto.mucGiamToiDa
              ? BigInt(Math.round(dto.mucGiamToiDa))
              : null
            : undefined,
        loai_dieu_kien: hopLe ? hopLe.loaiDieuKien : undefined,
        gia_tri_don_toi_thieu: hopLe ? hopLe.giaTriDonToiThieu : undefined,
        nhom_hang_id: dto.nhomHangId !== undefined ? dto.nhomHangId || null : undefined,
        hang_hoa_id: dto.hangHoaId !== undefined ? dto.hangHoaId || null : undefined,
        lo_hang_id: dto.loHangId !== undefined ? dto.loHangId || null : undefined,
        ap_dung_theo_lo: dto.apDungTheoLo,
        ngay_bd: dto.ngayBd ? this.chuanHoaMocThoiGian(dto.ngayBd, false) : undefined,
        ngay_kt: dto.ngayKt ? this.chuanHoaMocThoiGian(dto.ngayKt, true) : undefined,
        trang_thai: dto.trangThai,
      },
    });

    return {
      ...updated,
      muc_giam: Number(updated.muc_giam),
      muc_giam_toi_da: updated.muc_giam_toi_da ? Number(updated.muc_giam_toi_da) : null,
      gia_tri_don_toi_thieu: Number(updated.gia_tri_don_toi_thieu),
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
