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
import { LoaiHang, TrangThaiLo } from '@prisma/client';
import * as XLSX from 'xlsx';
import {
  khoiPhucBanGhi,
  xoaMemBanGhi,
  xoaVinhVienBanGhi,
} from '../../common/utils/xoa-mem.util';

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

  // ============================================================================
  // 1. NHÓM HÀNG (FR-DM-01)
  // ============================================================================
  async layDanhSachNhom(chiNhanhId: string, chiLayDaXoa = false) {
    return this.prisma.nhomHang.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        da_xoa_luc: chiLayDaXoa ? { not: null } : null,
      },
      include: {
        _count: {
          select: { hang_hoas: true },
        },
      },
      orderBy: chiLayDaXoa ? { da_xoa_luc: 'desc' } : { ma_nhom: 'asc' },
    });
  }

  async xoaMemNhom(chiNhanhId: string, id: string) {
    return xoaMemBanGhi(this.prisma.nhomHang, chiNhanhId, id, 'Nhóm hàng');
  }

  async khoiPhucNhom(chiNhanhId: string, id: string) {
    return khoiPhucBanGhi(this.prisma.nhomHang, chiNhanhId, id, 'Nhóm hàng');
  }

  async xoaVinhVienNhom(chiNhanhId: string, id: string) {
    return xoaVinhVienBanGhi(this.prisma.nhomHang, chiNhanhId, id, 'Nhóm hàng');
  }

  async taoNhom(chiNhanhId: string, creatorName: string, dto: TaoNhomHangDto) {
    const tonTai = await this.prisma.nhomHang.findFirst({
      where: { chi_nhanh_id: chiNhanhId, ma_nhom: dto.maNhom },
    });

    if (tonTai) {
      throw new ConflictException({
        maLoi: 'TRUNG_MA',
        thongDiep: `Mã nhóm hàng '${dto.maNhom}' đã tồn tại trong chi nhánh`,
      });
    }

    return this.prisma.nhomHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_nhom: dto.maNhom,
        ten_nhom: dto.tenNhom,
        mo_ta: dto.moTa,
        bat_buoc_lo: dto.batBuocLo ?? false,
        bat_buoc_han_dung: dto.batBuocHanDung ?? false,
        kieu_kiem_ke: dto.kieuKiemKe,
        muc_canh_bao_1: dto.mucCanhBao1 ?? 7,
        muc_canh_bao_2: dto.mucCanhBao2 ?? 30,
        chu_ky_kiem_ke: dto.chuKyKiemKe ?? 30,
        tao_boi: creatorName,
      },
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

    return this.prisma.nhomHang.update({
      where: { id },
      data: {
        ten_nhom: dto.tenNhom,
        mo_ta: dto.moTa,
        bat_buoc_lo: dto.batBuocLo,
        bat_buoc_han_dung: dto.batBuocHanDung,
        kieu_kiem_ke: dto.kieuKiemKe,
        muc_canh_bao_1: dto.mucCanhBao1,
        muc_canh_bao_2: dto.mucCanhBao2,
      },
    });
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
        SELECT h.id, h.ma_hang, h.ten_hang, h.ten_khong_dau, h.ma_vach, h.loai_hang, h.don_vi_co_so,
               h.ton_toi_thieu, h.nhom_hang_id, n.ten_nhom as nhom_hang_ten,
               COALESCE(SUM(l.so_luong_ton), 0) as tong_ton
        FROM hang_hoa h
        LEFT JOIN nhom_hang n ON h.nhom_hang_id = n.id
        LEFT JOIN lo_hang l ON h.id = l.hang_hoa_id AND l.trang_thai != 'HET_HAN'
        WHERE h.chi_nhanh_id = ${chiNhanhId}::uuid
          AND h.da_xoa_luc IS NULL
          AND (
            h.ten_khong_dau ILIKE ${'%' + keywordKhongDau + '%'}
            OR unaccent(h.ten_hang) ILIKE unaccent(${'%' + keyword + '%'})
            OR h.ma_hang ILIKE ${'%' + keyword + '%'}
            OR h.ma_vach ILIKE ${'%' + keyword + '%'}
            OR EXISTS (
              SELECT 1 FROM don_vi_quy_doi d 
              WHERE d.hang_hoa_id = h.id AND d.ma_vach ILIKE ${'%' + keyword + '%'}
            )
          )
        GROUP BY h.id, n.ten_nhom
        ORDER BY h.ten_hang ASC, h.tao_luc DESC
        OFFSET ${skip}
        LIMIT ${take};
      `;

      return hangHoas.map((h) => ({
        ...h,
        ton_toi_thieu: Number(h.ton_toi_thieu),
        tong_ton: Number(h.tong_ton),
      }));
    }

    const where: any = {
      chi_nhanh_id: chiNhanhId,
      da_xoa_luc: chiLayDaXoa ? { not: null } : null,
    };
    if (nhomHangId) where.nhom_hang_id = nhomHangId;
    if (loaiHang) where.loai_hang = loaiHang;

    const [danhSach, tongSo] = await Promise.all([
      this.prisma.hangHoa.findMany({
        where,
        include: {
          nhom_hang: { select: { id: true, ten_nhom: true, ma_nhom: true } },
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

    // 1. Kiểm tra trong bảng don_vi_quy_doi (bao gồm cả đơn vị cơ sở)
    const donVi = await this.prisma.donViQuyDoi.findUnique({
      where: { ma_vach: ma },
      include: {
        hang_hoa: {
          include: {
            nhom_hang: true,
            lo_hangs: {
              where: { trang_thai: { not: TrangThaiLo.HET_HAN } },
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

      return {
        hangHoaId: donVi.hang_hoa.id,
        donViId: donVi.id,
        maHang: donVi.hang_hoa.ma_hang,
        tenHang: donVi.hang_hoa.ten_hang,
        maVach: donVi.ma_vach,
        nhomHangId: donVi.hang_hoa.nhom_hang_id,
        tenNhom: donVi.hang_hoa.nhom_hang?.ten_nhom || '',
        loaiHang: donVi.hang_hoa.loai_hang,
        donViCoSo: donVi.hang_hoa.don_vi_co_so,
        tenDonVi: donVi.ten_dv,
        heSoQuyDoi: heSo,
        giaBan: Number(donVi.gia_ban),
        laCoSo: donVi.la_co_so,
        tongTon: tongTonQuyDoi,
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
          where: { trang_thai: { not: TrangThaiLo.HET_HAN } },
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
      return {
        hangHoaId: hangHoa.id,
        donViId: dvCoSo?.id || null,
        maHang: hangHoa.ma_hang,
        tenHang: hangHoa.ten_hang,
        maVach: hangHoa.ma_vach,
        nhomHangId: hangHoa.nhom_hang_id,
        tenNhom: hangHoa.nhom_hang?.ten_nhom || '',
        loaiHang: hangHoa.loai_hang,
        donViCoSo: hangHoa.don_vi_co_so,
        tenDonVi: hangHoa.don_vi_co_so,
        heSoQuyDoi: 1,
        giaBan: dvCoSo ? Number(dvCoSo.gia_ban) : 0,
        laCoSo: true,
        tongTon,
        nguonTraCuu: 'NOI_BO' as const,
      };
    }

    // 3. Tra cứu mở rộng (Open Food Facts API hoặc danh mục chuẩn fallback)
    const moRong = await this.traCuuMoRong(chiNhanhId, ma);
    if (moRong) {
      return moRong;
    }

    throw new NotFoundException({
      statusCode: 404,
      maLoi: 'KHONG_TIM_THAY',
      thongDiep: `Không tìm thấy sản phẩm có mã vạch '${ma}'`,
    });
  }

  private async traCuuMoRong(chiNhanhId: string, maVach: string) {
    let tenHangTimDuoc: string | null = null;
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
      }
    }

    if (!tenHangTimDuoc) {
      return null;
    }

    // Gán nhóm hàng phù hợp trong chi nhánh nếu có
    const nhomList = await this.prisma.nhomHang.findMany({
      where: { chi_nhanh_id: chiNhanhId, da_xoa_luc: null },
      orderBy: { ma_nhom: 'asc' },
    });
    let nhom = tenNhomGoiY
      ? nhomList.find((n) => n.ten_nhom.toLowerCase().includes(tenNhomGoiY!.toLowerCase()))
      : undefined;
    if (!nhom && nhomList.length > 0) {
      nhom = nhomList[0];
    }

    const hangHoaId = randomUUID();
    const donViId = randomUUID();

    return {
      hangHoaId,
      donViId,
      maHang: `EXT-${maVach.slice(-6)}`,
      tenHang: tenHangTimDuoc,
      maVach,
      nhomHangId: nhom?.id || '',
      tenNhom: nhom?.ten_nhom || 'Mở rộng',
      loaiHang: 'THUONG',
      donViCoSo: donViGoiY,
      tenDonVi: donViGoiY,
      heSoQuyDoi: 1,
      giaBan: giaBanGoiY,
      laCoSo: true,
      tongTon: 0,
      nguonTraCuu: 'MO_RONG' as const,
    };
  }

  async xoaMemHangHoa(chiNhanhId: string, id: string) {
    return xoaMemBanGhi(this.prisma.hangHoa, chiNhanhId, id, 'Hàng hóa');
  }

  async khoiPhucHangHoa(chiNhanhId: string, id: string) {
    return khoiPhucBanGhi(this.prisma.hangHoa, chiNhanhId, id, 'Hàng hóa');
  }

  async xoaVinhVienHangHoa(chiNhanhId: string, id: string) {
    return xoaVinhVienBanGhi(this.prisma.hangHoa, chiNhanhId, id, 'Hàng hóa');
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

  async taoHangHoa(chiNhanhId: string, creatorName: string, dto: TaoHangHoaDto) {
    const giaBanSo = dto.giaBan !== undefined ? Number(dto.giaBan) : Number(dto.giaBanCoSo ?? 0);
    if (isNaN(giaBanSo) || giaBanSo < 0) {
      throw new BadRequestException({ maLoi: 'DU_LIEU_KHONG_HOP_LE', thongDiep: 'Giá bán không hợp lệ' });
    }

    // Kiểm tra trùng mã hàng
    const tonTaiMa = await this.prisma.hangHoa.findFirst({
      where: { chi_nhanh_id: chiNhanhId, ma_hang: dto.maHang },
    });
    if (tonTaiMa) {
      throw new ConflictException({
        maLoi: 'TRUNG_MA',
        thongDiep: `Mã hàng '${dto.maHang}' đã tồn tại trong hệ thống`,
      });
    }

    // Kiểm tra trùng mã vạch
    if (dto.maVach) {
      const tonTaiMaVach = await this.prisma.donViQuyDoi.findUnique({
        where: { ma_vach: dto.maVach },
      });
      if (tonTaiMaVach) {
        throw new ConflictException({
          maLoi: 'TRUNG_MA',
          thongDiep: `Mã vạch '${dto.maVach}' đã được sử dụng`,
        });
      }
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
      // 1. Tạo hàng hóa
      const hangMoi = await tx.hangHoa.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_hang: dto.maHang,
          ten_hang: dto.tenHang,
          ten_khong_dau: tenKhongDau,
          ma_vach: dto.maVach,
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

    const updated = await this.prisma.hangHoa.update({
      where: { id },
      data: {
        ten_hang: dto.tenHang,
        ten_khong_dau: tenKhongDau,
        ma_vach: dto.maVach,
        nhom_hang_id: dto.nhomHangId,
        loai_hang: dto.loaiHang,
        ton_toi_thieu: dto.tonToiThieu,
        trang_thai: dto.trangThai,
      },
    });

    if (dto.donViQuyDoiList !== undefined) {
      await this.capNhatDanhSachDonViQuyDoi(id, 'system', dto.donViQuyDoiList);
    }

    return updated;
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
            },
          });
          if (trungMaVach) {
            throw new ConflictException({
              maLoi: 'TRUNG_MA_VACH',
              thongDiep: `Mã vạch '${item.maVach.trim()}' đã thuộc về một đơn vị khác`,
            });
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
}
