import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  CapNhatMucCanhBaoLoDto,
  XuLyCanDateDto,
  NhapKhoLoInput,
  TruKhoLoCuTheInput,
  XuatKhoFefoInput,
  PhanBoLoKetQua,
  DieuChinhTonLoInput,
  TaoPhieuHuyHangDto,
  DinhAnhHangLoiDto,
  GhiNhanDongSoatHanDto,
} from './dto/kho.dto';
import {
  TrangThaiLo,
  LoaiBienDongTon,
  LoaiCanhBao,
  NhomThongBao,
  MucDoNghiemTrong,
  LoaiKhuyenMai,
  LoaiHang,
  TrangThaiPhieu,
  LyDoChiTietHuyHang,
} from '@prisma/client';
import {
  chuanHoaNhomThongBao,
  chuanHoaMucDoNghiemTrong,
  NHOM_SANG_CATEGORY,
  MUC_DO_SANG_SEVERITY,
  suyRaPhanLoaiCanhBao,
} from '../../common/utils/thong-bao.util';

const THU_TU_MUC_LO: Record<TrangThaiLo, number> = {
  [TrangThaiLo.CON_HAN]: 0,
  [TrangThaiLo.CAN_DATE_2]: 1,
  [TrangThaiLo.CAN_DATE_1]: 2,
  [TrangThaiLo.HET_HAN]: 3,
};

@Injectable()
export class KhoService {
  constructor(private prisma: PrismaService) {}

  /**
   * Tính tồn lý thuyết chính xác tại thời điểm T trực tiếp từ Thẻ kho (bien_dong_ton).
   * Tổng hợp toàn bộ biến động có thoi_gian <= thoiDiemT (cộng nhập/tăng, trừ xuất/bán/hủy/giảm)
   * để đảm bảo các giao dịch ca sau (thoi_gian > T) không làm sai lệch số đối soát.
   */
  async tinhTonLyThuyetTaiThoiDiem(
    chiNhanhId: string,
    hangHoaId: string,
    loHangId: string | null | undefined,
    thoiDiemT: Date,
    tx?: any,
  ): Promise<number> {
    const db = tx ?? this.prisma;
    const agg = await db.bienDongTon.aggregate({
      where: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: hangHoaId,
        ...(loHangId ? { lo_hang_id: loHangId } : {}),
        thoi_gian: { lte: thoiDiemT },
      },
      _sum: {
        so_luong: true,
      },
    });
    const raw = agg?._sum?.so_luong;
    const val = raw !== null && raw !== undefined ? Number(raw) : 0;
    return Number((Number.isFinite(val) ? val : 0).toFixed(3));
  }

  // ============================================================================
  // 1. TỒN KHO & QUẢN LÝ LÔ HÀNG (FR-KHO-01, D11)
  // ============================================================================
  /**
   * Tra cứu tồn kho theo mặt hàng, quy đổi ra đơn vị cơ sở và hiển thị theo đơn vị bán (FR-KHO-01)
   */
  async layTonKho(chiNhanhId: string, hangHoaId?: string) {
    const where: any = { chi_nhanh_id: chiNhanhId };
    if (hangHoaId) where.id = hangHoaId;

    const hangHoas = await this.prisma.hangHoa.findMany({
      where,
      include: {
        nhom_hang: {
          select: { id: true, ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
        },
        don_vi_quy_dois: true,
        lo_hangs: {
          orderBy: [{ han_su_dung: 'asc' }, { ngay_nhap: 'asc' }],
        },
      },
      orderBy: { ten_hang: 'asc' },
    });

    return hangHoas.map((h) => {
      const loKhaDung = h.lo_hangs.filter(
        (l) => l.trang_thai !== TrangThaiLo.HET_HAN && Number(l.so_luong_ton) > 0,
      );
      const tongTonCoSo = loKhaDung.reduce(
        (acc, l) => acc + Number(l.so_luong_ton),
        0,
      );
      const tongGiaTriTon = loKhaDung.reduce(
        (acc, l) => acc + Number(l.so_luong_ton) * Number(l.gia_von),
        0,
      );

      return {
        hangHoaId: h.id,
        maHang: h.ma_hang,
        tenHang: h.ten_hang,
        hinhAnh: h.hinh_anh ?? null,
        hinhAnhMacDinhNhom: h.nhom_hang?.hinh_anh_mac_dinh ?? null,
        maNhom: h.nhom_hang?.ma_nhom ?? null,
        tenNhom: h.nhom_hang?.ten_nhom ?? null,
        loaiHang: h.loai_hang,
        donViCoSo: h.don_vi_co_so,
        tonToiThieu: Number(h.ton_toi_thieu),
        tongTonCoSo,
        tongGiaTriTon: Math.round(tongGiaTriTon),
        tonTheoDonViBan: h.don_vi_quy_dois.map((dv) => {
          const heSo = Number(dv.he_so_quy_doi);
          return {
            donViId: dv.id,
            maDv: dv.ma_dv,
            tenDv: dv.ten_dv,
            heSoQuyDoi: heSo,
            laCoSo: dv.la_co_so,
            giaBan: Number(dv.gia_ban),
            soLuongKhaDung: heSo > 0 ? Number((tongTonCoSo / heSo).toFixed(3)) : 0,
          };
        }),
        danhSachLo: h.lo_hangs.map((l) => ({
          id: l.id,
          maLo: l.ma_lo,
          soLuongTon: Number(l.so_luong_ton),
          hanSuDung: l.han_su_dung,
          mucCanhBao1: l.muc_canh_bao_1,
          mucCanhBao2: l.muc_canh_bao_2,
          giaVon: Number(l.gia_von),
          trangThai: l.trang_thai,
          ngayNhap: l.ngay_nhap,
        })),
      };
    });
  }

  async layDanhSachLoHang(
    chiNhanhId: string,
    hangHoaId?: string,
    trangThai?: TrangThaiLo | string,
    chiConTon?: boolean,
    tuKhoa?: string,
  ) {
    const where: any = {
      chi_nhanh_id: chiNhanhId,
      hang_hoa: {
        da_xoa_luc: null,
        da_xoa_vinh_vien_luc: null,
      },
    };
    if (hangHoaId) where.hang_hoa_id = hangHoaId;

    const trangThaiChuan = trangThai?.trim().toUpperCase();
    if (trangThaiChuan) {
      if (trangThaiChuan === 'CAN_DATE') {
        where.trang_thai = { in: [TrangThaiLo.CAN_DATE_1, TrangThaiLo.CAN_DATE_2] };
      } else if (trangThaiChuan === 'CON_HANG' || trangThaiChuan === 'CON_HAN') {
        where.trang_thai = TrangThaiLo.CON_HAN;
      } else if (trangThaiChuan === 'HET_TON') {
        where.so_luong_ton = { lte: 0 };
      } else if (
        trangThaiChuan === TrangThaiLo.CAN_DATE_1 ||
        trangThaiChuan === TrangThaiLo.CAN_DATE_2 ||
        trangThaiChuan === TrangThaiLo.HET_HAN
      ) {
        where.trang_thai = trangThaiChuan as TrangThaiLo;
      }
    }

    if (chiConTon && trangThaiChuan !== 'HET_TON') {
      where.so_luong_ton = { gt: 0 };
    }

    const q = tuKhoa?.trim();
    if (q) {
      where.OR = [
        { ma_lo: { contains: q, mode: 'insensitive' } },
        { hang_hoa: { ma_hang: { contains: q, mode: 'insensitive' } } },
        { hang_hoa: { ma_vach: { contains: q, mode: 'insensitive' } } },
        { hang_hoa: { ten_hang: { contains: q, mode: 'insensitive' } } },
        { hang_hoa: { ten_khong_dau: { contains: q, mode: 'insensitive' } } },
        {
          hang_hoa: {
            don_vi_quy_dois: {
              some: { ma_vach: { contains: q, mode: 'insensitive' } },
            },
          },
        },
      ];
    }

    const loHangs = await this.prisma.loHang.findMany({
      where,
      include: {
        hang_hoa: {
          select: {
            id: true,
            ma_hang: true,
            ten_hang: true,
            don_vi_co_so: true,
            hinh_anh: true,
            nhom_hang: {
              select: { ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
            },
          },
        },
      },
      orderBy: [{ han_su_dung: 'asc' }, { ngay_nhap: 'asc' }],
    });

    return loHangs.map((l) => ({
      ...l,
      hinhAnh: l.hang_hoa?.hinh_anh ?? null,
      hinhAnhMacDinhNhom: l.hang_hoa?.nhom_hang?.hinh_anh_mac_dinh ?? null,
      maNhom: l.hang_hoa?.nhom_hang?.ma_nhom ?? null,
      tenNhom: l.hang_hoa?.nhom_hang?.ten_nhom ?? null,
      so_luong_ton: Number(l.so_luong_ton),
      gia_von: Number(l.gia_von),
      muc_canh_bao_1: l.muc_canh_bao_1,
      muc_canh_bao_2: l.muc_canh_bao_2,
    }));
  }

  /**
   * Cập nhật mức cảnh báo 1 & 2 gắn tại Lô hàng theo quyết định D11
   */
  async capNhatMucCanhBaoLo(loHangId: string, dto: CapNhatMucCanhBaoLoDto) {
    if (dto.mucCanhBao1 < 0 || dto.mucCanhBao2 <= dto.mucCanhBao1) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep:
          'Mức cảnh báo 2 (xa hạn) phải lớn hơn mức cảnh báo 1 (sát hạn) và không âm',
      });
    }

    const loHang = await this.prisma.loHang.findUnique({ where: { id: loHangId } });
    if (!loHang) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Lô hàng không tồn tại',
      });
    }

    const updated = await this.prisma.loHang.update({
      where: { id: loHangId },
      data: {
        muc_canh_bao_1: dto.mucCanhBao1,
        muc_canh_bao_2: dto.mucCanhBao2,
      },
    });

    return {
      ...updated,
      so_luong_ton: Number(updated.so_luong_ton),
      gia_von: Number(updated.gia_von),
    };
  }

  // ============================================================================
  // 2. HÀM NỘI BỘ NHẬP LÔ & TRỪ LÔ TRONG TRANSACTION (SRS 4.1 QUY TẮC 3)
  // ============================================================================
  /**
   * Chỉ KhoService được tạo lô mới và ghi sổ cái biến động tồn khi nhận hàng (SRS 4.1)
   */
  async nhapKhoLo(tx: any, chiNhanhId: string, input: NhapKhoLoInput) {
    const muc1 = input.mucCanhBao1 ?? 7;
    const muc2 = input.mucCanhBao2 ?? 30;

    if (muc1 < 0 || muc2 <= muc1) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Mức cảnh báo 2 của lô hàng phải lớn hơn mức cảnh báo 1 và >= 0',
      });
    }

    const loHang = await tx.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: input.hangHoaId,
        ma_lo: input.maLo,
        so_luong_ton: input.soLuongNhap,
        han_su_dung: input.hanSuDung ?? null,
        muc_canh_bao_1: muc1,
        muc_canh_bao_2: muc2,
        gia_von: input.giaVon,
        trang_thai: TrangThaiLo.CON_HAN,
        chi_tiet_nhan_id: input.chiTietNhanId ?? null,
        tao_boi: input.creatorName || 'SYSTEM',
      },
    });

    await tx.bienDongTon.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        lo_hang_id: loHang.id,
        hang_hoa_id: input.hangHoaId,
        loai: LoaiBienDongTon.NHAP,
        so_luong: input.soLuongNhap,
        ton_sau: input.soLuongNhap,
        chung_tu_loai: input.chungTuLoai,
        chung_tu_id: input.chungTuId,
        tao_boi: input.creatorName || 'SYSTEM',
      },
    });

    // Ghi sự kiện NhapKho vào Outbox (SRS 4.2)
    await tx.suKienOutbox.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ten_su_kien: 'NhapKho',
        noi_dung: {
          loHangId: loHang.id,
          hangHoaId: input.hangHoaId,
          soLuong: input.soLuongNhap,
          chungTuId: input.chungTuId,
        },
      },
    });

    // Nếu tổng tồn hiện tại đã vượt ngưỡng an toàn thì đánh dấu đã xử lý cảnh báo TON_THAP cũ
    const cacLo = await tx.loHang.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: input.hangHoaId,
        trang_thai: { not: TrangThaiLo.HET_HAN },
      },
      select: { so_luong_ton: true },
    });
    const tongTonMoi = cacLo.reduce(
      (acc: number, l: any) => acc + Number(l.so_luong_ton),
      0,
    );
    const hangHoa = await tx.hangHoa.findUnique({
      where: { id: input.hangHoaId },
      select: { ton_toi_thieu: true },
    });
    if (hangHoa && tongTonMoi > Number(hangHoa.ton_toi_thieu)) {
      await tx.canhBao.updateMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          hang_hoa_id: input.hangHoaId,
          loai: LoaiCanhBao.TON_THAP,
          da_xem: false,
        },
        data: { da_xem: true },
      });
    }

    return loHang;
  }

  /**
   * Trừ tồn trên một lô hàng cụ thể có khóa dòng SELECT ... FOR UPDATE (dùng cho trả NCC, hủy hàng)
   */
  async truKhoLoCuThe(tx: any, chiNhanhId: string, input: TruKhoLoCuTheInput) {
    const rows: any[] = await tx.$queryRaw`
      SELECT id, ma_lo, so_luong_ton, gia_von, hang_hoa_id
      FROM lo_hang
      WHERE id = ${input.loHangId}::uuid
        AND chi_nhanh_id = ${chiNhanhId}::uuid
      FOR UPDATE;
    `;

    const loHang = rows[0];
    if (!loHang) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: `Không tìm thấy lô hàng ID: ${input.loHangId}`,
      });
    }

    const tonHienTai = Number(loHang.so_luong_ton);
    if (tonHienTai < input.soLuongTru) {
      throw new ConflictException({
        maLoi: 'KHONG_DU_TON',
        thongDiep: `Lô hàng ${loHang.ma_lo} chỉ còn tồn ${tonHienTai}, không đủ xuất ${input.soLuongTru}`,
      });
    }

    const tonMoi = Number((tonHienTai - input.soLuongTru).toFixed(3));

    await tx.loHang.update({
      where: { id: input.loHangId },
      data: { so_luong_ton: tonMoi },
    });

    await tx.bienDongTon.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        lo_hang_id: input.loHangId,
        hang_hoa_id: input.hangHoaId,
        loai: input.loaiBienDong,
        so_luong: -input.soLuongTru,
        ton_sau: tonMoi,
        chung_tu_loai: input.chungTuLoai,
        chung_tu_id: input.chungTuId,
        tao_boi: input.creatorName || 'SYSTEM',
      },
    });

    return {
      loHangId: loHang.id,
      maLo: loHang.ma_lo,
      giaVon: BigInt(loHang.gia_von),
      tonTruoc: tonHienTai,
      tonSau: tonMoi,
    };
  }

  /**
   * Cộng lại tồn trên một lô hàng cụ thể có khóa dòng SELECT ... FOR UPDATE (dùng cho đổi trả hàng còn tốt, hủy hóa đơn)
   */
  async congKhoLoCuThe(
    tx: any,
    chiNhanhId: string,
    input: {
      loHangId: string;
      hangHoaId: string;
      soLuongCong: number;
      loaiBienDong: LoaiBienDongTon;
      chungTuLoai: string;
      chungTuId: string;
      creatorName?: string;
    },
  ) {
    const rows: any[] = await tx.$queryRaw`
      SELECT id, ma_lo, so_luong_ton, gia_von, hang_hoa_id, trang_thai, han_su_dung
      FROM lo_hang
      WHERE id = ${input.loHangId}::uuid
        AND chi_nhanh_id = ${chiNhanhId}::uuid
      FOR UPDATE;
    `;

    const loHang = rows[0];
    if (!loHang) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: `Không tìm thấy lô hàng ID: ${input.loHangId}`,
      });
    }

    const tonHienTai = Number(loHang.so_luong_ton);
    const tonMoi = Number((tonHienTai + input.soLuongCong).toFixed(3));

    await tx.loHang.update({
      where: { id: input.loHangId },
      data: { so_luong_ton: tonMoi },
    });

    await tx.bienDongTon.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        lo_hang_id: input.loHangId,
        hang_hoa_id: input.hangHoaId,
        loai: input.loaiBienDong,
        so_luong: input.soLuongCong,
        ton_sau: tonMoi,
        chung_tu_loai: input.chungTuLoai,
        chung_tu_id: input.chungTuId,
        tao_boi: input.creatorName || 'SYSTEM',
      },
    });

    return {
      loHangId: loHang.id,
      maLo: loHang.ma_lo,
      giaVon: BigInt(loHang.gia_von),
      trangThai: loHang.trang_thai as TrangThaiLo,
      hanSuDung: loHang.han_su_dung as Date | null,
      tonTruoc: tonHienTai,
      tonSau: tonMoi,
    };
  }

  // ============================================================================
  // 3. XUẤT KHO FEFO CÓ KHÓA DÒNG SELECT ... FOR UPDATE (FR-KHO-02)
  // ============================================================================
  /**
   * Thuật toán FEFO chuẩn mục 6.4 SRS:
   * - Hàng DICH_VU bỏ qua trừ kho.
   * - Hàng COMBO trừ từng thành phần theo FEFO.
   * - Khóa dòng: SELECT ... FROM lo_hang WHERE ... AND trang_thai <> 'HET_HAN'
   *   AND (han_su_dung IS NULL OR han_su_dung >= CURRENT_DATE)
   *   ORDER BY han_su_dung ASC NULLS LAST, ngay_nhap ASC, id ASC FOR UPDATE.
   * - Hỗ trợ DONG_BO_OFFLINE cho phép trừ âm tạm thời kèm cảnh báo TON_AM.
   * - Kiểm tra tồn thấp sau khi trừ để phát sự kiện TonThap.
   */
  async truKhoFEFO(
    tx: any,
    chiNhanhId: string,
    input: XuatKhoFefoInput,
  ): Promise<PhanBoLoKetQua[]> {
    return this.xuatKhoFefo(tx, chiNhanhId, input);
  }

  async xuatKhoFefo(
    tx: any,
    chiNhanhId: string,
    input: XuatKhoFefoInput,
  ): Promise<PhanBoLoKetQua[]> {
    const hangHoa = await tx.hangHoa.findUnique({
      where: { id: input.hangHoaId },
      include: {
        combo_root: {
          include: { chi_tiet_combos: true },
        },
      },
    });

    if (!hangHoa) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Mặt hàng không tồn tại',
      });
    }

    // 1. Hàng DICH_VU không theo dõi tồn kho (FR-KHO-02 bước 1)
    if (hangHoa.loai_hang === LoaiHang.DICH_VU) {
      return [];
    }

    // 2. Hàng COMBO: trừ từng thành phần theo FEFO (FR-KHO-02 bước 1)
    if (
      hangHoa.loai_hang === LoaiHang.COMBO &&
      hangHoa.combo_root &&
      hangHoa.combo_root.chi_tiet_combos.length > 0
    ) {
      const ketQuaCombo: PhanBoLoKetQua[] = [];
      for (const tp of hangHoa.combo_root.chi_tiet_combos) {
        const slThanhPhan = Number(
          (input.soLuongCanXuat * Number(tp.so_luong)).toFixed(3),
        );
        const phanBoTp = await this.xuatKhoDonLeFefo(tx, chiNhanhId, {
          ...input,
          hangHoaId: tp.hang_hoa_id,
          soLuongCanXuat: slThanhPhan,
        });
        ketQuaCombo.push(...phanBoTp);
      }
      return ketQuaCombo;
    }

    return this.xuatKhoDonLeFefo(tx, chiNhanhId, input);
  }

  private async xuatKhoDonLeFefo(
    tx: any,
    chiNhanhId: string,
    input: XuatKhoFefoInput,
  ): Promise<PhanBoLoKetQua[]> {
    const hangHoaId = input.hangHoaId;
    let soLuongCanXuat = Number(input.soLuongCanXuat.toFixed(3));

    // Khóa dòng các lô hàng còn tồn và chưa hết hạn theo thứ tự FEFO (SRS 6.4 bước 2)
    const loHangsKhoa: any[] = await tx.$queryRaw`
      SELECT id, ma_lo, so_luong_ton, han_su_dung, gia_von, ngay_nhap
      FROM lo_hang
      WHERE chi_nhanh_id = ${chiNhanhId}::uuid
        AND hang_hoa_id = ${hangHoaId}::uuid
        AND trang_thai != 'HET_HAN'
        AND so_luong_ton > 0
        AND (han_su_dung IS NULL OR han_su_dung >= CURRENT_DATE)
      ORDER BY han_su_dung ASC NULLS LAST, ngay_nhap ASC, id ASC
      FOR UPDATE;
    `;

    const tongTonKhaDung = loHangsKhoa.reduce(
      (acc, l) => acc + Number(l.so_luong_ton),
      0,
    );

    if (tongTonKhaDung < soLuongCanXuat) {
      if (input.boiCanhBan !== 'DONG_BO_OFFLINE') {
        throw new ConflictException({
          maLoi: 'KHONG_DU_TON',
          thongDiep: `Không đủ tồn kho khả dụng để xuất. Cần xuất: ${soLuongCanXuat}, tồn khả dụng: ${tongTonKhaDung}`,
        });
      }
    }

    const ketQuaPhanBo: PhanBoLoKetQua[] = [];

    for (let i = 0; i < loHangsKhoa.length; i++) {
      if (soLuongCanXuat <= 0) break;

      const lo = loHangsKhoa[i];
      const tonLo = Number(lo.so_luong_ton);
      const laLoCuoi = i === loHangsKhoa.length - 1;

      // Nếu đồng bộ offline mà thiếu tồn thì trừ âm vào lô cuối cùng còn hạn
      const soLuongXuat =
        input.boiCanhBan === 'DONG_BO_OFFLINE' && laLoCuoi
          ? soLuongCanXuat
          : Math.min(soLuongCanXuat, tonLo);
      const tonMoi = Number((tonLo - soLuongXuat).toFixed(3));

      if (tonMoi < 0 && input.boiCanhBan !== 'DONG_BO_OFFLINE') {
        throw new ConflictException({
          maLoi: 'KHONG_DU_TON',
          thongDiep: `Lô ${lo.ma_lo} không đủ tồn kho khả dụng (còn ${tonLo}, cần ${soLuongXuat})`,
        });
      }

      await tx.loHang.update({
        where: { id: lo.id },
        data: { so_luong_ton: tonMoi },
      });

      await tx.bienDongTon.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          lo_hang_id: lo.id,
          hang_hoa_id: hangHoaId,
          loai: LoaiBienDongTon.BAN,
          so_luong: -soLuongXuat,
          ton_sau: tonMoi,
          chung_tu_loai: input.chungTuLoai,
          chung_tu_id: input.chungTuId,
          tao_boi: input.creatorName || 'SYSTEM',
        },
      });

      if (tonMoi < 0) {
        await tx.canhBao.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            loai: LoaiCanhBao.TON_AM,
            nhom_thong_bao: NhomThongBao.TON_KHO,
            muc_do_nghiem_trong: MucDoNghiemTrong.KHAN_CAP,
            tieu_de: 'Lô hàng tồn âm',
            muc_do: 1,
            noi_dung: `Lô ${lo.ma_lo} bị tồn âm (${tonMoi}) sau khi đồng bộ hóa đơn offline ${input.chungTuId}. Cần lập phiếu điều chỉnh.`,
            hang_hoa_id: hangHoaId,
            lo_hang_id: lo.id,
            ton_hien_tai: tonMoi,
          },
        });
      }

      ketQuaPhanBo.push({
        loHangId: lo.id,
        maLo: lo.ma_lo,
        soLuongXuat,
        giaVon: Number(lo.gia_von),
        hanSuDung: lo.han_su_dung,
      });

      soLuongCanXuat = Number((soLuongCanXuat - soLuongXuat).toFixed(3));
    }

    // Trường hợp đồng bộ offline nhưng mặt hàng chưa có bất kỳ lô còn hạn nào
    if (soLuongCanXuat > 0 && input.boiCanhBan === 'DONG_BO_OFFLINE') {
      const loKhongLo = await tx.loHang.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          hang_hoa_id: hangHoaId,
          ma_lo: 'KHONG_LO',
          so_luong_ton: -soLuongCanXuat,
          gia_von: BigInt(0),
          trang_thai: TrangThaiLo.CON_HAN,
          tao_boi: input.creatorName || 'SYSTEM',
        },
      });

      await tx.bienDongTon.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          lo_hang_id: loKhongLo.id,
          hang_hoa_id: hangHoaId,
          loai: LoaiBienDongTon.BAN,
          so_luong: -soLuongCanXuat,
          ton_sau: -soLuongCanXuat,
          chung_tu_loai: input.chungTuLoai,
          chung_tu_id: input.chungTuId,
          tao_boi: input.creatorName || 'SYSTEM',
        },
      });

      await tx.canhBao.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          loai: LoaiCanhBao.TON_AM,
          nhom_thong_bao: NhomThongBao.TON_KHO,
          muc_do_nghiem_trong: MucDoNghiemTrong.KHAN_CAP,
          tieu_de: 'Tồn âm chưa có lô hàng',
          muc_do: 1,
          noi_dung: `Lô KHONG_LO bị tồn âm (-${soLuongCanXuat}) khi đồng bộ hóa đơn offline ${input.chungTuId}.`,
          hang_hoa_id: hangHoaId,
          lo_hang_id: loKhongLo.id,
          ton_hien_tai: -soLuongCanXuat,
        },
      });

      ketQuaPhanBo.push({
        loHangId: loKhongLo.id,
        maLo: loKhongLo.ma_lo,
        soLuongXuat: soLuongCanXuat,
        giaVon: 0,
        hanSuDung: null,
      });
    }

    // Bước 5: Kiểm tra tổng tồn sau khi trừ; nếu <= ton_toi_thieu thì tạo cảnh báo TON_THAP & phát sự kiện TonThap
    const hang = await tx.hangHoa.findUnique({
      where: { id: hangHoaId },
      select: { id: true, ten_hang: true, ton_toi_thieu: true },
    });
    const tonSauKhiTru = Number((tongTonKhaDung - input.soLuongCanXuat).toFixed(3));
    const tonToiThieu = hang ? Number(hang.ton_toi_thieu) : 0;

    if (hang && tonToiThieu > 0 && tonSauKhiTru <= tonToiThieu) {
      const slDeXuat = Math.max(0, 2 * tonToiThieu - tonSauKhiTru);
      const daCoCanhBao = await tx.canhBao.findFirst({
        where: {
          chi_nhanh_id: chiNhanhId,
          hang_hoa_id: hangHoaId,
          loai: LoaiCanhBao.TON_THAP,
          da_xem: false,
        },
      });

      if (!daCoCanhBao) {
        await tx.canhBao.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            loai: LoaiCanhBao.TON_THAP,
            nhom_thong_bao: NhomThongBao.TON_KHO,
            muc_do_nghiem_trong: MucDoNghiemTrong.CANH_BAO,
            tieu_de: 'Cảnh báo tồn kho thấp',
            muc_do: 2,
            noi_dung: `Mặt hàng ${hang.ten_hang} chạm ngưỡng tồn thấp (còn ${tonSauKhiTru} / tối thiểu ${tonToiThieu}). Đề xuất đặt mua: ${slDeXuat}.`,
            hang_hoa_id: hangHoaId,
            ton_hien_tai: tonSauKhiTru,
            ton_toi_thieu: tonToiThieu,
            sl_de_xuat_mua: slDeXuat,
          },
        });
      }

      await tx.suKienOutbox.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ten_su_kien: 'TonThap',
          noi_dung: {
            hangHoaId,
            tonHienTai: tonSauKhiTru,
            tonToiThieu,
            slDeXuatMua: slDeXuat,
          },
        },
      });
    }

    return ketQuaPhanBo;
  }

  // ============================================================================
  // 4. SỔ CÁI BIẾN ĐỘNG TỒN (FR-KHO-03 / MỤC 5.3)
  // ============================================================================
  async laySoBienDongTon(
    chiNhanhId: string,
    hangHoaId?: string,
    loHangId?: string,
    tuNgay?: string,
    denNgay?: string,
  ) {
    const where: any = { chi_nhanh_id: chiNhanhId };
    if (hangHoaId) where.hang_hoa_id = hangHoaId;
    if (loHangId) where.lo_hang_id = loHangId;
    if (tuNgay || denNgay) {
      where.thoi_gian = {};
      if (tuNgay) where.thoi_gian.gte = new Date(tuNgay);
      if (denNgay) where.thoi_gian.lte = new Date(denNgay);
    }

    const danhSach = await this.prisma.bienDongTon.findMany({
      where,
      include: {
        hang_hoa: {
          select: {
            id: true,
            ma_hang: true,
            ten_hang: true,
            hinh_anh: true,
            nhom_hang: {
              select: { ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
            },
          },
        },
        lo_hang: { select: { id: true, ma_lo: true, han_su_dung: true } },
      },
      orderBy: { id: 'desc' },
      take: 100,
    });

    return danhSach.map((b) => ({
      ...b,
      id: b.id.toString(),
      so_luong: Number(b.so_luong),
      ton_sau: Number(b.ton_sau),
    }));
  }

  // ============================================================================
  // 5. CẢNH BÁO CẬN DATE & TỒN KHO (FR-KHO-04)
  // ============================================================================
  async layDanhSachCanhBao(
    chiNhanhId: string,
    loai?: LoaiCanhBao,
    daXem?: boolean,
    nhomThongBao?: string,
    mucDoNghiemTrong?: string,
    gioiHan = 30,
    trang = 1,
  ) {
    const where: any = { chi_nhanh_id: chiNhanhId };
    if (loai) where.loai = loai;
    if (daXem !== undefined) where.da_xem = daXem;
    const nhomChuan = chuanHoaNhomThongBao(nhomThongBao);
    if (nhomChuan) where.nhom_thong_bao = nhomChuan;
    const mucDoChuan = chuanHoaMucDoNghiemTrong(mucDoNghiemTrong);
    if (mucDoChuan) where.muc_do_nghiem_trong = mucDoChuan;

    const take = Math.min(100, Math.max(1, Number(gioiHan) || 30));
    const page = Math.max(1, Number(trang) || 1);
    const skip = (page - 1) * take;

    const danhSach = await this.prisma.canhBao.findMany({
      where,
      include: {
        hang_hoa: {
          select: {
            id: true,
            ma_hang: true,
            ten_hang: true,
            hinh_anh: true,
            nhom_hang: {
              select: { ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
            },
          },
        },
        lo_hang: {
          select: {
            id: true,
            ma_lo: true,
            han_su_dung: true,
            muc_canh_bao_1: true,
            muc_canh_bao_2: true,
          },
        },
      },
      orderBy: [
        { da_xem: 'asc' },
        { so_ngay_con_lai: 'asc' },
        { thoi_gian: 'desc' },
      ],
      skip,
      take,
    });

    return danhSach.map((cb) => {
      const phanLoai = suyRaPhanLoaiCanhBao(cb.loai, cb.muc_do);
      const nhom = cb.nhom_thong_bao || phanLoai.nhomThongBao;
      const mucDoNghiemTrongItem =
        cb.muc_do_nghiem_trong || phanLoai.mucDoNghiemTrong;
      const tieuDe = cb.tieu_de || '';

      return {
        ...cb,
        nhom_thong_bao: nhom,
        hinhAnh: cb.hang_hoa?.hinh_anh ?? null,
        hinhAnhMacDinhNhom: cb.hang_hoa?.nhom_hang?.hinh_anh_mac_dinh ?? null,
        maNhom: cb.hang_hoa?.nhom_hang?.ma_nhom ?? null,
        tenNhom: cb.hang_hoa?.nhom_hang?.ten_nhom ?? null,
        muc_do_nghiem_trong: mucDoNghiemTrongItem,
        tieu_de: tieuDe,
        nhomThongBao: nhom,
        mucDoNghiemTrong: mucDoNghiemTrongItem,
        tieuDe,
        category: NHOM_SANG_CATEGORY[nhom],
        severity: MUC_DO_SANG_SEVERITY[mucDoNghiemTrongItem],
        ton_hien_tai: cb.ton_hien_tai !== null ? Number(cb.ton_hien_tai) : null,
        ton_toi_thieu: cb.ton_toi_thieu !== null ? Number(cb.ton_toi_thieu) : null,
        sl_de_xuat_mua: cb.sl_de_xuat_mua !== null ? Number(cb.sl_de_xuat_mua) : null,
      };
    });
  }

  async layThongKeCanhBaoChuaDoc(chiNhanhId: string) {
    const nhomCounts = await this.prisma.canhBao.groupBy({
      by: ['nhom_thong_bao'],
      where: {
        chi_nhanh_id: chiNhanhId,
        da_xem: false,
      },
      _count: { _all: true },
    });

    const theoNhom: Record<NhomThongBao, number> = {
      [NhomThongBao.TON_KHO]: 0,
      [NhomThongBao.DON_HANG]: 0,
      [NhomThongBao.MUA_HANG]: 0,
      [NhomThongBao.KHUYEN_MAI]: 0,
      [NhomThongBao.HE_THONG]: 0,
    };

    let tongChuaDoc = 0;
    for (const item of nhomCounts) {
      const count = item._count._all;
      tongChuaDoc += count;
      if (item.nhom_thong_bao in theoNhom) {
        theoNhom[item.nhom_thong_bao] = count;
      }
    }

    return {
      tongChuaDoc,
      theoNhom,
      byCategory: {
        inventory: theoNhom[NhomThongBao.TON_KHO],
        order: theoNhom[NhomThongBao.DON_HANG],
        purchase: theoNhom[NhomThongBao.MUA_HANG],
        promotion: theoNhom[NhomThongBao.KHUYEN_MAI],
        system: theoNhom[NhomThongBao.HE_THONG],
      },
    };
  }

  async danhDauDaXemTatCa(chiNhanhId: string, nhomThongBao?: string) {
    const where: any = {
      chi_nhanh_id: chiNhanhId,
      da_xem: false,
    };
    const nhomChuan = chuanHoaNhomThongBao(nhomThongBao);
    if (nhomChuan) {
      where.nhom_thong_bao = nhomChuan;
    }

    const res = await this.prisma.canhBao.updateMany({
      where,
      data: { da_xem: true },
    });

    return {
      daCapNhat: res.count,
      nhomThongBao: nhomChuan ?? null,
    };
  }

  async danhDauDaXemCanhBao(id: string) {
    const tonTai = await this.prisma.canhBao.findUnique({ where: { id } });
    if (!tonTai) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Cảnh báo không tồn tại',
      });
    }

    return this.prisma.canhBao.update({
      where: { id },
      data: { da_xem: true },
    });
  }

  /**
   * Xóa 1 thông báo / cảnh báo (chỉ áp dụng cho bản ghi của chi nhánh hiện tại)
   */
  async xoaCanhBao(chiNhanhId: string, id: string) {
    const tonTai = await this.prisma.canhBao.findFirst({
      where: { id, chi_nhanh_id: chiNhanhId },
    });
    if (!tonTai) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Thông báo/cảnh báo không tồn tại',
      });
    }

    await this.prisma.canhBao.delete({ where: { id } });
    return {
      daXoa: 1,
      id,
      thongDiep: 'Đã xóa thông báo thành công',
    };
  }

  /**
   * Xóa hàng loạt thông báo / cảnh báo (tất cả hoặc chỉ các mục đã đọc, tùy chọn theo nhóm)
   */
  async xoaHangLoatCanhBao(
    chiNhanhId: string,
    chiDaXem = false,
    nhomThongBao?: string,
  ) {
    const where: Record<string, unknown> = {
      chi_nhanh_id: chiNhanhId,
    };
    if (chiDaXem) {
      where.da_xem = true;
    }
    const nhomChuan = chuanHoaNhomThongBao(nhomThongBao);
    if (nhomChuan) {
      where.nhom_thong_bao = nhomChuan;
    }

    const res = await this.prisma.canhBao.deleteMany({ where });
    return {
      daXoa: res.count,
      chiDaXem,
      nhomThongBao: nhomChuan ?? null,
    };
  }

  /**
   * Tự động dọn dẹp thông báo/cảnh báo cũ hơn cấu hình he_thong.so_ngay_luu_thong_bao (mặc định 30 ngày, giới hạn 15–30 ngày)
   */
  async donDepCanhBaoCu(chiNhanhId?: string, soNgayOverride?: number) {
    let soNgayLuu = 30;
    if (typeof soNgayOverride === 'number' && Number.isFinite(soNgayOverride)) {
      soNgayLuu = Math.min(30, Math.max(15, Math.floor(soNgayOverride)));
    } else {
      const ch = await this.prisma.cauHinh.findFirst({
        where: {
          ten_tham_so: 'he_thong.so_ngay_luu_thong_bao',
          ...(chiNhanhId ? { chi_nhanh_id: chiNhanhId } : {}),
        },
      });
      const parsed = Number(ch?.gia_tri);
      if (Number.isFinite(parsed) && parsed > 0) {
        soNgayLuu = Math.min(30, Math.max(15, Math.floor(parsed)));
      }
    }

    const mocThoiGian = new Date(Date.now() - soNgayLuu * 24 * 60 * 60 * 1000);
    const res = await this.prisma.canhBao.deleteMany({
      where: {
        ...(chiNhanhId ? { chi_nhanh_id: chiNhanhId } : {}),
        tao_luc: { lt: mocThoiGian },
      },
    });

    return {
      daXoa: res.count,
      soNgayLuu,
      mocThoiGian: mocThoiGian.toISOString(),
    };
  }

  // ============================================================================
  // 6. XỬ LÝ HÀNG CẬN DATE & THEO DÕI THU HỒI VỐN (FR-KHO-05, FR-KHO-06, D14)
  // ============================================================================
  /**
   * Đề xuất phương án xử lý lô hàng cận date (FR-KHO-05: GET /can-date/:loHangId/phuong-an)
   */
  async layPhuongAnCanDate(loHangId: string) {
    const loHang = await this.prisma.loHang.findUnique({
      where: { id: loHangId },
      include: {
        hang_hoa: {
          include: {
            don_vi_quy_dois: { where: { la_co_so: true } },
          },
        },
      },
    });

    if (!loHang) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Lô hàng không tồn tại',
      });
    }

    const giaVon = Number(loHang.gia_von);
    const giaBanHienTai = loHang.hang_hoa.don_vi_quy_dois[0]
      ? Number(loHang.hang_hoa.don_vi_quy_dois[0].gia_ban)
      : giaVon;
    const soLuongTon = Number(loHang.so_luong_ton);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const soNgayConLai = loHang.han_su_dung
      ? Math.ceil(
          (new Date(loHang.han_su_dung).getTime() - today.getTime()) /
            (1000 * 60 * 60 * 24),
        )
      : null;

    // Gợi ý mức hạ giá: nếu sát hạn (mức 1) gợi ý bằng giá vốn; nếu mức 2 gợi ý trung bình giữa giá bán và giá vốn
    const giaDeXuatHaGia =
      soNgayConLai !== null && soNgayConLai <= loHang.muc_canh_bao_1
        ? giaVon
        : Math.max(giaVon, Math.round((giaBanHienTai + giaVon) / 2));

    return {
      loHangId: loHang.id,
      maLo: loHang.ma_lo,
      hangHoaId: loHang.hang_hoa_id,
      tenHang: loHang.hang_hoa.ten_hang,
      soLuongTon,
      hanSuDung: loHang.han_su_dung,
      soNgayConLai,
      mucCanhBao1: loHang.muc_canh_bao_1,
      mucCanhBao2: loHang.muc_canh_bao_2,
      trangThaiLo: loHang.trang_thai,
      giaVon,
      giaBanHienTai,
      tongGiaVonCanThuHoi: Math.round(soLuongTon * giaVon),
      cacPhuongAnDeXuat: [
        {
          phuongAn: 'HA_GIA',
          moTa: 'Hạ giá bán trực tiếp trên lô cận date đến hết hạn',
          giaDeXuat: giaDeXuatHaGia,
          canXacNhanDuoiGiaVon: giaDeXuatHaGia < giaVon,
        },
        {
          phuongAn: 'COMBO',
          moTa: 'Đóng gói Combo kèm mặt hàng bán chạy để đẩy nhanh tồn',
          giaDeXuat: giaDeXuatHaGia,
          canXacNhanDuoiGiaVon: false,
        },
      ],
    };
  }

  /**
   * Áp dụng phương án xử lý hàng cận date (FR-KHO-05: POST /can-date/:loHangId/ap-dung & POST /kho/xu-ly-can-date)
   */
  async xuLyCanDate(
    chiNhanhId: string,
    creatorName: string,
    dto: XuLyCanDateDto,
    paramLoHangId?: string,
  ) {
    const targetLoHangId = paramLoHangId || dto.loHangId;
    if (!targetLoHangId) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Thiếu loHangId cần xử lý cận date',
      });
    }

    const loHang = await this.prisma.loHang.findUnique({
      where: { id: targetLoHangId },
      include: { hang_hoa: true },
    });

    if (!loHang) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Lô hàng không tồn tại',
      });
    }

    const giaVon = Number(loHang.gia_von);
    const phuongAn = dto.phuongAn || 'HA_GIA';

    // Kiểm tra quy tắc D14: Cấm bán dưới giá vốn trừ khi có cờ choPhepDuoiGiaVon = true của Quản lý
    if (dto.giaXaHang < giaVon && !dto.choPhepDuoiGiaVon) {
      throw new UnprocessableEntityException({
        maLoi: 'DUOI_GIA_VON',
        thongDiep: `Giá xả hàng (${dto.giaXaHang} đ) thấp hơn giá vốn (${giaVon} đ). Yêu cầu Quản lý xác nhận cho phép bán dưới giá vốn (choPhepDuoiGiaVon = true).`,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const ngayKt =
        loHang.han_su_dung || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      if (phuongAn === 'COMBO' && dto.comboHangHoaId) {
        const combo = await tx.combo.upsert({
          where: { hang_hoa_id: dto.comboHangHoaId },
          update: {
            gia_combo: BigInt(Math.round(dto.giaXaHang)),
            ngay_ket_thuc: ngayKt,
          },
          create: {
            hang_hoa_id: dto.comboHangHoaId,
            gia_combo: BigInt(Math.round(dto.giaXaHang)),
            ngay_bat_dau: new Date(),
            ngay_ket_thuc: ngayKt,
            tao_boi: creatorName,
          },
        });

        await tx.chiTietCombo.deleteMany({ where: { combo_id: combo.id } });
        await tx.chiTietCombo.create({
          data: {
            combo_id: combo.id,
            hang_hoa_id: loHang.hang_hoa_id,
            so_luong: 1,
            tao_boi: creatorName,
          },
        });

        if (dto.thanhPhanCombo && dto.thanhPhanCombo.length > 0) {
          for (const tp of dto.thanhPhanCombo) {
            await tx.chiTietCombo.create({
              data: {
                combo_id: combo.id,
                hang_hoa_id: tp.hangHoaId,
                so_luong: tp.soLuong,
                tao_boi: creatorName,
              },
            });
          }
        }
      }

      // Tạo chương trình khuyến mãi gắn lô cận date
      const maKm = `KM-XACANDATE-${Date.now().toString().slice(-6)}-${Math.floor(
        Math.random() * 100,
      )}`;
      const km = await tx.khuyenMai.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_km: maKm,
          ten_km: `Xả hàng cận date (${phuongAn}) lô ${loHang.ma_lo} (${loHang.hang_hoa.ten_hang})`,
          loai:
            phuongAn === 'COMBO' ? LoaiKhuyenMai.COMBO : LoaiKhuyenMai.HA_GIA,
          muc_giam: dto.giaXaHang,
          hang_hoa_id: loHang.hang_hoa_id,
          lo_hang_id: loHang.id,
          ap_dung_theo_lo: true,
          ngay_bd: new Date(),
          ngay_kt: ngayKt,
          trang_thai: 'HIEU_LUC',
          tao_boi: creatorName,
        },
      });

      // Ghi sự kiện vào Outbox để đồng bộ xuống POS
      await tx.suKienOutbox.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ten_su_kien: 'CapNhatKhuyenMaiCanDate',
          noi_dung: {
            loHangId: loHang.id,
            khuyenMaiId: km.id,
            phuongAn,
            giaXaHang: dto.giaXaHang,
            choPhepDuoiGiaVon: dto.choPhepDuoiGiaVon ?? false,
          },
        },
      });

      return {
        loHangId: loHang.id,
        maLo: loHang.ma_lo,
        phuongAn,
        giaVon,
        giaXaHang: dto.giaXaHang,
        choPhepDuoiGiaVon: dto.choPhepDuoiGiaVon ?? false,
        khuyenMaiId: km.id,
        thongDiep: 'Đã thiết lập phương án xả hàng cận date thành công',
      };
    });
  }

  /**
   * Theo dõi thu hồi vốn của lô cận date đang xả hàng (FR-KHO-06: GET /can-date/:loHangId/thu-hoi-von)
   */
  async theoDoiThuHoiVonCanDate(loHangId: string) {
    const loHang = await this.prisma.loHang.findUnique({
      where: { id: loHangId },
      include: {
        hang_hoa: true,
        khuyen_mais: {
          orderBy: { tao_luc: 'desc' },
        },
        phan_bo_los: {
          include: {
            chi_tiet: true,
          },
        },
      },
    });

    if (!loHang) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Lô hàng không tồn tại',
      });
    }

    const giaVonDonVi = Number(loHang.gia_von);
    const soLuongTonHienTai = Number(loHang.so_luong_ton);

    let soLuongDaBan = 0;
    let doanhThuDaThu = 0;

    for (const pb of loHang.phan_bo_los) {
      const slXuat = Number(pb.so_luong);
      soLuongDaBan += slXuat;
      const slDong = Number(pb.chi_tiet.so_luong);
      const thanhTienDong = Number(pb.chi_tiet.thanh_tien);
      if (slDong > 0) {
        doanhThuDaThu += Math.round((thanhTienDong * slXuat) / slDong);
      }
    }

    const tongSoLuongLo = soLuongTonHienTai + soLuongDaBan;
    const tongGiaVonLo = Math.round(tongSoLuongLo * giaVonDonVi);
    const giaVonDaThuHoi = Math.min(doanhThuDaThu, tongGiaVonLo);
    const daHoaVon = tongGiaVonLo > 0 ? doanhThuDaThu >= tongGiaVonLo : true;
    const daBanHet = soLuongTonHienTai <= 0;

    // Tự động kết thúc khuyến mãi xả hàng khi đã bán hết hoặc đã hòa vốn (FR-KHO-06)
    if (daHoaVon || daBanHet) {
      const kmDangHieuLuc = loHang.khuyen_mais.filter(
        (k) => k.trang_thai === 'HIEU_LUC',
      );
      if (kmDangHieuLuc.length > 0) {
        await this.prisma.khuyenMai.updateMany({
          where: {
            lo_hang_id: loHang.id,
            trang_thai: 'HIEU_LUC',
          },
          data: { trang_thai: 'KET_THUC' },
        });
      }
    }

    return {
      loHangId: loHang.id,
      maLo: loHang.ma_lo,
      tenHang: loHang.hang_hoa.ten_hang,
      soLuongTonHienTai,
      soLuongDaBan,
      giaVonDonVi,
      tongGiaVonLo,
      doanhThuDaThu,
      giaVonDaThuHoi,
      daHoaVon,
      daBanHet,
      trangThaiKhuyenMai:
        daHoaVon || daBanHet
          ? 'KET_THUC'
          : loHang.khuyen_mais[0]?.trang_thai || 'CHUA_CO',
    };
  }

  // ============================================================================
  // 7. JOB NỀN QUÉT HẠN SỬ DỤNG TỰ ĐỘNG & LẬP DANH SÁCH SOÁT HẠN (FR-KHO-03, MỤC 4.3)
  // ============================================================================
  /**
   * Job quét hạn sử dụng (idempotent):
   * - Đọc muc_canh_bao_1 và muc_canh_bao_2 gắn trực tiếp trên từng Lô hàng (D11).
   * - Chỉ chuyển trạng thái theo chiều tăng mức (CON_HAN -> CAN_DATE_2 -> CAN_DATE_1 -> HET_HAN).
   * - Chống tạo cảnh báo trùng theo (lo_hang_id, loai, muc_do).
   * - Lập danh sách soát hạn trong ngày (danh_sach_soat_han & dong_soat_han).
   * - Ghi bảng lan_chay_job.
   */
  async jobQuetHanSuDung(chiNhanhId: string) {
    const batDauLuc = new Date();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const danhSachLo = await this.prisma.loHang.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        han_su_dung: { not: null },
        so_luong_ton: { gt: 0 },
      },
      include: {
        hang_hoa: true,
      },
    });

    let soLoHetHan = 0;
    let soLoCanDate1 = 0;
    let soLoCanDate2 = 0;
    const loCanSoatList: Array<{
      lo: any;
      mucSoat: '1' | '2' | 'QUA_HAN';
    }> = [];

    for (const lo of danhSachLo) {
      if (!lo.han_su_dung) continue;

      const hsd = new Date(lo.han_su_dung);
      hsd.setHours(0, 0, 0, 0);

      const soNgayConLai = Math.ceil(
        (hsd.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
      );

      // D11: Đọc mức cảnh báo 1 & 2 gắn tại chính Lô hàng
      const muc1 = lo.muc_canh_bao_1 ?? 7;
      const muc2 = lo.muc_canh_bao_2 ?? 30;

      let trangThaiMoi: TrangThaiLo = lo.trang_thai;
      if (soNgayConLai < 0) {
        trangThaiMoi = TrangThaiLo.HET_HAN;
      } else if (soNgayConLai <= muc1) {
        trangThaiMoi = TrangThaiLo.CAN_DATE_1;
      } else if (soNgayConLai <= muc2) {
        trangThaiMoi = TrangThaiLo.CAN_DATE_2;
      }

      // Chỉ chuyển theo chiều tăng mức (SRS 6.4 FR-KHO-03 & mục 7)
      const mucHienTai = THU_TU_MUC_LO[lo.trang_thai];
      const mucTiepTheo = THU_TU_MUC_LO[trangThaiMoi];

      if (mucTiepTheo > mucHienTai) {
        await this.prisma.loHang.update({
          where: { id: lo.id },
          data: { trang_thai: trangThaiMoi },
        });
      }

      const trangThaiHieuLuc =
        mucTiepTheo > mucHienTai ? trangThaiMoi : lo.trang_thai;

      if (trangThaiHieuLuc === TrangThaiLo.HET_HAN) {
        const daCoCanhBao = await this.prisma.canhBao.findFirst({
          where: {
            chi_nhanh_id: chiNhanhId,
            lo_hang_id: lo.id,
            loai: LoaiCanhBao.HET_HAN,
            muc_do: 3,
          },
        });

        if (!daCoCanhBao) {
          await this.prisma.canhBao.create({
            data: {
              chi_nhanh_id: chiNhanhId,
              loai: LoaiCanhBao.HET_HAN,
              nhom_thong_bao: NhomThongBao.TON_KHO,
              muc_do_nghiem_trong: MucDoNghiemTrong.KHAN_CAP,
              tieu_de: 'Lô hàng đã hết hạn sử dụng',
              muc_do: 3,
              noi_dung: `Lô ${lo.ma_lo} (${lo.hang_hoa.ten_hang}) đã HẾT HẠN ngày ${hsd.toLocaleDateString('vi-VN')}. Tồn còn: ${Number(lo.so_luong_ton)}`,
              hang_hoa_id: lo.hang_hoa_id,
              lo_hang_id: lo.id,
              so_ngay_con_lai: soNgayConLai,
              ton_hien_tai: lo.so_luong_ton,
            },
          });
          soLoHetHan++;
        }
        loCanSoatList.push({ lo, mucSoat: 'QUA_HAN' });
      } else if (trangThaiHieuLuc === TrangThaiLo.CAN_DATE_1) {
        const daCoCanhBao = await this.prisma.canhBao.findFirst({
          where: {
            chi_nhanh_id: chiNhanhId,
            lo_hang_id: lo.id,
            loai: LoaiCanhBao.CAN_DATE,
            muc_do: 1,
          },
        });

        if (!daCoCanhBao) {
          await this.prisma.canhBao.create({
            data: {
              chi_nhanh_id: chiNhanhId,
              loai: LoaiCanhBao.CAN_DATE,
              nhom_thong_bao: NhomThongBao.TON_KHO,
              muc_do_nghiem_trong: MucDoNghiemTrong.CANH_BAO,
              tieu_de: 'Lô hàng cận date mức 1',
              muc_do: 1,
              noi_dung: `Lô ${lo.ma_lo} (${lo.hang_hoa.ten_hang}) CẬN DATE MỨC 1: còn ${soNgayConLai} ngày (HSD: ${hsd.toLocaleDateString('vi-VN')}).`,
              hang_hoa_id: lo.hang_hoa_id,
              lo_hang_id: lo.id,
              so_ngay_con_lai: soNgayConLai,
              ton_hien_tai: lo.so_luong_ton,
            },
          });

          await this.prisma.suKienOutbox.create({
            data: {
              chi_nhanh_id: chiNhanhId,
              ten_su_kien: 'CanDate',
              noi_dung: {
                loHangId: lo.id,
                mucDo: 1,
                soNgayConLai,
              },
            },
          });
          soLoCanDate1++;
        }
        loCanSoatList.push({ lo, mucSoat: '1' });
      } else if (trangThaiHieuLuc === TrangThaiLo.CAN_DATE_2) {
        const daCoCanhBao = await this.prisma.canhBao.findFirst({
          where: {
            chi_nhanh_id: chiNhanhId,
            lo_hang_id: lo.id,
            loai: LoaiCanhBao.CAN_DATE,
            muc_do: 2,
          },
        });

        if (!daCoCanhBao) {
          await this.prisma.canhBao.create({
            data: {
              chi_nhanh_id: chiNhanhId,
              loai: LoaiCanhBao.CAN_DATE,
              nhom_thong_bao: NhomThongBao.TON_KHO,
              muc_do_nghiem_trong: MucDoNghiemTrong.KHAN_CAP,
              tieu_de: 'Lô hàng cận date mức 2',
              muc_do: 2,
              noi_dung: `Lô ${lo.ma_lo} (${lo.hang_hoa.ten_hang}) CẬN DATE MỨC 2: còn ${soNgayConLai} ngày (HSD: ${hsd.toLocaleDateString('vi-VN')}).`,
              hang_hoa_id: lo.hang_hoa_id,
              lo_hang_id: lo.id,
              so_ngay_con_lai: soNgayConLai,
              ton_hien_tai: lo.so_luong_ton,
            },
          });

          await this.prisma.suKienOutbox.create({
            data: {
              chi_nhanh_id: chiNhanhId,
              ten_su_kien: 'CanDate',
              noi_dung: {
                loHangId: lo.id,
                mucDo: 2,
                soNgayConLai,
              },
            },
          });
          soLoCanDate2++;
        }
        loCanSoatList.push({ lo, mucSoat: '2' });
      }
    }

    // Đọc chu kỳ soát hạn mức 1 và mức 2 từ cau_hinh (SRS 5.4 & 6.4 QT-13)
    const cauHinhChuKy1 = await this.prisma.cauHinh.findUnique({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: 'can_date.chu_ky_soat_muc_1_ngay',
        },
      },
    });
    const cauHinhChuKy2 = await this.prisma.cauHinh.findUnique({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: 'can_date.chu_ky_soat_muc_2_ngay',
        },
      },
    });
    const chuKyMuc1Ngay = cauHinhChuKy1 ? Number(cauHinhChuKy1.gia_tri) : 1;
    const chuKyMuc2Ngay = cauHinhChuKy2 ? Number(cauHinhChuKy2.gia_tri) : 3;

    // UR-TK-22: Lấy các dòng chưa soát của những ngày trước để chuyển sang danh sách hôm nay
    const dongChuaSoatNgayTruoc = await this.prisma.dongSoatHan.findMany({
      where: {
        da_soat: false,
        danh_sach: {
          chi_nhanh_id: chiNhanhId,
          ngay: { lt: today },
        },
      },
      include: {
        lo_hang: true,
      },
    });

    const danhSachCanDuaVaoHomNay: Array<{
      lo: any;
      mucSoat: '1' | '2' | 'QUA_HAN';
    }> = [];
    const loDaThemSet = new Set<string>();

    // 1. Đưa các dòng chưa soát từ ngày trước sang danh sách hôm nay (UR-TK-22)
    for (const dongCu of dongChuaSoatNgayTruoc) {
      if (
        dongCu.lo_hang &&
        Number(dongCu.lo_hang.so_luong_ton) > 0 &&
        !loDaThemSet.has(dongCu.lo_hang_id)
      ) {
        danhSachCanDuaVaoHomNay.push({
          lo: dongCu.lo_hang,
          mucSoat: (dongCu.muc as '1' | '2' | 'QUA_HAN') || '1',
        });
        loDaThemSet.add(dongCu.lo_hang_id);
      }
    }

    // 2. Xét các lô từ lần quét hôm nay theo chu kỳ soát (QT-13 bước 1)
    for (const item of loCanSoatList) {
      if (loDaThemSet.has(item.lo.id)) continue;

      if (item.mucSoat === 'QUA_HAN') {
        // UR-TK-19: Lô quá hạn còn tồn luôn phải có trong danh sách soát hạn
        danhSachCanDuaVaoHomNay.push(item);
        loDaThemSet.add(item.lo.id);
        continue;
      }

      const chuKyCanThiet =
        item.mucSoat === '1' ? chuKyMuc1Ngay : chuKyMuc2Ngay;
      const lanSoatGanNhat = await this.prisma.dongSoatHan.findFirst({
        where: {
          lo_hang_id: item.lo.id,
          da_soat: true,
          soat_luc: { not: null },
        },
        orderBy: { soat_luc: 'desc' },
      });

      let duChuKySoat = true;
      if (lanSoatGanNhat && lanSoatGanNhat.soat_luc) {
        const ngaySoatCuoi = new Date(lanSoatGanNhat.soat_luc);
        ngaySoatCuoi.setHours(0, 0, 0, 0);
        const soNgayTuLanSoatCuoi = Math.floor(
          (today.getTime() - ngaySoatCuoi.getTime()) / (1000 * 60 * 60 * 24),
        );
        if (soNgayTuLanSoatCuoi < chuKyCanThiet) {
          duChuKySoat = false;
        }
      }

      if (duChuKySoat) {
        danhSachCanDuaVaoHomNay.push(item);
        loDaThemSet.add(item.lo.id);
      }
    }

    // Lập danh sách soát hạn trong ngày (idempotent theo chi_nhanh_id + ngay)
    let danhSachSoatHanId: string | null = null;
    if (danhSachCanDuaVaoHomNay.length > 0) {
      const dsSoat = await this.prisma.danhSachSoatHan.upsert({
        where: {
          chi_nhanh_id_ngay: {
            chi_nhanh_id: chiNhanhId,
            ngay: today,
          },
        },
        update: {},
        create: {
          chi_nhanh_id: chiNhanhId,
          ngay: today,
          trang_thai: 'CHO_SOAT',
          tao_boi: 'SYSTEM',
        },
      });
      danhSachSoatHanId = dsSoat.id;

      let soDongMoiTao = 0;
      for (const item of danhSachCanDuaVaoHomNay) {
        const daCoDong = await this.prisma.dongSoatHan.findFirst({
          where: {
            danh_sach_id: dsSoat.id,
            lo_hang_id: item.lo.id,
          },
        });
        if (!daCoDong) {
          await this.prisma.dongSoatHan.create({
            data: {
              danh_sach_id: dsSoat.id,
              hang_hoa_id: item.lo.hang_hoa_id,
              lo_hang_id: item.lo.id,
              han_su_dung: item.lo.han_su_dung,
              muc: item.mucSoat,
              sl_so_sach: item.lo.so_luong_ton,
              da_soat: false,
              tao_boi: 'SYSTEM',
            },
          });
          soDongMoiTao++;
        }
      }

      if (soDongMoiTao > 0) {
        await this.prisma.suKienOutbox.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            ten_su_kien: 'DanhSachSoatHanDaLap',
            noi_dung: {
              danhSachSoatHanId: dsSoat.id,
              ngay: today.toISOString(),
              soDongMoiTao,
            },
          },
        });
      }
    }

    const ketQua = {
      tongSoLoQuet: danhSachLo.length,
      soLoHetHan,
      soLoCanDate1,
      soLoCanDate2,
      danhSachSoatHanId,
      thoiGianQuet: new Date().toISOString(),
    };

    // Ghi lịch sử chạy job vào bảng lan_chay_job (SRS 4.3)
    await this.prisma.lanChayJob.create({
      data: {
        ten_job: 'quet-han-su-dung',
        bat_dau_luc: batDauLuc,
        ket_thuc_luc: new Date(),
        trang_thai: 'THANH_CONG',
        ket_qua: ketQua,
      },
    });

    return ketQua;
  }

  // ============================================================================
  // 8. ĐIỀU CHỈNH TỒN LÔ (HÀM NỘI BỘ CHO MODULE KIỂM KÊ / PHIẾU ĐIỀU CHỈNH)
  // ============================================================================
  /**
   * Điều chỉnh tồn kho của lô cụ thể (hoặc lô đầu tiên/KHONG_LO của mặt hàng khi kiểm kê nhanh)
   * Khóa dòng FOR UPDATE, cập nhật so_luong_ton, ghi bien_dong_ton loại DIEU_CHINH.
   */
  async dieuChinhTonLo(
    tx: any,
    chiNhanhId: string,
    input: DieuChinhTonLoInput,
  ): Promise<{
    loHangId: string;
    maLo: string;
    hanSuDung: Date | null;
    trangThaiLo: TrangThaiLo;
    tonTruoc: number;
    tonSau: number;
    giaVon: bigint;
    giaTriTruoc: bigint;
    giaTriSau: bigint;
  }> {
    const chenhLech = Number(input.chenhLech.toFixed(3));
    let loRow: any = null;

    if (input.loHangId) {
      const rows: any[] = await tx.$queryRaw`
        SELECT id, hang_hoa_id, ma_lo, so_luong_ton, gia_von, trang_thai, han_su_dung, muc_canh_bao_1, muc_canh_bao_2
        FROM lo_hang
        WHERE id = ${input.loHangId}::uuid
          AND chi_nhanh_id = ${chiNhanhId}::uuid
        FOR UPDATE;
      `;
      if (!rows || rows.length === 0) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Không tìm thấy lô hàng ${input.loHangId} để điều chỉnh tồn`,
        });
      }
      loRow = rows[0];
    } else {
      // Nếu không chỉ định lô (kiểm kê NHANH): chọn lô đầu tiên theo FEFO hoặc tạo lô KHONG_LO
      const rows: any[] = await tx.$queryRaw`
        SELECT id, hang_hoa_id, ma_lo, so_luong_ton, gia_von, trang_thai, han_su_dung, muc_canh_bao_1, muc_canh_bao_2
        FROM lo_hang
        WHERE chi_nhanh_id = ${chiNhanhId}::uuid
          AND hang_hoa_id = ${input.hangHoaId}::uuid
        ORDER BY han_su_dung ASC NULLS LAST, ngay_nhap ASC, id ASC
        LIMIT 1
        FOR UPDATE;
      `;
      if (rows && rows.length > 0) {
        loRow = rows[0];
      } else {
        const loMoi = await tx.loHang.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            hang_hoa_id: input.hangHoaId,
            ma_lo: 'KHONG_LO',
            so_luong_ton: 0,
            gia_von: BigInt(0),
            trang_thai: TrangThaiLo.CON_HAN,
            tao_boi: input.creatorName || 'SYSTEM',
          },
        });
        loRow = {
          id: loMoi.id,
          hang_hoa_id: loMoi.hang_hoa_id,
          ma_lo: loMoi.ma_lo,
          so_luong_ton: 0,
          gia_von: BigInt(0),
          trang_thai: loMoi.trang_thai,
          han_su_dung: null,
          muc_canh_bao_1: loMoi.muc_canh_bao_1 ?? 7,
          muc_canh_bao_2: loMoi.muc_canh_bao_2 ?? 15,
        };
      }
    }

    const tonTruoc = Number(loRow.so_luong_ton);
    const tonSau = Number((tonTruoc + chenhLech).toFixed(3));
    if (tonSau < 0) {
      throw new ConflictException({
        maLoi: 'KHONG_DU_TON',
        thongDiep: `Điều chỉnh làm tồn kho lô ${loRow.ma_lo} bị âm (${tonSau})`,
      });
    }

    // Đồng bộ lại trạng thái hạn sử dụng của lô (đặc biệt khi phục hồi lô cũ từ 0 -> > 0)
    const dauNgay = new Date();
    dauNgay.setHours(0, 0, 0, 0);
    let trangThaiMoi: TrangThaiLo = TrangThaiLo.CON_HAN;
    let soNgayConLai: number | null = null;

    if (loRow.han_su_dung) {
      const hsd = new Date(loRow.han_su_dung);
      hsd.setHours(0, 0, 0, 0);
      soNgayConLai = Math.ceil(
        (hsd.getTime() - dauNgay.getTime()) / (1000 * 60 * 60 * 24),
      );
      const muc1 = Number(loRow.muc_canh_bao_1 ?? 7);
      const muc2 = Number(loRow.muc_canh_bao_2 ?? 15);
      if (soNgayConLai < 0) {
        trangThaiMoi = TrangThaiLo.HET_HAN;
      } else if (tonSau > 0 && soNgayConLai <= muc1) {
        trangThaiMoi = TrangThaiLo.CAN_DATE_1;
      } else if (tonSau > 0 && soNgayConLai <= muc2) {
        trangThaiMoi = TrangThaiLo.CAN_DATE_2;
      } else {
        trangThaiMoi = TrangThaiLo.CON_HAN;
      }
    }

    await tx.loHang.update({
      where: { id: loRow.id },
      data: {
        so_luong_ton: tonSau,
        trang_thai: trangThaiMoi,
      },
    });

    await tx.bienDongTon.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        lo_hang_id: loRow.id,
        hang_hoa_id: loRow.hang_hoa_id,
        loai: LoaiBienDongTon.DIEU_CHINH,
        so_luong: chenhLech,
        ton_sau: tonSau,
        chung_tu_loai: input.chungTuLoai,
        chung_tu_id: input.chungTuId,
        tao_boi: input.creatorName || 'SYSTEM',
      },
    });

    // Nếu lô cũ vừa được phục hồi tồn (> 0) và đang cận hạn/hết hạn -> tự động phát sinh cảnh báo cận date FEFO
    const hangHoa = await tx.hangHoa.findUnique({
      where: { id: loRow.hang_hoa_id },
      select: { id: true, ten_hang: true, ma_hang: true, ton_toi_thieu: true },
    });

    if (
      tonSau > 0 &&
      (trangThaiMoi === TrangThaiLo.CAN_DATE_1 ||
        trangThaiMoi === TrangThaiLo.CAN_DATE_2 ||
        trangThaiMoi === TrangThaiLo.HET_HAN)
    ) {
      const loaiCb =
        trangThaiMoi === TrangThaiLo.HET_HAN
          ? LoaiCanhBao.HET_HAN
          : LoaiCanhBao.CAN_DATE;
      const daCoCb = await tx.canhBao.findFirst({
        where: {
          chi_nhanh_id: chiNhanhId,
          lo_hang_id: loRow.id,
          loai: loaiCb,
          da_xem: false,
        },
      });
      if (!daCoCb) {
        await tx.canhBao.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            loai: loaiCb,
            nhom_thong_bao: 'TON_KHO',
            muc_do_nghiem_trong:
              trangThaiMoi === TrangThaiLo.HET_HAN ||
              trangThaiMoi === TrangThaiLo.CAN_DATE_1
                ? 'KHAN_CAP'
                : 'CANH_BAO',
            muc_do: trangThaiMoi === TrangThaiLo.CAN_DATE_2 ? 2 : 1,
            tieu_de:
              trangThaiMoi === TrangThaiLo.HET_HAN
                ? `Lô ${loRow.ma_lo} đã quá hạn sau kiểm kê`
                : `Lô ${loRow.ma_lo} cận hạn cần ưu tiên bán FEFO`,
            noi_dung: `Lô ${loRow.ma_lo} của "${hangHoa?.ten_hang || ''}" hiện có tồn thực tế ${tonSau} (còn ${soNgayConLai ?? 0} ngày đến HSD). Cần ưu tiên xuất theo FEFO hoặc xả cận date.`,
            hang_hoa_id: loRow.hang_hoa_id,
            lo_hang_id: loRow.id,
            so_ngay_con_lai: soNgayConLai,
            ton_hien_tai: tonSau,
          },
        });
      }
    } else if (tonSau === 0) {
      // Nếu lô giảm về 0 thì đóng các cảnh báo cận date chưa đọc của lô đó
      await tx.canhBao.updateMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          lo_hang_id: loRow.id,
          loai: { in: [LoaiCanhBao.CAN_DATE, LoaiCanhBao.HET_HAN] },
          da_xem: false,
        },
        data: { da_xem: true },
      });
    }

    // Đồng bộ lại cảnh báo tồn thấp tổng sản phẩm
    if (hangHoa) {
      const cacLoKhaDung = await tx.loHang.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          hang_hoa_id: loRow.hang_hoa_id,
          trang_thai: { not: TrangThaiLo.HET_HAN },
          so_luong_ton: { gt: 0 },
          OR: [{ han_su_dung: null }, { han_su_dung: { gte: dauNgay } }],
        },
        select: { so_luong_ton: true },
      });
      const tongTonMoi = cacLoKhaDung.reduce(
        (acc: number, l: any) => acc + Number(l.so_luong_ton),
        0,
      );
      const tonToiThieu = Number(hangHoa.ton_toi_thieu ?? 0);
      if (tongTonMoi > tonToiThieu) {
        await tx.canhBao.updateMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            hang_hoa_id: loRow.hang_hoa_id,
            loai: LoaiCanhBao.TON_THAP,
            da_xem: false,
          },
          data: { da_xem: true },
        });
      } else if (tonToiThieu > 0 && tongTonMoi <= tonToiThieu) {
        const daCoCbThap = await tx.canhBao.findFirst({
          where: {
            chi_nhanh_id: chiNhanhId,
            hang_hoa_id: loRow.hang_hoa_id,
            loai: LoaiCanhBao.TON_THAP,
            da_xem: false,
          },
        });
        if (!daCoCbThap) {
          await tx.canhBao.create({
            data: {
              chi_nhanh_id: chiNhanhId,
              loai: LoaiCanhBao.TON_THAP,
              nhom_thong_bao: 'TON_KHO',
              muc_do_nghiem_trong: 'CANH_BAO',
              muc_do: 1,
              tieu_de: `Tồn kho thấp sau kiểm kê: ${hangHoa.ten_hang}`,
              noi_dung: `Sản phẩm "${hangHoa.ten_hang}" chỉ còn ${tongTonMoi} (định mức tối thiểu ${tonToiThieu}).`,
              hang_hoa_id: loRow.hang_hoa_id,
              ton_hien_tai: tongTonMoi,
              ton_toi_thieu: tonToiThieu,
              sl_de_xuat_mua: Math.max(0, 2 * tonToiThieu - tongTonMoi),
            },
          });
        }
      }
    }

    const giaVon = BigInt(loRow.gia_von ?? 0);
    const giaTriTruoc = BigInt(Math.round(tonTruoc * Number(giaVon)));
    const giaTriSau = BigInt(Math.round(tonSau * Number(giaVon)));

    return {
      loHangId: loRow.id,
      maLo: String(loRow.ma_lo || ''),
      hanSuDung: loRow.han_su_dung ? new Date(loRow.han_su_dung) : null,
      trangThaiLo: trangThaiMoi,
      tonTruoc,
      tonSau,
      giaVon,
      giaTriTruoc,
      giaTriSau,
    };
  }

  // ============================================================================
  // 9. PHIẾU HỦY HÀNG & HAO HỤT (FR-KHO-07)
  // ============================================================================
  /**
   * Lập phiếu hủy hàng trạng thái CHO_DUYET (FR-KHO-07)
   */
  async taoPhieuHuyHang(
    chiNhanhId: string,
    nguoiLapId: string,
    hoTenNguoiLap: string,
    dto: TaoPhieuHuyHangDto,
    idempotencyKey?: string,
  ) {
    if (idempotencyKey) {
      const daXuLy = await this.prisma.khoaChongTrung.findUnique({
        where: {
          khoa_pham_vi: {
            khoa: idempotencyKey,
            pham_vi: 'PHIEU_HUY_HANG',
          },
        },
      });
      if (daXuLy && daXuLy.ket_qua) {
        const phanHoiObj = daXuLy.ket_qua as any;
        if (phanHoiObj?.id) {
          return this.layChiTietPhieuHuyHang(chiNhanhId, phanHoiObj.id);
        }
        return daXuLy.ket_qua;
      }
    }

    return this.prisma.$transaction(async (tx) => {
      let chiPhiDuKien = BigInt(0);

      for (const dong of dto.dong) {
        const lo = await tx.loHang.findFirst({
          where: { id: dong.loHangId, chi_nhanh_id: chiNhanhId },
        });
        if (!lo) {
          throw new NotFoundException({
            maLoi: 'KHONG_TIM_THAY',
            thongDiep: `Không tìm thấy lô hàng ${dong.loHangId}`,
          });
        }
        if (Number(lo.so_luong_ton) < dong.soLuong) {
          throw new ConflictException({
            maLoi: 'KHONG_DU_TON',
            thongDiep: `Lô ${lo.ma_lo} chỉ còn tồn ${Number(lo.so_luong_ton)}, không đủ để hủy ${dong.soLuong}`,
          });
        }
        chiPhiDuKien += BigInt(
          Math.round(dong.soLuong * Number(lo.gia_von)),
        );
      }

      const maPhieu = `PHH-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const phieu = await tx.phieuHuyHang.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_phieu: maPhieu,
          ly_do: dto.lyDo || 'Hủy hàng lỗi / hết hạn',
          nguoi_lap_id: nguoiLapId,
          chi_phi_hao_hut: chiPhiDuKien,
          trang_thai: TrangThaiPhieu.CHO_DUYET,
          tao_boi: hoTenNguoiLap,
          chi_tiet_huy_hangs: {
            create: dto.dong.map((d) => ({
              lo_hang_id: d.loHangId,
              so_luong: d.soLuong,
              ly_do_chi_tiet: d.lyDoChiTiet,
              tao_boi: hoTenNguoiLap,
            })),
          },
        },
        include: {
          chi_tiet_huy_hangs: {
            include: {
              lo_hang: { include: { hang_hoa: true } },
            },
          },
        },
      });

      if (idempotencyKey) {
        await tx.khoaChongTrung.create({
          data: {
            khoa: idempotencyKey,
            pham_vi: 'PHIEU_HUY_HANG',
            ket_qua: { id: phieu.id, maPhieu: phieu.ma_phieu },
            het_han: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });
      }

      return phieu;
    });
  }

  async layDanhSachPhieuHuyHang(
    chiNhanhId: string,
    trangThai?: TrangThaiPhieu,
  ) {
    return this.prisma.phieuHuyHang.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        ...(trangThai ? { trang_thai: trangThai } : {}),
      },
      include: {
        nguoi_lap: { select: { id: true, ho_ten: true, ten_dang_nhap: true } },
        nguoi_xac_nhan: {
          select: { id: true, ho_ten: true, ten_dang_nhap: true },
        },
        chi_tiet_huy_hangs: {
          include: {
            lo_hang: {
              include: {
                hang_hoa: {
                  include: {
                    nhom_hang: {
                      select: { ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { thoi_gian: 'desc' },
    });
  }

  async layChiTietPhieuHuyHang(chiNhanhId: string, phieuId: string) {
    const phieu = await this.prisma.phieuHuyHang.findFirst({
      where: { id: phieuId, chi_nhanh_id: chiNhanhId },
      include: {
        nguoi_lap: { select: { id: true, ho_ten: true, ten_dang_nhap: true } },
        nguoi_xac_nhan: {
          select: { id: true, ho_ten: true, ten_dang_nhap: true },
        },
        chi_tiet_huy_hangs: {
          include: {
            lo_hang: {
              include: {
                hang_hoa: {
                  include: {
                    nhom_hang: {
                      select: { ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!phieu) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: `Không tìm thấy phiếu hủy hàng ${phieuId}`,
      });
    }
    return phieu;
  }

  /**
   * Quản lý xác nhận phiếu hủy hàng: trừ lô, ghi bien_dong_ton HUY, tính chi_phi_hao_hut = SUM(so_luong * gia_von),
   * ghi nhật ký giá trị trước và sau, đặt HOAN_TAT, phát sự kiện HuyHangXacNhan (FR-KHO-07).
   */
  async xacNhanPhieuHuyHang(
    chiNhanhId: string,
    phieuId: string,
    nguoiXacNhanId: string,
    hoTenNguoiXacNhan: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const phieu = await tx.phieuHuyHang.findFirst({
        where: { id: phieuId, chi_nhanh_id: chiNhanhId },
        include: {
          chi_tiet_huy_hangs: {
            include: { lo_hang: true },
          },
        },
      });

      if (!phieu) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Không tìm thấy phiếu hủy hàng ${phieuId}`,
        });
      }

      if (phieu.trang_thai !== TrangThaiPhieu.CHO_DUYET) {
        throw new ConflictException({
          maLoi: 'TRANG_THAI_KHONG_HOP_LE',
          thongDiep: `Phiếu hủy hàng đang ở trạng thái ${phieu.trang_thai}, chỉ có thể xác nhận khi CHO_DUYET`,
        });
      }

      let tongChiPhiHaoHut = BigInt(0);
      const chiTietTruocSau: any[] = [];

      for (const dong of phieu.chi_tiet_huy_hangs) {
        const soLuongHuy = Number(dong.so_luong);
        const tonTruoc = Number(dong.lo_hang.so_luong_ton);
        const ketQuaTru = await this.truKhoLoCuThe(tx, chiNhanhId, {
          loHangId: dong.lo_hang_id,
          hangHoaId: dong.lo_hang.hang_hoa_id,
          soLuongTru: soLuongHuy,
          loaiBienDong: LoaiBienDongTon.HUY,
          chungTuLoai: 'PHIEU_HUY_HANG',
          chungTuId: phieu.id,
          creatorName: hoTenNguoiXacNhan,
        });

        const chiPhiDong = BigInt(
          Math.round(soLuongHuy * Number(ketQuaTru.giaVon)),
        );
        tongChiPhiHaoHut += chiPhiDong;

        chiTietTruocSau.push({
          loHangId: dong.lo_hang_id,
          maLo: dong.lo_hang.ma_lo,
          soLuongHuy,
          tonTruoc,
          tonSau: ketQuaTru.tonSau,
          giaVon: Number(ketQuaTru.giaVon),
          chiPhiDong: Number(chiPhiDong),
        });
      }

      const phieuCapNhat = await tx.phieuHuyHang.update({
        where: { id: phieu.id },
        data: {
          trang_thai: TrangThaiPhieu.HOAN_TAT,
          nguoi_xac_nhan_id: nguoiXacNhanId,
          chi_phi_hao_hut: tongChiPhiHaoHut,
        },
        include: {
          chi_tiet_huy_hangs: {
            include: { lo_hang: { include: { hang_hoa: true } } },
          },
        },
      });

      await tx.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: nguoiXacNhanId,
          hanh_dong: 'XAC_NHAN_PHIEU_HUY_HANG',
          doi_tuong: 'PHIEU_HUY_HANG',
          doi_tuong_id: phieu.id,
          gia_tri_truoc: {
            trangThai: phieu.trang_thai,
            chiTiet: chiTietTruocSau.map((c) => ({
              loHangId: c.loHangId,
              tonTruoc: c.tonTruoc,
            })),
          },
          gia_tri_sau: {
            trangThai: TrangThaiPhieu.HOAN_TAT,
            chiPhiHaoHut: Number(tongChiPhiHaoHut),
            chiTiet: chiTietTruocSau.map((c) => ({
              loHangId: c.loHangId,
              tonSau: c.tonSau,
              chiPhiDong: c.chiPhiDong,
            })),
          },
        },
      });

      await tx.suKienOutbox.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ten_su_kien: 'HuyHangXacNhan',
          noi_dung: {
            phieuHuyHangId: phieu.id,
            maPhieu: phieu.ma_phieu,
            chiPhiHaoHut: Number(tongChiPhiHaoHut),
            nguoiXacNhanId,
          },
        },
      });

      return phieuCapNhat;
    });
  }

  /**
   * Hủy phiếu hủy hàng (DA_HUY) chỉ khi còn ở trạng thái CHO_DUYET (FR-KHO-07)
   */
  async huyPhieuHuyHang(
    chiNhanhId: string,
    phieuId: string,
    nguoiThucHienId: string,
  ) {
    const phieu = await this.prisma.phieuHuyHang.findFirst({
      where: { id: phieuId, chi_nhanh_id: chiNhanhId },
    });

    if (!phieu) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: `Không tìm thấy phiếu hủy hàng ${phieuId}`,
      });
    }

    if (phieu.trang_thai !== TrangThaiPhieu.CHO_DUYET) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: `Chỉ được hủy phiếu khi đang CHO_DUYET (trạng thái hiện tại: ${phieu.trang_thai})`,
      });
    }

    return this.prisma.phieuHuyHang.update({
      where: { id: phieu.id },
      data: {
        trang_thai: TrangThaiPhieu.DA_HUY,
      },
    });
  }

  /**
   * Đính ảnh hàng lỗi vào phiếu hủy hàng (POST /phieu-huy-hang/:id/anh)
   */
  async dinhAnhHangLoi(
    chiNhanhId: string,
    phieuId: string,
    hoTenNguoiTao: string,
    dto: DinhAnhHangLoiDto,
  ) {
    const phieu = await this.prisma.phieuHuyHang.findFirst({
      where: { id: phieuId, chi_nhanh_id: chiNhanhId },
    });
    if (!phieu) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: `Không tìm thấy phiếu hủy hàng ${phieuId}`,
      });
    }

    const anh = await this.prisma.anhHangLoi.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        duong_dan: dto.duongDan,
        ket_luan: dto.ketLuan || `Ảnh đính kèm phiếu hủy ${phieu.ma_phieu}`,
        do_tin_cay: dto.doTinCay ?? null,
        tao_boi: hoTenNguoiTao,
      },
    });

    return {
      phieuHuyHangId: phieu.id,
      anhHangLoi: anh,
    };
  }

  // ============================================================================
  // 10. SOÁT HẠN TRÊN KỆ (QT-13, FR-KHO-08)
  // ============================================================================
  /**
   * Lấy danh sách soát hạn trên kệ của ngày hôm nay (GET /soat-han/hom-nay)
   */
  async layDanhSachSoatHanHomNay(chiNhanhId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let danhSach = await this.prisma.danhSachSoatHan.findUnique({
      where: {
        chi_nhanh_id_ngay: {
          chi_nhanh_id: chiNhanhId,
          ngay: today,
        },
      },
      include: {
        dong_soat_hans: {
          include: {
            hang_hoa: true,
            lo_hang: true,
            phieu_huy: true,
            phieu_dieu_chinhs: true,
          },
          orderBy: [{ da_soat: 'asc' }, { han_su_dung: 'asc' }],
        },
      },
    });

    // Nếu hôm nay chưa chạy job quét hạn thì tự chạy để đảm bảo luôn có danh sách mới nhất
    if (!danhSach) {
      await this.jobQuetHanSuDung(chiNhanhId);
      danhSach = await this.prisma.danhSachSoatHan.findUnique({
        where: {
          chi_nhanh_id_ngay: {
            chi_nhanh_id: chiNhanhId,
            ngay: today,
          },
        },
        include: {
          dong_soat_hans: {
            include: {
              hang_hoa: true,
              lo_hang: true,
              phieu_huy: true,
              phieu_dieu_chinhs: true,
            },
            orderBy: [{ da_soat: 'asc' }, { han_su_dung: 'asc' }],
          },
        },
      });
    }

    return (
      danhSach || {
        id: null,
        chi_nhanh_id: chiNhanhId,
        ngay: today,
        trang_thai: 'HOAN_TAT',
        dong_soat_hans: [],
      }
    );
  }

  /**
   * Ghi nhận kết quả soát 1 dòng trên kệ (POST /soat-han/dong/:id/ghi-nhan) — QT-13 bước 2 & 3
   * - Idempotent theo id dòng: nếu đã da_soat = true thì trả kết quả hiện có.
   * - Nếu slDaGo > 0: tự động tạo PhieuHuyHang (CHO_DUYET, ly_do_chi_tiet = HET_HAN).
   * - Nếu slConLaiThucTe != sl_so_sach - slDaGo: bắt buộc có lý do (422 THIEU_LY_DO), tự động tạo PhieuDieuChinh (CHO_DUYET).
   */
  async ghiNhanDongSoatHan(
    chiNhanhId: string,
    dongHoacLoId: string,
    nguoiSoatId: string,
    hoTenNguoiSoat: string,
    dto: GhiNhanDongSoatHanDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      let dong = await tx.dongSoatHan.findUnique({
        where: { id: dongHoacLoId },
        include: {
          danh_sach: true,
          lo_hang: true,
          hang_hoa: true,
          phieu_huy: true,
          phieu_dieu_chinhs: true,
        },
      });

      // QT-13 bước 3: Dòng gửi theo lo_hang_id vẫn được nhận nếu lô nằm trong danh sách soát của ngày
      if (!dong) {
        dong = await tx.dongSoatHan.findFirst({
          where: {
            lo_hang_id: dongHoacLoId,
            danh_sach: {
              chi_nhanh_id: chiNhanhId,
              ngay: today,
            },
          },
          include: {
            danh_sach: true,
            lo_hang: true,
            hang_hoa: true,
            phieu_huy: true,
            phieu_dieu_chinhs: true,
          },
        });
      }

      if (!dong || dong.danh_sach.chi_nhanh_id !== chiNhanhId) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Không tìm thấy dòng soát hạn ${dongHoacLoId}`,
        });
      }

      // Idempotent theo id dòng (QT-13 bước 2)
      if (dong.da_soat) {
        return dong;
      }

      const slSoSach = Number(dong.sl_so_sach);
      const slDaGo = Number(dto.slDaGo.toFixed(3));
      const slConLaiThucTe = Number(dto.slConLaiThucTe.toFixed(3));
      const slDuKienConLai = Number((slSoSach - slDaGo).toFixed(3));
      const chenhLech = Number((slConLaiThucTe - slDuKienConLai).toFixed(3));

      const lyDoGhiNhan = (dto.lyDo || dto.ghiChu || '').trim();
      if (Math.abs(chenhLech) >= 0.001 && !lyDoGhiNhan) {
        throw new UnprocessableEntityException({
          maLoi: 'THIEU_LY_DO',
          thongDiep: `Số lượng còn lại thực tế (${slConLaiThucTe}) lệch với dự kiến (${slDuKienConLai}), bắt buộc nhập lý do/ghi chú để tạo phiếu điều chỉnh`,
        });
      }

      let phieuHuyId: string | null = null;
      let phieuDieuChinhId: string | null = null;

      // 1. Nếu có gỡ hàng khỏi kệ (slDaGo > 0) -> Tạo PhieuHuyHang CHO_DUYET, lý do HET_HAN (UR-TK-21)
      if (slDaGo > 0) {
        const maPhieuHuy = `PHH-SH-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const chiPhiDuKien = BigInt(
          Math.round(slDaGo * Number(dong.lo_hang.gia_von)),
        );
        const phieuHuy = await tx.phieuHuyHang.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            ma_phieu: maPhieuHuy,
            ly_do:
              lyDoGhiNhan ||
              `Gỡ kệ hàng hết hạn/cận date từ danh sách soát hạn (Lô ${dong.lo_hang.ma_lo})`,
            nguoi_lap_id: nguoiSoatId,
            chi_phi_hao_hut: chiPhiDuKien,
            trang_thai: TrangThaiPhieu.CHO_DUYET,
            tao_boi: hoTenNguoiSoat,
            chi_tiet_huy_hangs: {
              create: [
                {
                  lo_hang_id: dong.lo_hang_id,
                  so_luong: slDaGo,
                  ly_do_chi_tiet: LyDoChiTietHuyHang.HET_HAN,
                  tao_boi: hoTenNguoiSoat,
                },
              ],
            },
          },
        });
        phieuHuyId = phieuHuy.id;
      }

      // 2. Nếu số lượng còn lại thực tế khác với (sl_so_sach - slDaGo) -> Tạo PhieuDieuChinh CHO_DUYET
      if (Math.abs(chenhLech) >= 0.001) {
        const maPhieuDC = `PDC-SH-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const giaVon = Number(dong.lo_hang.gia_von);
        const giaTriTruoc = BigInt(Math.round(slDuKienConLai * giaVon));
        const giaTriSau = BigInt(Math.round(slConLaiThucTe * giaVon));

        const phieuDC = await tx.phieuDieuChinh.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            ma_phieu: maPhieuDC,
            dong_soat_han_id: dong.id,
            ly_do: lyDoGhiNhan,
            gia_tri_truoc: giaTriTruoc,
            gia_tri_sau: giaTriSau,
            nguoi_lap_id: nguoiSoatId,
            trang_thai: TrangThaiPhieu.CHO_DUYET,
            tao_boi: hoTenNguoiSoat,
            chi_tiet_dieu_chinhs: {
              create: [
                {
                  hang_hoa_id: dong.hang_hoa_id,
                  lo_hang_id: dong.lo_hang_id,
                  chenh_lech: chenhLech,
                  tao_boi: hoTenNguoiSoat,
                },
              ],
            },
          },
        });
        phieuDieuChinhId = phieuDC.id;
      }

      const dongCapNhat = await tx.dongSoatHan.update({
        where: { id: dong.id },
        data: {
          da_soat: true,
          sl_thuc_te_da_go: slDaGo,
          nguoi_soat_id: nguoiSoatId,
          soat_luc: new Date(),
          phieu_huy_id: phieuHuyId,
          phieu_dieu_chinh_id: phieuDieuChinhId,
        },
        include: {
          hang_hoa: true,
          lo_hang: true,
          phieu_huy: true,
          phieu_dieu_chinhs: true,
        },
      });

      // Cập nhật trạng thái danh sách soát hạn
      const soDongChuaSoat = await tx.dongSoatHan.count({
        where: {
          danh_sach_id: dong.danh_sach_id,
          da_soat: false,
        },
      });

      await tx.danhSachSoatHan.update({
        where: { id: dong.danh_sach_id },
        data: {
          trang_thai: soDongChuaSoat === 0 ? 'HOAN_TAT' : 'DANG_SOAT',
        },
      });

      return dongCapNhat;
    });
  }

  /**
   * Hoàn tất danh sách soát hạn (POST /soat-han/:id/hoan-tat) — QT-13 bước 4
   * Nếu mọi dòng da_soat = true thì chuyển HOAN_TAT; nếu còn dòng chưa soát thì giữ DANG_SOAT để chuyển sang ngày kế tiếp.
   */
  async hoanTatDanhSachSoatHan(chiNhanhId: string, danhSachId: string) {
    const danhSach = await this.prisma.danhSachSoatHan.findFirst({
      where: { id: danhSachId, chi_nhanh_id: chiNhanhId },
      include: { dong_soat_hans: true },
    });

    if (!danhSach) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: `Không tìm thấy danh sách soát hạn ${danhSachId}`,
      });
    }

    const soDongChuaSoat = danhSach.dong_soat_hans.filter(
      (d) => !d.da_soat,
    ).length;
    const trangThaiMoi = soDongChuaSoat === 0 ? 'HOAN_TAT' : 'DANG_SOAT';

    const capNhat = await this.prisma.danhSachSoatHan.update({
      where: { id: danhSach.id },
      data: { trang_thai: trangThaiMoi },
      include: {
        dong_soat_hans: {
          include: {
            hang_hoa: true,
            lo_hang: true,
            phieu_huy: true,
            phieu_dieu_chinhs: true,
          },
        },
      },
    });

    return {
      ...capNhat,
      soDongChuaSoat,
      hoanTatToanBo: soDongChuaSoat === 0,
    };
  }
}
