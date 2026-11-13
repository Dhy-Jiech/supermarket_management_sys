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
  TaoPhieuDieuChinhDto,
  KhongDuyetPhieuDieuChinhDto,
} from './dto/kiem-ke.dto';
import {
  KieuKiemKe,
  TrangThaiPhieu,
  LoaiHang,
  TrangThaiLo,
  Prisma,
} from '@prisma/client';

@Injectable()
export class KiemKeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly khoService: KhoService,
  ) {}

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
    let loaiKiemKe = dto.loaiKiemKe;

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
      if (!loaiKiemKe) {
        loaiKiemKe = nhom.kieu_kiem_ke;
      }
    }

    if (!loaiKiemKe) {
      loaiKiemKe = KieuKiemKe.NHANH;
    }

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
          let loaiKiemKe = dto.loaiKiemKe;
          if (dto.nhomHangId && !loaiKiemKe) {
            const nhom = await tx.nhomHang.findFirst({
              where: { id: dto.nhomHangId, chi_nhanh_id: chiNhanhId, da_xoa_luc: null },
            });
            loaiKiemKe = nhom?.kieu_kiem_ke;
          }
          keHoach = await tx.keHoachKiemKe.create({
            data: {
              chi_nhanh_id: chiNhanhId,
              ma_kh: `KHKK-POS-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              ngay_bat_dau: new Date(),
              loai_kiem_ke: loaiKiemKe || KieuKiemKe.CHI_TIET,
              nhom_hang_id: dto.nhomHangId || null,
              khu_vuc: dto.khuVuc || 'Kiểm kê nhanh tại quầy POS',
              nguoi_lap_id: nguoiKiemId,
              tao_boi: hoTenNguoiKiem,
            },
          });
        }

        const chotLuc = new Date();
        const hangHoas = await tx.hangHoa.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            da_xoa_luc: null,
            trang_thai: 'DANG_BAN',
            loai_hang: { notIn: [LoaiHang.DICH_VU, LoaiHang.COMBO] },
            ...(keHoach.nhom_hang_id
              ? { nhom_hang_id: keHoach.nhom_hang_id }
              : {}),
          },
          include: {
            lo_hangs: {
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
          if (keHoach.loai_kiem_ke === KieuKiemKe.CHI_TIET) {
            if (hh.lo_hangs.length > 0) {
              for (const lo of hh.lo_hangs) {
                const tonLo = Number(lo.so_luong_ton);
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
          } else {
            // NHANH: Đếm tổng theo mặt hàng (nhưng nếu có đúng 1 lô thì lưu lo_hang_id để tiện truy vết, hoặc để null)
            const tongTon = hh.lo_hangs.reduce(
              (acc, l) => acc + Number(l.so_luong_ton),
              0,
            );
            const loDaiDien =
              hh.lo_hangs.length === 1 ? hh.lo_hangs[0].id : null;
            chiTietInput.push({
              hang_hoa_id: hh.id,
              lo_hang_id: loDaiDien,
              ton_chot: Number(tongTon.toFixed(3)),
              thoi_gian_dem: chotLuc,
              sl_so_sach: Number(tongTon.toFixed(3)),
              sl_thuc_te: Number(tongTon.toFixed(3)),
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
            ke_hoach: true,
            chi_tiet_kiem_kes: {
              include: {
                hang_hoa: true,
                lo_hang: true,
              },
            },
          },
        });

        return phieu;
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

  // ============================================================================
  // 4. ĐỐI SOÁT KIỂM KÊ CUỐN CHIẾU TRONG LÚC BÁN HÀNG (FR-KK-04, CQ-04)
  // ============================================================================
  /**
   * Công thức đối soát kiểm kê cuốn chiếu (FR-KK-04, CQ-04):
   * sl_so_sach = ton_chot + SUM(bien_dong_ton.so_luong) trong khoảng (chot_luc, thoi_gian_dem]
   * chenh_lech = sl_thuc_te - sl_so_sach
   * Nhờ đó hàng bán ra trong khoảng (chot_luc, thoi_gian_dem] không gây lệch giả!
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
        const bienDongs = await tx.bienDongTon.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            hang_hoa_id: dong.hang_hoa_id,
            ...(dong.lo_hang_id ? { lo_hang_id: dong.lo_hang_id } : {}),
            thoi_gian: {
              gt: phieu.chot_luc,
              lte: dong.thoi_gian_dem,
            },
          },
          select: { so_luong: true },
        });

        const tongBienDongGiuaGio = bienDongs.reduce(
          (acc, b) => acc + Number(b.so_luong),
          0,
        );

        const tonChot = Number(dong.ton_chot);
        const slThucTe = Number(dong.sl_thuc_te);
        const slSoSach = Number((tonChot + tongBienDongGiuaGio).toFixed(3));
        const chenhLech = Number((slThucTe - slSoSach).toFixed(3));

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

    // Nếu truyền phieuKiemKeId nhưng chưa truyền mảng dong[], tự động đối soát và lấy các dòng có chênh lệch
    let danhSachDongInput = dto.dong ? [...dto.dong] : [];
    if (danhSachDongInput.length === 0 && dto.phieuKiemKeId) {
      const ketQuaDoiSoat = await this.doiSoatPhieuKiemKe(
        chiNhanhId,
        dto.phieuKiemKeId,
      );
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
        const chenhLech = Number(d.chenhLech.toFixed(3));
        if (Math.abs(chenhLech) < 0.001) continue;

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

        const tonHienTai = Number(loHang.so_luong_ton);
        const tonSau = Number((tonHienTai + chenhLech).toFixed(3));
        const giaVon = Number(loHang.gia_von);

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

  async layDanhSachPhieuDieuChinh(
    chiNhanhId: string,
    phieuKiemKeId?: string,
    trangThai?: TrangThaiPhieu,
  ) {
    return this.prisma.phieuDieuChinh.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        ...(phieuKiemKeId ? { phieu_kiem_ke_id: phieuKiemKeId } : {}),
        ...(trangThai ? { trang_thai: trangThai } : {}),
      },
      include: {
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
  }

  async layChiTietPhieuDieuChinh(chiNhanhId: string, phieuId: string) {
    const phieu = await this.prisma.phieuDieuChinh.findFirst({
      where: { id: phieuId, chi_nhanh_id: chiNhanhId },
      include: {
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
    return phieu;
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
          chenhLech: Number(dong.chenh_lech),
          chungTuLoai: 'PHIEU_DIEU_CHINH',
          chungTuId: phieu.id,
          creatorName: hoTenNguoiDuyet,
        });

        tongGiaTriTruoc += kq.giaTriTruoc;
        tongGiaTriSau += kq.giaTriSau;

        chiTietBienDong.push({
          loHangId: kq.loHangId,
          hangHoaId: dong.hang_hoa_id,
          chenhLech: Number(dong.chenh_lech),
          tonTruoc: kq.tonTruoc,
          tonSau: kq.tonSau,
          giaTriTruoc: Number(kq.giaTriTruoc),
          giaTriSau: Number(kq.giaTriSau),
        });
      }

      // Bước 3: DA_DUYET -> HOAN_TAT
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

      return phieuHoanTat;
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
  ) {
    return this.prisma.phieuKiemKe.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        ...(keHoachId ? { ke_hoach_id: keHoachId } : {}),
        ...(trangThai ? { trang_thai: trangThai } : {}),
      },
      include: {
        ke_hoach: { include: { nhom_hang: true } },
        nguoi_kiem: {
          select: { id: true, ho_ten: true, ten_dang_nhap: true },
        },
        phieu_dieu_chinhs: true,
      },
      orderBy: { tao_luc: 'desc' },
    });
  }

  async layChiTietPhieuKiemKe(chiNhanhId: string, phieuId: string) {
    const phieu = await this.prisma.phieuKiemKe.findFirst({
      where: { id: phieuId, chi_nhanh_id: chiNhanhId },
      include: {
        ke_hoach: { include: { nhom_hang: true } },
        nguoi_kiem: {
          select: { id: true, ho_ten: true, ten_dang_nhap: true },
        },
        chi_tiet_kiem_kes: {
          include: {
            hang_hoa: true,
            lo_hang: true,
          },
        },
        phieu_dieu_chinhs: {
          include: {
            chi_tiet_dieu_chinhs: true,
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
    return phieu;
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
