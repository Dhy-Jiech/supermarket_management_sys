import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class CauHinhService {
  constructor(private prisma: PrismaService) {}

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
}

