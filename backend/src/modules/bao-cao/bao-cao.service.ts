import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  TrangThaiHoaDon,
  TrangThaiPhieu,
  TrangThaiLo,
  LoaiCongNoNCC,
  PhuongThucTT,
  HinhThucDoiTra,
  LoaiHang,
} from '@prisma/client';

@Injectable()
export class BaoCaoService {
  constructor(private readonly prisma: PrismaService) {}

  private chuanHoaKhoangThoiGian(tuNgay?: string, denNgay?: string) {
    const tu = tuNgay ? new Date(tuNgay) : new Date(Date.now() - 30 * 86400000);
    if (tuNgay && tuNgay.length <= 10) {
      tu.setHours(0, 0, 0, 0);
    }
    const den = denNgay ? new Date(denNgay) : new Date();
    if (denNgay && denNgay.length <= 10) {
      den.setHours(23, 59, 59, 999);
    }
    return { tu, den };
  }

  private async ghiNhanBaoCaoXuat(
    chiNhanhId: string,
    hoTen: string,
    loaiBc: string,
    tu: Date,
    den: Date,
    dinhDang: string,
  ) {
    const dinhDangChuan = dinhDang.toLowerCase();
    if (dinhDangChuan !== 'xlsx' && dinhDangChuan !== 'pdf') {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Định dạng xuất báo cáo chỉ hỗ trợ xlsx hoặc pdf',
      });
    }

    const tenTep = `/exports/${loaiBc.toLowerCase()}-${Date.now()}.${dinhDangChuan}`;
    return this.prisma.baoCaoXuat.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        loai_bc: loaiBc,
        tu_ngay: tu,
        den_ngay: den,
        dinh_dang: dinhDangChuan,
        trang_thai: 'HOAN_TAT',
        duong_dan_tep: tenTep,
        tao_boi: hoTen,
      },
    });
  }

  // ============================================================================
  // 1. BÁO CÁO DOANH THU & LỢI NHUẬN GỘP (FR-BC-01, FR-BC-04)
  // ============================================================================
  async baoCaoDoanhThu(
    chiNhanhId: string,
    hoTen: string,
    query: {
      tuNgay?: string;
      denNgay?: string;
      nhom?: string;
      dinhDang?: string;
    },
  ) {
    const { tu, den } = this.chuanHoaKhoangThoiGian(
      query.tuNgay,
      query.denNgay,
    );
    const nhom = query.nhom || 'ngay';

    const [hoaDons, phieuDoiTras] = await Promise.all([
      this.prisma.hoaDon.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          trang_thai: TrangThaiHoaDon.DA_THANH_TOAN,
          thoi_gian: { gte: tu, lte: den },
        },
        include: {
          nguoi_ban: {
            select: { id: true, ho_ten: true, ten_dang_nhap: true },
          },
          ca: { select: { id: true, ma_ca: true } },
          chi_tiet_hoa_dons: {
            include: { phan_bo_los: true },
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
        include: {
          hoa_don_goc: {
            select: {
              id: true,
              ca_id: true,
              nguoi_ban_id: true,
              chi_tiet_hoa_dons: { include: { phan_bo_los: true } },
            },
          },
          chi_tiet_doi_tras: true,
        },
      }),
    ]);

    let tongDoanhThuBan = 0;
    let tongGiaVonBan = 0;

    const nhomMap = new Map<
      string,
      {
        khoaNhom: string;
        tenNhom: string;
        soHoaDon: number;
        doanhThuBan: number;
        tienHoanDoiTra: number;
        doanhThuThuan: number;
        giaVonThuan: number;
        loiNhuanGop: number;
      }
    >();

    const layKhoaNhomHoaDon = (hd: any): { khoa: string; ten: string } => {
      if (nhom === 'gio') {
        const gio = hd.thoi_gian.getHours().toString().padStart(2, '0');
        return { khoa: `${gio}:00`, ten: `Khung giờ ${gio}:00 - ${gio}:59` };
      }
      if (nhom === 'ca') {
        return {
          khoa: hd.ca_id,
          ten: hd.ca?.ma_ca || hd.ca_id,
        };
      }
      if (nhom === 'nhanVien') {
        return {
          khoa: hd.nguoi_ban_id,
          ten: hd.nguoi_ban?.ho_ten || hd.nguoi_ban_id,
        };
      }
      const ngayStr = hd.thoi_gian.toISOString().slice(0, 10);
      return { khoa: ngayStr, ten: ngayStr };
    };

    for (const hd of hoaDons) {
      const tongThanhToan = hd.thanh_toans.reduce(
        (acc, tt) => acc + Number(tt.so_tien),
        0,
      );
      const doanhThuHd =
        tongThanhToan > 0
          ? tongThanhToan
          : Math.max(
              0,
              Number(hd.tong_tien) -
                Number(hd.tien_giam) -
                Number(hd.tien_giam_voucher),
            );

      let giaVonHd = 0;
      for (const ct of hd.chi_tiet_hoa_dons) {
        if (ct.phan_bo_los && ct.phan_bo_los.length > 0) {
          for (const pb of ct.phan_bo_los) {
            giaVonHd += Math.round(Number(pb.so_luong) * Number(pb.gia_von));
          }
        }
      }

      tongDoanhThuBan += doanhThuHd;
      tongGiaVonBan += giaVonHd;

      const { khoa, ten } = layKhoaNhomHoaDon(hd);
      const muc = nhomMap.get(khoa) || {
        khoaNhom: khoa,
        tenNhom: ten,
        soHoaDon: 0,
        doanhThuBan: 0,
        tienHoanDoiTra: 0,
        doanhThuThuan: 0,
        giaVonThuan: 0,
        loiNhuanGop: 0,
      };
      muc.soHoaDon += 1;
      muc.doanhThuBan += doanhThuHd;
      muc.doanhThuThuan += doanhThuHd;
      muc.giaVonThuan += giaVonHd;
      muc.loiNhuanGop = muc.doanhThuThuan - muc.giaVonThuan;
      nhomMap.set(khoa, muc);
    }

    let tongTienHoanDoiTra = 0;
    let tongGiaVonHangTraTot = 0;

    for (const pdt of phieuDoiTras) {
      const tienHoan = Number(pdt.tong_tien_hoan);
      tongTienHoanDoiTra += tienHoan;

      let giaVonTraTot = 0;
      for (const ctTra of pdt.chi_tiet_doi_tras) {
        if (ctTra.tinh_trang_hang === 'CON_TOT') {
          const ctGoc = pdt.hoa_don_goc?.chi_tiet_hoa_dons?.find(
            (c: any) => c.id === ctTra.chi_tiet_hoa_don_id,
          );
          if (
            ctGoc &&
            ctGoc.phan_bo_los &&
            ctGoc.phan_bo_los.length > 0 &&
            Number(ctGoc.so_luong) > 0
          ) {
            const tongGiaVonDongGoc = ctGoc.phan_bo_los.reduce(
              (acc: number, pb: any) =>
                acc + Math.round(Number(pb.so_luong) * Number(pb.gia_von)),
              0,
            );
            const donGiaVon = tongGiaVonDongGoc / Number(ctGoc.so_luong);
            giaVonTraTot += Math.round(Number(ctTra.so_luong) * donGiaVon);
          }
        }
      }
      tongGiaVonHangTraTot += giaVonTraTot;

      let khoa = pdt.thoi_gian.toISOString().slice(0, 10);
      if (nhom === 'gio') {
        khoa = `${pdt.thoi_gian.getHours().toString().padStart(2, '0')}:00`;
      } else if (nhom === 'ca' && pdt.hoa_don_goc) {
        khoa = pdt.hoa_don_goc.ca_id;
      } else if (nhom === 'nhanVien' && pdt.hoa_don_goc) {
        khoa = pdt.hoa_don_goc.nguoi_ban_id;
      }

      const muc = nhomMap.get(khoa);
      if (muc) {
        muc.tienHoanDoiTra += tienHoan;
        muc.doanhThuThuan -= tienHoan;
        muc.giaVonThuan -= giaVonTraTot;
        muc.loiNhuanGop = muc.doanhThuThuan - muc.giaVonThuan;
      }
    }

    const doanhThuThuan = tongDoanhThuBan - tongTienHoanDoiTra;
    const giaVonThuan = tongGiaVonBan - tongGiaVonHangTraTot;
    const loiNhuanGop = doanhThuThuan - giaVonThuan;

    const ketQua = {
      tuNgay: tu.toISOString(),
      denNgay: den.toISOString(),
      nhomTheo: nhom,
      tongHop: {
        soHoaDon: hoaDons.length,
        soPhieuDoiTra: phieuDoiTras.length,
        tongDoanhThuBan,
        tongTienHoanDoiTra,
        doanhThuThuan,
        tongGiaVonBan,
        tongGiaVonHangTraTot,
        giaVonThuan,
        loiNhuanGop,
      },
      chiTietNhom: Array.from(nhomMap.values()),
    };

    if (query.dinhDang) {
      const baoCaoXuat = await this.ghiNhanBaoCaoXuat(
        chiNhanhId,
        hoTen,
        'DOANH_THU',
        tu,
        den,
        query.dinhDang,
      );
      return { ...ketQua, baoCaoXuat };
    }

    return ketQua;
  }

  // ============================================================================
  // 2. BÁO CÁO MẶT HÀNG BÁN CHẠY / BÁN CHẬM & LỢI NHUẬN GỘP (FR-BC-01)
  // ============================================================================
  async baoCaoHangBan(
    chiNhanhId: string,
    hoTen: string,
    query: {
      tuNgay?: string;
      denNgay?: string;
      sapXep?: string;
      top?: string;
      dinhDang?: string;
    },
  ) {
    const { tu, den } = this.chuanHoaKhoangThoiGian(
      query.tuNgay,
      query.denNgay,
    );
    const sapXep = query.sapXep === 'cham' ? 'cham' : 'chay';
    const top = Math.min(100, Math.max(1, Number(query.top) || 10));

    const [hangHoas, chiTietBans] = await Promise.all([
      this.prisma.hangHoa.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          trang_thai: 'DANG_BAN',
        },
        select: {
          id: true,
          ma_hang: true,
          ten_hang: true,
          don_vi_co_so: true,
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
        include: {
          don_vi: true,
          phan_bo_los: true,
        },
      }),
    ]);

    const thongKeMap = new Map<
      string,
      {
        hangHoaId: string;
        maHang: string;
        tenHang: string;
        donViCoSo: string;
        soLuongBan: number;
        doanhThu: number;
        giaVon: number;
        loiNhuanGop: number;
      }
    >();

    for (const hh of hangHoas) {
      thongKeMap.set(hh.id, {
        hangHoaId: hh.id,
        maHang: hh.ma_hang,
        tenHang: hh.ten_hang,
        donViCoSo: hh.don_vi_co_so,
        soLuongBan: 0,
        doanhThu: 0,
        giaVon: 0,
        loiNhuanGop: 0,
      });
    }

    for (const ct of chiTietBans) {
      const muc = thongKeMap.get(ct.hang_hoa_id);
      if (!muc) continue;

      const heSo = Number(ct.don_vi?.he_so_quy_doi || 1);
      const slCoSo = Number(ct.so_luong) * heSo;
      const doanhThuDong = Number(ct.thanh_tien);
      let giaVonDong = 0;
      if (ct.phan_bo_los && ct.phan_bo_los.length > 0) {
        giaVonDong = ct.phan_bo_los.reduce(
          (acc, pb) => acc + Math.round(Number(pb.so_luong) * Number(pb.gia_von)),
          0,
        );
      }

      muc.soLuongBan = Number((muc.soLuongBan + slCoSo).toFixed(3));
      muc.doanhThu += doanhThuDong;
      muc.giaVon += giaVonDong;
      muc.loiNhuanGop = muc.doanhThu - muc.giaVon;
    }

    const danhSach = Array.from(thongKeMap.values()).sort((a, b) => {
      if (sapXep === 'cham') {
        if (a.soLuongBan !== b.soLuongBan) return a.soLuongBan - b.soLuongBan;
        return a.doanhThu - b.doanhThu;
      }
      if (b.soLuongBan !== a.soLuongBan) return b.soLuongBan - a.soLuongBan;
      return b.doanhThu - a.doanhThu;
    });

    const ketQua = {
      tuNgay: tu.toISOString(),
      denNgay: den.toISOString(),
      sapXep,
      top,
      danhSach: danhSach.slice(0, top),
    };

    if (query.dinhDang) {
      const baoCaoXuat = await this.ghiNhanBaoCaoXuat(
        chiNhanhId,
        hoTen,
        'HANG_BAN',
        tu,
        den,
        query.dinhDang,
      );
      return { ...ketQua, baoCaoXuat };
    }

    return ketQua;
  }

  // ============================================================================
  // 3. BÁO CÁO KHO, GIÁ TRỊ TỒN, CẬN DATE & HAO HỤT (FR-BC-02, FR-BC-04)
  // ============================================================================
  async baoCaoKho(
    chiNhanhId: string,
    hoTen: string,
    query: {
      tuNgay?: string;
      denNgay?: string;
      dinhDang?: string;
    },
  ) {
    const { tu, den } = this.chuanHoaKhoangThoiGian(
      query.tuNgay,
      query.denNgay,
    );

    const [hangHoas, phieuHuys, phieuDieuChinhs] = await Promise.all([
      this.prisma.hangHoa.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          trang_thai: 'DANG_BAN',
          loai_hang: { notIn: [LoaiHang.DICH_VU, LoaiHang.COMBO] },
        },
        include: {
          lo_hangs: {
            orderBy: [{ han_su_dung: 'asc' }, { ngay_nhap: 'asc' }],
          },
        },
      }),
      this.prisma.phieuHuyHang.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          trang_thai: TrangThaiPhieu.HOAN_TAT,
          ...(query.tuNgay || query.denNgay
            ? { thoi_gian: { gte: tu, lte: den } }
            : {}),
        },
      }),
      this.prisma.phieuDieuChinh.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          trang_thai: TrangThaiPhieu.HOAN_TAT,
          ...(query.tuNgay || query.denNgay
            ? { tao_luc: { gte: tu, lte: den } }
            : {}),
        },
        include: {
          chi_tiet_dieu_chinhs: {
            include: { lo_hang: true },
          },
        },
      }),
    ]);

    let tongGiaTriTon = 0;
    const danhSachCanDate: any[] = [];
    const hangDuoiDinhMuc: any[] = [];

    for (const hh of hangHoas) {
      let tonKhaDung = 0;
      for (const lo of hh.lo_hangs) {
        const slTon = Number(lo.so_luong_ton);
        if (slTon > 0) {
          const giaTriLo = Math.round(slTon * Number(lo.gia_von));
          tongGiaTriTon += giaTriLo;

          if (lo.trang_thai !== TrangThaiLo.CON_HAN) {
            danhSachCanDate.push({
              loHangId: lo.id,
              maLo: lo.ma_lo,
              hangHoaId: hh.id,
              maHang: hh.ma_hang,
              tenHang: hh.ten_hang,
              soLuongTon: slTon,
              giaVon: Number(lo.gia_von),
              giaTriTonLo: giaTriLo,
              hanSuDung: lo.han_su_dung,
              trangThai: lo.trang_thai,
            });
          } else {
            tonKhaDung += slTon;
          }

          if (
            lo.trang_thai === TrangThaiLo.CAN_DATE_1 ||
            lo.trang_thai === TrangThaiLo.CAN_DATE_2
          ) {
            tonKhaDung += slTon;
          }
        }
      }

      const tonToiThieu = Number(hh.ton_toi_thieu || 0);
      if (tonToiThieu > 0 && tonKhaDung <= tonToiThieu) {
        hangDuoiDinhMuc.push({
          hangHoaId: hh.id,
          maHang: hh.ma_hang,
          tenHang: hh.ten_hang,
          tonKhaDung: Number(tonKhaDung.toFixed(3)),
          tonToiThieu,
          slDeXuatMua: Number(Math.max(0, 2 * tonToiThieu - tonKhaDung).toFixed(3)),
        });
      }
    }

    const chiPhiHuyHang = phieuHuys.reduce(
      (acc, p) => acc + Number(p.chi_phi_hao_hut),
      0,
    );

    let giaTriDieuChinhAm = 0;
    for (const pdc of phieuDieuChinhs) {
      for (const ct of pdc.chi_tiet_dieu_chinhs) {
        const chenhLech = Number(ct.chenh_lech);
        if (chenhLech < 0) {
          giaTriDieuChinhAm += Math.round(
            Math.abs(chenhLech) * Number(ct.lo_hang.gia_von),
          );
        }
      }
    }

    const tongHaoHut = chiPhiHuyHang + giaTriDieuChinhAm;

    const ketQua = {
      tongGiaTriTon,
      soLoCanDateHoacHetHan: danhSachCanDate.length,
      danhSachCanDate,
      soHangDuoiDinhMuc: hangDuoiDinhMuc.length,
      hangDuoiDinhMuc,
      haoHut: {
        chiPhiHuyHang,
        giaTriDieuChinhAm,
        tongHaoHut,
      },
    };

    if (query.dinhDang) {
      const baoCaoXuat = await this.ghiNhanBaoCaoXuat(
        chiNhanhId,
        hoTen,
        'KHO',
        tu,
        den,
        query.dinhDang,
      );
      return { ...ketQua, baoCaoXuat };
    }

    return ketQua;
  }

  // ============================================================================
  // 4. BÁO CÁO TÀI CHÍNH: CÔNG NỢ NCC, DÒNG TIỀN & CHÊNH LỆCH CA (FR-BC-03, FR-BC-04)
  // ============================================================================
  async baoCaoTaiChinh(
    chiNhanhId: string,
    hoTen: string,
    query: {
      tuNgay?: string;
      denNgay?: string;
      dinhDang?: string;
    },
  ) {
    const { tu, den } = this.chuanHoaKhoangThoiGian(
      query.tuNgay,
      query.denNgay,
    );

    const [nccs, congNos, thanhToans, phieuDoiTraTienMats, caLamViecs] =
      await Promise.all([
        this.prisma.nhaCungCap.findMany({
          where: { chi_nhanh_id: chiNhanhId },
          select: { id: true, ma_ncc: true, ten_ncc: true },
        }),
        this.prisma.congNoNCC.findMany({
          where: { chi_nhanh_id: chiNhanhId },
        }),
        this.prisma.thanhToan.findMany({
          where: {
            hoa_don: {
              chi_nhanh_id: chiNhanhId,
              trang_thai: TrangThaiHoaDon.DA_THANH_TOAN,
              ...(query.tuNgay || query.denNgay
                ? { thoi_gian: { gte: tu, lte: den } }
                : {}),
            },
          },
        }),
        this.prisma.phieuDoiTra.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            hinh_thuc: HinhThucDoiTra.HOAN_TIEN,
            ...(query.tuNgay || query.denNgay
              ? { thoi_gian: { gte: tu, lte: den } }
              : {}),
          },
        }),
        this.prisma.caLamViec.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            ...(query.tuNgay || query.denNgay
              ? { thoi_gian_mo: { gte: tu, lte: den } }
              : {}),
          },
          include: {
            nhan_vien: {
              select: { id: true, ho_ten: true, ten_dang_nhap: true },
            },
            dong_doi_soats: true,
          },
          orderBy: { thoi_gian_mo: 'desc' },
        }),
      ]);

    // 1. Công nợ nhà cung cấp (Tổng GHI_NO - Tổng GHI_GIAM)
    const congNoMap = new Map<
      string,
      {
        nccId: string;
        maNcc: string;
        tenNcc: string;
        tongGhiNo: number;
        tongGhiGiam: number;
        soDuNo: number;
      }
    >();

    for (const ncc of nccs) {
      congNoMap.set(ncc.id, {
        nccId: ncc.id,
        maNcc: ncc.ma_ncc,
        tenNcc: ncc.ten_ncc,
        tongGhiNo: 0,
        tongGhiGiam: 0,
        soDuNo: 0,
      });
    }

    for (const cn of congNos) {
      const muc = congNoMap.get(cn.ncc_id);
      if (!muc) continue;
      if (cn.loai === LoaiCongNoNCC.GHI_NO) {
        muc.tongGhiNo += Number(cn.so_tien);
      } else {
        muc.tongGhiGiam += Number(cn.so_tien);
      }
      muc.soDuNo = muc.tongGhiNo - muc.tongGhiGiam;
    }

    const danhSachCongNo = Array.from(congNoMap.values());
    const tongCongNoPhaiTra = danhSachCongNo.reduce(
      (acc, item) => acc + item.soDuNo,
      0,
    );

    // 2. Dòng tiền theo phương thức thanh toán
    let thuTienMat = 0;
    let thuChuyenKhoan = 0;
    for (const tt of thanhToans) {
      if (tt.phuong_thuc === PhuongThucTT.TIEN_MAT) {
        thuTienMat += Number(tt.so_tien);
      } else if (tt.phuong_thuc === PhuongThucTT.CHUYEN_KHOAN) {
        thuChuyenKhoan += Number(tt.so_tien);
      }
    }

    const chiHoanTienMat = phieuDoiTraTienMats.reduce(
      (acc, pdt) => acc + Number(pdt.tong_tien_hoan),
      0,
    );
    const tienMatRong = thuTienMat - chiHoanTienMat;

    // 3. Chênh lệch ca
    let tongChenhLechTienMat = 0;
    let tongChenhLechChuyenKhoan = 0;
    const danhSachChenhLechCa = caLamViecs.map((ca) => {
      for (const dds of ca.dong_doi_soats) {
        if (dds.phuong_thuc === PhuongThucTT.TIEN_MAT) {
          tongChenhLechTienMat += Number(dds.chenh_lech);
        } else {
          tongChenhLechChuyenKhoan += Number(dds.chenh_lech);
        }
      }
      return {
        caId: ca.id,
        maCa: ca.ma_ca,
        trangThai: ca.trang_thai,
        nhanVien: ca.nhan_vien,
        quyDauCa: Number(ca.quy_dau_ca),
        dongDoiSoats: ca.dong_doi_soats.map((d) => ({
          id: d.id,
          phuongThuc: d.phuong_thuc,
          soTienHeThong: Number(d.so_tien_he_thong),
          soTienThucTe: Number(d.so_tien_thuc_te),
          chenhLech: Number(d.chenh_lech),
          daXacNhan: d.da_xac_nhan,
          lyDoGiaiTrinh: d.ly_do_giai_trinh,
        })),
      };
    });

    const ketQua = {
      congNoNhaCungCap: {
        tongCongNoPhaiTra,
        danhSach: danhSachCongNo,
      },
      dongTienTheoPhuongThuc: {
        tienMat: {
          thuBanHang: thuTienMat,
          chiHoanDoiTra: chiHoanTienMat,
          dongTienRong: tienMatRong,
        },
        chuyenKhoan: {
          thuBanHang: thuChuyenKhoan,
          dongTienRong: thuChuyenKhoan,
        },
        tongDongTienRong: tienMatRong + thuChuyenKhoan,
      },
      chenhLechCa: {
        tongChenhLechTienMat,
        tongChenhLechChuyenKhoan,
        danhSachCa: danhSachChenhLechCa,
      },
    };

    if (query.dinhDang) {
      const baoCaoXuat = await this.ghiNhanBaoCaoXuat(
        chiNhanhId,
        hoTen,
        'TAI_CHINH',
        tu,
        den,
        query.dinhDang,
      );
      return { ...ketQua, baoCaoXuat };
    }

    return ketQua;
  }

  // ============================================================================
  // 5. TRA CỨU TỆP XUẤT BÁO CÁO & API DÀNH CHO CHATBOT AI (FR-BC-04, FR-BC-06)
  // ============================================================================
  async layDanhSachBaoCaoXuat(chiNhanhId: string) {
    return this.prisma.baoCaoXuat.findMany({
      where: { chi_nhanh_id: chiNhanhId },
      orderBy: { tao_luc: 'desc' },
    });
  }

  async tomTatChoChatbotAI(
    chiNhanhId: string,
    hoTen: string,
    tuNgay?: string,
    denNgay?: string,
  ) {
    const [doanhThu, kho] = await Promise.all([
      this.baoCaoDoanhThu(chiNhanhId, hoTen, { tuNgay, denNgay }),
      this.baoCaoKho(chiNhanhId, hoTen, { tuNgay, denNgay }),
    ]);

    return {
      doanhThuThuan: doanhThu.tongHop.doanhThuThuan,
      loiNhuanGop: doanhThu.tongHop.loiNhuanGop,
      soHoaDon: doanhThu.tongHop.soHoaDon,
      tongGiaTriTon: kho.tongGiaTriTon,
      soLoCanDateHoacHetHan: kho.soLoCanDateHoacHetHan,
      soHangDuoiDinhMuc: kho.soHangDuoiDinhMuc,
      tongHaoHut: kho.haoHut.tongHaoHut,
    };
  }
}
