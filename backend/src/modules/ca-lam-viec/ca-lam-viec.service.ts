import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import {
  MoCaDto,
  KetCaDto,
  GiaiTrinhCaDto,
  XacNhanChenhLechDto,
  XuLyChenhLechCaDto,
} from './dto/ca-lam-viec.dto';
import {
  TrangThaiCa,
  TrangThaiXuLyChenhLech,
  PhuongThucTT,
  TrangThaiHoaDon,
  TrangThaiPhieu,
  HinhThucDoiTra,
  LoaiCanhBao,
  LoaiBienDongTon,
  NhomThongBao,
  MucDoNghiemTrong,
  Prisma,
} from '@prisma/client';

@Injectable()
export class CaLamViecService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  private async timMocKetCaTuLichLamViec(
    chiNhanhId: string,
    nhanVienId: string,
    thoiGianMo: Date,
  ): Promise<Date | null> {
    const vnNow = new Date(thoiGianMo.getTime() + 7 * 3600 * 1000);
    const yyyy = vnNow.getUTCFullYear();
    const mm = String(vnNow.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(vnNow.getUTCDate()).padStart(2, '0');
    const ngayDate = new Date(`${yyyy}-${mm}-${dd}T00:00:00.000Z`);

    const cacLich = await this.prisma.lichLamViec.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        tai_khoan_id: nhanVienId,
        ngay: ngayDate,
      },
      orderBy: { gio_bat_dau: 'asc' },
    });

    for (const lich of cacLich) {
      if (!/^\d{2}:\d{2}$/.test(lich.gio_ket_thuc)) continue;
      const moc = new Date(`${yyyy}-${mm}-${dd}T${lich.gio_ket_thuc}:00.000+07:00`);
      if (!Number.isNaN(moc.getTime()) && moc.getTime() >= thoiGianMo.getTime()) {
        return moc;
      }
    }
    return null;
  }

  /**
   * Xác định chính xác các hóa đơn thuộc 1 ca theo ranh giới thời gian [batDauHieuLuc, mocKetCa],
   * hoàn toàn KHÔNG phụ thuộc vào thời điểm thu ngân bấm nút Kết ca.
   * - Hóa đơn phát sinh SAU mocKetCa (dù gán ca_id của ca cũ vì chưa kịp bấm đóng ca) bị loại khỏi ca cũ
   *   và tự động được gom vào ca kế tiếp trên cùng máy POS.
   */
  async layHoaDonThuocCaTrongTx(
    tx: Prisma.TransactionClient,
    chiNhanhId: string,
    ca: { id: string; may_id: string; thoi_gian_mo: Date; moc_ket_ca?: Date | null },
    mocKetCa: Date,
  ) {
    // Tìm ca liền trước đã chốt mốc kết ca trên cùng máy để tự động nhận hóa đơn phát sinh sau mốc ca trước
    const caTruoc = await tx.caLamViec.findFirst({
      where: {
        chi_nhanh_id: chiNhanhId,
        may_id: ca.may_id,
        id: { not: ca.id },
        moc_ket_ca: { not: null, lte: ca.thoi_gian_mo },
        thoi_gian_bam_ket_ca: { not: null },
        da_xoa_luc: null,
      },
      orderBy: { moc_ket_ca: 'desc' },
      select: { id: true, moc_ket_ca: true, thoi_gian_bam_ket_ca: true },
    });

    const caTruocDongMuon =
      caTruoc?.moc_ket_ca &&
      caTruoc?.thoi_gian_bam_ket_ca &&
      caTruoc.thoi_gian_bam_ket_ca.getTime() > caTruoc.moc_ket_ca.getTime();

    const danhSachHoaDon = await tx.hoaDon.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        trang_thai: TrangThaiHoaDon.DA_THANH_TOAN,
        OR: [
          {
            ca_id: ca.id,
            thoi_gian: { gte: ca.thoi_gian_mo, lte: mocKetCa },
          },
          ...(caTruocDongMuon
            ? [
                {
                  ca_id: caTruoc.id,
                  thoi_gian: { gt: caTruoc.moc_ket_ca!, lte: mocKetCa },
                },
              ]
            : []),
        ],
      },
      include: {
        thanh_toans: true,
        chi_tiet_hoa_dons: true,
      },
      orderBy: { thoi_gian: 'asc' },
    });

    return danhSachHoaDon;
  }

  /**
   * Truy vấn công khai danh sách hóa đơn thuộc về 1 ca (phục vụ báo cáo ca & kiểm thử).
   */
  async layHoaDonThuocCa(chiNhanhId: string, caId: string) {
    const ca = await this.prisma.caLamViec.findFirst({
      where: { id: caId, chi_nhanh_id: chiNhanhId },
    });
    if (!ca) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy ca làm việc',
      });
    }
    const mocKetCa = ca.moc_ket_ca ?? ca.thoi_gian_ket ?? new Date();
    return this.layHoaDonThuocCaTrongTx(this.prisma, chiNhanhId, ca, mocKetCa);
  }

  /**
   * Tự động sinh 1 Lệnh kiểm kê hàng đã bán sau giao ca (idempotent theo ca_lam_viec_id).
   * Nếu ca không bán mặt hàng nào thì không tạo lệnh kiểm kê thừa.
   */
  private async taoLenhKiemKeGiaoCaTrongTx(
    tx: Prisma.TransactionClient,
    chiNhanhId: string,
    ca: { id: string; ma_ca: string; nhan_vien_id: string },
    mocKetCa: Date,
    cacHoaDon: Array<{ id: string }>,
    nguoiTaoId: string,
  ) {
    const daCo = await tx.phieuKiemKe.findFirst({
      where: { chi_nhanh_id: chiNhanhId, ca_lam_viec_id: ca.id },
      include: { chi_tiet_kiem_kes: true },
    });
    if (daCo) {
      return {
        id: daCo.id,
        maPhieu: daCo.ma_phieu,
        soMatHang: daCo.chi_tiet_kiem_kes.length,
        trangThai: daCo.trang_thai,
        daTonTai: true,
      };
    }

    const hoaDonIds = cacHoaDon.map((h) => h.id);
    if (hoaDonIds.length === 0) {
      return null;
    }

    // Tổng hợp chính xác theo từng lô FEFO từ Thẻ kho (bien_dong_ton) của các hóa đơn thuộc ca
    const cacBienDongBan = await tx.bienDongTon.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        loai: LoaiBienDongTon.BAN,
        chung_tu_id: { in: hoaDonIds },
      },
    });

    const tongHopTheoLo = new Map<
      string,
      { hangHoaId: string; loHangId: string; soLuongBan: number }
    >();

    for (const bd of cacBienDongBan) {
      const key = `${bd.hang_hoa_id}::${bd.lo_hang_id}`;
      const sl = Math.abs(Number(bd.so_luong));
      if (sl <= 0) continue;
      const cur = tongHopTheoLo.get(key);
      if (cur) {
        cur.soLuongBan = Number((cur.soLuongBan + sl).toFixed(3));
      } else {
        tongHopTheoLo.set(key, {
          hangHoaId: bd.hang_hoa_id,
          loHangId: bd.lo_hang_id,
          soLuongBan: Number(sl.toFixed(3)),
        });
      }
    }

    if (tongHopTheoLo.size === 0) {
      return null;
    }

    const dsDong = Array.from(tongHopTheoLo.values());
    const loIds = dsDong.map((d) => d.loHangId);
    const cacLo = await tx.loHang.findMany({
      where: { id: { in: loIds } },
      select: { id: true, so_luong_ton: true },
    });
    const mapTonLo = new Map(cacLo.map((l) => [l.id, Number(l.so_luong_ton)]));

    const maPhieu = `KKCA-${ca.ma_ca}-${Date.now().toString().slice(-4)}`;
    const phieu = await tx.phieuKiemKe.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_phieu: maPhieu,
        loai_phieu: 'GIAO_CA',
        ke_hoach_id: null,
        ca_lam_viec_id: ca.id,
        moc_ket_ca: mocKetCa,
        chot_luc: mocKetCa,
        nguoi_kiem_id: nguoiTaoId,
        trang_thai: TrangThaiPhieu.CHO_KIEM_DEM,
        tao_boi: 'HE_THONG_KET_CA',
        chi_tiet_kiem_kes: {
          create: dsDong.map((d) => {
            const tonHienTai = mapTonLo.get(d.loHangId) ?? 0;
            return {
              hang_hoa_id: d.hangHoaId,
              lo_hang_id: d.loHangId,
              so_luong_ban_trong_ca: d.soLuongBan,
              ton_chot: tonHienTai,
              thoi_gian_dem: null, // Chưa kiểm đếm — sẽ ghi nhận riêng từng dòng khi KIEM_KHO đếm
              sl_so_sach: tonHienTai,
              sl_thuc_te: tonHienTai,
              chenh_lech: 0,
              tao_boi: 'HE_THONG_KET_CA',
            };
          }),
        },
      },
    });

    await tx.canhBao.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        loai: LoaiCanhBao.TON_THAP,
        nhom_thong_bao: NhomThongBao.TON_KHO,
        muc_do_nghiem_trong: MucDoNghiemTrong.CANH_BAO,
        tieu_de: `Lệnh kiểm kê giao ca ${ca.ma_ca}`,
        noi_dung: `Ca ${ca.ma_ca} đã kết ca (mốc ${mocKetCa.toISOString()}). Tự động tạo lệnh kiểm kê ${maPhieu} gồm ${dsDong.length} dòng hàng/lô đã bán cần kiểm đếm.`,
        muc_do: 2,
      },
    });

    return {
      id: phieu.id,
      maPhieu: phieu.ma_phieu,
      soMatHang: dsDong.length,
      trangThai: phieu.trang_thai,
      daTonTai: false,
    };
  }

  /**
   * FR-CA-01: Mở ca làm việc mới cho nhân viên
   */
  async moCa(chiNhanhId: string, nhanVienId: string, dto: MoCaDto) {
    // Kiểm tra nhân viên đã có ca đang mở chưa
    const caDangMo = await this.prisma.caLamViec.findFirst({
      where: {
        chi_nhanh_id: chiNhanhId,
        nhan_vien_id: nhanVienId,
        trang_thai: TrangThaiCa.DANG_MO,
      },
    });

    if (caDangMo) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: `Nhân viên đang có ca làm việc chưa kết (${caDangMo.ma_ca})`,
        chiTiet: { caId: caDangMo.id, maCa: caDangMo.ma_ca },
      });
    }

    const thoiGianMo = new Date();
    let mocKetCaDuKien: Date | null = null;
    if (dto.mocKetCa) {
      const parsed = new Date(dto.mocKetCa);
      if (!Number.isNaN(parsed.getTime())) {
        mocKetCaDuKien = parsed;
      }
    } else {
      mocKetCaDuKien = await this.timMocKetCaTuLichLamViec(
        chiNhanhId,
        nhanVienId,
        thoiGianMo,
      );
    }

    const maCa = `CA-${dto.mayId}-${Date.now().toString().slice(-6)}`;
    const caMoi = await this.prisma.caLamViec.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_ca: maCa,
        nhan_vien_id: nhanVienId,
        may_id: dto.mayId,
        thoi_gian_mo: thoiGianMo,
        moc_ket_ca: mocKetCaDuKien,
        quy_dau_ca: BigInt(dto.quyDauCa),
        trang_thai: TrangThaiCa.DANG_MO,
        tao_boi: nhanVienId,
      },
    });

    const caCho = await this.prisma.caLamViec.findFirst({
      where: {
        chi_nhanh_id: chiNhanhId,
        nhan_vien_id: nhanVienId,
        trang_thai: TrangThaiCa.CHO_XAC_NHAN,
        da_xoa_luc: null,
      },
      orderBy: { thoi_gian_mo: 'desc' },
    });

    return {
      id: caMoi.id,
      maCa: caMoi.ma_ca,
      nhanVienId: caMoi.nhan_vien_id,
      mayId: caMoi.may_id,
      thoiGianMo: caMoi.thoi_gian_mo.toISOString(),
      mocKetCa: caMoi.moc_ket_ca?.toISOString() ?? null,
      quyDauCa: Number(caMoi.quy_dau_ca),
      trangThai: caMoi.trang_thai,
      caChoXacNhan: caCho
        ? { id: caCho.id, maCa: caCho.ma_ca, thoiGianMo: caCho.thoi_gian_mo.toISOString() }
        : null,
    };
  }

  /**
   * Lấy ca đang mở của nhân viên hiện tại (Blind Close: tuyệt đối KHÔNG trả soTienHeThong khi ca còn DANG_MO).
   * Tác vụ 3: Ưu tiên trả về ca DANG_MO kèm thông tin caChoXacNhan (nếu ca trước đang chờ Quản lý xác nhận).
   */
  async layCaHienTai(chiNhanhId: string, nhanVienId: string) {
    const caDangMo = await this.prisma.caLamViec.findFirst({
      where: {
        chi_nhanh_id: chiNhanhId,
        nhan_vien_id: nhanVienId,
        trang_thai: TrangThaiCa.DANG_MO,
        da_xoa_luc: null,
      },
      include: {
        dong_doi_soats: true,
        bien_ban_ket_ca: true,
      },
      orderBy: { thoi_gian_mo: 'desc' },
    });

    const caCho = await this.prisma.caLamViec.findFirst({
      where: {
        chi_nhanh_id: chiNhanhId,
        nhan_vien_id: nhanVienId,
        trang_thai: TrangThaiCa.CHO_XAC_NHAN,
        da_xoa_luc: null,
      },
      include: {
        dong_doi_soats: true,
        bien_ban_ket_ca: true,
      },
      orderBy: { thoi_gian_mo: 'desc' },
    });

    const ca = caDangMo ?? caCho;
    if (!ca) {
      return null;
    }

    // Nếu ca còn DANG_MO và chưa nhập tien_mat_dem_duoc -> Blind Close: ẩn hoàn toàn số hệ thống
    const daDemTien = ca.tien_mat_dem_duoc !== null;

    return {
      id: ca.id,
      maCa: ca.ma_ca,
      nhanVienId: ca.nhan_vien_id,
      mayId: ca.may_id,
      thoiGianMo: ca.thoi_gian_mo.toISOString(),
      mocKetCa: ca.moc_ket_ca?.toISOString() ?? null,
      thoiGianBamKetCa: ca.thoi_gian_bam_ket_ca?.toISOString() ?? null,
      thoiGianKet: ca.thoi_gian_ket?.toISOString() ?? null,
      quyDauCa: Number(ca.quy_dau_ca),
      tienMatDemDuoc: ca.tien_mat_dem_duoc !== null ? Number(ca.tien_mat_dem_duoc) : null,
      trangThai: ca.trang_thai,
      lyDoChenhLech: ca.ly_do_chenh_lech ?? null,
      trangThaiXuLyChenhLech: ca.trang_thai_xu_ly_chenh_lech,
      caChoXacNhan: caCho
        ? {
            id: caCho.id,
            maCa: caCho.ma_ca,
            thoiGianMo: caCho.thoi_gian_mo.toISOString(),
          }
        : null,
      dongDoiSoat: daDemTien
        ? ca.dong_doi_soats.map((d) => this.chuanHoaDongDoiSoat(d))
        : [],
    };
  }

  /**
   * FR-CA-02: Kết ca (Blind Close) - Lưu tiền thực đếm trước, sau đó mới tính và trả số hệ thống
   */
  async ketCa(
    chiNhanhId: string,
    nguoiThucHienId: string,
    vaiTro: string,
    caId: string,
    dto: KetCaDto,
  ) {
    const ca = await this.prisma.caLamViec.findFirst({
      where: { id: caId, chi_nhanh_id: chiNhanhId },
    });
    if (!ca) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy ca làm việc',
      });
    }

    if (ca.nhan_vien_id !== nguoiThucHienId && vaiTro !== 'QUAN_LY') {
      throw new ForbiddenException({
        maLoi: 'KHONG_DU_QUYEN',
        thongDiep: 'Chỉ nhân viên sở hữu ca hoặc Quản lý mới được kết ca này',
      });
    }

    if (ca.trang_thai !== TrangThaiCa.DANG_MO) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: `Ca làm việc đang ở trạng thái ${ca.trang_thai}, không thể kết ca lại`,
      });
    }

    let tienMatThucTe: bigint;
    let chuyenKhoanTuObject: bigint | undefined;

    if (typeof dto.tienDem === 'object' && dto.tienDem !== null) {
      tienMatThucTe = BigInt(Math.round(dto.tienDem.tienMat));
      if (dto.tienDem.chuyenKhoan !== undefined) {
        chuyenKhoanTuObject = BigInt(Math.round(dto.tienDem.chuyenKhoan));
      }
    } else {
      tienMatThucTe = BigInt(Math.round(Number(dto.tienDem)));
    }

    const thoiGianBamKetCa = new Date();
    let mocKetCa: Date;
    if (dto.mocKetCa) {
      const parsed = new Date(dto.mocKetCa);
      if (Number.isNaN(parsed.getTime())) {
        throw new BadRequestException({
          maLoi: 'DU_LIEU_KHONG_HOP_LE',
          thongDiep: 'Mốc kết ca không hợp lệ',
        });
      }
      mocKetCa = parsed;
    } else if (ca.moc_ket_ca) {
      mocKetCa = ca.moc_ket_ca;
    } else {
      mocKetCa = thoiGianBamKetCa;
    }

    if (mocKetCa.getTime() < ca.thoi_gian_mo.getTime()) {
      throw new UnprocessableEntityException({
        maLoi: 'MOC_KET_CA_KHONG_HOP_LE',
        thongDiep: 'Mốc kết ca không được nhỏ hơn thời gian mở ca',
      });
    }

    const ketQua = await this.prisma.$transaction(async (tx) => {
      // Bước 1 (Blind Close): Lưu tien_mat_dem_duoc, moc_ket_ca và thoi_gian_bam_ket_ca trước
      await tx.caLamViec.update({
        where: { id: ca.id },
        data: {
          tien_mat_dem_duoc: tienMatThucTe,
          moc_ket_ca: mocKetCa,
          thoi_gian_bam_ket_ca: thoiGianBamKetCa,
          phien_ban: { increment: 1 },
        },
      });

      // Bước 2: Xác định hóa đơn thuộc ca theo ranh giới [thoi_gian_mo, moc_ket_ca] (không phụ thuộc lúc bấm kết ca)
      const cacHoaDon = await this.layHoaDonThuocCaTrongTx(
        tx,
        chiNhanhId,
        ca,
        mocKetCa,
      );

      let thuTienMat = 0n;
      let thuChuyenKhoan = 0n;
      let tongDoanhThu = 0n;

      for (const hd of cacHoaDon) {
        const phaiTra = hd.tong_tien - hd.tien_giam - hd.tien_giam_voucher;
        tongDoanhThu += phaiTra;
        for (const tt of hd.thanh_toans) {
          if (tt.trang_thai === 'THANH_CONG') {
            if (tt.phuong_thuc === PhuongThucTT.TIEN_MAT) {
              thuTienMat += tt.so_tien;
            } else if (tt.phuong_thuc === PhuongThucTT.CHUYEN_KHOAN) {
              thuChuyenKhoan += tt.so_tien;
            }
          }
        }
      }

      // Tính tổng tiền mặt hoàn đổi trả phát sinh trong thời gian ca mở của các hóa đơn thuộc chi nhánh
      const cacPhieuDoiTra = await tx.phieuDoiTra.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          hinh_thuc: HinhThucDoiTra.HOAN_TIEN,
          OR: [
            { hoa_don_goc: { ca_id: ca.id } },
            {
              nguoi_lap_id: ca.nhan_vien_id,
              thoi_gian: { gte: ca.thoi_gian_mo },
            },
          ],
        },
      });

      let hoanTienMat = 0n;
      for (const pdt of cacPhieuDoiTra) {
        hoanTienMat += pdt.tong_tien_hoan;
      }

      const heThongTienMat = ca.quy_dau_ca + thuTienMat - hoanTienMat;
      const heThongChuyenKhoan = thuChuyenKhoan;
      const thucTeChuyenKhoan =
        dto.tienChuyenKhoanThucTe !== undefined
          ? BigInt(Math.round(dto.tienChuyenKhoanThucTe))
          : chuyenKhoanTuObject !== undefined
            ? chuyenKhoanTuObject
            : heThongChuyenKhoan;

      const chenhLechTienMat = tienMatThucTe - heThongTienMat;
      const chenhLechChuyenKhoan = thucTeChuyenKhoan - heThongChuyenKhoan;

      const dongTienMat = await tx.dongDoiSoat.upsert({
        where: {
          ca_id_phuong_thuc: {
            ca_id: ca.id,
            phuong_thuc: PhuongThucTT.TIEN_MAT,
          },
        },
        update: {
          so_tien_he_thong: heThongTienMat,
          so_tien_thuc_te: tienMatThucTe,
          chenh_lech: chenhLechTienMat,
          da_xac_nhan: chenhLechTienMat === 0n,
          phien_ban: { increment: 1 },
        },
        create: {
          ca_id: ca.id,
          phuong_thuc: PhuongThucTT.TIEN_MAT,
          so_tien_he_thong: heThongTienMat,
          so_tien_thuc_te: tienMatThucTe,
          chenh_lech: chenhLechTienMat,
          da_xac_nhan: chenhLechTienMat === 0n,
          tao_boi: nguoiThucHienId,
        },
      });

      const dongChuyenKhoan = await tx.dongDoiSoat.upsert({
        where: {
          ca_id_phuong_thuc: {
            ca_id: ca.id,
            phuong_thuc: PhuongThucTT.CHUYEN_KHOAN,
          },
        },
        update: {
          so_tien_he_thong: heThongChuyenKhoan,
          so_tien_thuc_te: thucTeChuyenKhoan,
          chenh_lech: chenhLechChuyenKhoan,
          da_xac_nhan: chenhLechChuyenKhoan === 0n,
          phien_ban: { increment: 1 },
        },
        create: {
          ca_id: ca.id,
          phuong_thuc: PhuongThucTT.CHUYEN_KHOAN,
          so_tien_he_thong: heThongChuyenKhoan,
          so_tien_thuc_te: thucTeChuyenKhoan,
          chenh_lech: chenhLechChuyenKhoan,
          da_xac_nhan: chenhLechChuyenKhoan === 0n,
          tao_boi: nguoiThucHienId,
        },
      });

      const khongChenhLech =
        chenhLechTienMat === 0n && chenhLechChuyenKhoan === 0n;
      const lyDoNhap = dto.lyDoChenhLech?.trim() || null;

      let bienBan = null;
      let trangThaiMoi: TrangThaiCa = TrangThaiCa.DANG_MO;
      let trangThaiXuLyMoi: TrangThaiXuLyChenhLech = khongChenhLech
        ? TrangThaiXuLyChenhLech.KHONG_CHENH_LECH
        : TrangThaiXuLyChenhLech.CHUA_XU_LY;
      let thoiGianKet: Date | null = null;

      let lenhKiemKeGiaoCa: {
        id: string;
        maPhieu: string;
        soMatHang: number;
        trangThai: TrangThaiPhieu;
        daTonTai: boolean;
      } | null = null;

      if (khongChenhLech) {
        trangThaiMoi = TrangThaiCa.DA_KET;
        thoiGianKet = mocKetCa;

        await tx.caLamViec.update({
          where: { id: ca.id },
          data: {
            trang_thai: TrangThaiCa.DA_KET,
            moc_ket_ca: mocKetCa,
            thoi_gian_bam_ket_ca: thoiGianBamKetCa,
            thoi_gian_ket: thoiGianKet,
            trang_thai_xu_ly_chenh_lech: TrangThaiXuLyChenhLech.KHONG_CHENH_LECH,
            phien_ban: { increment: 1 },
          },
        });

        bienBan = await tx.bienBanKetCa.upsert({
          where: { ca_id: ca.id },
          update: {
            tong_doanh_thu: tongDoanhThu - hoanTienMat,
            tong_chenh_lech: 0n,
          },
          create: {
            ca_id: ca.id,
            ma_bb: `BB-${ca.ma_ca}`,
            tong_doanh_thu: tongDoanhThu - hoanTienMat,
            tong_chenh_lech: 0n,
            ghi_chu: 'Kết ca khớp số liệu hoàn toàn',
            tao_boi: nguoiThucHienId,
          },
        });

        lenhKiemKeGiaoCa = await this.taoLenhKiemKeGiaoCaTrongTx(
          tx,
          chiNhanhId,
          ca,
          mocKetCa,
          cacHoaDon,
          nguoiThucHienId,
        );
      } else if (lyDoNhap) {
        // Nếu thu ngân đã truyền kèm lý do chênh lệch ngay lúc kết ca -> chuyển CHO_XAC_NHAN ngay
        trangThaiMoi = TrangThaiCa.CHO_XAC_NHAN;
        trangThaiXuLyMoi = TrangThaiXuLyChenhLech.CHUA_XU_LY;
        thoiGianKet = mocKetCa;

        await tx.dongDoiSoat.updateMany({
          where: { ca_id: ca.id, chenh_lech: { not: 0n } },
          data: { ly_do_giai_trinh: lyDoNhap },
        });

        await tx.caLamViec.update({
          where: { id: ca.id },
          data: {
            trang_thai: TrangThaiCa.CHO_XAC_NHAN,
            moc_ket_ca: mocKetCa,
            thoi_gian_bam_ket_ca: thoiGianBamKetCa,
            thoi_gian_ket: thoiGianKet,
            ly_do_chenh_lech: lyDoNhap,
            trang_thai_xu_ly_chenh_lech: TrangThaiXuLyChenhLech.CHUA_XU_LY,
            phien_ban: { increment: 1 },
          },
        });

        lenhKiemKeGiaoCa = await this.taoLenhKiemKeGiaoCaTrongTx(
          tx,
          chiNhanhId,
          ca,
          mocKetCa,
          cacHoaDon,
          nguoiThucHienId,
        );
      }

      const tongDoanhThuCa = thuTienMat + thuChuyenKhoan;

      return {
        id: ca.id,
        maCa: ca.ma_ca,
        ca: { id: ca.id, maCa: ca.ma_ca, trangThai: trangThaiMoi },
        trangThai: trangThaiMoi,
        yeuCauGiaiTrinh: !khongChenhLech && !lyDoNhap,
        mocKetCa: mocKetCa.toISOString(),
        thoiGianBamKetCa: thoiGianBamKetCa.toISOString(),
        thoiGianKet: thoiGianKet?.toISOString() ?? null,
        quyDauCa: Number(ca.quy_dau_ca),
        doanhThuTienMat: Number(thuTienMat),
        doanhThuChuyenKhoan: Number(thuChuyenKhoan),
        tongDoanhThuCa: Number(tongDoanhThuCa),
        tienMatDuKien: Number(heThongTienMat),
        tienMatThucTe: Number(tienMatThucTe),
        chenhLech: Number(chenhLechTienMat + chenhLechChuyenKhoan),
        lyDoChenhLech: lyDoNhap,
        trangThaiXuLyChenhLech: trangThaiXuLyMoi,
        dongDoiSoat: [
          this.chuanHoaDongDoiSoat(dongTienMat),
          this.chuanHoaDongDoiSoat(dongChuyenKhoan),
        ],
        bienBanKetCa: bienBan ? this.chuanHoaBienBan(bienBan) : null,
        lenhKiemKeGiaoCa,
      };
    });

    if (ketQua.trangThai === TrangThaiCa.CHO_XAC_NHAN) {
      this.realtimeGateway.phatCaChoXacNhan({
        caId: ketQua.id,
        tongChenhLech: ketQua.chenhLech,
      });
    }

    if (ketQua.lenhKiemKeGiaoCa && !ketQua.lenhKiemKeGiaoCa.daTonTai) {
      this.realtimeGateway?.phatLenhKiemKeGiaoCa?.(chiNhanhId, {
        phieuKiemKeId: ketQua.lenhKiemKeGiaoCa.id,
        maPhieu: ketQua.lenhKiemKeGiaoCa.maPhieu,
        caId: ketQua.id,
        maCa: ketQua.maCa,
        mocKetCa: ketQua.mocKetCa,
        soMatHang: ketQua.lenhKiemKeGiaoCa.soMatHang,
      });
    }

    return ketQua;
  }

  /**
   * FR-CA-03 & FR-CA-04 (CQ-01): Giải trình các dòng chênh lệch và xét ngưỡng theo phương thức
   */
  async giaiTrinhChenhLech(
    chiNhanhId: string,
    nguoiThucHienId: string,
    caId: string,
    dto: GiaiTrinhCaDto,
  ) {
    const ca = await this.prisma.caLamViec.findFirst({
      where: { id: caId, chi_nhanh_id: chiNhanhId },
      include: { dong_doi_soats: true },
    });
    if (!ca) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy ca làm việc',
      });
    }

    if (ca.trang_thai === TrangThaiCa.DA_KET) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: 'Ca làm việc đã kết, không thể giải trình lại',
      });
    }

    if (ca.dong_doi_soats.length === 0) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: 'Vui lòng gọi kết ca (nhập số tiền đếm được) trước khi giải trình',
      });
    }

    const mapLyDo = new Map<string, string>();
    for (const item of dto.dong || []) {
      if (item.lyDo && item.lyDo.trim()) {
        mapLyDo.set(item.dongDoiSoatId, item.lyDo.trim());
      }
    }

    // Kiểm tra mọi dòng có chenh_lech != 0 đều phải có lý do giải trình
    for (const d of ca.dong_doi_soats) {
      if (d.chenh_lech !== 0n) {
        const lyDoMoi = mapLyDo.get(d.id) || d.ly_do_giai_trinh;
        if (!lyDoMoi || !lyDoMoi.trim()) {
          throw new UnprocessableEntityException({
            maLoi: 'THIEU_LY_DO',
            thongDiep: `Bắt buộc nhập lý do giải trình cho phương thức ${d.phuong_thuc} có chênh lệch ${d.chenh_lech.toString()} đ`,
          });
        }
      }
    }

    // Đọc ngưỡng chênh lệch theo phương thức từ cau_hinh (CQ-01)
    const cacCauHinh = await this.prisma.cauHinh.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        ten_tham_so: {
          in: [
            'ca.nguong_chenh_lech.tien_mat',
            'ca.nguong_chenh_lech.chuyen_khoan',
            'ca.nguong_chenh_lech',
          ],
        },
      },
    });

    const mapCh = new Map(cacCauHinh.map((c) => [c.ten_tham_so, c.gia_tri]));
    const nguongChung = BigInt(mapCh.get('ca.nguong_chenh_lech') ?? '50000');
    const nguongTienMat = BigInt(
      mapCh.get('ca.nguong_chenh_lech.tien_mat') ?? nguongChung.toString(),
    );
    const nguongChuyenKhoan = BigInt(
      mapCh.get('ca.nguong_chenh_lech.chuyen_khoan') ?? '0',
    );

    const ketQua = await this.prisma.$transaction(async (tx) => {
      const dongCapNhat = [];
      let coVuotNguong = false;
      let tongChenhLech = 0n;

      for (const d of ca.dong_doi_soats) {
        const lyDo = mapLyDo.get(d.id) ?? d.ly_do_giai_trinh;
        const triTuyetDoi = d.chenh_lech < 0n ? -d.chenh_lech : d.chenh_lech;
        const nguong =
          d.phuong_thuc === PhuongThucTT.TIEN_MAT
            ? nguongTienMat
            : nguongChuyenKhoan;

        const tuDongXacNhan = triTuyetDoi <= nguong;
        if (!tuDongXacNhan) {
          coVuotNguong = true;
        }
        tongChenhLech += d.chenh_lech;

        const capNhat = await tx.dongDoiSoat.update({
          where: { id: d.id },
          data: {
            ly_do_giai_trinh: lyDo,
            da_xac_nhan: tuDongXacNhan,
            phien_ban: { increment: 1 },
          },
        });
        dongCapNhat.push(capNhat);
      }

      const lyDoTongHop = dongCapNhat
        .map((d) => d.ly_do_giai_trinh)
        .filter((x): x is string => Boolean(x && x.trim()))
        .join(' | ');

      if (coVuotNguong) {
        const caCho = await tx.caLamViec.update({
          where: { id: ca.id },
          data: {
            trang_thai: TrangThaiCa.CHO_XAC_NHAN,
            thoi_gian_ket: ca.thoi_gian_ket ?? new Date(),
            ly_do_chenh_lech: lyDoTongHop || ca.ly_do_chenh_lech,
            trang_thai_xu_ly_chenh_lech: TrangThaiXuLyChenhLech.CHUA_XU_LY,
            phien_ban: { increment: 1 },
          },
        });

        await tx.suKienOutbox.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            ten_su_kien: 'CaDaKet',
            noi_dung: {
              caId: ca.id,
              coChenhLechVuotNguong: true,
              tongChenhLech: Number(tongChenhLech),
            },
          },
        });

        const mocKetCaGiaiTrinh = ca.moc_ket_ca ?? ca.thoi_gian_ket ?? new Date();
        const cacHoaDonCa = await this.layHoaDonThuocCaTrongTx(
          tx,
          chiNhanhId,
          ca,
          mocKetCaGiaiTrinh,
        );
        const lenhKiemKeGiaoCa = await this.taoLenhKiemKeGiaoCaTrongTx(
          tx,
          chiNhanhId,
          ca,
          mocKetCaGiaiTrinh,
          cacHoaDonCa,
          nguoiThucHienId,
        );

        return {
          id: caCho.id,
          maCa: caCho.ma_ca,
          ca: { id: caCho.id, maCa: caCho.ma_ca, trangThai: caCho.trang_thai },
          trangThai: caCho.trang_thai,
          coVuotNguong: true,
          tongChenhLech: Number(tongChenhLech),
          lyDoChenhLech: caCho.ly_do_chenh_lech,
          trangThaiXuLyChenhLech: caCho.trang_thai_xu_ly_chenh_lech,
          dongDoiSoat: dongCapNhat.map((d) => this.chuanHoaDongDoiSoat(d)),
          bienBanKetCa: null,
          lenhKiemKeGiaoCa,
        };
      }

      // Trong ngưỡng cho phép -> tự lập biên bản kết ca và đặt DA_KET
      await tx.caLamViec.update({
        where: { id: ca.id },
        data: {
          ly_do_chenh_lech: lyDoTongHop || ca.ly_do_chenh_lech,
          trang_thai_xu_ly_chenh_lech:
            tongChenhLech === 0n
              ? TrangThaiXuLyChenhLech.KHONG_CHENH_LECH
              : TrangThaiXuLyChenhLech.DA_XAC_NHAN_CHENH_LECH,
        },
      });
      const bienBan = await this.lapBienBanVaDongCa(
        tx,
        ca.id,
        ca.ma_ca,
        nguoiThucHienId,
        'Chênh lệch nằm trong ngưỡng cho phép, hệ thống tự động xác nhận sau giải trình',
      );
      const mocKetCaTrongNguong = ca.moc_ket_ca ?? new Date();
      const cacHoaDonCa = await this.layHoaDonThuocCaTrongTx(
        tx,
        chiNhanhId,
        ca,
        mocKetCaTrongNguong,
      );
      const lenhKiemKeGiaoCa = await this.taoLenhKiemKeGiaoCaTrongTx(
        tx,
        chiNhanhId,
        ca,
        mocKetCaTrongNguong,
        cacHoaDonCa,
        nguoiThucHienId,
      );

      return {
        id: ca.id,
        maCa: ca.ma_ca,
        ca: { id: ca.id, maCa: ca.ma_ca, trangThai: TrangThaiCa.DA_KET },
        trangThai: TrangThaiCa.DA_KET,
        coVuotNguong: false,
        tongChenhLech: Number(tongChenhLech),
        lyDoChenhLech: lyDoTongHop || ca.ly_do_chenh_lech,
        trangThaiXuLyChenhLech:
          tongChenhLech === 0n
            ? TrangThaiXuLyChenhLech.KHONG_CHENH_LECH
            : TrangThaiXuLyChenhLech.DA_XAC_NHAN_CHENH_LECH,
        dongDoiSoat: dongCapNhat.map((d) => this.chuanHoaDongDoiSoat(d)),
        bienBanKetCa: this.chuanHoaBienBan(bienBan),
        lenhKiemKeGiaoCa,
      };
    });

    if (ketQua.coVuotNguong) {
      this.realtimeGateway.phatCaChoXacNhan({
        caId: ketQua.id,
        tongChenhLech: ketQua.tongChenhLech,
      });
    }

    return ketQua;
  }

  /**
   * FR-CA-05: Quản lý xác nhận dòng chênh lệch vượt ngưỡng (hoặc dùng X-Token-Duyet)
   */
  async xacNhanChenhLech(
    chiNhanhId: string,
    nguoiXacNhanId: string,
    caId: string,
    dto: XacNhanChenhLechDto,
  ) {
    const ca = await this.prisma.caLamViec.findFirst({
      where: { id: caId, chi_nhanh_id: chiNhanhId },
      include: { dong_doi_soats: true },
    });
    if (!ca) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy ca làm việc',
      });
    }

    if (ca.trang_thai === TrangThaiCa.DA_KET) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: 'Ca làm việc đã kết thúc',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.dongId) {
        const dong = ca.dong_doi_soats.find((d) => d.id === dto.dongId);
        if (!dong) {
          throw new NotFoundException({
            maLoi: 'KHONG_TIM_THAY',
            thongDiep: 'Không tìm thấy dòng đối soát cần xác nhận',
          });
        }
        await tx.dongDoiSoat.update({
          where: { id: dong.id },
          data: {
            da_xac_nhan: true,
            nguoi_xac_nhan_id: nguoiXacNhanId,
            phien_ban: { increment: 1 },
          },
        });
      } else {
        await tx.dongDoiSoat.updateMany({
          where: { ca_id: ca.id, da_xac_nhan: false },
          data: {
            da_xac_nhan: true,
            nguoi_xac_nhan_id: nguoiXacNhanId,
          },
        });
      }

      const tatCaDong = await tx.dongDoiSoat.findMany({
        where: { ca_id: ca.id },
      });
      const daXacNhanHet = tatCaDong.every((d) => d.da_xac_nhan);

      let bienBan = null;
      let trangThaiMoi = ca.trang_thai;

      if (daXacNhanHet) {
        trangThaiMoi = TrangThaiCa.DA_KET;
        await tx.caLamViec.update({
          where: { id: ca.id },
          data: {
            trang_thai_xu_ly_chenh_lech: TrangThaiXuLyChenhLech.DA_XAC_NHAN_CHENH_LECH,
            ghi_chu_xu_ly_chenh_lech: dto.ghiChu ?? 'Quản lý đã xác nhận chênh lệch kết ca',
            nguoi_xac_nhan_id: nguoiXacNhanId,
            thoi_gian_xac_nhan: new Date(),
          },
        });
        bienBan = await this.lapBienBanVaDongCa(
          tx,
          ca.id,
          ca.ma_ca,
          nguoiXacNhanId,
          dto.ghiChu ?? 'Quản lý đã xác nhận chênh lệch kết ca',
        );
      }

      await tx.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: nguoiXacNhanId,
          hanh_dong: 'XAC_NHAN_CHENH_LECH_CA',
          doi_tuong: 'ca_lam_viec',
          doi_tuong_id: ca.id,
          gia_tri_truoc: { trangThai: ca.trang_thai },
          gia_tri_sau: { trangThai: trangThaiMoi, daXacNhanHet },
          ly_do: dto.ghiChu ?? 'Xác nhận chênh lệch ca làm việc',
        },
      });

      return {
        id: ca.id,
        maCa: ca.ma_ca,
        trangThai: trangThaiMoi,
        dongDoiSoat: tatCaDong.map((d) => this.chuanHoaDongDoiSoat(d)),
        bienBanKetCa: bienBan ? this.chuanHoaBienBan(bienBan) : null,
      };
    });
  }

  /**
   * Tác vụ 4: Quản lý cập nhật trạng thái xử lý chênh lệch (DA_TIM_DU / DA_XAC_NHAN_CHENH_LECH / CHUA_XU_LY)
   * Cho phép cập nhật kể cả khi ca đang CHO_XAC_NHAN hoặc đã DA_KET (VD: sau đó tìm thấy đủ tiền).
   */
  async xuLyChenhLech(
    chiNhanhId: string,
    nguoiXacNhanId: string,
    caId: string,
    dto: XuLyChenhLechCaDto,
  ) {
    const ca = await this.prisma.caLamViec.findFirst({
      where: { id: caId, chi_nhanh_id: chiNhanhId, da_xoa_luc: null },
      include: { dong_doi_soats: true, bien_ban_ket_ca: true },
    });
    if (!ca) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy ca làm việc',
      });
    }

    if (ca.trang_thai === TrangThaiCa.DANG_MO) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: 'Ca làm việc đang mở, chưa kết ca để xử lý chênh lệch',
      });
    }

    const ghiChu = dto.ghiChuXuLyChenhLech?.trim() || null;
    const thoiGianXacNhan = new Date();

    return this.prisma.$transaction(async (tx) => {
      let trangThaiMoi = ca.trang_thai;
      let bienBan = ca.bien_ban_ket_ca;

      if (
        dto.trangThaiXuLyChenhLech === TrangThaiXuLyChenhLech.DA_TIM_DU ||
        dto.trangThaiXuLyChenhLech === TrangThaiXuLyChenhLech.DA_XAC_NHAN_CHENH_LECH
      ) {
        await tx.dongDoiSoat.updateMany({
          where: { ca_id: ca.id },
          data: {
            da_xac_nhan: true,
            nguoi_xac_nhan_id: nguoiXacNhanId,
          },
        });
        trangThaiMoi = TrangThaiCa.DA_KET;
        bienBan = await this.lapBienBanVaDongCa(
          tx,
          ca.id,
          ca.ma_ca,
          nguoiXacNhanId,
          ghiChu ??
            (dto.trangThaiXuLyChenhLech === TrangThaiXuLyChenhLech.DA_TIM_DU
              ? 'Đã tìm đủ tiền chênh lệch'
              : 'Quản lý đã xác nhận chênh lệch'),
        );
      }

      const caCapNhat = await tx.caLamViec.update({
        where: { id: ca.id },
        data: {
          trang_thai: trangThaiMoi,
          trang_thai_xu_ly_chenh_lech: dto.trangThaiXuLyChenhLech,
          ghi_chu_xu_ly_chenh_lech: ghiChu,
          nguoi_xac_nhan_id: nguoiXacNhanId,
          thoi_gian_xac_nhan: thoiGianXacNhan,
          phien_ban: { increment: 1 },
        },
      });

      await tx.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: nguoiXacNhanId,
          hanh_dong: 'XU_LY_CHENH_LECH_CA',
          doi_tuong: 'ca_lam_viec',
          doi_tuong_id: ca.id,
          gia_tri_truoc: {
            trangThai: ca.trang_thai,
            trangThaiXuLyChenhLech: ca.trang_thai_xu_ly_chenh_lech,
          },
          gia_tri_sau: {
            trangThai: trangThaiMoi,
            trangThaiXuLyChenhLech: dto.trangThaiXuLyChenhLech,
            ghiChuXuLyChenhLech: ghiChu,
          },
          ly_do: ghiChu ?? dto.trangThaiXuLyChenhLech,
        },
      });

      return {
        id: caCapNhat.id,
        maCa: caCapNhat.ma_ca,
        trangThai: caCapNhat.trang_thai,
        trangThaiXuLyChenhLech: caCapNhat.trang_thai_xu_ly_chenh_lech,
        ghiChuXuLyChenhLech: caCapNhat.ghi_chu_xu_ly_chenh_lech,
        nguoiXacNhanId: caCapNhat.nguoi_xac_nhan_id,
        thoiGianXacNhan: caCapNhat.thoi_gian_xac_nhan?.toISOString() ?? null,
        bienBanKetCa: bienBan ? this.chuanHoaBienBan(bienBan) : null,
      };
    });
  }

  /**
   * FR-CA-06: Xem hoặc in biên bản kết ca
   */
  async layBienBanKetCa(
    chiNhanhId: string,
    nguoiDungId: string,
    vaiTro: string,
    caId: string,
  ) {
    const ca = await this.prisma.caLamViec.findFirst({
      where: { id: caId, chi_nhanh_id: chiNhanhId },
      include: {
        nhan_vien: { select: { id: true, ho_ten: true, ma_tk: true } },
        dong_doi_soats: true,
        bien_ban_ket_ca: true,
      },
    });
    if (!ca) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy ca làm việc',
      });
    }

    if (ca.nhan_vien_id !== nguoiDungId && vaiTro !== 'QUAN_LY') {
      throw new ForbiddenException({
        maLoi: 'KHONG_DU_QUYEN',
        thongDiep: 'Nhân viên chỉ được xem biên bản kết ca của chính mình',
      });
    }

    if (!ca.bien_ban_ket_ca) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Ca làm việc này chưa có biên bản kết ca',
      });
    }

    return {
      caId: ca.id,
      maCa: ca.ma_ca,
      mayId: ca.may_id,
      nhanVien: {
        id: ca.nhan_vien.id,
        hoTen: ca.nhan_vien.ho_ten,
        maTk: ca.nhan_vien.ma_tk,
      },
      thoiGianMo: ca.thoi_gian_mo.toISOString(),
      mocKetCa: ca.moc_ket_ca?.toISOString() ?? null,
      thoiGianBamKetCa: ca.thoi_gian_bam_ket_ca?.toISOString() ?? null,
      thoiGianKet: ca.thoi_gian_ket?.toISOString() ?? null,
      quyDauCa: Number(ca.quy_dau_ca),
      tienMatDemDuoc: ca.tien_mat_dem_duoc !== null ? Number(ca.tien_mat_dem_duoc) : null,
      bienBan: this.chuanHoaBienBan(ca.bien_ban_ket_ca),
      dongDoiSoat: ca.dong_doi_soats.map((d) => this.chuanHoaDongDoiSoat(d)),
    };
  }

  /**
   * FR-CA-07: Danh sách ca làm việc & Báo cáo đối soát chi tiết cho Quản lý
   */
  async layDanhSachCa(chiNhanhId: string, tuNgay?: string, denNgay?: string) {
    const dieuKien: Record<string, unknown> = {
      chi_nhanh_id: chiNhanhId,
      da_xoa_luc: null,
    };
    if (tuNgay || denNgay) {
      const locThoiGian: Record<string, Date> = {};
      if (tuNgay) locThoiGian.gte = new Date(tuNgay);
      if (denNgay) locThoiGian.lte = new Date(denNgay);
      dieuKien.thoi_gian_mo = locThoiGian;
    }

    const danhSach = await this.prisma.caLamViec.findMany({
      where: dieuKien,
      include: {
        nhan_vien: { select: { id: true, ho_ten: true, ma_tk: true } },
        dong_doi_soats: true,
        bien_ban_ket_ca: true,
        hoa_dons: {
          where: { trang_thai: TrangThaiHoaDon.DA_THANH_TOAN },
          include: { thanh_toans: true },
        },
      },
      orderBy: { thoi_gian_mo: 'desc' },
    });

    return danhSach.map((ca) => {
      const dongDoiSoat = ca.dong_doi_soats.map((d) => this.chuanHoaDongDoiSoat(d));
      const bienBanKetCa = ca.bien_ban_ket_ca ? this.chuanHoaBienBan(ca.bien_ban_ket_ca) : null;
      const dangMo = ca.trang_thai === TrangThaiCa.DANG_MO;
      const dongTienMat = dongDoiSoat.find((d) => d.phuongThuc === PhuongThucTT.TIEN_MAT);

      // Tác vụ 2: Tổng hợp đầy đủ Doanh thu tiền mặt, Doanh thu chuyển khoản QR & Tổng doanh thu ca
      let doanhThuTienMat = 0;
      let doanhThuChuyenKhoan = 0;
      for (const hd of ca.hoa_dons) {
        for (const tt of hd.thanh_toans) {
          if (tt.trang_thai === 'THANH_CONG') {
            if (tt.phuong_thuc === PhuongThucTT.TIEN_MAT) {
              doanhThuTienMat += Number(tt.so_tien);
            } else if (tt.phuong_thuc === PhuongThucTT.CHUYEN_KHOAN) {
              doanhThuChuyenKhoan += Number(tt.so_tien);
            }
          }
        }
      }
      const tongDoanhThuCa = doanhThuTienMat + doanhThuChuyenKhoan;

      const tienDuKien = dangMo
        ? Number(ca.quy_dau_ca) + doanhThuTienMat
        : dongTienMat
          ? dongTienMat.soTienHeThong
          : dongDoiSoat.length > 0
            ? dongDoiSoat.reduce((s, d) => s + d.soTienHeThong, 0)
            : Number(ca.quy_dau_ca) + doanhThuTienMat;

      const tienThucTe = dangMo
        ? null
        : ca.tien_mat_dem_duoc !== null
          ? Number(ca.tien_mat_dem_duoc)
          : dongTienMat
            ? dongTienMat.soTienThucTe
            : dongDoiSoat.length > 0
              ? dongDoiSoat.reduce((s, d) => s + d.soTienThucTe, 0)
              : null;

      const chenhLech = dangMo
        ? null
        : bienBanKetCa !== null
          ? bienBanKetCa.tongChenhLech
          : dongDoiSoat.length > 0
            ? dongDoiSoat.reduce((s, d) => s + d.chenhLech, 0)
            : tienThucTe !== null && tienDuKien !== null
              ? tienThucTe - tienDuKien
              : 0;

      return {
        id: ca.id,
        maCa: ca.ma_ca,
        mayId: ca.may_id,
        nhanVien: {
          id: ca.nhan_vien.id,
          hoTen: ca.nhan_vien.ho_ten,
          maTk: ca.nhan_vien.ma_tk,
        },
        thoiGianMo: ca.thoi_gian_mo.toISOString(),
        thoiGianKet: ca.thoi_gian_ket?.toISOString() ?? null,
        quyDauCa: Number(ca.quy_dau_ca),
        doanhThuTienMat,
        doanhThuChuyenKhoan,
        tongDoanhThuCa,
        tienMatDemDuoc: ca.tien_mat_dem_duoc !== null ? Number(ca.tien_mat_dem_duoc) : null,
        tienDuKien,
        tienThucTe,
        chenhLech,
        lyDoChenhLech: ca.ly_do_chenh_lech ?? null,
        trangThaiXuLyChenhLech: ca.trang_thai_xu_ly_chenh_lech,
        ghiChuXuLyChenhLech: ca.ghi_chu_xu_ly_chenh_lech ?? null,
        nguoiXacNhanId: ca.nguoi_xac_nhan_id ?? null,
        thoiGianXacNhan: ca.thoi_gian_xac_nhan?.toISOString() ?? null,
        trangThai: ca.trang_thai,
        dongDoiSoat,
        bienBanKetCa,
      };
    });
  }

  async layBaoCaoDoiSoatCa(chiNhanhId: string, caId: string) {
    const ca = await this.prisma.caLamViec.findFirst({
      where: { id: caId, chi_nhanh_id: chiNhanhId },
      include: {
        nhan_vien: { select: { id: true, ho_ten: true, ma_tk: true } },
        dong_doi_soats: true,
        bien_ban_ket_ca: true,
        hoa_dons: {
          include: { thanh_toans: { include: { chuyen_khoan_qrs: true } } },
        },
      },
    });
    if (!ca) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy ca làm việc',
      });
    }

    const soHoaDonBoSungSauKetCa = ca.hoa_dons.filter(
      (hd) => hd.bo_sung_sau_ket_ca,
    ).length;

    const danhSachQrXacNhanTay: Array<{
      qrId: string;
      noiDungCK: string;
      soTien: number;
      lyDoXacNhanTay: string | null;
    }> = [];

    for (const hd of ca.hoa_dons) {
      for (const tt of hd.thanh_toans) {
        for (const qr of tt.chuyen_khoan_qrs) {
          if (!qr.tu_dong) {
            danhSachQrXacNhanTay.push({
              qrId: qr.id,
              noiDungCK: qr.noi_dung_ck,
              soTien: Number(qr.so_tien),
              lyDoXacNhanTay: qr.ly_do_xac_nhan_tay,
            });
          }
        }
      }
    }

    return {
      id: ca.id,
      maCa: ca.ma_ca,
      mayId: ca.may_id,
      nhanVien: {
        id: ca.nhan_vien.id,
        hoTen: ca.nhan_vien.ho_ten,
        maTk: ca.nhan_vien.ma_tk,
      },
      trangThai: ca.trang_thai,
      quyDauCa: Number(ca.quy_dau_ca),
      tienMatDemDuoc: ca.tien_mat_dem_duoc !== null ? Number(ca.tien_mat_dem_duoc) : null,
      soHoaDon: ca.hoa_dons.length,
      soHoaDonBoSungSauKetCa,
      canhBaoBoSungSauKetCa: soHoaDonBoSungSauKetCa > 0,
      danhSachQrXacNhanTay,
      dongDoiSoat: ca.dong_doi_soats.map((d) => this.chuanHoaDongDoiSoat(d)),
      bienBanKetCa: ca.bien_ban_ket_ca ? this.chuanHoaBienBan(ca.bien_ban_ket_ca) : null,
    };
  }

  /**
   * Xóa mềm ca làm việc đã đóng (chặn 400 nếu ca đang mở)
   */
  async xoaMemCaLamViec(
    chiNhanhId: string,
    nguoiThucHienId: string,
    caId: string,
  ) {
    const ca = await this.prisma.caLamViec.findFirst({
      where: { id: caId, chi_nhanh_id: chiNhanhId, da_xoa_luc: null },
    });
    if (!ca) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy ca làm việc cần xóa',
      });
    }

    if (ca.trang_thai === TrangThaiCa.DANG_MO) {
      throw new BadRequestException({
        maLoi: 'CA_DANG_MO',
        thongDiep: 'Không thể xóa ca đang mở, vui lòng đóng ca trước',
      });
    }

    const thoiDiemXoa = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.caLamViec.update({
        where: { id: ca.id },
        data: {
          da_xoa_luc: thoiDiemXoa,
          phien_ban: { increment: 1 },
        },
      });

      await tx.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: nguoiThucHienId,
          hanh_dong: 'XOA_MEM_CA_LAM_VIEC',
          doi_tuong: 'ca_lam_viec',
          doi_tuong_id: ca.id,
          gia_tri_truoc: { maCa: ca.ma_ca, trangThai: ca.trang_thai },
          gia_tri_sau: { daXoaLuc: thoiDiemXoa.toISOString() },
          ly_do: 'Quản lý xóa mềm ca làm việc đã đóng',
        },
      });
    });

    return {
      id: ca.id,
      maCa: ca.ma_ca,
      daXoaLuc: thoiDiemXoa.toISOString(),
      thongDiep: `Đã xóa ca làm việc ${ca.ma_ca} thành công`,
    };
  }

  private async lapBienBanVaDongCa(
    tx: any,
    caId: string,
    maCa: string,
    nguoiThucHienId: string,
    ghiChu: string,
  ) {
    const cacDong = await tx.dongDoiSoat.findMany({
      where: { ca_id: caId },
    });
    const ca = await tx.caLamViec.findUniqueOrThrow({
      where: { id: caId },
    });

    let tongChenhLech = 0n;
    let tongHeThong = 0n;
    for (const d of cacDong) {
      tongChenhLech += d.chenh_lech;
      tongHeThong += d.so_tien_he_thong;
    }
    const tongDoanhThu = tongHeThong - ca.quy_dau_ca;

    await tx.caLamViec.update({
      where: { id: caId },
      data: {
        trang_thai: TrangThaiCa.DA_KET,
        thoi_gian_ket: new Date(),
        phien_ban: { increment: 1 },
      },
    });

    return tx.bienBanKetCa.upsert({
      where: { ca_id: caId },
      update: {
        tong_doanh_thu: tongDoanhThu,
        tong_chenh_lech: tongChenhLech,
        ghi_chu: ghiChu,
      },
      create: {
        ca_id: caId,
        ma_bb: `BB-${maCa}`,
        tong_doanh_thu: tongDoanhThu,
        tong_chenh_lech: tongChenhLech,
        ghi_chu: ghiChu,
        tao_boi: nguoiThucHienId,
      },
    });
  }

  private chuanHoaDongDoiSoat(d: {
    id: string;
    phuong_thuc: PhuongThucTT;
    so_tien_he_thong: bigint;
    so_tien_thuc_te: bigint;
    chenh_lech: bigint;
    ly_do_giai_trinh: string | null;
    da_xac_nhan: boolean;
    nguoi_xac_nhan_id: string | null;
  }) {
    return {
      id: d.id,
      phuongThuc: d.phuong_thuc,
      soTienHeThong: Number(d.so_tien_he_thong),
      soTienThucTe: Number(d.so_tien_thuc_te),
      tienHeThong: Number(d.so_tien_he_thong),
      tienThucTe: Number(d.so_tien_thuc_te),
      chenhLech: Number(d.chenh_lech),
      lyDoGiaiTrinh: d.ly_do_giai_trinh,
      daXacNhan: d.da_xac_nhan,
      vuotNguong: d.chenh_lech !== 0n && !d.da_xac_nhan,
      nguoiXacNhanId: d.nguoi_xac_nhan_id,
    };
  }

  private chuanHoaBienBan(bb: {
    id: string;
    ma_bb: string;
    thoi_gian_lap: Date;
    tong_doanh_thu: bigint;
    tong_chenh_lech: bigint;
    ghi_chu: string | null;
  }) {
    return {
      id: bb.id,
      maBb: bb.ma_bb,
      thoiGianLap: bb.thoi_gian_lap.toISOString(),
      tongDoanhThu: Number(bb.tong_doanh_thu),
      tongChenhLech: Number(bb.tong_chenh_lech),
      ghiChu: bb.ghi_chu,
    };
  }
}
