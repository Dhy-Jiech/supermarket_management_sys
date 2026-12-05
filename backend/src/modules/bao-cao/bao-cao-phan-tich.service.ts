import { BadRequestException, Injectable } from '@nestjs/common';
import {
  LoaiHang,
  LyDoTraHang,
  PhuongThucTT,
  TrangThaiCa,
  TrangThaiDonHang,
  TrangThaiHoaDon,
  TrangThaiPhieu,
  TrangThaiXuLyChenhLech,
} from '@prisma/client';
import type {
  BaoCaoBanHangHieuSuat,
  BaoCaoBienDongGiaNhap,
  BaoCaoNhapHangNcc,
  BaoCaoTaiChinhLaiLo,
  BaoCaoTonKhoKiemKe,
  DoanhThuThuTrongTuanItem,
  HangBanXepHangItem,
  KhoanThatThoatTaiChinhItem,
  TopKhuyenMaiItem,
} from '@sieuthi/shared';
import { PrismaService } from '../../common/prisma/prisma.service';

const TEN_THU_VN: Record<number, string> = {
  1: 'Thứ 2',
  2: 'Thứ 3',
  3: 'Thứ 4',
  4: 'Thứ 5',
  5: 'Thứ 6',
  6: 'Thứ 7',
  7: 'Chủ nhật',
};

const TEN_PHUONG_THUC_VN: Record<string, string> = {
  [PhuongThucTT.TIEN_MAT]: 'Tiền mặt',
  [PhuongThucTT.CHUYEN_KHOAN]: 'Chuyển khoản QR',
};

function lamTron(val: number, chuSo = 2): number {
  if (!Number.isFinite(val)) return 0;
  const heSo = 10 ** chuSo;
  return Math.round(val * heSo) / heSo;
}

function chiaAnToan(tuSo: number, mauSo: number, chuSo = 2): number {
  if (!Number.isFinite(tuSo) || !Number.isFinite(mauSo) || mauSo === 0) {
    return 0;
  }
  return lamTron(tuSo / mauSo, chuSo);
}

/** Chuyển Date UTC sang thông tin ngày/giờ/thứ theo múi giờ Việt Nam (UTC+7). */
function layThoiGianVn(date: Date): {
  ngay: string;
  gio: number;
  thu: number; // 1 = T2 ... 7 = CN
} {
  const vnDate = new Date(date.getTime() + 7 * 3600 * 1000);
  const ngay = vnDate.toISOString().slice(0, 10);
  const gio = vnDate.getUTCHours();
  const jsDay = vnDate.getUTCDay(); // 0 = CN, 1 = T2 ... 6 = T7
  const thu = jsDay === 0 ? 7 : jsDay;
  return { ngay, gio, thu };
}

@Injectable()
export class BaoCaoPhanTichService {
  constructor(private readonly prisma: PrismaService) {}

  private chuanHoaKhoangThoiGian(tuNgay?: string, denNgay?: string) {
    let tu: Date;
    let den: Date;

    if (tuNgay) {
      if (tuNgay.length <= 10 && /^\d{4}-\d{2}-\d{2}$/.test(tuNgay)) {
        tu = new Date(`${tuNgay}T00:00:00.000+07:00`);
      } else {
        tu = new Date(tuNgay);
      }
      if (Number.isNaN(tu.getTime())) {
        throw new BadRequestException({
          maLoi: 'DU_LIEU_KHONG_HOP_LE',
          thongDiep: `Tham số tuNgay không hợp lệ: ${tuNgay}`,
        });
      }
    } else {
      const homNayVn = layThoiGianVn(new Date()).ngay;
      const moc30Ngay = new Date(`${homNayVn}T00:00:00.000+07:00`);
      moc30Ngay.setUTCDate(moc30Ngay.getUTCDate() - 29);
      tu = moc30Ngay;
    }

    if (denNgay) {
      if (denNgay.length <= 10 && /^\d{4}-\d{2}-\d{2}$/.test(denNgay)) {
        den = new Date(`${denNgay}T23:59:59.999+07:00`);
      } else {
        den = new Date(denNgay);
      }
      if (Number.isNaN(den.getTime())) {
        throw new BadRequestException({
          maLoi: 'DU_LIEU_KHONG_HOP_LE',
          thongDiep: `Tham số denNgay không hợp lệ: ${denNgay}`,
        });
      }
    } else {
      den = new Date();
    }

    if (tu > den) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'tuNgay không được lớn hơn denNgay',
      });
    }

    const soNgayTrongKy = Math.max(
      1,
      Math.round((den.getTime() - tu.getTime()) / 86400000),
    );
    return { tu, den, soNgayTrongKy };
  }

  private tinhDoanhThuHoaDon(hd: {
    tong_tien: bigint;
    phi_giao_hang?: bigint;
    tien_giam: bigint;
    tien_giam_voucher: bigint;
    thanh_toans?: Array<{ so_tien: bigint }>;
  }): number {
    const tongTt = (hd.thanh_toans || []).reduce(
      (acc, tt) => acc + Number(tt.so_tien),
      0,
    );
    if (tongTt > 0) return tongTt;
    return Math.max(
      0,
      Number(hd.tong_tien) +
        Number(hd.phi_giao_hang ?? 0n) -
        Number(hd.tien_giam) -
        Number(hd.tien_giam_voucher),
    );
  }

  private tinhGiaVonChiTiet(
    ct: { phan_bo_los?: Array<{ so_luong: unknown; gia_von: bigint }> },
  ): number {
    return (ct.phan_bo_los || []).reduce(
      (acc, pb) => acc + Math.round(Number(pb.so_luong) * Number(pb.gia_von)),
      0,
    );
  }

  private tinhGiaVonHangTraTot(pdt: {
    chi_tiet_doi_tras: Array<{
      chi_tiet_hoa_don_id: string;
      so_luong: unknown;
      tinh_trang_hang: string;
    }>;
    hoa_don_goc?: {
      chi_tiet_hoa_dons: Array<{
        id: string;
        so_luong: unknown;
        phan_bo_los: Array<{ so_luong: unknown; gia_von: bigint }>;
      }>;
    } | null;
  }): number {
    let tong = 0;
    for (const ctTra of pdt.chi_tiet_doi_tras) {
      if (ctTra.tinh_trang_hang !== 'CON_TOT') continue;
      const ctGoc = pdt.hoa_don_goc?.chi_tiet_hoa_dons?.find(
        (c) => c.id === ctTra.chi_tiet_hoa_don_id,
      );
      if (!ctGoc || Number(ctGoc.so_luong) <= 0) continue;
      const tongGvDong = this.tinhGiaVonChiTiet(ctGoc);
      const donGiaVon = tongGvDong / Number(ctGoc.so_luong);
      tong += Math.round(Number(ctTra.so_luong) * donGiaVon);
    }
    return tong;
  }

  // ==========================================================================
  // TAB 1: BÁN HÀNG & HIỆU SUẤT POS (Báo cáo 1, 2, 3, 4)
  // ==========================================================================
  async baoCaoBanHangHieuSuat(
    chiNhanhId: string,
    query: {
      tuNgay?: string;
      denNgay?: string;
      top?: string;
      tieuChiTop?: string;
    },
  ): Promise<BaoCaoBanHangHieuSuat> {
    const { tu, den } = this.chuanHoaKhoangThoiGian(
      query.tuNgay,
      query.denNgay,
    );
    const topRaw = Number(query.top) || 10;
    const top = Math.min(50, Math.max(1, topRaw));
    const tieuChiTop: 'soLuong' | 'doanhThu' =
      query.tieuChiTop === 'doanhThu' ? 'doanhThu' : 'soLuong';

    const [hoaDons, phieuDoiTras, hangHoas] = await Promise.all([
      this.prisma.hoaDon.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          trang_thai: TrangThaiHoaDon.DA_THANH_TOAN,
          thoi_gian: { gte: tu, lte: den },
        },
        include: {
          chi_tiet_hoa_dons: {
            include: {
              don_vi: true,
              phan_bo_los: true,
              khuyen_mai: {
                select: { id: true, ma_km: true, ten_km: true, loai: true },
              },
            },
          },
          don_hang_online: {
            select: {
              khuyen_mai_hoa_don_id: true,
              giam_gia_hoa_don: true,
              khuyen_mai_hoa_don: {
                select: { id: true, ma_km: true, ten_km: true, loai: true },
              },
            },
          },
          thanh_toans: true,
        },
        orderBy: { thoi_gian: 'asc' },
      }),
      this.prisma.phieuDoiTra.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          thoi_gian: { gte: tu, lte: den },
        },
        select: {
          thoi_gian: true,
          tong_tien_hoan: true,
        },
      }),
      this.prisma.hangHoa.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          trang_thai: 'DANG_BAN',
          da_xoa_luc: null,
          da_xoa_vinh_vien_luc: null,
        },
        select: {
          id: true,
          ma_hang: true,
          ma_vach: true,
          ten_hang: true,
          hinh_anh: true,
          don_vi_co_so: true,
          nhom_hang: {
            select: { ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
          },
        },
      }),
    ]);

    let tongDoanhThuBan = 0;
    let tongSoLuongBan = 0;

    const xuHuongMap = new Map<
      string,
      {
        ngay: string;
        soHoaDon: number;
        doanhThuThuan: number;
        tongSoLuongBan: number;
      }
    >();

    const ptMap = new Map<
      string,
      { phuongThuc: string; soGiaoDich: number; tongTien: number }
    >([
      [
        PhuongThucTT.TIEN_MAT,
        { phuongThuc: PhuongThucTT.TIEN_MAT, soGiaoDich: 0, tongTien: 0 },
      ],
      [
        PhuongThucTT.CHUYEN_KHOAN,
        { phuongThuc: PhuongThucTT.CHUYEN_KHOAN, soGiaoDich: 0, tongTien: 0 },
      ],
    ]);

    const thuArr: DoanhThuThuTrongTuanItem[] = [1, 2, 3, 4, 5, 6, 7].map((t) => ({
      thu: t,
      tenThu: TEN_THU_VN[t],
      soHoaDon: 0,
      doanhThu: 0,
    }));

    const hangMap = new Map<string, HangBanXepHangItem>();
    for (const hh of hangHoas) {
      hangMap.set(hh.id, {
        hangHoaId: hh.id,
        maHang: hh.ma_hang,
        maVach: hh.ma_vach || null,
        tenHang: hh.ten_hang,
        hinhAnh: hh.hinh_anh ?? null,
        hinhAnhMacDinhNhom: hh.nhom_hang?.hinh_anh_mac_dinh ?? null,
        maNhom: hh.nhom_hang?.ma_nhom ?? null,
        tenNhom: hh.nhom_hang?.ten_nhom ?? null,
        donViCoSo: hh.don_vi_co_so,
        soLuongBan: 0,
        doanhThu: 0,
        giaVon: 0,
        loiNhuanGop: 0,
      });
    }

    const khuyenMaiMap = new Map<
      string,
      {
        khuyenMaiId: string;
        maKm: string;
        tenKm: string;
        loai: string;
        soLuotDung: number;
        hoaDonIds: Set<string>;
        tongTienGiam: number;
      }
    >();

    for (const hd of hoaDons) {
      const dtHd = this.tinhDoanhThuHoaDon(hd);
      tongDoanhThuBan += dtHd;

      const { ngay, thu } = layThoiGianVn(hd.thoi_gian);

      let slTrongHd = 0;
      for (const ct of hd.chi_tiet_hoa_dons) {
        const slDong = Number(ct.so_luong);
        const heSo = Number(ct.don_vi?.he_so_quy_doi || 1);
        const slCoSo = slDong * heSo;
        slTrongHd += slDong;

        const mucHang = hangMap.get(ct.hang_hoa_id);
        if (mucHang) {
          const gvDong = this.tinhGiaVonChiTiet(ct);
          mucHang.soLuongBan = lamTron(mucHang.soLuongBan + slCoSo, 3);
          mucHang.doanhThu += Number(ct.thanh_tien);
          mucHang.giaVon += gvDong;
          mucHang.loiNhuanGop = mucHang.doanhThu - mucHang.giaVon;
        }

        if (ct.khuyen_mai_id && ct.khuyen_mai) {
          const km = ct.khuyen_mai;
          const tienGiamDong = Math.max(
            0,
            Math.round(slDong * Number(ct.don_gia)) - Number(ct.thanh_tien),
          );
          const cur = khuyenMaiMap.get(km.id) || {
            khuyenMaiId: km.id,
            maKm: km.ma_km,
            tenKm: km.ten_km,
            loai: km.loai,
            soLuotDung: 0,
            hoaDonIds: new Set<string>(),
            tongTienGiam: 0,
          };
          cur.soLuotDung += 1;
          cur.hoaDonIds.add(hd.id);
          cur.tongTienGiam += tienGiamDong;
          khuyenMaiMap.set(km.id, cur);
        }
      }

      if (
        hd.don_hang_online?.khuyen_mai_hoa_don_id &&
        hd.don_hang_online.khuyen_mai_hoa_don
      ) {
        const km = hd.don_hang_online.khuyen_mai_hoa_don;
        const cur = khuyenMaiMap.get(km.id) || {
          khuyenMaiId: km.id,
          maKm: km.ma_km,
          tenKm: km.ten_km,
          loai: km.loai,
          soLuotDung: 0,
          hoaDonIds: new Set<string>(),
          tongTienGiam: 0,
        };
        if (!cur.hoaDonIds.has(hd.id)) {
          cur.soLuotDung += 1;
          cur.hoaDonIds.add(hd.id);
          cur.tongTienGiam += Number(hd.don_hang_online.giam_gia_hoa_don ?? 0);
          khuyenMaiMap.set(km.id, cur);
        }
      }
      tongSoLuongBan = lamTron(tongSoLuongBan + slTrongHd, 3);

      const mucNgay = xuHuongMap.get(ngay) || {
        ngay,
        soHoaDon: 0,
        doanhThuThuan: 0,
        tongSoLuongBan: 0,
      };
      mucNgay.soHoaDon += 1;
      mucNgay.doanhThuThuan += dtHd;
      mucNgay.tongSoLuongBan = lamTron(mucNgay.tongSoLuongBan + slTrongHd, 3);
      xuHuongMap.set(ngay, mucNgay);

      const thuItem = thuArr[thu - 1];
      thuItem.soHoaDon += 1;
      thuItem.doanhThu += dtHd;

      if (hd.thanh_toans.length > 0) {
        for (const tt of hd.thanh_toans) {
          const key = tt.phuong_thuc;
          const mucPt = ptMap.get(key) || {
            phuongThuc: key,
            soGiaoDich: 0,
            tongTien: 0,
          };
          mucPt.soGiaoDich += 1;
          mucPt.tongTien += Number(tt.so_tien);
          ptMap.set(key, mucPt);
        }
      } else if (dtHd > 0) {
        const mucTm = ptMap.get(PhuongThucTT.TIEN_MAT)!;
        mucTm.soGiaoDich += 1;
        mucTm.tongTien += dtHd;
      }
    }

    let tongHoanTra = 0;
    for (const pdt of phieuDoiTras) {
      const tienHoan = Number(pdt.tong_tien_hoan);
      tongHoanTra += tienHoan;
      const { ngay } = layThoiGianVn(pdt.thoi_gian);
      const mucNgay = xuHuongMap.get(ngay);
      if (mucNgay) {
        mucNgay.doanhThuThuan -= tienHoan;
      }
    }

    const doanhThuThuan = tongDoanhThuBan - tongHoanTra;
    const soHoaDon = hoaDons.length;
    const aov = Math.round(chiaAnToan(doanhThuThuan, soHoaDon, 0));
    const upt = chiaAnToan(tongSoLuongBan, soHoaDon, 2);

    const xuHuongTheoNgay = Array.from(xuHuongMap.values())
      .sort((a, b) => a.ngay.localeCompare(b.ngay))
      .map((m) => ({
        ngay: m.ngay,
        soHoaDon: m.soHoaDon,
        doanhThuThuan: m.doanhThuThuan,
        tongSoLuongBan: m.tongSoLuongBan,
        aov: Math.round(chiaAnToan(m.doanhThuThuan, m.soHoaDon, 0)),
        upt: chiaAnToan(m.tongSoLuongBan, m.soHoaDon, 2),
      }));

    const tongTienThanhToan = Array.from(ptMap.values()).reduce(
      (s, x) => s + x.tongTien,
      0,
    );
    const theoPhuongThuc = Array.from(ptMap.values()).map((x) => ({
      phuongThuc: x.phuongThuc,
      tenPhuongThuc: TEN_PHUONG_THUC_VN[x.phuongThuc] || x.phuongThuc,
      soGiaoDich: x.soGiaoDich,
      tongTien: x.tongTien,
      tyTrongPhanTram: chiaAnToan(x.tongTien * 100, tongTienThanhToan, 1),
    }));

    const ngayCaoDiem =
      thuArr.reduce<DoanhThuThuTrongTuanItem | null>(
        (best, cur) =>
          cur.doanhThu > 0 && (!best || cur.doanhThu > best.doanhThu)
            ? cur
            : best,
        null,
      );

    const dsHang = Array.from(hangMap.values());
    const topBanChay = [...dsHang]
      .sort((a, b) => {
        if (tieuChiTop === 'doanhThu') {
          return b.doanhThu !== a.doanhThu
            ? b.doanhThu - a.doanhThu
            : b.soLuongBan - a.soLuongBan;
        }
        return b.soLuongBan !== a.soLuongBan
          ? b.soLuongBan - a.soLuongBan
          : b.doanhThu - a.doanhThu;
      })
      .slice(0, top);

    const topBanCham = [...dsHang]
      .sort((a, b) => {
        if (tieuChiTop === 'doanhThu') {
          return a.doanhThu !== b.doanhThu
            ? a.doanhThu - b.doanhThu
            : a.soLuongBan - b.soLuongBan;
        }
        return a.soLuongBan !== b.soLuongBan
          ? a.soLuongBan - b.soLuongBan
          : a.doanhThu - b.doanhThu;
      })
      .slice(0, top);

    const topKhuyenMai: TopKhuyenMaiItem[] = Array.from(khuyenMaiMap.values())
      .map((km) => ({
        khuyenMaiId: km.khuyenMaiId,
        maKm: km.maKm,
        tenKm: km.tenKm,
        loai: km.loai,
        soLuotDung: km.soLuotDung,
        soHoaDon: km.hoaDonIds.size,
        tongTienGiam: km.tongTienGiam,
      }))
      .sort((a, b) =>
        b.soLuotDung !== a.soLuotDung
          ? b.soLuotDung - a.soLuotDung
          : b.tongTienGiam - a.tongTienGiam,
      )
      .slice(0, top);

    return {
      tuNgay: tu.toISOString(),
      denNgay: den.toISOString(),
      chiSoHoaDon: {
        soHoaDon,
        doanhThuThuan,
        tongSoLuongBan,
        aov,
        upt,
      },
      xuHuongTheoNgay,
      theoPhuongThuc,
      theoThuTrongTuan: thuArr,
      ngayCaoDiem,
      top,
      tieuChiTop,
      topBanChay,
      topBanCham,
      topKhuyenMai,
    };
  }

  // ==========================================================================
  // TAB 2: NHẬP HÀNG (PO) (Báo cáo 5)
  // ==========================================================================
  async baoCaoNhapHangNcc(
    chiNhanhId: string,
    query: {
      tuNgay?: string;
      denNgay?: string;
    },
  ): Promise<BaoCaoNhapHangNcc> {
    const { tu, den } = this.chuanHoaKhoangThoiGian(
      query.tuNgay,
      query.denNgay,
    );

    const donDatHangs = await this.prisma.donDatHang.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        ngay_lap: { gte: tu, lte: den },
      },
      orderBy: { ngay_lap: 'asc' },
    });

    // Thống kê PO theo kỳ & theo trạng thái
    const trangThaiMap = new Map<
      string,
      { trangThai: string; soDon: number; tongGiaTri: number }
    >();
    const poKyMap = new Map<
      string,
      { ky: string; soDonPo: number; tongGiaTriPo: number }
    >();

    let tongGiaTriPo = 0;
    let tongSoDonHieuLuc = 0;

    for (const don of donDatHangs) {
      const giaTri = Number(don.tong_tien);
      const st = trangThaiMap.get(don.trang_thai) || {
        trangThai: don.trang_thai,
        soDon: 0,
        tongGiaTri: 0,
      };
      st.soDon += 1;
      st.tongGiaTri += giaTri;
      trangThaiMap.set(don.trang_thai, st);

      if (don.trang_thai !== TrangThaiDonHang.DA_HUY) {
        tongSoDonHieuLuc += 1;
        tongGiaTriPo += giaTri;

        const { ngay } = layThoiGianVn(don.ngay_lap);
        const mucKy = poKyMap.get(ngay) || {
          ky: ngay,
          soDonPo: 0,
          tongGiaTriPo: 0,
        };
        mucKy.soDonPo += 1;
        mucKy.tongGiaTriPo += giaTri;
        poKyMap.set(ngay, mucKy);
      }
    }

    return {
      tuNgay: tu.toISOString(),
      denNgay: den.toISOString(),
      tongQuanPo: {
        tongSoDon: tongSoDonHieuLuc,
        tongGiaTriPo,
        giaTriTrungBinhDon: Math.round(
          chiaAnToan(tongGiaTriPo, tongSoDonHieuLuc, 0),
        ),
        theoTrangThai: Array.from(trangThaiMap.values()),
      },
      xuHuongPoTheoKy: Array.from(poKyMap.values()).sort((a, b) =>
        a.ky.localeCompare(b.ky),
      ),
    };
  }

  // ==========================================================================
  // TAB 2 (Báo cáo 6): BIẾN ĐỘNG GIÁ NHẬP THEO THỜI GIAN & SO SÁNH NCC
  // ==========================================================================
  async baoCaoBienDongGiaNhap(
    chiNhanhId: string,
    query: {
      tuNgay?: string;
      denNgay?: string;
      hangHoaId?: string;
      donViId?: string;
    },
  ): Promise<BaoCaoBienDongGiaNhap> {
    const { tu, den } = this.chuanHoaKhoangThoiGian(
      query.tuNgay,
      query.denNgay,
    );

    let hangHoaId = query.hangHoaId;
    if (!hangHoaId) {
      // Tự chọn sản phẩm có lịch sử nhập gần nhất để trang hiển thị ngay biểu đồ có ý nghĩa
      const ctGanNhat = await this.prisma.chiTietPhieuNhan.findFirst({
        where: { phieu: { chi_nhanh_id: chiNhanhId } },
        orderBy: { phieu: { ngay_nhan: 'desc' } },
        select: { hang_hoa_id: true },
      });
      hangHoaId = ctGanNhat?.hang_hoa_id;
    }

    if (!hangHoaId) {
      return {
        tuNgay: tu.toISOString(),
        denNgay: den.toISOString(),
        hangHoa: null,
        donViDangChon: null,
        danhSachNcc: [],
        chuoiThoiGian: [],
        lichSuChiTiet: [],
      };
    }

    const hangHoa = await this.prisma.hangHoa.findFirst({
      where: {
        id: hangHoaId,
        chi_nhanh_id: chiNhanhId,
        da_xoa_vinh_vien_luc: null,
      },
      include: {
        don_vi_quy_dois: {
          where: { da_xoa_vinh_vien_luc: null },
          orderBy: [{ la_co_so: 'desc' }, { he_so_quy_doi: 'asc' }],
        },
      },
    });

    if (!hangHoa) {
      return {
        tuNgay: tu.toISOString(),
        denNgay: den.toISOString(),
        hangHoa: null,
        donViDangChon: null,
        danhSachNcc: [],
        chuoiThoiGian: [],
        lichSuChiTiet: [],
      };
    }

    const donViList = hangHoa.don_vi_quy_dois.map((dv) => ({
      id: dv.id,
      maDv: dv.ma_dv,
      tenDv: dv.ten_dv,
      heSoQuyDoi: Number(dv.he_so_quy_doi),
      laCoSo: dv.la_co_so,
    }));

    const donViDangChon =
      (query.donViId
        ? donViList.find((d) => d.id === query.donViId)
        : undefined) ||
      donViList.find((d) => d.laCoSo) ||
      donViList[0] ||
      null;

    const heSo = donViDangChon?.heSoQuyDoi || 1;

    const [chiTietNhaps, lienKetNccs] = await Promise.all([
      this.prisma.chiTietPhieuNhan.findMany({
        where: {
          hang_hoa_id: hangHoa.id,
          gia_nhap: { gt: BigInt(0) },
          phieu: {
            chi_nhanh_id: chiNhanhId,
            ngay_nhan: { gte: tu, lte: den },
          },
        },
        include: {
          phieu: {
            include: {
              ncc: { select: { id: true, ma_ncc: true, ten_ncc: true } },
            },
          },
        },
        orderBy: { phieu: { ngay_nhan: 'asc' } },
      }),
      this.prisma.nccHangHoa.findMany({
        where: {
          hang_hoa_id: hangHoa.id,
          nha_cung_cap: { chi_nhanh_id: chiNhanhId },
        },
        include: {
          nha_cung_cap: {
            select: { id: true, ma_ncc: true, ten_ncc: true },
          },
        },
      }),
    ]);

    const nccMap = new Map<
      string,
      {
        nccId: string;
        maNcc: string;
        tenNcc: string;
        giaCauHinhHienTai: number;
        giaNhapGanNhat: number | null;
        soLanNhap: number;
      }
    >();

    for (const g of lienKetNccs) {
      nccMap.set(g.nha_cung_cap_id, {
        nccId: g.nha_cung_cap_id,
        maNcc: g.nha_cung_cap.ma_ncc,
        tenNcc: g.nha_cung_cap.ten_ncc,
        giaCauHinhHienTai: 0,
        giaNhapGanNhat: null,
        soLanNhap: 0,
      });
    }

    const ngayMap = new Map<string, Record<string, number>>();
    const lichSuChiTiet: BaoCaoBienDongGiaNhap['lichSuChiTiet'] = [];

    for (const ct of chiTietNhaps) {
      const ncc = ct.phieu.ncc;
      const giaCoSo = Number(ct.gia_nhap);
      const giaTheoDvt = Math.round(giaCoSo * heSo);
      const { ngay } = layThoiGianVn(ct.phieu.ngay_nhan);

      const mucNcc = nccMap.get(ncc.id) || {
        nccId: ncc.id,
        maNcc: ncc.ma_ncc,
        tenNcc: ncc.ten_ncc,
        giaCauHinhHienTai: 0,
        giaNhapGanNhat: null,
        soLanNhap: 0,
      };
      mucNcc.giaNhapGanNhat = giaTheoDvt;
      mucNcc.soLanNhap += 1;
      nccMap.set(ncc.id, mucNcc);

      const giaNgay = ngayMap.get(ngay) || {};
      giaNgay[ncc.id] = giaTheoDvt;
      ngayMap.set(ngay, giaNgay);

      lichSuChiTiet.push({
        ngayNhan: ct.phieu.ngay_nhan.toISOString(),
        maPhieu: ct.phieu.ma_phieu,
        nccId: ncc.id,
        tenNcc: ncc.ten_ncc,
        giaNhapCoSo: giaCoSo,
        giaNhapTheoDvt: giaTheoDvt,
        soLuongCoSo: Number(ct.sl_thuc_nhan),
      });
    }

    const chuoiThoiGian = Array.from(ngayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([ngay, giaTheoNcc]) => ({ ngay, giaTheoNcc }));

    return {
      tuNgay: tu.toISOString(),
      denNgay: den.toISOString(),
      hangHoa: {
        id: hangHoa.id,
        maHang: hangHoa.ma_hang,
        tenHang: hangHoa.ten_hang,
        donViCoSo: hangHoa.don_vi_co_so,
        donViList,
      },
      donViDangChon,
      danhSachNcc: Array.from(nccMap.values()),
      chuoiThoiGian,
      lichSuChiTiet: lichSuChiTiet.reverse(),
    };
  }

  // ==========================================================================
  // TAB 3: TỒN KHO & KIỂM KÊ (Báo cáo 8 & 9)
  // ==========================================================================
  async baoCaoTonKhoKiemKe(
    chiNhanhId: string,
    query: {
      tuNgay?: string;
      denNgay?: string;
    },
  ): Promise<BaoCaoTonKhoKiemKe> {
    const { tu, den, soNgayTrongKy } = this.chuanHoaKhoangThoiGian(
      query.tuNgay,
      query.denNgay,
    );

    const [
      hangHoas,
      bienDongsSauTu,
      chiTietBans,
      phieuDoiTras,
      phieuKiemKes,
    ] = await Promise.all([
      this.prisma.hangHoa.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          da_xoa_vinh_vien_luc: null,
          loai_hang: { notIn: [LoaiHang.DICH_VU, LoaiHang.COMBO] },
        },
        include: {
          nhom_hang: { select: { id: true, ten_nhom: true } },
          lo_hangs: { select: { id: true, so_luong_ton: true, gia_von: true } },
        },
      }),
      // Truy ngược từ tồn hiện tại về cuối kỳ (den) và đầu kỳ (tu) thông qua sổ cái append-only bien_dong_ton
      this.prisma.bienDongTon.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          thoi_gian: { gt: tu },
        },
        include: {
          lo_hang: { select: { gia_von: true } },
        },
      }),
      this.prisma.chiTietHoaDon.findMany({
        where: {
          hoa_don: {
            chi_nhanh_id: chiNhanhId,
            trang_thai: TrangThaiHoaDon.DA_THANH_TOAN,
            thoi_gian: { gte: tu, lte: den },
          },
        },
        include: { phan_bo_los: true },
      }),
      this.prisma.phieuDoiTra.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          thoi_gian: { gte: tu, lte: den },
        },
        include: {
          hoa_don_goc: {
            select: {
              chi_tiet_hoa_dons: { include: { phan_bo_los: true } },
            },
          },
          chi_tiet_doi_tras: true,
        },
      }),
      this.prisma.phieuKiemKe.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          thoi_gian_bat_dau: { gte: tu, lte: den },
          trang_thai: { not: TrangThaiPhieu.DA_HUY },
        },
        include: {
          ke_hoach: {
            include: { nhom_hang: { select: { id: true, ten_nhom: true } } },
          },
          chi_tiet_kiem_kes: {
            include: {
              lo_hang: { select: { gia_von: true } },
              hang_hoa: {
                select: {
                  nhom_hang_id: true,
                  nhom_hang: { select: { id: true, ten_nhom: true } },
                  lo_hangs: {
                    take: 1,
                    orderBy: { ngay_nhap: 'desc' },
                    select: { gia_von: true },
                  },
                },
              },
            },
          },
        },
        orderBy: { thoi_gian_bat_dau: 'asc' },
      }),
    ]);

    // 1. Tính giá trị tồn hiện tại, đầu kỳ, cuối kỳ & COGS theo sản phẩm và theo nhóm
    const tonHienTaiTheoHang = new Map<string, number>();
    const nhomCuaHang = new Map<string, { id: string; ten: string }>();
    const thongTinHang = new Map<
      string,
      { maHang: string; tenHang: string; nhomId: string; tenNhom: string }
    >();

    for (const hh of hangHoas) {
      const gtHienTai = hh.lo_hangs.reduce(
        (acc, lo) =>
          acc + Math.round(Math.max(0, Number(lo.so_luong_ton)) * Number(lo.gia_von)),
        0,
      );
      tonHienTaiTheoHang.set(hh.id, gtHienTai);
      const nh = {
        id: hh.nhom_hang_id,
        ten: hh.nhom_hang?.ten_nhom || 'Chưa phân nhóm',
      };
      nhomCuaHang.set(hh.id, nh);
      thongTinHang.set(hh.id, {
        maHang: hh.ma_hang,
        tenHang: hh.ten_hang,
        nhomId: nh.id,
        tenNhom: nh.ten,
      });
    }

    // Truy ngược giá trị biến động: tonCuoiKy = tonHienTai - delta(den..now), tonDauKy = tonHienTai - delta(tu..now)
    const deltaSauDen = new Map<string, number>();
    const deltaSauTu = new Map<string, number>();

    for (const bd of bienDongsSauTu) {
      const gt = Math.round(Number(bd.so_luong) * Number(bd.lo_hang.gia_von));
      deltaSauTu.set(bd.hang_hoa_id, (deltaSauTu.get(bd.hang_hoa_id) || 0) + gt);
      if (bd.thoi_gian > den) {
        deltaSauDen.set(
          bd.hang_hoa_id,
          (deltaSauDen.get(bd.hang_hoa_id) || 0) + gt,
        );
      }
    }

    const cogsTheoHang = new Map<string, number>();
    for (const ct of chiTietBans) {
      const gv = this.tinhGiaVonChiTiet(ct);
      cogsTheoHang.set(
        ct.hang_hoa_id,
        (cogsTheoHang.get(ct.hang_hoa_id) || 0) + gv,
      );
    }

    // Giảm COGS theo giá vốn hàng trả lại còn tốt
    for (const pdt of phieuDoiTras) {
      for (const ctTra of pdt.chi_tiet_doi_tras) {
        if (ctTra.tinh_trang_hang !== 'CON_TOT') continue;
        const ctGoc = pdt.hoa_don_goc?.chi_tiet_hoa_dons?.find(
          (c) => c.id === ctTra.chi_tiet_hoa_don_id,
        );
        if (!ctGoc || Number(ctGoc.so_luong) <= 0) continue;
        const gvDong = this.tinhGiaVonChiTiet(ctGoc);
        const gvTra = Math.round(
          (gvDong / Number(ctGoc.so_luong)) * Number(ctTra.so_luong),
        );
        cogsTheoHang.set(
          ctGoc.hang_hoa_id,
          Math.max(0, (cogsTheoHang.get(ctGoc.hang_hoa_id) || 0) - gvTra),
        );
      }
    }

    const nhomTqMap = new Map<
      string,
      {
        nhomHangId: string;
        tenNhom: string;
        giaVonHangBan: number;
        giaTriTonDauKy: number;
        giaTriTonCuoiKy: number;
      }
    >();

    let tongCogs = 0;
    let tongTonDauKy = 0;
    let tongTonCuoiKy = 0;

    const theoSanPhamRaw: BaoCaoTonKhoKiemKe['vongQuayTonKho']['theoSanPham'] = [];

    for (const [hangId, info] of thongTinHang.entries()) {
      const tonHienTai = tonHienTaiTheoHang.get(hangId) || 0;
      const tonCuoiKy = Math.max(0, tonHienTai - (deltaSauDen.get(hangId) || 0));
      const tonDauKy = Math.max(0, tonHienTai - (deltaSauTu.get(hangId) || 0));
      const tonBinhQuan = Math.round((tonDauKy + tonCuoiKy) / 2);
      const cogs = cogsTheoHang.get(hangId) || 0;

      tongCogs += cogs;
      tongTonDauKy += tonDauKy;
      tongTonCuoiKy += tonCuoiKy;

      const nhomMuc = nhomTqMap.get(info.nhomId) || {
        nhomHangId: info.nhomId,
        tenNhom: info.tenNhom,
        giaVonHangBan: 0,
        giaTriTonDauKy: 0,
        giaTriTonCuoiKy: 0,
      };
      nhomMuc.giaVonHangBan += cogs;
      nhomMuc.giaTriTonDauKy += tonDauKy;
      nhomMuc.giaTriTonCuoiKy += tonCuoiKy;
      nhomTqMap.set(info.nhomId, nhomMuc);

      if (cogs > 0 || tonHienTai > 0) {
        const vongQuay = chiaAnToan(cogs, tonBinhQuan, 2);
        const soNgayTonKho =
          vongQuay > 0 ? chiaAnToan(soNgayTrongKy, vongQuay, 1) : null;
        theoSanPhamRaw.push({
          hangHoaId: hangId,
          maHang: info.maHang,
          tenHang: info.tenHang,
          tenNhom: info.tenNhom,
          giaVonHangBan: cogs,
          giaTriTonBinhQuan: tonBinhQuan,
          giaTriTonHienTai: tonHienTai,
          vongQuay,
          soNgayTonKho,
        });
      }
    }

    const tongTonBinhQuan = Math.round((tongTonDauKy + tongTonCuoiKy) / 2);
    const vongQuayTong = chiaAnToan(tongCogs, tongTonBinhQuan, 2);
    const soNgayTonKhoTong =
      vongQuayTong > 0 ? chiaAnToan(soNgayTrongKy, vongQuayTong, 1) : null;

    const theoNhomHang = Array.from(nhomTqMap.values())
      .map((n) => {
        const giaTriTonBinhQuan = Math.round(
          (n.giaTriTonDauKy + n.giaTriTonCuoiKy) / 2,
        );
        const vongQuay = chiaAnToan(n.giaVonHangBan, giaTriTonBinhQuan, 2);
        return {
          ...n,
          giaTriTonBinhQuan,
          vongQuay,
          soNgayTonKho:
            vongQuay > 0 ? chiaAnToan(soNgayTrongKy, vongQuay, 1) : null,
        };
      })
      .sort((a, b) => b.vongQuay - a.vongQuay);

    const theoSanPham = theoSanPhamRaw
      .sort((a, b) => b.giaVonHangBan - a.giaVonHangBan)
      .slice(0, 20);

    // 2. Báo cáo kiểm kê & tỷ lệ hao hụt theo đợt và theo nhóm hàng
    let tongSlSoSach = 0;
    let tongSlThucTe = 0;
    let tongGiaTriSoSach = 0;
    let tongGiaTriThua = 0;
    let tongGiaTriThieu = 0;

    const theoDotKiemKe: BaoCaoTonKhoKiemKe['kiemKeHaoHut']['theoDotKiemKe'] = [];
    const kkNhomMap = new Map<
      string,
      {
        nhomHangId: string;
        tenNhom: string;
        soDotSet: Set<string>;
        giaTriSoSach: number;
        giaTriThua: number;
        giaTriThieu: number;
      }
    >();

    for (const phieu of phieuKiemKes) {
      let slSoSachDot = 0;
      let slThucTeDot = 0;
      let gtSoSachDot = 0;
      let gtThuaDot = 0;
      let gtThieuDot = 0;

      // Nhóm theo từng mặt hàng (hang_hoa_id) để phân biệt Lệch lô FEFO (+3 lô cũ, -3 lô mới = 0 mất hàng) với Hao hụt mất hàng thực tế
      const spDotMap = new Map<
        string,
        {
          nhomHangId: string;
          tenNhom: string;
          slSoSach: number;
          slThucTe: number;
          gtSoSach: number;
          tongSlGiam: number;
          tongGtGiam: number;
          tongSlTang: number;
          tongGtTang: number;
          donGiaMacDinh: number;
        }
      >();

      for (const ct of phieu.chi_tiet_kiem_kes) {
        const slSs = Number(ct.sl_so_sach);
        const slTt = Number(ct.sl_thuc_te);
        const chenh = Number(ct.chenh_lech);
        const donGiaVon = Number(
          ct.lo_hang?.gia_von ?? ct.hang_hoa.lo_hangs[0]?.gia_von ?? 0,
        );
        const gtSs = Math.round(Math.max(0, slSs) * donGiaVon);

        const nhId = ct.hang_hoa.nhom_hang_id;
        const nhTen = ct.hang_hoa.nhom_hang?.ten_nhom || 'Chưa phân nhóm';
        const spAgg = spDotMap.get(ct.hang_hoa_id) || {
          nhomHangId: nhId,
          tenNhom: nhTen,
          slSoSach: 0,
          slThucTe: 0,
          gtSoSach: 0,
          tongSlGiam: 0,
          tongGtGiam: 0,
          tongSlTang: 0,
          tongGtTang: 0,
          donGiaMacDinh: donGiaVon,
        };
        spAgg.slSoSach = lamTron(spAgg.slSoSach + slSs, 3);
        spAgg.slThucTe = lamTron(spAgg.slThucTe + slTt, 3);
        spAgg.gtSoSach += gtSs;
        if (chenh < 0) {
          spAgg.tongSlGiam = lamTron(spAgg.tongSlGiam + Math.abs(chenh), 3);
          spAgg.tongGtGiam += Math.round(Math.abs(chenh) * donGiaVon);
        } else if (chenh > 0) {
          spAgg.tongSlTang = lamTron(spAgg.tongSlTang + chenh, 3);
          spAgg.tongGtTang += Math.round(chenh * donGiaVon);
        }
        if (donGiaVon > 0 && spAgg.donGiaMacDinh === 0) {
          spAgg.donGiaMacDinh = donGiaVon;
        }
        spDotMap.set(ct.hang_hoa_id, spAgg);
      }

      for (const spAgg of spDotMap.values()) {
        const chenhRongSp = lamTron(spAgg.slThucTe - spAgg.slSoSach, 3);
        const donGiaGiam =
          spAgg.tongSlGiam > 0
            ? spAgg.tongGtGiam / spAgg.tongSlGiam
            : spAgg.donGiaMacDinh;
        const donGiaTang =
          spAgg.tongSlTang > 0
            ? spAgg.tongGtTang / spAgg.tongSlTang
            : spAgg.donGiaMacDinh;

        const gtThieuRong =
          chenhRongSp < 0 ? Math.round(Math.abs(chenhRongSp) * donGiaGiam) : 0;
        const gtThuaRong =
          chenhRongSp > 0 ? Math.round(chenhRongSp * donGiaTang) : 0;

        slSoSachDot = lamTron(slSoSachDot + spAgg.slSoSach, 3);
        slThucTeDot = lamTron(slThucTeDot + spAgg.slThucTe, 3);
        gtSoSachDot += spAgg.gtSoSach;
        gtThuaDot += gtThuaRong;
        gtThieuDot += gtThieuRong;

        const nhMuc = kkNhomMap.get(spAgg.nhomHangId) || {
          nhomHangId: spAgg.nhomHangId,
          tenNhom: spAgg.tenNhom,
          soDotSet: new Set<string>(),
          giaTriSoSach: 0,
          giaTriThua: 0,
          giaTriThieu: 0,
        };
        nhMuc.soDotSet.add(phieu.id);
        nhMuc.giaTriSoSach += spAgg.gtSoSach;
        nhMuc.giaTriThua += gtThuaRong;
        nhMuc.giaTriThieu += gtThieuRong;
        kkNhomMap.set(spAgg.nhomHangId, nhMuc);
      }

      tongSlSoSach = lamTron(tongSlSoSach + slSoSachDot, 3);
      tongSlThucTe = lamTron(tongSlThucTe + slThucTeDot, 3);
      tongGiaTriSoSach += gtSoSachDot;
      tongGiaTriThua += gtThuaDot;
      tongGiaTriThieu += gtThieuDot;

      theoDotKiemKe.push({
        phieuId: phieu.id,
        maPhieu: phieu.ma_phieu,
        ngayKiemKe: layThoiGianVn(phieu.thoi_gian_bat_dau).ngay,
        tenNhom: phieu.ke_hoach?.nhom_hang?.ten_nhom || 'Toàn cửa hàng',
        trangThai: phieu.trang_thai,
        slSoSach: slSoSachDot,
        slThucTe: slThucTeDot,
        chenhLechSl: lamTron(slThucTeDot - slSoSachDot, 3),
        giaTriSoSach: gtSoSachDot,
        giaTriThua: gtThuaDot,
        giaTriThieu: gtThieuDot,
        giaTriChenhLechRong: gtThuaDot - gtThieuDot,
        tyLeHaoHutPhanTram: chiaAnToan(gtThieuDot * 100, gtSoSachDot, 2),
      });
    }

    const kkTheoNhom = Array.from(kkNhomMap.values())
      .map((n) => ({
        nhomHangId: n.nhomHangId,
        tenNhom: n.tenNhom,
        soDot: n.soDotSet.size,
        giaTriSoSach: n.giaTriSoSach,
        giaTriThua: n.giaTriThua,
        giaTriThieu: n.giaTriThieu,
        giaTriChenhLechRong: n.giaTriThua - n.giaTriThieu,
        tyLeHaoHutPhanTram: chiaAnToan(n.giaTriThieu * 100, n.giaTriSoSach, 2),
      }))
      .sort((a, b) => b.giaTriThieu - a.giaTriThieu);

    return {
      tuNgay: tu.toISOString(),
      denNgay: den.toISOString(),
      vongQuayTonKho: {
        soNgayTrongKy,
        giaVonHangBan: tongCogs,
        giaTriTonDauKy: tongTonDauKy,
        giaTriTonCuoiKy: tongTonCuoiKy,
        giaTriTonBinhQuan: tongTonBinhQuan,
        vongQuay: vongQuayTong,
        soNgayTonKho: soNgayTonKhoTong,
        congThucGiaiThich:
          'Vòng quay tồn kho = Giá vốn hàng bán (COGS) / Giá trị tồn kho bình quân ((Đầu kỳ + Cuối kỳ) / 2). Số ngày tồn kho = Số ngày trong kỳ / Vòng quay tồn kho.',
        theoNhomHang,
        theoSanPham,
      },
      kiemKeHaoHut: {
        tongDotKiemKe: phieuKiemKes.length,
        tongSlSoSach,
        tongSlThucTe,
        tongChenhLechSl: lamTron(tongSlThucTe - tongSlSoSach, 3),
        tongGiaTriSoSach,
        giaTriThua: tongGiaTriThua,
        giaTriThieu: tongGiaTriThieu,
        giaTriChenhLechRong: tongGiaTriThua - tongGiaTriThieu,
        tyLeHaoHutPhanTram: chiaAnToan(
          tongGiaTriThieu * 100,
          tongGiaTriSoSach,
          2,
        ),
        theoDotKiemKe,
        theoNhomHang: kkTheoNhom,
      },
    };
  }

  // ==========================================================================
  // TAB 4: TÀI CHÍNH — LÃI / LỖ (Báo cáo 10)
  // ==========================================================================
  async baoCaoTaiChinhLaiLo(
    chiNhanhId: string,
    query: {
      tuNgay?: string;
      denNgay?: string;
    },
  ): Promise<BaoCaoTaiChinhLaiLo> {
    const { tu, den } = this.chuanHoaKhoangThoiGian(
      query.tuNgay,
      query.denNgay,
    );

    const [
      hoaDons,
      phieuDoiTras,
      caLamViecs,
      phieuHuyHangs,
      phieuKiemKes,
      phieuDieuChinhLes,
    ] = await Promise.all([
      this.prisma.hoaDon.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          trang_thai: TrangThaiHoaDon.DA_THANH_TOAN,
          thoi_gian: { gte: tu, lte: den },
        },
        include: {
          chi_tiet_hoa_dons: { include: { phan_bo_los: true } },
          thanh_toans: true,
        },
        orderBy: { thoi_gian: 'asc' },
      }),
      this.prisma.phieuDoiTra.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          thoi_gian: { gte: tu, lte: den },
        },
        include: {
          hoa_don_goc: {
            select: {
              chi_tiet_hoa_dons: { include: { phan_bo_los: true } },
            },
          },
          chi_tiet_doi_tras: true,
        },
      }),
      this.prisma.caLamViec.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          da_xoa_luc: null,
          trang_thai: { in: [TrangThaiCa.DA_KET, TrangThaiCa.CHO_XAC_NHAN] },
          OR: [
            { thoi_gian_ket: { gte: tu, lte: den } },
            { thoi_gian_ket: null, thoi_gian_mo: { gte: tu, lte: den } },
          ],
        },
        include: {
          nhan_vien: { select: { ho_ten: true, ten_dang_nhap: true } },
          dong_doi_soats: true,
        },
        orderBy: { thoi_gian_mo: 'desc' },
      }),
      this.prisma.phieuHuyHang.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          trang_thai: TrangThaiPhieu.HOAN_TAT,
          thoi_gian: { gte: tu, lte: den },
        },
        include: {
          nguoi_lap: { select: { ho_ten: true, ten_dang_nhap: true } },
        },
        orderBy: { thoi_gian: 'desc' },
      }),
      this.prisma.phieuKiemKe.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          thoi_gian_bat_dau: { gte: tu, lte: den },
          trang_thai: { not: TrangThaiPhieu.DA_HUY },
        },
        include: {
          nguoi_kiem: { select: { ho_ten: true, ten_dang_nhap: true } },
          ke_hoach: {
            include: { nhom_hang: { select: { ten_nhom: true } } },
          },
          chi_tiet_kiem_kes: {
            include: {
              lo_hang: { select: { gia_von: true } },
              hang_hoa: {
                include: {
                  lo_hangs: { select: { gia_von: true }, take: 1 },
                },
              },
            },
          },
        },
        orderBy: { thoi_gian_bat_dau: 'desc' },
      }),
      this.prisma.phieuDieuChinh.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          phieu_kiem_ke_id: null,
          trang_thai: {
            in: [TrangThaiPhieu.DA_DUYET, TrangThaiPhieu.HOAN_TAT],
          },
          tao_luc: { gte: tu, lte: den },
        },
        include: {
          nguoi_lap: { select: { ho_ten: true, ten_dang_nhap: true } },
          chi_tiet_dieu_chinhs: {
            include: { lo_hang: { select: { gia_von: true } } },
          },
        },
        orderBy: { tao_luc: 'desc' },
      }),
    ]);

    let doanhThuGop = 0;
    let tongChietKhauVaVoucher = 0;
    let tongDoanhThuBanThucThu = 0;
    let tongGiaVonBan = 0;

    const ngayMap = new Map<
      string,
      {
        ngay: string;
        doanhThuGop: number;
        giamTruDoanhThu: number;
        doanhThuThuan: number;
        giaVonHangBan: number;
        thatThoatQuyKetCa: number;
        haoHutKho: number;
      }
    >();

    const layHoacTaoMucNgay = (ngay: string) => {
      let muc = ngayMap.get(ngay);
      if (!muc) {
        muc = {
          ngay,
          doanhThuGop: 0,
          giamTruDoanhThu: 0,
          doanhThuThuan: 0,
          giaVonHangBan: 0,
          thatThoatQuyKetCa: 0,
          haoHutKho: 0,
        };
        ngayMap.set(ngay, muc);
      }
      return muc;
    };

    for (const hd of hoaDons) {
      const dtGop = Number(hd.tong_tien) + Number((hd as any).phi_giao_hang ?? 0n);
      const giamHd = Number(hd.tien_giam) + Number(hd.tien_giam_voucher);
      const dtBan = this.tinhDoanhThuHoaDon(hd);
      let gvHd = 0;
      for (const ct of hd.chi_tiet_hoa_dons) {
        gvHd += this.tinhGiaVonChiTiet(ct);
      }

      doanhThuGop += dtGop;
      tongChietKhauVaVoucher += giamHd;
      tongDoanhThuBanThucThu += dtBan;
      tongGiaVonBan += gvHd;

      const { ngay } = layThoiGianVn(hd.thoi_gian);
      const muc = layHoacTaoMucNgay(ngay);
      muc.doanhThuGop += dtGop;
      muc.giamTruDoanhThu += giamHd;
      muc.doanhThuThuan += dtBan;
      muc.giaVonHangBan += gvHd;
    }

    let tongHoanTra = 0;
    let tongGiaVonTraTot = 0;

    for (const pdt of phieuDoiTras) {
      const hoan = Number(pdt.tong_tien_hoan);
      const gvTra = this.tinhGiaVonHangTraTot(pdt);
      tongHoanTra += hoan;
      tongGiaVonTraTot += gvTra;

      const { ngay } = layThoiGianVn(pdt.thoi_gian);
      const muc = layHoacTaoMucNgay(ngay);
      muc.giamTruDoanhThu += hoan;
      muc.doanhThuThuan -= hoan;
      muc.giaVonHangBan -= gvTra;
    }

    // 1. Thất thoát / Chênh lệch quỹ kết ca (Nguyên tắc thận trọng: chỉ trừ thiếu quỹ < 0 vào Lợi nhuận; thừa quỹ > 0 hiển thị riêng đối soát)
    let thatThoatQuyKetCa = 0;
    let thatThoatQuyDaXacNhan = 0;
    let thatThoatQuyChoXuLy = 0;
    let soCaThieuQuy = 0;
    let tienThuaQuyDoiSoat = 0;
    let soCaThuaQuy = 0;

    const danhSachKhoanThatThoat: KhoanThatThoatTaiChinhItem[] = [];

    for (const ca of caLamViecs) {
      if (
        ca.trang_thai_xu_ly_chenh_lech === TrangThaiXuLyChenhLech.DA_TIM_DU
      ) {
        continue;
      }

      const tongChenhLechCa = ca.dong_doi_soats.reduce(
        (acc, d) => acc + Number(d.chenh_lech),
        0,
      );
      if (tongChenhLechCa === 0) continue;

      const mocThoiGian = ca.thoi_gian_ket ?? ca.thoi_gian_mo;
      const { ngay } = layThoiGianVn(mocThoiGian);
      const tenNhanSu =
        ca.nhan_vien?.ho_ten || ca.nhan_vien?.ten_dang_nhap || 'Thu ngân';
      const lyDoGop =
        ca.ly_do_chenh_lech ||
        ca.dong_doi_soats
          .map((d) => d.ly_do_giai_trinh)
          .filter(Boolean)
          .join('; ') ||
        ca.ghi_chu_xu_ly_chenh_lech ||
        'Chênh lệch kiểm đếm cuối ca';

      if (tongChenhLechCa < 0) {
        const soThieu = Math.abs(tongChenhLechCa);
        thatThoatQuyKetCa += soThieu;
        soCaThieuQuy += 1;

        const daChot =
          ca.trang_thai_xu_ly_chenh_lech ===
          TrangThaiXuLyChenhLech.DA_XAC_NHAN_CHENH_LECH;
        if (daChot) {
          thatThoatQuyDaXacNhan += soThieu;
        } else {
          thatThoatQuyChoXuLy += soThieu;
        }

        const muc = layHoacTaoMucNgay(ngay);
        muc.thatThoatQuyKetCa += soThieu;

        danhSachKhoanThatThoat.push({
          id: `ca-${ca.id}`,
          maChungTu: ca.ma_ca,
          loai: 'THIEU_QUY_CA',
          thoiGian: mocThoiGian.toISOString(),
          ngay,
          nhanSu: tenNhanSu,
          soTien: soThieu,
          tinhVaoThatThoat: true,
          trangThai: daChot ? 'DA_XAC_NHAN_CHENH_LECH' : 'CHUA_XU_LY',
          lyDo: ca.ghi_chu_xu_ly_chenh_lech
            ? `${lyDoGop} (QL: ${ca.ghi_chu_xu_ly_chenh_lech})`
            : lyDoGop,
          dichDieuHuong: 'ca-hoa-don',
        });
      } else if (tongChenhLechCa > 0) {
        tienThuaQuyDoiSoat += tongChenhLechCa;
        soCaThuaQuy += 1;

        danhSachKhoanThatThoat.push({
          id: `ca-${ca.id}`,
          maChungTu: ca.ma_ca,
          loai: 'THUA_QUY_CA',
          thoiGian: mocThoiGian.toISOString(),
          ngay,
          nhanSu: tenNhanSu,
          soTien: tongChenhLechCa,
          tinhVaoThatThoat: false,
          trangThai: ca.trang_thai_xu_ly_chenh_lech,
          lyDo: `${lyDoGop} (Tiền thừa đối soát — không cộng vào lợi nhuận)`,
          dichDieuHuong: 'ca-hoa-don',
        });
      }
    }

    // 2. Hao hụt hàng hóa kho: Phiếu hủy hàng hoàn tất + Chênh lệch thiếu khi Kiểm kê / Điều chỉnh lẻ
    let chiPhiHuyHang = 0;
    for (const ph of phieuHuyHangs) {
      const cp = Number(ph.chi_phi_hao_hut);
      if (cp <= 0) continue;
      chiPhiHuyHang += cp;

      const { ngay } = layThoiGianVn(ph.thoi_gian);
      const muc = layHoacTaoMucNgay(ngay);
      muc.haoHutKho += cp;

      danhSachKhoanThatThoat.push({
        id: `huy-${ph.id}`,
        maChungTu: ph.ma_phieu,
        loai: 'HUY_HANG',
        thoiGian: ph.thoi_gian.toISOString(),
        ngay,
        nhanSu:
          ph.nguoi_lap?.ho_ten ||
          ph.nguoi_lap?.ten_dang_nhap ||
          ph.tao_boi ||
          'Kho',
        soTien: cp,
        tinhVaoThatThoat: true,
        trangThai: ph.trang_thai,
        lyDo: ph.ly_do || 'Hủy hàng hết hạn / hư hỏng',
        dichDieuHuong: 'kho-can-date',
      });
    }

    let haoHutKiemKe = 0;
    for (const pkk of phieuKiemKes) {
      // Nhóm theo từng mặt hàng: nếu chỉ lệch lô FEFO (+3 lô cũ, -3 lô mới -> chênh ròng = 0) thì hao hụt mất hàng thực tế = 0 đ
      const spMap = new Map<
        string,
        {
          slSoSach: number;
          slThucTe: number;
          tongSlGiam: number;
          tongGtGiam: number;
          donGiaMacDinh: number;
        }
      >();
      for (const ct of pkk.chi_tiet_kiem_kes) {
        const slSs = Number(ct.sl_so_sach);
        const slTt = Number(ct.sl_thuc_te);
        const chenh = Number(ct.chenh_lech);
        const donGiaVon = Number(
          ct.lo_hang?.gia_von ?? ct.hang_hoa.lo_hangs[0]?.gia_von ?? 0,
        );
        const mucSp = spMap.get(ct.hang_hoa_id) || {
          slSoSach: 0,
          slThucTe: 0,
          tongSlGiam: 0,
          tongGtGiam: 0,
          donGiaMacDinh: donGiaVon,
        };
        mucSp.slSoSach = lamTron(mucSp.slSoSach + slSs, 3);
        mucSp.slThucTe = lamTron(mucSp.slThucTe + slTt, 3);
        if (chenh < 0) {
          mucSp.tongSlGiam = lamTron(mucSp.tongSlGiam + Math.abs(chenh), 3);
          mucSp.tongGtGiam += Math.round(Math.abs(chenh) * donGiaVon);
        }
        if (donGiaVon > 0 && mucSp.donGiaMacDinh === 0) {
          mucSp.donGiaMacDinh = donGiaVon;
        }
        spMap.set(ct.hang_hoa_id, mucSp);
      }

      let gtThieuDot = 0;
      for (const mucSp of spMap.values()) {
        const chenhRong = lamTron(mucSp.slThucTe - mucSp.slSoSach, 3);
        if (chenhRong < 0) {
          const donGiaGiam =
            mucSp.tongSlGiam > 0
              ? mucSp.tongGtGiam / mucSp.tongSlGiam
              : mucSp.donGiaMacDinh;
          gtThieuDot += Math.round(Math.abs(chenhRong) * donGiaGiam);
        }
      }
      if (gtThieuDot <= 0) continue;

      haoHutKiemKe += gtThieuDot;
      const { ngay } = layThoiGianVn(pkk.thoi_gian_bat_dau);
      const muc = layHoacTaoMucNgay(ngay);
      muc.haoHutKho += gtThieuDot;

      const phamVi = pkk.ke_hoach?.nhom_hang?.ten_nhom || 'Toàn cửa hàng';
      danhSachKhoanThatThoat.push({
        id: `kk-${pkk.id}`,
        maChungTu: pkk.ma_phieu,
        loai: 'HAO_HUT_KIEM_KE',
        thoiGian: pkk.thoi_gian_bat_dau.toISOString(),
        ngay,
        nhanSu:
          pkk.nguoi_kiem?.ho_ten ||
          pkk.nguoi_kiem?.ten_dang_nhap ||
          pkk.tao_boi ||
          'Kiểm kê',
        soTien: gtThieuDot,
        tinhVaoThatThoat: true,
        trangThai: pkk.trang_thai,
        lyDo: `Chênh lệch thiếu kiểm kê (${phamVi})`,
        dichDieuHuong: 'kiem-ke',
      });
    }

    for (const pdc of phieuDieuChinhLes) {
      let gtAm = 0;
      for (const ct of pdc.chi_tiet_dieu_chinhs) {
        const chenh = Number(ct.chenh_lech);
        if (chenh < 0) {
          gtAm += Math.round(Math.abs(chenh) * Number(ct.lo_hang?.gia_von ?? 0));
        }
      }
      if (gtAm <= 0) continue;

      haoHutKiemKe += gtAm;
      const { ngay } = layThoiGianVn(pdc.tao_luc);
      const muc = layHoacTaoMucNgay(ngay);
      muc.haoHutKho += gtAm;

      danhSachKhoanThatThoat.push({
        id: `dc-${pdc.id}`,
        maChungTu: pdc.ma_phieu,
        loai: 'HAO_HUT_KIEM_KE',
        thoiGian: pdc.tao_luc.toISOString(),
        ngay,
        nhanSu:
          pdc.nguoi_lap?.ho_ten ||
          pdc.nguoi_lap?.ten_dang_nhap ||
          pdc.tao_boi ||
          'Kho',
        soTien: gtAm,
        tinhVaoThatThoat: true,
        trangThai: pdc.trang_thai,
        lyDo: pdc.ly_do || 'Điều chỉnh giảm tồn kho',
        dichDieuHuong: 'kiem-ke',
      });
    }

    danhSachKhoanThatThoat.sort((a, b) =>
      b.thoiGian.localeCompare(a.thoiGian),
    );

    const doanhThuThuan = tongDoanhThuBanThucThu - tongHoanTra;
    const giaVonHangBan = tongGiaVonBan - tongGiaVonTraTot;
    const loiNhuanGop = doanhThuGop - giaVonHangBan;
    const loiNhuanTuBanHang = doanhThuThuan - giaVonHangBan;
    const tongHaoHutKho = chiPhiHuyHang + haoHutKiemKe;
    const tongThatThoat = thatThoatQuyKetCa + tongHaoHutKho;
    const loiNhuanRong = loiNhuanTuBanHang - tongThatThoat;

    const bienLoiNhuanGopPhanTram = chiaAnToan(
      loiNhuanGop * 100,
      doanhThuGop,
      2,
    );
    const bienLoiNhuanRongPhanTram = chiaAnToan(
      loiNhuanRong * 100,
      doanhThuThuan,
      2,
    );

    const xuHuongTheoNgay = Array.from(ngayMap.values())
      .sort((a, b) => a.ngay.localeCompare(b.ngay))
      .map((m) => {
        const lnBanHang = m.doanhThuThuan - m.giaVonHangBan;
        const ttNgay = m.thatThoatQuyKetCa + m.haoHutKho;
        return {
          ngay: m.ngay,
          doanhThuGop: m.doanhThuGop,
          giamTruDoanhThu: m.giamTruDoanhThu,
          doanhThuThuan: m.doanhThuThuan,
          giaVonHangBan: m.giaVonHangBan,
          loiNhuanGop: m.doanhThuGop - m.giaVonHangBan,
          loiNhuanTuBanHang: lnBanHang,
          thatThoatQuyKetCa: m.thatThoatQuyKetCa,
          haoHutKho: m.haoHutKho,
          tongThatThoat: ttNgay,
          loiNhuanRong: lnBanHang - ttNgay,
        };
      });

    return {
      tuNgay: tu.toISOString(),
      denNgay: den.toISOString(),
      tongHop: {
        soHoaDon: hoaDons.length,
        soPhieuDoiTra: phieuDoiTras.length,
        doanhThuGop,
        tongChietKhauVaVoucher,
        tongHoanTra,
        doanhThuThuan,
        giaVonHangBan,
        loiNhuanGop,
        loiNhuanTuBanHang,
        thatThoatQuyKetCa,
        thatThoatQuyDaXacNhan,
        thatThoatQuyChoXuLy,
        soCaThieuQuy,
        tienThuaQuyDoiSoat,
        soCaThuaQuy,
        chiPhiHuyHang,
        haoHutKiemKe,
        tongHaoHutKho,
        tongThatThoat,
        loiNhuanRong,
        bienLoiNhuanGopPhanTram,
        bienLoiNhuanRongPhanTram,
        chuThichCongThuc:
          'Lợi nhuận gộp = Doanh thu gộp − Giá vốn hàng bán (COGS). Lợi nhuận từ bán hàng = Doanh thu thuần − Giá vốn hàng bán. Lợi nhuận ròng thực tế = Lợi nhuận từ bán hàng − Thất thoát quỹ kết ca − Hao hụt hủy hàng & kiểm kê kho (theo nguyên tắc thận trọng: tiền thừa quỹ chỉ hiển thị đối soát, không cộng ảo vào lợi nhuận; khi Quản lý xác nhận Đã tìm đủ tiền thì chênh lệch ca tự động về 0 đ).',
      },
      xuHuongTheoNgay,
      danhSachKhoanThatThoat,
    };
  }
}

