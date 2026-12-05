import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { KhoService } from '../kho/kho.service';
import {
  TaoKeHoachKiemKeDto,
  TaoPhieuKiemKeDto,
  DongDemKiemKeItemDto,
  GhiNhanDemDongDto,
  TaoPhieuDieuChinhDto,
  KhongDuyetPhieuDieuChinhDto,
  CanBangKhoKiemKeDto,
} from './dto/kiem-ke.dto';
import {
  KieuKiemKe,
  TrangThaiPhieu,
  LoaiHang,
  TrangThaiLo,
  LoaiCanhBao,
  NhomThongBao,
  MucDoNghiemTrong,
  Prisma,
} from '@prisma/client';

function epSo(val: unknown, macDinh = 0): number {
  if (val === null || val === undefined) return macDinh;
  if (typeof val === 'number') return Number.isFinite(val) ? val : macDinh;
  if (typeof val === 'bigint') return Number(val);
  if (typeof val === 'string') {
    const n = Number(val);
    return Number.isFinite(n) ? n : macDinh;
  }
  if (typeof val === 'object') {
    const obj = val as { toNumber?: () => number };
    if (typeof obj.toNumber === 'function') {
      const n = obj.toNumber();
      return Number.isFinite(n) ? n : macDinh;
    }
  }
  return macDinh;
}

@Injectable()
export class KiemKeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly khoService: KhoService,
  ) {}

  private chuanHoaPhieuKiemKe(phieu: any) {
    if (!phieu) return phieu;
    const dauNgay = new Date();
    dauNgay.setHours(0, 0, 0, 0);

    const chiTiets = Array.isArray(phieu.chi_tiet_kiem_kes)
      ? phieu.chi_tiet_kiem_kes.map((ct: any) => {
          const tonChot = epSo(ct.ton_chot, 0);
          const slSoSach = epSo(ct.sl_so_sach ?? ct.ton_chot, tonChot);
          const daDem = Boolean(ct.thoi_gian_dem);
          const slThucTe = daDem ? epSo(ct.sl_thuc_te, 0) : epSo(ct.sl_thuc_te, slSoSach);
          const chenhLech = daDem ? Number((slThucTe - slSoSach).toFixed(3)) : 0;
          const soLuongBanTrongCa = epSo(ct.so_luong_ban_trong_ca, 0);
          const hh = ct.hang_hoa || null;
          const lo = ct.lo_hang || null;

          const dsMaVach = new Set<string>();
          if (hh?.ma_vach) dsMaVach.add(String(hh.ma_vach));
          if (Array.isArray(hh?.don_vi_quy_dois)) {
            for (const dv of hh.don_vi_quy_dois) {
              if (dv?.ma_vach) dsMaVach.add(String(dv.ma_vach));
            }
          }

          let soNgayConLai: number | null = null;
          let trangThaiHanLo: string | null = lo?.trang_thai ?? null;
          if (lo?.han_su_dung) {
            const hsd = new Date(lo.han_su_dung);
            hsd.setHours(0, 0, 0, 0);
            soNgayConLai = Math.ceil(
              (hsd.getTime() - dauNgay.getTime()) / 86400_000,
            );
            const muc1 = epSo(lo.muc_canh_bao_1, 7);
            const muc2 = epSo(lo.muc_canh_bao_2, 15);
            if (soNgayConLai < 0) trangThaiHanLo = TrangThaiLo.HET_HAN;
            else if (soNgayConLai <= muc1) trangThaiHanLo = TrangThaiLo.CAN_DATE_1;
            else if (soNgayConLai <= muc2) trangThaiHanLo = TrangThaiLo.CAN_DATE_2;
            else trangThaiHanLo = TrangThaiLo.CON_HAN;
          }

          return {
            ...ct,
            ton_chot: tonChot,
            sl_so_sach: slSoSach,
            sl_thuc_te: slThucTe,
            chenh_lech: chenhLech,
            tonHeThong: slSoSach,
            tonChot,
            slSoSach,
            tonLyThuyetTaiThoiDiem: daDem ? slSoSach : null,
            slThucTe,
            soLuongThucTeDem: daDem ? slThucTe : null,
            soLuongBanTrongCa,
            thoiDiemDem: ct.thoi_gian_dem ? new Date(ct.thoi_gian_dem).toISOString() : null,
            daDem,
            chenhLech,
            danhSachMaVach: Array.from(dsMaVach),
            nhomHangId: hh?.nhom_hang_id ?? hh?.nhom_hang?.id ?? null,
            tenNhom: hh?.nhom_hang?.ten_nhom ?? null,
            soNgayConLai,
            trangThaiHanLo,
            lo_hang: lo
              ? {
                  ...lo,
                  so_luong_ton: epSo(lo.so_luong_ton, 0),
                  gia_von: epSo(lo.gia_von, 0),
                }
              : null,
          };
        })
      : undefined;

    const tongSoDong = Array.isArray(chiTiets)
      ? chiTiets.length
      : epSo(phieu._count?.chi_tiet_kiem_kes, 0);
    const soDongDaDem = Array.isArray(chiTiets)
      ? chiTiets.filter((c: any) => c.daDem).length
      : 0;
    const soDongChenhLech = Array.isArray(chiTiets)
      ? chiTiets.filter((c: any) => c.daDem && Math.abs(c.chenhLech) >= 0.001).length
      : 0;

    return {
      ...phieu,
      loaiPhieu: phieu.loai_phieu || 'DOT_XUAT',
      caLamViecId: phieu.ca_lam_viec_id ?? null,
      maCa: phieu.ca_lam_viec?.ma_ca ?? null,
      mocKetCa: phieu.moc_ket_ca
        ? new Date(phieu.moc_ket_ca).toISOString()
        : phieu.ca_lam_viec?.moc_ket_ca
          ? new Date(phieu.ca_lam_viec.moc_ket_ca).toISOString()
          : null,
      tongSoDong,
      soDongDaDem,
      soDongChenhLech,
      ...(chiTiets !== undefined ? { chi_tiet_kiem_kes: chiTiets } : {}),
    };
  }

  // ============================================================================
  // 1. KẾ HOẠCH KIỂM KÊ & NHẮC LỊCH (FR-KK-01)
  // ============================================================================
  /**
   * Tạo kế hoạch kiểm kê: loaiKiemKe mặc định theo nhom_hang.kieu_kiem_ke (FR-KK-01)
   */
  async taoKeHoachKiemKe(
    chiNhanhId: string,
    nguoiLapId: string,
    hoTenNguoiLap: string,
    dto: TaoKeHoachKiemKeDto,
  ) {
    if (dto.nhomHangId) {
      const nhom = await this.prisma.nhomHang.findFirst({
        where: { id: dto.nhomHangId, chi_nhanh_id: chiNhanhId },
      });
      if (!nhom) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Không tìm thấy nhóm hàng ${dto.nhomHangId}`,
        });
      }
    }

    // Chuẩn hóa 1 luồng kiểm kê duy nhất theo lô FEFO (giữ tương thích ngược với dữ liệu cũ trong DB)
    const loaiKiemKe = KieuKiemKe.CHI_TIET;

    const maKh = `KHKK-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const keHoach = await this.prisma.keHoachKiemKe.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_kh: maKh,
        ngay_bat_dau: new Date(dto.ngayBatDau),
        ngay_ket_thuc: dto.ngayKetThuc ? new Date(dto.ngayKetThuc) : null,
        loai_kiem_ke: loaiKiemKe,
        nhom_hang_id: dto.nhomHangId || null,
        khu_vuc: dto.khuVuc || null,
        nguoi_lap_id: nguoiLapId,
        tao_boi: hoTenNguoiLap,
        ...(dto.nguoiThucHienIds && dto.nguoiThucHienIds.length > 0
          ? {
              ke_hoach_thuc_hiens: {
                create: dto.nguoiThucHienIds.map((tkId) => ({
                  tai_khoan_id: tkId,
                })),
              },
            }
          : {}),
      },
      include: {
        nhom_hang: true,
        nguoi_lap: { select: { id: true, ho_ten: true, ten_dang_nhap: true } },
        ke_hoach_thuc_hiens: {
          include: {
            tai_khoan: {
              select: { id: true, ho_ten: true, ten_dang_nhap: true },
            },
          },
        },
      },
    });

    return keHoach;
  }

  async layDanhSachKeHoachKiemKe(chiNhanhId: string, nhomHangId?: string) {
    return this.prisma.keHoachKiemKe.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        ...(nhomHangId ? { nhom_hang_id: nhomHangId } : {}),
      },
      include: {
        nhom_hang: true,
        nguoi_lap: { select: { id: true, ho_ten: true, ten_dang_nhap: true } },
        ke_hoach_thuc_hiens: {
          include: {
            tai_khoan: {
              select: { id: true, ho_ten: true, ten_dang_nhap: true },
            },
          },
        },
        phieu_kiem_kes: {
          select: { id: true, ma_phieu: true, trang_thai: true, chot_luc: true },
        },
      },
      orderBy: { tao_luc: 'desc' },
    });
  }

  /**
   * Job nhắc lịch kiểm kê theo chu_ky_kiem_ke của nhóm hàng (FR-KK-01, Mục 4.3)
   */
  async jobNhacLichKiemKe(chiNhanhId: string) {
    const batDauLuc = new Date();
    const nhomHangs = await this.prisma.nhomHang.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        chu_ky_kiem_ke: { gt: 0 },
      },
    });

    const nhomCanKiemKe: Array<{
      nhomHangId: string;
      tenNhom: string;
      chuKyNgay: number;
      soNgayChuaKiem: number;
    }> = [];

    for (const nhom of nhomHangs) {
      const soNgayChuKy = Number(nhom.chu_ky_kiem_ke) || 7;

      const phieuCuoi = await this.prisma.phieuKiemKe.findFirst({
        where: {
          chi_nhanh_id: chiNhanhId,
          trang_thai: TrangThaiPhieu.HOAN_TAT,
          ke_hoach: { nhom_hang_id: nhom.id },
        },
        orderBy: { chot_luc: 'desc' },
      });

      const soNgayChuaKiem = phieuCuoi
        ? Math.floor(
            (Date.now() - phieuCuoi.chot_luc.getTime()) / (1000 * 60 * 60 * 24),
          )
        : soNgayChuKy;

      if (soNgayChuaKiem >= soNgayChuKy) {
        nhomCanKiemKe.push({
          nhomHangId: nhom.id,
          tenNhom: nhom.ten_nhom,
          chuKyNgay: soNgayChuKy,
          soNgayChuaKiem,
        });
      }
    }

    const ketQua = {
      soNhomDenHan: nhomCanKiemKe.length,
      nhomCanKiemKe,
      thoiGianQuet: new Date().toISOString(),
    };

    await this.prisma.lanChayJob.create({
      data: {
        ten_job: 'nhac-lich-kiem-ke',
        bat_dau_luc: batDauLuc,
        ket_thuc_luc: new Date(),
        trang_thai: 'THANH_CONG',
        ket_qua: ketQua,
      },
    });

    return ketQua;
  }

  // ============================================================================
  // 2. BẮT ĐẦU PHIẾU KIỂM KÊ & CHỐT TỒN SỔ SÁCH (FR-KK-02)
  // ============================================================================
  /**
   * Bắt đầu phiếu kiểm kê: chốt tồn sổ sách trong transaction REPEATABLE READ,
   * sinh chi_tiet_kiem_ke cho mọi hàng/lô trong phạm vi với ton_chot, đặt chot_luc (FR-KK-02).
   * Cửa hàng vẫn bán hàng bình thường trong lúc kiểm kê.
   */
  async taoPhieuKiemKe(
    chiNhanhId: string,
    nguoiKiemId: string,
    hoTenNguoiKiem: string,
    dto: TaoPhieuKiemKeDto,
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        let keHoach = dto.keHoachId
          ? await tx.keHoachKiemKe.findFirst({
              where: { id: dto.keHoachId, chi_nhanh_id: chiNhanhId },
            })
          : null;

        if (dto.keHoachId && !keHoach) {
          throw new NotFoundException({
            maLoi: 'KHONG_TIM_THAY',
            thongDiep: `Không tìm thấy kế hoạch kiểm kê ${dto.keHoachId}`,
          });
        }

        if (!keHoach) {
          keHoach = await tx.keHoachKiemKe.create({
            data: {
              chi_nhanh_id: chiNhanhId,
              ma_kh: `KHKK-POS-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              ngay_bat_dau: new Date(),
              loai_kiem_ke: KieuKiemKe.CHI_TIET,
              nhom_hang_id: dto.nhomHangId || null,
              khu_vuc: dto.khuVuc || 'Kiểm kê kho tại quầy POS',
              nguoi_lap_id: nguoiKiemId,
              tao_boi: hoTenNguoiKiem,
            },
          });
        }

        const chotLuc = new Date();
        const mocQuaHan30Ngay = new Date();
        mocQuaHan30Ngay.setHours(0, 0, 0, 0);
        mocQuaHan30Ngay.setDate(mocQuaHan30Ngay.getDate() - 30);

        const hangHoas = await tx.hangHoa.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            da_xoa_luc: null,
            da_xoa_vinh_vien_luc: null,
            trang_thai: 'DANG_BAN',
            loai_hang: { notIn: [LoaiHang.DICH_VU, LoaiHang.COMBO] },
            ...(keHoach.nhom_hang_id
              ? { nhom_hang_id: keHoach.nhom_hang_id }
              : {}),
          },
          include: {
            nhom_hang: { select: { id: true, ten_nhom: true } },
            don_vi_quy_dois: {
              where: { da_xoa_vinh_vien_luc: null },
              select: { id: true, ma_vach: true, ten_dv: true, la_co_so: true },
            },
            lo_hangs: {
              where: {
                OR: [
                  { so_luong_ton: { gt: 0 } },
                  { han_su_dung: null },
                  { han_su_dung: { gte: mocQuaHan30Ngay } },
                ],
              },
              orderBy: [{ han_su_dung: 'asc' }, { ngay_nhap: 'asc' }],
            },
          },
          orderBy: { ten_hang: 'asc' },
        });

        const chiTietInput: Array<{
          hang_hoa_id: string;
          lo_hang_id: string | null;
          ton_chot: number;
          thoi_gian_dem: Date;
          sl_so_sach: number;
          sl_thuc_te: number;
          chenh_lech: number;
          tao_boi: string;
        }> = [];

        for (const hh of hangHoas) {
          // Luồng kiểm kê thống nhất: luôn liệt kê đầy đủ từng lô FEFO & HSD (nếu chưa có lô thì tạo 1 dòng tổng tồn 0)
          if (hh.lo_hangs.length > 0) {
            for (const lo of hh.lo_hangs) {
              const tonLo = epSo(lo.so_luong_ton, 0);
              chiTietInput.push({
                hang_hoa_id: hh.id,
                lo_hang_id: lo.id,
                ton_chot: tonLo,
                thoi_gian_dem: chotLuc,
                sl_so_sach: tonLo,
                sl_thuc_te: tonLo,
                chenh_lech: 0,
                tao_boi: hoTenNguoiKiem,
              });
            }
          } else {
            chiTietInput.push({
              hang_hoa_id: hh.id,
              lo_hang_id: null,
              ton_chot: 0,
              thoi_gian_dem: chotLuc,
              sl_so_sach: 0,
              sl_thuc_te: 0,
              chenh_lech: 0,
              tao_boi: hoTenNguoiKiem,
            });
          }
        }

        const maPhieu = `PKK-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const phieu = await tx.phieuKiemKe.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            ma_phieu: maPhieu,
            ke_hoach_id: keHoach.id,
            thoi_gian_bat_dau: chotLuc,
            chot_luc: chotLuc,
            nguoi_kiem_id: nguoiKiemId,
            trang_thai: TrangThaiPhieu.CHO_DUYET,
            tao_boi: hoTenNguoiKiem,
            chi_tiet_kiem_kes: {
              create: chiTietInput,
            },
          },
          include: {
            ke_hoach: { include: { nhom_hang: true } },
            chi_tiet_kiem_kes: {
              include: {
                hang_hoa: {
                  include: {
                    nhom_hang: {
                  select: {
                    id: true,
                    ma_nhom: true,
                    ten_nhom: true,
                    hinh_anh_mac_dinh: true,
                  },
                },
                    don_vi_quy_dois: {
                      where: { da_xoa_vinh_vien_luc: null },
                      select: { id: true, ma_vach: true, ten_dv: true, la_co_so: true },
                    },
                  },
                },
                lo_hang: true,
              },
            },
          },
        });

        return this.chuanHoaPhieuKiemKe(phieu);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      },
    );
  }

  // ============================================================================
  // 3. CẬP NHẬT SỐ ĐẾM CUỐN CHIẾU (FR-KK-03)
  // ============================================================================
  /**
   * PUT /phieu-kiem-ke/:id/dong — Kiểm kê cuốn chiếu bằng máy quét:
   * - Idempotent theo id dòng hoặc (hangHoaId, loHangId).
   * - Bản ghi có thoiGianDem mới hơn ghi đè bản cũ; bản cũ hơn không ghi đè bản mới hơn.
   */
  async capNhatDongKiemKe(
    chiNhanhId: string,
    phieuId: string,
    hoTenNguoiKiem: string,
    danhSachDong: DongDemKiemKeItemDto[],
  ) {
    if (!Array.isArray(danhSachDong) || danhSachDong.length === 0) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Danh sách dòng đếm kiểm kê không được rỗng',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const phieu = await tx.phieuKiemKe.findFirst({
        where: { id: phieuId, chi_nhanh_id: chiNhanhId },
        include: { chi_tiet_kiem_kes: true },
      });

      if (!phieu) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Không tìm thấy phiếu kiểm kê ${phieuId}`,
        });
      }

      if (
        phieu.trang_thai === TrangThaiPhieu.HOAN_TAT ||
        phieu.trang_thai === TrangThaiPhieu.DA_HUY
      ) {
        throw new ConflictException({
          maLoi: 'TRANG_THAI_KHONG_HOP_LE',
          thongDiep: `Phiếu kiểm kê đang ở trạng thái ${phieu.trang_thai}, không thể cập nhật số đếm`,
        });
      }

      const ketQuaCapNhat: any[] = [];

      for (const item of danhSachDong) {
        const thoiGianDemMoi = item.thoiGianDem
          ? new Date(item.thoiGianDem)
          : new Date();
        const slThucTeMoi = Number(item.slThucTe.toFixed(3));

        let dongHienTai = item.id
          ? phieu.chi_tiet_kiem_kes.find((d) => d.id === item.id)
          : undefined;

        if (!dongHienTai) {
          dongHienTai = phieu.chi_tiet_kiem_kes.find(
            (d) =>
              d.hang_hoa_id === item.hangHoaId &&
              (item.loHangId
                ? d.lo_hang_id === item.loHangId
                : true),
          );
        }

        if (dongHienTai) {
          // Chỉ ghi đè nếu thoiGianDem mới >= thoi_gian_dem hiện có (FR-KK-03)
          if (
            thoiGianDemMoi.getTime() >= dongHienTai.thoi_gian_dem.getTime()
          ) {
            const capNhat = await tx.chiTietKiemKe.update({
              where: { id: dongHienTai.id },
              data: {
                sl_thuc_te: slThucTeMoi,
                thoi_gian_dem: thoiGianDemMoi,
                ...(item.loHangId ? { lo_hang_id: item.loHangId } : {}),
                ...(item.ghiChu !== undefined ? { ghi_chu: item.ghiChu } : {}),
              },
            });
            // Đồng bộ trong bộ nhớ cho các vòng lặp tiếp theo
            dongHienTai.sl_thuc_te = capNhat.sl_thuc_te;
            dongHienTai.thoi_gian_dem = capNhat.thoi_gian_dem;
            ketQuaCapNhat.push(capNhat);
          } else {
            // Bản ghi gửi đến có thoiGianDem cũ hơn bản hiện có -> giữ nguyên bản mới hơn
            ketQuaCapNhat.push(dongHienTai);
          }
        } else {
          // Chưa có dòng trong phiếu -> tạo mới (idempotent theo item.id nếu truyền UUID hợp lệ)
          const tonChot = item.loHangId
            ? Number(
                (
                  await tx.loHang.findUnique({
                    where: { id: item.loHangId },
                  })
                )?.so_luong_ton ?? 0,
              )
            : 0;

          const taoMoi = await tx.chiTietKiemKe.create({
            data: {
              ...(item.id ? { id: item.id } : {}),
              phieu_id: phieu.id,
              hang_hoa_id: item.hangHoaId,
              lo_hang_id: item.loHangId || null,
              ton_chot: tonChot,
              sl_so_sach: tonChot,
              sl_thuc_te: slThucTeMoi,
              chenh_lech: Number((slThucTeMoi - tonChot).toFixed(3)),
              thoi_gian_dem: thoiGianDemMoi,
              ghi_chu: item.ghiChu || null,
              tao_boi: hoTenNguoiKiem,
            },
          });
          phieu.chi_tiet_kiem_kes.push(taoMoi);
          ketQuaCapNhat.push(taoMoi);
        }
      }

      return {
        phieuId: phieu.id,
        soDongCapNhat: ketQuaCapNhat.length,
        dong: ketQuaCapNhat,
      };
    });
  }

  /**
   * Ghi nhận kết quả đếm cho từng dòng hàng/lô tại thời điểm T riêng (PATCH /phieu-kiem-ke/:id/dong/:dongId).
   * - Lưu thoi_gian_dem = T riêng trên dòng đó
   * - Gọi KhoService.tinhTonLyThuyetTaiThoiDiem(..., T) từ Thẻ kho (bien_dong_ton)
   * - Tính ngay chenh_lech = slThucTe - tonLyThuyetTaiThoiDiem
   * - Tự chuyển phiếu từ CHO_KIEM_DEM -> DANG_KIEM_DEM
   */
  async ghiNhanDemDong(
    chiNhanhId: string,
    phieuId: string,
    dongId: string,
    nguoiDemTen: string,
    dto: GhiNhanDemDongDto,
  ) {
    if (dto.slThucTe < 0) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Số lượng thực tế đếm không được âm',
      });
    }

    const thoiDiemDem = dto.thoiDiemDem ? new Date(dto.thoiDiemDem) : new Date();
    if (Number.isNaN(thoiDiemDem.getTime())) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Thời điểm đếm không hợp lệ',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const phieu = await tx.phieuKiemKe.findFirst({
        where: { id: phieuId, chi_nhanh_id: chiNhanhId },
      });
      if (!phieu) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Không tìm thấy phiếu kiểm kê ${phieuId}`,
        });
      }
      if (
        phieu.trang_thai === TrangThaiPhieu.HOAN_TAT ||
        phieu.trang_thai === TrangThaiPhieu.DA_HUY
      ) {
        throw new ConflictException({
          maLoi: 'TRANG_THAI_KHONG_HOP_LE',
          thongDiep: `Phiếu kiểm kê đang ở trạng thái ${phieu.trang_thai}, không thể cập nhật số đếm`,
        });
      }

      const dong = await tx.chiTietKiemKe.findFirst({
        where: { id: dongId, phieu_id: phieu.id },
        include: { hang_hoa: true, lo_hang: true },
      });
      if (!dong) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Không tìm thấy dòng kiểm kê ${dongId}`,
        });
      }

      const tonLyThuyet = await this.khoService.tinhTonLyThuyetTaiThoiDiem(
        chiNhanhId,
        dong.hang_hoa_id,
        dong.lo_hang_id,
        thoiDiemDem,
        tx,
      );
      const slThucTe = Number(Number(dto.slThucTe).toFixed(3));
      const chenhLech = Number((slThucTe - tonLyThuyet).toFixed(3));

      const dongCapNhat = await tx.chiTietKiemKe.update({
        where: { id: dong.id },
        data: {
          thoi_gian_dem: thoiDiemDem,
          sl_so_sach: tonLyThuyet,
          sl_thuc_te: slThucTe,
          chenh_lech: chenhLech,
          ghi_chu: dto.ghiChu !== undefined ? dto.ghiChu : dong.ghi_chu,
          tao_boi: nguoiDemTen,
          phien_ban: { increment: 1 },
        },
        include: { hang_hoa: true, lo_hang: true },
      });

      if (phieu.trang_thai === TrangThaiPhieu.CHO_KIEM_DEM) {
        await tx.phieuKiemKe.update({
          where: { id: phieu.id },
          data: {
            trang_thai: TrangThaiPhieu.DANG_KIEM_DEM,
            phien_ban: { increment: 1 },
          },
        });
      }

      const tatCaDong = await tx.chiTietKiemKe.findMany({
        where: { phieu_id: phieu.id },
        select: { id: true, thoi_gian_dem: true, chenh_lech: true },
      });
      const soDongDaDem = tatCaDong.filter((d) => d.thoi_gian_dem !== null).length;
      const soDongChenhLech = tatCaDong.filter(
        (d) => d.thoi_gian_dem !== null && Math.abs(Number(d.chenh_lech)) >= 0.001,
      ).length;

      return {
        dong: {
          ...dongCapNhat,
          thoiDiemDem: thoiDiemDem.toISOString(),
          tonLyThuyetTaiThoiDiem: tonLyThuyet,
          soLuongThucTeDem: slThucTe,
          slSoSach: tonLyThuyet,
          slThucTe,
          chenhLech,
          daDem: true,
        },
        tienDo: {
          tongSoDong: tatCaDong.length,
          soDongDaDem,
          soDongChenhLech,
        },
      };
    });
  }

  /**
   * Hoàn tất kiểm đếm & Gửi duyệt chênh lệch (POST /phieu-kiem-ke/:id/gui-duyet).
   * - Yêu cầu đã đếm đủ các dòng trong lệnh kiểm kê.
   * - Nếu 0 dòng lệch -> tự động hoàn tất HOAN_TAT.
   * - Nếu có chênh lệch -> chuyển CHO_DUYET, sinh PhieuDieuChinh CHO_DUYET và gửi cảnh báo cho QUAN_LY.
   */
  async guiDuyetPhieuKiemKe(
    chiNhanhId: string,
    phieuId: string,
    nguoiGuiId: string,
    hoTenNguoiGui: string,
    lyDo?: string,
  ) {
    const phieu = await this.prisma.phieuKiemKe.findFirst({
      where: { id: phieuId, chi_nhanh_id: chiNhanhId },
      include: {
        chi_tiet_kiem_kes: true,
        phieu_dieu_chinhs: true,
      },
    });
    if (!phieu) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: `Không tìm thấy phiếu kiểm kê ${phieuId}`,
      });
    }
    if (phieu.trang_thai === TrangThaiPhieu.HOAN_TAT) {
      return this.layChiTietPhieuKiemKe(chiNhanhId, phieuId);
    }

    const soChuaDem = phieu.chi_tiet_kiem_kes.filter((d) => !d.thoi_gian_dem).length;
    if (soChuaDem > 0) {
      throw new UnprocessableEntityException({
        maLoi: 'CHUA_DEM_DU',
        thongDiep: `Còn ${soChuaDem} dòng chưa ghi nhận số lượng thực tế. Vui lòng kiểm đếm đủ trước khi gửi duyệt.`,
      });
    }

    const doiSoat = await this.doiSoatPhieuKiemKe(chiNhanhId, phieuId);

    if (doiSoat.soDongChenhLech === 0) {
      await this.prisma.phieuKiemKe.update({
        where: { id: phieu.id },
        data: { trang_thai: TrangThaiPhieu.HOAN_TAT },
      });
      return this.layChiTietPhieuKiemKe(chiNhanhId, phieuId);
    }

    const daCoPdcChoDuyet = phieu.phieu_dieu_chinhs.some(
      (p) => p.trang_thai === TrangThaiPhieu.CHO_DUYET,
    );
    if (!daCoPdcChoDuyet) {
      await this.taoPhieuDieuChinh(chiNhanhId, nguoiGuiId, hoTenNguoiGui, {
        phieuKiemKeId: phieu.id,
        lyDo:
          (lyDo || '').trim() ||
          `Đề nghị duyệt cân bằng chênh lệch kiểm kê (${phieu.ma_phieu})`,
      });
    }

    await this.prisma.phieuKiemKe.update({
      where: { id: phieu.id },
      data: { trang_thai: TrangThaiPhieu.CHO_DUYET },
    });

    await this.prisma.canhBao.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        loai: LoaiCanhBao.TON_THAP,
        nhom_thong_bao: NhomThongBao.TON_KHO,
        muc_do_nghiem_trong: MucDoNghiemTrong.KHAN_CAP,
        tieu_de: `Chờ duyệt chênh lệch kiểm kê ${phieu.ma_phieu}`,
        noi_dung: `${hoTenNguoiGui} đã hoàn tất kiểm đếm ${phieu.ma_phieu}, phát hiện ${doiSoat.soDongChenhLech} dòng chênh lệch cần Quản lý duyệt cân bằng kho.`,
        muc_do: 3,
      },
    });

    return this.layChiTietPhieuKiemKe(chiNhanhId, phieuId);
  }

  // ============================================================================
  // 4. ĐỐI SOÁT KIỂM KÊ CUỐN CHIẾU TRONG LÚC BÁN HÀNG (FR-KK-04, CQ-04)
  // ============================================================================
  /**
   * Công thức đối soát kiểm kê:
   * - Với Lệnh kiểm kê giao ca (GIAO_CA): tính trực tiếp tồn lý thuyết tại thoi_gian_dem từ Thẻ kho (bien_dong_ton <= T).
   * - Với kiểm kê cuốn chiếu cũ (DOT_XUAT): sl_so_sach = ton_chot + SUM(bien_dong_ton) trong (chot_luc, thoi_gian_dem].
   * chenh_lech = sl_thuc_te - sl_so_sach.
   */
  async doiSoatPhieuKiemKe(chiNhanhId: string, phieuId: string) {
    return this.prisma.$transaction(async (tx) => {
      const phieu = await tx.phieuKiemKe.findFirst({
        where: { id: phieuId, chi_nhanh_id: chiNhanhId },
        include: {
          chi_tiet_kiem_kes: {
            include: {
              hang_hoa: true,
              lo_hang: true,
            },
          },
        },
      });

      if (!phieu) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Không tìm thấy phiếu kiểm kê ${phieuId}`,
        });
      }

      const tatCaDong: any[] = [];
      const danhSachChenhLech: any[] = [];

      for (const dong of phieu.chi_tiet_kiem_kes) {
        let slSoSach: number;
        let slThucTe = Number(dong.sl_thuc_te);
        let chenhLech: number;
        let tongBienDongGiuaGio = 0;
        const tonChot = Number(dong.ton_chot);

        if (phieu.loai_phieu === 'GIAO_CA') {
          if (!dong.thoi_gian_dem) {
            slSoSach = Number(dong.sl_so_sach);
            chenhLech = 0;
          } else {
            slSoSach = await this.khoService.tinhTonLyThuyetTaiThoiDiem(
              chiNhanhId,
              dong.hang_hoa_id,
              dong.lo_hang_id,
              dong.thoi_gian_dem,
              tx,
            );
            chenhLech = Number((slThucTe - slSoSach).toFixed(3));
          }
        } else {
          const mocDem = dong.thoi_gian_dem ?? phieu.chot_luc;
          const bienDongs = await tx.bienDongTon.findMany({
            where: {
              chi_nhanh_id: chiNhanhId,
              hang_hoa_id: dong.hang_hoa_id,
              ...(dong.lo_hang_id ? { lo_hang_id: dong.lo_hang_id } : {}),
              thoi_gian: {
                gt: phieu.chot_luc,
                lte: mocDem,
              },
            },
            select: { so_luong: true },
          });

          tongBienDongGiuaGio = bienDongs.reduce(
            (acc, b) => acc + Number(b.so_luong),
            0,
          );

          slSoSach = Number((tonChot + tongBienDongGiuaGio).toFixed(3));
          chenhLech = Number((slThucTe - slSoSach).toFixed(3));
        }

        const dongCapNhat = await tx.chiTietKiemKe.update({
          where: { id: dong.id },
          data: {
            sl_so_sach: slSoSach,
            chenh_lech: chenhLech,
          },
          include: {
            hang_hoa: true,
            lo_hang: true,
          },
        });

        const itemKetQua = {
          ...dongCapNhat,
          tonChot,
          tongBienDongGiuaGio: Number(tongBienDongGiuaGio.toFixed(3)),
          slSoSach,
          slThucTe,
          chenhLech,
        };

        tatCaDong.push(itemKetQua);
        if (Math.abs(chenhLech) >= 0.001) {
          danhSachChenhLech.push(itemKetQua);
        }
      }

      return {
        phieuId: phieu.id,
        maPhieu: phieu.ma_phieu,
        chotLuc: phieu.chot_luc,
        tongSoDong: tatCaDong.length,
        soDongChenhLech: danhSachChenhLech.length,
        danhSachChenhLech,
        tatCaDong,
      };
    });
  }

  // ============================================================================
  // 5. LẬP, DUYỆT & TỪ CHỐI PHIẾU ĐIỀU CHỈNH TỒN KHO (FR-KK-05, CQ-05)
  // ============================================================================
  /**
   * Lập phiếu điều chỉnh trạng thái CHO_DUYET (FR-KK-05):
   * - Bắt buộc có lyDo (thiếu trả 422 THIEU_LY_DO).
   * - Hỗ trợ Idempotency-Key qua bảng khoa_chong_trung.
   */
  async taoPhieuDieuChinh(
    chiNhanhId: string,
    nguoiLapId: string,
    hoTenNguoiLap: string,
    dto: TaoPhieuDieuChinhDto,
    idempotencyKey?: string,
  ) {
    if (idempotencyKey) {
      const daXuLy = await this.prisma.khoaChongTrung.findUnique({
        where: {
          khoa_pham_vi: {
            khoa: idempotencyKey,
            pham_vi: 'PHIEU_DIEU_CHINH',
          },
        },
      });
      if (daXuLy && daXuLy.ket_qua) {
        const phanHoiObj = daXuLy.ket_qua as any;
        if (phanHoiObj?.id) {
          return this.layChiTietPhieuDieuChinh(chiNhanhId, phanHoiObj.id);
        }
        return daXuLy.ket_qua;
      }
    }

    const lyDoTrim = (dto.lyDo || '').trim();
    if (!lyDoTrim) {
      throw new UnprocessableEntityException({
        maLoi: 'THIEU_LY_DO',
        thongDiep: 'Lập phiếu điều chỉnh tồn kho bắt buộc phải có lý do (FR-KK-05)',
      });
    }

    // Nếu truyền phieuKiemKeId: luôn chạy đối soát mới nhất để hỗ trợ cả client gửi chenhLech hoặc slThucTe
    let ketQuaDoiSoat: Awaited<ReturnType<KiemKeService['doiSoatPhieuKiemKe']>> | null =
      null;
    if (dto.phieuKiemKeId) {
      ketQuaDoiSoat = await this.doiSoatPhieuKiemKe(
        chiNhanhId,
        dto.phieuKiemKeId,
      );
    }

    let danhSachDongInput = dto.dong ? [...dto.dong] : [];
    if (danhSachDongInput.length === 0 && ketQuaDoiSoat) {
      danhSachDongInput = ketQuaDoiSoat.danhSachChenhLech.map((d) => ({
        hangHoaId: d.hang_hoa_id,
        loHangId: d.lo_hang_id || undefined,
        chenhLech: d.chenhLech,
      }));
    }

    if (danhSachDongInput.length === 0) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep:
          'Không có dòng chênh lệch nào để lập phiếu điều chỉnh tồn kho',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      let tongGiaTriTruoc = BigInt(0);
      let tongGiaTriSau = BigInt(0);

      const chiTietToCreate: Array<{
        hang_hoa_id: string;
        lo_hang_id: string;
        chenh_lech: number;
        tao_boi: string;
      }> = [];

      for (const d of danhSachDongInput) {
        let loHang: any = null;
        if (d.loHangId) {
          loHang = await tx.loHang.findFirst({
            where: { id: d.loHangId, chi_nhanh_id: chiNhanhId },
          });
          if (!loHang) {
            throw new NotFoundException({
              maLoi: 'KHONG_TIM_THAY',
              thongDiep: `Không tìm thấy lô hàng ${d.loHangId}`,
            });
          }
        } else {
          // Chọn lô đầu tiên theo FEFO hoặc tạo lô KHONG_LO
          loHang = await tx.loHang.findFirst({
            where: {
              chi_nhanh_id: chiNhanhId,
              hang_hoa_id: d.hangHoaId,
            },
            orderBy: [{ han_su_dung: 'asc' }, { ngay_nhap: 'asc' }],
          });

          if (!loHang) {
            loHang = await tx.loHang.create({
              data: {
                chi_nhanh_id: chiNhanhId,
                hang_hoa_id: d.hangHoaId,
                ma_lo: 'KHONG_LO',
                so_luong_ton: 0,
                gia_von: BigInt(0),
                trang_thai: TrangThaiLo.CON_HAN,
                tao_boi: hoTenNguoiLap,
              },
            });
          }
        }

        const tonHienTai = epSo(loHang.so_luong_ton, 0);
        let chenhLechRaw =
          typeof d.chenhLech === 'number' && Number.isFinite(d.chenhLech)
            ? d.chenhLech
            : undefined;

        if (chenhLechRaw === undefined && ketQuaDoiSoat) {
          const dongDs = ketQuaDoiSoat.tatCaDong.find(
            (x) =>
              x.hang_hoa_id === d.hangHoaId &&
              (d.loHangId ? x.lo_hang_id === d.loHangId : true),
          );
          if (dongDs) {
            chenhLechRaw = epSo(dongDs.chenhLech, 0);
          }
        }
        if (
          chenhLechRaw === undefined &&
          typeof d.slThucTe === 'number' &&
          Number.isFinite(d.slThucTe)
        ) {
          chenhLechRaw = d.slThucTe - tonHienTai;
        }

        const chenhLech = Number((chenhLechRaw ?? 0).toFixed(3));
        if (Math.abs(chenhLech) < 0.001) continue;

        const tonSau = Number((tonHienTai + chenhLech).toFixed(3));
        const giaVon = epSo(loHang.gia_von, 0);

        tongGiaTriTruoc += BigInt(Math.round(tonHienTai * giaVon));
        tongGiaTriSau += BigInt(Math.round(tonSau * giaVon));

        chiTietToCreate.push({
          hang_hoa_id: d.hangHoaId,
          lo_hang_id: loHang.id,
          chenh_lech: chenhLech,
          tao_boi: hoTenNguoiLap,
        });
      }

      if (chiTietToCreate.length === 0) {
        throw new BadRequestException({
          maLoi: 'DU_LIEU_KHONG_HOP_LE',
          thongDiep: 'Các dòng điều chỉnh đều có chênh lệch bằng 0',
        });
      }

      const maPhieu = `PDC-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const phieu = await tx.phieuDieuChinh.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_phieu: maPhieu,
          phieu_kiem_ke_id: dto.phieuKiemKeId || null,
          dong_soat_han_id: dto.dongSoatHanId || null,
          ly_do: lyDoTrim,
          gia_tri_truoc: tongGiaTriTruoc,
          gia_tri_sau: tongGiaTriSau,
          nguoi_lap_id: nguoiLapId,
          trang_thai: TrangThaiPhieu.CHO_DUYET,
          tao_boi: hoTenNguoiLap,
          chi_tiet_dieu_chinhs: {
            create: chiTietToCreate,
          },
        },
        include: {
          chi_tiet_dieu_chinhs: {
            include: {
              hang_hoa: true,
              lo_hang: true,
            },
          },
        },
      });

      if (idempotencyKey) {
        await tx.khoaChongTrung.create({
          data: {
            khoa: idempotencyKey,
            pham_vi: 'PHIEU_DIEU_CHINH',
            ket_qua: { id: phieu.id, maPhieu: phieu.ma_phieu },
            het_han: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });
      }

      return phieu;
    });
  }

  private async dinhKemTruocSauChoPhieuDieuChinh(
    chiNhanhId: string,
    danhSachPhieu: any[],
  ) {
    if (danhSachPhieu.length === 0) return [];
    const idsHoanTat = danhSachPhieu
      .filter((p) => p.trang_thai === TrangThaiPhieu.HOAN_TAT)
      .map((p) => String(p.id));

    const bienDongs =
      idsHoanTat.length > 0
        ? await this.prisma.bienDongTon.findMany({
            where: {
              chi_nhanh_id: chiNhanhId,
              chung_tu_id: { in: idsHoanTat },
            },
          })
        : [];

    const bdtMap = new Map<string, { tonSau: number; soLuong: number }>();
    for (const b of bienDongs) {
      bdtMap.set(`${b.chung_tu_id}:${b.lo_hang_id}`, {
        tonSau: epSo(b.ton_sau, 0),
        soLuong: epSo(b.so_luong, 0),
      });
    }

    return danhSachPhieu.map((p) => {
      const daHoanTat = p.trang_thai === TrangThaiPhieu.HOAN_TAT;
      const chiTiets = Array.isArray(p.chi_tiet_dieu_chinhs)
        ? p.chi_tiet_dieu_chinhs.map((ct: any) => {
            const chenh = epSo(ct.chenh_lech, 0);
            const tonLoHienTai = epSo(ct.lo_hang?.so_luong_ton, 0);
            const lichSu = bdtMap.get(`${p.id}:${ct.lo_hang_id}`);
            const tonSau = daHoanTat
              ? lichSu
                ? lichSu.tonSau
                : tonLoHienTai
              : Math.max(0, Number((tonLoHienTai + chenh).toFixed(3)));
            const tonTruoc = daHoanTat
              ? Number((tonSau - chenh).toFixed(3))
              : tonLoHienTai;
            const giaVon = epSo(ct.lo_hang?.gia_von, 0);

            return {
              ...ct,
              chenh_lech: chenh,
              chenhLech: chenh,
              tonTruoc,
              tonSau,
              giaVon,
              maHang: ct.hang_hoa?.ma_hang ?? '',
              tenHang: ct.hang_hoa?.ten_hang ?? '',
              donViCoSo: ct.hang_hoa?.don_vi_co_so ?? 'Cái',
              maLo: ct.lo_hang?.ma_lo ?? '',
              hanSuDung: ct.lo_hang?.han_su_dung ?? null,
              trangThaiLo: ct.lo_hang?.trang_thai ?? null,
            };
          })
        : [];

      return {
        ...p,
        gia_tri_truoc: epSo(p.gia_tri_truoc, 0),
        gia_tri_sau: epSo(p.gia_tri_sau, 0),
        chi_tiet_dieu_chinhs: chiTiets,
      };
    });
  }

  async layDanhSachPhieuDieuChinh(
    chiNhanhId: string,
    phieuKiemKeId?: string,
    trangThai?: TrangThaiPhieu,
  ) {
    const danhSach = await this.prisma.phieuDieuChinh.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        ...(phieuKiemKeId ? { phieu_kiem_ke_id: phieuKiemKeId } : {}),
        ...(trangThai ? { trang_thai: trangThai } : {}),
      },
      include: {
        phieu_kiem_ke: { select: { id: true, ma_phieu: true, trang_thai: true } },
        nguoi_lap: { select: { id: true, ho_ten: true, ten_dang_nhap: true } },
        nguoi_duyet: {
          select: { id: true, ho_ten: true, ten_dang_nhap: true },
        },
        chi_tiet_dieu_chinhs: {
          include: {
            hang_hoa: true,
            lo_hang: true,
          },
        },
      },
      orderBy: { tao_luc: 'desc' },
    });
    return this.dinhKemTruocSauChoPhieuDieuChinh(chiNhanhId, danhSach);
  }

  async layChiTietPhieuDieuChinh(chiNhanhId: string, phieuId: string) {
    const phieu = await this.prisma.phieuDieuChinh.findFirst({
      where: { id: phieuId, chi_nhanh_id: chiNhanhId },
      include: {
        phieu_kiem_ke: { select: { id: true, ma_phieu: true, trang_thai: true } },
        nguoi_lap: { select: { id: true, ho_ten: true, ten_dang_nhap: true } },
        nguoi_duyet: {
          select: { id: true, ho_ten: true, ten_dang_nhap: true },
        },
        chi_tiet_dieu_chinhs: {
          include: {
            hang_hoa: true,
            lo_hang: true,
          },
        },
      },
    });
    if (!phieu) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: `Không tìm thấy phiếu điều chỉnh ${phieuId}`,
      });
    }
    const [ketQua] = await this.dinhKemTruocSauChoPhieuDieuChinh(chiNhanhId, [
      phieu,
    ]);
    return ketQua;
  }

  /**
   * Duyệt phiếu điều chỉnh (POST /phieu-dieu-chinh/:id/duyet — FR-KK-05, CQ-05):
   * - Kiểm tra kho.cho_phep_tu_duyet: nếu false thì người lập không được tự duyệt phiếu của mình (403 KHONG_DU_QUYEN).
   * - Chuyển CHO_DUYET -> DA_DUYET -> capNhatTon() qua KhoService.dieuChinhTonLo -> HOAN_TAT trong cùng transaction.
   * - Ghi nhat_ky_he_thong giá trị trước và sau, phát sự kiện DieuChinhDuocDuyet.
   */
  async duyetPhieuDieuChinh(
    chiNhanhId: string,
    phieuId: string,
    nguoiDuyetId: string,
    hoTenNguoiDuyet: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const phieu = await tx.phieuDieuChinh.findFirst({
        where: { id: phieuId, chi_nhanh_id: chiNhanhId },
        include: {
          chi_tiet_dieu_chinhs: {
            include: { hang_hoa: true, lo_hang: true },
          },
        },
      });

      if (!phieu) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Không tìm thấy phiếu điều chỉnh ${phieuId}`,
        });
      }

      if (phieu.trang_thai !== TrangThaiPhieu.CHO_DUYET) {
        throw new ConflictException({
          maLoi: 'TRANG_THAI_KHONG_HOP_LE',
          thongDiep: `Phiếu điều chỉnh đang ở trạng thái ${phieu.trang_thai}, chỉ có thể duyệt khi CHO_DUYET`,
        });
      }

      // Kiểm tra cấu hình kho.cho_phep_tu_duyet (CQ-05: mặc định true cho cửa hàng gộp vai trò)
      const cauHinhTuDuyet = await tx.cauHinh.findUnique({
        where: {
          chi_nhanh_id_ten_tham_so: {
            chi_nhanh_id: chiNhanhId,
            ten_tham_so: 'kho.cho_phep_tu_duyet',
          },
        },
      });
      const choPhepTuDuyet = cauHinhTuDuyet
        ? cauHinhTuDuyet.gia_tri !== 'false'
        : true;

      if (!choPhepTuDuyet && phieu.nguoi_lap_id === nguoiDuyetId) {
        throw new ForbiddenException({
          maLoi: 'KHONG_DU_QUYEN',
          thongDiep:
            'Người lập phiếu không được tự duyệt phiếu điều chỉnh của chính mình khi kho.cho_phep_tu_duyet = false',
        });
      }

      // Bước 1 trong máy trạng thái (Mục 7 SRS): CHO_DUYET -> DA_DUYET
      await tx.phieuDieuChinh.update({
        where: { id: phieu.id },
        data: {
          trang_thai: TrangThaiPhieu.DA_DUYET,
          nguoi_duyet_id: nguoiDuyetId,
        },
      });

      let tongGiaTriTruoc = BigInt(0);
      let tongGiaTriSau = BigInt(0);
      const chiTietBienDong: any[] = [];

      // Bước 2: capNhatTon() qua KhoService.dieuChinhTonLo trong cùng transaction
      for (const dong of phieu.chi_tiet_dieu_chinhs) {
        const kq = await this.khoService.dieuChinhTonLo(tx, chiNhanhId, {
          loHangId: dong.lo_hang_id,
          hangHoaId: dong.hang_hoa_id,
          chenhLech: epSo(dong.chenh_lech, 0),
          chungTuLoai: 'DIEU_CHINH_KIEM_KE',
          chungTuId: phieu.id,
          creatorName: hoTenNguoiDuyet,
        });

        tongGiaTriTruoc += kq.giaTriTruoc;
        tongGiaTriSau += kq.giaTriSau;

        chiTietBienDong.push({
          loHangId: kq.loHangId,
          maLo: kq.maLo,
          hanSuDung: kq.hanSuDung,
          trangThaiLo: kq.trangThaiLo,
          hangHoaId: dong.hang_hoa_id,
          maHang: dong.hang_hoa?.ma_hang ?? '',
          tenHang: dong.hang_hoa?.ten_hang ?? '',
          donViCoSo: dong.hang_hoa?.don_vi_co_so ?? 'Cái',
          chenhLech: epSo(dong.chenh_lech, 0),
          tonTruoc: kq.tonTruoc,
          tonSau: kq.tonSau,
          giaTriTruoc: Number(kq.giaTriTruoc),
          giaTriSau: Number(kq.giaTriSau),
        });
      }

      // Bước 3: DA_DUYET -> HOAN_TAT (đồng thời tự hoàn tất Phiếu kiểm kê nguồn nếu không còn phiếu điều chỉnh chờ duyệt)
      const phieuHoanTat = await tx.phieuDieuChinh.update({
        where: { id: phieu.id },
        data: {
          trang_thai: TrangThaiPhieu.HOAN_TAT,
          nguoi_duyet_id: nguoiDuyetId,
          gia_tri_truoc: tongGiaTriTruoc,
          gia_tri_sau: tongGiaTriSau,
        },
        include: {
          chi_tiet_dieu_chinhs: {
            include: { hang_hoa: true, lo_hang: true },
          },
        },
      });

      if (phieu.phieu_kiem_ke_id) {
        const conChoDuyetKhac = await tx.phieuDieuChinh.count({
          where: {
            phieu_kiem_ke_id: phieu.phieu_kiem_ke_id,
            id: { not: phieu.id },
            trang_thai: TrangThaiPhieu.CHO_DUYET,
          },
        });
        if (conChoDuyetKhac === 0) {
          await tx.phieuKiemKe.update({
            where: { id: phieu.phieu_kiem_ke_id },
            data: { trang_thai: TrangThaiPhieu.HOAN_TAT },
          });
        }
      }

      await tx.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: nguoiDuyetId,
          hanh_dong: 'DUYET_PHIEU_DIEU_CHINH',
          doi_tuong: 'PHIEU_DIEU_CHINH',
          doi_tuong_id: phieu.id,
          gia_tri_truoc: {
            trangThai: TrangThaiPhieu.CHO_DUYET,
            giaTriTruoc: Number(tongGiaTriTruoc),
            chiTiet: chiTietBienDong.map((c) => ({
              loHangId: c.loHangId,
              tonTruoc: c.tonTruoc,
            })),
          },
          gia_tri_sau: {
            trangThai: TrangThaiPhieu.HOAN_TAT,
            giaTriSau: Number(tongGiaTriSau),
            chiTiet: chiTietBienDong.map((c) => ({
              loHangId: c.loHangId,
              tonSau: c.tonSau,
              chenhLech: c.chenhLech,
            })),
          },
        },
      });

      await tx.suKienOutbox.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ten_su_kien: 'DieuChinhDuocDuyet',
          noi_dung: {
            phieuDieuChinhId: phieu.id,
            maPhieu: phieu.ma_phieu,
            phieuKiemKeId: phieu.phieu_kiem_ke_id,
            giaTriTruoc: Number(tongGiaTriTruoc),
            giaTriSau: Number(tongGiaTriSau),
            nguoiDuyetId,
          },
        },
      });

      return {
        ...phieuHoanTat,
        chiTietBienDong,
      };
    });
  }

  /**
   * Không duyệt phiếu điều chỉnh (POST /phieu-dieu-chinh/:id/khong-duyet — FR-KK-05):
   * - Đặt KHONG_DUYET, tồn kho giữ nguyên không đổi.
   * - Phiếu kiểm kê liên quan quay về trạng thái CHO_DUYET để kiểm lại.
   */
  async khongDuyetPhieuDieuChinh(
    chiNhanhId: string,
    phieuId: string,
    nguoiDuyetId: string,
    dto: KhongDuyetPhieuDieuChinhDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const phieu = await tx.phieuDieuChinh.findFirst({
        where: { id: phieuId, chi_nhanh_id: chiNhanhId },
      });

      if (!phieu) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Không tìm thấy phiếu điều chỉnh ${phieuId}`,
        });
      }

      if (phieu.trang_thai !== TrangThaiPhieu.CHO_DUYET) {
        throw new ConflictException({
          maLoi: 'TRANG_THAI_KHONG_HOP_LE',
          thongDiep: `Phiếu điều chỉnh đang ở trạng thái ${phieu.trang_thai}, chỉ có thể từ chối khi CHO_DUYET`,
        });
      }

      const lyDoNoiDung = (dto.lyDo || dto.lyDoTuChoi || '').trim();
      const lyDoCapNhat = lyDoNoiDung
        ? `${phieu.ly_do} | [KHÔNG DUYỆT: ${lyDoNoiDung}]`
        : phieu.ly_do;

      const capNhat = await tx.phieuDieuChinh.update({
        where: { id: phieu.id },
        data: {
          trang_thai: TrangThaiPhieu.KHONG_DUYET,
          nguoi_duyet_id: nguoiDuyetId,
          ly_do: lyDoCapNhat,
        },
        include: {
          chi_tiet_dieu_chinhs: {
            include: { hang_hoa: true, lo_hang: true },
          },
        },
      });

      if (phieu.phieu_kiem_ke_id) {
        await tx.phieuKiemKe.update({
          where: { id: phieu.phieu_kiem_ke_id },
          data: { trang_thai: TrangThaiPhieu.CHO_DUYET },
        });
      }

      await tx.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: nguoiDuyetId,
          hanh_dong: 'KHONG_DUYET_PHIEU_DIEU_CHINH',
          doi_tuong: 'PHIEU_DIEU_CHINH',
          doi_tuong_id: phieu.id,
          gia_tri_truoc: { trangThai: TrangThaiPhieu.CHO_DUYET },
          gia_tri_sau: {
            trangThai: TrangThaiPhieu.KHONG_DUYET,
            lyDoKhongDuyet: lyDoNoiDung || null,
          },
        },
      });

      return capNhat;
    });
  }

  // ============================================================================
  // 6. HOÀN TẤT & TRA CỨU PHIẾU KIỂM KÊ (FR-KK-07)
  // ============================================================================
  async layDanhSachPhieuKiemKe(
    chiNhanhId: string,
    keHoachId?: string,
    trangThai?: TrangThaiPhieu,
    loaiPhieu?: string,
  ) {
    const danhSach = await this.prisma.phieuKiemKe.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        ...(keHoachId ? { ke_hoach_id: keHoachId } : {}),
        ...(trangThai ? { trang_thai: trangThai } : {}),
        ...(loaiPhieu ? { loai_phieu: loaiPhieu } : {}),
      },
      include: {
        ke_hoach: { include: { nhom_hang: true } },
        ca_lam_viec: {
          select: {
            id: true,
            ma_ca: true,
            may_id: true,
            thoi_gian_mo: true,
            moc_ket_ca: true,
            thoi_gian_bam_ket_ca: true,
            nhan_vien: { select: { id: true, ho_ten: true, ten_dang_nhap: true } },
          },
        },
        nguoi_kiem: {
          select: { id: true, ho_ten: true, ten_dang_nhap: true },
        },
        chi_tiet_kiem_kes: {
          select: {
            id: true,
            thoi_gian_dem: true,
            chenh_lech: true,
            so_luong_ban_trong_ca: true,
            sl_so_sach: true,
            sl_thuc_te: true,
            ton_chot: true,
          },
        },
        phieu_dieu_chinhs: true,
        _count: { select: { chi_tiet_kiem_kes: true } },
      },
      orderBy: { tao_luc: 'desc' },
    });
    return danhSach.map((p) => this.chuanHoaPhieuKiemKe(p));
  }

  async layChiTietPhieuKiemKe(chiNhanhId: string, phieuId: string) {
    const phieu = await this.prisma.phieuKiemKe.findFirst({
      where: { id: phieuId, chi_nhanh_id: chiNhanhId },
      include: {
        ke_hoach: { include: { nhom_hang: true } },
        ca_lam_viec: {
          select: {
            id: true,
            ma_ca: true,
            may_id: true,
            thoi_gian_mo: true,
            moc_ket_ca: true,
            thoi_gian_bam_ket_ca: true,
            nhan_vien: { select: { id: true, ho_ten: true, ten_dang_nhap: true } },
          },
        },
        nguoi_kiem: {
          select: { id: true, ho_ten: true, ten_dang_nhap: true },
        },
        chi_tiet_kiem_kes: {
          include: {
            hang_hoa: {
              include: {
                nhom_hang: {
                  select: {
                    id: true,
                    ma_nhom: true,
                    ten_nhom: true,
                    hinh_anh_mac_dinh: true,
                  },
                },
                don_vi_quy_dois: {
                  where: { da_xoa_vinh_vien_luc: null },
                  select: { id: true, ma_vach: true, ten_dv: true, la_co_so: true },
                },
              },
            },
            lo_hang: true,
          },
        },
        phieu_dieu_chinhs: {
          include: {
            chi_tiet_dieu_chinhs: {
              include: {
                hang_hoa: {
                  include: {
                    nhom_hang: {
                      select: { ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
                    },
                  },
                },
                lo_hang: true,
              },
            },
          },
          orderBy: { tao_luc: 'desc' },
        },
      },
    });
    if (!phieu) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: `Không tìm thấy phiếu kiểm kê ${phieuId}`,
      });
    }
    const phieuChuan = this.chuanHoaPhieuKiemKe(phieu);
    if (Array.isArray(phieuChuan.phieu_dieu_chinhs) && phieuChuan.phieu_dieu_chinhs.length > 0) {
      phieuChuan.phieu_dieu_chinhs = await this.dinhKemTruocSauChoPhieuDieuChinh(
        chiNhanhId,
        phieuChuan.phieu_dieu_chinhs,
      );
    }
    return phieuChuan;
  }

  /**
   * Cân bằng kho 1 bước dành cho Quản lý có quyền kho.duyet:
   * Cập nhật số đếm (nếu gửi kèm) -> Đối soát -> Lập & Duyệt phiếu điều chỉnh -> Hoàn tất phiếu kiểm kê
   */
  async canBangKhoTuPhieuKiemKe(
    chiNhanhId: string,
    phieuId: string,
    nguoiThucHienId: string,
    hoTenNguoiThucHien: string,
    dto: CanBangKhoKiemKeDto,
    idempotencyKey?: string,
  ) {
    if (Array.isArray(dto?.dong) && dto.dong.length > 0) {
      await this.capNhatDongKiemKe(
        chiNhanhId,
        phieuId,
        hoTenNguoiThucHien,
        dto.dong,
      );
    }

    const doiSoat = await this.doiSoatPhieuKiemKe(chiNhanhId, phieuId);

    if (doiSoat.soDongChenhLech === 0) {
      const phieuHoanTat = await this.hoanTatPhieuKiemKe(chiNhanhId, phieuId);
      return {
        phieuKiemKe: this.chuanHoaPhieuKiemKe(phieuHoanTat),
        phieuDieuChinh: null,
        chiTietBienDong: [],
      };
    }

    // Kiểm tra xem đã có phiếu điều chỉnh CHO_DUYET gắn với phiếu kiểm kê này chưa
    const pdcChoDuyet = await this.prisma.phieuDieuChinh.findFirst({
      where: {
        chi_nhanh_id: chiNhanhId,
        phieu_kiem_ke_id: phieuId,
        trang_thai: TrangThaiPhieu.CHO_DUYET,
      },
      orderBy: { tao_luc: 'desc' },
    });

    const phieuDieuChinhId = pdcChoDuyet
      ? pdcChoDuyet.id
      : (
          await this.taoPhieuDieuChinh(
            chiNhanhId,
            nguoiThucHienId,
            hoTenNguoiThucHien,
            {
              phieuKiemKeId: phieuId,
              lyDo:
                (dto?.lyDo || '').trim() ||
                `Cân bằng tồn kho theo lô FEFO (${doiSoat.maPhieu})`,
            },
            idempotencyKey,
          )
        ).id;

    const kqDuyet = await this.duyetPhieuDieuChinh(
      chiNhanhId,
      phieuDieuChinhId,
      nguoiThucHienId,
      hoTenNguoiThucHien,
    );
    const phieuSau = await this.layChiTietPhieuKiemKe(chiNhanhId, phieuId);

    return {
      phieuKiemKe: phieuSau,
      phieuDieuChinh: kqDuyet,
      chiTietBienDong: kqDuyet.chiTietBienDong || [],
    };
  }

  /**
   * Hoàn tất phiếu kiểm kê (POST /phieu-kiem-ke/:id/hoan-tat — FR-KK-07):
   * Chỉ hoàn tất khi không còn dòng chênh lệch nào chưa có phiếu điều chỉnh HOAN_TAT.
   */
  async hoanTatPhieuKiemKe(chiNhanhId: string, phieuId: string) {
    const doiSoat = await this.doiSoatPhieuKiemKe(chiNhanhId, phieuId);

    const phieu = await this.prisma.phieuKiemKe.findFirst({
      where: { id: phieuId, chi_nhanh_id: chiNhanhId },
      include: {
        phieu_dieu_chinhs: true,
      },
    });

    if (!phieu) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: `Không tìm thấy phiếu kiểm kê ${phieuId}`,
      });
    }

    if (phieu.trang_thai === TrangThaiPhieu.HOAN_TAT) {
      return phieu;
    }

    const coPhieuDangChoDuyet = phieu.phieu_dieu_chinhs.some(
      (p) => p.trang_thai === TrangThaiPhieu.CHO_DUYET,
    );
    if (coPhieuDangChoDuyet) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep:
          'Phiếu kiểm kê còn phiếu điều chỉnh đang chờ duyệt (CHO_DUYET), chưa thể hoàn tất',
      });
    }

    if (doiSoat.soDongChenhLech > 0) {
      const coPhieuHoanTat = phieu.phieu_dieu_chinhs.some(
        (p) => p.trang_thai === TrangThaiPhieu.HOAN_TAT,
      );
      if (!coPhieuHoanTat) {
        throw new ConflictException({
          maLoi: 'TRANG_THAI_KHONG_HOP_LE',
          thongDiep: `Phiếu kiểm kê còn ${doiSoat.soDongChenhLech} dòng chênh lệch chưa có phiếu điều chỉnh được duyệt hoàn tất`,
        });
      }
    }

    return this.prisma.phieuKiemKe.update({
      where: { id: phieu.id },
      data: { trang_thai: TrangThaiPhieu.HOAN_TAT },
      include: {
        ke_hoach: true,
        chi_tiet_kiem_kes: {
          include: { hang_hoa: true, lo_hang: true },
        },
        phieu_dieu_chinhs: true,
      },
    });
  }
}
