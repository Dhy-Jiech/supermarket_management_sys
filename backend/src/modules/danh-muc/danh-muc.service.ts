import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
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
        ORDER BY h.ten_hang ASC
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
            he_so_quy_doi: Number(d.he_so_quy_doi),
          })),
          tongTon,
        };
      }),
    };
  }

  /**
   * Quét mã vạch nhanh cho màn hình POS (FR-DM-05)
   */
  async quetMaVach(chiNhanhId: string, maVach: string) {
    // 1. Kiểm tra trong bảng don_vi_quy_doi (bao gồm cả đơn vị cơ sở)
    const donVi = await this.prisma.donViQuyDoi.findUnique({
      where: { ma_vach: maVach },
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

    if (donVi && donVi.hang_hoa.chi_nhanh_id === chiNhanhId) {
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
        loaiHang: donVi.hang_hoa.loai_hang,
        tenDonVi: donVi.ten_dv,
        heSoQuyDoi: heSo,
        giaBan: Number(donVi.gia_ban),
        laCoSo: donVi.la_co_so,
        tongTon: tongTonQuyDoi,
      };
    }

    // 2. Kiểm tra mã vạch trong HangHoa (nếu đơn vị cơ sở chưa trùng)
    const hangHoa = await this.prisma.hangHoa.findFirst({
      where: { chi_nhanh_id: chiNhanhId, ma_vach: maVach },
      include: {
        don_vi_quy_dois: true,
        lo_hangs: {
          where: { trang_thai: { not: TrangThaiLo.HET_HAN } },
        },
      },
    });

    if (hangHoa) {
      const dvCoSo = hangHoa.don_vi_quy_dois.find((d) => d.la_co_so) || hangHoa.don_vi_quy_dois[0];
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
        loaiHang: hangHoa.loai_hang,
        tenDonVi: hangHoa.don_vi_co_so,
        heSoQuyDoi: 1,
        giaBan: dvCoSo ? Number(dvCoSo.gia_ban) : 0,
        laCoSo: true,
        tongTon,
      };
    }

    throw new NotFoundException({
      maLoi: 'KHONG_TIM_THAY',
      thongDiep: `Không tìm thấy sản phẩm có mã vạch '${maVach}'`,
    });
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
          gia_ban: BigInt(Math.round(dto.giaBan)),
          la_co_so: true,
          tao_boi: creatorName,
        },
      });

      // 3. Tạo các đơn vị quy đổi khác nếu có
      if (dto.donViQuyDoiList && dto.donViQuyDoiList.length > 0) {
        for (const dv of dto.donViQuyDoiList) {
          await tx.donViQuyDoi.create({
            data: {
              hang_hoa_id: hangMoi.id,
              ma_dv: dv.maDv,
              ten_dv: dv.tenDv,
              he_so_quy_doi: dv.heSoQuyDoi,
              ma_vach: dv.maVach,
              gia_ban: BigInt(Math.round(dv.giaBan)),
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

    return this.prisma.hangHoa.update({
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
