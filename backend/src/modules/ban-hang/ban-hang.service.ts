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
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import {
  TaoHoaDonDto,
  TaoPhieuDoiTraDto,
  HuyHoaDonDto,
  GhiSuKienPosDto,
} from './dto/ban-hang.dto';
import {
  tinhTienHoaDon,
  tinhKhuyenMaiDongTotNhat,
  chonKhuyenMaiHoaDonTotNhat,
  DongHangInput,
  KhuyenMaiApDung,
  GiamGiaTayInput,
  lamTronNuaLen,
} from '@sieuthi/shared';
import {
  TrangThaiCa,
  TrangThaiHoaDon,
  PhuongThucTT,
  TrangThaiQR,
  LoaiKhuyenMai,
  LoaiBienDongDiem,
  LoaiBienDongTon,
  LoaiCanhBao,
  NhomThongBao,
  MucDoNghiemTrong,
  TrangThaiLo,
  TrangThaiPhieu,
  LyDoChiTietHuyHang,
} from '@prisma/client';

@Injectable()
export class BanHangService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly khoService: KhoService,
    private readonly realtimeGateway: RealtimeGateway,
  ) { }

  /**
   * FR-DM-08: Bản chụp tăng dần danh mục, đơn vị, khuyến mãi hiệu lực và cấu hình cho máy POS (Dexie cache)
   */
  async layDanhMucPos(chiNhanhId: string, capNhatSau?: string) {
    const capNhatDen = new Date();
    const mocThoiGian = capNhatSau ? new Date(capNhatSau) : null;

    const dieuKienCapNhat =
      mocThoiGian && !Number.isNaN(mocThoiGian.getTime())
        ? { cap_nhat_luc: { gt: mocThoiGian } }
        : {};

    const [hangHoas, donVis, khuyenMais, cauHinhs, mucVouchers, tonTheoHangRows, tatCaCombos] =
      await Promise.all([
        this.prisma.hangHoa.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            da_xoa_vinh_vien_luc: null,
            ...dieuKienCapNhat,
          },
          include: {
            nhom_hang: {
              select: {
                id: true,
                ma_nhom: true,
                ten_nhom: true,
                hinh_anh_mac_dinh: true,
                trang_thai: true,
                da_xoa_luc: true,
              },
            },
            combo_root: { include: { chi_tiet_combos: true } },
          },
          orderBy: { ma_hang: 'asc' },
        }),
        this.prisma.donViQuyDoi.findMany({
          where: {
            hang_hoa: { chi_nhanh_id: chiNhanhId, da_xoa_vinh_vien_luc: null },
            da_xoa_vinh_vien_luc: null,
            ...dieuKienCapNhat,
          },
          orderBy: { ma_vach: 'asc' },
        }),
        this.prisma.khuyenMai.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            ngay_kt: { gte: capNhatDen },
            ...dieuKienCapNhat,
          },
        }),
        this.prisma.cauHinh.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            ...dieuKienCapNhat,
          },
        }),
        this.prisma.mucVoucher.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            ...dieuKienCapNhat,
          },
          orderBy: { so_diem_can: 'asc' },
        }),
        this.prisma.$queryRaw<Array<{ hang_hoa_id: string; ton_kha_dung: unknown }>>`
          SELECT l.hang_hoa_id,
                 GREATEST(
                   0,
                   COALESCE(SUM(l.so_luong_ton), 0) - COALESCE((
                     SELECT SUM(ct.so_luong_quy_doi)
                     FROM chi_tiet_don_hang_online ct
                     JOIN don_hang_online dho ON dho.id = ct.don_hang_online_id
                     WHERE ct.chi_nhanh_id = ${chiNhanhId}::uuid
                       AND ct.hang_hoa_id = l.hang_hoa_id
                       AND dho.trang_thai IN ('CHO_XAC_NHAN', 'DANG_CHUAN_BI', 'DANG_GIAO')
                   ), 0)
                 ) AS ton_kha_dung
          FROM lo_hang l
          WHERE l.chi_nhanh_id = ${chiNhanhId}::uuid
            AND l.trang_thai != 'HET_HAN'
            AND l.so_luong_ton > 0
            AND (l.han_su_dung IS NULL OR l.han_su_dung >= CURRENT_DATE)
          GROUP BY l.hang_hoa_id;
        `,
        this.prisma.combo.findMany({
          where: { hang_hoa: { chi_nhanh_id: chiNhanhId } },
          include: { chi_tiet_combos: true },
        }),
      ]);

    const tonDonLeMap = new Map<string, number>();
    for (const r of tonTheoHangRows) {
      tonDonLeMap.set(r.hang_hoa_id, Number(Number(r.ton_kha_dung || 0).toFixed(3)));
    }

    const tonKhoMap: Record<string, number> = {};
    const tatCaSpId = await this.prisma.hangHoa.findMany({
      where: { chi_nhanh_id: chiNhanhId, da_xoa_vinh_vien_luc: null },
      select: { id: true, loai_hang: true },
    });
    const comboTheoHangId = new Map(tatCaCombos.map((c) => [c.hang_hoa_id, c]));
    for (const sp of tatCaSpId) {
      if (sp.loai_hang === 'DICH_VU') continue;
      if (sp.loai_hang === 'COMBO') {
        const cb = comboTheoHangId.get(sp.id);
        if (cb && cb.chi_tiet_combos.length > 0) {
          let minBo = Infinity;
          for (const tp of cb.chi_tiet_combos) {
            const canTp = Number(tp.so_luong);
            const coTp = tonDonLeMap.get(tp.hang_hoa_id) ?? 0;
            if (canTp > 0) minBo = Math.min(minBo, Math.floor(coTp / canTp));
          }
          tonKhoMap[sp.id] = Number.isFinite(minBo) ? Math.max(0, minBo) : 0;
        } else {
          tonKhoMap[sp.id] = tonDonLeMap.get(sp.id) ?? 0;
        }
      } else {
        tonKhoMap[sp.id] = tonDonLeMap.get(sp.id) ?? 0;
      }
    }

    return {
      capNhatDen: capNhatDen.toISOString(),
      tonKhoMap,
      hangHoa: hangHoas.map((h) => {
        const nhomNgungBan = Boolean(
          h.nhom_hang &&
          (h.nhom_hang.da_xoa_luc !== null ||
            (h.nhom_hang as any).trang_thai === 'NGUNG_BAN'),
        );
        const daXoaMem = h.da_xoa_luc !== null;
        const trangThaiHieuLuc =
          daXoaMem || h.trang_thai !== 'DANG_BAN' || nhomNgungBan
            ? 'NGUNG_BAN'
            : 'DANG_BAN';
        const tonKhaDung =
          h.loai_hang === 'DICH_VU' ? null : (tonKhoMap[h.id] ?? 0);
        return {
          id: h.id,
          maHang: h.ma_hang,
          tenHang: h.ten_hang,
          tenKhongDau: h.ten_khong_dau,
          maVach: h.ma_vach,
          hinhAnh: h.hinh_anh ?? null,
          loaiHang: h.loai_hang,
          donViCoSo: h.don_vi_co_so,
          nhomHangId: h.nhom_hang_id,
          maNhom: h.nhom_hang?.ma_nhom || '',
          tenNhom: h.nhom_hang?.ten_nhom || '',
          hinhAnhMacDinhNhom: h.nhom_hang?.hinh_anh_mac_dinh ?? null,
          trangThai: trangThaiHieuLuc,
          trangThaiSanPham: h.trang_thai,
          trangThaiNhom: nhomNgungBan ? 'NGUNG_BAN' : 'DANG_BAN',
          daXoa: trangThaiHieuLuc !== 'DANG_BAN',
          daXoaMem,
          tonKhaDung,
          giaCombo: h.combo_root ? Number(h.combo_root.gia_combo) : null,
          capNhatLuc: h.cap_nhat_luc.toISOString(),
        };
      }),
      donVi: donVis.map((dv) => ({
        id: dv.id,
        hangHoaId: dv.hang_hoa_id,
        maDV: dv.ma_dv,
        tenDV: dv.ten_dv,
        heSoQuyDoi: Number(dv.he_so_quy_doi),
        maVach: dv.ma_vach,
        giaBan: Number(dv.gia_ban),
        laCoSo: dv.la_co_so,
        capNhatLuc: dv.cap_nhat_luc.toISOString(),
      })),
      khuyenMai: khuyenMais.map((km) => ({
        id: km.id,
        maKm: km.ma_km,
        tenKm: km.ten_km,
        loai: km.loai,
        donViGiam: km.don_vi_giam,
        mucGiam: Number(km.muc_giam),
        mucGiamToiDa: km.muc_giam_toi_da !== null ? Number(km.muc_giam_toi_da) : null,
        loaiDieuKien: km.loai_dieu_kien,
        giaTriDonToiThieu: Number(km.gia_tri_don_toi_thieu),
        ngayBd: km.ngay_bd.toISOString(),
        ngayKt: km.ngay_kt.toISOString(),
        apDungTheoLo: km.ap_dung_theo_lo,
        nhomHangId: km.nhom_hang_id,
        hangHoaId: km.hang_hoa_id,
        loHangId: km.lo_hang_id,
        trangThai: km.trang_thai,
        daXoa: km.da_xoa_luc !== null || km.trang_thai !== 'HIEU_LUC',
      })),
      cauHinh: cauHinhs.map((ch) => ({
        nhom: ch.nhom,
        tenThamSo: ch.ten_tham_so,
        giaTri: ch.gia_tri,
        kieu: ch.kieu,
      })),
      mucVoucher: mucVouchers.map((mv) => ({
        id: mv.id,
        maMuc: mv.ma_muc,
        soDiemCan: mv.so_diem_can,
        soTienGiam: Number(mv.so_tien_giam),
        kichHoat: mv.kich_hoat,
      })),
    };
  }

  /**
   * Lớp 2 (Pre-check): Kiểm tra toàn diện giỏ hàng TRƯỚC KHI mở thanh toán Tiền mặt hoặc sinh mã QR SePay.
   * Kiểm tra: giỏ không rỗng, SL > 0, ca hợp lệ, sản phẩm/danh mục đang bán, tồn FEFO còn hạn (gộp mọi UOM + COMBO) và khuyến mãi hợp lệ.
   */
  async kiemTraTruocThanhToan(
    chiNhanhId: string,
    _nguoiBanId: string,
    dto: {
      caId: string;
      maMay: string;
      dong: Array<{
        dongId?: string;
        hangHoaId: string;
        donViId: string;
        soLuong: number;
        donGia: number;
        khuyenMaiId?: string;
      }>;
      khuyenMaiHoaDonId?: string;
    },
  ) {
    if (!dto.dong || dto.dong.length === 0) {
      throw new BadRequestException({
        maLoi: 'GIO_HANG_TRONG',
        thongDiep: 'Giỏ hàng đang trống, không thể thanh toán',
        danhSachLoi: ['Giỏ hàng đang trống'],
      });
    }

    const danhSachLoi: string[] = [];
    let coLoiThieuTon = false;

    // 1. Kiểm tra ca làm việc
    const ca = await this.prisma.caLamViec.findFirst({
      where: { id: dto.caId, chi_nhanh_id: chiNhanhId, da_xoa_luc: null },
    });
    if (
      !ca ||
      (ca.trang_thai !== TrangThaiCa.DANG_MO && ca.trang_thai !== TrangThaiCa.CHO_XAC_NHAN)
    ) {
      throw new ConflictException({
        maLoi: 'CHUA_MO_CA',
        thongDiep: 'Nhân viên chưa mở ca hoặc ca làm việc đã đóng',
        danhSachLoi: ['Ca làm việc không hợp lệ hoặc đã đóng'],
      });
    }

    // 2. Gom nhu cầu tồn kho theo đơn vị cơ sở (gộp tất cả UOM và thành phần COMBO)
    const canXuatTheoHang = new Map<
      string,
      { tenHang: string; donViCoSo: string; tongCoSo: number }
    >();
    let tongTamTinh = 0;
    const hienTai = new Date();
    const kmIdCanKiem = new Set<string>();
    if (dto.khuyenMaiHoaDonId) kmIdCanKiem.add(dto.khuyenMaiHoaDonId);

    for (let i = 0; i < dto.dong.length; i++) {
      const dong = dto.dong[i];
      if (!Number.isFinite(dong.soLuong) || dong.soLuong <= 0) {
        danhSachLoi.push(`Dòng thứ ${i + 1}: Số lượng phải lớn hơn 0`);
        continue;
      }
      if (!Number.isFinite(dong.donGia) || dong.donGia < 0) {
        danhSachLoi.push(`Dòng thứ ${i + 1}: Đơn giá không hợp lệ`);
        continue;
      }
      if (dong.khuyenMaiId) kmIdCanKiem.add(dong.khuyenMaiId);

      const [hangHoa, donVi] = await Promise.all([
        this.prisma.hangHoa.findFirst({
          where: { id: dong.hangHoaId, chi_nhanh_id: chiNhanhId },
          include: {
            nhom_hang: true,
            combo_root: {
              include: {
                chi_tiet_combos: {
                  include: { hang_hoa: true },
                },
              },
            },
          },
        }),
        this.prisma.donViQuyDoi.findFirst({
          where: {
            id: dong.donViId,
            hang_hoa_id: dong.hangHoaId,
            da_xoa_vinh_vien_luc: null,
          },
        }),
      ]);

      if (!hangHoa || !donVi) {
        danhSachLoi.push(`Dòng thứ ${i + 1}: Sản phẩm hoặc đơn vị tính không tồn tại`);
        continue;
      }

      if (
        hangHoa.da_xoa_luc !== null ||
        hangHoa.da_xoa_vinh_vien_luc !== null ||
        hangHoa.trang_thai !== 'DANG_BAN'
      ) {
        danhSachLoi.push(`Sản phẩm "${hangHoa.ten_hang}" đã ngừng bán hoặc bị xóa`);
        continue;
      }

      if (
        hangHoa.nhom_hang &&
        (hangHoa.nhom_hang.da_xoa_luc !== null ||
          (hangHoa.nhom_hang as any).trang_thai === 'NGUNG_BAN')
      ) {
        danhSachLoi.push(
          `Danh mục "${hangHoa.nhom_hang.ten_nhom}" của "${hangHoa.ten_hang}" đã ngừng bán`,
        );
        continue;
      }

      const giaNiemYet =
        hangHoa.loai_hang === 'COMBO' && hangHoa.combo_root
          ? Number(hangHoa.combo_root.gia_combo)
          : Number(donVi.gia_ban);
      tongTamTinh += Math.round(dong.soLuong * giaNiemYet);

      if (hangHoa.loai_hang === 'DICH_VU') continue;

      const heSo = Number(donVi.he_so_quy_doi);
      const slCoSo = Number((dong.soLuong * heSo).toFixed(3));

      if (
        hangHoa.loai_hang === 'COMBO' &&
        hangHoa.combo_root &&
        hangHoa.combo_root.chi_tiet_combos.length > 0
      ) {
        for (const tp of hangHoa.combo_root.chi_tiet_combos) {
          const slTp = Number((slCoSo * Number(tp.so_luong)).toFixed(3));
          const cur = canXuatTheoHang.get(tp.hang_hoa_id);
          canXuatTheoHang.set(tp.hang_hoa_id, {
            tenHang: tp.hang_hoa.ten_hang,
            donViCoSo: tp.hang_hoa.don_vi_co_so,
            tongCoSo: Number(((cur?.tongCoSo ?? 0) + slTp).toFixed(3)),
          });
        }
      } else {
        const cur = canXuatTheoHang.get(hangHoa.id);
        canXuatTheoHang.set(hangHoa.id, {
          tenHang: hangHoa.ten_hang,
          donViCoSo: hangHoa.don_vi_co_so,
          tongCoSo: Number(((cur?.tongCoSo ?? 0) + slCoSo).toFixed(3)),
        });
      }
    }

    // 3. Kiểm tra tồn kho FEFO khả dụng còn hạn sử dụng cho toàn bộ mặt hàng trong giỏ
    const tonKhoCapNhat: Record<string, number> = {};
    if (canXuatTheoHang.size > 0) {
      const dsHangId = Array.from(canXuatTheoHang.keys());
      for (const hhId of dsHangId) {
        const rows = await this.prisma.$queryRaw<Array<{ ton_kha_dung: unknown }>>`
          SELECT GREATEST(
            0,
            COALESCE((
              SELECT SUM(so_luong_ton)
              FROM lo_hang
              WHERE chi_nhanh_id = ${chiNhanhId}::uuid
                AND hang_hoa_id = ${hhId}::uuid
                AND trang_thai != 'HET_HAN'
                AND so_luong_ton > 0
                AND (han_su_dung IS NULL OR han_su_dung >= CURRENT_DATE)
            ), 0) - COALESCE((
              SELECT SUM(ct.so_luong_quy_doi)
              FROM chi_tiet_don_hang_online ct
              JOIN don_hang_online dho ON dho.id = ct.don_hang_online_id
              WHERE ct.chi_nhanh_id = ${chiNhanhId}::uuid
                AND ct.hang_hoa_id = ${hhId}::uuid
                AND dho.trang_thai IN ('CHO_XAC_NHAN', 'DANG_CHUAN_BI', 'DANG_GIAO')
            ), 0)
          ) AS ton_kha_dung;
        `;
        const tonKhaDung = Number(Number(rows[0]?.ton_kha_dung || 0).toFixed(3));
        tonKhoCapNhat[hhId] = tonKhaDung;
        const yeuCau = canXuatTheoHang.get(hhId)!;
        if (tonKhaDung < yeuCau.tongCoSo) {
          coLoiThieuTon = true;
          danhSachLoi.push(
            tonKhaDung <= 0
              ? `Sản phẩm "${yeuCau.tenHang}" đã hết hàng trong kho`
              : `Sản phẩm "${yeuCau.tenHang}" không đủ tồn kho: cần ${yeuCau.tongCoSo} ${yeuCau.donViCoSo}, kho chỉ còn ${tonKhaDung} ${yeuCau.donViCoSo}`,
          );
        }
      }
    }

    // 4. Kiểm tra hiệu lực & điều kiện đơn tối thiểu của các Khuyến mãi đang áp dụng
    if (kmIdCanKiem.size > 0) {
      const dsKm = await this.prisma.khuyenMai.findMany({
        where: {
          id: { in: Array.from(kmIdCanKiem) },
          chi_nhanh_id: chiNhanhId,
        },
      });
      const mapKm = new Map(dsKm.map((k) => [k.id, k]));

      for (const kmId of kmIdCanKiem) {
        const km = mapKm.get(kmId);
        if (!km || km.da_xoa_luc !== null || km.da_xoa_vinh_vien_luc !== null) {
          danhSachLoi.push('Khuyến mãi đang áp dụng không tồn tại hoặc đã bị xóa');
          continue;
        }
        if (km.trang_thai !== 'HIEU_LUC') {
          danhSachLoi.push(`Khuyến mãi "${km.ten_km}" đã tạm dừng hoặc ngừng áp dụng`);
          continue;
        }
        const kt = new Date(km.ngay_kt);
        if (
          kt.getHours() === 0 &&
          kt.getMinutes() === 0 &&
          kt.getSeconds() === 0 &&
          kt.getMilliseconds() === 0
        ) {
          kt.setHours(23, 59, 59, 999);
        }
        if (km.ngay_bd.getTime() > hienTai.getTime() || kt.getTime() < hienTai.getTime()) {
          danhSachLoi.push(`Khuyến mãi "${km.ten_km}" đã hết hạn hoặc chưa tới ngày áp dụng`);
          continue;
        }
        if (
          km.loai_dieu_kien === 'DON_TOI_THIEU' &&
          tongTamTinh < Number(km.gia_tri_don_toi_thieu)
        ) {
          danhSachLoi.push(
            `Khuyến mãi "${km.ten_km}" yêu cầu đơn tối thiểu ${Number(km.gia_tri_don_toi_thieu).toLocaleString('vi-VN')} đ (hiện tại ${tongTamTinh.toLocaleString('vi-VN')} đ)`,
          );
        }
      }
    }

    if (danhSachLoi.length > 0) {
      if (coLoiThieuTon) {
        throw new ConflictException({
          maLoi: 'KHONG_DU_TON',
          thongDiep: danhSachLoi.join('; '),
          danhSachLoi,
          tonKhoCapNhat,
        });
      }
      throw new BadRequestException({
        maLoi: 'DIEU_KIEN_THANH_TOAN_KHONG_HOP_LE',
        thongDiep: danhSachLoi.join('; '),
        danhSachLoi,
        tonKhoCapNhat,
      });
    }

    return {
      hopLe: true,
      tonKhoCapNhat,
    };
  }

  /**
   * FR-BH-02: Chốt hóa đơn bán hàng (Transaction đồng bộ: kiểm ca, trừ kho FEFO, kiểm giá vốn, giảm giá tay CQ-02, tích/đổi điểm D05)
   */
  async taoHoaDon(
    chiNhanhId: string,
    nguoiBanId: string,
    vaiTro: string,
    nguoiDuyetId: string | undefined,
    idempotencyKey: string | undefined,
    dto: TaoHoaDonDto,
  ) {
    const khoaChongTrung = (idempotencyKey || dto.id || '').trim();
    if (!khoaChongTrung) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Thiếu Idempotency-Key hoặc id hóa đơn',
      });
    }

    // 0. Kiểm tra Idempotency theo khoa_chong_trung hoặc id hóa đơn đã tồn tại
    const daXuLy = await this.prisma.khoaChongTrung.findUnique({
      where: {
        khoa_pham_vi: { khoa: khoaChongTrung, pham_vi: 'HOA_DON' },
      },
    });
    if (daXuLy && daXuLy.ket_qua) {
      return daXuLy.ket_qua;
    }

    const hoaDonCu = await this.prisma.hoaDon.findUnique({
      where: { id: dto.id },
    });
    if (hoaDonCu) {
      return this.layChiTietHoaDon(chiNhanhId, nguoiBanId, vaiTro, hoaDonCu.id);
    }

    if (!dto.dong || dto.dong.length === 0) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Hóa đơn phải có ít nhất một dòng hàng hóa',
      });
    }

    // Đọc các tham số cấu hình cần thiết
    const cacCauHinh = await this.prisma.cauHinh.findMany({
      where: { chi_nhanh_id: chiNhanhId },
    });
    const mapCh = new Map(cacCauHinh.map((c) => [c.ten_tham_so, c.gia_tri]));
    const tranGiamGiaPhanTram = Number(mapCh.get('giam_gia.tran') ?? '20');
    const hanMucNvPhanTram = Number(
      mapCh.get('giam_gia.han_muc_nhan_vien') ?? '5',
    );
    const hanMucNvTien = Number(
      mapCh.get('giam_gia.han_muc_nhan_vien_tien') ?? '20000',
    );
    const soTienMoiDiem = Number(mapCh.get('diem.so_tien_moi_diem') ?? '10000');

    // Kiểm tra giảm giá tay (FR-BH-03 & CQ-02)
    const danhSachGiamTay = dto.giamTay ?? [];
    const coQuyenQuanLy = vaiTro === 'QUAN_LY' || Boolean(nguoiDuyetId);

    for (const gt of danhSachGiamTay) {
      if (!gt.lyDo || !gt.lyDo.trim()) {
        throw new UnprocessableEntityException({
          maLoi: 'THIEU_LY_DO',
          thongDiep: 'Bắt buộc nhập lý do khi áp dụng giảm giá thủ công',
        });
      }

      if (gt.loai === 'PHAN_TRAM' && gt.giaTri > tranGiamGiaPhanTram) {
        throw new UnprocessableEntityException({
          maLoi: 'DU_LIEU_KHONG_HOP_LE',
          thongDiep: `Mức giảm giá tay (${gt.giaTri}%) vượt quá trần tối đa cho phép (${tranGiamGiaPhanTram}%)`,
        });
      }

      if (!coQuyenQuanLy) {
        if (gt.loai === 'PHAN_TRAM' && gt.giaTri > hanMucNvPhanTram) {
          throw new ForbiddenException({
            maLoi: 'KHONG_DU_QUYEN',
            thongDiep: `Nhân viên chỉ được tự giảm tối đa ${hanMucNvPhanTram}%. Vui lòng xin mã duyệt PIN của Quản lý (X-Token-Duyet)`,
          });
        }
        if (gt.loai === 'SO_TIEN' && gt.giaTri > hanMucNvTien) {
          throw new ForbiddenException({
            maLoi: 'KHONG_DU_QUYEN',
            thongDiep: `Nhân viên chỉ được tự giảm tối đa ${hanMucNvTien} đ. Vui lòng xin mã duyệt PIN của Quản lý (X-Token-Duyet)`,
          });
        }
      }
    }

    // Không cho phép đổi điểm voucher khi đồng bộ hóa đơn offline (FR-KH-13)
    if (dto.laDongBoOffline && dto.mucVoucherId) {
      throw new UnprocessableEntityException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Hóa đơn bán ở chế độ Offline không được áp dụng đổi điểm Voucher',
      });
    }

    // Lớp 3: Nếu thanh toán Online và POS có đính kèm khuyến mãi cụ thể (dòng hoặc hóa đơn),
    // kiểm tra khuyến mãi còn hiệu lực & đạt điều kiện ngay từ đầu trước khi chốt
    if (!dto.laDongBoOffline) {
      const dsKmIdGuiLen = new Set<string>();
      for (const d of dto.dong) {
        if (d.khuyenMaiId) dsKmIdGuiLen.add(d.khuyenMaiId);
      }
      if (dto.khuyenMaiHoaDonId) dsKmIdGuiLen.add(dto.khuyenMaiHoaDonId);

      if (dsKmIdGuiLen.size > 0) {
        const nowCheck = new Date();
        const dsKmDb = await this.prisma.khuyenMai.findMany({
          where: { id: { in: Array.from(dsKmIdGuiLen) }, chi_nhanh_id: chiNhanhId },
        });
        const mapKmDb = new Map(dsKmDb.map((k) => [k.id, k]));
        const tongTamTinhDto = dto.dong.reduce(
          (s, d) => s + Math.round(d.soLuong * d.donGia),
          0,
        );
        for (const kmId of dsKmIdGuiLen) {
          const km = mapKmDb.get(kmId);
          if (!km || km.da_xoa_luc !== null || km.da_xoa_vinh_vien_luc !== null || km.trang_thai !== 'HIEU_LUC') {
            throw new BadRequestException({
              maLoi: 'KHUYEN_MAI_KHONG_HOP_LE',
              thongDiep: `Khuyến mãi ${km?.ten_km || kmId} không còn hiệu lực`,
            });
          }
          const kt = new Date(km.ngay_kt);
          if (kt.getHours() === 0 && kt.getMinutes() === 0 && kt.getSeconds() === 0 && kt.getMilliseconds() === 0) {
            kt.setHours(23, 59, 59, 999);
          }
          if (km.ngay_bd.getTime() > nowCheck.getTime() || kt.getTime() < nowCheck.getTime()) {
            throw new BadRequestException({
              maLoi: 'KHUYEN_MAI_KHONG_HOP_LE',
              thongDiep: `Khuyến mãi "${km.ten_km}" đã hết hạn hoặc chưa đến thời gian áp dụng`,
            });
          }
          if (km.loai_dieu_kien === 'DON_TOI_THIEU' && tongTamTinhDto < Number(km.gia_tri_don_toi_thieu)) {
            throw new BadRequestException({
              maLoi: 'KHUYEN_MAI_KHONG_HOP_LE',
              thongDiep: `Khuyến mãi "${km.ten_km}" yêu cầu đơn tối thiểu ${Number(km.gia_tri_don_toi_thieu).toLocaleString('vi-VN')} đ`,
            });
          }
        }
      }
    }

    const ketQuaGiaoDich = await this.prisma.$transaction(async (tx) => {
      // 1. Kiểm tra Ca làm việc (FR-BH-02 bước 1 & D19)
      let caSuDungId = dto.caId;
      let boSungSauKetCa = false;

      const caGuiLen = await tx.caLamViec.findFirst({
        where: { id: dto.caId, chi_nhanh_id: chiNhanhId },
      });

      if (!dto.laDongBoOffline) {
        if (caGuiLen && caGuiLen.trang_thai === TrangThaiCa.DANG_MO) {
          caSuDungId = caGuiLen.id;
        } else if (caGuiLen && caGuiLen.trang_thai === TrangThaiCa.CHO_XAC_NHAN) {
          // Tác vụ 3: Ca cũ đang chờ Quản lý xác nhận chênh lệch -> đóng băng ca cũ,
          // tự động gắn giao dịch mới vào ca kế tiếp đang mở (hoặc tự khởi tạo ca kế tiếp)
          let caKeTiep = await tx.caLamViec.findFirst({
            where: {
              chi_nhanh_id: chiNhanhId,
              nhan_vien_id: nguoiBanId,
              trang_thai: TrangThaiCa.DANG_MO,
            },
            orderBy: { thoi_gian_mo: 'desc' },
          });

          if (!caKeTiep) {
            caKeTiep = await tx.caLamViec.findFirst({
              where: {
                chi_nhanh_id: chiNhanhId,
                may_id: dto.maMay,
                trang_thai: TrangThaiCa.DANG_MO,
              },
              orderBy: { thoi_gian_mo: 'desc' },
            });
          }

          if (!caKeTiep) {
            caKeTiep = await tx.caLamViec.create({
              data: {
                chi_nhanh_id: chiNhanhId,
                ma_ca: `CA-${dto.maMay}-${Date.now().toString().slice(-6)}`,
                nhan_vien_id: nguoiBanId,
                may_id: dto.maMay,
                quy_dau_ca: 0n,
                trang_thai: TrangThaiCa.DANG_MO,
                tao_boi: nguoiBanId,
              },
            });
          }
          caSuDungId = caKeTiep.id;
        } else {
          throw new ConflictException({
            maLoi: 'CHUA_MO_CA',
            thongDiep: 'Nhân viên chưa mở ca hoặc ca làm việc đã đóng',
          });
        }
      } else {
        // D19: Hóa đơn offline gửi lên sau khi ca gốc đã kết -> ghi nhận vào ca đang mở và đánh dấu bo_sung_sau_ket_ca
        if (caGuiLen && caGuiLen.trang_thai === TrangThaiCa.DANG_MO) {
          caSuDungId = caGuiLen.id;
        } else {
          boSungSauKetCa = true;
          let caDangMo = await tx.caLamViec.findFirst({
            where: {
              chi_nhanh_id: chiNhanhId,
              trang_thai: TrangThaiCa.DANG_MO,
            },
            orderBy: { thoi_gian_mo: 'desc' },
          });

          if (!caDangMo) {
            // Tạo ca mở tự động cho nhân viên để hứng hóa đơn đồng bộ offline nếu cửa hàng chưa có ca mở
            caDangMo = await tx.caLamViec.create({
              data: {
                chi_nhanh_id: chiNhanhId,
                ma_ca: `CA-OFF-${Date.now().toString().slice(-6)}`,
                nhan_vien_id: nguoiBanId,
                may_id: dto.maMay,
                quy_dau_ca: 0n,
                trang_thai: TrangThaiCa.DANG_MO,
                tao_boi: nguoiBanId,
              },
            });
          }
          caSuDungId = caDangMo.id;

          await tx.canhBao.create({
            data: {
              chi_nhanh_id: chiNhanhId,
              loai: LoaiCanhBao.BO_SUNG_SAU_KET_CA,
              nhom_thong_bao: NhomThongBao.DON_HANG,
              muc_do_nghiem_trong: MucDoNghiemTrong.CANH_BAO,
              tieu_de: 'Hóa đơn offline bổ sung sau kết ca',
              muc_do: 1,
              noi_dung: `[D19] Hóa đơn offline (${dto.id}) từ ca đã đóng được ghi nhận bổ sung vào ca ${caDangMo.ma_ca} (bo_sung_sau_ket_ca = true)`,
            },
          });
        }
      }

      // 2. Xử lý từng dòng hàng, trừ kho FEFO và lấy giá vốn bình quân (FR-BH-02 bước 2 & 7)
      const hienTai = new Date();
      const dongHangInputs: DongHangInput[] = [];
      const thongTinDongTam: Array<{
        dongDto: (typeof dto.dong)[number];
        hangHoa: { id: string; ten_hang: string; ma_hang: string; loai_hang: string };
        donVi: { id: string; ten_dv: string; he_so_quy_doi: number; gia_ban: number };
        phanBoLos: Array<{ loHangId: string; soLuong: number; giaVon: bigint }>;
      }> = [];

      for (let i = 0; i < dto.dong.length; i++) {
        const dongDto = dto.dong[i];
        const dongId = dongDto.dongId || `DONG-${i + 1}`;

        const [hangHoa, donVi] = await Promise.all([
          tx.hangHoa.findFirst({
            where: { id: dongDto.hangHoaId, chi_nhanh_id: chiNhanhId },
            include: { combo_root: true, nhom_hang: true },
          }),
          tx.donViQuyDoi.findFirst({
            where: { id: dongDto.donViId, hang_hoa_id: dongDto.hangHoaId },
          }),
        ]);

        if (!hangHoa || !donVi) {
          throw new NotFoundException({
            maLoi: 'KHONG_TIM_THAY',
            thongDiep: `Không tìm thấy hàng hóa hoặc đơn vị quy đổi ở dòng thứ ${i + 1}`,
          });
        }

        if (hangHoa.da_xoa_luc !== null || hangHoa.trang_thai !== 'DANG_BAN') {
          throw new BadRequestException({
            maLoi: 'SAN_PHAM_NGUNG_BAN',
            thongDiep: `Sản phẩm "${hangHoa.ten_hang}" đã ngừng bán, không thể tạo hóa đơn`,
          });
        }

        if (
          hangHoa.nhom_hang &&
          (hangHoa.nhom_hang.da_xoa_luc !== null ||
            (hangHoa.nhom_hang as any).trang_thai === 'NGUNG_BAN')
        ) {
          throw new BadRequestException({
            maLoi: 'DANH_MUC_NGUNG_BAN',
            thongDiep: `Danh mục "${hangHoa.nhom_hang.ten_nhom}" của sản phẩm "${hangHoa.ten_hang}" đã ngừng bán, không thể tạo hóa đơn`,
          });
        }

        const heSoQuyDoi = Number(donVi.he_so_quy_doi);
        const soLuongCoSo = Number((dongDto.soLuong * heSoQuyDoi).toFixed(3));

        // Trừ kho FEFO qua KhoService (khóa dòng SELECT ... FOR UPDATE)
        const phanBoLos = await this.khoService.truKhoFEFO(tx, chiNhanhId, {
          hangHoaId: hangHoa.id,
          soLuongCanXuat: soLuongCoSo,
          chungTuLoai: 'HOA_DON',
          chungTuId: dto.id,
          boiCanhBan: dto.laDongBoOffline ? 'DONG_BO_OFFLINE' : 'ONLINE',
          creatorName: nguoiBanId,
        });

        // Tính giá vốn bình quân trên 1 đơn vị đang bán
        let tongGiaVonDong = 0;
        let tongSlCoSoPhanBo = 0;
        for (const pb of phanBoLos) {
          tongGiaVonDong += pb.soLuongXuat * Number(pb.giaVon);
          tongSlCoSoPhanBo += pb.soLuongXuat;
        }
        const giaVonBinhQuanCoSo =
          tongSlCoSoPhanBo > 0 ? tongGiaVonDong / tongSlCoSoPhanBo : 0;
        const giaVonTrenDonViBan =
          hangHoa.loai_hang === 'COMBO'
            ? tongGiaVonDong / dongDto.soLuong
            : giaVonBinhQuanCoSo * heSoQuyDoi;

        // Tải khuyến mãi dòng đang hiệu lực (theo sản phẩm, theo nhóm hàng, toàn cửa hàng, hoặc theo lô)
        const cacLoId = phanBoLos.map((pb) => pb.loHangId);
        const dauNgayHienTai = new Date(hienTai);
        dauNgayHienTai.setHours(0, 0, 0, 0);

        const dsKmUngVien = await tx.khuyenMai.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            da_xoa_luc: null,
            da_xoa_vinh_vien_luc: null,
            trang_thai: 'HIEU_LUC',
            ngay_bd: { lte: hienTai },
            ngay_kt: { gte: dauNgayHienTai },
            loai: {
              in: [
                LoaiKhuyenMai.GIAM_PHAN_TRAM,
                LoaiKhuyenMai.GIAM_SO_TIEN,
                LoaiKhuyenMai.HA_GIA,
              ],
            },
            OR: [
              { hang_hoa_id: hangHoa.id, ap_dung_theo_lo: false },
              {
                nhom_hang_id: hangHoa.nhom_hang_id,
                hang_hoa_id: null,
                ap_dung_theo_lo: false,
              },
              {
                hang_hoa_id: null,
                nhom_hang_id: null,
                ap_dung_theo_lo: false,
              },
              ...(cacLoId.length > 0
                ? [{ ap_dung_theo_lo: true, lo_hang_id: { in: cacLoId } }]
                : []),
            ],
          },
        });

        const khuyenMaiHieuLuc = dsKmUngVien.filter((km) => {
          const kt = new Date(km.ngay_kt);
          if (
            kt.getHours() === 0 &&
            kt.getMinutes() === 0 &&
            kt.getSeconds() === 0 &&
            kt.getMilliseconds() === 0
          ) {
            kt.setHours(23, 59, 59, 999);
          }
          return kt.getTime() >= hienTai.getTime();
        });

        const kmApDungList: KhuyenMaiApDung[] = khuyenMaiHieuLuc.map((km) => ({
          id: km.id,
          maKm: km.ma_km,
          tenKm: km.ten_km,
          loai: km.loai as 'GIAM_PHAN_TRAM' | 'GIAM_SO_TIEN' | 'HA_GIA',
          donViGiam: km.don_vi_giam as 'PHAN_TRAM' | 'SO_TIEN',
          mucGiam: Number(km.muc_giam),
          mucGiamToiDa:
            km.muc_giam_toi_da !== null ? Number(km.muc_giam_toi_da) : undefined,
          loaiDieuKien: km.loai_dieu_kien as 'TAT_CA' | 'DON_TOI_THIEU',
          giaTriDonToiThieu: Number(km.gia_tri_don_toi_thieu),
          apDungTheoLo: km.ap_dung_theo_lo,
          loHangId: km.lo_hang_id ?? undefined,
        }));

        // Kiểm tra giảm giá tay của dòng này
        const giamTayDongDto = danhSachGiamTay.find(
          (g) => g.dongId === dongId || g.dongId === dongDto.hangHoaId,
        );
        const giamTayDong: GiamGiaTayInput | undefined = giamTayDongDto
          ? {
            dongId,
            loai: giamTayDongDto.loai,
            giaTri: giamTayDongDto.giaTri,
            lyDo: giamTayDongDto.lyDo,
          }
          : undefined;

        // Cờ miễn trừ bán dưới giá vốn khi có khuyến mãi cận date theo lô hoặc quản lý xác nhận (D14)
        const coKhuyenMaiCanDateTheoLo = khuyenMaiHieuLuc.some(
          (km) => km.ap_dung_theo_lo && km.loai === LoaiKhuyenMai.HA_GIA,
        );
        const choPhepDuoiGiaVon =
          coKhuyenMaiCanDateTheoLo ||
          Boolean(dto.choPhepDuoiGiaVon && coQuyenQuanLy);

        // Online dùng giá niêm yết hiện tại trên server; Offline giữ nguyên giá lúc bán tại POS (FR-BH-02 bước 2)
        const giaBanSuDung = dto.laDongBoOffline
          ? dongDto.donGia
          : hangHoa.loai_hang === 'COMBO' && hangHoa.combo_root
            ? Number(hangHoa.combo_root.gia_combo)
            : Number(donVi.gia_ban);

        dongHangInputs.push({
          dongId,
          hangHoaId: hangHoa.id,
          tenHang: hangHoa.ten_hang,
          donViId: donVi.id,
          soLuong: dongDto.soLuong,
          giaBan: giaBanSuDung,
          giaVonBinhQuan: giaVonTrenDonViBan,
          khuyenMaiList: kmApDungList,
          giamTay: giamTayDong,
          choPhepDuoiGiaVon,
        });

        thongTinDongTam.push({
          dongDto,
          hangHoa: {
            id: hangHoa.id,
            ten_hang: hangHoa.ten_hang,
            ma_hang: hangHoa.ma_hang,
            loai_hang: hangHoa.loai_hang,
          },
          donVi: {
            id: donVi.id,
            ten_dv: donVi.ten_dv,
            he_so_quy_doi: heSoQuyDoi,
            gia_ban: giaBanSuDung,
          },
          phanBoLos: phanBoLos.map((pb) => ({
            loHangId: pb.loHangId,
            soLuong: pb.soLuongXuat,
            giaVon: BigInt(pb.giaVon),
          })),
        });
      }

      // 3. Khách hàng & Voucher đổi điểm (FR-KH-03, D05, D16)
      let khachHang: {
        id: string;
        ma_kh: string;
        so_dien_thoai: string;
        ho_ten: string | null;
        diem_hien_co: number;
        han_su_dung_diem?: Date | null;
      } | null = null;

      if (dto.khachHang?.soDienThoai) {
        const sdtChuan = this.chuanHoaSoDienThoai(dto.khachHang.soDienThoai);
        const khTimThay = await tx.khachHang.findFirst({
          where: {
            chi_nhanh_id: chiNhanhId,
            so_dien_thoai: sdtChuan,
            da_xoa_vinh_vien_luc: null,
          },
        });

        if (khTimThay) {
          // FR-KH-04: Khóa dòng khách hàng (FOR UPDATE) để chống tranh chấp điểm
          const khKhoa: any[] = await tx.$queryRaw`
            SELECT id, ma_kh, so_dien_thoai, ho_ten, diem_hien_co, han_su_dung_diem
            FROM khach_hang
            WHERE id = ${khTimThay.id}::uuid
            FOR UPDATE;
          `;
          khachHang = khKhoa[0] || khTimThay;
        } else {
          const maKh = `KH-${sdtChuan.slice(-6)}-${Date.now().toString().slice(-4)}`;
          khachHang = await tx.khachHang.create({
            data: {
              chi_nhanh_id: chiNhanhId,
              ma_kh: maKh,
              so_dien_thoai: sdtChuan,
              ho_ten: dto.khachHang.hoTen?.trim() || null,
              diem_hien_co: 0,
              tong_tien_da_mua: 0n,
              tao_boi: nguoiBanId,
            },
          });
        }
      }

      // FR-KH-13 & UR-KH-17: Hóa đơn đồng bộ từ POS offline không được phép đổi điểm / dùng voucher
      if (dto.laDongBoOffline && (dto.mucVoucherId || dto.giuDiemId)) {
        throw new UnprocessableEntityException({
          maLoi: 'KHONG_DU_DIEM',
          thongDiep:
            'Hóa đơn bán khi POS offline không được phép đổi điểm hoặc áp dụng voucher (FR-KH-13, UR-KH-17)',
        });
      }

      let mucVoucherChon: {
        id: string;
        ma_muc: string;
        so_diem_can: number;
        so_tien_giam: bigint;
      } | null = null;
      let daTruDiemQuaGiuDiem = false;

      if (dto.mucVoucherId) {
        if (!khachHang) {
          throw new UnprocessableEntityException({
            maLoi: 'KHONG_DU_DIEM',
            thongDiep: 'Cần gắn khách hàng thành viên trước khi áp dụng Voucher đổi điểm',
          });
        }

        const mv = await tx.mucVoucher.findFirst({
          where: {
            id: dto.mucVoucherId,
            chi_nhanh_id: chiNhanhId,
            kich_hoat: true,
          },
        });
        if (!mv) {
          throw new NotFoundException({
            maLoi: 'KHONG_TIM_THAY',
            thongDiep: 'Mức voucher không tồn tại hoặc đã ngừng kích hoạt',
          });
        }
        mucVoucherChon = mv;

        // Kiểm tra bản ghi giữ điểm (nếu có) hoặc kiểm số dư điểm hiện có TRƯỚC hóa đơn (D05)
        if (dto.giuDiemId) {
          const giuDiem = await tx.giuDiem.findFirst({
            where: {
              id: dto.giuDiemId,
              khach_hang_id: khachHang.id,
              muc_voucher_id: mv.id,
              trang_thai: 'DANG_GIU',
            },
          });
          if (giuDiem) {
            daTruDiemQuaGiuDiem = true;
            await tx.giuDiem.update({
              where: { id: giuDiem.id },
              data: { trang_thai: 'DA_DUNG' },
            });
          }
        }

        if (!daTruDiemQuaGiuDiem) {
          if (
            khachHang.han_su_dung_diem &&
            new Date(khachHang.han_su_dung_diem).getTime() < hienTai.getTime()
          ) {
            throw new UnprocessableEntityException({
              maLoi: 'DIEM_HET_HAN',
              thongDiep:
                'Điểm tích lũy của khách hàng đã quá hạn sử dụng, không thể đổi voucher.',
            });
          }
          if (khachHang.diem_hien_co < mv.so_diem_can) {
            throw new UnprocessableEntityException({
              maLoi: 'KHONG_DU_DIEM',
              thongDiep: `Khách hàng hiện có ${khachHang.diem_hien_co} điểm, không đủ ${mv.so_diem_can} điểm để đổi mức voucher ${mv.ma_muc}`,
            });
          }
        }
      }

      // 4. Tính tiền bằng gói dùng chung @sieuthi/shared (SRS 6.8)
      const giamTayHoaDonDto = danhSachGiamTay.find((g) => !g.dongId);
      const giamTayHoaDon: GiamGiaTayInput | undefined = giamTayHoaDonDto
        ? {
          loai: giamTayHoaDonDto.loai,
          giaTri: giamTayHoaDonDto.giaTri,
          lyDo: giamTayHoaDonDto.lyDo,
        }
        : undefined;

      // Tìm khuyến mãi giảm theo tổng hóa đơn đang hiệu lực (hỗ trợ cả % và VNĐ + điều kiện đơn tối thiểu)
      const dauNgayHoaDon = new Date(hienTai);
      dauNgayHoaDon.setHours(0, 0, 0, 0);
      const dsKmHoaDonRaw = await tx.khuyenMai.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          da_xoa_luc: null,
          da_xoa_vinh_vien_luc: null,
          trang_thai: 'HIEU_LUC',
          ngay_bd: { lte: hienTai },
          ngay_kt: { gte: dauNgayHoaDon },
          loai: LoaiKhuyenMai.GIAM_THEO_HOA_DON,
        },
      });
      const dsKmHoaDon = dsKmHoaDonRaw
        .filter((km) => {
          const kt = new Date(km.ngay_kt);
          if (
            kt.getHours() === 0 &&
            kt.getMinutes() === 0 &&
            kt.getSeconds() === 0 &&
            kt.getMilliseconds() === 0
          ) {
            kt.setHours(23, 59, 59, 999);
          }
          return kt.getTime() >= hienTai.getTime();
        })
        .map((km) => ({
          id: km.id,
          maKm: km.ma_km,
          tenKm: km.ten_km,
          donViGiam: km.don_vi_giam as 'PHAN_TRAM' | 'SO_TIEN',
          mucGiam: Number(km.muc_giam),
          mucGiamToiDa:
            km.muc_giam_toi_da !== null ? Number(km.muc_giam_toi_da) : undefined,
          loaiDieuKien: km.loai_dieu_kien as 'TAT_CA' | 'DON_TOI_THIEU',
          giaTriDonToiThieu: Number(km.gia_tri_don_toi_thieu),
        }));

      // Tính trước tạm tính gốc & tổng sau giảm dòng để chọn đúng KM hóa đơn tốt nhất đạt điều kiện
      const tongThanhTienGocTam = dongHangInputs.reduce(
        (acc, d) => acc + lamTronNuaLen(d.soLuong * d.giaBan),
        0,
      );
      const tongSauGiamDongTam = dongHangInputs.reduce((acc, d) => {
        const ttGoc = lamTronNuaLen(d.soLuong * d.giaBan);
        const { tienGiam } = tinhKhuyenMaiDongTotNhat(
          ttGoc,
          d.giaBan,
          d.soLuong,
          d.khuyenMaiList,
          tongThanhTienGocTam,
        );
        let giamTay = 0;
        if (d.giamTay) {
          giamTay =
            d.giamTay.loai === 'PHAN_TRAM'
              ? lamTronNuaLen(((ttGoc - tienGiam) * d.giamTay.giaTri) / 100)
              : lamTronNuaLen(d.giamTay.giaTri);
          giamTay = Math.min(giamTay, ttGoc - tienGiam);
        }
        return acc + (ttGoc - tienGiam - giamTay);
      }, 0);

      const kmHoaDonTotNhat = chonKhuyenMaiHoaDonTotNhat(
        dsKmHoaDon,
        tongThanhTienGocTam,
        tongSauGiamDongTam,
      );

      let ketQuaTinhTien;
      try {
        ketQuaTinhTien = tinhTienHoaDon({
          dongHangList: dongHangInputs,
          giamTayHoaDon,
          khuyenMaiHoaDon: kmHoaDonTotNhat,
          voucher: mucVoucherChon
            ? {
              mucVoucherId: mucVoucherChon.id,
              soTienGiam: Number(mucVoucherChon.so_tien_giam),
            }
            : undefined,
        });
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('DUOI_GIA_VON')) {
          throw new UnprocessableEntityException({
            maLoi: 'DUOI_GIA_VON',
            thongDiep: err.message,
          });
        }
        throw err;
      }

      // Kiểm tra không bán dưới giá vốn đối với GIẢM GIÁ TAY toàn hóa đơn.
      // Khuyến mãi (dòng & hóa đơn) và Voucher quy đổi điểm ĐƯỢC PHÉP dưới giá vốn nhưng không được dưới 0đ.
      if (ketQuaTinhTien.tongGiamTayHoaDon > 0) {
        const tongGiamPhanBoHD =
          ketQuaTinhTien.tongGiamHoaDon + ketQuaTinhTien.tongGiamTayHoaDon;
        for (let i = 0; i < ketQuaTinhTien.dongHangList.length; i++) {
          const kqDong = ketQuaTinhTien.dongHangList[i];
          const inputDong = dongHangInputs[i];
          const tienGiamTayHdDong =
            tongGiamPhanBoHD > 0
              ? lamTronNuaLen(
                  (kqDong.tienPhanBoHoaDon * ketQuaTinhTien.tongGiamTayHoaDon) /
                    tongGiamPhanBoHD,
                )
              : 0;
          const thanhTienSauGiamTay = Math.max(
            0,
            kqDong.thanhTienGoc - kqDong.tienGiamTay - tienGiamTayHdDong,
          );
          const donGiaSauGiamTay =
            kqDong.soLuong > 0 ? thanhTienSauGiamTay / kqDong.soLuong : 0;

          if (
            inputDong.giaVonBinhQuan !== undefined &&
            inputDong.giaVonBinhQuan > 0 &&
            !inputDong.choPhepDuoiGiaVon &&
            donGiaSauGiamTay < inputDong.giaVonBinhQuan
          ) {
            throw new UnprocessableEntityException({
              maLoi: 'DUOI_GIA_VON',
              thongDiep: `DUOI_GIA_VON: Dòng sản phẩm ${inputDong.tenHang} sau khi phân bổ giảm giá tay hóa đơn có đơn giá (${lamTronNuaLen(donGiaSauGiamTay)} đ) thấp hơn giá vốn (${lamTronNuaLen(inputDong.giaVonBinhQuan)} đ)`,
            });
          }
        }
      }

      // Kiểm tra 409 GIA_THAY_DOI nếu gọi trực tiếp online và POS truyền soTienPhaiTraDuKien lệch với server
      if (
        !dto.laDongBoOffline &&
        dto.soTienPhaiTraDuKien !== undefined &&
        dto.soTienPhaiTraDuKien !== ketQuaTinhTien.soTienPhaiTra
      ) {
        throw new ConflictException({
          maLoi: 'GIA_THAY_DOI',
          thongDiep: `Giá hoặc khuyến mãi đã thay đổi. Tổng cần thanh toán mới là ${ketQuaTinhTien.soTienPhaiTra} đ (POS gửi ${dto.soTienPhaiTraDuKien} đ)`,
          chiTiet: ketQuaTinhTien,
        });
      }

      // 5. Kiểm tra phương thức thanh toán (FR-BH-09)
      const tongThanhToan = (dto.thanhToan || []).reduce(
        (sum, tt) => sum + tt.soTien,
        0,
      );
      if (tongThanhToan !== ketQuaTinhTien.soTienPhaiTra) {
        throw new BadRequestException({
          maLoi: 'DU_LIEU_KHONG_HOP_LE',
          thongDiep: `Tổng tiền các phương thức thanh toán (${tongThanhToan} đ) không khớp với số tiền phải trả (${ketQuaTinhTien.soTienPhaiTra} đ)`,
        });
      }

      for (const tt of dto.thanhToan) {
        if (tt.phuongThuc === PhuongThucTT.CHUYEN_KHOAN && tt.qrId) {
          const qr = await tx.chuyenKhoanQR.findFirst({
            where: { id: tt.qrId, chi_nhanh_id: chiNhanhId },
          });
          if (!qr) {
            throw new NotFoundException({
              maLoi: 'KHONG_TIM_THAY',
              thongDiep: `Không tìm thấy giao dịch QR ID: ${tt.qrId}`,
            });
          }
          if (
            qr.trang_thai_qr !== TrangThaiQR.XAC_NHAN_TU_DONG &&
            qr.trang_thai_qr !== TrangThaiQR.XAC_NHAN_TAY
          ) {
            throw new ConflictException({
              maLoi: 'TRANG_THAI_KHONG_HOP_LE',
              thongDiep: `Mã QR (${qr.noi_dung_ck}) chưa được xác nhận thanh toán (trạng thái: ${qr.trang_thai_qr})`,
            });
          }
        }
      }

      // 6. Lưu HoaDon, ChiTietHoaDon, PhanBoLo, ThanhToan, TienMat
      const ngayChuoi = new Date()
        .toISOString()
        .slice(2, 10)
        .replace(/-/g, '');
      const maHd = `HD-${dto.maMay}-${ngayChuoi}-${dto.id.slice(-6).toUpperCase()}`;

      const tienGiamKhongVoucher =
        ketQuaTinhTien.tongGiamKhuyenMaiDong +
        ketQuaTinhTien.tongGiamTayDong +
        ketQuaTinhTien.tongGiamHoaDon +
        ketQuaTinhTien.tongGiamTayHoaDon;

      const diemDung = mucVoucherChon ? mucVoucherChon.so_diem_can : 0;
      const diemTich =
        khachHang && soTienMoiDiem > 0
          ? Math.floor(ketQuaTinhTien.soTienPhaiTra / soTienMoiDiem)
          : 0;

      const hoaDon = await tx.hoaDon.create({
        data: {
          id: dto.id,
          chi_nhanh_id: chiNhanhId,
          ma_hd: maHd,
          thoi_gian: dto.thoiGian ? new Date(dto.thoiGian) : new Date(),
          nguoi_ban_id: nguoiBanId,
          ca_id: caSuDungId,
          may_id: dto.maMay,
          khach_hang_id: khachHang?.id ?? null,
          tong_tien: BigInt(ketQuaTinhTien.tongThanhTienGoc),
          tien_giam: BigInt(tienGiamKhongVoucher),
          tien_giam_voucher: BigInt(ketQuaTinhTien.tienGiamVoucher),
          muc_voucher_id: mucVoucherChon?.id ?? null,
          diem_dung: diemDung,
          diem_tich: diemTich,
          trang_thai: TrangThaiHoaDon.DA_THANH_TOAN,
          so_lan_in: 1,
          bo_sung_sau_ket_ca: boSungSauKetCa,
          tao_boi: nguoiBanId,
        },
      });

      const danhSachChiTietDaLuu = [];
      for (let i = 0; i < ketQuaTinhTien.dongHangList.length; i++) {
        const kqDong = ketQuaTinhTien.dongHangList[i];
        const info = thongTinDongTam[i];

        const chiTiet = await tx.chiTietHoaDon.create({
          data: {
            hoa_don_id: hoaDon.id,
            hang_hoa_id: info.hangHoa.id,
            don_vi_id: info.donVi.id,
            so_luong: kqDong.soLuong,
            don_gia: BigInt(kqDong.donGia),
            thanh_tien: BigInt(kqDong.thanhTienThucTe),
            khuyen_mai_id:
              kqDong.khuyenMaiDuocChon?.id ??
              (kqDong.tienGiamPhanBo > 0 && !giamTayHoaDon ? kmHoaDonTotNhat?.id ?? null : null),
            tao_boi: nguoiBanId,
          },
        });

        for (const pb of info.phanBoLos) {
          await tx.phanBoLo.create({
            data: {
              chi_tiet_id: chiTiet.id,
              lo_hang_id: pb.loHangId,
              so_luong: pb.soLuong,
              gia_von: pb.giaVon,
            },
          });
        }

        danhSachChiTietDaLuu.push({
          id: chiTiet.id,
          hangHoaId: info.hangHoa.id,
          tenHang: info.hangHoa.ten_hang,
          donViId: info.donVi.id,
          tenDonVi: info.donVi.ten_dv,
          soLuong: Number(chiTiet.so_luong),
          donGia: Number(chiTiet.don_gia),
          thanhTienGoc: kqDong.thanhTienGoc,
          tienGiamKhuyenMai: kqDong.tienGiamKhuyenMai,
          khuyenMaiId: chiTiet.khuyen_mai_id,
          tenKhuyenMai:
            kqDong.khuyenMaiDuocChon?.tenKm ??
            (kqDong.tienGiamPhanBo > 0 && !giamTayHoaDon ? kmHoaDonTotNhat?.tenKm ?? null : null),
          tienGiamDong: kqDong.tienGiamKhuyenMai + kqDong.tienGiamTay,
          thanhTien: Number(chiTiet.thanh_tien),
        });
      }

      const danhSachThanhToanDaLuu = [];
      for (const tt of dto.thanhToan) {
        const banGhiTt = await tx.thanhToan.create({
          data: {
            hoa_don_id: hoaDon.id,
            phuong_thuc: tt.phuongThuc,
            so_tien: BigInt(tt.soTien),
            trang_thai: 'THANH_CONG',
            tao_boi: nguoiBanId,
          },
        });

        let tienKhachDua = tt.soTien;
        let tienThoiLai = 0;

        if (tt.phuongThuc === PhuongThucTT.TIEN_MAT) {
          tienKhachDua = tt.tienKhachDua ?? tt.soTien;
          if (tienKhachDua < tt.soTien) {
            throw new BadRequestException({
              maLoi: 'DU_LIEU_KHONG_HOP_LE',
              thongDiep: `Tiền mặt khách đưa (${tienKhachDua} đ) nhỏ hơn số tiền thanh toán tiền mặt (${tt.soTien} đ)`,
            });
          }
          tienThoiLai = tienKhachDua - tt.soTien;

          await tx.tienMat.create({
            data: {
              thanh_toan_id: banGhiTt.id,
              tien_khach_dua: BigInt(tienKhachDua),
              tien_thoi_lai: BigInt(tienThoiLai),
            },
          });
        } else if (tt.phuongThuc === PhuongThucTT.CHUYEN_KHOAN && tt.qrId) {
          await tx.chuyenKhoanQR.update({
            where: { id: tt.qrId },
            data: { thanh_toan_id: banGhiTt.id },
          });
        }

        danhSachThanhToanDaLuu.push({
          id: banGhiTt.id,
          phuongThuc: banGhiTt.phuong_thuc,
          soTien: Number(banGhiTt.so_tien),
          tienKhachDua: tt.phuongThuc === PhuongThucTT.TIEN_MAT ? tienKhachDua : undefined,
          tienThoiLai: tt.phuongThuc === PhuongThucTT.TIEN_MAT ? tienThoiLai : undefined,
          qrId: tt.qrId,
        });
      }

      // 8. Đổi điểm & Tích điểm khách hàng thân thiết (D05: trừ điểm dùng trước, cộng điểm tích sau)
      let soDuDiemSau = khachHang ? khachHang.diem_hien_co : 0;

      if (khachHang) {
        if (mucVoucherChon && !daTruDiemQuaGiuDiem) {
          soDuDiemSau -= mucVoucherChon.so_diem_can;
          await tx.lichSuDiem.create({
            data: {
              chi_nhanh_id: chiNhanhId,
              khach_hang_id: khachHang.id,
              loai: LoaiBienDongDiem.DOI_DIEM,
              so_diem: -mucVoucherChon.so_diem_can,
              so_du_sau: soDuDiemSau,
              hoa_don_id: hoaDon.id,
              nguoi_thuc_hien_id: nguoiBanId,
              ly_do: `Đổi voucher ${mucVoucherChon.ma_muc} trên hóa đơn ${hoaDon.ma_hd}`,
            },
          });
        }

        if (diemTich > 0) {
          soDuDiemSau += diemTich;
          await tx.lichSuDiem.create({
            data: {
              chi_nhanh_id: chiNhanhId,
              khach_hang_id: khachHang.id,
              loai: LoaiBienDongDiem.TICH_DIEM,
              so_diem: diemTich,
              so_du_sau: soDuDiemSau,
              hoa_don_id: hoaDon.id,
              nguoi_thuc_hien_id: nguoiBanId,
              ly_do: `Tích điểm hóa đơn ${hoaDon.ma_hd}`,
            },
          });
        }

        const chHanThang = await tx.cauHinh.findUnique({
          where: {
            chi_nhanh_id_ten_tham_so: {
              chi_nhanh_id: chiNhanhId,
              ten_tham_so: 'diem.han_dung_thang',
            },
          },
        });
        const soThangHanDiem = Math.max(1, Math.round(Number(chHanThang?.gia_tri ?? 6) || 6));
        const tinhHanMoi = (moc: Date) => {
          const d = new Date(moc.getTime());
          d.setMonth(d.getMonth() + soThangHanDiem);
          return d;
        };

        // Quy tắc gia hạn (chốt theo nghiệp vụ):
        // - Chỉ gia hạn mốc mới (now + N tháng) khi khách DÙNG (tiêu) điểm.
        // - Khi khách chỉ Tích điểm: chỉ khởi tạo mốc mới nếu khách chưa có hạn (trước đó 0 điểm).
        let hanSuDungMoi: Date | null = khachHang.han_su_dung_diem
          ? new Date(khachHang.han_su_dung_diem)
          : null;
        let ngaySuDungDiemMoi: Date | undefined = undefined;

        if (mucVoucherChon) {
          ngaySuDungDiemMoi = hienTai;
          hanSuDungMoi = soDuDiemSau > 0 ? tinhHanMoi(hienTai) : null;
        } else if (diemTich > 0 && soDuDiemSau > 0 && !hanSuDungMoi) {
          hanSuDungMoi = tinhHanMoi(hienTai);
        }

        await tx.khachHang.update({
          where: { id: khachHang.id },
          data: {
            diem_hien_co: soDuDiemSau,
            han_su_dung_diem: hanSuDungMoi,
            ...(ngaySuDungDiemMoi ? { ngay_su_dung_diem_cuoi: ngaySuDungDiemMoi } : {}),
            tong_tien_da_mua: { increment: BigInt(ketQuaTinhTien.soTienPhaiTra) },
            phien_ban: { increment: 1 },
          },
        });
      }

      // CQ-02: Nếu có giảm giá thủ công, bắt buộc tạo Cảnh báo cho Quản lý và ghi Nhật ký hệ thống
      let canhBaoGiamTay: { id: string; tongTienGiamTay: number; lyDo: string } | null = null;
      const tongTienGiamTay =
        ketQuaTinhTien.tongGiamTayDong + ketQuaTinhTien.tongGiamTayHoaDon;

      if (danhSachGiamTay.length > 0 && tongTienGiamTay > 0) {
        const lyDoGop = danhSachGiamTay.map((g) => g.lyDo.trim()).join('; ');
        const cb = await tx.canhBao.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            loai: LoaiCanhBao.GIAM_TAY,
            nhom_thong_bao: NhomThongBao.DON_HANG,
            muc_do_nghiem_trong: MucDoNghiemTrong.CANH_BAO,
            tieu_de: 'Giảm giá thủ công trên hóa đơn',
            muc_do: 1,
            noi_dung: `[CQ-02] Giảm giá thủ công ${tongTienGiamTay} đ trên hóa đơn ${hoaDon.ma_hd}. Lý do: ${lyDoGop}`,
          },
        });
        canhBaoGiamTay = {
          id: cb.id,
          tongTienGiamTay,
          lyDo: lyDoGop,
        };

        await tx.nhatKyHeThong.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            tai_khoan_id: nguoiBanId,
            hanh_dong: 'GIAM_GIA_THU_CONG',
            doi_tuong: 'hoa_don',
            doi_tuong_id: hoaDon.id,
            gia_tri_truoc: { tongThanhTienGoc: ketQuaTinhTien.tongThanhTienGoc },
            gia_tri_sau: {
              tongTienGiamTay,
              soTienPhaiTra: ketQuaTinhTien.soTienPhaiTra,
              nguoiDuyetId: nguoiDuyetId ?? null,
            },
            ly_do: lyDoGop,
            may_id: dto.maMay,
          },
        });
      }

      // 9. Ghi sự kiện BanHangXong vào su_kien_outbox
      await tx.suKienOutbox.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ten_su_kien: 'BanHangXong',
          noi_dung: {
            hoaDonId: hoaDon.id,
            maHd: hoaDon.ma_hd,
            caId: caSuDungId,
            khachHangId: khachHang?.id ?? null,
            tongTien: ketQuaTinhTien.soTienPhaiTra,
          },
        },
      });

      // Xây dựng thông tin in điểm trên hóa đơn (FR-KH-08)
      let thongTinDiemIn: {
        diemTich: number;
        diemDaDung: number;
        tongDiem: number;
        thongBaoDoiDiem?: string;
      } | null = null;

      if (khachHang) {
        const cacMucKichHoat = await tx.mucVoucher.findMany({
          where: { chi_nhanh_id: chiNhanhId, kich_hoat: true },
          orderBy: { so_diem_can: 'asc' },
        });
        const mucDoiDuoc = cacMucKichHoat.filter(
          (m) => m.so_diem_can <= soDuDiemSau,
        );
        const mucCaoNhat =
          mucDoiDuoc.length > 0 ? mucDoiDuoc[mucDoiDuoc.length - 1] : null;

        thongTinDiemIn = {
          diemTich,
          diemDaDung: diemDung,
          tongDiem: soDuDiemSau,
          ...(mucCaoNhat
            ? {
              thongBaoDoiDiem: `Bạn có ${soDuDiemSau} điểm, có thể đổi giảm ${Number(mucCaoNhat.so_tien_giam)} đ`,
            }
            : {}),
        };
      }

      const phanHoi = {
        id: hoaDon.id,
        maHd: hoaDon.ma_hd,
        caId: hoaDon.ca_id,
        mayId: hoaDon.may_id,
        thoiGian: hoaDon.thoi_gian.toISOString(),
        trangThai: hoaDon.trang_thai,
        boSungSauKetCa: hoaDon.bo_sung_sau_ket_ca,
        tongThanhTienGoc: ketQuaTinhTien.tongThanhTienGoc,
        tienGiam: tienGiamKhongVoucher,
        tienGiamVoucher: ketQuaTinhTien.tienGiamVoucher,
        soTienPhaiTra: ketQuaTinhTien.soTienPhaiTra,
        diemDung,
        diemTich,
        soLanIn: hoaDon.so_lan_in,
        chiTiet: danhSachChiTietDaLuu,
        thanhToan: danhSachThanhToanDaLuu,
        duLieuIn: {
          maHd: hoaDon.ma_hd,
          thoiGian: hoaDon.thoi_gian.toISOString(),
          banInLai: false,
          dongHang: danhSachChiTietDaLuu,
          tongTienHang: ketQuaTinhTien.tongThanhTienGoc,
          tienGiam: tienGiamKhongVoucher,
          tienGiamVoucher: ketQuaTinhTien.tienGiamVoucher,
          soTienPhaiTra: ketQuaTinhTien.soTienPhaiTra,
          thanhToan: danhSachThanhToanDaLuu,
          thongTinDiem: thongTinDiemIn,
        },
        _noiBo: {
          canhBaoGiamTay,
          khachHangId: khachHang?.id ?? null,
          soDuDiemSau,
        },
      };

      const { _noiBo, ...phanHoiCongKhai } = phanHoi;

      await tx.khoaChongTrung.create({
        data: {
          khoa: khoaChongTrung,
          pham_vi: 'HOA_DON',
          ket_qua: phanHoiCongKhai,
          het_han: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });

      return phanHoi;
    });

    // Phát cảnh báo giảm giá tay qua WebSocket cho Quản lý (CQ-02)
    if (ketQuaGiaoDich._noiBo.canhBaoGiamTay) {
      this.realtimeGateway.phatCanhBaoGiamTay({
        hoaDonId: ketQuaGiaoDich.id,
        maHd: ketQuaGiaoDich.maHd,
        nguoiBanId,
        soTienGiamTay: ketQuaGiaoDich._noiBo.canhBaoGiamTay.tongTienGiamTay,
        lyDo: ketQuaGiaoDich._noiBo.canhBaoGiamTay.lyDo,
      });
    }

    // Phát cập nhật điểm cho màn hình POS (SRS 4.4)
    if (ketQuaGiaoDich._noiBo.khachHangId) {
      this.realtimeGateway.phatCapNhatDiem(dto.maMay, {
        khachHangId: ketQuaGiaoDich._noiBo.khachHangId,
        diemHienCo: ketQuaGiaoDich._noiBo.soDuDiemSau,
      });
    }

    const { _noiBo, ...ketQuaCuoi } = ketQuaGiaoDich;
    return ketQuaCuoi;
  }

  /**
   * FR-BH-06: In lại hóa đơn (tăng so_lan_in, trả dữ liệu in có "Bản in lại", không tạo doanh thu mới, ghi nhật ký)
   */
  async inLaiHoaDon(chiNhanhId: string, nguoiDungId: string, id: string) {
    const hoaDon = await this.prisma.hoaDon.findFirst({
      where: { id, chi_nhanh_id: chiNhanhId },
      include: {
        chi_tiet_hoa_dons: {
          include: {
            hang_hoa: { select: { ten_hang: true } },
            don_vi: { select: { ten_dv: true } },
          },
        },
        thanh_toans: { include: { tien_mat: true } },
      },
    });

    if (!hoaDon) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy hóa đơn cần in lại',
      });
    }

    const capNhat = await this.prisma.$transaction(async (tx) => {
      const hd = await tx.hoaDon.update({
        where: { id: hoaDon.id },
        data: {
          so_lan_in: { increment: 1 },
          phien_ban: { increment: 1 },
        },
      });

      await tx.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: nguoiDungId,
          hanh_dong: 'IN_LAI_HOA_DON',
          doi_tuong: 'hoa_don',
          doi_tuong_id: hoaDon.id,
          gia_tri_truoc: { soLanIn: hoaDon.so_lan_in },
          gia_tri_sau: { soLanIn: hd.so_lan_in },
          ly_do: 'In lại hóa đơn tại quầy',
          may_id: hoaDon.may_id,
        },
      });

      return hd;
    });

    const soTienPhaiTra = Number(
      hoaDon.tong_tien - hoaDon.tien_giam - hoaDon.tien_giam_voucher,
    );

    return {
      id: hoaDon.id,
      maHd: hoaDon.ma_hd,
      soLanIn: capNhat.so_lan_in,
      banInLai: true,
      dongChuInLai: 'Bản in lại',
      soTienPhaiTra,
      duLieuIn: {
        maHd: hoaDon.ma_hd,
        thoiGian: hoaDon.thoi_gian.toISOString(),
        banInLai: true,
        dongChuInLai: 'Bản in lại',
        soLanIn: capNhat.so_lan_in,
        dongHang: hoaDon.chi_tiet_hoa_dons.map((ct) => ({
          id: ct.id,
          hangHoaId: ct.hang_hoa_id,
          tenHang: ct.hang_hoa.ten_hang,
          donViId: ct.don_vi_id,
          tenDonVi: ct.don_vi.ten_dv,
          soLuong: Number(ct.so_luong),
          donGia: Number(ct.don_gia),
          thanhTien: Number(ct.thanh_tien),
        })),
        tongTienHang: Number(hoaDon.tong_tien),
        tienGiam: Number(hoaDon.tien_giam),
        tienGiamVoucher: Number(hoaDon.tien_giam_voucher),
        soTienPhaiTra,
      },
    };
  }

  /**
   * FR-BH-05: Ghi nhật ký sự kiện POS theo lô (XOA_MON, HUY_DON_LUU_TAM, IN_LAI)
   */
  async ghiSuKienPos(
    chiNhanhId: string,
    nguoiDungId: string,
    dto: GhiSuKienPosDto,
  ) {
    const danhSach = dto.suKien ?? [];
    if (danhSach.length === 0) {
      return { soSuKienDaGhi: 0 };
    }

    await this.prisma.nhatKyHeThong.createMany({
      data: danhSach.map((sk) => ({
        chi_nhanh_id: chiNhanhId,
        tai_khoan_id: nguoiDungId,
        hanh_dong: `POS_${sk.loai}`,
        doi_tuong: 'pos_su_kien',
        doi_tuong_id: sk.hangHoaId ?? null,
        gia_tri_sau: {
          loai: sk.loai,
          hangHoaId: sk.hangHoaId ?? null,
          soLuong: sk.soLuong ?? null,
          thoiGianPos: sk.thoiGian ?? null,
        },
        ly_do: sk.lyDo ?? null,
        may_id: sk.mayId ?? null,
      })),
    });

    return { soSuKienDaGhi: danhSach.length };
  }

  /**
   * FR-BH-07: Danh sách hóa đơn (QUAN_LY xem tất cả; NHAN_VIEN chỉ xem hóa đơn do mình bán trong ca đang mở)
   */
  async layDanhSachHoaDon(
    chiNhanhId: string,
    nguoiDungId: string,
    vaiTro: string,
    boLoc: {
      caId?: string;
      khachHangId?: string;
      tuNgay?: string;
      denNgay?: string;
      loaiLoc?: 'NGAY' | 'THANG' | 'NAM';
      ngay?: string;
      thang?: string;
      nam?: string;
    },
  ) {
    const dieuKien: Record<string, unknown> = { chi_nhanh_id: chiNhanhId };

    if (vaiTro !== 'QUAN_LY') {
      const caDangMo = await this.prisma.caLamViec.findFirst({
        where: {
          chi_nhanh_id: chiNhanhId,
          nhan_vien_id: nguoiDungId,
          trang_thai: TrangThaiCa.DANG_MO,
        },
      });
      if (!caDangMo) {
        return [];
      }
      dieuKien.nguoi_ban_id = nguoiDungId;
      dieuKien.ca_id = caDangMo.id;
    } else {
      if (boLoc.caId) dieuKien.ca_id = boLoc.caId;
      if (boLoc.khachHangId) dieuKien.khach_hang_id = boLoc.khachHangId;

      // Tính mốc thời gian đầu/cuối theo múi giờ Việt Nam (UTC+7 / Asia/Ho_Chi_Minh)
      const locNgay: Record<string, Date> = {};
      if (boLoc.loaiLoc === 'NGAY' || (!boLoc.loaiLoc && boLoc.ngay)) {
        const ngayStr = (boLoc.ngay || '').trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(ngayStr)) {
          locNgay.gte = new Date(`${ngayStr}T00:00:00.000+07:00`);
          locNgay.lte = new Date(`${ngayStr}T23:59:59.999+07:00`);
        }
      } else if (boLoc.loaiLoc === 'THANG' || (!boLoc.loaiLoc && boLoc.thang)) {
        const thangRaw = (boLoc.thang || '').trim();
        let y = Number(boLoc.nam);
        let m = Number(thangRaw);
        if (/^\d{4}-\d{2}$/.test(thangRaw)) {
          const [ys, ms] = thangRaw.split('-');
          y = Number(ys);
          m = Number(ms);
        }
        if (Number.isInteger(y) && Number.isInteger(m) && m >= 1 && m <= 12) {
          const mm = String(m).padStart(2, '0');
          const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
          const dd = String(lastDay).padStart(2, '0');
          locNgay.gte = new Date(`${y}-${mm}-01T00:00:00.000+07:00`);
          locNgay.lte = new Date(`${y}-${mm}-${dd}T23:59:59.999+07:00`);
        }
      } else if (boLoc.loaiLoc === 'NAM' || (!boLoc.loaiLoc && boLoc.nam)) {
        const y = Number((boLoc.nam || '').trim());
        if (Number.isInteger(y) && y >= 2000 && y <= 2100) {
          locNgay.gte = new Date(`${y}-01-01T00:00:00.000+07:00`);
          locNgay.lte = new Date(`${y}-12-31T23:59:59.999+07:00`);
        }
      } else if (boLoc.tuNgay || boLoc.denNgay) {
        if (boLoc.tuNgay) {
          locNgay.gte = /^\d{4}-\d{2}-\d{2}$/.test(boLoc.tuNgay)
            ? new Date(`${boLoc.tuNgay}T00:00:00.000+07:00`)
            : new Date(boLoc.tuNgay);
        }
        if (boLoc.denNgay) {
          locNgay.lte = /^\d{4}-\d{2}-\d{2}$/.test(boLoc.denNgay)
            ? new Date(`${boLoc.denNgay}T23:59:59.999+07:00`)
            : new Date(boLoc.denNgay);
        }
      }

      if (locNgay.gte || locNgay.lte) {
        dieuKien.thoi_gian = locNgay;
      }
    }

    const danhSach = await this.prisma.hoaDon.findMany({
      where: dieuKien,
      include: {
        nguoi_ban: { select: { id: true, ho_ten: true } },
        thanh_toans: true,
      },
      orderBy: { thoi_gian: 'desc' },
      take: dieuKien.thoi_gian ? 2000 : 500,
    });

    return danhSach.map((hd) => ({
      id: hd.id,
      maHd: hd.ma_hd,
      thoiGian: hd.thoi_gian.toISOString(),
      caId: hd.ca_id,
      kenhBan: hd.kenh_ban,
      phiGiaoHang: Number(hd.phi_giao_hang ?? 0n),
      nguoiBanId: hd.nguoi_ban_id,
      tenThuNgan: hd.nguoi_ban?.ho_ten || '—',
      khachHangId: hd.khach_hang_id,
      tongTien: Number(hd.tong_tien),
      tienGiam: Number(hd.tien_giam),
      tienGiamVoucher: Number(hd.tien_giam_voucher),
      soTienPhaiTra: Number(
        hd.tong_tien + (hd.phi_giao_hang ?? 0n) - hd.tien_giam - hd.tien_giam_voucher,
      ),
      trangThai: hd.trang_thai,
      soLanIn: hd.so_lan_in,
      boSungSauKetCa: hd.bo_sung_sau_ket_ca,
    }));
  }

  /**
   * FR-DT-01: Tra cứu hóa đơn gốc để lập phiếu đổi trả
   */
  async traCuuHoaDonGoc(
    chiNhanhId: string,
    ma?: string,
    soDienThoai?: string,
  ) {
    const dieuKien: Record<string, unknown> = {
      chi_nhanh_id: chiNhanhId,
    };

    if (ma) {
      dieuKien.OR = [{ ma_hd: ma }, { id: ma }];
    } else if (soDienThoai) {
      const sdt = this.chuanHoaSoDienThoai(soDienThoai);
      dieuKien.khach_hang = { so_dien_thoai: sdt };
    } else {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Cần cung cấp mã hóa đơn hoặc số điện thoại khách hàng để tra cứu',
      });
    }

    const hoaDon = await this.prisma.hoaDon.findFirst({
      where: dieuKien,
      include: {
        chi_tiet_hoa_dons: {
          include: {
            hang_hoa: { select: { id: true, ma_hang: true, ten_hang: true } },
            don_vi: { select: { id: true, ten_dv: true } },
            chi_tiet_doi_tras: true,
          },
        },
        thanh_toans: true,
      },
      orderBy: { thoi_gian: 'desc' },
    });

    if (!hoaDon) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy hóa đơn gốc',
      });
    }

    return {
      id: hoaDon.id,
      maHd: hoaDon.ma_hd,
      thoiGian: hoaDon.thoi_gian.toISOString(),
      trangThai: hoaDon.trang_thai,
      soTienPhaiTra: Number(
        hoaDon.tong_tien - hoaDon.tien_giam - hoaDon.tien_giam_voucher,
      ),
      chiTiet: hoaDon.chi_tiet_hoa_dons.map((ct) => {
        const daTra = ct.chi_tiet_doi_tras.reduce(
          (sum, dt) => sum + Number(dt.so_luong),
          0,
        );
        return {
          id: ct.id,
          hangHoaId: ct.hang_hoa_id,
          tenHang: ct.hang_hoa.ten_hang,
          donViId: ct.don_vi_id,
          tenDonVi: ct.don_vi.ten_dv,
          soLuongDaBan: Number(ct.so_luong),
          soLuongDaTra: daTra,
          soLuongConCoTheTra: Number((Number(ct.so_luong) - daTra).toFixed(3)),
          donGia: Number(ct.don_gia),
          thanhTien: Number(ct.thanh_tien),
        };
      }),
    };
  }

  /**
   * FR-BH-07: Xem chi tiết hóa đơn
   */
  async layChiTietHoaDon(
    chiNhanhId: string,
    nguoiDungId: string,
    vaiTro: string,
    id: string,
  ) {
    const hoaDon = await this.prisma.hoaDon.findFirst({
      where: { id, chi_nhanh_id: chiNhanhId },
      include: {
        nguoi_ban: { select: { id: true, ho_ten: true, ma_tk: true } },
        khach_hang: { select: { id: true, ma_kh: true, ho_ten: true, so_dien_thoai: true } },
        chi_tiet_hoa_dons: {
          include: {
            hang_hoa: {
              select: {
                id: true,
                ma_hang: true,
                ma_vach: true,
                ten_hang: true,
                hinh_anh: true,
                nhom_hang: {
                  select: { ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
                },
              },
            },
            don_vi: { select: { id: true, ten_dv: true } },
            khuyen_mai: { select: { id: true, ma_km: true, ten_km: true } },
            phan_bo_los: true,
          },
        },
        thanh_toans: { include: { tien_mat: true } },
      },
    });

    if (!hoaDon) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy hóa đơn',
      });
    }

    if (vaiTro !== 'QUAN_LY' && hoaDon.nguoi_ban_id !== nguoiDungId) {
      throw new ForbiddenException({
        maLoi: 'KHONG_DU_QUYEN',
        thongDiep: 'Nhân viên chỉ được xem hóa đơn do mình lập',
      });
    }

    return {
      id: hoaDon.id,
      maHd: hoaDon.ma_hd,
      caId: hoaDon.ca_id,
      mayId: hoaDon.may_id,
      tenThuNgan: hoaDon.nguoi_ban?.ho_ten || '—',
      khachHang: hoaDon.khach_hang
        ? {
            id: hoaDon.khach_hang.id,
            maKh: hoaDon.khach_hang.ma_kh,
            hoTen: hoaDon.khach_hang.ho_ten,
            soDienThoai: hoaDon.khach_hang.so_dien_thoai,
          }
        : null,
      thoiGian: hoaDon.thoi_gian.toISOString(),
      kenhBan: hoaDon.kenh_ban,
      phiGiaoHang: Number(hoaDon.phi_giao_hang ?? 0n),
      trangThai: hoaDon.trang_thai,
      boSungSauKetCa: hoaDon.bo_sung_sau_ket_ca,
      tongThanhTienGoc: Number(hoaDon.tong_tien),
      tienGiam: Number(hoaDon.tien_giam),
      tienGiamVoucher: Number(hoaDon.tien_giam_voucher),
      soTienPhaiTra: Number(
        hoaDon.tong_tien +
          (hoaDon.phi_giao_hang ?? 0n) -
          hoaDon.tien_giam -
          hoaDon.tien_giam_voucher,
      ),
      diemDung: hoaDon.diem_dung,
      diemTich: hoaDon.diem_tich,
      soLanIn: hoaDon.so_lan_in,
      chiTiet: hoaDon.chi_tiet_hoa_dons.map((ct) => {
        const sl = Number(ct.so_luong);
        const donGia = Number(ct.don_gia);
        const thanhTien = Number(ct.thanh_tien);
        const thanhTienGoc = Math.round(sl * donGia);
        const giamGiaDong = Math.max(0, thanhTienGoc - thanhTien);
        return {
          id: ct.id,
          hangHoaId: ct.hang_hoa_id,
          maHang: ct.hang_hoa.ma_hang,
          maVach: ct.hang_hoa.ma_vach,
          tenHang: ct.hang_hoa.ten_hang,
          hinhAnh: ct.hang_hoa.hinh_anh ?? null,
          hinhAnhMacDinhNhom: ct.hang_hoa.nhom_hang?.hinh_anh_mac_dinh ?? null,
          maNhom: ct.hang_hoa.nhom_hang?.ma_nhom ?? null,
          tenNhom: ct.hang_hoa.nhom_hang?.ten_nhom ?? null,
          donViId: ct.don_vi_id,
          tenDonVi: ct.don_vi.ten_dv,
          soLuong: sl,
          donGia,
          giamGiaDong,
          tenKhuyenMai: ct.khuyen_mai?.ten_km || null,
          thanhTien,
        };
      }),
      thanhToan: hoaDon.thanh_toans.map((tt) => ({
        id: tt.id,
        phuongThuc: tt.phuong_thuc,
        soTien: Number(tt.so_tien),
        tienKhachDua: tt.tien_mat ? Number(tt.tien_mat.tien_khach_dua) : undefined,
        tienThoiLai: tt.tien_mat ? Number(tt.tien_mat.tien_thoi_lai) : undefined,
      })),
    };
  }

  /**
   * FR-DT-02 & D17, D18: Lập phiếu đổi trả hàng hóa
   * - Kiểm tra tổng số lượng trả không vượt số lượng đã bán (409 KHONG_DU_TON / VUOT_SO_LUONG_DA_BAN)
   * - Hàng CON_TOT: cộng lại vào lô gốc qua KhoService nếu lô còn hạn; nếu HONG_LOI hoặc lô hết hạn thì tạo phiếu hủy CHO_DUYET
   * - Thu hồi điểm đã tích tới sàn 0 và ghi phần thiếu vào lý do (D17)
   */
  async taoPhieuDoiTra(
    chiNhanhId: string,
    nguoiLapId: string,
    nguoiDuyetId: string | undefined,
    idempotencyKey: string | undefined,
    dto: TaoPhieuDoiTraDto,
  ) {
    if (!idempotencyKey || !idempotencyKey.trim()) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Thiếu header Idempotency-Key bắt buộc khi tạo phiếu đổi trả',
      });
    }

    if (!dto.lyDo || !dto.lyDo.trim()) {
      throw new UnprocessableEntityException({
        maLoi: 'THIEU_LY_DO',
        thongDiep: 'Bắt buộc nhập lý do đổi trả',
      });
    }

    const khoa = idempotencyKey.trim();
    const daXuLy = await this.prisma.khoaChongTrung.findUnique({
      where: { khoa_pham_vi: { khoa, pham_vi: 'PHIEU_DOI_TRA' } },
    });
    if (daXuLy && daXuLy.ket_qua) {
      return daXuLy.ket_qua;
    }

    const hoaDonGoc = await this.prisma.hoaDon.findFirst({
      where: { id: dto.hoaDonGocId, chi_nhanh_id: chiNhanhId },
      include: {
        chi_tiet_hoa_dons: {
          include: {
            don_vi: true,
            phan_bo_los: { include: { lo_hang: true } },
            chi_tiet_doi_tras: true,
          },
        },
      },
    });

    if (!hoaDonGoc) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy hóa đơn gốc',
      });
    }

    if (hoaDonGoc.trang_thai === TrangThaiHoaDon.DA_HUY) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: 'Hóa đơn gốc đã bị hủy, không thể lập phiếu đổi trả',
      });
    }

    const cauHinhDiem = await this.prisma.cauHinh.findUnique({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: 'diem.so_tien_moi_diem',
        },
      },
    });
    const soTienMoiDiem = Number(cauHinhDiem?.gia_tri ?? '10000');

    return this.prisma.$transaction(async (tx) => {
      const maPhieu = `DT-${Date.now().toString().slice(-8)}`;
      const phieuDoiTra = await tx.phieuDoiTra.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_phieu: maPhieu,
          hoa_don_goc_id: hoaDonGoc.id,
          hinh_thuc: dto.hinhThuc,
          ly_do: dto.lyDo.trim(),
          nguoi_lap_id: nguoiLapId,
          nguoi_duyet_id: nguoiDuyetId ?? nguoiLapId,
          tong_tien_hoan: 0n,
          tao_boi: nguoiLapId,
        },
      });

      let tongTienHoan = 0n;
      const danhSachDongHoan = [];
      const danhSachDongDeXuatHuy: Array<{
        loHangId: string;
        soLuongCoSo: number;
        lyDoChiTiet: LyDoChiTietHuyHang;
      }> = [];

      for (const dongDto of dto.dong) {
        const chiTietGoc = hoaDonGoc.chi_tiet_hoa_dons.find(
          (ct) => ct.id === dongDto.chiTietHoaDonId,
        );
        if (!chiTietGoc) {
          throw new NotFoundException({
            maLoi: 'KHONG_TIM_THAY',
            thongDiep: `Dòng chi tiết hóa đơn ${dongDto.chiTietHoaDonId} không thuộc hóa đơn gốc`,
          });
        }

        const slDaBan = Number(chiTietGoc.so_luong);
        const slDaTraTruoc = chiTietGoc.chi_tiet_doi_tras.reduce(
          (sum, dt) => sum + Number(dt.so_luong),
          0,
        );

        if (slDaTraTruoc + dongDto.soLuong > slDaBan + 0.0001) {
          throw new ConflictException({
            maLoi: 'KHONG_DU_TON',
            thongDiep: `Số lượng trả (${dongDto.soLuong}) vượt quá số lượng còn có thể trả (${slDaBan - slDaTraTruoc}) của dòng hàng`,
          });
        }

        // Tiền hoàn dòng = thanh_tien sau phân bổ * (soLuongTra / soLuongDaBan) (SRS 6.8 bước 8)
        const tienHoanDong = BigInt(
          lamTronNuaLen(
            (Number(chiTietGoc.thanh_tien) * dongDto.soLuong) / slDaBan,
          ),
        );
        tongTienHoan += tienHoanDong;

        const chiTietDt = await tx.chiTietDoiTra.create({
          data: {
            phieu_id: phieuDoiTra.id,
            chi_tiet_hoa_don_id: chiTietGoc.id,
            so_luong: dongDto.soLuong,
            tinh_trang_hang: dongDto.tinhTrangHang,
            thanh_tien: tienHoanDong,
            tao_boi: nguoiLapId,
          },
        });

        const heSoQuyDoi = Number(chiTietGoc.don_vi.he_so_quy_doi);
        let slCoSoCanXuLy = Number((dongDto.soLuong * heSoQuyDoi).toFixed(3));

        // Hoàn lại vào các lô gốc trong phan_bo_lo
        for (const pb of chiTietGoc.phan_bo_los) {
          if (slCoSoCanXuLy <= 0) break;
          const slLo = Math.min(slCoSoCanXuLy, Number(pb.so_luong));
          slCoSoCanXuLy = Number((slCoSoCanXuLy - slLo).toFixed(3));

          const loConHan =
            pb.lo_hang.trang_thai !== TrangThaiLo.HET_HAN &&
            (!pb.lo_hang.han_su_dung ||
              pb.lo_hang.han_su_dung.getTime() >= new Date().setHours(0, 0, 0, 0));

          if (dongDto.tinhTrangHang === 'CON_TOT' && loConHan) {
            await this.khoService.congKhoLoCuThe(tx, chiNhanhId, {
              loHangId: pb.lo_hang_id,
              hangHoaId: chiTietGoc.hang_hoa_id,
              soLuongCong: slLo,
              loaiBienDong: LoaiBienDongTon.DOI_TRA,
              chungTuLoai: 'PHIEU_DOI_TRA',
              chungTuId: phieuDoiTra.id,
              creatorName: nguoiLapId,
            });
          } else {
            // Hàng hỏng lỗi hoặc lô đã quá hạn -> cộng lại lô tạm thời rồi lập phiếu hủy CHO_DUYET
            await this.khoService.congKhoLoCuThe(tx, chiNhanhId, {
              loHangId: pb.lo_hang_id,
              hangHoaId: chiTietGoc.hang_hoa_id,
              soLuongCong: slLo,
              loaiBienDong: LoaiBienDongTon.DOI_TRA,
              chungTuLoai: 'PHIEU_DOI_TRA',
              chungTuId: phieuDoiTra.id,
              creatorName: nguoiLapId,
            });
            danhSachDongDeXuatHuy.push({
              loHangId: pb.lo_hang_id,
              soLuongCoSo: slLo,
              lyDoChiTiet: loConHan
                ? LyDoChiTietHuyHang.LOI
                : LyDoChiTietHuyHang.HET_HAN,
            });
          }
        }

        danhSachDongHoan.push({
          id: chiTietDt.id,
          chiTietHoaDonId: chiTietGoc.id,
          soLuong: Number(chiTietDt.so_luong),
          tinhTrangHang: chiTietDt.tinh_trang_hang,
          thanhTienHoan: Number(chiTietDt.thanh_tien),
        });
      }

      let phieuHuyDeXuatId: string | null = null;
      if (danhSachDongDeXuatHuy.length > 0) {
        const phieuHuy = await tx.phieuHuyHang.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            ma_phieu: `PH-DT-${Date.now().toString().slice(-6)}`,
            ly_do: `Đề xuất hủy hàng lỗi/quá hạn từ phiếu đổi trả ${maPhieu}`,
            nguoi_lap_id: nguoiLapId,
            trang_thai: TrangThaiPhieu.CHO_DUYET,
            tao_boi: nguoiLapId,
            chi_tiet_huy_hangs: {
              create: danhSachDongDeXuatHuy.map((dh) => ({
                lo_hang_id: dh.loHangId,
                so_luong: dh.soLuongCoSo,
                ly_do_chi_tiet: dh.lyDoChiTiet,
                tao_boi: nguoiLapId,
              })),
            },
          },
        });
        phieuHuyDeXuatId = phieuHuy.id;
      }

      await tx.phieuDoiTra.update({
        where: { id: phieuDoiTra.id },
        data: { tong_tien_hoan: tongTienHoan },
      });

      // FR-KH-11 & D17: Thu hồi điểm đã tích cho phần hàng trả (thu tới sàn 0 và ghi phần thiếu vào lý do)
      let diemThuHoi = 0;
      let diemThieuChuaThuDuoc = 0;

      if (hoaDonGoc.khach_hang_id && soTienMoiDiem > 0) {
        const kh = await tx.khachHang.findUnique({
          where: { id: hoaDonGoc.khach_hang_id },
        });
        if (kh) {
          const diemCanThuHoi = Math.floor(Number(tongTienHoan) / soTienMoiDiem);
          if (diemCanThuHoi > 0) {
            diemThuHoi = Math.min(kh.diem_hien_co, diemCanThuHoi);
            diemThieuChuaThuDuoc = Math.max(0, diemCanThuHoi - kh.diem_hien_co);
            const soDuMoi = kh.diem_hien_co - diemThuHoi;

            const lyDoThuHoi =
              diemThieuChuaThuDuoc > 0
                ? `Thu hồi điểm đổi trả phiếu ${maPhieu} (thu tới sàn 0 điểm, còn thiếu ${diemThieuChuaThuDuoc} điểm chưa thu hồi được)`
                : `Thu hồi điểm đổi trả phiếu ${maPhieu}`;

            await tx.lichSuDiem.create({
              data: {
                chi_nhanh_id: chiNhanhId,
                khach_hang_id: kh.id,
                loai: LoaiBienDongDiem.THU_HOI_DIEM,
                so_diem: -diemThuHoi,
                so_du_sau: soDuMoi,
                phieu_doi_tra_id: phieuDoiTra.id,
                nguoi_thuc_hien_id: nguoiLapId,
                ly_do: lyDoThuHoi,
              },
            });

            await tx.khachHang.update({
              where: { id: kh.id },
              data: {
                diem_hien_co: soDuMoi,
                phien_ban: { increment: 1 },
              },
            });
          }
        }
      }

      await tx.suKienOutbox.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ten_su_kien: 'DoiTraHoanTat',
          noi_dung: {
            phieuDoiTraId: phieuDoiTra.id,
            hoaDonGocId: hoaDonGoc.id,
            tongTienHoan: Number(tongTienHoan),
          },
        },
      });

      const phanHoi = {
        id: phieuDoiTra.id,
        maPhieu: phieuDoiTra.ma_phieu,
        hoaDonGocId: hoaDonGoc.id,
        hinhThuc: phieuDoiTra.hinh_thuc,
        tongTienHoan: Number(tongTienHoan),
        phuongThucHoanTien: 'TIEN_MAT', // D18: Hoàn tiền mặt từ két
        diemThuHoi,
        diemThieuChuaThuDuoc,
        phieuHuyDeXuatId,
        chiTiet: danhSachDongHoan,
      };

      await tx.khoaChongTrung.create({
        data: {
          khoa,
          pham_vi: 'PHIEU_DOI_TRA',
          ket_qua: phanHoi,
          het_han: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });

      return phanHoi;
    });
  }

  /**
   * FR-DT-03: Hủy hóa đơn đã thanh toán (bắt buộc quyền duyệt hoặc X-Token-Duyet, bắt buộc lý do, đảo kho và điểm)
   */
  async huyHoaDon(
    chiNhanhId: string,
    nguoiThucHienId: string,
    id: string,
    dto: HuyHoaDonDto,
  ) {
    if (!dto.lyDo || !dto.lyDo.trim()) {
      throw new UnprocessableEntityException({
        maLoi: 'THIEU_LY_DO',
        thongDiep: 'Bắt buộc nhập lý do khi hủy hóa đơn',
      });
    }

    const hoaDon = await this.prisma.hoaDon.findFirst({
      where: { id, chi_nhanh_id: chiNhanhId },
      include: {
        chi_tiet_hoa_dons: {
          include: { phan_bo_los: true },
        },
      },
    });

    if (!hoaDon) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy hóa đơn cần hủy',
      });
    }

    if (hoaDon.trang_thai === TrangThaiHoaDon.DA_HUY) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: 'Hóa đơn này đã ở trạng thái DA_HUY',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      // 1. Cộng lại tồn các lô đã trừ qua KhoService
      for (const ct of hoaDon.chi_tiet_hoa_dons) {
        for (const pb of ct.phan_bo_los) {
          await this.khoService.congKhoLoCuThe(tx, chiNhanhId, {
            loHangId: pb.lo_hang_id,
            hangHoaId: ct.hang_hoa_id,
            soLuongCong: Number(pb.so_luong),
            loaiBienDong: LoaiBienDongTon.DOI_TRA,
            chungTuLoai: 'HUY_HOA_DON',
            chungTuId: hoaDon.id,
            creatorName: nguoiThucHienId,
          });
        }
      }

      // 2. Hoàn điểm đã dùng (HOAN_DIEM) và thu hồi điểm đã tích (THU_HOI_DIEM, sàn 0 theo D17)
      if (hoaDon.khach_hang_id) {
        const kh = await tx.khachHang.findUnique({
          where: { id: hoaDon.khach_hang_id },
        });
        if (kh) {
          let soDu = kh.diem_hien_co;

          if (hoaDon.diem_dung > 0) {
            soDu += hoaDon.diem_dung;
            await tx.lichSuDiem.create({
              data: {
                chi_nhanh_id: chiNhanhId,
                khach_hang_id: kh.id,
                loai: LoaiBienDongDiem.HOAN_DIEM,
                so_diem: hoaDon.diem_dung,
                so_du_sau: soDu,
                hoa_don_id: hoaDon.id,
                nguoi_thuc_hien_id: nguoiThucHienId,
                ly_do: `Hoàn điểm voucher do hủy hóa đơn ${hoaDon.ma_hd}`,
              },
            });
          }

          if (hoaDon.diem_tich > 0) {
            const diemThuHoi = Math.min(soDu, hoaDon.diem_tich);
            const diemThieu = Math.max(0, hoaDon.diem_tich - soDu);
            soDu -= diemThuHoi;

            await tx.lichSuDiem.create({
              data: {
                chi_nhanh_id: chiNhanhId,
                khach_hang_id: kh.id,
                loai: LoaiBienDongDiem.THU_HOI_DIEM,
                so_diem: -diemThuHoi,
                so_du_sau: soDu,
                hoa_don_id: hoaDon.id,
                nguoi_thuc_hien_id: nguoiThucHienId,
                ly_do:
                  diemThieu > 0
                    ? `Thu hồi điểm do hủy hóa đơn ${hoaDon.ma_hd} (thu tới sàn 0, còn thiếu ${diemThieu} điểm)`
                    : `Thu hồi điểm do hủy hóa đơn ${hoaDon.ma_hd}`,
              },
            });
          }

          await tx.khachHang.update({
            where: { id: kh.id },
            data: {
              diem_hien_co: soDu,
              phien_ban: { increment: 1 },
            },
          });
        }
      }

      // 3. Đặt trạng thái DA_HUY (không xóa vật lý)
      const capNhat = await tx.hoaDon.update({
        where: { id: hoaDon.id },
        data: {
          trang_thai: TrangThaiHoaDon.DA_HUY,
          huy_boi_id: nguoiThucHienId,
          huy_ly_do: dto.lyDo.trim(),
          phien_ban: { increment: 1 },
        },
      });

      await tx.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: nguoiThucHienId,
          hanh_dong: 'HUY_HOA_DON',
          doi_tuong: 'hoa_don',
          doi_tuong_id: hoaDon.id,
          gia_tri_truoc: { trangThai: hoaDon.trang_thai },
          gia_tri_sau: { trangThai: TrangThaiHoaDon.DA_HUY },
          ly_do: dto.lyDo.trim(),
          may_id: hoaDon.may_id,
        },
      });

      await tx.suKienOutbox.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ten_su_kien: 'HoaDonDaHuy',
          noi_dung: {
            hoaDonId: hoaDon.id,
            maHd: hoaDon.ma_hd,
            lyDo: dto.lyDo.trim(),
          },
        },
      });

      return {
        id: capNhat.id,
        maHd: capNhat.ma_hd,
        trangThai: capNhat.trang_thai,
        huyBoiId: capNhat.huy_boi_id,
        huyLyDo: capNhat.huy_ly_do,
      };
    });
  }

  private chuanHoaSoDienThoai(sdt: string): string {
    let chuan = sdt.replace(/\s+/g, '');
    if (chuan.startsWith('+84')) {
      chuan = '0' + chuan.slice(3);
    }
    return chuan;
  }
}
