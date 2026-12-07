import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import * as argon2 from 'argon2';
import * as jwt from 'jsonwebtoken';
import {
  DangNhapDto,
  LamMoiTokenDto,
  DuyetPinDto,
  DoiMatKhauDto,
  DoiPinDto,
  TaoTaiKhoanDto,
  CapNhatTaiKhoanDto,
  DatLaiMatKhauDto,
  TaoLichLamViecDto,
} from './dto/tai-khoan.dto';
import { TrangThaiCa, TrangThaiTaiKhoan } from '@prisma/client';

@Injectable()
export class TaiKhoanService {
  private readonly jwtSecret =
    process.env.JWT_SECRET || 'sieuthi_mini_jwt_super_secret_key_at_least_32_characters';
  private readonly jwtTtl = process.env.JWT_TTL || '15m';
  private readonly refreshTtl = process.env.REFRESH_TTL || '7d';

  constructor(private prisma: PrismaService) {}

  /**
   * Đăng nhập hệ thống (FR-TK-01, D08)
   */
  async dangNhap(dto: DangNhapDto) {
    const taiKhoan = await this.prisma.taiKhoan.findUnique({
      where: { ten_dang_nhap: dto.tenDangNhap },
      include: {
        vai_tro: {
          include: {
            vai_tro_quyens: true,
          },
        },
      },
    });

    if (!taiKhoan) {
      throw new UnauthorizedException({
        maLoi: 'SAI_THONG_TIN',
        thongDiep: 'Tên đăng nhập hoặc mật khẩu không chính xác',
      });
    }

    // Kiểm tra tài khoản bị khóa vĩnh viễn / quản trị khóa
    if (taiKhoan.trang_thai === TrangThaiTaiKhoan.BI_KHOA) {
      throw new ForbiddenException({
        maLoi: 'TAI_KHOAN_BI_KHOA',
        thongDiep: 'Tài khoản của bạn đã bị khóa bởi Quản trị viên',
      });
    }

    // Kiểm tra khóa tạm thời do sai mật khẩu quá 5 lần (D08)
    const now = new Date();
    if (taiKhoan.khoa_den && taiKhoan.khoa_den > now) {
      const conLaiPhut = Math.ceil(
        (taiKhoan.khoa_den.getTime() - now.getTime()) / (60 * 1000),
      );
      throw new ForbiddenException({
        maLoi: 'KHOA_TAM_THOI',
        thongDiep: `Tài khoản tạm thời bị khóa do nhập sai mật khẩu nhiều lần. Vui lòng thử lại sau ${conLaiPhut} phút`,
      });
    }

    // Xác thực mật khẩu qua Argon2
    const matKhauDung = await argon2.verify(taiKhoan.mat_khau_bam, dto.matKhau);
    if (!matKhauDung) {
      const soLanMoi = taiKhoan.so_lan_sai + 1;
      let khoaDen: Date | null = null;
      if (soLanMoi >= 5) {
        khoaDen = new Date(Date.now() + 15 * 60 * 1000); // Khóa 15 phút theo D08
      }

      await this.prisma.taiKhoan.update({
        where: { id: taiKhoan.id },
        data: {
          so_lan_sai: soLanMoi,
          khoa_den: khoaDen,
        },
      });

      if (soLanMoi >= 5) {
        throw new ForbiddenException({
          maLoi: 'KHOA_TAM_THOI',
          thongDiep: 'Bạn đã nhập sai mật khẩu 5 lần liên tiếp. Tài khoản bị tạm khóa 15 phút.',
        });
      }

      throw new UnauthorizedException({
        maLoi: 'SAI_THONG_TIN',
        thongDiep: `Tên đăng nhập hoặc mật khẩu không đúng. Còn lại ${5 - soLanMoi} lần thử.`,
      });
    }

    // Đăng nhập thành công -> Reset số lần sai và mở khóa
    if (taiKhoan.so_lan_sai > 0 || taiKhoan.khoa_den) {
      await this.prisma.taiKhoan.update({
        where: { id: taiKhoan.id },
        data: {
          so_lan_sai: 0,
          khoa_den: null,
        },
      });
    }

    // Lấy danh sách mã quyền
    const danhSachQuyen = taiKhoan.vai_tro.vai_tro_quyens.map((vq) => vq.quyen_ma);

    const payload = {
      id: taiKhoan.id,
      chiNhanhId: taiKhoan.chi_nhanh_id,
      tenDangNhap: taiKhoan.ten_dang_nhap,
      hoTen: taiKhoan.ho_ten,
      vaiTroMa: taiKhoan.vai_tro.ma,
      danhSachQuyen,
      batBuocDoiMk: taiKhoan.bat_buoc_doi_mk,
      loaiToken: 'ACCESS',
    };

    const accessToken = jwt.sign(payload, this.jwtSecret, { expiresIn: this.jwtTtl as any });
    const refreshToken = jwt.sign(
      { id: taiKhoan.id, loaiToken: 'REFRESH', jti: `${Date.now()}_${Math.random()}` },
      this.jwtSecret,
      { expiresIn: this.refreshTtl as any },
    );

    // Lưu hash refresh token vào bảng phien_lam_moi
    const refreshHash = await argon2.hash(refreshToken);
    const hetHanDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.prisma.phienLamMoi.create({
      data: {
        tai_khoan_id: taiKhoan.id,
        bam_token: refreshHash,
        het_han: hetHanDate,
      },
    });

    return {
      accessToken,
      refreshToken,
      nguoiDung: {
        id: taiKhoan.id,
        tenDangNhap: taiKhoan.ten_dang_nhap,
        hoTen: taiKhoan.ho_ten,
        vaiTro: taiKhoan.vai_tro.ten,
        vaiTroMa: taiKhoan.vai_tro.ma,
        danhSachQuyen,
        batBuocDoiMk: taiKhoan.bat_buoc_doi_mk,
      },
    };
  }

  /**
   * Làm mới token (FR-TK-02)
   */
  async lamMoiToken(dto: LamMoiTokenDto) {
    let decoded: any;
    try {
      decoded = jwt.verify(dto.refreshToken, this.jwtSecret);
    } catch (e) {
      throw new UnauthorizedException({
        maLoi: 'TOKEN_HET_HAN',
        thongDiep: 'Refresh token đã hết hạn hoặc không hợp lệ',
      });
    }

    if (decoded.loaiToken !== 'REFRESH' || !decoded.id) {
      throw new UnauthorizedException({
        maLoi: 'SAI_THONG_TIN',
        thongDiep: 'Loại token không hợp lệ',
      });
    }

    // Tìm phiên làm việc hợp lệ trong database
    const danhSachPhien = await this.prisma.phienLamMoi.findMany({
      where: {
        tai_khoan_id: decoded.id,
        thu_hoi: false,
        het_han: { gt: new Date() },
      },
    });

    let phienHopLe: any = null;
    for (const phien of danhSachPhien) {
      const match = await argon2.verify(phien.bam_token, dto.refreshToken);
      if (match) {
        phienHopLe = phien;
        break;
      }
    }

    if (!phienHopLe) {
      throw new UnauthorizedException({
        maLoi: 'TOKEN_KHONG_HOP_LE',
        thongDiep: 'Refresh token không tồn tại hoặc đã bị thu hồi',
      });
    }

    // Thu hồi phiên cũ (Token rotation)
    await this.prisma.phienLamMoi.update({
      where: { id: phienHopLe.id },
      data: { thu_hoi: true },
    });

    // Lấy thông tin tài khoản mới nhất
    const taiKhoan = await this.prisma.taiKhoan.findUnique({
      where: { id: decoded.id },
      include: {
        vai_tro: {
          include: {
            vai_tro_quyens: true,
          },
        },
      },
    });

    if (!taiKhoan || taiKhoan.trang_thai === TrangThaiTaiKhoan.BI_KHOA) {
      throw new ForbiddenException({
        maLoi: 'TAI_KHOAN_BI_KHOA',
        thongDiep: 'Tài khoản không khả dụng hoặc đã bị khóa',
      });
    }

    const danhSachQuyen = taiKhoan.vai_tro.vai_tro_quyens.map((vq) => vq.quyen_ma);

    const newAccessToken = jwt.sign(
      {
        id: taiKhoan.id,
        chiNhanhId: taiKhoan.chi_nhanh_id,
        tenDangNhap: taiKhoan.ten_dang_nhap,
        hoTen: taiKhoan.ho_ten,
        vaiTroMa: taiKhoan.vai_tro.ma,
        danhSachQuyen,
        batBuocDoiMk: taiKhoan.bat_buoc_doi_mk,
        loaiToken: 'ACCESS',
      },
      this.jwtSecret,
      { expiresIn: this.jwtTtl as any },
    );

    const newRefreshToken = jwt.sign(
      { id: taiKhoan.id, loaiToken: 'REFRESH', jti: `${Date.now()}_${Math.random()}` },
      this.jwtSecret,
      { expiresIn: this.refreshTtl as any },
    );

    const newHash = await argon2.hash(newRefreshToken);
    await this.prisma.phienLamMoi.create({
      data: {
        tai_khoan_id: taiKhoan.id,
        bam_token: newHash,
        het_han: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    };
  }

  /**
   * Đăng xuất (FR-TK-02)
   * Nếu gọi từ máy POS (có header X-May-Id) và nhân viên đang có ca mở (DANG_MO),
   * bắt buộc kết ca trước khi đăng xuất (409 DANG_MO_CA).
   */
  async dangXuat(taiKhoanId: string, mayId?: string) {
    const maMayChuan = mayId?.trim();
    if (maMayChuan) {
      const caDangMo = await this.prisma.caLamViec.findFirst({
        where: {
          nhan_vien_id: taiKhoanId,
          trang_thai: TrangThaiCa.DANG_MO,
          da_xoa_luc: null,
        },
        select: {
          id: true,
          ma_ca: true,
          may_id: true,
        },
        orderBy: { thoi_gian_mo: 'desc' },
      });

      if (caDangMo) {
        throw new ConflictException({
          maLoi: 'DANG_MO_CA',
          caId: caDangMo.id,
          maCa: caDangMo.ma_ca,
          mayId: caDangMo.may_id,
          thongDiep: `Bạn đang trong ca làm việc (${caDangMo.ma_ca}). Vui lòng thực hiện kết ca trước khi đăng xuất.`,
        });
      }
    }

    await this.prisma.phienLamMoi.updateMany({
      where: { tai_khoan_id: taiKhoanId, thu_hoi: false },
      data: { thu_hoi: true },
    });
    return { thongDiep: 'Đăng xuất thành công' };
  }

  /**
   * Xác thực PIN cho thao tác nhạy cảm (FR-TK-03)
   * Sinh token duyệt 1 lần X-Token-Duyet có hiệu lực trong 2 phút
   */
  async duyetPin(taiKhoanId: string, dto: DuyetPinDto) {
    const taiKhoan = await this.prisma.taiKhoan.findUnique({
      where: { id: taiKhoanId },
      include: {
        vai_tro: {
          include: {
            vai_tro_quyens: true,
          },
        },
      },
    });

    if (!taiKhoan || !taiKhoan.ma_pin_bam) {
      throw new BadRequestException({
        maLoi: 'CHUA_CAI_DAT_PIN',
        thongDiep: 'Tài khoản chưa được thiết lập mã PIN phê duyệt',
      });
    }

    const pinDung = await argon2.verify(taiKhoan.ma_pin_bam, dto.maPin);
    if (!pinDung) {
      throw new UnauthorizedException({
        maLoi: 'SAI_PIN',
        thongDiep: 'Mã PIN phê duyệt không chính xác',
      });
    }

    const danhSachQuyen = taiKhoan.vai_tro.vai_tro_quyens.map((vq) => vq.quyen_ma);

    // Sinh X-Token-Duyet 2 phút
    const xTokenDuyet = jwt.sign(
      {
        taiKhoanId: taiKhoan.id,
        hoTen: taiKhoan.ho_ten,
        danhSachQuyen,
        loaiToken: 'X_TOKEN_DUYET',
      },
      this.jwtSecret,
      { expiresIn: '2m' },
    );

    return {
      xTokenDuyet,
      thoiGianHieuLucGiay: 120,
    };
  }

  /**
   * Đổi mật khẩu (FR-TK-04)
   */
  async doiMatKhau(taiKhoanId: string, dto: DoiMatKhauDto) {
    const taiKhoan = await this.prisma.taiKhoan.findUnique({
      where: { id: taiKhoanId },
    });

    if (!taiKhoan) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Tài khoản không tồn tại',
      });
    }

    const matKhauDung = await argon2.verify(taiKhoan.mat_khau_bam, dto.matKhauHienTai);
    if (!matKhauDung) {
      throw new UnauthorizedException({
        maLoi: 'SAI_THONG_TIN',
        thongDiep: 'Mật khẩu hiện tại không chính xác',
      });
    }

    const matKhauMoiHash = await argon2.hash(dto.matKhauMoi);
    await this.prisma.taiKhoan.update({
      where: { id: taiKhoanId },
      data: {
        mat_khau_bam: matKhauMoiHash,
        bat_buoc_doi_mk: false,
      },
    });

    return { thongDiep: 'Đổi mật khẩu thành công' };
  }

  /**
   * Đổi mã PIN (FR-TK-04)
   */
  async doiPin(taiKhoanId: string, dto: DoiPinDto) {
    const pinHash = await argon2.hash(dto.maPinMoi);
    await this.prisma.taiKhoan.update({
      where: { id: taiKhoanId },
      data: {
        ma_pin_bam: pinHash,
      },
    });

    return { thongDiep: 'Cập nhật mã PIN thành công' };
  }

  async layDanhSachVaiTro() {
    return this.prisma.vaiTro.findMany({
      select: { id: true, ma: true, ten: true },
      orderBy: { ma: 'asc' },
    });
  }

  /**
   * Quản lý danh sách tài khoản (FR-TK-05)
   */
  async layDanhSachTaiKhoan(chiNhanhId: string) {
    return this.prisma.taiKhoan.findMany({
      where: { chi_nhanh_id: chiNhanhId },
      select: {
        id: true,
        ma_tk: true,
        ho_ten: true,
        ten_dang_nhap: true,
        trang_thai: true,
        so_dien_thoai: true,
        ngay_vao_lam: true,
        bat_buoc_doi_mk: true,
        tao_luc: true,
        vai_tro: {
          select: {
            id: true,
            ma: true,
            ten: true,
          },
        },
      },
      orderBy: { tao_luc: 'asc' },
    });
  }

  /**
   * Tạo tài khoản mới (FR-TK-05)
   */
  async taoTaiKhoan(chiNhanhId: string, taoBoi: string, dto: TaoTaiKhoanDto) {
    const tonTai = await this.prisma.taiKhoan.findUnique({
      where: { ten_dang_nhap: dto.tenDangNhap },
    });

    if (tonTai) {
      throw new ConflictException({
        maLoi: 'TRUNG_MA',
        thongDiep: `Tên đăng nhập '${dto.tenDangNhap}' đã tồn tại trong hệ thống`,
      });
    }

    const matKhauHash = await argon2.hash(dto.matKhau);
    const pinHash = dto.maPin ? await argon2.hash(dto.maPin) : null;
    const maTk = `TK-${Date.now().toString().slice(-6)}`;

    const taiKhoanMoi = await this.prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_tk: maTk,
        ho_ten: dto.hoTen,
        ten_dang_nhap: dto.tenDangNhap,
        mat_khau_bam: matKhauHash,
        ma_pin_bam: pinHash,
        vai_tro_id: dto.vaiTroId,
        so_dien_thoai: dto.soDienThoai,
        bat_buoc_doi_mk: true, // Luôn yêu cầu đổi mật khẩu lần đầu
        tao_boi: taoBoi,
      },
      select: {
        id: true,
        ma_tk: true,
        ho_ten: true,
        ten_dang_nhap: true,
        vai_tro_id: true,
        trang_thai: true,
        tao_luc: true,
      },
    });

    return taiKhoanMoi;
  }

  /**
   * Cập nhật thông tin tài khoản (FR-TK-05)
   */
  async capNhatTaiKhoan(id: string, dto: CapNhatTaiKhoanDto) {
    const taiKhoan = await this.prisma.taiKhoan.findUnique({ where: { id } });
    if (!taiKhoan) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Tài khoản không tồn tại',
      });
    }

    return this.prisma.taiKhoan.update({
      where: { id },
      data: {
        ho_ten: dto.hoTen,
        vai_tro_id: dto.vaiTroId,
        so_dien_thoai: dto.soDienThoai,
      },
    });
  }

  /**
   * Khóa tài khoản (FR-TK-06)
   */
  async khoaTaiKhoan(id: string) {
    await this.prisma.taiKhoan.update({
      where: { id },
      data: { trang_thai: TrangThaiTaiKhoan.BI_KHOA },
    });
    // Thu hồi các phiên đăng nhập đang mở
    await this.prisma.phienLamMoi.updateMany({
      where: { tai_khoan_id: id, thu_hoi: false },
      data: { thu_hoi: true },
    });
    return { thongDiep: 'Đã khóa tài khoản' };
  }

  /**
   * Mở khóa tài khoản (FR-TK-06)
   */
  async moKhoaTaiKhoan(id: string) {
    await this.prisma.taiKhoan.update({
      where: { id },
      data: {
        trang_thai: TrangThaiTaiKhoan.HOAT_DONG,
        so_lan_sai: 0,
        khoa_den: null,
      },
    });
    return { thongDiep: 'Đã mở khóa tài khoản' };
  }

  /**
   * Đặt lại mật khẩu (FR-TK-06)
   */
  async datLaiMatKhau(id: string, dto: DatLaiMatKhauDto) {
    const matKhauHash = await argon2.hash(dto.matKhauMoi);
    await this.prisma.taiKhoan.update({
      where: { id },
      data: {
        mat_khau_bam: matKhauHash,
        bat_buoc_doi_mk: true,
        so_lan_sai: 0,
        khoa_den: null,
      },
    });
    return { thongDiep: 'Đã đặt lại mật khẩu thành công. Yêu cầu đổi MK lần đầu.' };
  }

  /**
   * Xem nhật ký thao tác hệ thống (FR-TK-09)
   */
  async xemNhatKy(chiNhanhId: string, tuNgay?: string, denNgay?: string, taiKhoanId?: string) {
    const where: any = { chi_nhanh_id: chiNhanhId };

    if (tuNgay || denNgay) {
      where.thoi_gian = {};
      if (tuNgay) where.thoi_gian.gte = new Date(tuNgay);
      if (denNgay) where.thoi_gian.lte = new Date(denNgay);
    }
    if (taiKhoanId) {
      where.tai_khoan_id = taiKhoanId;
    }

    const danhSach = await this.prisma.nhatKyHeThong.findMany({
      where,
      orderBy: { thoi_gian: 'desc' },
      take: 100,
    });

    // BigInt ID chuyển thành String khi trả về JSON
    return danhSach.map((nk) => ({
      ...nk,
      id: nk.id.toString(),
    }));
  }

  /**
   * Lịch làm việc ca nhân viên (FR-TK-07)
   */
  async layLichLamViec(chiNhanhId: string, tuNgay?: string, denNgay?: string) {
    const where: any = { chi_nhanh_id: chiNhanhId };
    if (tuNgay || denNgay) {
      where.ngay = {};
      if (tuNgay) where.ngay.gte = new Date(tuNgay);
      if (denNgay) where.ngay.lte = new Date(denNgay);
    }
    return this.prisma.lichLamViec.findMany({
      where,
      include: {
        tai_khoan: {
          select: { id: true, ho_ten: true, ma_tk: true },
        },
      },
      orderBy: { ngay: 'asc' },
    });
  }

  async taoLichLamViec(chiNhanhId: string, dto: TaoLichLamViecDto) {
    return this.prisma.lichLamViec.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        tai_khoan_id: dto.taiKhoanId,
        ngay: new Date(dto.ngay),
        gio_bat_dau: dto.gioBatDau,
        gio_ket_thuc: dto.gioKetThuc,
        ghi_chu: dto.ghiChu,
      },
    });
  }
}
