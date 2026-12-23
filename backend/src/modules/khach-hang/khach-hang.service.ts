import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  khoiPhucBanGhi,
  xoaMemBanGhi,
  xoaVinhVienBanGhi,
} from '../../common/utils/xoa-mem.util';
import { sinhMaTuDong } from '../../common/utils/sinh-ma.util';
import {
  TaoKhachHangDto,
  CapNhatKhachHangDto,
  TaoMucVoucherDto,
  CapNhatMucVoucherDto,
  GiuDiemVoucherDto,
  DieuChinhDiemDto,
} from './dto/khach-hang.dto';
import {
  LoaiBienDongDiem,
  LoaiCanhBao,
  NhomThongBao,
  MucDoNghiemTrong,
} from '@prisma/client';

@Injectable()
export class KhachHangService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lấy số tháng hạn sử dụng điểm tích lũy theo cấu hình chi nhánh (mặc định 6 tháng).
   */
  async laySoThangHanDungDiem(chiNhanhId: string, tx?: any): Promise<number> {
    const db = tx ?? this.prisma;
    const ch = await db.cauHinh.findUnique({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: 'diem.han_dung_thang',
        },
      },
    });
    const parsed = Number(ch?.gia_tri ?? 6);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 6;
  }

  /**
   * Cộng số tháng lịch chuẩn vào mốc thời gian.
   */
  tinhHanSuDungDiemMoi(moc: Date, soThang: number): Date {
    const kq = new Date(moc.getTime());
    kq.setMonth(kq.getMonth() + Math.max(1, Math.round(soThang)));
    return kq;
  }

  /**
   * Job định kỳ (pg-boss 00:05 hằng ngày): Quét khách hàng có diem_hien_co > 0 và han_su_dung_diem < now,
   * tự động reset diem_hien_co = 0 và ghi lịch sử điểm HET_HAN_RESET.
   */
  async chayJobResetDiemHetHan(chiNhanhId?: string, mocKiemTra = new Date()) {
    const khachHetHans = await this.prisma.khachHang.findMany({
      where: {
        ...(chiNhanhId ? { chi_nhanh_id: chiNhanhId } : {}),
        da_xoa_vinh_vien_luc: null,
        diem_hien_co: { gt: 0 },
        han_su_dung_diem: { lt: mocKiemTra },
      },
    });

    let soKhachReset = 0;
    let tongDiemReset = 0;

    for (const kh of khachHetHans) {
      const soThang = await this.laySoThangHanDungDiem(kh.chi_nhanh_id);
      await this.prisma.$transaction(async (tx) => {
        const hienTai = await tx.khachHang.findUnique({
          where: { id: kh.id },
          select: { id: true, diem_hien_co: true, han_su_dung_diem: true },
        });
        if (
          !hienTai ||
          hienTai.diem_hien_co <= 0 ||
          !hienTai.han_su_dung_diem ||
          hienTai.han_su_dung_diem >= mocKiemTra
        ) {
          return;
        }
        const diemCu = hienTai.diem_hien_co;
        await tx.khachHang.update({
          where: { id: kh.id },
          data: {
            diem_hien_co: 0,
            han_su_dung_diem: null,
            phien_ban: { increment: 1 },
          },
        });
        await tx.lichSuDiem.create({
          data: {
            chi_nhanh_id: kh.chi_nhanh_id,
            khach_hang_id: kh.id,
            loai: LoaiBienDongDiem.HET_HAN_RESET,
            so_diem: -diemCu,
            so_du_sau: 0,
            ly_do: `Tự động đặt lại điểm do quá ${soThang} tháng không sử dụng`,
          },
        });
        soKhachReset += 1;
        tongDiemReset += diemCu;
      });
    }

    return {
      soKhachReset,
      tongDiemReset,
      thoiGianChay: mocKiemTra.toISOString(),
    };
  }

  /**
   * Chuẩn hóa số điện thoại về dạng số bắt đầu bằng 0 (bỏ khoảng trắng/gạch ngang, đổi +84/84 thành 0 — FR-KH-01)
   */
  chuanHoaSoDienThoai(sdtRaw: string): string {
    let s = (sdtRaw || '').replace(/[\s.\-()]/g, '');
    if (s.startsWith('+84')) {
      s = '0' + s.slice(3);
    } else if (s.startsWith('84') && s.length === 11) {
      s = '0' + s.slice(2);
    }
    if (!/^0\d{8,10}$/.test(s)) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: `Số điện thoại "${sdtRaw}" không đúng định dạng hợp lệ`,
      });
    }
    return s;
  }

  // ============================================================================
  // 1. ĐĂNG KÝ & TRA CỨU KHÁCH HÀNG TẠI QUẦY POS (FR-KH-01, FR-KH-02, FR-KH-05)
  // ============================================================================
  /**
   * Đăng ký khách hàng mới từ số điện thoại (POST /khach-hang — FR-KH-01)
   * Trùng trả 409 TRUNG_SDT kèm khách hiện có.
   */
  async taoKhachHang(
    chiNhanhId: string,
    hoTenNguoiTao: string,
    dto: TaoKhachHangDto,
  ) {
    const sdtChuan = this.chuanHoaSoDienThoai(dto.soDienThoai);

    const daTonTai = await this.prisma.khachHang.findFirst({
      where: {
        chi_nhanh_id: chiNhanhId,
        so_dien_thoai: sdtChuan,
        da_xoa_vinh_vien_luc: null,
      },
    });

    if (daTonTai) {
      throw new ConflictException({
        maLoi: 'TRUNG_SDT',
        thongDiep: `Số điện thoại ${sdtChuan} đã được đăng ký cho khách hàng ${daTonTai.ho_ten || daTonTai.ma_kh}`,
        chiTiet: {
          id: daTonTai.id,
          maKh: daTonTai.ma_kh,
          soDienThoai: daTonTai.so_dien_thoai,
          hoTen: daTonTai.ho_ten,
          diemHienCo: daTonTai.diem_hien_co,
        },
      });
    }

    const maKh = `KH-${sdtChuan.slice(-6)}-${Date.now().toString().slice(-4)}`;
    return this.prisma.khachHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_kh: maKh,
        so_dien_thoai: sdtChuan,
        ho_ten: dto.hoTen?.trim() || null,
        ngay_sinh: dto.ngaySinh ? new Date(dto.ngaySinh) : null,
        diem_hien_co: 0,
        tong_tien_da_mua: BigInt(0),
        dong_y_luc: new Date(),
        tao_boi: hoTenNguoiTao,
      },
    });
  }

  /**
   * Tra cứu khách hàng theo SĐT cho thu ngân POS (GET /khach-hang/tra-sdt/:soDienThoai — FR-KH-02, FR-KH-05, UR-KH-16):
   * - Nhân viên chỉ nhận { id, maKh, hoTen, diemHienCo, duDiemDoiVoucher, thongBao, cacMucDoiDuoc[] }, không nhận danh sách hay lịch sử.
   * - Không tìm thấy trả 404 KHONG_TIM_THAY để POS mở form đăng ký.
   */
  async traCuuTheoSdtChoPos(chiNhanhId: string, soDienThoai: string) {
    const sdtChuan = this.chuanHoaSoDienThoai(soDienThoai);

    const khach = await this.prisma.khachHang.findFirst({
      where: {
        chi_nhanh_id: chiNhanhId,
        so_dien_thoai: sdtChuan,
        da_xoa_vinh_vien_luc: null,
      },
    });

    if (!khach) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: `Chưa có khách hàng đăng ký với số điện thoại ${sdtChuan}`,
      });
    }

    const now = new Date();
    const diemDaHetHan = Boolean(
      khach.diem_hien_co > 0 &&
        khach.han_su_dung_diem &&
        khach.han_su_dung_diem.getTime() < now.getTime(),
    );

    const cacMucVoucher = diemDaHetHan
      ? []
      : await this.prisma.mucVoucher.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            kich_hoat: true,
            so_diem_can: { lte: khach.diem_hien_co },
          },
          orderBy: { so_diem_can: 'asc' },
        });

    const cacMucDoiDuoc = cacMucVoucher.map((m) => ({
      id: m.id,
      maMuc: m.ma_muc,
      soDiemCan: m.so_diem_can,
      soTienGiam: Number(m.so_tien_giam),
    }));

    return {
      id: khach.id,
      maKh: khach.ma_kh,
      hoTen: khach.ho_ten,
      diemHienCo: khach.diem_hien_co,
      hanSuDungDiem: khach.han_su_dung_diem?.toISOString() ?? null,
      ngaySuDungDiemCuoi: khach.ngay_su_dung_diem_cuoi?.toISOString() ?? null,
      diemDaHetHan,
      duDiemDoiVoucher: cacMucDoiDuoc.length > 0,
      thongBao: diemDaHetHan
        ? 'Điểm tích lũy đã quá hạn sử dụng'
        : cacMucDoiDuoc.length > 0
          ? 'Khách đủ điểm đổi voucher'
          : undefined,
      cacMucDoiDuoc,
    };
  }

  // ============================================================================
  // 2. QUẢN LÝ MỨC VOUCHER ĐỔI ĐIỂM (FR-KH-06)
  // ============================================================================
  async layDanhSachMucVoucher(
    chiNhanhId: string,
    chiKichHoat?: boolean,
    chiLayDaXoa = false,
  ) {
    return this.prisma.mucVoucher.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        da_xoa_luc: chiLayDaXoa ? { not: null } : null,
        da_xoa_vinh_vien_luc: null,
        ...(chiKichHoat !== undefined ? { kich_hoat: chiKichHoat } : {}),
      },
      orderBy: chiLayDaXoa ? { da_xoa_luc: 'desc' } : { so_diem_can: 'asc' },
    });
  }

  async xoaMemMucVoucher(chiNhanhId: string, id: string) {
    return xoaMemBanGhi(this.prisma.mucVoucher, chiNhanhId, id, 'Mức voucher');
  }

  async khoiPhucMucVoucher(chiNhanhId: string, id: string) {
    return khoiPhucBanGhi(this.prisma.mucVoucher, chiNhanhId, id, 'Mức voucher');
  }

  async xoaVinhVienMucVoucher(chiNhanhId: string, id: string) {
    return xoaVinhVienBanGhi(this.prisma.mucVoucher, chiNhanhId, id, 'Mức voucher');
  }

  async taoMucVoucher(
    chiNhanhId: string,
    hoTen: string,
    dto: TaoMucVoucherDto,
  ) {
    const maMuc =
      dto.maMuc && dto.maMuc.trim()
        ? dto.maMuc.trim().toUpperCase()
        : await sinhMaTuDong(this.prisma.mucVoucher, 'ma_muc', 'VC');
    const daCo = await this.prisma.mucVoucher.findFirst({
      where: { ma_muc: maMuc, da_xoa_vinh_vien_luc: null },
    });
    if (daCo) {
      throw new ConflictException({
        maLoi: 'TRUNG_MA',
        thongDiep: `Mã mức voucher ${maMuc} đã tồn tại`,
        chiTiet: daCo,
      });
    }

    return this.prisma.mucVoucher.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_muc: maMuc,
        so_diem_can: dto.soDiemCan,
        so_tien_giam: BigInt(dto.soTienGiam),
        kich_hoat: dto.kichHoat ?? true,
        tao_boi: hoTen,
      },
    });
  }

  async capNhatMucVoucher(
    chiNhanhId: string,
    id: string,
    dto: CapNhatMucVoucherDto,
  ) {
    const muc = await this.prisma.mucVoucher.findFirst({
      where: { id, chi_nhanh_id: chiNhanhId },
    });
    if (!muc) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: `Không tìm thấy mức voucher ${id}`,
      });
    }

    return this.prisma.mucVoucher.update({
      where: { id: muc.id },
      data: {
        ...(dto.soDiemCan !== undefined ? { so_diem_can: dto.soDiemCan } : {}),
        ...(dto.soTienGiam !== undefined
          ? { so_tien_giam: BigInt(dto.soTienGiam) }
          : {}),
        ...(dto.kichHoat !== undefined ? { kich_hoat: dto.kichHoat } : {}),
        phien_ban: { increment: 1 },
      },
    });
  }

  // ============================================================================
  // 3. GIỮ ĐIỂM ĐỔI VOUCHER 30 PHÚT & HOÀN ĐIỂM KHI HỦY / QUÁ HẠN (FR-KH-07, D16)
  // ============================================================================
  /**
   * Giữ điểm đổi voucher trên hóa đơn đang lập (POST /khach-hang/:id/giu-diem — FR-KH-07):
   * - Kiểm tra mức voucher kích hoạt và diem_hien_co >= so_diem_can (thiếu trả 422 KHONG_DU_DIEM).
   * - Mỗi hóa đơn tối đa 1 lần giữ đang hiệu lực (D16).
   * - Trừ điểm ngay, ghi lich_su_diem DOI_DIEM, tạo bản ghi giu_diem (hạn 30 phút).
   */
  async giuDiemVoucher(
    chiNhanhId: string,
    khachHangId: string,
    nguoiThucHienId: string,
    dto: GiuDiemVoucherDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const khRows: any[] = await tx.$queryRaw`
        SELECT id, chi_nhanh_id, ma_kh, ho_ten, diem_hien_co, han_su_dung_diem
        FROM khach_hang
        WHERE id = ${khachHangId}::uuid
          AND chi_nhanh_id = ${chiNhanhId}::uuid
        FOR UPDATE;
      `;
      if (!khRows || khRows.length === 0) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Không tìm thấy khách hàng ${khachHangId}`,
        });
      }
      const khach = khRows[0];

      const mucVoucher = await tx.mucVoucher.findFirst({
        where: {
          id: dto.mucVoucherId,
          chi_nhanh_id: chiNhanhId,
          kich_hoat: true,
        },
      });
      if (!mucVoucher) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: 'Mức voucher không tồn tại hoặc đã ngừng kích hoạt',
        });
      }

      // Kiểm tra hóa đơn đã có bản ghi giữ điểm DANG_GIU chưa (D16: mỗi hóa đơn tối đa 1 voucher)
      const giuHienTai = await tx.giuDiem.findFirst({
        where: {
          hoa_don_id: dto.hoaDonId,
          trang_thai: 'DANG_GIU',
        },
      });

      if (giuHienTai) {
        if (
          giuHienTai.khach_hang_id === khachHangId &&
          giuHienTai.muc_voucher_id === dto.mucVoucherId
        ) {
          return giuHienTai;
        }
        throw new ConflictException({
          maLoi: 'TRANG_THAI_KHONG_HOP_LE',
          thongDiep:
            'Mỗi hóa đơn chỉ được giữ tối đa 1 voucher đang hiệu lực. Vui lòng hủy lần giữ cũ trước khi chọn mức mới',
        });
      }

      const now = new Date();
      if (
        khach.han_su_dung_diem &&
        new Date(khach.han_su_dung_diem).getTime() < now.getTime()
      ) {
        throw new UnprocessableEntityException({
          maLoi: 'DIEM_HET_HAN',
          thongDiep:
            'Điểm tích lũy của khách hàng đã quá hạn sử dụng, không thể đổi voucher.',
        });
      }

      const diemHienCo = Number(khach.diem_hien_co);
      if (diemHienCo < mucVoucher.so_diem_can) {
        throw new UnprocessableEntityException({
          maLoi: 'KHONG_DU_DIEM',
          thongDiep: `Khách hàng hiện có ${diemHienCo} điểm, không đủ ${mucVoucher.so_diem_can} điểm để đổi voucher ${mucVoucher.ma_muc}`,
        });
      }

      const soThangHan = await this.laySoThangHanDungDiem(chiNhanhId, tx);
      const soDuSau = diemHienCo - mucVoucher.so_diem_can;
      await tx.khachHang.update({
        where: { id: khachHangId },
        data: {
          diem_hien_co: soDuSau,
          ngay_su_dung_diem_cuoi: now,
          han_su_dung_diem:
            soDuSau > 0 ? this.tinhHanSuDungDiemMoi(now, soThangHan) : null,
          phien_ban: { increment: 1 },
        },
      });

      // Kiểm tra xem hoaDonId đã có trong bảng hoa_don chưa (thường ở POS đang DANG_LAP nên chưa có)
      const hoaDonTonTai = await tx.hoaDon.findUnique({
        where: { id: dto.hoaDonId },
        select: { id: true },
      });

      await tx.lichSuDiem.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          khach_hang_id: khachHangId,
          loai: LoaiBienDongDiem.DOI_DIEM,
          so_diem: -mucVoucher.so_diem_can,
          so_du_sau: soDuSau,
          hoa_don_id: hoaDonTonTai ? dto.hoaDonId : null,
          nguoi_thuc_hien_id: nguoiThucHienId,
          ly_do: `Giữ điểm đổi voucher ${mucVoucher.ma_muc} cho hóa đơn ${dto.hoaDonId}`,
        },
      });

      const hetHan = new Date(Date.now() + 30 * 60 * 1000);
      const giuDiem = await tx.giuDiem.create({
        data: {
          khach_hang_id: khachHangId,
          muc_voucher_id: mucVoucher.id,
          hoa_don_id: dto.hoaDonId,
          so_diem: mucVoucher.so_diem_can,
          het_han: hetHan,
          trang_thai: 'DANG_GIU',
        },
        include: {
          muc_voucher: true,
        },
      });

      return {
        ...giuDiem,
        soDuDiemSauKhiGiu: soDuSau,
      };
    });
  }

  /**
   * Hủy giữ điểm khi nhân viên gỡ voucher hoặc hủy đơn tạm trước khi thanh toán (POST /khach-hang/giu-diem/:giuId/huy — FR-KH-07):
   * - Ghi lich_su_diem HOAN_DIEM, cộng lại diem_hien_co, đặt trang_thai = DA_HOAN.
   */
  async huyGiuDiemVoucher(
    chiNhanhId: string,
    giuId: string,
    nguoiThucHienId?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // Khóa dòng giu_diem (FOR UPDATE) để chống 2 worker hoàn điểm trùng cùng 1 bản ghi
      await tx.$queryRaw`
        SELECT id, trang_thai
        FROM giu_diem
        WHERE id = ${giuId}::uuid
        FOR UPDATE;
      `;

      const giu = await tx.giuDiem.findUnique({
        where: { id: giuId },
        include: { khach_hang: true, muc_voucher: true },
      });

      if (!giu || giu.khach_hang.chi_nhanh_id !== chiNhanhId) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Không tìm thấy bản ghi giữ điểm ${giuId}`,
        });
      }

      if (giu.trang_thai === 'DA_HOAN') {
        return giu;
      }

      if (giu.trang_thai === 'DA_DUNG') {
        throw new ConflictException({
          maLoi: 'TRANG_THAI_KHONG_HOP_LE',
          thongDiep:
            'Bản ghi giữ điểm đã được sử dụng trên hóa đơn thanh toán, không thể hủy',
        });
      }

      const khRows: any[] = await tx.$queryRaw`
        SELECT id, diem_hien_co
        FROM khach_hang
        WHERE id = ${giu.khach_hang_id}::uuid
        FOR UPDATE;
      `;
      const diemHienCo = Number(khRows[0]?.diem_hien_co ?? giu.khach_hang.diem_hien_co);
      const soDuSau = diemHienCo + giu.so_diem;

      await tx.khachHang.update({
        where: { id: giu.khach_hang_id },
        data: {
          diem_hien_co: soDuSau,
          phien_ban: { increment: 1 },
        },
      });

      await tx.lichSuDiem.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          khach_hang_id: giu.khach_hang_id,
          loai: LoaiBienDongDiem.HOAN_DIEM,
          so_diem: giu.so_diem,
          so_du_sau: soDuSau,
          hoa_don_id: null,
          nguoi_thuc_hien_id: nguoiThucHienId || null,
          ly_do: `Hoàn ${giu.so_diem} điểm đang giữ (voucher ${giu.muc_voucher.ma_muc}, đơn ${giu.hoa_don_id})`,
        },
      });

      const capNhat = await tx.giuDiem.update({
        where: { id: giu.id },
        data: { trang_thai: 'DA_HOAN' },
      });

      return {
        ...capNhat,
        soDuDiemSauKhiHoan: soDuSau,
      };
    });
  }

  /**
   * Job tự động hoàn các bản ghi giữ điểm đã quá hạn 30 phút (job hoan-diem-giu — FR-KH-07, Mục 4.3)
   */
  async jobHoanDiemGiuQuaHan(chiNhanhId: string) {
    const batDauLuc = new Date();
    const danhSachQuaHan = await this.prisma.giuDiem.findMany({
      where: {
        trang_thai: 'DANG_GIU',
        het_han: { lt: new Date() },
        khach_hang: { chi_nhanh_id: chiNhanhId },
      },
    });

    let soBanGhiDaHoan = 0;
    for (const giu of danhSachQuaHan) {
      await this.huyGiuDiemVoucher(chiNhanhId, giu.id);
      soBanGhiDaHoan++;
    }

    const ketQua = {
      soBanGhiDaHoan,
      thoiGianChay: new Date().toISOString(),
    };

    await this.prisma.lanChayJob.create({
      data: {
        ten_job: 'hoan-diem-giu',
        bat_dau_luc: batDauLuc,
        ket_thuc_luc: new Date(),
        trang_thai: 'THANH_CONG',
        ket_qua: ketQua,
      },
    });

    return ketQua;
  }

  // ============================================================================
  // 4. QUẢN LÝ HỒ SƠ, LỊCH SỬ MUA & LỊCH SỬ ĐIỂM CHO QUẢN LÝ (FR-KH-09, FR-KH-10)
  // ============================================================================
  async layDanhSachKhachHang(
    chiNhanhId: string,
    tuKhoa?: string,
    trang = 1,
    kichThuoc = 50,
    chiLayDaXoa = false,
  ) {
    const skip = Math.max(0, (Number(trang) - 1) * Number(kichThuoc));
    const take = Math.min(100, Math.max(1, Number(kichThuoc)));

    const where: any = {
      chi_nhanh_id: chiNhanhId,
      da_xoa_luc: chiLayDaXoa ? { not: null } : null,
      da_xoa_vinh_vien_luc: null,
      ...(tuKhoa
        ? {
            OR: [
              { so_dien_thoai: { contains: tuKhoa.trim() } },
              { ho_ten: { contains: tuKhoa.trim(), mode: 'insensitive' } },
              { ma_kh: { contains: tuKhoa.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [duLieu, tong] = await Promise.all([
      this.prisma.khachHang.findMany({
        where,
        orderBy: { tao_luc: 'desc' },
        skip,
        take,
      }),
      this.prisma.khachHang.count({ where }),
    ]);

    return { duLieu, tong };
  }

  async xoaMemKhachHang(chiNhanhId: string, id: string) {
    return xoaMemBanGhi(this.prisma.khachHang, chiNhanhId, id, 'Khách hàng');
  }

  async khoiPhucKhachHang(chiNhanhId: string, id: string) {
    return khoiPhucBanGhi(this.prisma.khachHang, chiNhanhId, id, 'Khách hàng');
  }

  async xoaVinhVienKhachHang(chiNhanhId: string, id: string) {
    return xoaVinhVienBanGhi(this.prisma.khachHang, chiNhanhId, id, 'Khách hàng');
  }

  async layChiTietKhachHang(chiNhanhId: string, khachHangId: string) {
    const khach = await this.prisma.khachHang.findFirst({
      where: { id: khachHangId, chi_nhanh_id: chiNhanhId },
    });
    if (!khach) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: `Không tìm thấy khách hàng ${khachHangId}`,
      });
    }
    return khach;
  }

  /**
   * Cập nhật thông tin khách hàng: đổi SĐT kiểm trùng và ghi nhật ký giá trị trước/sau (FR-KH-09)
   */
  async capNhatKhachHang(
    chiNhanhId: string,
    khachHangId: string,
    nguoiThucHienId: string,
    dto: CapNhatKhachHangDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const khach = await tx.khachHang.findFirst({
        where: { id: khachHangId, chi_nhanh_id: chiNhanhId },
      });
      if (!khach) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Không tìm thấy khách hàng ${khachHangId}`,
        });
      }

      let sdtMoi = khach.so_dien_thoai;
      if (dto.soDienThoai !== undefined) {
        sdtMoi = this.chuanHoaSoDienThoai(dto.soDienThoai);
        if (sdtMoi !== khach.so_dien_thoai) {
          const trung = await tx.khachHang.findFirst({
            where: {
              chi_nhanh_id: chiNhanhId,
              so_dien_thoai: sdtMoi,
              da_xoa_vinh_vien_luc: null,
            },
          });
          if (trung) {
            throw new ConflictException({
              maLoi: 'TRUNG_SDT',
              thongDiep: `Số điện thoại ${sdtMoi} đã thuộc về khách hàng khác`,
              chiTiet: trung,
            });
          }
        }
      }

      const capNhat = await tx.khachHang.update({
        where: { id: khach.id },
        data: {
          so_dien_thoai: sdtMoi,
          ...(dto.hoTen !== undefined ? { ho_ten: dto.hoTen.trim() } : {}),
          ...(dto.ngaySinh !== undefined
            ? { ngay_sinh: dto.ngaySinh ? new Date(dto.ngaySinh) : null }
            : {}),
          phien_ban: { increment: 1 },
        },
      });

      await tx.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: nguoiThucHienId,
          hanh_dong: 'CAP_NHAT_KHACH_HANG',
          doi_tuong: 'KHACH_HANG',
          doi_tuong_id: khach.id,
          gia_tri_truoc: {
            soDienThoai: khach.so_dien_thoai,
            hoTen: khach.ho_ten,
            ngaySinh: khach.ngay_sinh,
          },
          gia_tri_sau: {
            soDienThoai: capNhat.so_dien_thoai,
            hoTen: capNhat.ho_ten,
            ngaySinh: capNhat.ngay_sinh,
          },
        },
      });

      return capNhat;
    });
  }

  async layLichSuHoaDonKhachHang(chiNhanhId: string, khachHangId: string) {
    await this.layChiTietKhachHang(chiNhanhId, khachHangId);
    return this.prisma.hoaDon.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        khach_hang_id: khachHangId,
      },
      include: {
        chi_tiet_hoa_dons: {
          include: {
            hang_hoa: { select: { id: true, ma_hang: true, ten_hang: true } },
            don_vi: { select: { id: true, ten_dv: true } },
          },
        },
        thanh_toans: true,
      },
      orderBy: { thoi_gian: 'desc' },
    });
  }

  async layLichSuDiemKhachHang(chiNhanhId: string, khachHangId: string) {
    await this.layChiTietKhachHang(chiNhanhId, khachHangId);
    return this.prisma.lichSuDiem.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        khach_hang_id: khachHangId,
      },
      include: {
        hoa_don: { select: { id: true, ma_hd: true, thoi_gian: true } },
        phieu_doi_tra: { select: { id: true, ma_phieu: true, thoi_gian: true } },
        nguoi_thuc_hien: {
          select: { id: true, ho_ten: true, ten_dang_nhap: true },
        },
      },
      orderBy: { thoi_gian: 'desc' },
    });
  }

  /**
   * Điều chỉnh điểm thủ công có lý do và phân quyền (POST /khach-hang/:id/dieu-chinh-diem — FR-KH-10)
   */
  async dieuChinhDiem(
    chiNhanhId: string,
    khachHangId: string,
    nguoiThucHienId: string,
    dto: DieuChinhDiemDto,
  ) {
    const lyDoTrim = (dto.lyDo || '').trim();
    if (!lyDoTrim) {
      throw new UnprocessableEntityException({
        maLoi: 'THIEU_LY_DO',
        thongDiep: 'Điều chỉnh điểm khách hàng bắt buộc phải có lý do (FR-KH-10)',
      });
    }

    if (!dto.soDiem || dto.soDiem === 0) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Số điểm điều chỉnh phải khác 0',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const khRows: any[] = await tx.$queryRaw`
        SELECT id, diem_hien_co, ho_ten
        FROM khach_hang
        WHERE id = ${khachHangId}::uuid
          AND chi_nhanh_id = ${chiNhanhId}::uuid
        FOR UPDATE;
      `;
      if (!khRows || khRows.length === 0) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Không tìm thấy khách hàng ${khachHangId}`,
        });
      }

      const diemTruoc = Number(khRows[0].diem_hien_co);
      const soDuSau = diemTruoc + Math.trunc(dto.soDiem);
      if (soDuSau < 0) {
        throw new UnprocessableEntityException({
          maLoi: 'KHONG_DU_DIEM',
          thongDiep: `Số dư điểm hiện tại (${diemTruoc}) không đủ để trừ ${Math.abs(dto.soDiem)} điểm`,
        });
      }

      const capNhatKh = await tx.khachHang.update({
        where: { id: khachHangId },
        data: {
          diem_hien_co: soDuSau,
          phien_ban: { increment: 1 },
        },
      });

      const dongLichSu = await tx.lichSuDiem.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          khach_hang_id: khachHangId,
          loai: LoaiBienDongDiem.DIEU_CHINH,
          so_diem: Math.trunc(dto.soDiem),
          so_du_sau: soDuSau,
          nguoi_thuc_hien_id: nguoiThucHienId,
          ly_do: lyDoTrim,
        },
      });

      await tx.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: nguoiThucHienId,
          hanh_dong: 'DIEU_CHINH_DIEM_KHACH_HANG',
          doi_tuong: 'KHACH_HANG',
          doi_tuong_id: khachHangId,
          gia_tri_truoc: { diemHienCo: diemTruoc },
          gia_tri_sau: {
            diemHienCo: soDuSau,
            soDiemDieuChinh: Math.trunc(dto.soDiem),
          },
          ly_do: lyDoTrim,
        },
      });

      return {
        khachHang: capNhatKh,
        lichSuDiem: dongLichSu,
      };
    });
  }

  // ============================================================================
  // 5. JOB ĐỐI CHIẾU SỐ DƯ ĐIỂM & HẾT HẠN ĐIỂM (FR-KH-12)
  // ============================================================================
  /**
   * Job đối chiếu số dư điểm (FR-KH-12):
   * So sánh khach_hang.diem_hien_co với tổng lich_su_diem.so_diem của từng khách.
   * Nếu lệch thì tạo cảnh báo LECH_DIEM cho quản lý, tuyệt đối KHÔNG tự sửa.
   */
  async jobDoiChieuDiem(chiNhanhId: string) {
    const batDauLuc = new Date();
    const khachHangs = await this.prisma.khachHang.findMany({
      where: { chi_nhanh_id: chiNhanhId },
      include: {
        lich_su_diems: {
          select: { so_diem: true },
        },
      },
    });

    const danhSachLech: Array<{
      khachHangId: string;
      maKh: string;
      soDienThoai: string;
      diemHienCo: number;
      tongSoDiemSoCai: number;
      chenhLech: number;
    }> = [];

    for (const kh of khachHangs) {
      const tongSoDiemSoCai = kh.lich_su_diems.reduce(
        (acc, l) => acc + Number(l.so_diem),
        0,
      );
      if (kh.diem_hien_co !== tongSoDiemSoCai) {
        const chenhLech = kh.diem_hien_co - tongSoDiemSoCai;
        danhSachLech.push({
          khachHangId: kh.id,
          maKh: kh.ma_kh,
          soDienThoai: kh.so_dien_thoai,
          diemHienCo: kh.diem_hien_co,
          tongSoDiemSoCai,
          chenhLech,
        });

        await this.prisma.canhBao.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            loai: LoaiCanhBao.LECH_DIEM,
            nhom_thong_bao: NhomThongBao.HE_THONG,
            muc_do_nghiem_trong: MucDoNghiemTrong.CANH_BAO,
            tieu_de: 'Lệch số dư điểm khách hàng',
            muc_do: 2,
            noi_dung: `[FR-KH-12] Lệch số dư điểm khách hàng ${kh.ma_kh} (${kh.ho_ten || kh.so_dien_thoai}): diem_hien_co = ${kh.diem_hien_co}, tổng sổ cái lich_su_diem = ${tongSoDiemSoCai} (chênh ${chenhLech}). Cần quản lý kiểm tra.`,
          },
        });
      }
    }

    const ketQua = {
      tongSoKhachKiemTra: khachHangs.length,
      soKhachLechDiem: danhSachLech.length,
      danhSachLech,
      thoiGianChay: new Date().toISOString(),
    };

    await this.prisma.lanChayJob.create({
      data: {
        ten_job: 'doi-chieu-diem',
        bat_dau_luc: batDauLuc,
        ket_thuc_luc: new Date(),
        trang_thai: 'THANH_CONG',
        ket_qua: ketQua,
      },
    });

    return ketQua;
  }
}

