import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import {
  HinhThucNhanHangOnline,
  KenhBanHang,
  LoaiBienDongDiem,
  LoaiCanhBao,
  LoaiDieuKienKhuyenMai,
  LoaiHang,
  LoaiKhuyenMai,
  MucDoNghiemTrong,
  NhomThongBao,
  PhuongThucTT,
  PhuongThucThanhToanOnline,
  Prisma,
  TrangThaiDonHangOnline,
  TrangThaiHoaDon,
  TrangThaiLo,
  TrangThaiQR,
  TrangThaiThanhToanOnline,
} from '@prisma/client';
import {
  CAU_HINH_PHI_SHIP_MAC_DINH,
  DIA_CHI_CUA_HANG_MAC_DINH,
  TOA_DO_CUA_HANG_MAC_DINH,
  kiemTraNgayMuonNhanHopLe,
  lamTronNuaLen,
  layNgayHienTaiVn,
  tinhKhuyenMaiDongTotNhat,
  tinhPhiShipTheoKhoangCach,
  tinhTienGiamKhuyenMaiHoaDon,
  type CauHinhPhiShip,
  type DanhMucStorefront,
  type DonHangOnlineView,
  type DonViSanPhamStorefront,
  type KetQuaDanhSachSanPhamStorefront,
  type KetQuaTinhThuGioHangStorefront,
  type KhuyenMaiApDung,
  type KhuyenMaiHoaDonInput,
  type KhuyenMaiStorefront,
  type MocThoiGianDonOnline,
  type SanPhamStorefront,
  type ThongTinCuaHangStorefront,
  type TienDoUuDaiStorefront,
  type ToaDoDiaLy,
} from '@sieuthi/shared';
import { PrismaService } from '../../common/prisma/prisma.service';
import { DinhViBanDoService } from '../../common/services/dinh-vi-ban-do.service';
import {
  DICH_VU_THANH_TOAN_PORT,
  type DichVuThanhToan,
} from '../../ports/dich-vu-thanh-toan.port';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import { KhoService } from '../kho/kho.service';
import {
  type CapNhatTrangThaiDonOnlineDto,
  type DinhViNguocDto,
  type DongGioHangOnlineDto,
  type KhachHuyDonOnlineDto,
  type TaoDonHangOnlineDto,
  type TinhPhiShipOnlineDto,
  type TinhThuGioHangStorefrontDto,
  type TruyVanSanPhamStorefrontDto,
  type XacNhanThanhToanTayDonOnlineDto,
} from './dto/ban-hang-online.dto';

function boDau(str?: string | null): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function chuanHoaSoDienThoaiVn(sdtRaw: string): string {
  let sdt = (sdtRaw || '').replace(/[\s.\-()]/g, '').trim();
  if (sdt.startsWith('+84')) {
    sdt = '0' + sdt.slice(3);
  } else if (sdt.startsWith('84') && sdt.length >= 11) {
    sdt = '0' + sdt.slice(2);
  }
  return sdt;
}

@Injectable()
export class BanHangOnlineService {
  private readonly dinhViBanDo: DinhViBanDoService;

  constructor(
    private readonly prisma: PrismaService,
    private readonly khoService: KhoService,
    @Inject(DICH_VU_THANH_TOAN_PORT)
    private readonly dichVuThanhToan: DichVuThanhToan,
    private readonly realtimeGateway: RealtimeGateway,
    dinhViBanDo?: DinhViBanDoService,
  ) {
    this.dinhViBanDo = dinhViBanDo ?? new DinhViBanDoService();
  }

  private docSoCauHinh(val: string | undefined, macDinh: number, min = 0): number {
    if (val === undefined || val === null || val.trim() === '') return macDinh;
    const n = Number(val);
    if (!Number.isFinite(n)) return macDinh;
    return Math.max(min, n);
  }

  private docCauHinhVanChuyen(mapCh: Map<string, string>): {
    diaChiCuaHang: string;
    viDoCuaHang: number | null;
    kinhDoCuaHang: number | null;
    phiShip: CauHinhPhiShip;
  } {
    const diaChiCuaHang =
      mapCh.get('dia_chi_cua_hang') ||
      mapCh.get('cua_hang.dia_chi') ||
      DIA_CHI_CUA_HANG_MAC_DINH;

    const viDoRaw = mapCh.get('vi_do_cua_hang');
    const kinhDoRaw = mapCh.get('kinh_do_cua_hang');
    const viDoParsed =
      viDoRaw !== undefined && viDoRaw.trim() !== '' ? Number(viDoRaw) : TOA_DO_CUA_HANG_MAC_DINH.viDo;
    const kinhDoParsed =
      kinhDoRaw !== undefined && kinhDoRaw.trim() !== ''
        ? Number(kinhDoRaw)
        : TOA_DO_CUA_HANG_MAC_DINH.kinhDo;

    const viDoCuaHang =
      Number.isFinite(viDoParsed) && viDoParsed >= -90 && viDoParsed <= 90 ? viDoParsed : null;
    const kinhDoCuaHang =
      Number.isFinite(kinhDoParsed) && kinhDoParsed >= -180 && kinhDoParsed <= 180
        ? kinhDoParsed
        : null;

    const phiShipCoBan = lamTronNuaLen(
      this.docSoCauHinh(
        mapCh.get('phi_ship_co_ban') ?? mapCh.get('online.phi_giao_hang'),
        CAU_HINH_PHI_SHIP_MAC_DINH.phiShipCoBan,
      ),
    );
    const kmCoBan = this.docSoCauHinh(
      mapCh.get('km_co_ban'),
      CAU_HINH_PHI_SHIP_MAC_DINH.kmCoBan,
    );
    const donGiaMoiKm = lamTronNuaLen(
      this.docSoCauHinh(
        mapCh.get('don_gia_moi_km'),
        CAU_HINH_PHI_SHIP_MAC_DINH.donGiaMoiKm,
      ),
    );
    const banKinhToiDaKm = this.docSoCauHinh(
      mapCh.get('ban_kinh_toi_da_km'),
      CAU_HINH_PHI_SHIP_MAC_DINH.banKinhToiDaKm,
      0.1,
    );
    const nguongMienPhiShip = lamTronNuaLen(
      this.docSoCauHinh(
        mapCh.get('nguong_mien_phi_ship') ?? mapCh.get('online.mien_phi_giao_tu'),
        CAU_HINH_PHI_SHIP_MAC_DINH.nguongMienPhiShip,
      ),
    );

    return {
      diaChiCuaHang,
      viDoCuaHang,
      kinhDoCuaHang,
      phiShip: {
        phiShipCoBan,
        kmCoBan,
        donGiaMoiKm,
        banKinhToiDaKm,
        nguongMienPhiShip,
      },
    };
  }

  private async xacDinhKhoangCachVaToaDo(
    cauHinhVc: ReturnType<BanHangOnlineService['docCauHinhVanChuyen']>,
    hinhThucNhan: HinhThucNhanHangOnline,
    diaChi?: string | null,
    viDo?: number | null,
    kinhDo?: number | null,
  ): Promise<{
    khoangCachKm: number | null;
    viDoGiao: number | null;
    kinhDoGiao: number | null;
    nguonKhoangCach: 'OSRM' | 'HAVERSINE' | null;
  }> {
    if (hinhThucNhan === HinhThucNhanHangOnline.NHAN_TAI_QUAY) {
      return {
        khoangCachKm: null,
        viDoGiao: null,
        kinhDoGiao: null,
        nguonKhoangCach: null,
      };
    }

    let toaDoKhach: ToaDoDiaLy | null = null;
    if (
      typeof viDo === 'number' &&
      typeof kinhDo === 'number' &&
      Number.isFinite(viDo) &&
      Number.isFinite(kinhDo) &&
      viDo >= -90 &&
      viDo <= 90 &&
      kinhDo >= -180 &&
      kinhDo <= 180
    ) {
      toaDoKhach = {
        viDo: Math.round(viDo * 1e7) / 1e7,
        kinhDo: Math.round(kinhDo * 1e7) / 1e7,
      };
    } else if (diaChi && diaChi.trim().length >= 5) {
      const kqTim = await this.dinhViBanDo.timToaDoTuDiaChi(diaChi.trim());
      if (kqTim) {
        toaDoKhach = { viDo: kqTim.viDo, kinhDo: kqTim.kinhDo };
      }
    }

    if (
      !toaDoKhach ||
      cauHinhVc.viDoCuaHang === null ||
      cauHinhVc.kinhDoCuaHang === null
    ) {
      return {
        khoangCachKm: null,
        viDoGiao: toaDoKhach?.viDo ?? null,
        kinhDoGiao: toaDoKhach?.kinhDo ?? null,
        nguonKhoangCach: null,
      };
    }

    const kqDuong = await this.dinhViBanDo.tinhQuangDuongKm(
      { viDo: cauHinhVc.viDoCuaHang, kinhDo: cauHinhVc.kinhDoCuaHang },
      toaDoKhach,
    );

    return {
      khoangCachKm: kqDuong.khoangCachKm,
      viDoGiao: toaDoKhach.viDo,
      kinhDoGiao: toaDoKhach.kinhDo,
      nguonKhoangCach: kqDuong.nguon,
    };
  }

  private tinhNgayHomNayVn(): Date {
    const vnMs = Date.now() + 7 * 3600 * 1000;
    const ngayStr = new Date(vnMs).toISOString().slice(0, 10);
    return new Date(`${ngayStr}T00:00:00.000Z`);
  }

  private async layChiNhanhStorefront(maChiNhanh?: string) {
    const cn = maChiNhanh?.trim()
      ? await this.prisma.chiNhanh.findUnique({ where: { ma: maChiNhanh.trim() } })
      : await this.prisma.chiNhanh.findFirst({ orderBy: { tao_luc: 'asc' } });

    if (!cn) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy chi nhánh hoạt động của hệ thống',
      });
    }
    return cn;
  }

  private async docMapCauHinh(txOrPrisma: any, chiNhanhId: string): Promise<Map<string, string>> {
    const ds = await txOrPrisma.cauHinh.findMany({
      where: { chi_nhanh_id: chiNhanhId },
      select: { ten_tham_so: true, gia_tri: true },
    });
    return new Map(ds.map((x: { ten_tham_so: string; gia_tri: string }) => [x.ten_tham_so, x.gia_tri]));
  }

  /**
   * Tính tổng tồn đang giữ chỗ (đơn vị cơ sở) của các đơn online chưa hoàn thành/chưa hủy.
   * Tự động tách thành phần nếu sản phẩm đặt là COMBO.
   */
  async tinhMapTonDangGiuOnline(
    txOrPrisma: any,
    chiNhanhId: string,
    boQuaDonId?: string,
  ): Promise<Map<string, number>> {
    const cacChiTiet = await txOrPrisma.chiTietDonHangOnline.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        ...(boQuaDonId ? { don_hang_online_id: { not: boQuaDonId } } : {}),
        don_hang_online: {
          trang_thai: {
            in: [
              TrangThaiDonHangOnline.CHO_XAC_NHAN,
              TrangThaiDonHangOnline.DANG_CHUAN_BI,
              TrangThaiDonHangOnline.DANG_GIAO,
            ],
          },
        },
      },
      select: {
        hang_hoa_id: true,
        so_luong_quy_doi: true,
        hang_hoa: {
          select: {
            loai_hang: true,
            combo_root: {
              select: {
                chi_tiet_combos: {
                  select: { hang_hoa_id: true, so_luong: true },
                },
              },
            },
          },
        },
      },
    });

    const map = new Map<string, number>();
    for (const ct of cacChiTiet) {
      const slCoSo = Number(ct.so_luong_quy_doi || 0);
      if (slCoSo <= 0) continue;

      if (
        ct.hang_hoa?.loai_hang === LoaiHang.COMBO &&
        ct.hang_hoa.combo_root?.chi_tiet_combos?.length
      ) {
        for (const tp of ct.hang_hoa.combo_root.chi_tiet_combos) {
          const slTp = Number((slCoSo * Number(tp.so_luong)).toFixed(3));
          map.set(tp.hang_hoa_id, Number(((map.get(tp.hang_hoa_id) ?? 0) + slTp).toFixed(3)));
        }
      } else {
        map.set(ct.hang_hoa_id, Number(((map.get(ct.hang_hoa_id) ?? 0) + slCoSo).toFixed(3)));
      }
    }
    return map;
  }

  private async layKhuyenMaiHieuLucNoiBo(txOrPrisma: any, chiNhanhId: string) {
    const now = new Date();
    const dauNgay = new Date(now);
    dauNgay.setHours(0, 0, 0, 0);

    const ds = await txOrPrisma.khuyenMai.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        da_xoa_luc: null,
        da_xoa_vinh_vien_luc: null,
        trang_thai: 'HIEU_LUC',
        ngay_bd: { lte: now },
        ngay_kt: { gte: dauNgay },
      },
      select: {
        id: true,
        ma_km: true,
        ten_km: true,
        loai: true,
        don_vi_giam: true,
        muc_giam: true,
        muc_giam_toi_da: true,
        loai_dieu_kien: true,
        gia_tri_don_toi_thieu: true,
        ngay_bd: true,
        ngay_kt: true,
        ap_dung_theo_lo: true,
        nhom_hang_id: true,
        hang_hoa_id: true,
        nhom_hang: { select: { id: true, ten_nhom: true } },
        hang_hoa: { select: { id: true, ten_hang: true } },
      },
      orderBy: [{ loai: 'asc' }, { ngay_kt: 'asc' }],
    });

    return ds.filter((km: any) => {
      const kt = new Date(km.ngay_kt);
      if (
        kt.getHours() === 0 &&
        kt.getMinutes() === 0 &&
        kt.getSeconds() === 0 &&
        kt.getMilliseconds() === 0
      ) {
        kt.setHours(23, 59, 59, 999);
      }
      return kt.getTime() >= now.getTime();
    });
  }

  // ============================================================================
  // 1. API CÔNG KHAI STOREFRONT (/api/v1/storefront/...)
  // ============================================================================

  async layThongTinCuaHang(maChiNhanh?: string): Promise<ThongTinCuaHangStorefront> {
    const cn = await this.layChiNhanhStorefront(maChiNhanh);
    const mapCh = await this.docMapCauHinh(this.prisma, cn.id);
    const chVc = this.docCauHinhVanChuyen(mapCh);

    return {
      chiNhanhId: cn.id,
      maChiNhanh: cn.ma,
      tenCuaHang: mapCh.get('cua_hang.ten') || cn.ten || 'KeyMart — Siêu thị tươi sạch mỗi ngày',
      diaChi: chVc.diaChiCuaHang,
      viDoCuaHang: chVc.viDoCuaHang,
      kinhDoCuaHang: chVc.kinhDoCuaHang,
      hotline: mapCh.get('cua_hang.hotline') || '1900 8899',
      email: mapCh.get('cua_hang.email') || 'hotro@keymart.vn',
      gioMoCua: mapCh.get('cua_hang.gio_mo_cua') || '07:00 - 22:00 (Thứ 2 - Chủ nhật)',
      phiGiaoHangCoBan: chVc.phiShip.phiShipCoBan,
      kmCoBan: chVc.phiShip.kmCoBan,
      donGiaMoiKm: chVc.phiShip.donGiaMoiKm,
      banKinhToiDaKm: chVc.phiShip.banKinhToiDaKm,
      mienPhiGiaoTu: chVc.phiShip.nguongMienPhiShip,
      soTienMoiDiem: Math.max(1000, Number(mapCh.get('diem.so_tien_moi_diem') ?? 10000)),
    };
  }

  async tinhPhiShipOnline(dto: TinhPhiShipOnlineDto, maChiNhanh?: string) {
    const cn = await this.layChiNhanhStorefront(maChiNhanh);
    const mapCh = await this.docMapCauHinh(this.prisma, cn.id);
    const chVc = this.docCauHinhVanChuyen(mapCh);
    const hinhThucNhan = dto.hinhThucNhan ?? HinhThucNhanHangOnline.GIAO_TAN_NOI;

    const viTri = await this.xacDinhKhoangCachVaToaDo(
      chVc,
      hinhThucNhan,
      dto.diaChi,
      dto.viDo,
      dto.kinhDo,
    );

    const kqPhi = tinhPhiShipTheoKhoangCach({
      khoangCachKm: viTri.khoangCachKm,
      tongTienHang: dto.tongTienHang,
      hinhThucNhan,
      cauHinh: chVc.phiShip,
    });

    return {
      khoangCachKm: kqPhi.khoangCachKm,
      phiShip: kqPhi.phiShip,
      duocMienPhiShip: kqPhi.duocMienPhiShip,
      lyDo: kqPhi.lyDo,
      vuotBanKinh: kqPhi.vuotBanKinh,
      conThieuDeMienPhi: kqPhi.conThieuDeMienPhi,
      viDoGiao: viTri.viDoGiao,
      kinhDoGiao: viTri.kinhDoGiao,
      nguonKhoangCach: viTri.nguonKhoangCach,
    };
  }

  async dinhViNguocOnline(dto: DinhViNguocDto) {
    const diaChiGoiY = await this.dinhViBanDo.layDiaChiTuToaDo(dto.viDo, dto.kinhDo);
    return { diaChiGoiY };
  }

  async layDanhMucStorefront(maChiNhanh?: string): Promise<DanhMucStorefront[]> {
    const cn = await this.layChiNhanhStorefront(maChiNhanh);

    const dsNhom = await this.prisma.nhomHang.findMany({
      where: {
        chi_nhanh_id: cn.id,
        da_xoa_luc: null,
        da_xoa_vinh_vien_luc: null,
        trang_thai: 'DANG_BAN',
      },
      select: {
        id: true,
        ma_nhom: true,
        ten_nhom: true,
        mo_ta: true,
        hinh_anh_mac_dinh: true,
        _count: {
          select: {
            hang_hoas: {
              where: {
                da_xoa_luc: null,
                da_xoa_vinh_vien_luc: null,
                trang_thai: 'DANG_BAN',
                hien_thi_online: true,
                loai_hang: { not: LoaiHang.DICH_VU },
              },
            },
          },
        },
      },
      orderBy: { ma_nhom: 'asc' },
    });

    return dsNhom
      .map((n) => ({
        id: n.id,
        maNhom: n.ma_nhom,
        tenNhom: n.ten_nhom,
        moTa: n.mo_ta ?? null,
        hinhAnhMacDinh: n.hinh_anh_mac_dinh ?? null,
        soSanPhamOnline: n._count.hang_hoas,
      }))
      .filter((n) => n.soSanPhamOnline > 0)
      .sort((a, b) => {
        const aCoMoTa = a.moTa ? 1 : 0;
        const bCoMoTa = b.moTa ? 1 : 0;
        if (bCoMoTa !== aCoMoTa) return bCoMoTa - aCoMoTa;
        if (b.soSanPhamOnline !== a.soSanPhamOnline) {
          return b.soSanPhamOnline - a.soSanPhamOnline;
        }
        return a.tenNhom.localeCompare(b.tenNhom, 'vi');
      });
  }

  async layKhuyenMaiStorefront(maChiNhanh?: string): Promise<KhuyenMaiStorefront[]> {
    const cn = await this.layChiNhanhStorefront(maChiNhanh);
    const dsKm = await this.layKhuyenMaiHieuLucNoiBo(this.prisma, cn.id);

    return dsKm
      .filter(
        (km: any) =>
          !km.ap_dung_theo_lo &&
          km.loai !== LoaiKhuyenMai.COMBO,
      )
      .map((km: any) => ({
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
        phamVi: km.hang_hoa_id
          ? 'SAN_PHAM'
          : km.nhom_hang_id
            ? 'NHOM_HANG'
            : 'TOAN_CUA_HANG',
        nhomHangId: km.nhom_hang_id ?? null,
        tenNhom: km.nhom_hang?.ten_nhom ?? null,
        hangHoaId: km.hang_hoa_id ?? null,
        tenHang: km.hang_hoa?.ten_hang ?? null,
      }));
  }

  private mapHangHoaSangStorefront(
    h: any,
    tonThucTeMap: Map<string, number>,
    dsKmDong: any[],
    nguongAnToanMacDinh: number,
    homNayVn: Date,
  ): SanPhamStorefront {
    const tonKhaDungCoSo = tonThucTeMap.get(h.id) ?? 0;
    const nguongSapHet = 10;
    const trangThaiTon: 'CON_HANG' | 'SAP_HET' | 'HET_HANG' =
      tonKhaDungCoSo <= 0
        ? 'HET_HANG'
        : tonKhaDungCoSo <= nguongSapHet
          ? 'SAP_HET'
          : 'CON_HANG';

    // Khuyến mãi dòng áp dụng cho sản phẩm này (không xét KM theo lô nội bộ)
    const kmUngVien: KhuyenMaiApDung[] = dsKmDong
      .filter(
        (km) =>
          !km.ap_dung_theo_lo &&
          (km.hang_hoa_id === h.id ||
            (km.nhom_hang_id === h.nhom_hang_id && km.hang_hoa_id === null) ||
            (km.hang_hoa_id === null && km.nhom_hang_id === null)),
      )
      .map((km) => ({
        id: km.id,
        maKm: km.ma_km,
        tenKm: km.ten_km,
        loai: km.loai as 'GIAM_PHAN_TRAM' | 'GIAM_SO_TIEN' | 'HA_GIA',
        donViGiam: km.don_vi_giam as 'PHAN_TRAM' | 'SO_TIEN',
        mucGiam: Number(km.muc_giam),
        mucGiamToiDa: km.muc_giam_toi_da !== null ? Number(km.muc_giam_toi_da) : undefined,
        loaiDieuKien: km.loai_dieu_kien as 'TAT_CA' | 'DON_TOI_THIEU',
        giaTriDonToiThieu: Number(km.gia_tri_don_toi_thieu),
      }));

    const donViList: DonViSanPhamStorefront[] = (h.don_vi_quy_dois || []).map((dv: any) => {
      const heSo = Number(dv.he_so_quy_doi) || 1;
      const giaBanGoc =
        h.loai_hang === LoaiHang.COMBO && h.combo_root
          ? Number(h.combo_root.gia_combo)
          : Number(dv.gia_ban);

      // Ưu tiên tính KM áp dụng tất cả ngay trên thẻ sản phẩm; nếu chỉ có KM đơn tối thiểu thì gắn nhãn điều kiện
      const kmTatCa = kmUngVien.filter((k) => (k.loaiDieuKien ?? 'TAT_CA') === 'TAT_CA');
      const { tienGiam, kmChon } = tinhKhuyenMaiDongTotNhat(
        giaBanGoc,
        giaBanGoc,
        1,
        kmTatCa,
        giaBanGoc,
      );

      let kmHienThi = kmChon;
      const giaSauKhuyenMai = Math.max(0, giaBanGoc - tienGiam);
      const phanTramGiam =
        giaBanGoc > 0 && tienGiam > 0 ? Math.round((tienGiam * 100) / giaBanGoc) : 0;

      if (!kmHienThi && kmUngVien.length > 0) {
        kmHienThi = kmUngVien[0];
      }

      const soLuongKhaDungQuyDoi =
        h.loai_hang === LoaiHang.CAN_KY
          ? Number((tonKhaDungCoSo / heSo).toFixed(3))
          : Math.floor((tonKhaDungCoSo + 1e-9) / heSo);

      const conHang =
        h.loai_hang === LoaiHang.CAN_KY
          ? soLuongKhaDungQuyDoi >= 0.05
          : soLuongKhaDungQuyDoi >= 1;

      return {
        id: dv.id,
        maDv: dv.ma_dv,
        tenDv: dv.ten_dv,
        heSoQuyDoi: heSo,
        laCoSo: Boolean(dv.la_co_so),
        giaBanGoc,
        giaSauKhuyenMai,
        tienGiamMoiDonVi: tienGiam,
        phanTramGiam,
        tenKhuyenMai: kmHienThi?.tenKm ?? null,
        khuyenMaiId: kmHienThi?.id ?? null,
        loaiDieuKienKhuyenMai: kmHienThi?.loaiDieuKien ?? null,
        giaTriDonToiThieuKhuyenMai: kmHienThi?.giaTriDonToiThieu ?? 0,
        soLuongKhaDungQuyDoi: Math.max(0, soLuongKhaDungQuyDoi),
        conHang,
      };
    });

    // Tìm hạn sử dụng gần nhất (FEFO) của lô còn tồn & còn hạn (TUYỆT ĐỐI KHÔNG chọn gia_von)
    const loConTon = (h.lo_hangs || [])
      .filter((l: any) => Number(l.so_luong_ton) > 0)
      .sort((a: any, b: any) => {
        if (a.han_su_dung && b.han_su_dung) {
          return a.han_su_dung.getTime() - b.han_su_dung.getTime();
        }
        if (a.han_su_dung) return -1;
        if (b.han_su_dung) return 1;
        return a.ngay_nhap.getTime() - b.ngay_nhap.getTime();
      });

    const hsdDate: Date | null = loConTon.find((l: any) => l.han_su_dung)?.han_su_dung ?? null;
    const hanSuDungGanNhat = hsdDate ? hsdDate.toISOString().slice(0, 10) : null;
    const soNgayConHanGanNhat = hsdDate
      ? Math.max(0, Math.round((hsdDate.getTime() - homNayVn.getTime()) / 86400000))
      : null;

    const dvCoKm = donViList.find((d) => d.tienGiamMoiDonVi > 0 || d.khuyenMaiId !== null);
    const coKhuyenMai = Boolean(dvCoKm);
    let nhanKhuyenMai: string | null = null;
    if (dvCoKm) {
      if (dvCoKm.phanTramGiam > 0) {
        nhanKhuyenMai = `-${dvCoKm.phanTramGiam}%`;
      } else if (dvCoKm.tienGiamMoiDonVi > 0) {
        nhanKhuyenMai = `Giảm ${dvCoKm.tienGiamMoiDonVi.toLocaleString('vi-VN')}đ`;
      } else if (dvCoKm.loaiDieuKienKhuyenMai === 'DON_TOI_THIEU') {
        nhanKhuyenMai = 'Ưu đãi đơn';
      }
    }

    const giaHienThiThapNhat =
      donViList.length > 0
        ? Math.min(...donViList.map((d) => d.giaSauKhuyenMai))
        : 0;

    return {
      id: h.id,
      maHang: h.ma_hang,
      tenHang: h.ten_hang,
      nhomHangId: h.nhom_hang_id,
      maNhom: h.nhom_hang?.ma_nhom || '',
      tenNhom: h.nhom_hang?.ten_nhom || '',
      hinhAnh: h.hinh_anh ?? null,
      hinhAnhMacDinhNhom: h.nhom_hang?.hinh_anh_mac_dinh ?? null,
      loaiHang: h.loai_hang as 'THUONG' | 'CAN_KY' | 'COMBO',
      donViCoSo: h.don_vi_co_so,
      tonKhaDungCoSo,
      trangThaiTon,
      hanSuDungGanNhat,
      soNgayConHanGanNhat,
      coKhuyenMai,
      nhanKhuyenMai,
      giaHienThiThapNhat,
      diemTrungBinh: null,
      soLuotDanhGia: 0,
      donViList,
    };
  }

  private async layMapThongKeDanhGia(
    chiNhanhId: string,
    hangHoaIds: string[],
  ): Promise<Map<string, { diemTrungBinh: number | null; soLuotDanhGia: number }>> {
    const ketQua = new Map<
      string,
      { diemTrungBinh: number | null; soLuotDanhGia: number }
    >();
    if (
      hangHoaIds.length === 0 ||
      typeof this.prisma.danhGiaSanPham?.groupBy !== 'function'
    ) {
      return ketQua;
    }

    const rows = await this.prisma.danhGiaSanPham.groupBy({
      by: ['hang_hoa_id'],
      where: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: { in: hangHoaIds },
        trang_thai: 'HIEN_THI',
      },
      _avg: { so_sao: true },
      _count: { _all: true },
    });

    for (const r of rows) {
      const avg = r._avg?.so_sao;
      ketQua.set(r.hang_hoa_id, {
        diemTrungBinh:
          typeof avg === 'number' && Number.isFinite(avg)
            ? Math.round(avg * 10) / 10
            : null,
        soLuotDanhGia: Number(r._count?._all || 0),
      });
    }
    return ketQua;
  }

  private async tinhMapTonThucTeStorefront(
    txOrPrisma: any,
    chiNhanhId: string,
    homNayVn: Date,
    boQuaDonId?: string,
  ): Promise<Map<string, number>> {
    const [loRows, dangGiuMap, dsCombo] = await Promise.all([
      txOrPrisma.loHang.groupBy({
        by: ['hang_hoa_id'],
        where: {
          chi_nhanh_id: chiNhanhId,
          trang_thai: { not: TrangThaiLo.HET_HAN },
          so_luong_ton: { gt: 0 },
          OR: [{ han_su_dung: null }, { han_su_dung: { gte: homNayVn } }],
        },
        _sum: { so_luong_ton: true },
      }),
      this.tinhMapTonDangGiuOnline(txOrPrisma, chiNhanhId, boQuaDonId),
      txOrPrisma.combo.findMany({
        where: { hang_hoa: { chi_nhanh_id: chiNhanhId } },
        select: {
          hang_hoa_id: true,
          chi_tiet_combos: { select: { hang_hoa_id: true, so_luong: true } },
        },
      }),
    ]);

    const tonDonLe = new Map<string, number>();
    for (const r of loRows) {
      const tonLo = Number(r._sum?.so_luong_ton || 0);
      const giu = dangGiuMap.get(r.hang_hoa_id) ?? 0;
      tonDonLe.set(r.hang_hoa_id, Math.max(0, Number((tonLo - giu).toFixed(3))));
    }

    for (const cb of dsCombo) {
      if (!cb.chi_tiet_combos || cb.chi_tiet_combos.length === 0) continue;
      let minBo = Infinity;
      for (const tp of cb.chi_tiet_combos) {
        const can = Number(tp.so_luong);
        const co = tonDonLe.get(tp.hang_hoa_id) ?? 0;
        if (can > 0) {
          minBo = Math.min(minBo, Math.floor(co / can));
        }
      }
      tonDonLe.set(cb.hang_hoa_id, Number.isFinite(minBo) ? Math.max(0, minBo) : 0);
    }

    return tonDonLe;
  }

  async layDanhSachSanPhamStorefront(
    query: TruyVanSanPhamStorefrontDto,
    maChiNhanh?: string,
  ): Promise<KetQuaDanhSachSanPhamStorefront> {
    const cn = await this.layChiNhanhStorefront(maChiNhanh);
    const homNayVn = this.tinhNgayHomNayVn();
    const mapCh = await this.docMapCauHinh(this.prisma, cn.id);
    const nguongAnToan = Math.max(1, Number(mapCh.get('ton.nguong_an_toan_mac_dinh') ?? 5));

    const [dsHang, tonThucTeMap, dsKm, banChayRows] = await Promise.all([
      this.prisma.hangHoa.findMany({
        where: {
          chi_nhanh_id: cn.id,
          da_xoa_luc: null,
          da_xoa_vinh_vien_luc: null,
          trang_thai: 'DANG_BAN',
          hien_thi_online: true,
          loai_hang: { not: LoaiHang.DICH_VU },
          ...(query.nhomHangId ? { nhom_hang_id: query.nhomHangId } : {}),
          nhom_hang: {
            da_xoa_luc: null,
            da_xoa_vinh_vien_luc: null,
            trang_thai: 'DANG_BAN',
          },
        },
        // SELECT tường minh — TUYỆT ĐỐI KHÔNG ĐỌC gia_nhap / gia_von
        select: {
          id: true,
          ma_hang: true,
          ten_hang: true,
          ten_khong_dau: true,
          nhom_hang_id: true,
          hinh_anh: true,
          loai_hang: true,
          don_vi_co_so: true,
          ton_toi_thieu: true,
          tao_luc: true,
          nhom_hang: {
            select: {
              id: true,
              ma_nhom: true,
              ten_nhom: true,
              hinh_anh_mac_dinh: true,
            },
          },
          combo_root: {
            select: {
              gia_combo: true,
            },
          },
          don_vi_quy_dois: {
            where: { da_xoa_vinh_vien_luc: null },
            select: {
              id: true,
              ma_dv: true,
              ten_dv: true,
              he_so_quy_doi: true,
              gia_ban: true,
              la_co_so: true,
            },
            orderBy: [{ la_co_so: 'desc' }, { he_so_quy_doi: 'asc' }],
          },
          lo_hangs: {
            where: {
              trang_thai: { not: TrangThaiLo.HET_HAN },
              so_luong_ton: { gt: 0 },
              OR: [{ han_su_dung: null }, { han_su_dung: { gte: homNayVn } }],
            },
            select: {
              so_luong_ton: true,
              han_su_dung: true,
              ngay_nhap: true,
            },
          },
        },
        orderBy: { ten_hang: 'asc' },
      }),
      this.tinhMapTonThucTeStorefront(this.prisma, cn.id, homNayVn),
      this.layKhuyenMaiHieuLucNoiBo(this.prisma, cn.id),
      this.prisma.chiTietHoaDon.groupBy({
        by: ['hang_hoa_id'],
        where: {
          hoa_don: {
            chi_nhanh_id: cn.id,
            trang_thai: TrangThaiHoaDon.DA_THANH_TOAN,
          },
        },
        _sum: { so_luong: true },
      }),
    ]);

    const dsKmDong = dsKm.filter(
      (k: any) =>
        k.loai === LoaiKhuyenMai.GIAM_PHAN_TRAM ||
        k.loai === LoaiKhuyenMai.GIAM_SO_TIEN ||
        k.loai === LoaiKhuyenMai.HA_GIA,
    );
    const mapLuotBan = new Map<string, number>(
      banChayRows.map((r) => [r.hang_hoa_id, Number(r._sum.so_luong || 0)]),
    );

    const q = boDau(query.tuKhoa);
    const chiKhuyenMai = query.chiKhuyenMai === 'true' || query.chiKhuyenMai === '1';
    const chiConHang = query.chiConHang === 'true' || query.chiConHang === '1';
    const giaTu = query.giaTu !== undefined && query.giaTu !== '' ? Number(query.giaTu) : null;
    const giaDen = query.giaDen !== undefined && query.giaDen !== '' ? Number(query.giaDen) : null;

    let ketQua = dsHang
      .filter((h) => {
        if (!q) return true;
        const gop = boDau(`${h.ten_hang} ${h.ma_hang} ${h.nhom_hang?.ten_nhom || ''}`);
        return gop.includes(q);
      })
      .map((h) => ({
        sp: this.mapHangHoaSangStorefront(h, tonThucTeMap, dsKmDong, nguongAnToan, homNayVn),
        taoLucMs: h.tao_luc.getTime(),
        luotBan: mapLuotBan.get(h.id) ?? 0,
      }))
      .filter(({ sp }) => {
        if (chiKhuyenMai && !sp.coKhuyenMai) return false;
        if (chiConHang && sp.tonKhaDungCoSo <= 0) return false;
        if (giaTu !== null && Number.isFinite(giaTu) && sp.giaHienThiThapNhat < giaTu) return false;
        if (giaDen !== null && Number.isFinite(giaDen) && sp.giaHienThiThapNhat > giaDen) return false;
        return true;
      });

    // Luôn ưu tiên sản phẩm còn hàng lên trên sản phẩm hết hàng khi duyệt danh mục
    const sapXep = (query.sapXep || 'BAN_CHAY').toUpperCase();
    ketQua.sort((a, b) => {
      const aCon = a.sp.tonKhaDungCoSo > 0 ? 1 : 0;
      const bCon = b.sp.tonKhaDungCoSo > 0 ? 1 : 0;
      if (aCon !== bCon) return bCon - aCon;

      if (sapXep === 'GIA_TANG') {
        return a.sp.giaHienThiThapNhat - b.sp.giaHienThiThapNhat;
      }
      if (sapXep === 'GIA_GIAM') {
        return b.sp.giaHienThiThapNhat - a.sp.giaHienThiThapNhat;
      }
      if (sapXep === 'MOI_NHAT') {
        return b.taoLucMs - a.taoLucMs;
      }
      if (sapXep === 'KHUYEN_MAI') {
        const aKm = a.sp.coKhuyenMai ? 1 : 0;
        const bKm = b.sp.coKhuyenMai ? 1 : 0;
        if (aKm !== bKm) return bKm - aKm;
      }
      if (b.luotBan !== a.luotBan) return b.luotBan - a.luotBan;
      return a.sp.tenHang.localeCompare(b.sp.tenHang, 'vi');
    });

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 24));
    const total = ketQua.length;
    const items = ketQua.slice((page - 1) * limit, page * limit).map((x) => x.sp);

    const mapDanhGia = await this.layMapThongKeDanhGia(
      cn.id,
      items.map((x) => x.id),
    );
    for (const sp of items) {
      const tk = mapDanhGia.get(sp.id);
      if (tk) {
        sp.diemTrungBinh = tk.diemTrungBinh;
        sp.soLuotDanhGia = tk.soLuotDanhGia;
      }
    }

    return {
      items,
      total,
      page,
      limit,
    };
  }

  async layChiTietSanPhamStorefront(
    id: string,
    maChiNhanh?: string,
  ): Promise<SanPhamStorefront> {
    const cn = await this.layChiNhanhStorefront(maChiNhanh);
    const homNayVn = this.tinhNgayHomNayVn();
    const mapCh = await this.docMapCauHinh(this.prisma, cn.id);
    const nguongAnToan = Math.max(1, Number(mapCh.get('ton.nguong_an_toan_mac_dinh') ?? 5));

    const [h, tonThucTeMap, dsKm] = await Promise.all([
      this.prisma.hangHoa.findFirst({
        where: {
          id,
          chi_nhanh_id: cn.id,
          da_xoa_luc: null,
          da_xoa_vinh_vien_luc: null,
          trang_thai: 'DANG_BAN',
          hien_thi_online: true,
          loai_hang: { not: LoaiHang.DICH_VU },
          nhom_hang: {
            da_xoa_luc: null,
            da_xoa_vinh_vien_luc: null,
            trang_thai: 'DANG_BAN',
          },
        },
        select: {
          id: true,
          ma_hang: true,
          ten_hang: true,
          nhom_hang_id: true,
          hinh_anh: true,
          loai_hang: true,
          don_vi_co_so: true,
          ton_toi_thieu: true,
          nhom_hang: {
            select: {
              id: true,
              ma_nhom: true,
              ten_nhom: true,
              hinh_anh_mac_dinh: true,
            },
          },
          combo_root: { select: { gia_combo: true } },
          don_vi_quy_dois: {
            where: { da_xoa_vinh_vien_luc: null },
            select: {
              id: true,
              ma_dv: true,
              ten_dv: true,
              he_so_quy_doi: true,
              gia_ban: true,
              la_co_so: true,
            },
            orderBy: [{ la_co_so: 'desc' }, { he_so_quy_doi: 'asc' }],
          },
          lo_hangs: {
            where: {
              trang_thai: { not: TrangThaiLo.HET_HAN },
              so_luong_ton: { gt: 0 },
              OR: [{ han_su_dung: null }, { han_su_dung: { gte: homNayVn } }],
            },
            select: {
              so_luong_ton: true,
              han_su_dung: true,
              ngay_nhap: true,
            },
          },
        },
      }),
      this.tinhMapTonThucTeStorefront(this.prisma, cn.id, homNayVn),
      this.layKhuyenMaiHieuLucNoiBo(this.prisma, cn.id),
    ]);

    if (!h) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Sản phẩm không tồn tại hoặc đã ngừng bán trên Website',
      });
    }

    const dsKmDong = dsKm.filter(
      (k: any) =>
        k.loai === LoaiKhuyenMai.GIAM_PHAN_TRAM ||
        k.loai === LoaiKhuyenMai.GIAM_SO_TIEN ||
        k.loai === LoaiKhuyenMai.HA_GIA,
    );

    const sp = this.mapHangHoaSangStorefront(h, tonThucTeMap, dsKmDong, nguongAnToan, homNayVn);
    const mapDanhGia = await this.layMapThongKeDanhGia(cn.id, [sp.id]);
    const tk = mapDanhGia.get(sp.id);
    if (tk) {
      sp.diemTrungBinh = tk.diemTrungBinh;
      sp.soLuotDanhGia = tk.soLuotDanhGia;
    }
    return sp;
  }

  /**
   * Lõi tính toán giỏ hàng, kiểm tra gộp tồn kho FEFO đa UOM, khuyến mãi dòng + hóa đơn + phí ship
   */
  private async tinhToanGioHangNoiBo(
    txOrPrisma: any,
    chiNhanhId: string,
    dongInput: DongGioHangOnlineDto[],
    maKhuyenMai?: string,
    hinhThucNhan: HinhThucNhanHangOnline = HinhThucNhanHangOnline.GIAO_TAN_NOI,
    thongTinKhoangCach?: {
      khoangCachKm: number | null;
      viDoGiao: number | null;
      kinhDoGiao: number | null;
    },
  ): Promise<KetQuaTinhThuGioHangStorefront> {
    const homNayVn = this.tinhNgayHomNayVn();
    const [mapCh, tonThucTeMap, dsKm] = await Promise.all([
      this.docMapCauHinh(txOrPrisma, chiNhanhId),
      this.tinhMapTonThucTeStorefront(txOrPrisma, chiNhanhId, homNayVn),
      this.layKhuyenMaiHieuLucNoiBo(txOrPrisma, chiNhanhId),
    ]);

    const chVc = this.docCauHinhVanChuyen(mapCh);
    const phiCoBan = chVc.phiShip.phiShipCoBan;
    const mienPhiGiaoTu = chVc.phiShip.nguongMienPhiShip;
    const soTienMoiDiem = Math.max(1000, Number(mapCh.get('diem.so_tien_moi_diem') ?? 10000));

    if (!dongInput || dongInput.length === 0) {
      return {
        hopLe: false,
        danhSachLoi: ['Giỏ hàng đang trống'],
        dong: [],
        tamTinhGoc: 0,
        giamGiaDong: 0,
        tamTinhSauGiamDong: 0,
        giamGiaHoaDon: 0,
        khuyenMaiHoaDonApDung: null,
        tongGiamGia: 0,
        phiGiaoHang: 0,
        mienPhiGiaoHang: false,
        khoangCachKm: null,
        vuotBanKinh: false,
        lyDoPhiShip: null,
        viDoGiao: null,
        kinhDoGiao: null,
        tongThanhToan: 0,
        diemTichDuKien: 0,
        tienDoKhuyenMai: this.tinhThanhTienDoKhuyenMai(dsKm, 0, maKhuyenMai),
        tienDoMienPhiGiao:
          hinhThucNhan === HinhThucNhanHangOnline.GIAO_TAN_NOI && mienPhiGiaoTu > 0
            ? this.tinhThanhTienDoShip(0, mienPhiGiaoTu, phiCoBan)
            : null,
      };
    }

    const dsHangId = Array.from(new Set(dongInput.map((d) => d.hangHoaId)));
    const dsHangDb = await txOrPrisma.hangHoa.findMany({
      where: {
        id: { in: dsHangId },
        chi_nhanh_id: chiNhanhId,
      },
      select: {
        id: true,
        ma_hang: true,
        ten_hang: true,
        hinh_anh: true,
        loai_hang: true,
        don_vi_co_so: true,
        trang_thai: true,
        hien_thi_online: true,
        da_xoa_luc: true,
        da_xoa_vinh_vien_luc: true,
        nhom_hang_id: true,
        nhom_hang: {
          select: {
            ma_nhom: true,
            ten_nhom: true,
            hinh_anh_mac_dinh: true,
            trang_thai: true,
            da_xoa_luc: true,
          },
        },
        combo_root: {
          select: {
            gia_combo: true,
            chi_tiet_combos: {
              select: {
                hang_hoa_id: true,
                so_luong: true,
                hang_hoa: { select: { ten_hang: true, don_vi_co_so: true } },
              },
            },
          },
        },
        don_vi_quy_dois: {
          where: { da_xoa_vinh_vien_luc: null },
          select: {
            id: true,
            ten_dv: true,
            he_so_quy_doi: true,
            gia_ban: true,
          },
        },
      },
    });

    const mapHang = new Map<string, any>(dsHangDb.map((h: any) => [h.id, h]));
    const danhSachLoi: string[] = [];

    // B1: Tính tổng tạm tính gốc & gom nhu cầu tồn theo đơn vị cơ sở (gộp mọi UOM cùng sản phẩm)
    let tamTinhGoc = 0;
    const nhuCauCoSoTheoHang = new Map<
      string,
      { tenHang: string; donViCoSo: string; tongCan: number }
    >();

    const dongChuanBi: Array<{
      input: DongGioHangOnlineDto;
      hang: any;
      donVi: any;
      heSo: number;
      soLuongQuyDoi: number;
      donGiaGoc: number;
      thanhTienGoc: number;
    }> = [];

    for (let idx = 0; idx < dongInput.length; idx++) {
      const d = dongInput[idx];
      const hang = mapHang.get(d.hangHoaId);
      if (
        !hang ||
        hang.da_xoa_luc !== null ||
        hang.da_xoa_vinh_vien_luc !== null ||
        hang.trang_thai !== 'DANG_BAN' ||
        !hang.hien_thi_online ||
        hang.loai_hang === LoaiHang.DICH_VU ||
        hang.nhom_hang?.da_xoa_luc !== null ||
        hang.nhom_hang?.trang_thai === 'NGUNG_BAN'
      ) {
        danhSachLoi.push(
          hang
            ? `Sản phẩm "${hang.ten_hang}" hiện đã ngừng bán trên Website`
            : `Sản phẩm ở dòng ${idx + 1} không tồn tại`,
        );
        continue;
      }

      if (hang.loai_hang !== LoaiHang.CAN_KY && !Number.isInteger(d.soLuong)) {
        danhSachLoi.push(`Sản phẩm "${hang.ten_hang}" chỉ cho phép đặt số lượng nguyên`);
        continue;
      }

      const donVi = (hang.don_vi_quy_dois || []).find((dv: any) => dv.id === d.donViId);
      if (!donVi) {
        danhSachLoi.push(`Đơn vị tính của "${hang.ten_hang}" không hợp lệ`);
        continue;
      }

      const heSo = Number(donVi.he_so_quy_doi) || 1;
      const soLuongQuyDoi = Number((d.soLuong * heSo).toFixed(3));
      const donGiaGoc =
        hang.loai_hang === LoaiHang.COMBO && hang.combo_root
          ? Number(hang.combo_root.gia_combo)
          : Number(donVi.gia_ban);
      const thanhTienGoc = lamTronNuaLen(d.soLuong * donGiaGoc);
      tamTinhGoc += thanhTienGoc;

      if (
        hang.loai_hang === LoaiHang.COMBO &&
        hang.combo_root?.chi_tiet_combos?.length
      ) {
        for (const tp of hang.combo_root.chi_tiet_combos) {
          const canTp = Number((soLuongQuyDoi * Number(tp.so_luong)).toFixed(3));
          const cur = nhuCauCoSoTheoHang.get(tp.hang_hoa_id);
          nhuCauCoSoTheoHang.set(tp.hang_hoa_id, {
            tenHang: `${tp.hang_hoa.ten_hang} (trong ${hang.ten_hang})`,
            donViCoSo: tp.hang_hoa.don_vi_co_so,
            tongCan: Number(((cur?.tongCan ?? 0) + canTp).toFixed(3)),
          });
        }
      } else {
        const cur = nhuCauCoSoTheoHang.get(hang.id);
        nhuCauCoSoTheoHang.set(hang.id, {
          tenHang: hang.ten_hang,
          donViCoSo: hang.don_vi_co_so,
          tongCan: Number(((cur?.tongCan ?? 0) + soLuongQuyDoi).toFixed(3)),
        });
      }

      dongChuanBi.push({
        input: d,
        hang,
        donVi,
        heSo,
        soLuongQuyDoi,
        donGiaGoc,
        thanhTienGoc,
      });
    }

    // Kiểm tra tồn khả dụng cho từng sản phẩm gốc
    const hangThieuTonSet = new Set<string>();
    for (const [hhId, info] of nhuCauCoSoTheoHang.entries()) {
      const tonCo = tonThucTeMap.get(hhId) ?? 0;
      if (tonCo < info.tongCan) {
        hangThieuTonSet.add(hhId);
        danhSachLoi.push(
          tonCo <= 0
            ? `Sản phẩm "${info.tenHang}" vừa hết hàng`
            : `Sản phẩm "${info.tenHang}" chỉ còn ${tonCo} ${info.donViCoSo} khả dụng (bạn đang chọn ${info.tongCan} ${info.donViCoSo})`,
        );
      }
    }

    // B2: Tính khuyến mãi dòng
    const dsKmDong = dsKm.filter(
      (k: any) =>
        !k.ap_dung_theo_lo &&
        (k.loai === LoaiKhuyenMai.GIAM_PHAN_TRAM ||
          k.loai === LoaiKhuyenMai.GIAM_SO_TIEN ||
          k.loai === LoaiKhuyenMai.HA_GIA),
    );

    let giamGiaDong = 0;
    const dongKetQua = dongChuanBi.map((item) => {
      const kmUngVien: KhuyenMaiApDung[] = dsKmDong
        .filter(
          (km: any) =>
            km.hang_hoa_id === item.hang.id ||
            (km.nhom_hang_id === item.hang.nhom_hang_id && km.hang_hoa_id === null) ||
            (km.hang_hoa_id === null && km.nhom_hang_id === null),
        )
        .map((km: any) => ({
          id: km.id,
          maKm: km.ma_km,
          tenKm: km.ten_km,
          loai: km.loai as 'GIAM_PHAN_TRAM' | 'GIAM_SO_TIEN' | 'HA_GIA',
          donViGiam: km.don_vi_giam as 'PHAN_TRAM' | 'SO_TIEN',
          mucGiam: Number(km.muc_giam),
          mucGiamToiDa: km.muc_giam_toi_da !== null ? Number(km.muc_giam_toi_da) : undefined,
          loaiDieuKien: km.loai_dieu_kien as 'TAT_CA' | 'DON_TOI_THIEU',
          giaTriDonToiThieu: Number(km.gia_tri_don_toi_thieu),
        }));

      const { tienGiam, kmChon } = tinhKhuyenMaiDongTotNhat(
        item.thanhTienGoc,
        item.donGiaGoc,
        item.input.soLuong,
        kmUngVien,
        tamTinhGoc,
      );
      giamGiaDong += tienGiam;

      const tonKhaDungCoSo = tonThucTeMap.get(item.hang.id) ?? 0;
      const tonKhaDungTheoDonVi =
        item.hang.loai_hang === LoaiHang.CAN_KY
          ? Number((tonKhaDungCoSo / item.heSo).toFixed(3))
          : Math.floor((tonKhaDungCoSo + 1e-9) / item.heSo);

      const biThieu =
        hangThieuTonSet.has(item.hang.id) ||
        (item.hang.loai_hang === LoaiHang.COMBO &&
          (item.hang.combo_root?.chi_tiet_combos || []).some((tp: any) =>
            hangThieuTonSet.has(tp.hang_hoa_id),
          ));

      return {
        hangHoaId: item.hang.id,
        donViId: item.donVi.id,
        maHang: item.hang.ma_hang,
        tenHang: item.hang.ten_hang,
        tenDonVi: item.donVi.ten_dv,
        hinhAnh: item.hang.hinh_anh ?? null,
        maNhom: item.hang.nhom_hang?.ma_nhom || '',
        tenNhom: item.hang.nhom_hang?.ten_nhom || '',
        hinhAnhMacDinhNhom: item.hang.nhom_hang?.hinh_anh_mac_dinh ?? null,
        soLuong: item.input.soLuong,
        heSoQuyDoi: item.heSo,
        soLuongQuyDoi: item.soLuongQuyDoi,
        tonKhaDungCoSo,
        tonKhaDungTheoDonVi: Math.max(0, tonKhaDungTheoDonVi),
        duTon: !biThieu,
        donGiaGoc: item.donGiaGoc,
        tienGiamDong: tienGiam,
        thanhTienGoc: item.thanhTienGoc,
        thanhTienSauGiam: Math.max(0, item.thanhTienGoc - tienGiam),
        khuyenMaiId: kmChon?.id ?? null,
        tenKhuyenMai: kmChon?.tenKm ?? null,
      };
    });

    const tamTinhSauGiamDong = Math.max(0, tamTinhGoc - giamGiaDong);

    // B3: Tính khuyến mãi theo hóa đơn (CHỈ áp dụng khi khách chủ động nhập/chọn maKhuyenMai; khi gỡ mã phải trả về 0 đ)
    const dsKmHoaDon: Array<KhuyenMaiHoaDonInput & { id: string; maKm: string; tenKm: string }> =
      dsKm
        .filter((k: any) => k.loai === LoaiKhuyenMai.GIAM_THEO_HOA_DON)
        .map((k: any) => ({
          id: k.id,
          maKm: k.ma_km,
          tenKm: k.ten_km,
          donViGiam: k.don_vi_giam as 'PHAN_TRAM' | 'SO_TIEN',
          mucGiam: Number(k.muc_giam),
          mucGiamToiDa: k.muc_giam_toi_da !== null ? Number(k.muc_giam_toi_da) : undefined,
          loaiDieuKien: k.loai_dieu_kien as 'TAT_CA' | 'DON_TOI_THIEU',
          giaTriDonToiThieu: Number(k.gia_tri_don_toi_thieu),
        }));

    let kmHoaDonChon: (typeof dsKmHoaDon)[number] | undefined;
    let giamGiaHoaDon = 0;

    if (maKhuyenMai && maKhuyenMai.trim()) {
      const maTim = maKhuyenMai.trim().toUpperCase();
      const kmTheoMa = dsKmHoaDon.find((k) => k.maKm.toUpperCase() === maTim);
      if (!kmTheoMa) {
        // Kiểm tra xem mã đó có phải là mã KM dòng đang hiệu lực không
        const laKmDong = dsKmDong.some((k: any) => String(k.ma_km).toUpperCase() === maTim);
        if (!laKmDong) {
          danhSachLoi.push(`Mã ưu đãi "${maTim}" không tồn tại hoặc đã hết hiệu lực`);
        }
      } else {
        const giamThu = tinhTienGiamKhuyenMaiHoaDon(kmTheoMa, tamTinhGoc, tamTinhSauGiamDong);
        if (giamThu <= 0 && kmTheoMa.loaiDieuKien === 'DON_TOI_THIEU') {
          const thieu = Math.max(0, (kmTheoMa.giaTriDonToiThieu ?? 0) - tamTinhGoc);
          danhSachLoi.push(
            `Mã "${kmTheoMa.maKm}" yêu cầu đơn tối thiểu ${(kmTheoMa.giaTriDonToiThieu ?? 0).toLocaleString('vi-VN')} đ (cần mua thêm ${thieu.toLocaleString('vi-VN')} đ)`,
          );
        } else {
          kmHoaDonChon = kmTheoMa;
          giamGiaHoaDon = giamThu;
        }
      }
    }

    const tongGiamGia = giamGiaDong + giamGiaHoaDon;
    const tienHangSauGiam = Math.max(0, tamTinhGoc - tongGiamGia);

    // B4: Phí giao hàng tự động theo khoảng cách & cấu hình (Nhận tại quầy hoặc đạt ngưỡng miễn phí -> 0 đ)
    const kqPhiShip = tinhPhiShipTheoKhoangCach({
      khoangCachKm: thongTinKhoangCach?.khoangCachKm ?? null,
      tongTienHang: tienHangSauGiam,
      hinhThucNhan,
      cauHinh: chVc.phiShip,
    });
    if (kqPhiShip.vuotBanKinh) {
      danhSachLoi.push(kqPhiShip.lyDo);
    }

    const mienPhiGiaoHang = kqPhiShip.duocMienPhiShip;
    const phiGiaoHang = kqPhiShip.phiShip;

    const tongThanhToan = tienHangSauGiam + phiGiaoHang;
    const diemTichDuKien = Math.floor(tongThanhToan / soTienMoiDiem);

    return {
      hopLe: danhSachLoi.length === 0,
      danhSachLoi,
      dong: dongKetQua,
      tamTinhGoc,
      giamGiaDong,
      tamTinhSauGiamDong,
      giamGiaHoaDon,
      khuyenMaiHoaDonApDung:
        kmHoaDonChon && giamGiaHoaDon > 0
          ? {
              id: kmHoaDonChon.id,
              maKm: kmHoaDonChon.maKm,
              tenKm: kmHoaDonChon.tenKm,
              soTienGiam: giamGiaHoaDon,
            }
          : null,
      tongGiamGia,
      phiGiaoHang,
      mienPhiGiaoHang,
      khoangCachKm: kqPhiShip.khoangCachKm,
      vuotBanKinh: kqPhiShip.vuotBanKinh,
      lyDoPhiShip: kqPhiShip.lyDo,
      viDoGiao: thongTinKhoangCach?.viDoGiao ?? null,
      kinhDoGiao: thongTinKhoangCach?.kinhDoGiao ?? null,
      tongThanhToan,
      diemTichDuKien,
      tienDoKhuyenMai: this.tinhThanhTienDoKhuyenMai(dsKm, tamTinhGoc, maKhuyenMai),
      tienDoMienPhiGiao:
        hinhThucNhan === HinhThucNhanHangOnline.GIAO_TAN_NOI && mienPhiGiaoTu > 0
          ? this.tinhThanhTienDoShip(tienHangSauGiam, mienPhiGiaoTu, phiGiaoHang > 0 ? phiGiaoHang : phiCoBan)
          : null,
    };
  }

  private tinhThanhTienDoKhuyenMai(
    dsKm: any[],
    tamTinhGoc: number,
    maDangChon?: string,
  ): TienDoUuDaiStorefront | null {
    const dsKmNguong = dsKm
      .filter(
        (k) =>
          k.loai_dieu_kien === LoaiDieuKienKhuyenMai.DON_TOI_THIEU &&
          Number(k.gia_tri_don_toi_thieu) > 0 &&
          k.loai === LoaiKhuyenMai.GIAM_THEO_HOA_DON,
      )
      .sort(
        (a, b) => Number(a.gia_tri_don_toi_thieu) - Number(b.gia_tri_don_toi_thieu),
      );

    if (dsKmNguong.length === 0) return null;

    const moTaGiam = (km: any) =>
      km.don_vi_giam === 'PHAN_TRAM'
        ? `giảm ${Number(km.muc_giam)}%${km.muc_giam_toi_da ? ` (tối đa ${Number(km.muc_giam_toi_da).toLocaleString('vi-VN')} đ)` : ''}`
        : `giảm ${Number(km.muc_giam).toLocaleString('vi-VN')} đ`;

    // Nếu khách đang chọn 1 mã cụ thể mà chưa đủ ngưỡng, ưu tiên hiển thị tiến độ của mã đó
    let mucTieu = maDangChon
      ? dsKmNguong.find((k) => String(k.ma_km).toUpperCase() === maDangChon.trim().toUpperCase())
      : undefined;

    if (!mucTieu) {
      // Tìm ngưỡng tiếp theo gần nhất chưa đạt, nếu đạt hết rồi thì lấy ngưỡng cao nhất đã đạt
      mucTieu =
        dsKmNguong.find((k) => Number(k.gia_tri_don_toi_thieu) > tamTinhGoc) ||
        dsKmNguong[dsKmNguong.length - 1];
    }

    const nguong = Number(mucTieu.gia_tri_don_toi_thieu);
    const daDat = tamTinhGoc >= nguong;
    const conThieu = daDat ? 0 : Math.max(0, nguong - tamTinhGoc);
    const phanTramTienDo = Math.min(100, Math.max(0, Math.round((tamTinhGoc * 100) / nguong)));
    const loiIch = moTaGiam(mucTieu);

    return {
      loai: 'KHUYEN_MAI_HOA_DON',
      tieuDe: daDat
        ? `Đủ điều kiện nhận ưu đãi ${loiIch} (${mucTieu.ten_km})!`
        : `Mua thêm ${conThieu.toLocaleString('vi-VN')} đ để được ${loiIch} (${mucTieu.ma_km})`,
      daDat,
      mucToiThieu: nguong,
      hienTai: tamTinhGoc,
      conThieu,
      phanTramTienDo,
      maKmGoiY: mucTieu.ma_km,
      moTaLoiIch: loiIch,
    };
  }

  private tinhThanhTienDoShip(
    tamTinhSauGiamDong: number,
    mienPhiGiaoTu: number,
    phiCoBan: number,
  ): TienDoUuDaiStorefront {
    const daDat = tamTinhSauGiamDong >= mienPhiGiaoTu;
    const conThieu = daDat ? 0 : Math.max(0, mienPhiGiaoTu - tamTinhSauGiamDong);
    const phanTramTienDo = Math.min(
      100,
      Math.max(0, Math.round((tamTinhSauGiamDong * 100) / mienPhiGiaoTu)),
    );
    return {
      loai: 'MIEN_PHI_GIAO_HANG',
      tieuDe: daDat
        ? 'Đơn hàng đã được Miễn phí giao hàng tận nơi!'
        : `Mua thêm ${conThieu.toLocaleString('vi-VN')} đ để được Miễn phí giao hàng (${phiCoBan.toLocaleString('vi-VN')} đ)`,
      daDat,
      mucToiThieu: mienPhiGiaoTu,
      hienTai: tamTinhSauGiamDong,
      conThieu,
      phanTramTienDo,
      maKmGoiY: null,
      moTaLoiIch: `miễn phí giao ${phiCoBan.toLocaleString('vi-VN')} đ`,
    };
  }

  async tinhThuGioHangStorefront(
    dto: TinhThuGioHangStorefrontDto,
    maChiNhanh?: string,
  ): Promise<KetQuaTinhThuGioHangStorefront> {
    const cn = await this.layChiNhanhStorefront(maChiNhanh);
    const hinhThuc = dto.hinhThucNhan ?? HinhThucNhanHangOnline.GIAO_TAN_NOI;
    let thongTinKhoangCach:
      | { khoangCachKm: number | null; viDoGiao: number | null; kinhDoGiao: number | null }
      | undefined;

    if (
      hinhThuc === HinhThucNhanHangOnline.GIAO_TAN_NOI &&
      ((typeof dto.viDoGiao === 'number' && typeof dto.kinhDoGiao === 'number') ||
        (dto.diaChiGiao && dto.diaChiGiao.trim().length >= 5))
    ) {
      const mapCh = await this.docMapCauHinh(this.prisma, cn.id);
      const chVc = this.docCauHinhVanChuyen(mapCh);
      const viTri = await this.xacDinhKhoangCachVaToaDo(
        chVc,
        hinhThuc,
        dto.diaChiGiao,
        dto.viDoGiao,
        dto.kinhDoGiao,
      );
      thongTinKhoangCach = {
        khoangCachKm: viTri.khoangCachKm,
        viDoGiao: viTri.viDoGiao,
        kinhDoGiao: viTri.kinhDoGiao,
      };
    }

    return this.tinhToanGioHangNoiBo(
      this.prisma,
      cn.id,
      dto.dong,
      dto.maKhuyenMai,
      hinhThuc,
      thongTinKhoangCach,
    );
  }

  /**
   * Đặt đơn hàng Online: khóa sản phẩm chống race-condition, giữ tồn tạm, sinh mã VietQR SePay nếu chọn SEPAY_QR
   */
  async taoDonHangOnline(
    idempotencyKey: string | undefined,
    dto: TaoDonHangOnlineDto,
    maChiNhanh?: string,
  ): Promise<DonHangOnlineView> {
    if (!idempotencyKey || !idempotencyKey.trim()) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Thiếu header Idempotency-Key bắt buộc khi đặt đơn hàng',
      });
    }

    const khoa = idempotencyKey.trim();
    const phamVi = 'DON_HANG_ONLINE';
    const daXuLy = await this.prisma.khoaChongTrung.findUnique({
      where: { khoa_pham_vi: { khoa, pham_vi: phamVi } },
    });
    if (daXuLy && daXuLy.ket_qua) {
      const cu = daXuLy.ket_qua as { id?: string };
      if (cu?.id) {
        const cnCheck = await this.layChiNhanhStorefront(maChiNhanh);
        return this.layChiTietDonQuanTri(cnCheck.id, cu.id);
      }
      return daXuLy.ket_qua as unknown as DonHangOnlineView;
    }

    const hoTen = dto.hoTenNguoiNhan?.trim();
    const sdtChuan = chuanHoaSoDienThoaiVn(dto.soDienThoai);
    if (!hoTen || hoTen.length < 2) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Vui lòng nhập họ tên người nhận hợp lệ',
      });
    }
    if (!/^0\d{9,10}$/.test(sdtChuan)) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Số điện thoại không hợp lệ (gồm 10–11 chữ số bắt đầu bằng số 0)',
      });
    }

    const diaChi = dto.diaChiGiao?.trim() || null;
    if (
      dto.hinhThucNhan === HinhThucNhanHangOnline.GIAO_TAN_NOI &&
      (!diaChi || diaChi.length < 5)
    ) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Vui lòng nhập địa chỉ giao hàng cụ thể khi chọn Giao tận nơi',
      });
    }

    if (!dto.dong || dto.dong.length === 0) {
      throw new BadRequestException({
        maLoi: 'GIO_HANG_TRONG',
        thongDiep: 'Giỏ hàng đang trống, không thể đặt đơn',
      });
    }

    // Validate ngày muốn nhận theo múi giờ Việt Nam (UTC+7): chặn ngày quá khứ & vượt quá 7 ngày
    const ngayMuonNhanChuan = dto.ngayMuonNhan?.trim() || layNgayHienTaiVn();
    if (dto.ngayMuonNhan?.trim()) {
      const kqNgay = kiemTraNgayMuonNhanHopLe(ngayMuonNhanChuan);
      if (!kqNgay.hopLe) {
        throw new BadRequestException({
          maLoi: 'NGAY_MUON_NHAN_KHONG_HOP_LE',
          thongDiep: kqNgay.thongDiep || 'Ngày muốn nhận không hợp lệ',
        });
      }
    }
    const khungGioNhanChuan =
      (dto.khungGioNhan || dto.khungGioMongMuon || '').trim() || null;

    const cn = await this.layChiNhanhStorefront(maChiNhanh);
    const mapCh = await this.docMapCauHinh(this.prisma, cn.id);
    const chVc = this.docCauHinhVanChuyen(mapCh);
    const soPhutQr = Math.max(5, Number(mapCh.get('qr.thoi_gian_hieu_luc_phut') ?? 15));

    // Xác định tọa độ & khoảng cách NGOÀI transaction để không giữ lock DB khi chờ Nominatim/OSRM
    const thongTinKhoangCach = await this.xacDinhKhoangCachVaToaDo(
      chVc,
      dto.hinhThucNhan,
      diaChi,
      dto.viDoGiao,
      dto.kinhDoGiao,
    );

    if (
      dto.hinhThucNhan === HinhThucNhanHangOnline.GIAO_TAN_NOI &&
      thongTinKhoangCach.khoangCachKm !== null &&
      chVc.phiShip.banKinhToiDaKm > 0 &&
      thongTinKhoangCach.khoangCachKm > chVc.phiShip.banKinhToiDaKm
    ) {
      throw new BadRequestException({
        maLoi: 'VUOT_BAN_KINH_GIAO_HANG',
        thongDiep: `Địa chỉ giao hàng cách siêu thị ${thongTinKhoangCach.khoangCachKm.toFixed(1).replace('.', ',')} km, vượt quá bán kính giao hàng tối đa ${chVc.phiShip.banKinhToiDaKm} km. Vui lòng chọn "Nhận tại siêu thị" hoặc địa chỉ gần hơn.`,
      });
    }

    // Sinh mã đơn duy nhất & nội dung CK trước khi vào transaction
    const vnDateStr = new Date(Date.now() + 7 * 3600 * 1000)
      .toISOString()
      .slice(2, 10)
      .replace(/-/g, '');
    let maDon = '';
    for (let i = 0; i < 6; i++) {
      const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
      const ungVien = `DH${vnDateStr}-${rand}`;
      const trung = await this.prisma.donHangOnline.findUnique({
        where: { ma_don: ungVien },
        select: { id: true },
      });
      if (!trung) {
        maDon = ungVien;
        break;
      }
    }
    if (!maDon) {
      maDon = `DH${vnDateStr}-${Date.now().toString(36).toUpperCase().slice(-5)}`;
    }

    let noiDungCk = '';
    if (dto.phuongThucThanhToan === PhuongThucThanhToanOnline.SEPAY_QR) {
      for (let i = 0; i < 6; i++) {
        const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
        const ungVien = `DH${rand}`;
        const trung = await this.prisma.chuyenKhoanQR.findUnique({
          where: { noi_dung_ck: ungVien },
          select: { id: true },
        });
        if (!trung) {
          noiDungCk = ungVien;
          break;
        }
      }
      if (!noiDungCk) {
        noiDungCk = `DH${Date.now().toString(36).toUpperCase()}`;
      }
    }

    const donDaTaoId = await this.prisma.$transaction(async (tx) => {
      // 1. Khóa tuần tự các dòng hang_hoa theo thứ tự UUID tăng dần để chống đua tranh tồn kho giữa nhiều khách đặt cùng lúc
      const sortedIds = Array.from(new Set(dto.dong.map((d) => d.hangHoaId))).sort();
      for (const hhId of sortedIds) {
        await tx.$queryRaw`
          SELECT id FROM hang_hoa WHERE id = ${hhId}::uuid FOR UPDATE;
        `;
      }

      // 2. Tính toán & kiểm tra tồn kho khả dụng ngay bên trong Transaction (server tự tính lại phí ship!)
      const tinhThu = await this.tinhToanGioHangNoiBo(
        tx,
        cn.id,
        dto.dong,
        dto.maKhuyenMai,
        dto.hinhThucNhan,
        thongTinKhoangCach,
      );

      if (!tinhThu.hopLe) {
        const coThieuTon = tinhThu.dong.some((d) => !d.duTon);
        if (coThieuTon) {
          throw new ConflictException({
            maLoi: 'KHONG_DU_TON',
            thongDiep: tinhThu.danhSachLoi.join('; '),
            danhSachLoi: tinhThu.danhSachLoi,
          });
        }
        throw new BadRequestException({
          maLoi: 'DU_LIEU_KHONG_HOP_LE',
          thongDiep: tinhThu.danhSachLoi.join('; '),
          danhSachLoi: tinhThu.danhSachLoi,
        });
      }

      // Tìm sẵn hồ sơ KhachHang nếu SĐT đã đăng ký trước đó
      const khSanCo = await tx.khachHang.findFirst({
        where: {
          chi_nhanh_id: cn.id,
          so_dien_thoai: sdtChuan,
          da_xoa_vinh_vien_luc: null,
        },
        select: { id: true },
      });

      const laQr = dto.phuongThucThanhToan === PhuongThucThanhToanOnline.SEPAY_QR;
      const trangThaiTtBanDau =
        tinhThu.tongThanhToan === 0
          ? TrangThaiThanhToanOnline.DA_THANH_TOAN
          : laQr
            ? TrangThaiThanhToanOnline.CHO_THANH_TOAN
            : TrangThaiThanhToanOnline.CHUA_THANH_TOAN;

      const don = await tx.donHangOnline.create({
        data: {
          chi_nhanh_id: cn.id,
          ma_don: maDon,
          khach_hang_id: khSanCo?.id ?? null,
          ho_ten_nguoi_nhan: hoTen,
          so_dien_thoai: sdtChuan,
          hinh_thuc_nhan: dto.hinhThucNhan,
          dia_chi_giao:
            dto.hinhThucNhan === HinhThucNhanHangOnline.GIAO_TAN_NOI ? diaChi : null,
          khoang_cach_km:
            dto.hinhThucNhan === HinhThucNhanHangOnline.GIAO_TAN_NOI
              ? tinhThu.khoangCachKm
              : null,
          vi_do_giao:
            dto.hinhThucNhan === HinhThucNhanHangOnline.GIAO_TAN_NOI
              ? tinhThu.viDoGiao
              : null,
          kinh_do_giao:
            dto.hinhThucNhan === HinhThucNhanHangOnline.GIAO_TAN_NOI
              ? tinhThu.kinhDoGiao
              : null,
          ngay_muon_nhan: ngayMuonNhanChuan,
          khung_gio_nhan: khungGioNhanChuan,
          ghi_chu: dto.ghiChu?.trim() || null,
          phuong_thuc_thanh_toan: dto.phuongThucThanhToan,
          trang_thai: TrangThaiDonHangOnline.CHO_XAC_NHAN,
          trang_thai_thanh_toan: trangThaiTtBanDau,
          tam_tinh_goc: BigInt(tinhThu.tamTinhGoc),
          giam_gia_dong: BigInt(tinhThu.giamGiaDong),
          giam_gia_hoa_don: BigInt(tinhThu.giamGiaHoaDon),
          tong_giam_gia: BigInt(tinhThu.tongGiamGia),
          phi_giao_hang: BigInt(tinhThu.phiGiaoHang),
          tong_thanh_toan: BigInt(tinhThu.tongThanhToan),
          khuyen_mai_hoa_don_id: tinhThu.khuyenMaiHoaDonApDung?.id ?? null,
          ma_khuyen_mai: tinhThu.khuyenMaiHoaDonApDung?.maKm ?? null,
          tao_boi: 'KHACH_ONLINE',
        },
      });

      for (const dong of tinhThu.dong) {
        await tx.chiTietDonHangOnline.create({
          data: {
            chi_nhanh_id: cn.id,
            don_hang_online_id: don.id,
            hang_hoa_id: dong.hangHoaId,
            don_vi_id: dong.donViId,
            ten_hang_snapshot: dong.tenHang,
            ten_don_vi_snapshot: dong.tenDonVi,
            so_luong: dong.soLuong,
            he_so_quy_doi: dong.heSoQuyDoi,
            so_luong_quy_doi: dong.soLuongQuyDoi,
            don_gia_goc: BigInt(dong.donGiaGoc),
            tien_giam_dong: BigInt(dong.tienGiamDong),
            thanh_tien: BigInt(dong.thanhTienSauGiam),
            khuyen_mai_id: dong.khuyenMaiId,
            tao_boi: 'KHACH_ONLINE',
          },
        });
      }

      if (laQr && tinhThu.tongThanhToan > 0) {
        const { duongDanAnhQr } = await this.dichVuThanhToan.taoQRDong(
          tinhThu.tongThanhToan,
          noiDungCk,
        );
        await tx.chuyenKhoanQR.create({
          data: {
            chi_nhanh_id: cn.id,
            ma_qr: duongDanAnhQr,
            noi_dung_ck: noiDungCk,
            so_tien: BigInt(tinhThu.tongThanhToan),
            trang_thai_qr: TrangThaiQR.CHO_THANH_TOAN,
            thoi_gian_het_han: new Date(Date.now() + soPhutQr * 60 * 1000),
            tu_dong: true,
            may_id: 'WEB-ONLINE',
            don_hang_online_id: don.id,
            tao_boi: 'KHACH_ONLINE',
          },
        });
      }

      await tx.canhBao.create({
        data: {
          chi_nhanh_id: cn.id,
          loai: LoaiCanhBao.DON_ONLINE_MOI,
          nhom_thong_bao: NhomThongBao.DON_HANG,
          muc_do_nghiem_trong: MucDoNghiemTrong.THONG_TIN,
          tieu_de: `Đơn Online mới #${don.ma_don}`,
          muc_do: 1,
          noi_dung: `Khách ${hoTen} (${sdtChuan}) vừa đặt đơn #${don.ma_don} trị giá ${tinhThu.tongThanhToan.toLocaleString('vi-VN')} đ (${laQr ? 'VietQR SePay' : 'COD'}) — ${dto.hinhThucNhan === HinhThucNhanHangOnline.NHAN_TAI_QUAY ? 'Nhận tại siêu thị' : 'Giao tận nơi'}.`,
        },
      });

      await tx.suKienOutbox.create({
        data: {
          chi_nhanh_id: cn.id,
          ten_su_kien: 'DonHangOnlineMoi',
          noi_dung: {
            donHangOnlineId: don.id,
            maDon: don.ma_don,
            tongThanhToan: tinhThu.tongThanhToan,
            phuongThucThanhToan: don.phuong_thuc_thanh_toan,
          },
        },
      });

      await tx.khoaChongTrung.create({
        data: {
          khoa,
          pham_vi: phamVi,
          ket_qua: { id: don.id, maDon: don.ma_don },
          het_han: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      return don.id;
    });

    const ketQuaView = await this.layChiTietDonQuanTri(cn.id, donDaTaoId);

    this.realtimeGateway.phatSuKienDonOnline(cn.id, 'don-online.moi', {
      id: ketQuaView.id,
      maDon: ketQuaView.maDon,
      hoTenNguoiNhan: ketQuaView.hoTenNguoiNhan,
      tongThanhToan: ketQuaView.tongThanhToan,
      trangThai: ketQuaView.trangThai,
      trangThaiThanhToan: ketQuaView.trangThaiThanhToan,
    });

    return ketQuaView;
  }

  /**
   * Tra cứu tiến trình đơn hàng bằng Mã đơn + SĐT
   */
  async traCuuDonHangOnline(
    maDonRaw: string,
    soDienThoaiRaw: string,
    maChiNhanh?: string,
  ): Promise<DonHangOnlineView> {
    const maDon = (maDonRaw || '').replace(/^#/, '').trim().toUpperCase();
    const sdtChuan = chuanHoaSoDienThoaiVn(soDienThoaiRaw || '');

    if (!maDon || !sdtChuan) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Vui lòng nhập đầy đủ Mã đơn hàng và Số điện thoại đặt hàng',
      });
    }

    const cn = await this.layChiNhanhStorefront(maChiNhanh);
    const don = await this.prisma.donHangOnline.findFirst({
      where: {
        chi_nhanh_id: cn.id,
        ma_don: { equals: maDon, mode: 'insensitive' },
        so_dien_thoai: sdtChuan,
      },
      select: { id: true },
    });

    if (!don) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep:
          'Không tìm thấy đơn hàng khớp với Mã đơn và Số điện thoại đã nhập. Vui lòng kiểm tra lại.',
      });
    }

    return this.layChiTietDonQuanTri(cn.id, don.id);
  }

  /**
   * Khách tự hủy đơn trên trang Tra cứu khi đơn còn ở CHO_XAC_NHAN và chưa chuyển khoản thành công
   */
  async khachTuHuyDonOnline(
    dto: KhachHuyDonOnlineDto,
    maChiNhanh?: string,
  ): Promise<DonHangOnlineView> {
    const maDon = (dto.maDon || '').replace(/^#/, '').trim().toUpperCase();
    const sdtChuan = chuanHoaSoDienThoaiVn(dto.soDienThoai || '');
    const cn = await this.layChiNhanhStorefront(maChiNhanh);

    const don = await this.prisma.donHangOnline.findFirst({
      where: {
        chi_nhanh_id: cn.id,
        ma_don: { equals: maDon, mode: 'insensitive' },
        so_dien_thoai: sdtChuan,
      },
    });

    if (!don) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy đơn hàng khớp với Mã đơn và Số điện thoại',
      });
    }

    if (
      don.trang_thai !== TrangThaiDonHangOnline.CHO_XAC_NHAN ||
      don.trang_thai_thanh_toan === TrangThaiThanhToanOnline.DA_THANH_TOAN
    ) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep:
          'Đơn hàng đã được cửa hàng tiếp nhận chuẩn bị hoặc đã thanh toán nên không thể tự hủy trực tuyến. Vui lòng liên hệ Hotline cửa hàng.',
      });
    }

    const lyDo = dto.lyDo?.trim() || 'Khách hàng chủ động hủy đơn trên Website';
    await this.prisma.$transaction(async (tx) => {
      await tx.donHangOnline.update({
        where: { id: don.id },
        data: {
          trang_thai: TrangThaiDonHangOnline.DA_HUY,
          huy_luc: new Date(),
          ly_do_huy: lyDo,
          phien_ban: { increment: 1 },
        },
      });

      await tx.chuyenKhoanQR.updateMany({
        where: {
          don_hang_online_id: don.id,
          trang_thai_qr: TrangThaiQR.CHO_THANH_TOAN,
        },
        data: { trang_thai_qr: TrangThaiQR.DA_HUY },
      });

      await tx.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: cn.id,
          hanh_dong: 'KHACH_HUY_DON_ONLINE',
          doi_tuong: 'don_hang_online',
          doi_tuong_id: don.id,
          gia_tri_truoc: { trangThai: don.trang_thai },
          gia_tri_sau: { trangThai: TrangThaiDonHangOnline.DA_HUY },
          ly_do: lyDo,
          may_id: 'WEB-ONLINE',
        },
      });
    });

    const view = await this.layChiTietDonQuanTri(cn.id, don.id);
    this.realtimeGateway.phatSuKienDonOnline(
      cn.id,
      'don-online.cap-nhat',
      {
        id: view.id,
        maDon: view.maDon,
        trangThai: view.trangThai,
        trangThaiThanhToan: view.trangThaiThanhToan,
      },
      view.maDon,
    );
    return view;
  }

  // ============================================================================
  // 2. API QUẢN TRỊ ĐƠN HÀNG ONLINE & ĐỒNG BỘ HÓA ĐƠN / SEPAY
  // ============================================================================

  async layThongKeNhanhQuanTri(chiNhanhId: string) {
    const nhom = await this.prisma.donHangOnline.groupBy({
      by: ['trang_thai'],
      where: { chi_nhanh_id: chiNhanhId },
      _count: { _all: true },
    });

    const dem = {
      choXacNhan: 0,
      dangChuanBi: 0,
      dangGiao: 0,
      hoanThanh: 0,
      daHuy: 0,
      canXuLy: 0,
    };

    for (const r of nhom) {
      const sl = r._count._all;
      if (r.trang_thai === TrangThaiDonHangOnline.CHO_XAC_NHAN) dem.choXacNhan = sl;
      else if (r.trang_thai === TrangThaiDonHangOnline.DANG_CHUAN_BI) dem.dangChuanBi = sl;
      else if (r.trang_thai === TrangThaiDonHangOnline.DANG_GIAO) dem.dangGiao = sl;
      else if (r.trang_thai === TrangThaiDonHangOnline.HOAN_THANH) dem.hoanThanh = sl;
      else if (r.trang_thai === TrangThaiDonHangOnline.DA_HUY) dem.daHuy = sl;
    }
    dem.canXuLy = dem.choXacNhan + dem.dangChuanBi + dem.dangGiao;
    return dem;
  }

  async layDanhSachDonQuanTri(
    chiNhanhId: string,
    boLoc: {
      trangThai?: string;
      trangThaiThanhToan?: string;
      tuKhoa?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const where: Prisma.DonHangOnlineWhereInput = {
      chi_nhanh_id: chiNhanhId,
    };

    if (boLoc.trangThai && boLoc.trangThai !== 'TAT_CA') {
      where.trang_thai = boLoc.trangThai as TrangThaiDonHangOnline;
    }
    if (boLoc.trangThaiThanhToan && boLoc.trangThaiThanhToan !== 'TAT_CA') {
      where.trang_thai_thanh_toan = boLoc.trangThaiThanhToan as TrangThaiThanhToanOnline;
    }
    if (boLoc.tuKhoa && boLoc.tuKhoa.trim()) {
      const q = boLoc.tuKhoa.replace(/^#/, '').trim();
      const sdtQ = chuanHoaSoDienThoaiVn(q);
      where.OR = [
        { ma_don: { contains: q, mode: 'insensitive' } },
        { so_dien_thoai: { contains: sdtQ } },
        { ho_ten_nguoi_nhan: { contains: q, mode: 'insensitive' } },
      ];
    }

    const page = Math.max(1, boLoc.page || 1);
    const limit = Math.min(100, Math.max(1, boLoc.limit || 20));

    const [tongSo, danhSachRaw, thongKe] = await Promise.all([
      this.prisma.donHangOnline.count({ where }),
      this.prisma.donHangOnline.findMany({
        where,
        include: {
          hoa_don: { select: { id: true, ma_hd: true } },
          _count: { select: { chi_tiets: true } },
        },
        orderBy: { tao_luc: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.layThongKeNhanhQuanTri(chiNhanhId),
    ]);

    return {
      items: danhSachRaw.map((d) => ({
        id: d.id,
        maDon: d.ma_don,
        hoTenNguoiNhan: d.ho_ten_nguoi_nhan,
        soDienThoai: d.so_dien_thoai,
        hinhThucNhan: d.hinh_thuc_nhan,
        diaChiGiao: d.dia_chi_giao,
        khoangCachKm: d.khoang_cach_km != null ? Number(d.khoang_cach_km) : null,
        viDoGiao: d.vi_do_giao != null ? Number(d.vi_do_giao) : null,
        kinhDoGiao: d.kinh_do_giao != null ? Number(d.kinh_do_giao) : null,
        ngayMuonNhan: (d as { ngay_muon_nhan?: string | null }).ngay_muon_nhan ?? null,
        khungGioNhan: d.khung_gio_nhan,
        phuongThucThanhToan: d.phuong_thuc_thanh_toan,
        trangThai: d.trang_thai,
        trangThaiThanhToan: d.trang_thai_thanh_toan,
        tamTinhGoc: Number(d.tam_tinh_goc),
        tongGiamGia: Number(d.tong_giam_gia),
        phiGiaoHang: Number(d.phi_giao_hang),
        tongThanhToan: Number(d.tong_thanh_toan),
        soDongSanPham: d._count.chi_tiets,
        hoaDonId: d.hoa_don?.id ?? null,
        maHoaDon: d.hoa_don?.ma_hd ?? null,
        taoLuc: d.tao_luc.toISOString(),
      })),
      total: tongSo,
      page,
      limit,
      thongKe,
    };
  }

  async layChiTietDonQuanTri(
    chiNhanhId: string,
    id: string,
  ): Promise<DonHangOnlineView> {
    const [don, mapCh] = await Promise.all([
      this.prisma.donHangOnline.findFirst({
        where: { id, chi_nhanh_id: chiNhanhId },
        include: {
          hoa_don: { select: { id: true, ma_hd: true, diem_tich: true } },
          chuyen_khoan_qrs: {
            orderBy: { tao_luc: 'desc' },
            take: 1,
          },
          chi_tiets: {
            include: {
              hang_hoa: {
                select: {
                  ma_hang: true,
                  hinh_anh: true,
                  nhom_hang: {
                    select: {
                      ma_nhom: true,
                      ten_nhom: true,
                      hinh_anh_mac_dinh: true,
                    },
                  },
                },
              },
            },
            orderBy: { tao_luc: 'asc' },
          },
        },
      }),
      this.docMapCauHinh(this.prisma, chiNhanhId),
    ]);

    if (!don) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy đơn hàng online',
      });
    }

    const soTienMoiDiem = Math.max(1000, Number(mapCh.get('diem.so_tien_moi_diem') ?? 10000));
    const tongThanhToan = Number(don.tong_thanh_toan);
    const diemTichDuKien =
      don.hoa_don?.diem_tich ?? Math.floor(tongThanhToan / soTienMoiDiem);

    const qrGanNhat = don.chuyen_khoan_qrs[0] ?? null;
    let trangThaiQrStr = qrGanNhat?.trang_thai_qr ?? '';
    if (
      qrGanNhat &&
      qrGanNhat.trang_thai_qr === TrangThaiQR.CHO_THANH_TOAN &&
      qrGanNhat.thoi_gian_het_han.getTime() < Date.now()
    ) {
      trangThaiQrStr = TrangThaiQR.HET_HAN;
    }

    const lichSuMocThoiGian = this.taoLichSuMocThoiGianDon(don);

    const mapDanhGiaDon = new Map<string, string>();
    if (typeof this.prisma.danhGiaSanPham?.findMany === 'function') {
      const dsDanhGia = await this.prisma.danhGiaSanPham.findMany({
        where: { don_hang_online_id: don.id },
        select: { id: true, hang_hoa_id: true },
      });
      for (const dg of dsDanhGia) {
        mapDanhGiaDon.set(dg.hang_hoa_id, dg.id);
      }
    }

    return {
      id: don.id,
      maDon: don.ma_don,
      hoTenNguoiNhan: don.ho_ten_nguoi_nhan,
      soDienThoai: don.so_dien_thoai,
      hinhThucNhan: don.hinh_thuc_nhan,
      diaChiGiao: don.dia_chi_giao,
      khoangCachKm: don.khoang_cach_km != null ? Number(don.khoang_cach_km) : null,
      viDoGiao: don.vi_do_giao != null ? Number(don.vi_do_giao) : null,
      kinhDoGiao: don.kinh_do_giao != null ? Number(don.kinh_do_giao) : null,
      ngayMuonNhan: (don as { ngay_muon_nhan?: string | null }).ngay_muon_nhan ?? null,
      khungGioNhan: don.khung_gio_nhan,
      ghiChu: don.ghi_chu,
      phuongThucThanhToan: don.phuong_thuc_thanh_toan,
      trangThai: don.trang_thai,
      trangThaiThanhToan: don.trang_thai_thanh_toan,
      tamTinhGoc: Number(don.tam_tinh_goc),
      giamGiaDong: Number(don.giam_gia_dong),
      giamGiaHoaDon: Number(don.giam_gia_hoa_don),
      tongGiamGia: Number(don.tong_giam_gia),
      phiGiaoHang: Number(don.phi_giao_hang),
      tongThanhToan,
      maKhuyenMai: don.ma_khuyen_mai,
      diemTichDuKien,
      taoLuc: don.tao_luc.toISOString(),
      xacNhanLuc: don.xac_nhan_luc?.toISOString() ?? null,
      giaoHangLuc: don.giao_hang_luc?.toISOString() ?? null,
      hoanThanhLuc: don.hoan_thanh_luc?.toISOString() ?? null,
      huyLuc: don.huy_luc?.toISOString() ?? null,
      lyDoHuy: don.ly_do_huy ?? null,
      hoaDonId: don.hoa_don?.id ?? null,
      maHoaDon: don.hoa_don?.ma_hd ?? null,
      choPhepKhachTuHuy:
        don.trang_thai === TrangThaiDonHangOnline.CHO_XAC_NHAN &&
        don.trang_thai_thanh_toan !== TrangThaiThanhToanOnline.DA_THANH_TOAN,
      qrThanhToan: qrGanNhat
        ? {
            qrId: qrGanNhat.id,
            maQR: qrGanNhat.ma_qr,
            noiDungCK: qrGanNhat.noi_dung_ck,
            soTien: Number(qrGanNhat.so_tien),
            trangThai: trangThaiQrStr,
            thoiGianHetHan: qrGanNhat.thoi_gian_het_han.toISOString(),
          }
        : null,
      lichSuMocThoiGian,
      chiTiet: don.chi_tiets.map((ct) => ({
        id: ct.id,
        hangHoaId: ct.hang_hoa_id,
        donViId: ct.don_vi_id,
        maHang: ct.hang_hoa?.ma_hang || '',
        tenHang: ct.ten_hang_snapshot,
        tenDonVi: ct.ten_don_vi_snapshot,
        hinhAnh: ct.hang_hoa?.hinh_anh ?? null,
        maNhom: ct.hang_hoa?.nhom_hang?.ma_nhom || '',
        tenNhom: ct.hang_hoa?.nhom_hang?.ten_nhom || '',
        hinhAnhMacDinhNhom: ct.hang_hoa?.nhom_hang?.hinh_anh_mac_dinh ?? null,
        soLuong: Number(ct.so_luong),
        heSoQuyDoi: Number(ct.he_so_quy_doi),
        soLuongQuyDoi: Number(ct.so_luong_quy_doi),
        donGiaGoc: Number(ct.don_gia_goc),
        tienGiamDong: Number(ct.tien_giam_dong),
        thanhTien: Number(ct.thanh_tien),
        daDanhGia: mapDanhGiaDon.has(ct.hang_hoa_id),
        danhGiaId: mapDanhGiaDon.get(ct.hang_hoa_id) ?? null,
      })),
    };
  }

  private taoLichSuMocThoiGianDon(don: {
    trang_thai: TrangThaiDonHangOnline;
    trang_thai_thanh_toan: TrangThaiThanhToanOnline;
    hinh_thuc_nhan: HinhThucNhanHangOnline;
    phuong_thuc_thanh_toan: PhuongThucThanhToanOnline;
    tao_luc: Date;
    xac_nhan_luc: Date | null;
    giao_hang_luc: Date | null;
    hoan_thanh_luc: Date | null;
    huy_luc: Date | null;
    ly_do_huy: string | null;
  }): MocThoiGianDonOnline[] {
    const laTaiQuay = don.hinh_thuc_nhan === HinhThucNhanHangOnline.NHAN_TAI_QUAY;
    const thuTu: Record<TrangThaiDonHangOnline, number> = {
      [TrangThaiDonHangOnline.CHO_XAC_NHAN]: 1,
      [TrangThaiDonHangOnline.DANG_CHUAN_BI]: 2,
      [TrangThaiDonHangOnline.DANG_GIAO]: 3,
      [TrangThaiDonHangOnline.HOAN_THANH]: 4,
      [TrangThaiDonHangOnline.DA_HUY]: 0,
    };
    const capHienTai = thuTu[don.trang_thai];

    const danhSach: MocThoiGianDonOnline[] = [
      {
        buoc: 'DAT_HANG',
        tieuDe: 'Đã đặt hàng',
        moTa:
          don.phuong_thuc_thanh_toan === PhuongThucThanhToanOnline.SEPAY_QR
            ? don.trang_thai_thanh_toan === TrangThaiThanhToanOnline.DA_THANH_TOAN
              ? 'Đã ghi nhận đơn và xác nhận thanh toán VietQR'
              : 'Đơn hàng đã khởi tạo, đang chờ quét mã VietQR'
            : 'Đơn hàng đã gửi tới siêu thị KeyMart',
        thoiGian: don.tao_luc.toISOString(),
        daHoanThanh: capHienTai >= 1 || don.trang_thai === TrangThaiDonHangOnline.DA_HUY,
        dangHienTai: don.trang_thai === TrangThaiDonHangOnline.CHO_XAC_NHAN,
      },
      {
        buoc: 'CHUAN_BI',
        tieuDe: 'Đang chuẩn bị hàng',
        moTa: 'Nhân viên siêu thị chọn lọc hàng mới theo chuẩn hạn dùng FEFO',
        thoiGian: don.xac_nhan_luc?.toISOString() ?? null,
        daHoanThanh: capHienTai >= 2,
        dangHienTai: don.trang_thai === TrangThaiDonHangOnline.DANG_CHUAN_BI,
      },
      {
        buoc: 'DANG_GIAO',
        tieuDe: laTaiQuay ? 'Sẵn sàng nhận tại quầy' : 'Đang giao hàng',
        moTa: laTaiQuay
          ? 'Đơn đã đóng gói xong tại quầy dịch vụ KeyMart'
          : 'Đơn hàng đang trên đường giao tới địa chỉ của bạn',
        thoiGian: don.giao_hang_luc?.toISOString() ?? null,
        daHoanThanh: capHienTai >= 3,
        dangHienTai: don.trang_thai === TrangThaiDonHangOnline.DANG_GIAO,
      },
      {
        buoc: 'HOAN_THANH',
        tieuDe: laTaiQuay ? 'Đã nhận hàng' : 'Giao thành công',
        moTa: 'Hoàn tất đơn hàng, xuất hóa đơn và tích điểm thành viên',
        thoiGian: don.hoan_thanh_luc?.toISOString() ?? null,
        daHoanThanh: capHienTai >= 4,
        dangHienTai: don.trang_thai === TrangThaiDonHangOnline.HOAN_THANH,
      },
    ];

    if (don.trang_thai === TrangThaiDonHangOnline.DA_HUY) {
      danhSach.push({
        buoc: 'DA_HUY',
        tieuDe: 'Đã hủy đơn hàng',
        moTa: don.ly_do_huy || 'Đơn hàng đã bị hủy và giải phóng tồn kho giữ tạm',
        thoiGian: don.huy_luc?.toISOString() ?? null,
        daHoanThanh: true,
        dangHienTai: true,
      });
    }

    return danhSach;
  }

  /**
   * Được gọi tự động từ ThanhToanService khi Webhook SePay xác nhận tiền vào mã QR của đơn Online
   */
  async xuLyWebhookThanhToanThanhCongChoDonOnline(
    donHangOnlineId: string,
    maGiaoDich: string,
  ) {
    const don = await this.prisma.donHangOnline.findUnique({
      where: { id: donHangOnlineId },
    });
    if (!don) return null;

    if (don.trang_thai === TrangThaiDonHangOnline.DA_HUY) {
      return don;
    }

    const chuyenSangChuanBi =
      don.trang_thai === TrangThaiDonHangOnline.CHO_XAC_NHAN;
    const now = new Date();

    const capNhat = await this.prisma.$transaction(async (tx) => {
      const d = await tx.donHangOnline.update({
        where: { id: don.id },
        data: {
          trang_thai_thanh_toan: TrangThaiThanhToanOnline.DA_THANH_TOAN,
          ...(chuyenSangChuanBi
            ? {
                trang_thai: TrangThaiDonHangOnline.DANG_CHUAN_BI,
                xac_nhan_luc: don.xac_nhan_luc ?? now,
              }
            : {}),
          phien_ban: { increment: 1 },
        },
      });

      await tx.canhBao.create({
        data: {
          chi_nhanh_id: don.chi_nhanh_id,
          loai: LoaiCanhBao.DON_ONLINE_MOI,
          nhom_thong_bao: NhomThongBao.DON_HANG,
          muc_do_nghiem_trong: MucDoNghiemTrong.THONG_TIN,
          tieu_de: `Đơn #${don.ma_don} đã thanh toán VietQR`,
          muc_do: 1,
          noi_dung: `SePay xác nhận tự động giao dịch ${maGiaoDich} (${Number(don.tong_thanh_toan).toLocaleString('vi-VN')} đ) cho đơn #${don.ma_don}. Đơn đã chuyển sang Đang chuẩn bị.`,
        },
      });

      return d;
    });

    this.realtimeGateway.phatSuKienDonOnline(
      don.chi_nhanh_id,
      'don-online.cap-nhat',
      {
        id: capNhat.id,
        maDon: capNhat.ma_don,
        trangThai: capNhat.trang_thai,
        trangThaiThanhToan: capNhat.trang_thai_thanh_toan,
      },
      capNhat.ma_don,
    );

    return capNhat;
  }

  /**
   * Quản trị xác nhận thủ công đã nhận tiền cho đơn SEPAY_QR (dự phòng khi test local hoặc ngân hàng trễ webhook)
   */
  async xacNhanThanhToanTayDonOnline(
    chiNhanhId: string,
    nguoiXacNhanId: string,
    id: string,
    dto: XacNhanThanhToanTayDonOnlineDto,
  ): Promise<DonHangOnlineView> {
    if (!dto.lyDo || !dto.lyDo.trim()) {
      throw new UnprocessableEntityException({
        maLoi: 'THIEU_LY_DO',
        thongDiep: 'Bắt buộc nhập lý do khi xác nhận thanh toán thủ công',
      });
    }

    const don = await this.prisma.donHangOnline.findFirst({
      where: { id, chi_nhanh_id: chiNhanhId },
      include: {
        chuyen_khoan_qrs: { orderBy: { tao_luc: 'desc' }, take: 1 },
      },
    });

    if (!don) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy đơn hàng online',
      });
    }

    if (don.trang_thai === TrangThaiDonHangOnline.DA_HUY) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: 'Không thể xác nhận thanh toán cho đơn hàng đã hủy',
      });
    }

    if (don.trang_thai_thanh_toan === TrangThaiThanhToanOnline.DA_THANH_TOAN) {
      return this.layChiTietDonQuanTri(chiNhanhId, id);
    }

    const now = new Date();
    const chuyenSangChuanBi = don.trang_thai === TrangThaiDonHangOnline.CHO_XAC_NHAN;

    await this.prisma.$transaction(async (tx) => {
      if (don.chuyen_khoan_qrs[0]) {
        await tx.chuyenKhoanQR.update({
          where: { id: don.chuyen_khoan_qrs[0].id },
          data: {
            trang_thai_qr: TrangThaiQR.XAC_NHAN_TAY,
            tu_dong: false,
            ly_do_xac_nhan_tay: dto.lyDo.trim(),
            nguoi_xac_nhan_id: nguoiXacNhanId,
            phien_ban: { increment: 1 },
          },
        });
      }

      await tx.donHangOnline.update({
        where: { id: don.id },
        data: {
          trang_thai_thanh_toan: TrangThaiThanhToanOnline.DA_THANH_TOAN,
          nguoi_xu_ly_id: nguoiXacNhanId,
          ...(chuyenSangChuanBi
            ? {
                trang_thai: TrangThaiDonHangOnline.DANG_CHUAN_BI,
                xac_nhan_luc: don.xac_nhan_luc ?? now,
              }
            : {}),
          phien_ban: { increment: 1 },
        },
      });

      await tx.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: nguoiXacNhanId,
          hanh_dong: 'XAC_NHAN_THANH_TOAN_DON_ONLINE_TAY',
          doi_tuong: 'don_hang_online',
          doi_tuong_id: don.id,
          gia_tri_truoc: {
            trangThai: don.trang_thai,
            trangThaiThanhToan: don.trang_thai_thanh_toan,
          },
          gia_tri_sau: {
            trangThai: chuyenSangChuanBi
              ? TrangThaiDonHangOnline.DANG_CHUAN_BI
              : don.trang_thai,
            trangThaiThanhToan: TrangThaiThanhToanOnline.DA_THANH_TOAN,
          },
          ly_do: dto.lyDo.trim(),
          may_id: 'QUAN-TRI',
        },
      });
    });

    const view = await this.layChiTietDonQuanTri(chiNhanhId, id);
    this.realtimeGateway.phatSuKienDonOnline(
      chiNhanhId,
      'don-online.cap-nhat',
      {
        id: view.id,
        maDon: view.maDon,
        trangThai: view.trangThai,
        trangThaiThanhToan: view.trangThaiThanhToan,
      },
      view.maDon,
    );
    return view;
  }

  /**
   * Quản trị chuyển trạng thái đơn hàng Online:
   * - CHO_XAC_NHAN -> DANG_CHUAN_BI | DA_HUY
   * - DANG_CHUAN_BI -> DANG_GIAO | HOAN_THANH | DA_HUY
   * - DANG_GIAO -> HOAN_THANH | DA_HUY
   * Khi chuyển sang HOAN_THANH: Khóa dòng trừ kho FEFO thật + tạo HoaDon (kenh_ban = 'ONLINE', ca_id = null) + tích điểm SĐT!
   */
  async chuyenTrangThaiDonQuanTri(
    chiNhanhId: string,
    nguoiThucHienId: string,
    vaiTro: string,
    id: string,
    dto: CapNhatTrangThaiDonOnlineDto,
  ): Promise<DonHangOnlineView> {
    const donHienTai = await this.prisma.donHangOnline.findFirst({
      where: { id, chi_nhanh_id: chiNhanhId },
      include: {
        chi_tiets: true,
        chuyen_khoan_qrs: { orderBy: { tao_luc: 'desc' }, take: 1 },
        hoa_don: { select: { id: true, ma_hd: true } },
      },
    });

    if (!donHienTai) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy đơn hàng online',
      });
    }

    if (donHienTai.trang_thai === dto.trangThai) {
      return this.layChiTietDonQuanTri(chiNhanhId, id);
    }

    if (
      donHienTai.trang_thai === TrangThaiDonHangOnline.HOAN_THANH ||
      donHienTai.trang_thai === TrangThaiDonHangOnline.DA_HUY
    ) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: `Đơn hàng đã ở trạng thái kết thúc (${donHienTai.trang_thai}), không thể chuyển đổi thêm`,
      });
    }

    const hopLeMap: Record<TrangThaiDonHangOnline, TrangThaiDonHangOnline[]> = {
      [TrangThaiDonHangOnline.CHO_XAC_NHAN]: [
        TrangThaiDonHangOnline.DANG_CHUAN_BI,
        TrangThaiDonHangOnline.DA_HUY,
      ],
      [TrangThaiDonHangOnline.DANG_CHUAN_BI]: [
        TrangThaiDonHangOnline.DANG_GIAO,
        TrangThaiDonHangOnline.HOAN_THANH,
        TrangThaiDonHangOnline.DA_HUY,
      ],
      [TrangThaiDonHangOnline.DANG_GIAO]: [
        TrangThaiDonHangOnline.HOAN_THANH,
        TrangThaiDonHangOnline.DA_HUY,
      ],
      [TrangThaiDonHangOnline.HOAN_THANH]: [],
      [TrangThaiDonHangOnline.DA_HUY]: [],
    };

    if (!hopLeMap[donHienTai.trang_thai].includes(dto.trangThai)) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: `Không thể chuyển trực tiếp từ ${donHienTai.trang_thai} sang ${dto.trangThai}`,
      });
    }

    const now = new Date();

    // Nhánh 1: HỦY ĐƠN (nhả tồn đang giữ)
    if (dto.trangThai === TrangThaiDonHangOnline.DA_HUY) {
      if (!dto.lyDoHuy || !dto.lyDoHuy.trim()) {
        throw new UnprocessableEntityException({
          maLoi: 'THIEU_LY_DO',
          thongDiep: 'Bắt buộc nhập lý do khi hủy đơn hàng online',
        });
      }

      const daThanhToan =
        donHienTai.trang_thai_thanh_toan === TrangThaiThanhToanOnline.DA_THANH_TOAN;

      await this.prisma.$transaction(async (tx) => {
        await tx.donHangOnline.update({
          where: { id: donHienTai.id },
          data: {
            trang_thai: TrangThaiDonHangOnline.DA_HUY,
            trang_thai_thanh_toan: daThanhToan
              ? TrangThaiThanhToanOnline.HOAN_TIEN
              : donHienTai.trang_thai_thanh_toan === TrangThaiThanhToanOnline.CHO_THANH_TOAN
                ? TrangThaiThanhToanOnline.CHUA_THANH_TOAN
                : donHienTai.trang_thai_thanh_toan,
            huy_luc: now,
            ly_do_huy: dto.lyDoHuy!.trim(),
            nguoi_huy_id: nguoiThucHienId,
            phien_ban: { increment: 1 },
          },
        });

        await tx.chuyenKhoanQR.updateMany({
          where: {
            don_hang_online_id: donHienTai.id,
            trang_thai_qr: TrangThaiQR.CHO_THANH_TOAN,
          },
          data: { trang_thai_qr: TrangThaiQR.DA_HUY },
        });

        await tx.nhatKyHeThong.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            tai_khoan_id: nguoiThucHienId,
            hanh_dong: 'HUY_DON_ONLINE',
            doi_tuong: 'don_hang_online',
            doi_tuong_id: donHienTai.id,
            gia_tri_truoc: { trangThai: donHienTai.trang_thai },
            gia_tri_sau: { trangThai: TrangThaiDonHangOnline.DA_HUY },
            ly_do: dto.lyDoHuy!.trim(),
            may_id: 'QUAN-TRI',
          },
        });
      });

      const viewHuy = await this.layChiTietDonQuanTri(chiNhanhId, id);
      this.realtimeGateway.phatSuKienDonOnline(
        chiNhanhId,
        'don-online.cap-nhat',
        {
          id: viewHuy.id,
          maDon: viewHuy.maDon,
          trangThai: viewHuy.trangThai,
          trangThaiThanhToan: viewHuy.trangThaiThanhToan,
        },
        viewHuy.maDon,
      );
      return viewHuy;
    }

    // Nhánh 2: Chuyển bước trung gian (DANG_CHUAN_BI hoặc DANG_GIAO)
    if (
      dto.trangThai === TrangThaiDonHangOnline.DANG_CHUAN_BI ||
      dto.trangThai === TrangThaiDonHangOnline.DANG_GIAO
    ) {
      await this.prisma.$transaction(async (tx) => {
        await tx.donHangOnline.update({
          where: { id: donHienTai.id },
          data: {
            trang_thai: dto.trangThai,
            nguoi_xu_ly_id: nguoiThucHienId,
            ...(dto.trangThai === TrangThaiDonHangOnline.DANG_CHUAN_BI
              ? { xac_nhan_luc: donHienTai.xac_nhan_luc ?? now }
              : {
                  xac_nhan_luc: donHienTai.xac_nhan_luc ?? now,
                  giao_hang_luc: donHienTai.giao_hang_luc ?? now,
                }),
            phien_ban: { increment: 1 },
          },
        });

        await tx.nhatKyHeThong.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            tai_khoan_id: nguoiThucHienId,
            hanh_dong: 'CAP_NHAT_TRANG_THAI_DON_ONLINE',
            doi_tuong: 'don_hang_online',
            doi_tuong_id: donHienTai.id,
            gia_tri_truoc: { trangThai: donHienTai.trang_thai },
            gia_tri_sau: { trangThai: dto.trangThai },
            may_id: 'QUAN-TRI',
          },
        });
      });

      const viewTg = await this.layChiTietDonQuanTri(chiNhanhId, id);
      this.realtimeGateway.phatSuKienDonOnline(
        chiNhanhId,
        'don-online.cap-nhat',
        {
          id: viewTg.id,
          maDon: viewTg.maDon,
          trangThai: viewTg.trangThai,
          trangThaiThanhToan: viewTg.trangThaiThanhToan,
        },
        viewTg.maDon,
      );
      return viewTg;
    }

    // Nhánh 3: HOÀN THÀNH ĐƠN HÀNG ONLINE -> Trừ kho FEFO khóa dòng + Ghi HoaDon kênh ONLINE + Tích điểm
    if (
      donHienTai.phuong_thuc_thanh_toan === PhuongThucThanhToanOnline.SEPAY_QR &&
      donHienTai.trang_thai_thanh_toan !== TrangThaiThanhToanOnline.DA_THANH_TOAN
    ) {
      throw new ConflictException({
        maLoi: 'CHUA_THANH_TOAN_QR',
        thongDiep:
          'Đơn hàng chọn Chuyển khoản VietQR nhưng chưa được xác nhận thanh toán. Vui lòng chờ SePay hoặc bấm "Xác nhận thanh toán tay" trước khi Hoàn thành.',
      });
    }

    const mapCh = await this.docMapCauHinh(this.prisma, chiNhanhId);
    const soTienMoiDiem = Math.max(1000, Number(mapCh.get('diem.so_tien_moi_diem') ?? 10000));

    await this.prisma.$transaction(async (tx) => {
      // Khóa dòng đơn hàng online để đảm bảo chống bấm đúp tạo 2 HoaDon
      const rowsKhoa: Array<{ id: string; trang_thai: string }> = await tx.$queryRaw`
        SELECT id, trang_thai FROM don_hang_online
        WHERE id = ${donHienTai.id}::uuid
        FOR UPDATE;
      `;
      if (!rowsKhoa[0] || rowsKhoa[0].trang_thai === TrangThaiDonHangOnline.HOAN_THANH) {
        return;
      }

      const hoaDonId = crypto.randomUUID();
      const ngayChuoi = new Date(Date.now() + 7 * 3600 * 1000)
        .toISOString()
        .slice(2, 10)
        .replace(/-/g, '');
      const maHd = `HD-WEB-${ngayChuoi}-${donHienTai.ma_don.slice(-4).toUpperCase()}-${hoaDonId.slice(0, 4).toUpperCase()}`;

      // 1. Trừ kho FEFO thực tế (SELECT ... FOR UPDATE trên lo_hang) và kiểm tra giá vốn
      const phanBoTheoChiTiet = new Map<
        string,
        Array<{ loHangId: string; soLuong: number; giaVon: bigint }>
      >();

      for (const ct of donHienTai.chi_tiets) {
        const slCoSo = Number(ct.so_luong_quy_doi);
        const phanBoLos = await this.khoService.truKhoFEFO(tx, chiNhanhId, {
          hangHoaId: ct.hang_hoa_id,
          soLuongCanXuat: slCoSo,
          chungTuLoai: 'HOA_DON',
          chungTuId: hoaDonId,
          boiCanhBan: 'ONLINE',
          creatorName: nguoiThucHienId,
        });

        // Kiểm tra không bán dưới giá vốn đối với giá niêm yết gốc (trừ khi có khuyến mãi hoặc Quản lý cho phép)
        let tongGv = 0;
        for (const pb of phanBoLos) {
          tongGv += pb.soLuongXuat * Number(pb.giaVon);
        }
        const donGiaVonDonViBan =
          Number(ct.so_luong) > 0 ? tongGv / Number(ct.so_luong) : 0;
        const coKhuyenMaiDong = Number(ct.tien_giam_dong) > 0 || Boolean(ct.khuyen_mai_id);
        if (
          !coKhuyenMaiDong &&
          !(dto.choPhepDuoiGiaVon && vaiTro === 'QUAN_LY') &&
          donGiaVonDonViBan > 0 &&
          Number(ct.don_gia_goc) < donGiaVonDonViBan
        ) {
          throw new UnprocessableEntityException({
            maLoi: 'DUOI_GIA_VON',
            thongDiep: `Sản phẩm "${ct.ten_hang_snapshot}" có giá bán niêm yết (${Number(ct.don_gia_goc).toLocaleString('vi-VN')} đ) thấp hơn giá vốn lô FEFO (${Math.round(donGiaVonDonViBan).toLocaleString('vi-VN')} đ)`,
          });
        }

        phanBoTheoChiTiet.set(
          ct.id,
          phanBoLos.map((pb) => ({
            loHangId: pb.loHangId,
            soLuong: pb.soLuongXuat,
            giaVon: BigInt(pb.giaVon),
          })),
        );
      }

      // 2. Gắn / tạo hồ sơ KhachHang theo SĐT để tích điểm thành viên tự động
      const sdtChuan = chuanHoaSoDienThoaiVn(donHienTai.so_dien_thoai);
      let khachHang = await tx.khachHang.findFirst({
        where: {
          chi_nhanh_id: chiNhanhId,
          so_dien_thoai: sdtChuan,
          da_xoa_vinh_vien_luc: null,
        },
      });

      if (khachHang) {
        const khKhoa: Array<{ id: string; diem_hien_co: number }> = await tx.$queryRaw`
          SELECT id, diem_hien_co FROM khach_hang WHERE id = ${khachHang.id}::uuid FOR UPDATE;
        `;
        if (khKhoa[0]) {
          khachHang = { ...khachHang, diem_hien_co: khKhoa[0].diem_hien_co };
        }
      } else {
        const maKh = `KH-${sdtChuan.slice(-6)}-${Date.now().toString().slice(-4)}`;
        khachHang = await tx.khachHang.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            ma_kh: maKh,
            so_dien_thoai: sdtChuan,
            ho_ten: donHienTai.ho_ten_nguoi_nhan,
            diem_hien_co: 0,
            tong_tien_da_mua: 0n,
            tao_boi: nguoiThucHienId,
          },
        });
      }

      const tongThanhToanNum = Number(donHienTai.tong_thanh_toan);
      const diemTich = Math.floor(tongThanhToanNum / soTienMoiDiem);

      // 3. Tạo HoaDon chính thức (kenh_ban = 'ONLINE', ca_id = null — không ảnh hưởng két tiền mặt POS)
      const hoaDon = await tx.hoaDon.create({
        data: {
          id: hoaDonId,
          chi_nhanh_id: chiNhanhId,
          ma_hd: maHd,
          thoi_gian: now,
          nguoi_ban_id: nguoiThucHienId,
          ca_id: null,
          may_id: 'WEB-ONLINE',
          kenh_ban: KenhBanHang.ONLINE,
          phi_giao_hang: donHienTai.phi_giao_hang,
          don_hang_online_id: donHienTai.id,
          khach_hang_id: khachHang.id,
          tong_tien: donHienTai.tam_tinh_goc,
          tien_giam: donHienTai.tong_giam_gia,
          tien_giam_voucher: 0n,
          diem_dung: 0,
          diem_tich: diemTich,
          trang_thai: TrangThaiHoaDon.DA_THANH_TOAN,
          so_lan_in: 0,
          tao_boi: nguoiThucHienId,
        },
      });

      // 4. Phân bổ giảm giá hóa đơn xuống từng dòng để lưu ChiTietHoaDon + PhanBoLo chuẩn xác
      const tongSauGiamDong = donHienTai.chi_tiets.reduce(
        (s, c) => s + Number(c.thanh_tien),
        0,
      );
      const giamHdNum = Number(donHienTai.giam_gia_hoa_don);
      let daPhanBoHd = 0;
      const giamPhanBoArr = donHienTai.chi_tiets.map((c) => {
        if (tongSauGiamDong <= 0 || giamHdNum <= 0) return 0;
        const g = lamTronNuaLen((giamHdNum * Number(c.thanh_tien)) / tongSauGiamDong);
        daPhanBoHd += g;
        return g;
      });
      if (giamHdNum > 0 && giamPhanBoArr.length > 0) {
        let idxMax = 0;
        for (let i = 1; i < donHienTai.chi_tiets.length; i++) {
          if (Number(donHienTai.chi_tiets[i].thanh_tien) > Number(donHienTai.chi_tiets[idxMax].thanh_tien)) {
            idxMax = i;
          }
        }
        giamPhanBoArr[idxMax] += giamHdNum - daPhanBoHd;
      }

      for (let i = 0; i < donHienTai.chi_tiets.length; i++) {
        const ct = donHienTai.chi_tiets[i];
        const thanhTienThuc = Math.max(0, Number(ct.thanh_tien) - giamPhanBoArr[i]);
        const ctHd = await tx.chiTietHoaDon.create({
          data: {
            hoa_don_id: hoaDon.id,
            hang_hoa_id: ct.hang_hoa_id,
            don_vi_id: ct.don_vi_id,
            so_luong: ct.so_luong,
            don_gia: ct.don_gia_goc,
            thanh_tien: BigInt(thanhTienThuc),
            khuyen_mai_id: ct.khuyen_mai_id ?? donHienTai.khuyen_mai_hoa_don_id ?? null,
            tao_boi: nguoiThucHienId,
          },
        });

        const dsPb = phanBoTheoChiTiet.get(ct.id) || [];
        for (const pb of dsPb) {
          await tx.phanBoLo.create({
            data: {
              chi_tiet_id: ctHd.id,
              lo_hang_id: pb.loHangId,
              so_luong: pb.soLuong,
              gia_von: pb.giaVon,
            },
          });
        }
      }

      // 5. Ghi nhận bản ghi ThanhToan
      const laCod =
        donHienTai.phuong_thuc_thanh_toan === PhuongThucThanhToanOnline.COD;
      const banGhiTt = await tx.thanhToan.create({
        data: {
          hoa_don_id: hoaDon.id,
          phuong_thuc: laCod ? PhuongThucTT.TIEN_MAT : PhuongThucTT.CHUYEN_KHOAN,
          so_tien: donHienTai.tong_thanh_toan,
          trang_thai: 'THANH_CONG',
          tao_boi: nguoiThucHienId,
        },
      });

      if (laCod) {
        await tx.tienMat.create({
          data: {
            thanh_toan_id: banGhiTt.id,
            tien_khach_dua: donHienTai.tong_thanh_toan,
            tien_thoi_lai: 0n,
          },
        });
      } else if (donHienTai.chuyen_khoan_qrs[0]) {
        await tx.chuyenKhoanQR.update({
          where: { id: donHienTai.chuyen_khoan_qrs[0].id },
          data: {
            thanh_toan_id: banGhiTt.id,
            hoa_don_id: hoaDon.id,
          },
        });
      }

      // 6. Tích điểm thành viên
      const soDuDiemMoi = khachHang.diem_hien_co + diemTich;
      if (diemTich > 0) {
        await tx.lichSuDiem.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            khach_hang_id: khachHang.id,
            loai: LoaiBienDongDiem.TICH_DIEM,
            so_diem: diemTich,
            so_du_sau: soDuDiemMoi,
            hoa_don_id: hoaDon.id,
            nguoi_thuc_hien_id: nguoiThucHienId,
            ly_do: `Tích điểm đơn hàng Online #${donHienTai.ma_don} (${hoaDon.ma_hd})`,
          },
        });
      }

      await tx.khachHang.update({
        where: { id: khachHang.id },
        data: {
          diem_hien_co: soDuDiemMoi,
          tong_tien_da_mua: { increment: donHienTai.tong_thanh_toan },
          phien_ban: { increment: 1 },
        },
      });

      // 7. Cập nhật trạng thái đơn Online -> HOAN_THANH & DA_THANH_TOAN
      await tx.donHangOnline.update({
        where: { id: donHienTai.id },
        data: {
          khach_hang_id: khachHang.id,
          trang_thai: TrangThaiDonHangOnline.HOAN_THANH,
          trang_thai_thanh_toan: TrangThaiThanhToanOnline.DA_THANH_TOAN,
          xac_nhan_luc: donHienTai.xac_nhan_luc ?? now,
          giao_hang_luc: donHienTai.giao_hang_luc ?? now,
          hoan_thanh_luc: now,
          nguoi_xu_ly_id: nguoiThucHienId,
          phien_ban: { increment: 1 },
        },
      });

      await tx.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: nguoiThucHienId,
          hanh_dong: 'HOAN_THANH_DON_ONLINE',
          doi_tuong: 'don_hang_online',
          doi_tuong_id: donHienTai.id,
          gia_tri_truoc: { trangThai: donHienTai.trang_thai },
          gia_tri_sau: {
            trangThai: TrangThaiDonHangOnline.HOAN_THANH,
            hoaDonId: hoaDon.id,
            maHoaDon: hoaDon.ma_hd,
            tongThanhToan: tongThanhToanNum,
          },
          may_id: 'QUAN-TRI',
        },
      });

      await tx.suKienOutbox.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ten_su_kien: 'DonHangOnlineHoanThanh',
          noi_dung: {
            donHangOnlineId: donHienTai.id,
            maDon: donHienTai.ma_don,
            hoaDonId: hoaDon.id,
            maHoaDon: hoaDon.ma_hd,
            tongThanhToan: tongThanhToanNum,
          },
        },
      });
    });

    const viewHt = await this.layChiTietDonQuanTri(chiNhanhId, id);
    this.realtimeGateway.phatSuKienDonOnline(
      chiNhanhId,
      'don-online.cap-nhat',
      {
        id: viewHt.id,
        maDon: viewHt.maDon,
        trangThai: viewHt.trangThai,
        trangThaiThanhToan: viewHt.trangThaiThanhToan,
        hoaDonId: viewHt.hoaDonId,
        maHoaDon: viewHt.maHoaDon,
      },
      viewHt.maDon,
    );
    return viewHt;
  }
}

