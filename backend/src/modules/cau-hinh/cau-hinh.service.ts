import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { DinhViBanDoService } from '../../common/services/dinh-vi-ban-do.service';
import type { CapNhatCauHinhVanChuyenDto } from './dto/cau-hinh.dto';

@Injectable()
export class CauHinhService {
  constructor(
    private prisma: PrismaService,
    private dinhViBanDo: DinhViBanDoService,
  ) {}

  async layDanhSach(chiNhanhId: string) {
    return this.prisma.cauHinh.findMany({
      where: { chi_nhanh_id: chiNhanhId },
      orderBy: [{ nhom: 'asc' }, { ten_tham_so: 'asc' }],
    });
  }

  async layChiTiet(chiNhanhId: string, tenThamSo: string) {
    const cauHinh = await this.prisma.cauHinh.findUnique({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: tenThamSo,
        },
      },
    });

    if (!cauHinh) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: `Không tìm thấy tham số cấu hình: ${tenThamSo}`,
      });
    }

    return cauHinh;
  }

  async capNhat(chiNhanhId: string, tenThamSo: string, giaTri: string) {
    await this.layChiTiet(chiNhanhId, tenThamSo);

    return this.prisma.cauHinh.update({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: tenThamSo,
        },
      },
      data: {
        gia_tri: giaTri,
      },
    });
  }

  async dinhViDiaChiCuaHang(diaChi: string) {
    const kq = await this.dinhViBanDo.timToaDoTuDiaChi(diaChi);
    if (!kq) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY_TOA_DO',
        thongDiep:
          'Không tìm thấy tọa độ trên bản đồ OpenStreetMap cho địa chỉ này. Vui lòng ghi rõ tên đường, phường/xã, quận/huyện hoặc nhập tay vĩ độ/kinh độ.',
      });
    }
    return kq;
  }

  async capNhatCauHinhVanChuyen(
    chiNhanhId: string,
    dto: CapNhatCauHinhVanChuyenDto,
    taoBoi = 'QUAN_LY',
  ) {
    const diaChiSach = dto.diaChiCuaHang.trim();
    const mucCanLuu = [
      {
        nhom: 'CUA_HANG',
        ten: 'dia_chi_cua_hang',
        giaTri: diaChiSach,
        kieu: 'STRING',
        moTa: 'Địa chỉ cửa hàng dùng tính phí vận chuyển theo khoảng cách',
      },
      {
        nhom: 'CUA_HANG',
        ten: 'vi_do_cua_hang',
        giaTri: String(dto.viDoCuaHang),
        kieu: 'NUMBER',
        moTa: 'Vĩ độ (lat) vị trí cửa hàng',
      },
      {
        nhom: 'CUA_HANG',
        ten: 'kinh_do_cua_hang',
        giaTri: String(dto.kinhDoCuaHang),
        kieu: 'NUMBER',
        moTa: 'Kinh độ (lng) vị trí cửa hàng',
      },
      {
        nhom: 'ONLINE',
        ten: 'phi_ship_co_ban',
        giaTri: String(dto.phiShipCoBan),
        kieu: 'NUMBER',
        moTa: 'Phí vận chuyển cơ bản cho quãng đường mở đầu (VND)',
      },
      {
        nhom: 'ONLINE',
        ten: 'km_co_ban',
        giaTri: String(dto.kmCoBan),
        kieu: 'NUMBER',
        moTa: 'Số km mở đầu đã bao gồm trong phí cơ bản (km)',
      },
      {
        nhom: 'ONLINE',
        ten: 'don_gia_moi_km',
        giaTri: String(dto.donGiaMoiKm),
        kieu: 'NUMBER',
        moTa: 'Đơn giá phụ phí cho mỗi km tiếp theo (VND/km)',
      },
      {
        nhom: 'ONLINE',
        ten: 'ban_kinh_toi_da_km',
        giaTri: String(dto.banKinhToiDaKm),
        kieu: 'NUMBER',
        moTa: 'Bán kính giao hàng tối đa tính từ cửa hàng (km)',
      },
      {
        nhom: 'ONLINE',
        ten: 'nguong_mien_phi_ship',
        giaTri: String(dto.nguongMienPhiShip),
        kieu: 'NUMBER',
        moTa: 'Giá trị đơn tối thiểu được miễn phí vận chuyển (VND, 0 = tắt)',
      },
      // Đồng bộ tương thích ngược với 3 khóa cấu hình cũ của Storefront
      {
        nhom: 'CUA_HANG',
        ten: 'cua_hang.dia_chi',
        giaTri: diaChiSach,
        kieu: 'STRING',
        moTa: 'Địa chỉ cửa hàng hiển thị trên Website',
      },
      {
        nhom: 'ONLINE',
        ten: 'online.phi_giao_hang',
        giaTri: String(dto.phiShipCoBan),
        kieu: 'NUMBER',
        moTa: 'Phí giao hàng tận nơi mặc định cho đơn online (VND)',
      },
      {
        nhom: 'ONLINE',
        ten: 'online.mien_phi_giao_tu',
        giaTri: String(dto.nguongMienPhiShip),
        kieu: 'NUMBER',
        moTa: 'Mức tạm tính tối thiểu được miễn phí giao hàng tận nơi (VND)',
      },
    ];

    await this.prisma.$transaction(async (tx) => {
      for (const item of mucCanLuu) {
        await tx.cauHinh.upsert({
          where: {
            chi_nhanh_id_ten_tham_so: {
              chi_nhanh_id: chiNhanhId,
              ten_tham_so: item.ten,
            },
          },
          update: {
            gia_tri: item.giaTri,
            mo_ta: item.moTa,
          },
          create: {
            chi_nhanh_id: chiNhanhId,
            nhom: item.nhom,
            ten_tham_so: item.ten,
            gia_tri: item.giaTri,
            kieu: item.kieu,
            mo_ta: item.moTa,
            tao_boi: taoBoi,
          },
        });
      }
    });

    return {
      diaChiCuaHang: diaChiSach,
      viDoCuaHang: dto.viDoCuaHang,
      kinhDoCuaHang: dto.kinhDoCuaHang,
      phiShipCoBan: dto.phiShipCoBan,
      kmCoBan: dto.kmCoBan,
      donGiaMoiKm: dto.donGiaMoiKm,
      banKinhToiDaKm: dto.banKinhToiDaKm,
      nguongMienPhiShip: dto.nguongMienPhiShip,
    };
  }
}
