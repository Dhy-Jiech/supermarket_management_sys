import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  TaoNhomHangDto,
  CapNhatNhomHangDto,
  TaoHangHoaDto,
  CapNhatHangHoaDto,
  DoiGiaDonViDto,
  XacNhanNhapExcelDto,
} from './dto/danh-muc.dto';
import { LoaiHang, Prisma, TrangThaiLo } from '@prisma/client';
import type {
  KetQuaTraCuuHangHoaPos,
  NhomHangPosTraCuu,
  SanPhamPosTraCuu,
  TrangThaiTonPos,
} from '@sieuthi/shared';
import * as XLSX from 'xlsx';
import {
  khoiPhucBanGhi,
  xoaMemBanGhi,
  xoaVinhVienBanGhi,
} from '../../common/utils/xoa-mem.util';
import { sinhMaTuDong } from '../../common/utils/sinh-ma.util';
import {
  chuanHoaTruongUrlAnh,
  donFileAnhNoiBoKhongConDung,
  kiemTraVaLuuFileAnh,
} from '../../common/utils/upload-anh.util';

const DANH_MUC_MO_RONG_MOCK: Record<
  string,
  { tenHang: string; tenNhom?: string; donVi?: string; giaBan?: number }
> = {
  '8934567890123': {
    tenHang: 'Mì Hảo Hảo tôm chua cay 75g',
    tenNhom: 'Mì & Thực phẩm ăn liền',
    donVi: 'Gói',
    giaBan: 4500,
  },
  '8934567890124': {
    tenHang: "Snack khoai tây O'Star vị kim chi 63g",
    tenNhom: 'Bánh kẹo & Ăn vặt',
    donVi: 'Gói',
    giaBan: 12000,
  },
  '8935001701123': {
    tenHang: 'Bánh mì sandwich Kinh Đô 250g',
    tenNhom: 'Bánh tươi',
    donVi: 'Gói',
    giaBan: 18000,
  },
  '8936036010019': {
    tenHang: 'Nước mắm Nam Ngư Đệ Nhị 900ml',
    tenNhom: 'Gia vị & Dầu ăn',
    donVi: 'Chai',
    giaBan: 24000,
  },
  '8934822001111': {
    tenHang: 'Trà xanh không độ 455ml',
    tenNhom: 'Đồ uống giải khát',
    donVi: 'Chai',
    giaBan: 10000,
  },
};

export function boDauTiengViet(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

@Injectable()
export class DanhMucService {
  constructor(private prisma: PrismaService) {}

  uploadAnhSanPham(
    file: Express.Multer.File | undefined,
    loaiThuMuc: 'products' | 'categories' = 'products',
  ) {
    return kiemTraVaLuuFileAnh(file, loaiThuMuc);
  }

  // ============================================================================
  // 1. NHÓM HÀNG (FR-DM-01)
  // ============================================================================
  async layDanhSachNhom(chiNhanhId: string, chiLayDaXoa = false) {
    return this.prisma.nhomHang.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        da_xoa_luc: chiLayDaXoa ? { not: null } : null,
        da_xoa_vinh_vien_luc: null,
      },
      include: {
        _count: {
          select: {
            hang_hoas: {
              where: { da_xoa_vinh_vien_luc: null },
            },
          },
        },
      },
      orderBy: chiLayDaXoa ? { da_xoa_luc: 'desc' } : { ma_nhom: 'asc' },
    });
  }

  async xoaMemNhom(chiNhanhId: string, id: string) {
    const kq = await xoaMemBanGhi(this.prisma.nhomHang, chiNhanhId, id, 'Nhóm hàng');
    await this.prisma.hangHoa.updateMany({
      where: { nhom_hang_id: id },
      data: { cap_nhat_luc: new Date() },
    });
    return kq;
  }

  async khoiPhucNhom(chiNhanhId: string, id: string) {
    const kq = await khoiPhucBanGhi(this.prisma.nhomHang, chiNhanhId, id, 'Nhóm hàng');
    await this.prisma.hangHoa.updateMany({
      where: { nhom_hang_id: id },
      data: { cap_nhat_luc: new Date() },
    });
    return kq;
  }

  async xoaVinhVienNhom(chiNhanhId: string, id: string) {
    const conHangDangBan = await this.prisma.hangHoa.count({
      where: {
        chi_nhanh_id: chiNhanhId,
        nhom_hang_id: id,
        da_xoa_luc: null,
        da_xoa_vinh_vien_luc: null,
      },
    });
    if (conHangDangBan > 0) {
      throw new ConflictException({
        maLoi: 'DANG_DUOC_SU_DUNG',
        thongDiep: `Nhóm hàng vẫn còn ${conHangDangBan} sản phẩm đang hoạt động. Vui lòng xóa hoặc chuyển nhóm các sản phẩm đó trước.`,
      });
    }
    return xoaVinhVienBanGhi(this.prisma.nhomHang, chiNhanhId, id, 'Nhóm hàng');
  }

  async taoNhom(chiNhanhId: string, creatorName: string, dto: TaoNhomHangDto) {
    const maNhomChuan =
      dto.maNhom && dto.maNhom.trim()
        ? dto.maNhom.trim()
        : await sinhMaTuDong(this.prisma.nhomHang, 'ma_nhom', 'DM');

    const tonTai = await this.prisma.nhomHang.findFirst({
      where: { ma_nhom: maNhomChuan, da_xoa_vinh_vien_luc: null },
    });

    if (tonTai && tonTai.da_xoa_luc === null) {
      throw new ConflictException({
        maLoi: 'TRUNG_MA',
        thongDiep: `Mã nhóm hàng '${maNhomChuan}' đã tồn tại trong chi nhánh`,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      if (tonTai && tonTai.da_xoa_luc !== null) {
        const suffix = Date.now().toString(36);
        await tx.nhomHang.update({
          where: { id: tonTai.id },
          data: { ma_nhom: `${tonTai.ma_nhom.slice(0, 30)}_DEL_${suffix}` },
        });
      }

      return tx.nhomHang.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_nhom: maNhomChuan,
          ten_nhom: dto.tenNhom,
          mo_ta: dto.moTa,
          hinh_anh_mac_dinh: chuanHoaTruongUrlAnh(dto.hinhAnhMacDinh) ?? null,
          bat_buoc_lo: dto.batBuocLo ?? false,
          bat_buoc_han_dung: dto.batBuocHanDung ?? false,
          kieu_kiem_ke: dto.kieuKiemKe,
          muc_canh_bao_1: dto.mucCanhBao1 ?? 7,
          muc_canh_bao_2: dto.mucCanhBao2 ?? 30,
          chu_ky_kiem_ke: dto.chuKyKiemKe ?? 30,
          tao_boi: creatorName,
        },
      });
    });
  }

  async capNhatNhom(id: string, dto: CapNhatNhomHangDto) {
    const tonTai = await this.prisma.nhomHang.findUnique({ where: { id } });
    if (!tonTai) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Nhóm hàng không tồn tại',
      });
    }

    const hinhAnhMacDinhMoi = chuanHoaTruongUrlAnh(dto.hinhAnhMacDinh);

    const updated = await this.prisma.$transaction(async (tx) => {
      const capNhat = await tx.nhomHang.update({
        where: { id },
        data: {
          ten_nhom: dto.tenNhom,
          mo_ta: dto.moTa,
          ...(hinhAnhMacDinhMoi !== undefined
            ? { hinh_anh_mac_dinh: hinhAnhMacDinhMoi }
            : {}),
          bat_buoc_lo: dto.batBuocLo,
          bat_buoc_han_dung: dto.batBuocHanDung,
          kieu_kiem_ke: dto.kieuKiemKe,
          muc_canh_bao_1: dto.mucCanhBao1,
          muc_canh_bao_2: dto.mucCanhBao2,
          trang_thai: dto.trangThai,
        },
      });

      if (
        (dto.trangThai && dto.trangThai !== tonTai.trang_thai) ||
        (hinhAnhMacDinhMoi !== undefined &&
          hinhAnhMacDinhMoi !== tonTai.hinh_anh_mac_dinh)
      ) {
        await tx.hangHoa.updateMany({
          where: { nhom_hang_id: id },
          data: { cap_nhat_luc: new Date() },
        });
      }

      return capNhat;
    });

    if (
      hinhAnhMacDinhMoi !== undefined &&
      tonTai.hinh_anh_mac_dinh &&
      tonTai.hinh_anh_mac_dinh !== hinhAnhMacDinhMoi
    ) {
      await donFileAnhNoiBoKhongConDung(this.prisma, tonTai.hinh_anh_mac_dinh);
    }

    return updated;
  }

  // ============================================================================
  // 2. HÀNG HÓA & ĐƠN VỊ QUY ĐỔI (FR-DM-02, FR-DM-03, FR-DM-05)
  // ============================================================================
  async layDanhSachHang(
    chiNhanhId: string,
    tuKhoa?: string,
    nhomHangId?: string,
    loaiHang?: LoaiHang,
    skip = 0,
    take = 50,
    chiLayDaXoa = false,
  ) {
    if (tuKhoa && tuKhoa.trim().length > 0 && !chiLayDaXoa) {
      const keyword = tuKhoa.trim();
      const keywordKhongDau = boDauTiengViet(keyword);

      // Truy vấn tìm kiếm không dấu với PostgreSQL unaccent (FR-DM-05)
      const hangHoas: any[] = await this.prisma.$queryRaw`
        SELECT h.id, h.ma_hang, h.ten_hang, h.ten_khong_dau, h.ma_vach, h.hinh_anh,
               h.hien_thi_online, h.loai_hang, h.don_vi_co_so,
               h.ton_toi_thieu, h.trang_thai, h.nhom_hang_id, n.ten_nhom as nhom_hang_ten,
               n.ma_nhom as nhom_hang_ma,
               n.hinh_anh_mac_dinh as nhom_hang_hinh_anh_mac_dinh,
               n.trang_thai as nhom_hang_trang_thai,
               COALESCE(SUM(l.so_luong_ton), 0) as tong_ton
        FROM hang_hoa h
        LEFT JOIN nhom_hang n ON h.nhom_hang_id = n.id
        LEFT JOIN lo_hang l ON h.id = l.hang_hoa_id AND l.trang_thai != 'HET_HAN'
        WHERE h.chi_nhanh_id = ${chiNhanhId}::uuid
          AND h.da_xoa_luc IS NULL
          AND h.da_xoa_vinh_vien_luc IS NULL
          AND (
            h.ten_khong_dau ILIKE ${'%' + keywordKhongDau + '%'}
            OR unaccent(h.ten_hang) ILIKE unaccent(${'%' + keyword + '%'})
            OR h.ma_hang ILIKE ${'%' + keyword + '%'}
            OR h.ma_vach ILIKE ${'%' + keyword + '%'}
            OR EXISTS (
              SELECT 1 FROM don_vi_quy_doi d 
              WHERE d.hang_hoa_id = h.id AND d.da_xoa_vinh_vien_luc IS NULL AND d.ma_vach ILIKE ${'%' + keyword + '%'}
            )
          )
        GROUP BY h.id, n.ten_nhom, n.ma_nhom, n.hinh_anh_mac_dinh, n.trang_thai
        ORDER BY h.ten_hang ASC, h.tao_luc DESC
        OFFSET ${skip}
        LIMIT ${take};
      `;

      const filteredHangHoas = hangHoas.filter((h) => {
        if (nhomHangId && h.nhom_hang_id !== nhomHangId) return false;
        if (loaiHang && h.loai_hang !== loaiHang) return false;
        return true;
      });

      const dsId = filteredHangHoas.map((h) => h.id as string);
      const tatCaDonVi =
        dsId.length > 0
          ? await this.prisma.donViQuyDoi.findMany({
              where: {
                hang_hoa_id: { in: dsId },
                da_xoa_vinh_vien_luc: null,
              },
              orderBy: [{ la_co_so: 'desc' }, { he_so_quy_doi: 'asc' }],
            })
          : [];

      const donViTheoHang = new Map<string, any[]>();
      for (const dv of tatCaDonVi) {
        const list = donViTheoHang.get(dv.hang_hoa_id) || [];
        list.push({
          ...dv,
          gia_ban: Number(dv.gia_ban),
          gia_nhap: Number(dv.gia_nhap),
          he_so_quy_doi: Number(dv.he_so_quy_doi),
        });
        donViTheoHang.set(dv.hang_hoa_id, list);
      }

      return filteredHangHoas.map((h) => ({
        ...h,
        hinhAnh: h.hinh_anh ?? null,
        hienThiOnline: Boolean(h.hien_thi_online ?? true),
        ton_toi_thieu: Number(h.ton_toi_thieu),
        tong_ton: Number(h.tong_ton),
        tongTon: Number(h.tong_ton),
        nhom_hang: h.nhom_hang_id
          ? {
              id: h.nhom_hang_id,
              ten_nhom: h.nhom_hang_ten || '',
              ma_nhom: h.nhom_hang_ma || '',
              hinh_anh_mac_dinh: h.nhom_hang_hinh_anh_mac_dinh ?? null,
              trang_thai: h.nhom_hang_trang_thai || 'DANG_BAN',
            }
          : null,
        don_vi_quy_dois: donViTheoHang.get(h.id) || [],
      }));
    }

    const where: any = {
      chi_nhanh_id: chiNhanhId,
      da_xoa_luc: chiLayDaXoa ? { not: null } : null,
      da_xoa_vinh_vien_luc: null,
    };
    if (nhomHangId) where.nhom_hang_id = nhomHangId;
    if (loaiHang) where.loai_hang = loaiHang;

    const [danhSach, tongSo] = await Promise.all([
      this.prisma.hangHoa.findMany({
        where,
        include: {
          nhom_hang: {
            select: {
              id: true,
              ten_nhom: true,
              ma_nhom: true,
              hinh_anh_mac_dinh: true,
              trang_thai: true,
            },
          },
          don_vi_quy_dois: true,
          lo_hangs: {
            where: { trang_thai: { not: TrangThaiLo.HET_HAN } },
            select: { so_luong_ton: true },
          },
        },
        skip,
        take,
        orderBy: { ten_hang: 'asc' },
      }),
      this.prisma.hangHoa.count({ where }),
    ]);

    return {
      tongSo,
      danhSach: danhSach.map((h) => {
        const tongTon = h.lo_hangs.reduce(
          (acc, l) => acc + Number(l.so_luong_ton),
          0,
        );
        return {
          ...h,
          hinhAnh: h.hinh_anh ?? null,
          hienThiOnline: Boolean(h.hien_thi_online ?? true),
          ton_toi_thieu: Number(h.ton_toi_thieu),
          don_vi_quy_dois: h.don_vi_quy_dois.map((d) => ({
            ...d,
            gia_ban: Number(d.gia_ban),
            gia_nhap: Number(d.gia_nhap),
            he_so_quy_doi: Number(d.he_so_quy_doi),
          })),
          tongTon,
        };
      }),
    };
  }

  /**
   * Quét mã vạch nhanh cho màn hình POS & Quản trị (FR-DM-05, R2)
   * Trả về cấu trúc chi tiết Danh mục, Giá, Đơn vị từ Nội bộ hoặc Mở rộng
   */
  async quetMaVach(chiNhanhId: string, maVach: string) {
    const ma = (maVach || '').trim();
    if (!ma) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Mã vạch không được để trống',
      });
    }

    const dauNgayHomNay = new Date();
    dauNgayHomNay.setHours(0, 0, 0, 0);

    // 1. Kiểm tra trong bảng don_vi_quy_doi (bao gồm cả đơn vị cơ sở)
    const donVi = await this.prisma.donViQuyDoi.findFirst({
      where: {
        ma_vach: ma,
        da_xoa_vinh_vien_luc: null,
        hang_hoa: { da_xoa_vinh_vien_luc: null },
      },
      include: {
        hang_hoa: {
          include: {
            nhom_hang: true,
            lo_hangs: {
              where: {
                trang_thai: { not: TrangThaiLo.HET_HAN },
                so_luong_ton: { gt: 0 },
                OR: [{ han_su_dung: null }, { han_su_dung: { gte: dauNgayHomNay } }],
              },
              orderBy: [
                { han_su_dung: 'asc' },
                { ngay_nhap: 'asc' },
              ],
            },
          },
        },
      },
    });

    if (
      donVi &&
      donVi.hang_hoa.chi_nhanh_id === chiNhanhId &&
      !donVi.hang_hoa.da_xoa_luc
    ) {
      const tongTonCoSo = donVi.hang_hoa.lo_hangs.reduce(
        (acc, l) => acc + Number(l.so_luong_ton),
        0,
      );
      const heSo = Number(donVi.he_so_quy_doi);
      const tongTonQuyDoi = heSo > 0 ? tongTonCoSo / heSo : 0;
      const nhom = donVi.hang_hoa.nhom_hang;
      const trangThaiSanPham = donVi.hang_hoa.trang_thai || 'DANG_BAN';
      const trangThaiNhom =
        nhom && (nhom.da_xoa_luc || (nhom as any).trang_thai === 'NGUNG_BAN')
          ? 'NGUNG_BAN'
          : 'DANG_BAN';
      const choPhepBan =
        trangThaiSanPham === 'DANG_BAN' && trangThaiNhom === 'DANG_BAN';
      const lyDoNgungBan = !choPhepBan
        ? trangThaiSanPham !== 'DANG_BAN'
          ? `Sản phẩm "${donVi.hang_hoa.ten_hang}" đã ngừng bán`
          : `Danh mục "${nhom?.ten_nhom || ''}" của sản phẩm "${donVi.hang_hoa.ten_hang}" đã ngừng bán`
        : undefined;

      return {
        hangHoaId: donVi.hang_hoa.id,
        donViId: donVi.id,
        maHang: donVi.hang_hoa.ma_hang,
        tenHang: donVi.hang_hoa.ten_hang,
        maVach: donVi.ma_vach,
        hinhAnh: donVi.hang_hoa.hinh_anh ?? null,
        nhomHangId: donVi.hang_hoa.nhom_hang_id,
        maNhom: nhom?.ma_nhom || '',
        tenNhom: nhom?.ten_nhom || '',
        hinhAnhMacDinhNhom: nhom?.hinh_anh_mac_dinh ?? null,
        loaiHang: donVi.hang_hoa.loai_hang,
        donViCoSo: donVi.hang_hoa.don_vi_co_so,
        tenDonVi: donVi.ten_dv,
        heSoQuyDoi: heSo,
        giaBan: Number(donVi.gia_ban),
        laCoSo: donVi.la_co_so,
        tongTon: tongTonQuyDoi,
        trangThai: choPhepBan ? 'DANG_BAN' : 'NGUNG_BAN',
        trangThaiSanPham,
        trangThaiNhom,
        choPhepBan,
        lyDoNgungBan,
        nguonTraCuu: 'NOI_BO' as const,
      };
    }

    // 2. Kiểm tra mã vạch trong HangHoa (nếu đơn vị cơ sở chưa trùng)
    const hangHoa = await this.prisma.hangHoa.findFirst({
      where: { chi_nhanh_id: chiNhanhId, ma_vach: ma, da_xoa_luc: null },
      include: {
        nhom_hang: true,
        don_vi_quy_dois: true,
        lo_hangs: {
          where: {
            trang_thai: { not: TrangThaiLo.HET_HAN },
            so_luong_ton: { gt: 0 },
            OR: [{ han_su_dung: null }, { han_su_dung: { gte: dauNgayHomNay } }],
          },
        },
      },
    });

    if (hangHoa) {
      const dvCoSo =
        hangHoa.don_vi_quy_dois.find((d) => d.la_co_so) ||
        hangHoa.don_vi_quy_dois[0];
      const tongTon = hangHoa.lo_hangs.reduce(
        (acc, l) => acc + Number(l.so_luong_ton),
        0,
      );
      const nhom = hangHoa.nhom_hang;
      const trangThaiSanPham = hangHoa.trang_thai || 'DANG_BAN';
      const trangThaiNhom =
        nhom && (nhom.da_xoa_luc || (nhom as any).trang_thai === 'NGUNG_BAN')
          ? 'NGUNG_BAN'
          : 'DANG_BAN';
      const choPhepBan =
        trangThaiSanPham === 'DANG_BAN' && trangThaiNhom === 'DANG_BAN';
      const lyDoNgungBan = !choPhepBan
        ? trangThaiSanPham !== 'DANG_BAN'
          ? `Sản phẩm "${hangHoa.ten_hang}" đã ngừng bán`
          : `Danh mục "${nhom?.ten_nhom || ''}" của sản phẩm "${hangHoa.ten_hang}" đã ngừng bán`
        : undefined;

      return {
        hangHoaId: hangHoa.id,
        donViId: dvCoSo?.id || null,
        maHang: hangHoa.ma_hang,
        tenHang: hangHoa.ten_hang,
        maVach: hangHoa.ma_vach,
        hinhAnh: hangHoa.hinh_anh ?? null,
        nhomHangId: hangHoa.nhom_hang_id,
        maNhom: nhom?.ma_nhom || '',
        tenNhom: nhom?.ten_nhom || '',
        hinhAnhMacDinhNhom: nhom?.hinh_anh_mac_dinh ?? null,
        loaiHang: hangHoa.loai_hang,
        donViCoSo: hangHoa.don_vi_co_so,
        tenDonVi: hangHoa.don_vi_co_so,
        heSoQuyDoi: 1,
        giaBan: dvCoSo ? Number(dvCoSo.gia_ban) : 0,
        laCoSo: true,
        tongTon,
        trangThai: choPhepBan ? 'DANG_BAN' : 'NGUNG_BAN',
        trangThaiSanPham,
        trangThaiNhom,
        choPhepBan,
        lyDoNgungBan,
        nguonTraCuu: 'NOI_BO' as const,
      };
    }

    // Luồng bán hàng POS: CHỈ tìm trong CSDL nội bộ của cửa hàng.
    // Tuyệt đối không gọi Open Food Facts và không tự tạo sản phẩm EXT-... giá 0đ.
    throw new NotFoundException({
      statusCode: 404,
      maLoi: 'KHONG_TIM_THAY',
      thongDiep: `Không tìm thấy sản phẩm với mã vạch này trong cửa hàng (${ma})`,
    });
  }

  /**
   * Luồng tra cứu gợi ý cho Quản trị (Lookup Preview — CHỈ ĐỌC, tuyệt đối không ghi DB).
   * Waterfall: Local DB (hàng đang hoạt động) -> Open Food Facts -> Danh mục dự phòng ngoại tuyến -> not_found.
   */
  async traCuuGoiYMaVach(chiNhanhId: string, maVach: string) {
    const ma = maVach.trim();
    if (!ma) {
      return {
        nguon: 'not_found' as const,
        maVach: '',
      };
    }

    // 1. Kiểm tra trong CSDL nội bộ trước (chưa xóa mềm & chưa xóa vĩnh viễn)
    const donVi = await this.prisma.donViQuyDoi.findFirst({
      where: {
        ma_vach: ma,
        da_xoa_vinh_vien_luc: null,
        hang_hoa: {
          chi_nhanh_id: chiNhanhId,
          da_xoa_luc: null,
          da_xoa_vinh_vien_luc: null,
        },
      },
      include: { hang_hoa: true },
    });

    if (donVi) {
      const nhom = await this.prisma.nhomHang.findUnique({
        where: { id: donVi.hang_hoa.nhom_hang_id },
      });
      const loTon = await this.prisma.loHang.aggregate({
        where: {
          chi_nhanh_id: chiNhanhId,
          hang_hoa_id: donVi.hang_hoa_id,
          so_luong_ton: { gt: 0 },
        },
        _sum: { so_luong_ton: true },
      });
      return {
        nguon: 'local' as const,
        maVach: ma,
        sanPhamNoiBo: {
          hangHoaId: donVi.hang_hoa.id,
          donViId: donVi.id,
          maHang: donVi.hang_hoa.ma_hang,
          tenHang: donVi.hang_hoa.ten_hang,
          maVach: donVi.ma_vach || ma,
          hinhAnh: donVi.hang_hoa.hinh_anh ?? null,
          imageUrl: donVi.hang_hoa.hinh_anh ?? null,
          nhomHangId: donVi.hang_hoa.nhom_hang_id,
          tenNhom: nhom?.ten_nhom || '',
          loaiHang: donVi.hang_hoa.loai_hang,
          donViCoSo: donVi.hang_hoa.don_vi_co_so,
          tenDonVi: donVi.ten_dv,
          giaBan: Number(donVi.gia_ban),
          tongTon: Number(loTon._sum.so_luong_ton || 0),
          trangThai: donVi.hang_hoa.trang_thai,
        },
      };
    }

    const hangHoa = await this.prisma.hangHoa.findFirst({
      where: {
        chi_nhanh_id: chiNhanhId,
        ma_vach: ma,
        da_xoa_luc: null,
        da_xoa_vinh_vien_luc: null,
      },
      include: { don_vi_quy_dois: true },
    });

    if (hangHoa) {
      const dvCoSo =
        hangHoa.don_vi_quy_dois.find(
          (d) => d.la_co_so && d.da_xoa_vinh_vien_luc === null,
        ) || hangHoa.don_vi_quy_dois[0];
      const nhom = await this.prisma.nhomHang.findUnique({
        where: { id: hangHoa.nhom_hang_id },
      });
      const loTon = await this.prisma.loHang.aggregate({
        where: {
          chi_nhanh_id: chiNhanhId,
          hang_hoa_id: hangHoa.id,
          so_luong_ton: { gt: 0 },
        },
        _sum: { so_luong_ton: true },
      });
      return {
        nguon: 'local' as const,
        maVach: ma,
        sanPhamNoiBo: {
          hangHoaId: hangHoa.id,
          donViId: dvCoSo?.id || '',
          maHang: hangHoa.ma_hang,
          tenHang: hangHoa.ten_hang,
          maVach: hangHoa.ma_vach || ma,
          hinhAnh: hangHoa.hinh_anh ?? null,
          imageUrl: hangHoa.hinh_anh ?? null,
          nhomHangId: hangHoa.nhom_hang_id,
          tenNhom: nhom?.ten_nhom || '',
          loaiHang: hangHoa.loai_hang,
          donViCoSo: hangHoa.don_vi_co_so,
          tenDonVi: dvCoSo?.ten_dv || hangHoa.don_vi_co_so,
          giaBan: dvCoSo ? Number(dvCoSo.gia_ban) : 0,
          tongTon: Number(loTon._sum.so_luong_ton || 0),
          trangThai: hangHoa.trang_thai,
        },
      };
    }

    // 2. Chưa có trong DB nội bộ -> Tra cứu gợi ý từ Open Food Facts / danh mục dự phòng (chỉ đọc)
    const goiY = await this.traCuuOpenFoodFactsChiDoc(chiNhanhId, ma);
    if (goiY) {
      return {
        nguon: 'open_food_facts' as const,
        maVach: ma,
        goiY,
      };
    }

    // 3. Không có ở cả 2 nguồn
    return {
      nguon: 'not_found' as const,
      maVach: ma,
    };
  }

  private async traCuuOpenFoodFactsChiDoc(chiNhanhId: string, maVach: string) {
    let tenHangTimDuoc: string | null = null;
    let thuongHieuTimDuoc: string | undefined;
    let anhUrlTimDuoc: string | undefined;
    let moTaTimDuoc: string | undefined;
    let donViGoiY = 'Cái';
    let tenNhomGoiY: string | undefined;
    let giaBanGoiY = 0;

    // 1. Thử tra cứu qua Open Food Facts API với timeout 2.5s
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(maVach)}.json`,
        {
          signal: controller.signal,
          headers: { 'User-Agent': 'MiniSupermarketApp/1.0 (contact@sieuthimini.vn)' },
        },
      );
      clearTimeout(timer);
      if (res.ok) {
        const json: any = await res.json();
        if (
          json &&
          (json.status === 1 || json.status_verbose === 'product found') &&
          json.code === maVach &&
          json.product
        ) {
          const p = json.product;
          const ten = p.product_name_vi || p.product_name || p.generic_name || p.brands;
          if (ten) {
            tenHangTimDuoc = String(ten).trim();
            if (p.brands) {
              thuongHieuTimDuoc = String(p.brands).trim();
            }
            // Ưu tiên trích xuất mặt trước nét nhất: image_front_url -> image_front_small_url -> image_url
            const anh =
              p.image_front_url || p.image_front_small_url || p.image_url;
            if (anh) {
              anhUrlTimDuoc = String(anh).trim();
            }
            const phanMoTa = [
              p.generic_name_vi || p.generic_name,
              p.quantity ? `Quy cách: ${p.quantity}` : null,
              p.brands ? `Thương hiệu: ${p.brands}` : null,
            ].filter(Boolean);
            if (phanMoTa.length > 0) {
              moTaTimDuoc = phanMoTa.join(' · ');
            }
            if (p.quantity || p.packaging) donViGoiY = 'Hộp';
            tenNhomGoiY = p.categories ? String(p.categories).split(',')[0].trim() : undefined;
          }
        }
      }
    } catch {
      // Bỏ qua lỗi mạng / timeout để rơi xuống nguồn dự phòng
    }

    // 2. Nếu Open Food Facts không có, kiểm tra danh mục mock / fallback ngoại tuyến
    if (!tenHangTimDuoc) {
      const mockItem = DANH_MUC_MO_RONG_MOCK[maVach];
      if (mockItem) {
        tenHangTimDuoc = mockItem.tenHang;
        donViGoiY = mockItem.donVi || 'Cái';
        tenNhomGoiY = mockItem.tenNhom;
        giaBanGoiY = mockItem.giaBan || 0;
        moTaTimDuoc = `Gợi ý danh mục chuẩn · Nhóm: ${mockItem.tenNhom}`;
      }
    }

    if (!tenHangTimDuoc) {
      return null;
    }

    // Gợi ý nhóm hàng phù hợp trong chi nhánh nếu có (chỉ đọc)
    const nhomList = await this.prisma.nhomHang.findMany({
      where: { chi_nhanh_id: chiNhanhId, da_xoa_luc: null, da_xoa_vinh_vien_luc: null },
      orderBy: { ma_nhom: 'asc' },
    });
    const nhom = tenNhomGoiY
      ? nhomList.find((n) => n.ten_nhom.toLowerCase().includes(tenNhomGoiY!.toLowerCase()))
      : undefined;

    return {
      tenHang: tenHangTimDuoc,
      thuongHieu: thuongHieuTimDuoc,
      imageUrl: anhUrlTimDuoc,
      anhUrl: anhUrlTimDuoc,
      moTa: moTaTimDuoc,
      donViCoSo: donViGoiY,
      nhomHangId: nhom?.id,
      tenNhom: nhom?.ten_nhom || tenNhomGoiY,
      giaBanGoiY: giaBanGoiY > 0 ? giaBanGoiY : undefined,
    };
  }

  async xoaMemHangHoa(chiNhanhId: string, id: string) {
    return xoaMemBanGhi(this.prisma.hangHoa, chiNhanhId, id, 'Hàng hóa');
  }

  async khoiPhucHangHoa(chiNhanhId: string, id: string) {
    return khoiPhucBanGhi(this.prisma.hangHoa, chiNhanhId, id, 'Hàng hóa');
  }

  async anDonViKhiXoaVinhVienHang(hangHoaId: string) {
    const dsDonVi = await this.prisma.donViQuyDoi.findMany({
      where: { hang_hoa_id: hangHoaId, da_xoa_vinh_vien_luc: null },
      select: { id: true },
    });
    const now = new Date();
    for (const dv of dsDonVi) {
      try {
        await this.prisma.donViQuyDoi.delete({ where: { id: dv.id } });
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
          await this.prisma.donViQuyDoi.update({
            where: { id: dv.id },
            data: { da_xoa_vinh_vien_luc: now },
          });
        } else {
          throw err;
        }
      }
    }
  }

  async xoaVinhVienHangHoa(chiNhanhId: string, id: string) {
    return xoaVinhVienBanGhi(
      this.prisma.hangHoa,
      chiNhanhId,
      id,
      'Hàng hóa',
      async (hangHoaId) => {
        await this.anDonViKhiXoaVinhVienHang(hangHoaId);
      },
    );
  }

  async layChiTietHang(id: string) {
    const hang = await this.prisma.hangHoa.findUnique({
      where: { id },
      include: {
        nhom_hang: true,
        don_vi_quy_dois: {
          include: {
            lich_su_doi_gias: {
              orderBy: { thoi_gian: 'desc' },
              take: 5,
              include: {
                nguoi_doi: { select: { id: true, ho_ten: true } },
              },
            },
          },
        },
        lo_hangs: {
          where: { trang_thai: { not: TrangThaiLo.HET_HAN } },
          orderBy: [{ han_su_dung: 'asc' }, { ngay_nhap: 'asc' }],
        },
      },
    });

    if (!hang) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Sản phẩm không tồn tại',
      });
    }

    return {
      ...hang,
      hinhAnh: hang.hinh_anh ?? null,
      hienThiOnline: Boolean(hang.hien_thi_online ?? true),
      ton_toi_thieu: Number(hang.ton_toi_thieu),
      don_vi_quy_dois: hang.don_vi_quy_dois.map((d) => ({
        ...d,
        gia_ban: Number(d.gia_ban),
        gia_nhap: Number(d.gia_nhap),
        he_so_quy_doi: Number(d.he_so_quy_doi),
        lich_su_doi_gias: d.lich_su_doi_gias.map((ls) => ({
          ...ls,
          gia_cu: Number(ls.gia_cu),
          gia_moi: Number(ls.gia_moi),
        })),
      })),
    };
  }

  private async giaiPhongMaHangHoaDaXoa(tx: any, hangHoaId: string) {
    const hangCu = await tx.hangHoa.findUnique({
      where: { id: hangHoaId },
      include: { don_vi_quy_dois: true },
    });
    if (!hangCu || hangCu.da_xoa_luc === null) return;

    const suffix = `${Date.now().toString(36)}${Math.floor(10 + Math.random() * 90)}`;
    await tx.hangHoa.update({
      where: { id: hangCu.id },
      data: {
        ma_hang: `${hangCu.ma_hang.slice(0, 28)}_DEL_${suffix}`,
        ma_vach: null,
      },
    });
    for (let i = 0; i < hangCu.don_vi_quy_dois.length; i++) {
      const dv = hangCu.don_vi_quy_dois[i];
      await tx.donViQuyDoi.update({
        where: { id: dv.id },
        data: { ma_vach: `DEL-${suffix}-${i}`.slice(0, 50) },
      });
    }
  }

  async taoHangHoa(chiNhanhId: string, creatorName: string, dto: TaoHangHoaDto) {
    const giaBanSo = dto.giaBan !== undefined ? Number(dto.giaBan) : Number(dto.giaBanCoSo ?? 0);
    if (isNaN(giaBanSo) || giaBanSo < 0) {
      throw new BadRequestException({ maLoi: 'DU_LIEU_KHONG_HOP_LE', thongDiep: 'Giá bán không hợp lệ' });
    }

    const maHangChuan =
      dto.maHang && dto.maHang.trim()
        ? dto.maHang.trim()
        : await sinhMaTuDong(this.prisma.hangHoa, 'ma_hang', 'SP');

    // Kiểm tra trùng mã hàng (bỏ qua bản ghi đã xóa mềm trong Thùng rác hoặc đã xóa vĩnh viễn)
    const tonTaiMa = await this.prisma.hangHoa.findFirst({
      where: { ma_hang: maHangChuan, da_xoa_vinh_vien_luc: null },
    });
    if (tonTaiMa && tonTaiMa.da_xoa_luc === null) {
      throw new ConflictException({
        maLoi: 'TRUNG_MA',
        thongDiep: `Mã hàng '${maHangChuan}' đã tồn tại trong hệ thống`,
      });
    }

    // Kiểm tra trùng mã vạch (bỏ qua bản ghi đã xóa mềm trong Thùng rác hoặc đã xóa vĩnh viễn)
    const tonTaiMaVach = dto.maVach
      ? await this.prisma.donViQuyDoi.findFirst({
          where: { ma_vach: dto.maVach, da_xoa_vinh_vien_luc: null },
          include: { hang_hoa: { select: { id: true, da_xoa_luc: true } } },
        })
      : null;
    if (tonTaiMaVach && tonTaiMaVach.hang_hoa.da_xoa_luc === null) {
      throw new ConflictException({
        maLoi: 'TRUNG_MA',
        thongDiep: `Mã vạch '${dto.maVach}' đã được sử dụng`,
      });
    }

    const tenKhongDau = boDauTiengViet(dto.tenHang);

    // CQ-03: Nếu không truyền tonToiThieu riêng, đọc mặc định từ cau_hinh (ton.nguong_an_toan_mac_dinh, mặc định 5)
    let tonToiThieuVal = dto.tonToiThieu;
    if (tonToiThieuVal === undefined || tonToiThieuVal === null) {
      const chTon = await this.prisma.cauHinh.findUnique({
        where: {
          chi_nhanh_id_ten_tham_so: {
            chi_nhanh_id: chiNhanhId,
            ten_tham_so: 'ton.nguong_an_toan_mac_dinh',
          },
        },
      });
      tonToiThieuVal = chTon ? Number(chTon.gia_tri) : 5;
    }

    return this.prisma.$transaction(async (tx) => {
      if (tonTaiMa && tonTaiMa.da_xoa_luc !== null) {
        await this.giaiPhongMaHangHoaDaXoa(tx, tonTaiMa.id);
      }
      if (
        tonTaiMaVach &&
        tonTaiMaVach.hang_hoa.da_xoa_luc !== null &&
        tonTaiMaVach.hang_hoa.id !== tonTaiMa?.id
      ) {
        await this.giaiPhongMaHangHoaDaXoa(tx, tonTaiMaVach.hang_hoa.id);
      }

      // 1. Tạo hàng hóa
      const hinhAnhChuan = chuanHoaTruongUrlAnh(dto.hinhAnh) ?? null;
      const hangMoi = await tx.hangHoa.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_hang: maHangChuan,
          ten_hang: dto.tenHang,
          ten_khong_dau: tenKhongDau,
          ma_vach: dto.maVach,
          hinh_anh: hinhAnhChuan,
          hien_thi_online: dto.hienThiOnline ?? true,
          nhom_hang_id: dto.nhomHangId,
          loai_hang: dto.loaiHang,
          don_vi_co_so: dto.donViCoSo,
          ton_toi_thieu: tonToiThieuVal,
          tao_boi: creatorName,
        },
      });

      // 2. Tạo đơn vị cơ sở
      const maVachCoSo = dto.maVach || `MV-${Date.now()}`;
      await tx.donViQuyDoi.create({
        data: {
          hang_hoa_id: hangMoi.id,
          ma_dv: 'DV-CS',
          ten_dv: dto.donViCoSo,
          he_so_quy_doi: 1,
          ma_vach: maVachCoSo,
          gia_ban: BigInt(Math.round(giaBanSo)),
          gia_nhap: BigInt(Math.round(dto.giaNhapCoSo ?? 0)),
          la_co_so: true,
          tao_boi: creatorName,
        },
      });

      // 3. Tạo các đơn vị quy đổi khác nếu có
      if (dto.donViQuyDoiList && dto.donViQuyDoiList.length > 0) {
        for (let idx = 0; idx < dto.donViQuyDoiList.length; idx++) {
          const dv = dto.donViQuyDoiList[idx];
          const maDvAuto =
            dv.maDv?.trim() ||
            `DV-${boDauTiengViet(dv.tenDv).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'QD'}-${idx + 1}`;
          const maVachAuto =
            dv.maVach?.trim() ||
            `MV-QD-${Date.now()}-${idx + 1}-${Math.floor(100 + Math.random() * 900)}`;
          await tx.donViQuyDoi.create({
            data: {
              hang_hoa_id: hangMoi.id,
              ma_dv: maDvAuto,
              ten_dv: dv.tenDv.trim(),
              he_so_quy_doi: dv.heSoQuyDoi,
              ma_vach: maVachAuto,
              gia_ban: BigInt(Math.round(dv.giaBan)),
              gia_nhap: BigInt(Math.round(dv.giaNhap ?? 0)),
              la_co_so: false,
              tao_boi: creatorName,
            },
          });
        }
      }

      return hangMoi;
    });
  }

  async capNhatHangHoa(id: string, dto: CapNhatHangHoaDto) {
    const hang = await this.prisma.hangHoa.findUnique({ where: { id } });
    if (!hang) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Sản phẩm không tồn tại',
      });
    }

    const tenKhongDau = dto.tenHang ? boDauTiengViet(dto.tenHang) : undefined;
    const donViCoSoMoi = dto.donViCoSo?.trim();
    const maVachMoi = dto.maVach?.trim();

    if (maVachMoi && maVachMoi !== hang.ma_vach) {
      const trungMaVach = await this.prisma.donViQuyDoi.findFirst({
        where: {
          ma_vach: maVachMoi,
          hang_hoa_id: { not: id },
          da_xoa_vinh_vien_luc: null,
        },
        include: { hang_hoa: { select: { id: true, da_xoa_luc: true } } },
      });
      if (trungMaVach && trungMaVach.hang_hoa.da_xoa_luc === null) {
        throw new ConflictException({
          maLoi: 'TRUNG_MA',
          thongDiep: `Mã vạch '${maVachMoi}' đã được sử dụng`,
        });
      }
      if (trungMaVach && trungMaVach.hang_hoa.da_xoa_luc !== null) {
        await this.prisma.$transaction(async (tx) => {
          await this.giaiPhongMaHangHoaDaXoa(tx, trungMaVach.hang_hoa.id);
        });
      }
    }

    const hinhAnhMoi = chuanHoaTruongUrlAnh(dto.hinhAnh);

    const updated = await this.prisma.$transaction(async (tx) => {
      const hh = await tx.hangHoa.update({
        where: { id },
        data: {
          ten_hang: dto.tenHang,
          ten_khong_dau: tenKhongDau,
          ma_vach: maVachMoi ?? dto.maVach,
          ...(hinhAnhMoi !== undefined ? { hinh_anh: hinhAnhMoi } : {}),
          ...(dto.hienThiOnline !== undefined ? { hien_thi_online: dto.hienThiOnline } : {}),
          nhom_hang_id: dto.nhomHangId,
          loai_hang: dto.loaiHang,
          don_vi_co_so: donViCoSoMoi || undefined,
          ton_toi_thieu: dto.tonToiThieu,
          trang_thai: dto.trangThai,
        },
      });

      if (donViCoSoMoi || maVachMoi) {
        await tx.donViQuyDoi.updateMany({
          where: { hang_hoa_id: id, la_co_so: true },
          data: {
            ...(donViCoSoMoi ? { ten_dv: donViCoSoMoi } : {}),
            ...(maVachMoi ? { ma_vach: maVachMoi } : {}),
          },
        });
      }

      return hh;
    });

    if (
      hinhAnhMoi !== undefined &&
      hang.hinh_anh &&
      hang.hinh_anh !== hinhAnhMoi
    ) {
      await donFileAnhNoiBoKhongConDung(this.prisma, hang.hinh_anh);
    }

    if (dto.donViQuyDoiList !== undefined) {
      await this.capNhatDanhSachDonViQuyDoi(id, 'system', dto.donViQuyDoiList);
    }

    return {
      ...updated,
      hinhAnh: updated.hinh_anh ?? null,
    };
  }

  /**
   * Đồng bộ danh sách đơn vị quy đổi (non-base) của một sản phẩm (FR-DM-02/03)
   */
  async capNhatDanhSachDonViQuyDoi(
    hangHoaId: string,
    creatorName: string,
    danhSach: {
      id?: string;
      maDv?: string;
      tenDv: string;
      heSoQuyDoi: number;
      maVach?: string;
      giaBan: number;
      giaNhap?: number;
    }[],
  ) {
    const hang = await this.prisma.hangHoa.findUnique({
      where: { id: hangHoaId },
      include: { don_vi_quy_dois: true },
    });
    if (!hang) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Sản phẩm không tồn tại',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const hienCo = hang.don_vi_quy_dois.filter((d) => !d.la_co_so);
      const giuLaiIds = new Set(
        danhSach.map((d) => d.id).filter((id): id is string => Boolean(id)),
      );

      // Xóa các đơn vị quy đổi bị gỡ bỏ (chỉ cho phép nếu chưa phát sinh hóa đơn)
      for (const dvCu of hienCo) {
        if (!giuLaiIds.has(dvCu.id)) {
          const soLanDung = await tx.chiTietHoaDon.count({
            where: { don_vi_id: dvCu.id },
          });
          if (soLanDung > 0) {
            throw new ConflictException({
              maLoi: 'DON_VI_DA_SU_DUNG',
              thongDiep: `Đơn vị "${dvCu.ten_dv}" đã phát sinh giao dịch bán hàng, không thể xóa`,
            });
          }
          await tx.donViQuyDoi.delete({ where: { id: dvCu.id } });
        }
      }

      for (let idx = 0; idx < danhSach.length; idx++) {
        const item = danhSach[idx];
        const tenDv = item.tenDv.trim();
        if (!tenDv) {
          throw new BadRequestException({
            maLoi: 'DU_LIEU_KHONG_HOP_LE',
            thongDiep: 'Tên đơn vị quy đổi không được để trống',
          });
        }
        if (item.heSoQuyDoi <= 0) {
          throw new BadRequestException({
            maLoi: 'DU_LIEU_KHONG_HOP_LE',
            thongDiep: `Hệ số quy đổi của "${tenDv}" phải lớn hơn 0`,
          });
        }

        const dvCu = item.id ? hienCo.find((d) => d.id === item.id) : undefined;
        if (item.maVach?.trim()) {
          const trungMaVach = await tx.donViQuyDoi.findFirst({
            where: {
              ma_vach: item.maVach.trim(),
              id: dvCu ? { not: dvCu.id } : undefined,
              da_xoa_vinh_vien_luc: null,
            },
            include: { hang_hoa: { select: { id: true, da_xoa_luc: true } } },
          });
          if (trungMaVach && trungMaVach.hang_hoa.da_xoa_luc === null) {
            throw new ConflictException({
              maLoi: 'TRUNG_MA_VACH',
              thongDiep: `Mã vạch '${item.maVach.trim()}' đã thuộc về một đơn vị khác`,
            });
          }
          if (trungMaVach && trungMaVach.hang_hoa.da_xoa_luc !== null) {
            await this.giaiPhongMaHangHoaDaXoa(tx, trungMaVach.hang_hoa.id);
          }
        }

        if (dvCu) {
          await tx.donViQuyDoi.update({
            where: { id: dvCu.id },
            data: {
              ten_dv: tenDv,
              ma_dv: item.maDv?.trim() || dvCu.ma_dv,
              he_so_quy_doi: item.heSoQuyDoi,
              gia_ban: BigInt(Math.round(item.giaBan)),
              gia_nhap: BigInt(Math.round(item.giaNhap ?? Number(dvCu.gia_nhap))),
              ma_vach: item.maVach?.trim() || dvCu.ma_vach,
            },
          });
        } else {
          const maDvAuto =
            item.maDv?.trim() ||
            `DV-${boDauTiengViet(tenDv).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'QD'}-${idx + 1}`;
          const maVachAuto =
            item.maVach?.trim() ||
            `MV-QD-${Date.now()}-${idx + 1}-${Math.floor(100 + Math.random() * 900)}`;
          await tx.donViQuyDoi.create({
            data: {
              hang_hoa_id: hangHoaId,
              ma_dv: maDvAuto,
              ten_dv: tenDv,
              he_so_quy_doi: item.heSoQuyDoi,
              ma_vach: maVachAuto,
              gia_ban: BigInt(Math.round(item.giaBan)),
              gia_nhap: BigInt(Math.round(item.giaNhap ?? 0)),
              la_co_so: false,
              tao_boi: creatorName,
            },
          });
        }
      }

      const kq = await tx.donViQuyDoi.findMany({
        where: { hang_hoa_id: hangHoaId },
        orderBy: [{ la_co_so: 'desc' }, { he_so_quy_doi: 'asc' }],
      });
      return kq.map((d) => ({
        ...d,
        he_so_quy_doi: Number(d.he_so_quy_doi),
        gia_ban: Number(d.gia_ban),
        gia_nhap: Number(d.gia_nhap),
      }));
    });
  }

  /**
   * Đổi giá bán của một đơn vị quy đổi & lưu lịch sử giá (FR-DM-04)
   */
  async doiGiaDonVi(donViId: string, taiKhoanId: string, dto: DoiGiaDonViDto) {
    const donVi = await this.prisma.donViQuyDoi.findUnique({ where: { id: donViId } });
    if (!donVi) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Đơn vị quy đổi không tồn tại',
      });
    }

    const giaCu = donVi.gia_ban;
    const giaMoi = BigInt(Math.round(dto.giaBanMoi));

    return this.prisma.$transaction(async (tx) => {
      // 1. Cập nhật giá mới
      await tx.donViQuyDoi.update({
        where: { id: donViId },
        data: { gia_ban: giaMoi },
      });

      // 2. Ghi nhật ký đổi giá
      await tx.lichSuDoiGia.create({
        data: {
          don_vi_id: donViId,
          gia_cu: giaCu,
          gia_moi: giaMoi,
          ly_do: dto.lyDo,
          nguoi_doi_id: taiKhoanId,
        },
      });

      return {
        donViId,
        giaCu: Number(giaCu),
        giaMoi: Number(giaMoi),
        thongDiep: 'Đã thay đổi giá bán thành công',
      };
    });
  }

  // ============================================================================
  // 3. NHẬP EXCEL 2 BƯỚC (FR-DM-08)
  // ============================================================================
  async kiemTraExcel(chiNhanhId: string, buffer: Buffer) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'File Excel không có dữ liệu sheet',
      });
    }

    const sheet = workbook.Sheets[sheetName];
    const rows: any[] = XLSX.utils.sheet_to_json(sheet);

    if (!rows || rows.length === 0) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Sheet không có dòng dữ liệu nào',
      });
    }

    const danhSachNhom = await this.prisma.nhomHang.findMany({
      where: { chi_nhanh_id: chiNhanhId },
      select: { id: true, ma_nhom: true, ten_nhom: true },
    });
    const nhomMap = new Map<string, string>();
    danhSachNhom.forEach((n) => {
      nhomMap.set(n.ma_nhom.toUpperCase(), n.id);
      nhomMap.set(n.ten_nhom.toLowerCase(), n.id);
    });

    const hangHienTai = await this.prisma.hangHoa.findMany({
      where: { chi_nhanh_id: chiNhanhId },
      select: { ma_hang: true, ma_vach: true },
    });
    const maSet = new Set(hangHienTai.map((h) => h.ma_hang.toUpperCase()));

    const danhSachHopLe: any[] = [];
    const danhSachLoi: any[] = [];
    const maFileSet = new Set<string>();

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const dongSo = i + 2; // Dòng 1 là header
      const maHang = r['Mã hàng']?.toString().trim();
      const tenHang = r['Tên hàng']?.toString().trim();
      const maVach = r['Mã vạch']?.toString().trim() || null;
      const nhomHangStr = r['Nhóm hàng']?.toString().trim();
      const donVi = r['Đơn vị']?.toString().trim() || 'Cái';
      const giaBanRaw = r['Giá bán'];
      const loaiHangStr = r['Loại hàng']?.toString().trim().toUpperCase() || 'THUONG';

      const loiDong: string[] = [];

      if (!maHang) loiDong.push('Thiếu mã hàng');
      if (!tenHang) loiDong.push('Thiếu tên hàng');
      if (isNaN(Number(giaBanRaw)) || Number(giaBanRaw) < 0) loiDong.push('Giá bán không hợp lệ');

      let nhomHangId = danhSachNhom[0]?.id;
      if (nhomHangStr) {
        const found = nhomMap.get(nhomHangStr.toUpperCase()) || nhomMap.get(nhomHangStr.toLowerCase());
        if (found) nhomHangId = found;
      }

      if (maHang) {
        if (maFileSet.has(maHang.toUpperCase())) {
          loiDong.push(`Trùng mã hàng '${maHang}' trong cùng file Excel`);
        } else {
          maFileSet.add(maHang.toUpperCase());
        }
      }

      const loaiHangEnum: LoaiHang = ['THUONG', 'CAN_KY', 'COMBO', 'DICH_VU'].includes(loaiHangStr)
        ? (loaiHangStr as LoaiHang)
        : LoaiHang.THUONG;

      const itemData = {
        dongSo,
        maHang,
        tenHang,
        maVach,
        nhomHangId,
        nhomHangTen: nhomHangStr || danhSachNhom[0]?.ten_nhom,
        donViCoSo: donVi,
        giaBan: Number(giaBanRaw) || 0,
        loaiHang: loaiHangEnum,
        laCapNhat: maHang ? maSet.has(maHang.toUpperCase()) : false,
      };

      if (loiDong.length > 0) {
        danhSachLoi.push({ dongSo, maHang, tenHang, loi: loiDong });
      } else {
        danhSachHopLe.push(itemData);
      }
    }

    return {
      tongSoDong: rows.length,
      hopLe: danhSachLoi.length === 0,
      soDongHopLe: danhSachHopLe.length,
      soDongLoi: danhSachLoi.length,
      danhSachLoi,
      danhSachHopLe,
    };
  }

  async xacNhanNhapExcel(chiNhanhId: string, creatorName: string, dto: XacNhanNhapExcelDto) {
    if (!dto.danhSachDong || dto.danhSachDong.length === 0) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Danh sách dòng nhập không có dữ liệu',
      });
    }

    // Đọc ngưỡng tồn an toàn mặc định từ cau_hinh (CQ-03)
    const chTon = await this.prisma.cauHinh.findUnique({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: 'ton.nguong_an_toan_mac_dinh',
        },
      },
    });
    const tonToiThieuMacDinh = chTon ? Number(chTon.gia_tri) : 5;

    return this.prisma.$transaction(async (tx) => {
      let soTaoMoi = 0;
      let soCapNhat = 0;

      for (const item of dto.danhSachDong) {
        const giaBanBigInt = BigInt(Math.round(item.giaBan));
        const tenKhongDau = boDauTiengViet(item.tenHang);

        const tonTai = await tx.hangHoa.findFirst({
          where: { chi_nhanh_id: chiNhanhId, ma_hang: item.maHang },
        });

        if (tonTai) {
          await tx.hangHoa.update({
            where: { id: tonTai.id },
            data: {
              ten_hang: item.tenHang,
              ten_khong_dau: tenKhongDau,
              ma_vach: item.maVach,
              nhom_hang_id: item.nhomHangId,
              don_vi_co_so: item.donViCoSo,
              loai_hang: item.loaiHang,
            },
          });
          // Cập nhật giá đơn vị cơ sở
          const dvCoSo = await tx.donViQuyDoi.findFirst({
            where: { hang_hoa_id: tonTai.id, la_co_so: true },
          });
          if (dvCoSo) {
            await tx.donViQuyDoi.update({
              where: { id: dvCoSo.id },
              data: { gia_ban: giaBanBigInt },
            });
          }
          soCapNhat++;
        } else {
          const hangMoi = await tx.hangHoa.create({
            data: {
              chi_nhanh_id: chiNhanhId,
              ma_hang: item.maHang,
              ten_hang: item.tenHang,
              ten_khong_dau: tenKhongDau,
              ma_vach: item.maVach,
              nhom_hang_id: item.nhomHangId,
              don_vi_co_so: item.donViCoSo,
              loai_hang: item.loaiHang,
              ton_toi_thieu: item.tonToiThieu ?? tonToiThieuMacDinh,
              tao_boi: creatorName,
            },
          });

          await tx.donViQuyDoi.create({
            data: {
              hang_hoa_id: hangMoi.id,
              ma_dv: 'DV-CS',
              ten_dv: item.donViCoSo,
              he_so_quy_doi: 1,
              ma_vach: item.maVach || `MV-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              gia_ban: giaBanBigInt,
              la_co_so: true,
              tao_boi: creatorName,
            },
          });
          soTaoMoi++;
        }
      }

      return {
        thongDiep: 'Import dữ liệu Excel thành công',
        soTaoMoi,
        soCapNhat,
        tongSo: dto.danhSachDong.length,
      };
    });
  }

  // ============================================================================
  // 5. TRA CỨU HÀNG HÓA & TỒN KHO CHỈ ĐỌC CHO POS (STAFF & MANAGER)
  //    Tuyệt đối KHÔNG trả về giá nhập / giá vốn / lợi nhuận
  // ============================================================================
  private tinhNgayHomNayVn(): Date {
    const vnNow = new Date(Date.now() + 7 * 3600 * 1000);
    return new Date(
      Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate()),
    );
  }

  private dinhDangQuyDoiTonPos(
    tonKhaDung: number,
    donViCoSo: string,
    donViList: Array<{ tenDv: string; heSoQuyDoi: number; laCoSo: boolean }>,
  ): string {
    const tonStr = `${Number(tonKhaDung.toFixed(3)).toLocaleString('vi-VN')} ${donViCoSo}`;
    if (tonKhaDung <= 0) return tonStr;

    const dvLon = [...donViList]
      .filter((d) => !d.laCoSo && d.heSoQuyDoi > 1)
      .sort((a, b) => b.heSoQuyDoi - a.heSoQuyDoi);

    if (dvLon.length === 0) return tonStr;

    const lonNhat = dvLon[0];
    if (tonKhaDung < lonNhat.heSoQuyDoi) {
      const dvVua = dvLon.find((d) => tonKhaDung >= d.heSoQuyDoi);
      if (!dvVua) return tonStr;
      const soNguyen = Math.floor(tonKhaDung / dvVua.heSoQuyDoi);
      const du = Number((tonKhaDung - soNguyen * dvVua.heSoQuyDoi).toFixed(3));
      return du > 0
        ? `${tonStr} (${soNguyen} ${dvVua.tenDv} + ${du.toLocaleString('vi-VN')} ${donViCoSo})`
        : `${tonStr} (${soNguyen} ${dvVua.tenDv})`;
    }

    const soNguyen = Math.floor(tonKhaDung / lonNhat.heSoQuyDoi);
    const du = Number((tonKhaDung - soNguyen * lonNhat.heSoQuyDoi).toFixed(3));
    return du > 0
      ? `${tonStr} (${soNguyen} ${lonNhat.tenDv} + ${du.toLocaleString('vi-VN')} ${donViCoSo})`
      : `${tonStr} (${soNguyen} ${lonNhat.tenDv})`;
  }

  async layDanhMucChoPosTraCuu(chiNhanhId: string): Promise<NhomHangPosTraCuu[]> {
    const nhoms = await this.prisma.nhomHang.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        da_xoa_luc: null,
        da_xoa_vinh_vien_luc: null,
        trang_thai: 'DANG_BAN',
      },
      select: {
        id: true,
        ma_nhom: true,
        ten_nhom: true,
        hinh_anh_mac_dinh: true,
        _count: {
          select: {
            hang_hoas: {
              where: {
                da_xoa_luc: null,
                da_xoa_vinh_vien_luc: null,
              },
            },
          },
        },
      },
      orderBy: { ten_nhom: 'asc' },
    });

    return nhoms.map((n) => ({
      id: n.id,
      maNhom: n.ma_nhom,
      tenNhom: n.ten_nhom,
      hinhAnhMacDinh: n.hinh_anh_mac_dinh ?? null,
      soSanPham: n._count.hang_hoas,
    }));
  }

  async traCuuHangHoaPos(
    chiNhanhId: string,
    query: {
      search?: string;
      danhMucId?: string;
      trangThaiTon?: TrangThaiTonPos;
      page?: number;
      limit?: number;
    },
  ): Promise<KetQuaTraCuuHangHoaPos> {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit || 20)));
    const searchRaw = (query.search || '').trim();
    const searchKhongDau = boDauTiengViet(searchRaw);
    const trangThaiTonLoc: TrangThaiTonPos = query.trangThaiTon || 'TAT_CA';
    const homNay = this.tinhNgayHomNayVn();

    const chNguong = await this.prisma.cauHinh.findUnique({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: 'ton.nguong_an_toan_mac_dinh',
        },
      },
      select: { gia_tri: true },
    });
    const nguongAnToanMacDinh = Math.max(1, Number(chNguong?.gia_tri ?? 5));

    const where: Prisma.HangHoaWhereInput = {
      chi_nhanh_id: chiNhanhId,
      da_xoa_luc: null,
      da_xoa_vinh_vien_luc: null,
      ...(query.danhMucId ? { nhom_hang_id: query.danhMucId } : {}),
    };

    if (searchRaw) {
      where.OR = [
        { ten_khong_dau: { contains: searchKhongDau, mode: 'insensitive' } },
        { ten_hang: { contains: searchRaw, mode: 'insensitive' } },
        { ma_hang: { contains: searchRaw, mode: 'insensitive' } },
        { ma_vach: { contains: searchRaw, mode: 'insensitive' } },
        {
          don_vi_quy_dois: {
            some: {
              da_xoa_vinh_vien_luc: null,
              ma_vach: { contains: searchRaw, mode: 'insensitive' },
            },
          },
        },
      ];
    }

    // Chỉ select các trường công khai phục vụ bán hàng — tuyệt đối KHÔNG select gia_nhap / gia_von
    const hangHoas = await this.prisma.hangHoa.findMany({
      where,
      select: {
        id: true,
        ma_hang: true,
        ten_hang: true,
        hinh_anh: true,
        nhom_hang_id: true,
        loai_hang: true,
        don_vi_co_so: true,
        ma_vach: true,
        trang_thai: true,
        ton_toi_thieu: true,
        nhom_hang: {
          select: {
            ma_nhom: true,
            ten_nhom: true,
            hinh_anh_mac_dinh: true,
            trang_thai: true,
          },
        },
        don_vi_quy_dois: {
          where: { da_xoa_vinh_vien_luc: null },
          select: {
            id: true,
            ma_dv: true,
            ten_dv: true,
            he_so_quy_doi: true,
            ma_vach: true,
            gia_ban: true,
            la_co_so: true,
          },
          orderBy: [{ la_co_so: 'desc' }, { he_so_quy_doi: 'asc' }],
        },
        lo_hangs: {
          where: {
            so_luong_ton: { gt: 0 },
            trang_thai: { not: TrangThaiLo.HET_HAN },
            OR: [{ han_su_dung: null }, { han_su_dung: { gte: homNay } }],
          },
          select: {
            id: true,
            ma_lo: true,
            so_luong_ton: true,
            han_su_dung: true,
            trang_thai: true,
            ngay_nhap: true,
          },
          orderBy: [{ han_su_dung: 'asc' }, { ngay_nhap: 'asc' }],
        },
      },
      orderBy: [{ ten_hang: 'asc' }],
    });

    const thongKe = {
      tatCa: 0,
      conHang: 0,
      sapHet: 0,
      hetHang: 0,
    };

    const tatCaItems: SanPhamPosTraCuu[] = hangHoas.map((h) => {
      // Sắp xếp FEFO: han_su_dung ASC NULLS LAST, ngay_nhap ASC
      const loFefo = [...h.lo_hangs].sort((a, b) => {
        if (a.han_su_dung && b.han_su_dung) {
          const diff = a.han_su_dung.getTime() - b.han_su_dung.getTime();
          if (diff !== 0) return diff;
        } else if (a.han_su_dung && !b.han_su_dung) {
          return -1;
        } else if (!a.han_su_dung && b.han_su_dung) {
          return 1;
        }
        return a.ngay_nhap.getTime() - b.ngay_nhap.getTime();
      });

      const tonKhaDung = Number(
        loFefo.reduce((s, l) => s + Number(l.so_luong_ton), 0).toFixed(3),
      );
      const tonToiThieu = Number(h.ton_toi_thieu);
      const nguongSapHet = tonToiThieu > 0 ? tonToiThieu : nguongAnToanMacDinh;

      const trangThaiTon: 'CON_HANG' | 'SAP_HET' | 'HET_HANG' =
        tonKhaDung <= 0
          ? 'HET_HANG'
          : tonKhaDung <= nguongSapHet
            ? 'SAP_HET'
            : 'CON_HANG';

      thongKe.tatCa += 1;
      if (trangThaiTon === 'CON_HANG') thongKe.conHang += 1;
      else if (trangThaiTon === 'SAP_HET') thongKe.sapHet += 1;
      else thongKe.hetHang += 1;

      const donViList = h.don_vi_quy_dois.map((dv) => ({
        id: dv.id,
        maDv: dv.ma_dv,
        tenDv: dv.ten_dv,
        heSoQuyDoi: Number(dv.he_so_quy_doi),
        maVach: dv.ma_vach,
        giaBan: Number(dv.gia_ban),
        laCoSo: dv.la_co_so,
      }));

      const hsdGanNhat = loFefo.find((l) => l.han_su_dung)?.han_su_dung ?? null;

      return {
        id: h.id,
        maHang: h.ma_hang,
        tenHang: h.ten_hang,
        hinhAnh: h.hinh_anh ?? null,
        nhomHangId: h.nhom_hang_id,
        maNhom: h.nhom_hang?.ma_nhom || '',
        tenNhom: h.nhom_hang?.ten_nhom || '—',
        hinhAnhMacDinhNhom: h.nhom_hang?.hinh_anh_mac_dinh ?? null,
        loaiHang: h.loai_hang,
        donViCoSo: h.don_vi_co_so,
        maVachChinh:
          h.ma_vach ||
          donViList.find((d) => d.laCoSo)?.maVach ||
          donViList[0]?.maVach ||
          null,
        trangThai: h.trang_thai,
        trangThaiNhom: h.nhom_hang?.trang_thai || 'DANG_BAN',
        tonToiThieu,
        tonKhaDung,
        quyDoiTonHienThi: this.dinhDangQuyDoiTonPos(
          tonKhaDung,
          h.don_vi_co_so,
          donViList,
        ),
        trangThaiTon,
        hanSuDungGanNhat: hsdGanNhat ? hsdGanNhat.toISOString().slice(0, 10) : null,
        donViList,
      };
    });

    const daLoc =
      trangThaiTonLoc === 'TAT_CA'
        ? tatCaItems
        : tatCaItems.filter((item) => item.trangThaiTon === trangThaiTonLoc);

    const tongSo = daLoc.length;
    const tongTrang = Math.max(1, Math.ceil(tongSo / limit));
    const offset = (page - 1) * limit;
    const danhSach = daLoc.slice(offset, offset + limit);

    return {
      danhSach,
      tongSo,
      trang: page,
      gioiHan: limit,
      tongTrang,
      thongKe,
    };
  }

  async layChiTietTraCuuHangHoaPos(
    chiNhanhId: string,
    hangHoaId: string,
  ): Promise<SanPhamPosTraCuu> {
    const homNay = this.tinhNgayHomNayVn();
    const chNguong = await this.prisma.cauHinh.findUnique({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: 'ton.nguong_an_toan_mac_dinh',
        },
      },
      select: { gia_tri: true },
    });
    const nguongAnToanMacDinh = Math.max(1, Number(chNguong?.gia_tri ?? 5));

    const h = await this.prisma.hangHoa.findFirst({
      where: {
        id: hangHoaId,
        chi_nhanh_id: chiNhanhId,
        da_xoa_luc: null,
        da_xoa_vinh_vien_luc: null,
      },
      select: {
        id: true,
        ma_hang: true,
        ten_hang: true,
        hinh_anh: true,
        nhom_hang_id: true,
        loai_hang: true,
        don_vi_co_so: true,
        ma_vach: true,
        trang_thai: true,
        ton_toi_thieu: true,
        nhom_hang: {
          select: {
            ma_nhom: true,
            ten_nhom: true,
            hinh_anh_mac_dinh: true,
            trang_thai: true,
          },
        },
        don_vi_quy_dois: {
          where: { da_xoa_vinh_vien_luc: null },
          select: {
            id: true,
            ma_dv: true,
            ten_dv: true,
            he_so_quy_doi: true,
            ma_vach: true,
            gia_ban: true,
            la_co_so: true,
          },
          orderBy: [{ la_co_so: 'desc' }, { he_so_quy_doi: 'asc' }],
        },
        lo_hangs: {
          where: {
            so_luong_ton: { gt: 0 },
            trang_thai: { not: TrangThaiLo.HET_HAN },
            OR: [{ han_su_dung: null }, { han_su_dung: { gte: homNay } }],
          },
          select: {
            id: true,
            ma_lo: true,
            so_luong_ton: true,
            han_su_dung: true,
            trang_thai: true,
            ngay_nhap: true,
          },
          orderBy: [{ han_su_dung: 'asc' }, { ngay_nhap: 'asc' }],
        },
      },
    });

    if (!h) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy hàng hóa',
      });
    }

    const loFefo = [...h.lo_hangs].sort((a, b) => {
      if (a.han_su_dung && b.han_su_dung) {
        const diff = a.han_su_dung.getTime() - b.han_su_dung.getTime();
        if (diff !== 0) return diff;
      } else if (a.han_su_dung && !b.han_su_dung) {
        return -1;
      } else if (!a.han_su_dung && b.han_su_dung) {
        return 1;
      }
      return a.ngay_nhap.getTime() - b.ngay_nhap.getTime();
    });

    const tonKhaDung = Number(
      loFefo.reduce((s, l) => s + Number(l.so_luong_ton), 0).toFixed(3),
    );
    const tonToiThieu = Number(h.ton_toi_thieu);
    const nguongSapHet = tonToiThieu > 0 ? tonToiThieu : nguongAnToanMacDinh;
    const trangThaiTon: 'CON_HANG' | 'SAP_HET' | 'HET_HANG' =
      tonKhaDung <= 0
        ? 'HET_HANG'
        : tonKhaDung <= nguongSapHet
          ? 'SAP_HET'
          : 'CON_HANG';

    const donViList = h.don_vi_quy_dois.map((dv) => ({
      id: dv.id,
      maDv: dv.ma_dv,
      tenDv: dv.ten_dv,
      heSoQuyDoi: Number(dv.he_so_quy_doi),
      maVach: dv.ma_vach,
      giaBan: Number(dv.gia_ban),
      laCoSo: dv.la_co_so,
    }));

    const hsdGanNhat = loFefo.find((l) => l.han_su_dung)?.han_su_dung ?? null;

    return {
      id: h.id,
      maHang: h.ma_hang,
      tenHang: h.ten_hang,
      hinhAnh: h.hinh_anh ?? null,
      nhomHangId: h.nhom_hang_id,
      maNhom: h.nhom_hang?.ma_nhom || '',
      tenNhom: h.nhom_hang?.ten_nhom || '—',
      hinhAnhMacDinhNhom: h.nhom_hang?.hinh_anh_mac_dinh ?? null,
      loaiHang: h.loai_hang,
      donViCoSo: h.don_vi_co_so,
      maVachChinh:
        h.ma_vach ||
        donViList.find((d) => d.laCoSo)?.maVach ||
        donViList[0]?.maVach ||
        null,
      trangThai: h.trang_thai,
      trangThaiNhom: h.nhom_hang?.trang_thai || 'DANG_BAN',
      tonToiThieu,
      tonKhaDung,
      quyDoiTonHienThi: this.dinhDangQuyDoiTonPos(
        tonKhaDung,
        h.don_vi_co_so,
        donViList,
      ),
      trangThaiTon,
      hanSuDungGanNhat: hsdGanNhat ? hsdGanNhat.toISOString().slice(0, 10) : null,
      donViList,
      loHangList: loFefo.map((l) => ({
        id: l.id,
        maLo: l.ma_lo,
        soLuongTon: Number(l.so_luong_ton),
        hanSuDung: l.han_su_dung ? l.han_su_dung.toISOString().slice(0, 10) : null,
        trangThai: l.trang_thai,
      })),
    };
  }
}
