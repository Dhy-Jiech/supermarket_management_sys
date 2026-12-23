import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  TrangThaiDanhGia,
  TrangThaiDonHangOnline,
} from '@prisma/client';
import type {
  DanhGiaSanPhamQuanTriView,
  DanhGiaSanPhamView,
  KetQuaDanhGiaSanPhamStorefront,
  KetQuaDanhSachDanhGiaQuanTri,
  KetQuaKiemTraDuDieuKienDanhGia,
  PhanBoSaoDanhGia,
} from '@sieuthi/shared';
import { PrismaService } from '../../common/prisma/prisma.service';
import { chuanHoaSoDienThoaiVn } from './ban-hang-online.service';
import {
  TaoDanhGiaSanPhamDto,
  TruyVanDanhGiaSanPhamDto,
} from './dto/danh-gia-san-pham.dto';

export const THONG_DIEP_CHUA_MUA_DANH_GIA =
  'Chỉ khách hàng đã mua và hoàn thành đơn hàng mới có thể đánh giá sản phẩm này.';

export const THONG_DIEP_DA_DANH_GIA =
  'Bạn đã đánh giá sản phẩm này cho đơn hàng này rồi.';

/**
 * Ẩn một phần số điện thoại để bảo vệ quyền riêng tư khi hiển thị công khai (vd: 0987654321 -> 098***321).
 */
export function cheSoDienThoai(sdtRaw: string | null | undefined): string {
  const sdt = (sdtRaw || '').trim();
  if (sdt.length <= 6) {
    return sdt.length <= 2 ? '***' : `${sdt.slice(0, 1)}***${sdt.slice(-1)}`;
  }
  return `${sdt.slice(0, 3)}***${sdt.slice(-3)}`;
}

function lamTronDiemTrungBinh(giaTri: number | null | undefined): number | null {
  if (giaTri === null || giaTri === undefined || !Number.isFinite(giaTri)) {
    return null;
  }
  return Math.round(giaTri * 10) / 10;
}

@Injectable()
export class DanhGiaSanPhamService {
  constructor(private readonly prisma: PrismaService) {}

  private async layChiNhanhStorefront(maChiNhanh?: string) {
    const cn = maChiNhanh?.trim()
      ? await this.prisma.chiNhanh.findUnique({ where: { ma: maChiNhanh.trim() } })
      : await this.prisma.chiNhanh.findFirst({ orderBy: { tao_luc: 'asc' } });

    if (!cn) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy chi nhánh hoạt động của hệ thống',
      });
    }
    return cn;
  }

  private mapSangViewCongKhai(row: any): DanhGiaSanPhamView {
    const tenKhach =
      row.don_hang_online?.ho_ten_nguoi_nhan ||
      row.khach_hang?.ho_ten ||
      'Khách hàng KeyMart';
    const sdt =
      row.don_hang_online?.so_dien_thoai || row.khach_hang?.so_dien_thoai || '';

    return {
      id: row.id,
      donHangOnlineId: row.don_hang_online_id,
      maDon: row.don_hang_online?.ma_don || '',
      hangHoaId: row.hang_hoa_id,
      soSao: row.so_sao,
      noiDung: row.noi_dung ?? null,
      tenKhachHang: tenKhach,
      soDienThoaiAn: cheSoDienThoai(sdt),
      daMuaHang: true,
      phanHoiCuaHang: row.phan_hoi_cua_hang ?? null,
      phanHoiLuc: row.phan_hoi_luc ? row.phan_hoi_luc.toISOString() : null,
      taoLuc: row.tao_luc.toISOString(),
    };
  }

  private mapSangViewQuanTri(row: any): DanhGiaSanPhamQuanTriView {
    const viewCoBan = this.mapSangViewCongKhai(row);
    return {
      ...viewCoBan,
      tenHang: row.hang_hoa?.ten_hang || '',
      maHang: row.hang_hoa?.ma_hang || '',
      hinhAnh: row.hang_hoa?.hinh_anh ?? null,
      hinhAnhMacDinhNhom: row.hang_hoa?.nhom_hang?.hinh_anh_mac_dinh ?? null,
      maNhom: row.hang_hoa?.nhom_hang?.ma_nhom || '',
      tenNhom: row.hang_hoa?.nhom_hang?.ten_nhom || '',
      soDienThoai:
        row.don_hang_online?.so_dien_thoai || row.khach_hang?.so_dien_thoai || '',
      trangThai: row.trang_thai,
      tenNguoiPhanHoi: row.nguoi_phan_hoi?.ho_ten ?? null,
    };
  }

  async layDanhGiaSanPhamStorefront(
    hangHoaId: string,
    query: TruyVanDanhGiaSanPhamDto,
    maChiNhanh?: string,
  ): Promise<KetQuaDanhGiaSanPhamStorefront> {
    const cn = await this.layChiNhanhStorefront(maChiNhanh);

    const hangHoa = await this.prisma.hangHoa.findFirst({
      where: {
        id: hangHoaId,
        chi_nhanh_id: cn.id,
        da_xoa_luc: null,
        da_xoa_vinh_vien_luc: null,
      },
      select: { id: true },
    });
    if (!hangHoa) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy sản phẩm',
      });
    }

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
    const whereCongKhai: Prisma.DanhGiaSanPhamWhereInput = {
      chi_nhanh_id: cn.id,
      hang_hoa_id: hangHoaId,
      trang_thai: TrangThaiDanhGia.HIEN_THI,
    };
    const whereLoc: Prisma.DanhGiaSanPhamWhereInput = {
      ...whereCongKhai,
      ...(query.soSao ? { so_sao: Number(query.soSao) } : {}),
    };

    const [nhomSao, total, items] = await Promise.all([
      this.prisma.danhGiaSanPham.groupBy({
        by: ['so_sao'],
        where: whereCongKhai,
        _count: { _all: true },
      }),
      this.prisma.danhGiaSanPham.count({ where: whereLoc }),
      this.prisma.danhGiaSanPham.findMany({
        where: whereLoc,
        include: {
          don_hang_online: {
            select: { ma_don: true, ho_ten_nguoi_nhan: true, so_dien_thoai: true },
          },
          khach_hang: {
            select: { ho_ten: true, so_dien_thoai: true },
          },
        },
        orderBy: { tao_luc: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const phanBoSao: PhanBoSaoDanhGia = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let tongLuot = 0;
    let tongSao = 0;
    for (const dong of nhomSao) {
      const sao = Number(dong.so_sao) as 1 | 2 | 3 | 4 | 5;
      const soLuong = Number(dong._count._all || 0);
      if (sao >= 1 && sao <= 5) {
        phanBoSao[sao] = soLuong;
        tongLuot += soLuong;
        tongSao += sao * soLuong;
      }
    }

    const diemTrungBinh =
      tongLuot > 0 ? lamTronDiemTrungBinh(tongSao / tongLuot) : null;

    return {
      diemTrungBinh,
      tongLuot,
      phanBoSao,
      items: items.map((r) => this.mapSangViewCongKhai(r)),
      total,
      page,
      limit,
    };
  }

  async kiemTraDuDieuKienDanhGia(
    hangHoaId: string,
    soDienThoaiRaw?: string,
    maChiNhanh?: string,
  ): Promise<KetQuaKiemTraDuDieuKienDanhGia> {
    if (!hangHoaId?.trim()) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Thiếu hangHoaId để kiểm tra điều kiện đánh giá',
      });
    }

    const sdtChuan = chuanHoaSoDienThoaiVn(soDienThoaiRaw || '');
    if (!sdtChuan || sdtChuan.length < 9) {
      return { duDieuKien: false, danhSachDon: [] };
    }

    const cn = await this.layChiNhanhStorefront(maChiNhanh);
    const cacDon = await this.prisma.donHangOnline.findMany({
      where: {
        chi_nhanh_id: cn.id,
        trang_thai: TrangThaiDonHangOnline.HOAN_THANH,
        so_dien_thoai: sdtChuan,
        chi_tiets: {
          some: { hang_hoa_id: hangHoaId },
        },
        danh_gia_san_phams: {
          none: { hang_hoa_id: hangHoaId },
        },
      },
      select: {
        id: true,
        ma_don: true,
        hoan_thanh_luc: true,
      },
      orderBy: { hoan_thanh_luc: 'desc' },
    });

    const danhSachDon = cacDon.map((d) => ({
      donHangOnlineId: d.id,
      maDon: d.ma_don,
      hoanThanhLuc: d.hoan_thanh_luc ? d.hoan_thanh_luc.toISOString() : null,
    }));

    return {
      duDieuKien: danhSachDon.length > 0,
      danhSachDon,
    };
  }

  async taoDanhGiaSanPham(
    dto: TaoDanhGiaSanPhamDto,
    maChiNhanh?: string,
  ): Promise<DanhGiaSanPhamView> {
    const noiDungSach =
      typeof dto.noiDung === 'string' ? dto.noiDung.trim() : '';
    if (noiDungSach.length > 0 && noiDungSach.length < 5) {
      throw new BadRequestException({
        maLoi: 'NOI_DUNG_QUA_NGAN',
        thongDiep:
          'Nội dung nhận xét phải có ít nhất 5 ký tự (hoặc để trống nếu chỉ đánh giá số sao).',
      });
    }
    if (noiDungSach.length > 1000) {
      throw new BadRequestException({
        maLoi: 'NOI_DUNG_QUA_DAI',
        thongDiep: 'Nội dung nhận xét tối đa 1.000 ký tự.',
      });
    }

    const cn = await this.layChiNhanhStorefront(maChiNhanh);
    const sdtChuan = chuanHoaSoDienThoaiVn(dto.soDienThoai);

    const donHang = await this.prisma.donHangOnline.findFirst({
      where: {
        id: dto.donHangOnlineId,
        chi_nhanh_id: cn.id,
      },
      include: {
        chi_tiets: { select: { hang_hoa_id: true } },
        khach_hang: { select: { id: true, ho_ten: true, so_dien_thoai: true } },
      },
    });

    // Kiểm tra nghiêm ngặt phía server: đúng đơn, đúng SĐT khách, đơn HOAN_THANH và có chứa sản phẩm
    const dungSoDienThoai =
      Boolean(donHang) &&
      Boolean(sdtChuan) &&
      chuanHoaSoDienThoaiVn(donHang!.so_dien_thoai) === sdtChuan;
    const daHoanThanh =
      Boolean(donHang) &&
      donHang!.trang_thai === TrangThaiDonHangOnline.HOAN_THANH;
    const coChuaSanPham =
      Boolean(donHang) &&
      donHang!.chi_tiets.some((ct) => ct.hang_hoa_id === dto.hangHoaId);

    if (!donHang || !dungSoDienThoai || !daHoanThanh || !coChuaSanPham) {
      throw new ForbiddenException({
        maLoi: 'KHONG_DU_DIEU_KIEN_DANH_GIA',
        thongDiep: THONG_DIEP_CHUA_MUA_DANH_GIA,
      });
    }

    // Kiểm tra đã đánh giá cặp (don_hang_online_id, hang_hoa_id) chưa
    const daTonTai = await this.prisma.danhGiaSanPham.findUnique({
      where: {
        don_hang_online_id_hang_hoa_id: {
          don_hang_online_id: dto.donHangOnlineId,
          hang_hoa_id: dto.hangHoaId,
        },
      },
      select: { id: true },
    });

    if (daTonTai) {
      throw new ConflictException({
        maLoi: 'DA_DANH_GIA',
        thongDiep: THONG_DIEP_DA_DANH_GIA,
      });
    }

    let khachHangId = donHang.khach_hang_id;
    if (!khachHangId) {
      let kh = await this.prisma.khachHang.findFirst({
        where: {
          chi_nhanh_id: cn.id,
          so_dien_thoai: sdtChuan,
          da_xoa_luc: null,
        },
        select: { id: true },
      });
      if (!kh) {
        kh = await this.prisma.khachHang.create({
          data: {
            chi_nhanh_id: cn.id,
            ma_kh: `KH-ONL-${Date.now().toString().slice(-6)}`,
            so_dien_thoai: sdtChuan,
            ho_ten: donHang.ho_ten_nguoi_nhan,
            tao_boi: 'STOREFRONT_REVIEW',
          },
          select: { id: true },
        });
      }
      khachHangId = kh.id;
    }

    try {
      const moi = await this.prisma.danhGiaSanPham.create({
        data: {
          chi_nhanh_id: cn.id,
          don_hang_online_id: donHang.id,
          hang_hoa_id: dto.hangHoaId,
          khach_hang_id: khachHangId,
          so_sao: Number(dto.soSao),
          noi_dung: noiDungSach.length > 0 ? noiDungSach : null,
          trang_thai: TrangThaiDanhGia.HIEN_THI,
          tao_boi: sdtChuan,
        },
        include: {
          don_hang_online: {
            select: { ma_don: true, ho_ten_nguoi_nhan: true, so_dien_thoai: true },
          },
          khach_hang: {
            select: { ho_ten: true, so_dien_thoai: true },
          },
        },
      });
      return this.mapSangViewCongKhai(moi);
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw new ConflictException({
          maLoi: 'DA_DANH_GIA',
          thongDiep: THONG_DIEP_DA_DANH_GIA,
        });
      }
      throw err;
    }
  }

  async layDanhSachDanhGiaQuanTri(
    chiNhanhId: string,
    thamSo: {
      trangThai?: string;
      soSao?: number;
      chuaPhanHoi?: boolean;
      tuKhoa?: string;
      page?: number;
      limit?: number;
    },
  ): Promise<KetQuaDanhSachDanhGiaQuanTri> {
    const page = Math.max(1, Number(thamSo.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(thamSo.limit) || 15));

    const where: Prisma.DanhGiaSanPhamWhereInput = {
      chi_nhanh_id: chiNhanhId,
    };

    if (
      thamSo.trangThai === TrangThaiDanhGia.HIEN_THI ||
      thamSo.trangThai === TrangThaiDanhGia.DA_AN
    ) {
      where.trang_thai = thamSo.trangThai;
    }

    if (
      thamSo.soSao !== undefined &&
      Number.isInteger(thamSo.soSao) &&
      thamSo.soSao >= 1 &&
      thamSo.soSao <= 5
    ) {
      where.so_sao = thamSo.soSao;
    }

    if (thamSo.chuaPhanHoi) {
      where.phan_hoi_cua_hang = null;
    }

    const tuKhoa = thamSo.tuKhoa?.trim();
    if (tuKhoa) {
      where.OR = [
        { noi_dung: { contains: tuKhoa, mode: 'insensitive' } },
        { hang_hoa: { ten_hang: { contains: tuKhoa, mode: 'insensitive' } } },
        { hang_hoa: { ma_hang: { contains: tuKhoa, mode: 'insensitive' } } },
        { don_hang_online: { ma_don: { contains: tuKhoa, mode: 'insensitive' } } },
        { don_hang_online: { so_dien_thoai: { contains: tuKhoa, mode: 'insensitive' } } },
        { don_hang_online: { ho_ten_nguoi_nhan: { contains: tuKhoa, mode: 'insensitive' } } },
      ];
    }

    const [items, total, tongDanhGia, chuaPhanHoi, daAn, thongKeSaoHienThi] =
      await Promise.all([
        this.prisma.danhGiaSanPham.findMany({
          where,
          include: {
            hang_hoa: {
              select: {
                ma_hang: true,
                ten_hang: true,
                hinh_anh: true,
                nhom_hang: {
                  select: {
                    ma_nhom: true,
                    ten_nhom: true,
                    hinh_anh_mac_dinh: true,
                  },
                },
              },
            },
            don_hang_online: {
              select: {
                ma_don: true,
                ho_ten_nguoi_nhan: true,
                so_dien_thoai: true,
              },
            },
            khach_hang: {
              select: { ho_ten: true, so_dien_thoai: true },
            },
            nguoi_phan_hoi: {
              select: { ho_ten: true },
            },
          },
          orderBy: { tao_luc: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.danhGiaSanPham.count({ where }),
        this.prisma.danhGiaSanPham.count({ where: { chi_nhanh_id: chiNhanhId } }),
        this.prisma.danhGiaSanPham.count({
          where: { chi_nhanh_id: chiNhanhId, phan_hoi_cua_hang: null },
        }),
        this.prisma.danhGiaSanPham.count({
          where: { chi_nhanh_id: chiNhanhId, trang_thai: TrangThaiDanhGia.DA_AN },
        }),
        this.prisma.danhGiaSanPham.aggregate({
          where: {
            chi_nhanh_id: chiNhanhId,
            trang_thai: TrangThaiDanhGia.HIEN_THI,
          },
          _avg: { so_sao: true },
        }),
      ]);

    return {
      items: items.map((r) => this.mapSangViewQuanTri(r)),
      total,
      page,
      limit,
      thongKe: {
        tongDanhGia,
        chuaPhanHoi,
        daAn,
        diemTrungBinh: lamTronDiemTrungBinh(thongKeSaoHienThi._avg.so_sao),
      },
    };
  }

  async capNhatTrangThaiDanhGia(
    chiNhanhId: string,
    id: string,
    trangThai: TrangThaiDanhGia,
  ): Promise<DanhGiaSanPhamQuanTriView> {
    const hienTai = await this.prisma.danhGiaSanPham.findFirst({
      where: { id, chi_nhanh_id: chiNhanhId },
      select: { id: true },
    });
    if (!hienTai) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy đánh giá sản phẩm',
      });
    }

    const capNhat = await this.prisma.danhGiaSanPham.update({
      where: { id },
      data: {
        trang_thai: trangThai,
        phien_ban: { increment: 1 },
      },
      include: {
        hang_hoa: {
          select: {
            ma_hang: true,
            ten_hang: true,
            hinh_anh: true,
            nhom_hang: {
              select: { ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
            },
          },
        },
        don_hang_online: {
          select: { ma_don: true, ho_ten_nguoi_nhan: true, so_dien_thoai: true },
        },
        khach_hang: { select: { ho_ten: true, so_dien_thoai: true } },
        nguoi_phan_hoi: { select: { ho_ten: true } },
      },
    });
    return this.mapSangViewQuanTri(capNhat);
  }

  async phanHoiDanhGia(
    chiNhanhId: string,
    taiKhoanId: string,
    id: string,
    phanHoiCuaHang: string,
  ): Promise<DanhGiaSanPhamQuanTriView> {
    const noiDung = phanHoiCuaHang.trim();
    if (noiDung.length < 2) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Nội dung phản hồi tối thiểu 2 ký tự.',
      });
    }

    const hienTai = await this.prisma.danhGiaSanPham.findFirst({
      where: { id, chi_nhanh_id: chiNhanhId },
      select: { id: true },
    });
    if (!hienTai) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy đánh giá sản phẩm',
      });
    }

    const capNhat = await this.prisma.danhGiaSanPham.update({
      where: { id },
      data: {
        phan_hoi_cua_hang: noiDung,
        phan_hoi_luc: new Date(),
        nguoi_phan_hoi_id: taiKhoanId,
        phien_ban: { increment: 1 },
      },
      include: {
        hang_hoa: {
          select: {
            ma_hang: true,
            ten_hang: true,
            hinh_anh: true,
            nhom_hang: {
              select: { ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
            },
          },
        },
        don_hang_online: {
          select: { ma_don: true, ho_ten_nguoi_nhan: true, so_dien_thoai: true },
        },
        khach_hang: { select: { ho_ten: true, so_dien_thoai: true } },
        nguoi_phan_hoi: { select: { ho_ten: true } },
      },
    });
    return this.mapSangViewQuanTri(capNhat);
  }
}

