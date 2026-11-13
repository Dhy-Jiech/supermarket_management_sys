import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { KhoService } from '../kho/kho.service';
import {
  khoiPhucBanGhi,
  xoaMemBanGhi,
  xoaVinhVienBanGhi,
} from '../../common/utils/xoa-mem.util';
import {
  TaoNhaCungCapDto,
  CapNhatNhaCungCapDto,
  GanHangHoaNccDto,
  TaoDonDatHangDto,
  CapNhatDonDatHangDto,
  GuiDonDatHangDto,
  YeuCauBoSungDonDto,
  TaoPhieuNhanHangDto,
  TaoPhieuTraHangDto,
  GhiGiamCongNoDto,
  ChotDoiSoatPhieuNhanDto,
} from './dto/mua-hang.dto';
import {
  TrangThaiDonHang,
  KetQuaNhanHang,
  LoaiBienDongTon,
  LoaiCongNoNCC,
  TrangThaiPhieu,
  TrangThaiLo,
  LoaiCanhBao,
  LyDoTraHang,
} from '@prisma/client';

@Injectable()
export class MuaHangService {
  constructor(
    private prisma: PrismaService,
    private khoService: KhoService,
  ) {}

  // ============================================================================
  // 1. NHÀ CUNG CẤP & DANH SÁCH HÀNG CUNG CẤP (FR-MH-01)
  // ============================================================================
  async layDanhSachNcc(chiNhanhId: string, chiLayDaXoa = false) {
    const nccs = await this.prisma.nhaCungCap.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        da_xoa_luc: chiLayDaXoa ? { not: null } : null,
      },
      include: {
        cong_no_nccs: true,
        ncc_hang_hoas: {
          include: {
            hang_hoa: {
              select: {
                id: true,
                ma_hang: true,
                ten_hang: true,
                don_vi_co_so: true,
              },
            },
          },
        },
      },
      orderBy: chiLayDaXoa ? { da_xoa_luc: 'desc' } : { ten_ncc: 'asc' },
    });

    return nccs.map((ncc) => {
      let ghiNo = BigInt(0);
      let ghiGiam = BigInt(0);
      for (const cn of ncc.cong_no_nccs || []) {
        if (cn.loai === LoaiCongNoNCC.GHI_NO) ghiNo += cn.so_tien;
        else ghiGiam += cn.so_tien;
      }
      const { cong_no_nccs, ...rest } = ncc;
      return {
        ...rest,
        cong_no_hien_tai: Number(ghiNo - ghiGiam),
        ncc_hang_hoas: (ncc.ncc_hang_hoas || []).map((x) => ({
          ...x,
          don_gia_ncc: Number(x.don_gia_ncc),
        })),
        hangHoaCungCap: (ncc.ncc_hang_hoas || []).map((x) => ({
          hangHoaId: x.hang_hoa_id,
          maHang: x.hang_hoa?.ma_hang || '',
          tenHang: x.hang_hoa?.ten_hang || '',
          donViCoSo: x.hang_hoa?.don_vi_co_so || '',
          donGiaNcc: Number(x.don_gia_ncc),
        })),
      };
    });
  }

  async xoaMemNcc(chiNhanhId: string, id: string) {
    return xoaMemBanGhi(this.prisma.nhaCungCap, chiNhanhId, id, 'Nhà cung cấp');
  }

  async khoiPhucNcc(chiNhanhId: string, id: string) {
    return khoiPhucBanGhi(this.prisma.nhaCungCap, chiNhanhId, id, 'Nhà cung cấp');
  }

  async xoaVinhVienNcc(chiNhanhId: string, id: string) {
    return xoaVinhVienBanGhi(this.prisma.nhaCungCap, chiNhanhId, id, 'Nhà cung cấp');
  }

  async taoNcc(chiNhanhId: string, creatorName: string, dto: TaoNhaCungCapDto) {
    const tonTai = await this.prisma.nhaCungCap.findFirst({
      where: { chi_nhanh_id: chiNhanhId, ma_ncc: dto.maNcc },
    });

    if (tonTai) {
      throw new ConflictException({
        maLoi: 'TRUNG_MA',
        thongDiep: `Mã nhà cung cấp '${dto.maNcc}' đã tồn tại`,
      });
    }

    return this.prisma.nhaCungCap.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_ncc: dto.maNcc,
        ten_ncc: dto.tenNcc,
        so_dien_thoai: dto.soDienThoai,
        dia_chi: dto.diaChi,
        dieu_khoan_tt: dto.dieuKhoanTt,
        tao_boi: creatorName,
      },
    });
  }

  async capNhatNcc(id: string, dto: CapNhatNhaCungCapDto) {
    const ncc = await this.prisma.nhaCungCap.findUnique({ where: { id } });
    if (!ncc) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Nhà cung cấp không tồn tại',
      });
    }

    return this.prisma.nhaCungCap.update({
      where: { id },
      data: {
        ten_ncc: dto.tenNcc,
        so_dien_thoai: dto.soDienThoai,
        dia_chi: dto.diaChi,
        dieu_khoan_tt: dto.dieuKhoanTt,
      },
    });
  }

  /**
   * Gán danh sách hàng hóa kèm giá bán của nhà cung cấp (FR-MH-01: PUT /nha-cung-cap/:id/hang-hoa)
   */
  async ganHangHoaChoNcc(nccId: string, dto: GanHangHoaNccDto) {
    const ncc = await this.prisma.nhaCungCap.findUnique({ where: { id: nccId } });
    if (!ncc) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Nhà cung cấp không tồn tại',
      });
    }

    const cuList = await this.prisma.nccHangHoa.findMany({
      where: { nha_cung_cap_id: nccId },
    });
    const giaCuMap = new Map<string, bigint>(
      cuList.map((x) => [x.hang_hoa_id, x.don_gia_ncc]),
    );

    const danhSachChuan: { hangHoaId: string; donGiaNcc: bigint }[] = [];
    if (dto.danhSach && dto.danhSach.length > 0) {
      for (const item of dto.danhSach) {
        danhSachChuan.push({
          hangHoaId: item.hangHoaId,
          donGiaNcc: BigInt(Math.round(item.donGiaNcc ?? 0)),
        });
      }
    } else if (dto.hangHoaIds) {
      for (const hhId of dto.hangHoaIds) {
        danhSachChuan.push({
          hangHoaId: hhId,
          donGiaNcc: giaCuMap.get(hhId) ?? BigInt(0),
        });
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.nccHangHoa.deleteMany({ where: { nha_cung_cap_id: nccId } });
      for (const item of danhSachChuan) {
        await tx.nccHangHoa.create({
          data: {
            nha_cung_cap_id: nccId,
            hang_hoa_id: item.hangHoaId,
            don_gia_ncc: item.donGiaNcc,
          },
        });
      }
    });

    return {
      nccId,
      soHangHoaCungCap: danhSachChuan.length,
      hangHoaIds: danhSachChuan.map((x) => x.hangHoaId),
      danhSach: danhSachChuan.map((x) => ({
        hangHoaId: x.hangHoaId,
        donGiaNcc: Number(x.donGiaNcc),
      })),
      thongDiep: 'Cập nhật danh sách hàng cung cấp và giá NCC thành công',
    };
  }

  /**
   * Tra cứu chiều 1: Lấy danh sách mặt hàng và giá bán của 1 Nhà cung cấp
   */
  async layHangHoaTheoNcc(nccId: string) {
    const ncc = await this.prisma.nhaCungCap.findUnique({
      where: { id: nccId },
      include: {
        ncc_hang_hoas: {
          include: {
            hang_hoa: {
              select: {
                id: true,
                ma_hang: true,
                ten_hang: true,
                don_vi_co_so: true,
                da_xoa_luc: true,
              },
            },
          },
        },
      },
    });
    if (!ncc) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Nhà cung cấp không tồn tại',
      });
    }

    return ncc.ncc_hang_hoas
      .filter((x) => !x.hang_hoa?.da_xoa_luc)
      .map((x) => ({
        nccId: ncc.id,
        maNcc: ncc.ma_ncc,
        tenNcc: ncc.ten_ncc,
        hangHoaId: x.hang_hoa_id,
        maHang: x.hang_hoa?.ma_hang || '',
        tenHang: x.hang_hoa?.ten_hang || '',
        donViCoSo: x.hang_hoa?.don_vi_co_so || '',
        donGiaNcc: Number(x.don_gia_ncc),
      }));
  }

  /**
   * Tra cứu chiều 2: Lấy danh sách Nhà cung cấp (kèm giá bán) có cung cấp 1 Mặt hàng
   */
  async layNccTheoHangHoa(hangHoaId: string) {
    const hangHoa = await this.prisma.hangHoa.findUnique({
      where: { id: hangHoaId },
      include: {
        ncc_hang_hoas: {
          include: {
            nha_cung_cap: {
              select: {
                id: true,
                ma_ncc: true,
                ten_ncc: true,
                so_dien_thoai: true,
                dieu_khoan_tt: true,
                da_xoa_luc: true,
              },
            },
          },
        },
      },
    });
    if (!hangHoa) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Hàng hóa không tồn tại',
      });
    }

    return hangHoa.ncc_hang_hoas
      .filter((x) => !x.nha_cung_cap?.da_xoa_luc)
      .map((x) => ({
        hangHoaId: hangHoa.id,
        maHang: hangHoa.ma_hang,
        tenHang: hangHoa.ten_hang,
        donViCoSo: hangHoa.don_vi_co_so,
        nccId: x.nha_cung_cap_id,
        maNcc: x.nha_cung_cap?.ma_ncc || '',
        tenNcc: x.nha_cung_cap?.ten_ncc || '',
        soDienThoai: x.nha_cung_cap?.so_dien_thoai || null,
        dieuKhoanTt: x.nha_cung_cap?.dieu_khoan_tt || null,
        donGiaNcc: Number(x.don_gia_ncc),
      }));
  }

  // ============================================================================
  // 2. ĐỀ XUẤT MUA HÀNG (FR-MH-02, D10) & LỊCH SỬ MUA HÀNG (FR-MH-09)
  // ============================================================================
  /**
   * Đề xuất số lượng đặt mua theo D10 đã chốt:
   * slDeXuat = max(0, (2 * tonToiThieu - tonHienTai) + (tieuThuTrungBinhNgay * thoiGianGiaoNgay))
   */
  async layDeXuatDatHang(chiNhanhId: string) {
    const hangHoas = await this.prisma.hangHoa.findMany({
      where: { chi_nhanh_id: chiNhanhId },
      include: {
        lo_hangs: {
          where: { trang_thai: { not: TrangThaiLo.HET_HAN } },
          select: { so_luong_ton: true },
        },
        don_vi_quy_dois: {
          where: { la_co_so: true },
          select: { gia_ban: true },
        },
      },
    });

    const moc30NgayTruoc = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const deXuatList: any[] = [];

    for (const h of hangHoas) {
      const tonHienTai = h.lo_hangs.reduce(
        (acc, l) => acc + Number(l.so_luong_ton),
        0,
      );
      const tonToiThieu = Number(h.ton_toi_thieu);

      if (tonHienTai <= tonToiThieu && tonToiThieu > 0) {
        // Tính tiêu thụ trung bình/ngày trong 30 ngày qua
        const bienDongBans = await this.prisma.bienDongTon.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            hang_hoa_id: h.id,
            loai: LoaiBienDongTon.BAN,
            thoi_gian: { gte: moc30NgayTruoc },
          },
          select: { so_luong: true },
        });
        const tongBan30Ngay = bienDongBans.reduce(
          (acc, b) => acc + Math.abs(Number(b.so_luong)),
          0,
        );
        const tieuThuTrungBinhNgay = tongBan30Ngay / 30;

        // Tính thời gian giao hàng trung bình (ngày) từ lịch sử nhận hàng
        const lichSuNhans = await this.prisma.chiTietPhieuNhan.findMany({
          where: { hang_hoa_id: h.id },
          include: {
            phieu: {
              include: { don_dat_hang: true },
            },
          },
          orderBy: { tao_luc: 'desc' },
          take: 5,
        });

        let tongSoNgayGiao = 0;
        let soLanCoDon = 0;
        for (const ct of lichSuNhans) {
          const guiLuc = ct.phieu.don_dat_hang?.gui_luc;
          const ngayNhan = ct.phieu.ngay_nhan;
          if (guiLuc && ngayNhan) {
            const soNgay = Math.max(
              0,
              (ngayNhan.getTime() - guiLuc.getTime()) / (1000 * 60 * 60 * 24),
            );
            tongSoNgayGiao += soNgay;
            soLanCoDon++;
          }
        }
        const thoiGianGiaoNgay =
          soLanCoDon > 0 ? tongSoNgayGiao / soLanCoDon : 0;

        const slDeXuat = Math.ceil(
          Math.max(
            0,
            2 * tonToiThieu -
              tonHienTai +
              tieuThuTrungBinhNgay * thoiGianGiaoNgay,
          ),
        );

        deXuatList.push({
          hangHoaId: h.id,
          maHang: h.ma_hang,
          tenHang: h.ten_hang,
          donViCoSo: h.don_vi_co_so,
          tonHienTai,
          tonToiThieu,
          tieuThuTrungBinhNgay: Number(tieuThuTrungBinhNgay.toFixed(3)),
          thoiGianGiaoNgay: Number(thoiGianGiaoNgay.toFixed(2)),
          slDeXuat,
          donGiaUocTinh: h.don_vi_quy_dois[0]
            ? Number(h.don_vi_quy_dois[0].gia_ban)
            : 0,
        });
      }
    }

    return deXuatList;
  }

  /**
   * Lịch sử nhập hàng, thời gian giao và mức tiêu thụ trung bình (FR-MH-09: GET /mua-hang/lich-su)
   */
  async layLichSuMuaHang(chiNhanhId: string, hangHoaId?: string) {
    const whereCt: any = {
      phieu: { chi_nhanh_id: chiNhanhId },
    };
    if (hangHoaId) whereCt.hang_hoa_id = hangHoaId;

    const chiTietNhans = await this.prisma.chiTietPhieuNhan.findMany({
      where: whereCt,
      include: {
        hang_hoa: { select: { id: true, ma_hang: true, ten_hang: true, don_vi_co_so: true } },
        lo_hang: { select: { id: true, ma_lo: true, han_su_dung: true } },
        phieu: {
          include: {
            ncc: { select: { id: true, ma_ncc: true, ten_ncc: true } },
            don_dat_hang: { select: { id: true, ma_don: true, gui_luc: true } },
          },
        },
      },
      orderBy: { tao_luc: 'desc' },
      take: 100,
    });

    const moc30NgayTruoc = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const whereBan: any = {
      chi_nhanh_id: chiNhanhId,
      loai: LoaiBienDongTon.BAN,
      thoi_gian: { gte: moc30NgayTruoc },
    };
    if (hangHoaId) whereBan.hang_hoa_id = hangHoaId;

    const bienDongBans = await this.prisma.bienDongTon.findMany({
      where: whereBan,
      select: { so_luong: true },
    });
    const tongTieuThu30Ngay = bienDongBans.reduce(
      (acc, b) => acc + Math.abs(Number(b.so_luong)),
      0,
    );

    const lichSuNhap = chiTietNhans.map((ct) => {
      const guiLuc = ct.phieu.don_dat_hang?.gui_luc;
      const ngayNhan = ct.phieu.ngay_nhan;
      const thoiGianGiaoGio =
        guiLuc && ngayNhan
          ? Number(
              ((ngayNhan.getTime() - guiLuc.getTime()) / (1000 * 60 * 60)).toFixed(2),
            )
          : null;

      return {
        id: ct.id,
        maPhieuNhan: ct.phieu.ma_phieu,
        ngayNhan: ct.phieu.ngay_nhan,
        ncc: ct.phieu.ncc,
        hangHoa: ct.hang_hoa,
        loHang: ct.lo_hang,
        slDat: Number(ct.sl_dat),
        slThucNhan: Number(ct.sl_thuc_nhan),
        soLuongNhap: Number(ct.sl_thuc_nhan),
        slThieu: Number(ct.sl_thieu),
        slLoi: Number(ct.sl_loi),
        giaNhap: Number(ct.gia_nhap),
        thoiGianGiaoGio,
      };
    });

    return {
      hangHoaId: hangHoaId || null,
      tieuThuTrungBinhNgay: Number((tongTieuThu30Ngay / 30).toFixed(3)),
      tieuThuTrungBinhTuan: Number(((tongTieuThu30Ngay / 30) * 7).toFixed(3)),
      lichSuNhap,
    };
  }

  // ============================================================================
  // 3. ĐƠN ĐẶT HÀNG (FR-MH-03, FR-MH-07, D12)
  // ============================================================================
  // ============================================================================
  // 3. ĐƠN ĐẶT HÀNG & DUYỆT / GỬI NCC (FR-MH-03, FR-MH-07, D12)
  // ============================================================================
  async layDanhSachDonDatHang(
    chiNhanhId: string,
    trangThai?: TrangThaiDonHang,
    nccId?: string,
  ) {
    const dons = await this.prisma.donDatHang.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        ...(trangThai ? { trang_thai: trangThai } : {}),
        ...(nccId ? { ncc_id: nccId } : {}),
      },
      include: {
        ncc: { select: { id: true, ma_ncc: true, ten_ncc: true, so_dien_thoai: true } },
        nguoi_lap: { select: { id: true, ho_ten: true } },
        chi_tiet_don_dats: {
          include: {
            hang_hoa: {
              select: {
                id: true,
                ma_hang: true,
                ten_hang: true,
                don_vi_co_so: true,
                nhom_hang: {
                  select: { bat_buoc_lo: true, bat_buoc_han_dung: true },
                },
              },
            },
          },
        },
        phieu_nhan_hangs: {
          include: { chi_tiet_phieu_nhans: true },
          orderBy: { ngay_nhan: 'desc' },
        },
      },
      orderBy: { ngay_lap: 'desc' },
    });

    return dons.map((don) => this.dinhDangDonDatHang(don));
  }

  async layChiTietDonDatHang(chiNhanhId: string, id: string) {
    const don = await this.prisma.donDatHang.findFirst({
      where: { id, chi_nhanh_id: chiNhanhId },
      include: {
        ncc: { select: { id: true, ma_ncc: true, ten_ncc: true, so_dien_thoai: true } },
        nguoi_lap: { select: { id: true, ho_ten: true } },
        chi_tiet_don_dats: {
          include: {
            hang_hoa: {
              select: {
                id: true,
                ma_hang: true,
                ten_hang: true,
                don_vi_co_so: true,
                nhom_hang: {
                  select: { bat_buoc_lo: true, bat_buoc_han_dung: true },
                },
              },
            },
          },
        },
        phieu_nhan_hangs: {
          include: { chi_tiet_phieu_nhans: true },
          orderBy: { ngay_nhan: 'desc' },
        },
      },
    });

    if (!don) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Đơn đặt hàng không tồn tại',
      });
    }

    return this.dinhDangDonDatHang(don);
  }

  private dinhDangDonDatHang(don: any) {
    const daNhanMap = new Map<string, number>();
    for (const pn of don.phieu_nhan_hangs || []) {
      for (const ct of pn.chi_tiet_phieu_nhans || []) {
        if (!ct.la_sai_hang && ct.lo_hang_id) {
          daNhanMap.set(
            ct.hang_hoa_id,
            (daNhanMap.get(ct.hang_hoa_id) || 0) + Number(ct.sl_thuc_nhan),
          );
        }
      }
    }

    const dsPhieuNhan = don.phieu_nhan_hangs || [];
    const moTatCaDoiSoat = dsPhieuNhan.every((pn: any) => Boolean(pn.da_doi_soat));
    const choPhepNhanBoSung = Boolean(don.cho_phep_nhan_bo_sung);
    const coTheNhanHang =
      (don.trang_thai === TrangThaiDonHang.DA_GUI && dsPhieuNhan.length === 0) ||
      ([
        TrangThaiDonHang.THIEU,
        TrangThaiDonHang.HONG,
        TrangThaiDonHang.LOI,
      ].includes(don.trang_thai) &&
        choPhepNhanBoSung &&
        moTatCaDoiSoat);

    return {
      id: don.id,
      maDon: don.ma_don,
      ngayLap: don.ngay_lap,
      trangThai: don.trang_thai,
      kenhGui: don.kenh_gui,
      guiLuc: don.gui_luc,
      ghiChu: don.ghi_chu,
      choPhepNhanBoSung,
      coTheNhanHang,
      tongTien: Number(don.tong_tien),
      nccId: don.ncc_id,
      ncc: don.ncc
        ? {
            id: don.ncc.id,
            maNcc: don.ncc.ma_ncc,
            tenNcc: don.ncc.ten_ncc,
            soDienThoai: don.ncc.so_dien_thoai,
          }
        : null,
      nguoiLap: don.nguoi_lap?.ho_ten || don.tao_boi || '—',
      soPhieuNhan: dsPhieuNhan.length,
      chiTietList: (don.chi_tiet_don_dats || []).map((c: any) => {
        const slDat = Number(c.sl_dat);
        const slDaNhan = daNhanMap.get(c.hang_hoa_id) || 0;
        const slConLai = Math.max(0, Number((slDat - slDaNhan).toFixed(3)));
        return {
          id: c.id,
          hangHoaId: c.hang_hoa_id,
          maHang: c.hang_hoa?.ma_hang || '',
          tenHang: c.hang_hoa?.ten_hang || '',
          donViCoSo: c.hang_hoa?.don_vi_co_so || '',
          batBuocLo: Boolean(c.hang_hoa?.nhom_hang?.bat_buoc_lo),
          batBuocHanDung: Boolean(c.hang_hoa?.nhom_hang?.bat_buoc_han_dung),
          slDeXuat: Number(c.sl_de_xuat),
          slDat,
          slDaNhan,
          slConLai,
          donGiaDuKien: Number(c.don_gia_du_kien),
          daXemXet: c.da_xem_xet,
        };
      }),
      phieuNhanHangs: dsPhieuNhan.map((pn: any) => ({
        id: pn.id,
        maPhieu: pn.ma_phieu,
        ngayNhan: pn.ngay_nhan,
        ketQua: pn.ket_qua,
        daDoiSoat: Boolean(pn.da_doi_soat),
      })),
    };
  }

  async taoDonDatHang(
    chiNhanhId: string,
    nguoiLapId: string,
    creatorName: string,
    dto: TaoDonDatHangDto,
  ) {
    const ncc = await this.prisma.nhaCungCap.findUnique({ where: { id: dto.nccId } });
    if (!ncc) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Nhà cung cấp không tồn tại',
      });
    }

    const nccHangList = await this.prisma.nccHangHoa.findMany({
      where: { nha_cung_cap_id: dto.nccId },
    });
    const giaNccMap = new Map<string, number>(
      nccHangList.map((x) => [x.hang_hoa_id, Number(x.don_gia_ncc)]),
    );

    const maDon = `DDH-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(
      1000 + Math.random() * 9000,
    )}`;

    const donViIds = dto.chiTietList
      .map((c) => c.donViId)
      .filter((id): id is string => Boolean(id));
    const donViList =
      donViIds.length > 0
        ? await this.prisma.donViQuyDoi.findMany({
            where: { id: { in: donViIds } },
          })
        : [];
    const donViMap = new Map(donViList.map((d) => [d.id, d]));

    let tongTien = BigInt(0);
    const dongChuan = dto.chiTietList.map((ct) => {
      const dv = ct.donViId ? donViMap.get(ct.donViId) : undefined;
      const heSo = dv && dv.hang_hoa_id === ct.hangHoaId ? Number(dv.he_so_quy_doi) : 1;
      const slDatCoSo = Number((ct.slDat * heSo).toFixed(3));
      const giaNhapDv = dv ? Number(dv.gia_nhap) : 0;
      const donGiaCoSo =
        ct.donGiaDuKien !== undefined && ct.donGiaDuKien > 0
          ? Math.round(ct.donGiaDuKien / heSo)
          : giaNhapDv > 0
          ? Math.round(giaNhapDv / heSo)
          : giaNccMap.get(ct.hangHoaId) ?? ct.donGiaDuKien ?? 0;
      tongTien += BigInt(Math.round(slDatCoSo * donGiaCoSo));
      return { ...ct, slDat: slDatCoSo, donGiaDuKien: donGiaCoSo };
    });

    return this.prisma.$transaction(async (tx) => {
      const don = await tx.donDatHang.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_don: maDon,
          ncc_id: dto.nccId,
          nguoi_lap_id: nguoiLapId,
          tong_tien: tongTien,
          trang_thai: TrangThaiDonHang.NHAP,
          ghi_chu: dto.ghiChu,
          tao_boi: creatorName,
        },
      });

      for (const ct of dongChuan) {
        await tx.chiTietDonDat.create({
          data: {
            don_id: don.id,
            hang_hoa_id: ct.hangHoaId,
            sl_dat: ct.slDat,
            sl_de_xuat: ct.slDeXuat ?? 0,
            don_gia_du_kien: BigInt(Math.round(ct.donGiaDuKien)),
            da_xem_xet: ct.daXemXet ?? true,
            tao_boi: creatorName,
          },
        });
      }

      return {
        ...don,
        tong_tien: Number(don.tong_tien),
      };
    });
  }

  async capNhatDonDatHang(
    id: string,
    creatorName: string,
    dto: CapNhatDonDatHangDto,
  ) {
    const don = await this.prisma.donDatHang.findUnique({ where: { id } });
    if (!don) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Đơn đặt hàng không tồn tại',
      });
    }

    if (don.trang_thai !== TrangThaiDonHang.NHAP) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: `Chỉ được sửa đơn đặt hàng ở trạng thái NHAP (hiện tại: ${don.trang_thai})`,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      let tongTien = don.tong_tien;

      if (dto.chiTietList && dto.chiTietList.length > 0) {
        const nccHangList = await tx.nccHangHoa.findMany({
          where: { nha_cung_cap_id: don.ncc_id },
        });
        const giaNccMap = new Map<string, number>(
          nccHangList.map((x) => [x.hang_hoa_id, Number(x.don_gia_ncc)]),
        );
        await tx.chiTietDonDat.deleteMany({ where: { don_id: id } });
        tongTien = BigInt(0);

        for (const ct of dto.chiTietList) {
          const donGia =
            ct.donGiaDuKien !== undefined && ct.donGiaDuKien > 0
              ? ct.donGiaDuKien
              : giaNccMap.get(ct.hangHoaId) ?? ct.donGiaDuKien ?? 0;
          tongTien += BigInt(Math.round(ct.slDat * donGia));
          await tx.chiTietDonDat.create({
            data: {
              don_id: id,
              hang_hoa_id: ct.hangHoaId,
              sl_dat: ct.slDat,
              sl_de_xuat: ct.slDeXuat ?? 0,
              don_gia_du_kien: BigInt(Math.round(donGia)),
              da_xem_xet: ct.daXemXet ?? dto.daXemXetTatCa ?? true,
              tao_boi: creatorName,
            },
          });
        }
      } else if (dto.daXemXetTatCa !== undefined) {
        await tx.chiTietDonDat.updateMany({
          where: { don_id: id },
          data: { da_xem_xet: dto.daXemXetTatCa },
        });
      }

      const updated = await tx.donDatHang.update({
        where: { id },
        data: {
          tong_tien: tongTien,
          ghi_chu: dto.ghiChu ?? don.ghi_chu,
        },
        include: { chi_tiet_don_dats: true },
      });

      return {
        ...updated,
        tong_tien: Number(updated.tong_tien),
        chi_tiet_don_dats: updated.chi_tiet_don_dats.map((c) => ({
          ...c,
          sl_dat: Number(c.sl_dat),
          sl_de_xuat: Number(c.sl_de_xuat),
          don_gia_du_kien: Number(c.don_gia_du_kien),
        })),
      };
    });
  }

  /**
   * Gửi đơn đặt hàng cho NCC (FR-MH-03, D12: Kiểm tra da_xem_xet, sinh mẫu văn bản Zalo / PDF)
   */
  async guiDonDatHang(id: string, dto: GuiDonDatHangDto) {
    const don = await this.prisma.donDatHang.findUnique({
      where: { id },
      include: {
        ncc: true,
        chi_tiet_don_dats: {
          include: { hang_hoa: true },
        },
      },
    });

    if (!don) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Đơn đặt hàng không tồn tại',
      });
    }

    if (don.trang_thai !== TrangThaiDonHang.NHAP) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: `Đơn đặt hàng đã ở trạng thái ${don.trang_thai}, không thể gửi lại`,
      });
    }

    // UR-MH-02: Chỉ gửi được sau khi đã xem xét số lượng
    const chuaXemXet = don.chi_tiet_don_dats.some((ct) => !ct.da_xem_xet);
    if (chuaXemXet && !dto.xacNhanDaXemXet) {
      throw new UnprocessableEntityException({
        maLoi: 'CHUA_XEM_XET_SO_LUONG',
        thongDiep:
          'Còn dòng hàng trong đơn chưa được quản lý xem xét số lượng đặt (da_xem_xet = false)',
      });
    }

    if (dto.xacNhanDaXemXet) {
      await this.prisma.chiTietDonDat.updateMany({
        where: { don_id: id },
        data: { da_xem_xet: true },
      });
    }

    const guiLuc = new Date();
    await this.prisma.donDatHang.update({
      where: { id },
      data: {
        trang_thai: TrangThaiDonHang.DA_GUI,
        kenh_gui: dto.kenhGui,
        gui_luc: guiLuc,
      },
    });

    // Mẫu tin nhắn văn bản soạn sẵn để gửi qua Zalo & dữ liệu tạo PDF theo D12
    const lines = don.chi_tiet_don_dats.map(
      (ct, idx) =>
        `${idx + 1}. ${ct.hang_hoa.ten_hang} (${ct.hang_hoa.don_vi_co_so}): ${Number(
          ct.sl_dat,
        )} x ${Number(ct.don_gia_du_kien).toLocaleString('vi-VN')} đ`,
    );

    const textTemplateZalo = `Kính gửi NCC ${don.ncc.ten_ncc},\nSiêu thị Mini gửi đơn đặt hàng mã: ${
      don.ma_don
    } ngày ${guiLuc.toLocaleDateString('vi-VN')}:\n${lines.join(
      '\n',
    )}\nTổng giá trị dự kiến: ${Number(don.tong_tien).toLocaleString('vi-VN')} đ.\nXin cảm ơn!`;

    return {
      maDon: don.ma_don,
      trangThai: TrangThaiDonHang.DA_GUI,
      kenhGui: dto.kenhGui,
      guiLuc: guiLuc.toISOString(),
      textTemplateZalo,
      pdfMetadata: {
        tieuDe: `ĐƠN ĐẶT HÀNG ${don.ma_don}`,
        nhaCungCap: don.ncc.ten_ncc,
        tongTien: Number(don.tong_tien),
        soDong: don.chi_tiet_don_dats.length,
      },
    };
  }

  /**
   * Hủy đơn đặt hàng (FR-MH-03: POST /don-dat-hang/:id/huy)
   */
  async huyDonDatHang(id: string) {
    const don = await this.prisma.donDatHang.findUnique({
      where: { id },
      include: { phieu_nhan_hangs: true },
    });

    if (!don) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Đơn đặt hàng không tồn tại',
      });
    }

    if (don.phieu_nhan_hangs.length > 0) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: 'Đơn đặt hàng đã có phiếu nhận hàng, không thể hủy',
      });
    }

    const updated = await this.prisma.donDatHang.update({
      where: { id },
      data: { trang_thai: TrangThaiDonHang.DA_HUY },
    });

    return {
      id: updated.id,
      maDon: updated.ma_don,
      trangThai: updated.trang_thai,
      thongDiep: 'Đã hủy đơn đặt hàng thành công',
    };
  }

  /**
   * Yêu cầu nhà cung cấp giao bổ sung khi đơn hàng nhận thiếu hoặc lỗi (FR-MH-07)
   */
  async yeuCauBoSungDonHang(id: string, dto: YeuCauBoSungDonDto) {
    const don = await this.prisma.donDatHang.findUnique({ where: { id } });
    if (!don) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Đơn đặt hàng không tồn tại',
      });
    }

    if (
      don.trang_thai !== TrangThaiDonHang.THIEU &&
      don.trang_thai !== TrangThaiDonHang.HONG &&
      don.trang_thai !== TrangThaiDonHang.LOI
    ) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: `Chỉ yêu cầu giao bổ sung cho đơn đang ở trạng thái THIEU, HONG hoặc LOI (hiện tại: ${don.trang_thai})`,
      });
    }

    const ghiChuMoi = don.ghi_chu
      ? `${don.ghi_chu} | [Yêu cầu bổ sung ${new Date().toISOString()}]: ${dto.ghiChu}`
      : `[Yêu cầu bổ sung ${new Date().toISOString()}]: ${dto.ghiChu}`;

    const updated = await this.prisma.donDatHang.update({
      where: { id },
      data: {
        ghi_chu: ghiChuMoi,
        cho_phep_nhan_bo_sung: true,
      },
    });

    return {
      donDatHangId: updated.id,
      maDon: updated.ma_don,
      trangThai: updated.trang_thai,
      choPhepNhanBoSung: updated.cho_phep_nhan_bo_sung,
      coTheNhanHang: true,
      ghiChu: updated.ghi_chu,
      thongDiep: 'Đã ghi nhận yêu cầu nhà cung cấp giao bổ sung',
    };
  }

  // ============================================================================
  // 4. NHẬN HÀNG, ĐỐI SOÁT & PHÂN LOẠI KẾT QUẢ THEO D11, D13 (FR-MH-04, FR-MH-05)
  // ============================================================================
  async layDanhSachPhieuNhanHang(
    chiNhanhId: string,
    donDatHangId?: string,
    nccId?: string,
  ) {
    const phieus = await this.prisma.phieuNhanHang.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        ...(donDatHangId ? { don_dat_hang_id: donDatHangId } : {}),
        ...(nccId ? { ncc_id: nccId } : {}),
      },
      include: {
        ncc: { select: { id: true, ma_ncc: true, ten_ncc: true } },
        don_dat_hang: { select: { id: true, ma_don: true, trang_thai: true } },
        nguoi_nhan: { select: { id: true, ho_ten: true } },
        chi_tiet_phieu_nhans: {
          include: {
            hang_hoa: { select: { id: true, ma_hang: true, ten_hang: true, don_vi_co_so: true } },
            lo_hang: { select: { id: true, ma_lo: true, han_su_dung: true } },
          },
        },
      },
      orderBy: { ngay_nhan: 'desc' },
      take: 100,
    });

    return phieus.map((p) => ({
      id: p.id,
      maPhieu: p.ma_phieu,
      donDatHangId: p.don_dat_hang_id,
      maDonDat: p.don_dat_hang?.ma_don || null,
      trangThaiDonDat: p.don_dat_hang?.trang_thai || null,
      nccId: p.ncc_id,
      tenNcc: p.ncc?.ten_ncc || '—',
      ngayNhan: p.ngay_nhan,
      nguoiNhan: p.nguoi_nhan?.ho_ten || p.tao_boi || '—',
      ketQua: p.ket_qua,
      daDoiSoat: Boolean(p.da_doi_soat),
      doiSoatLuc: p.doi_soat_luc || null,
      tongTienNhap: p.chi_tiet_phieu_nhans
        .filter((c) => !c.la_sai_hang)
        .reduce((sum, c) => sum + Math.round(Number(c.sl_thuc_nhan) * Number(c.gia_nhap)), 0),
      chiTietList: p.chi_tiet_phieu_nhans.map((c) => ({
        id: c.id,
        hangHoaId: c.hang_hoa_id,
        maHang: c.hang_hoa?.ma_hang || '',
        tenHang: c.hang_hoa?.ten_hang || '',
        donViCoSo: c.hang_hoa?.don_vi_co_so || '',
        loHangId: c.lo_hang_id,
        maLo: c.lo_hang?.ma_lo || null,
        slDat: Number(c.sl_dat),
        slTongGiao: Number(c.sl_thuc_nhan) + Number(c.sl_loi),
        slThucNhan: Number(c.sl_thuc_nhan),
        slThieu: Number(c.sl_thieu),
        slLoi: Number(c.sl_loi),
        loaiLoi: c.loai_loi,
        laSaiHang: c.la_sai_hang,
        hanSuDung: c.han_su_dung,
        giaNhap: Number(c.gia_nhap),
        thanhTien: c.la_sai_hang
          ? 0
          : Math.round(Number(c.sl_thuc_nhan) * Number(c.gia_nhap)),
      })),
    }));
  }

  async layDanhSachPhieuTraHang(chiNhanhId: string) {
    const phieus = await this.prisma.phieuTraHang.findMany({
      where: { chi_nhanh_id: chiNhanhId },
      include: {
        phieu_nhan: {
          select: {
            id: true,
            ma_phieu: true,
            ncc: { select: { id: true, ten_ncc: true } },
          },
        },
        chi_tiet_phieu_tras: {
          include: {
            hang_hoa: { select: { id: true, ma_hang: true, ten_hang: true } },
            lo_hang: { select: { id: true, ma_lo: true, gia_von: true } },
          },
        },
        cong_no_nccs: {
          where: { loai: LoaiCongNoNCC.GHI_GIAM },
          select: { so_tien: true },
        },
      },
      orderBy: { ngay_tra: 'desc' },
      take: 100,
    });

    return phieus.map((p) => ({
      id: p.id,
      maPhieu: p.ma_phieu,
      phieuNhanId: p.phieu_nhan_id,
      maPhieuNhan: p.phieu_nhan?.ma_phieu || '—',
      tenNcc: p.phieu_nhan?.ncc?.ten_ncc || '—',
      ngayTra: p.ngay_tra,
      lyDo: p.ly_do,
      trangThai: p.trang_thai,
      tongTienGiamNo: p.cong_no_nccs.reduce((sum, cn) => sum + Number(cn.so_tien), 0),
      chiTietList: p.chi_tiet_phieu_tras.map((c) => ({
        id: c.id,
        hangHoaId: c.hang_hoa_id,
        maHang: c.hang_hoa?.ma_hang || '',
        tenHang: c.hang_hoa?.ten_hang || '',
        loHangId: c.lo_hang_id,
        maLo: c.lo_hang?.ma_lo || null,
        soLuong: Number(c.so_luong),
        lyDoTra: c.ly_do_tra,
        donGia: Number(c.lo_hang?.gia_von || 0),
      })),
    }));
  }

  async taoPhieuNhanHang(
    chiNhanhId: string,
    nguoiNhanId: string,
    creatorName: string,
    dto: TaoPhieuNhanHangDto,
    idempotencyKey?: string,
  ) {
    // 0. Kiểm tra Idempotency-Key (Mục 8.1 SRS & AGENTS.md)
    if (idempotencyKey) {
      const daXuLy = await this.prisma.khoaChongTrung.findUnique({
        where: {
          khoa_pham_vi: {
            khoa: idempotencyKey,
            pham_vi: 'PHIEU_NHAN_HANG',
          },
        },
      });
      if (daXuLy && daXuLy.ket_qua) {
        return daXuLy.ket_qua as any;
      }
    }

    const danhSachDong = dto.chiTietList || dto.dong || [];
    if (danhSachDong.length === 0) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Danh sách chi tiết nhận hàng không được rỗng',
      });
    }

    // Nếu gắn với đơn đặt hàng, nạp thông tin đơn và các phiếu nhận trước đó
    let donDatHang: any = null;
    const slDatMap = new Map<string, number>();
    const donGiaDonMap = new Map<string, number>();
    const slDaNhanTruocMap = new Map<string, number>();

    if (dto.donDatHangId) {
      donDatHang = await this.prisma.donDatHang.findUnique({
        where: { id: dto.donDatHangId },
        include: {
          chi_tiet_don_dats: true,
          phieu_nhan_hangs: {
            include: { chi_tiet_phieu_nhans: true },
          },
        },
      });
      if (!donDatHang) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: 'Đơn đặt hàng tham chiếu không tồn tại',
        });
      }
      if (
        donDatHang.trang_thai === TrangThaiDonHang.NHAP ||
        donDatHang.trang_thai === TrangThaiDonHang.DA_HUY
      ) {
        throw new ConflictException({
          maLoi: 'TRANG_THAI_KHONG_HOP_LE',
          thongDiep: `Đơn đặt hàng ở trạng thái ${donDatHang.trang_thai}, phải gửi NCC (DA_GUI) trước khi nhận hàng`,
        });
      }
      if (
        donDatHang.trang_thai === TrangThaiDonHang.DU ||
        (donDatHang.phieu_nhan_hangs.length > 0 && !donDatHang.cho_phep_nhan_bo_sung)
      ) {
        throw new ConflictException({
          maLoi: 'DA_NHAN_HANG',
          thongDiep: `Đơn đặt hàng đã có phiếu nhận hàng (${donDatHang.trang_thai}). Vui lòng chốt đối soát và bấm "Yêu cầu bổ sung" trước khi nhận thêm.`,
        });
      }
      for (const ctDon of donDatHang.chi_tiet_don_dats) {
        slDatMap.set(ctDon.hang_hoa_id, Number(ctDon.sl_dat));
        donGiaDonMap.set(ctDon.hang_hoa_id, Number(ctDon.don_gia_du_kien));
      }
      for (const pnCu of donDatHang.phieu_nhan_hangs) {
        for (const ctCu of pnCu.chi_tiet_phieu_nhans) {
          if (!ctCu.la_sai_hang && ctCu.lo_hang_id) {
            const cur = slDaNhanTruocMap.get(ctCu.hang_hoa_id) || 0;
            // Số lượng thực tế đã nhập kho ở phiếu trước = sl_thuc_nhan (đã chuẩn hóa lưu lượng nhập kho)
            slDaNhanTruocMap.set(ctCu.hang_hoa_id, cur + Number(ctCu.sl_thuc_nhan));
          }
        }
      }
    }

    // Lấy bảng giá NCC mặc định từ ncc_hang_hoa để tự điền giaNhap nếu bỏ trống / = 0
    const nccHangHoas = await this.prisma.nccHangHoa.findMany({
      where: { nha_cung_cap_id: dto.nccId },
    });
    const giaNccMap = new Map<string, number>();
    for (const item of nccHangHoas) {
      giaNccMap.set(item.hang_hoa_id, Number(item.don_gia_ncc || 0));
    }

    // Đọc ngưỡng biến động giá nhập từ cau_hinh (UR-MH-06)
    const chBienDongGia = await this.prisma.cauHinh.findUnique({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: 'mua.nguong_bien_dong_gia_phan_tram',
        },
      },
    });
    const nguongBienDongGia = chBienDongGia ? Number(chBienDongGia.gia_tri) : 10;

    // Quy đổi về đơn vị cơ sở nếu có truyền donViId
    const donViNhanIds = danhSachDong
      .map((c) => c.donViId)
      .filter((id): id is string => Boolean(id));
    if (donViNhanIds.length > 0) {
      const donViNhanList = await this.prisma.donViQuyDoi.findMany({
        where: { id: { in: donViNhanIds } },
      });
      const donViNhanMap = new Map(donViNhanList.map((d) => [d.id, d]));
      for (const ct of danhSachDong) {
        if (!ct.donViId) continue;
        const dv = donViNhanMap.get(ct.donViId);
        if (dv && dv.hang_hoa_id === ct.hangHoaId && Number(dv.he_so_quy_doi) > 0) {
          const heSo = Number(dv.he_so_quy_doi);
          ct.slThucNhan = Number((ct.slThucNhan * heSo).toFixed(3));
          if (ct.slLoi !== undefined) {
            ct.slLoi = Number((ct.slLoi * heSo).toFixed(3));
          }
          if (ct.slDat !== undefined) {
            ct.slDat = Number((ct.slDat * heSo).toFixed(3));
          }
          if (ct.giaNhap !== undefined && ct.giaNhap > 0) {
            ct.giaNhap = Math.round(ct.giaNhap / heSo);
          } else if (Number(dv.gia_nhap) > 0) {
            ct.giaNhap = Math.round(Number(dv.gia_nhap) / heSo);
          }
        }
      }
    }

    // Kiểm tra trước các dòng hàng: mặt hàng tồn tại, bắt buộc lô/hạn (422 THIEU_LO_HAN)
    for (const ct of danhSachDong) {
      const hangHoa = await this.prisma.hangHoa.findUnique({
        where: { id: ct.hangHoaId },
        include: { nhom_hang: true },
      });
      if (!hangHoa) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: `Hàng hóa ID '${ct.hangHoaId}' không tồn tại`,
        });
      }

      const laSaiHang =
        donDatHang !== null && !slDatMap.has(ct.hangHoaId);
      const slLoiPre = ct.slLoi ?? 0;
      if (ct.slThieu === undefined && slLoiPre > ct.slThucNhan) {
        throw new BadRequestException({
          maLoi: 'DU_LIEU_KHONG_HOP_LE',
          thongDiep: `Số lượng lỗi (${slLoiPre}) của mặt hàng '${hangHoa.ten_hang}' không được vượt quá số lượng thực nhận (${ct.slThucNhan})`,
        });
      }
      const slNhapKhoPre =
        ct.slThieu === undefined && slLoiPre > 0
          ? Math.max(0, Number((ct.slThucNhan - slLoiPre).toFixed(3)))
          : ct.slThucNhan;

      if (!laSaiHang && slNhapKhoPre > 0) {
        const maLoInput = (ct.maLo || ct.soLo || '').trim();
        const hanSuDungInput = (ct.hanSuDung || '').trim();

        // Bước 2 SRS 6.3: Nhóm hàng bắt buộc lô hoặc hạn mà thiếu soLo hoặc hanSuDung thì trả 422 THIEU_LO_HAN
        if (hangHoa.nhom_hang.bat_buoc_lo && !maLoInput) {
          throw new UnprocessableEntityException({
            maLoi: 'THIEU_LO_HAN',
            thongDiep: `Mặt hàng '${hangHoa.ten_hang}' thuộc nhóm bắt buộc quản lý số lô nhưng thiếu mã lô (maLo/soLo)`,
          });
        }
        if (hangHoa.nhom_hang.bat_buoc_han_dung && !hanSuDungInput) {
          throw new UnprocessableEntityException({
            maLoi: 'THIEU_LO_HAN',
            thongDiep: `Mặt hàng '${hangHoa.ten_hang}' thuộc nhóm bắt buộc hạn sử dụng nhưng thiếu hạn sử dụng (hanSuDung)`,
          });
        }

        // D11: Kiểm tra mức cảnh báo gắn tại lô nếu người dùng truyền vào
        const muc1 = ct.mucCanhBao1 ?? 7;
        const muc2 = ct.mucCanhBao2 ?? 30;
        if (muc1 < 0 || muc2 <= muc1) {
          throw new BadRequestException({
            maLoi: 'DU_LIEU_KHONG_HOP_LE',
            thongDiep: `Mức cảnh báo 2 (${muc2}) của lô hàng phải lớn hơn mức cảnh báo 1 (${muc1}) và không âm`,
          });
        }
      }
    }

    const maPhieu = `PNH-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(
      1000 + Math.random() * 9000,
    )}`;

    return this.prisma.$transaction(async (tx) => {
      let coThieuPhieu = false;
      let coHongPhieu = false;
      let coLoiPhieu = false;
      let coSaiHangPhieu = false;

      // 1. Tạo phiếu nhận hàng tạm với ket_qua = DU, sẽ cập nhật sau khi duyệt hết các dòng
      const phieu = await tx.phieuNhanHang.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_phieu: maPhieu,
          don_dat_hang_id: dto.donDatHangId,
          ncc_id: dto.nccId,
          nguoi_nhan_id: nguoiNhanId,
          ket_qua: KetQuaNhanHang.DU,
          tao_boi: creatorName,
        },
      });

      let tongTienNhap = BigInt(0);

      // 2. Xử lý từng dòng hàng theo đúng thứ tự SRS 6.3
      for (const ct of danhSachDong) {
        const giaNhapThucTe =
          ct.giaNhap !== undefined && ct.giaNhap > 0
            ? ct.giaNhap
            : donGiaDonMap.get(ct.hangHoaId) ||
              giaNccMap.get(ct.hangHoaId) ||
              ct.giaNhap ||
              0;

        const laSaiHang =
          donDatHang !== null && !slDatMap.has(ct.hangHoaId);

        if (laSaiHang) {
          coSaiHangPhieu = true;
          // Dòng nhận không có trong đơn là SAI_HANG: không cộng tồn, không cộng công nợ (FR-MH-05)
          await tx.chiTietPhieuNhan.create({
            data: {
              phieu_id: phieu.id,
              hang_hoa_id: ct.hangHoaId,
              lo_hang_id: null,
              sl_dat: 0,
              sl_thuc_nhan: ct.slThucNhan,
              sl_thieu: 0,
              sl_loi: ct.slLoi ?? 0,
              loai_loi: ct.loaiLoi ?? 'LOI',
              la_sai_hang: true,
              han_su_dung: ct.hanSuDung ? new Date(ct.hanSuDung) : null,
              gia_nhap: BigInt(Math.round(giaNhapThucTe)),
              tao_boi: creatorName,
            },
          });
          continue;
        }

        const slLoi = ct.slLoi ?? 0;
        const slDatGoc =
          ct.slDat !== undefined
            ? ct.slDat
            : slDatMap.get(ct.hangHoaId) ?? 0;
        const slDaNhanTruoc = slDaNhanTruocMap.get(ct.hangHoaId) ?? 0;
        const slCanNhanConLai = Math.max(0, slDatGoc - slDaNhanTruoc);

        // Tính slNhapKho và slThieu chuẩn xác theo SRS 6.3 bước 1:
        // - Nếu người gọi truyền sẵn slThieu (tách riêng đạt chuẩn / thiếu / lỗi) -> giữ slNhapKho = slThucNhan.
        // - Theo chuẩn SRS (không truyền slThieu): slThucNhan là tổng đếm được, slNhapKho = max(0, slThucNhan - slLoi), slThieu = max(0, slCanNhanConLai - slNhapKho).
        let slNhapKho = ct.slThucNhan;
        if (ct.slThieu === undefined && slLoi > 0) {
          slNhapKho = Math.max(0, Number((ct.slThucNhan - slLoi).toFixed(3)));
        }

        const slThieu =
          ct.slThieu !== undefined
            ? ct.slThieu
            : slCanNhanConLai > 0
            ? Math.max(0, Number((slCanNhanConLai - slNhapKho).toFixed(3)))
            : 0;

        if (slThieu > 0) coThieuPhieu = true;
        if (slLoi > 0) {
          if (ct.loaiLoi === 'HONG') coHongPhieu = true;
          else coLoiPhieu = true;
        }

        // Bước 6 SRS 6.3: Kiểm tra giá nhập biến động so với lần nhập gần nhất (UR-MH-06)
        const lanNhapTruoc = await tx.chiTietPhieuNhan.findFirst({
          where: {
            hang_hoa_id: ct.hangHoaId,
            la_sai_hang: false,
            phieu_id: { not: phieu.id },
          },
          orderBy: { tao_luc: 'desc' },
          include: { hang_hoa: { select: { ten_hang: true } } },
        });

        if (lanNhapTruoc && Number(lanNhapTruoc.gia_nhap) > 0) {
          const giaCu = Number(lanNhapTruoc.gia_nhap);
          const phanTramBienDong =
            (Math.abs(giaNhapThucTe - giaCu) / giaCu) * 100;
          if (phanTramBienDong > nguongBienDongGia) {
            await tx.canhBao.create({
              data: {
                chi_nhanh_id: chiNhanhId,
                loai: LoaiCanhBao.GIA_NHAP,
                muc_do: 2,
                noi_dung: `Giá nhập mặt hàng '${lanNhapTruoc.hang_hoa.ten_hang}' biến động ${phanTramBienDong.toFixed(
                  1,
                )}% (từ ${giaCu.toLocaleString('vi-VN')} đ lên ${giaNhapThucTe.toLocaleString(
                  'vi-VN',
                )} đ), vượt ngưỡng ${nguongBienDongGia}%.`,
                hang_hoa_id: ct.hangHoaId,
              },
            });
          }
        }

        let loHangId: string | null = null;
        const giaVon = BigInt(Math.round(giaNhapThucTe));

        // Bước 3 & 4 SRS 6.3: Gọi KhoService.nhapKhoLo để tạo lô mới (gắn muc_canh_bao_1/2 theo D11) & ghi bien_dong_ton
        if (slNhapKho > 0) {
          const maLo =
            (ct.maLo || ct.soLo || '').trim() ||
            `LO-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 100)}`;

          const loHang = await this.khoService.nhapKhoLo(tx, chiNhanhId, {
            hangHoaId: ct.hangHoaId,
            maLo,
            soLuongNhap: slNhapKho,
            hanSuDung: ct.hanSuDung ? new Date(ct.hanSuDung) : null,
            mucCanhBao1: ct.mucCanhBao1 ?? 7,
            mucCanhBao2: ct.mucCanhBao2 ?? 30,
            giaVon,
            chungTuLoai: 'PHIEU_NHAN_HANG',
            chungTuId: phieu.id,
            creatorName,
          });
          loHangId = loHang.id;

          tongTienNhap += BigInt(Math.round(slNhapKho * giaNhapThucTe));

          slDaNhanTruocMap.set(
            ct.hangHoaId,
            (slDaNhanTruocMap.get(ct.hangHoaId) || 0) + slNhapKho,
          );
        }

        await tx.chiTietPhieuNhan.create({
          data: {
            phieu_id: phieu.id,
            hang_hoa_id: ct.hangHoaId,
            lo_hang_id: loHangId,
            sl_dat: slCanNhanConLai || slDatGoc,
            sl_thuc_nhan: slNhapKho,
            sl_thieu: slThieu,
            sl_loi: slLoi,
            loai_loi: slLoi > 0 ? ct.loaiLoi || 'LOI' : null,
            la_sai_hang: false,
            han_su_dung: ct.hanSuDung ? new Date(ct.hanSuDung) : null,
            gia_nhap: giaVon,
            tao_boi: creatorName,
          },
        });
      }

      // Xác định kết quả của phiếu nhận hiện tại
      let ketQuaPhieu: KetQuaNhanHang = KetQuaNhanHang.DU;
      if (coSaiHangPhieu && !coThieuPhieu && !coHongPhieu && !coLoiPhieu) {
        ketQuaPhieu = KetQuaNhanHang.SAI_HANG;
      } else if (coThieuPhieu && (coHongPhieu || coLoiPhieu)) {
        ketQuaPhieu = KetQuaNhanHang.THIEU_VA_LOI;
      } else if (coThieuPhieu) {
        ketQuaPhieu = KetQuaNhanHang.THIEU;
      } else if (coHongPhieu || coLoiPhieu) {
        ketQuaPhieu = KetQuaNhanHang.LOI;
      }

      await tx.phieuNhanHang.update({
        where: { id: phieu.id },
        data: { ket_qua: ketQuaPhieu },
      });

      // Bước 5 SRS 6.3: Sau khi cập nhật tồn mới ghi cong_no_ncc GHI_NO
      if (tongTienNhap > BigInt(0)) {
        await tx.congNoNCC.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            ncc_id: dto.nccId,
            phieu_nhan_id: phieu.id,
            loai: LoaiCongNoNCC.GHI_NO,
            so_tien: tongTienNhap,
            tao_boi: creatorName,
          },
        });
      }

      // Bước 7 SRS 6.3 & D13: Cập nhật trạng thái đơn đặt hàng ưu tiên THIEU -> HONG -> LOI -> DU
      let trangThaiDonMoi: TrangThaiDonHang | undefined;
      if (dto.donDatHangId && donDatHang) {
        let conThieuDon = false;
        for (const [hangId, slDat] of slDatMap.entries()) {
          const tongDaNhap = slDaNhanTruocMap.get(hangId) || 0;
          if (tongDaNhap < slDat) {
            conThieuDon = true;
            break;
          }
        }

        if (conThieuDon || coThieuPhieu) {
          trangThaiDonMoi = TrangThaiDonHang.THIEU;
        } else if (coHongPhieu) {
          trangThaiDonMoi = TrangThaiDonHang.HONG;
        } else if (coLoiPhieu) {
          trangThaiDonMoi = TrangThaiDonHang.LOI;
        } else {
          trangThaiDonMoi = TrangThaiDonHang.DU;
        }

        await tx.donDatHang.update({
          where: { id: dto.donDatHangId },
          data: {
            trang_thai: trangThaiDonMoi,
            cho_phep_nhan_bo_sung: false,
          },
        });
      }

      const responseData = {
        ...phieu,
        ket_qua: ketQuaPhieu,
        da_doi_soat: false,
        daDoiSoat: false,
        trangThaiDonHang: trangThaiDonMoi,
        tongTienNhap: Number(tongTienNhap),
      };

      // Lưu kết quả chống trùng Idempotency-Key (Mục 8.1)
      if (idempotencyKey) {
        await tx.khoaChongTrung.upsert({
          where: {
            khoa_pham_vi: {
              khoa: idempotencyKey,
              pham_vi: 'PHIEU_NHAN_HANG',
            },
          },
          update: { ket_qua: responseData as any },
          create: {
            khoa: idempotencyKey,
            pham_vi: 'PHIEU_NHAN_HANG',
            ket_qua: responseData as any,
          },
        });
      }

      return responseData;
    });
  }

  /**
   * Đối soát phiếu nhận hàng với đơn đặt hàng (FR-MH-05: GET /phieu-nhan-hang/:id/doi-soat)
   */
  async doiSoatPhieuNhan(phieuId: string) {
    const phieu = await this.prisma.phieuNhanHang.findUnique({
      where: { id: phieuId },
      include: {
        don_dat_hang: {
          include: {
            chi_tiet_don_dats: {
              include: { hang_hoa: true },
            },
          },
        },
        chi_tiet_phieu_nhans: {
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
        thongDiep: 'Phiếu nhận hàng không tồn tại',
      });
    }

    const dongDoiSoat = phieu.chi_tiet_phieu_nhans.map((ct) => {
      const slNhapKho = Number(ct.sl_thuc_nhan);
      const slLoi = Number(ct.sl_loi);
      const giaNhap = Number(ct.gia_nhap);
      return {
        chiTietId: ct.id,
        hangHoaId: ct.hang_hoa_id,
        maHang: ct.hang_hoa.ma_hang,
        tenHang: ct.hang_hoa.ten_hang,
        loHangId: ct.lo_hang_id,
        maLo: ct.lo_hang?.ma_lo || null,
        hanSuDung: ct.han_su_dung,
        slDat: Number(ct.sl_dat),
        // slThucNhan = SL đạt chuẩn đã nhập kho; slTongGiao = tổng SL NCC giao tới (gồm cả lỗi trả ngay)
        slThucNhan: slNhapKho,
        slNhapKho,
        slTongGiao: Number((slNhapKho + slLoi).toFixed(3)),
        slThieu: Number(ct.sl_thieu),
        slLoi,
        loaiLoi: ct.loai_loi,
        laSaiHang: ct.la_sai_hang,
        giaNhap,
        // Công nợ chỉ tính trên hàng đạt chuẩn thực nhập kho; hàng lỗi đã trả ngay tại chỗ
        thanhTien: ct.la_sai_hang ? 0 : Math.round(slNhapKho * giaNhap),
        // Hàng lỗi đã hoàn trả trực tiếp lúc nhận -> chỉ hàng SAI_HANG mới cần lập phiếu trả
        deXuatTraHang: ct.la_sai_hang,
      };
    });

    return {
      phieuNhanId: phieu.id,
      maPhieu: phieu.ma_phieu,
      donDatHangId: phieu.don_dat_hang_id,
      nccId: phieu.ncc_id,
      ketQua: phieu.ket_qua,
      daDoiSoat: phieu.da_doi_soat,
      doiSoatLuc: phieu.doi_soat_luc,
      coSaiHang: dongDoiSoat.some((d) => d.laSaiHang),
      tongTienNhap: dongDoiSoat.reduce((s, d) => s + d.thanhTien, 0),
      dongDoiSoat,
    };
  }

  /**
   * Chốt đối soát phiếu nhận (POST /phieu-nhan-hang/:id/chot-doi-soat).
   * Cho phép sửa sai số lượng / giá / lô trước khi chốt. Toàn bộ chạy trong 1 transaction:
   * - Điều chỉnh tồn lô (khóa dòng FOR UPDATE) + ghi bien_dong_ton DIEU_CHINH (append-only)
   * - Ghi bút toán chênh lệch công nợ (GHI_NO / GHI_GIAM) gắn phieu_nhan_id (append-only)
   * - Tính lại ket_qua phiếu và trạng thái đơn đặt hàng
   * - Đặt da_doi_soat = true (không cho chốt lần 2)
   */
  async chotDoiSoatPhieuNhan(
    chiNhanhId: string,
    phieuId: string,
    creatorName: string,
    dto: ChotDoiSoatPhieuNhanDto,
  ) {
    const danhSachSua = dto?.chiTietList ?? dto?.dong ?? [];

    return this.prisma.$transaction(async (tx) => {
      // Khóa phiếu để chống chốt đồng thời
      await tx.$queryRaw`SELECT id FROM phieu_nhan_hang WHERE id = ${phieuId}::uuid FOR UPDATE`;

      const phieu = await tx.phieuNhanHang.findUnique({
        where: { id: phieuId },
        include: { chi_tiet_phieu_nhans: true },
      });
      if (!phieu) {
        throw new NotFoundException({
          maLoi: 'KHONG_TIM_THAY',
          thongDiep: 'Phiếu nhận hàng không tồn tại',
        });
      }
      if (phieu.da_doi_soat) {
        throw new ConflictException({
          maLoi: 'DA_DOI_SOAT',
          thongDiep: 'Phiếu nhận hàng đã được chốt đối soát, không thể chỉnh sửa',
        });
      }

      const chiNhanh = phieu.chi_nhanh_id || chiNhanhId;

      for (const sua of danhSachSua) {
        const ct = phieu.chi_tiet_phieu_nhans.find((c) =>
          sua.chiTietId ? c.id === sua.chiTietId : c.hang_hoa_id === sua.hangHoaId,
        );
        if (!ct) {
          throw new NotFoundException({
            maLoi: 'KHONG_TIM_THAY',
            thongDiep: `Không tìm thấy dòng hàng ${sua.chiTietId || sua.hangHoaId} trong phiếu nhận`,
          });
        }

        const slLoiMoi = sua.slLoi ?? Number(ct.sl_loi);
        if (slLoiMoi > sua.slThucNhan) {
          throw new BadRequestException({
            maLoi: 'DU_LIEU_KHONG_HOP_LE',
            thongDiep: 'Số lượng lỗi không được lớn hơn tổng số lượng giao tới',
          });
        }
        const slNhapKhoMoi = Number((sua.slThucNhan - slLoiMoi).toFixed(3));
        const giaMoi =
          sua.giaNhap !== undefined && sua.giaNhap > 0
            ? Math.round(sua.giaNhap)
            : Number(ct.gia_nhap);
        const hanSuDungMoi =
          sua.hanSuDung !== undefined
            ? sua.hanSuDung
              ? new Date(sua.hanSuDung)
              : null
            : ct.han_su_dung;

        if (ct.la_sai_hang) {
          // Hàng sai không vào tồn, không công nợ: chỉ cập nhật số liệu ghi nhận
          await tx.chiTietPhieuNhan.update({
            where: { id: ct.id },
            data: {
              sl_thuc_nhan: sua.slThucNhan,
              sl_loi: slLoiMoi,
              gia_nhap: BigInt(giaMoi),
              han_su_dung: hanSuDungMoi,
              phien_ban: { increment: 1 },
            },
          });
          continue;
        }

        const slNhapKhoCu = Number(ct.sl_thuc_nhan);
        const chenhLech = Number((slNhapKhoMoi - slNhapKhoCu).toFixed(3));
        let loHangId = ct.lo_hang_id;

        if (loHangId) {
          const rows = await tx.$queryRaw<{ so_luong_ton: any }[]>`
            SELECT so_luong_ton FROM lo_hang WHERE id = ${loHangId}::uuid FOR UPDATE`;
          const tonHienTai = Number(rows[0]?.so_luong_ton ?? 0);
          const tonSau = Number((tonHienTai + chenhLech).toFixed(3));
          if (tonSau < 0) {
            throw new ConflictException({
              maLoi: 'KHONG_DU_TON',
              thongDiep: `Lô hàng đã bán/xuất bớt, không đủ tồn để giảm ${Math.abs(chenhLech)} (tồn hiện tại ${tonHienTai})`,
            });
          }
          await tx.loHang.update({
            where: { id: loHangId },
            data: {
              so_luong_ton: tonSau,
              gia_von: BigInt(giaMoi),
              ...(sua.maLo && sua.maLo.trim() ? { ma_lo: sua.maLo.trim() } : {}),
              ...(sua.hanSuDung !== undefined ? { han_su_dung: hanSuDungMoi } : {}),
              phien_ban: { increment: 1 },
            },
          });
          if (chenhLech !== 0) {
            await tx.bienDongTon.create({
              data: {
                chi_nhanh_id: chiNhanh,
                lo_hang_id: loHangId,
                hang_hoa_id: ct.hang_hoa_id,
                loai: LoaiBienDongTon.DIEU_CHINH,
                so_luong: chenhLech,
                ton_sau: tonSau,
                chung_tu_loai: 'DOI_SOAT_PHIEU_NHAN',
                chung_tu_id: phieu.id,
                tao_boi: creatorName,
              },
            });
          }
        } else if (slNhapKhoMoi > 0) {
          const maLo =
            (sua.maLo || '').trim() ||
            `LO-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 100)}`;
          const loHang = await this.khoService.nhapKhoLo(tx, chiNhanh, {
            hangHoaId: ct.hang_hoa_id,
            maLo,
            soLuongNhap: slNhapKhoMoi,
            hanSuDung: hanSuDungMoi,
            mucCanhBao1: 7,
            mucCanhBao2: 30,
            giaVon: BigInt(giaMoi),
            chungTuLoai: 'DOI_SOAT_PHIEU_NHAN',
            chungTuId: phieu.id,
            creatorName,
          });
          loHangId = loHang.id;
        }

        const slDat = Number(ct.sl_dat);
        const slThieuMoi =
          slDat > 0 ? Math.max(0, Number((slDat - slNhapKhoMoi).toFixed(3))) : 0;

        await tx.chiTietPhieuNhan.update({
          where: { id: ct.id },
          data: {
            lo_hang_id: loHangId,
            sl_thuc_nhan: slNhapKhoMoi,
            sl_loi: slLoiMoi,
            sl_thieu: slThieuMoi,
            loai_loi: slLoiMoi > 0 ? sua.loaiLoi || ct.loai_loi || 'LOI' : null,
            gia_nhap: BigInt(giaMoi),
            han_su_dung: hanSuDungMoi,
            phien_ban: { increment: 1 },
          },
        });
      }

      // Đọc lại chi tiết sau khi sửa
      const chiTietMoi = await tx.chiTietPhieuNhan.findMany({
        where: { phieu_id: phieu.id },
      });

      // Công nợ đúng = Σ (SL đạt chuẩn nhập kho × đơn giá) của các dòng không sai hàng
      const tongCongNoMoi = chiTietMoi.reduce(
        (s, c) =>
          c.la_sai_hang
            ? s
            : s + BigInt(Math.round(Number(c.sl_thuc_nhan) * Number(c.gia_nhap))),
        BigInt(0),
      );
      const butToanCu = await tx.congNoNCC.findMany({
        where: { phieu_nhan_id: phieu.id, phieu_tra_id: null },
      });
      const congNoCu = butToanCu.reduce(
        (s, b) => (b.loai === LoaiCongNoNCC.GHI_NO ? s + b.so_tien : s - b.so_tien),
        BigInt(0),
      );
      const chenhLechCongNo = tongCongNoMoi - congNoCu;
      if (chenhLechCongNo !== BigInt(0)) {
        await tx.congNoNCC.create({
          data: {
            chi_nhanh_id: chiNhanh,
            ncc_id: phieu.ncc_id,
            phieu_nhan_id: phieu.id,
            loai: chenhLechCongNo > BigInt(0) ? LoaiCongNoNCC.GHI_NO : LoaiCongNoNCC.GHI_GIAM,
            so_tien: chenhLechCongNo > BigInt(0) ? chenhLechCongNo : -chenhLechCongNo,
            tao_boi: creatorName,
          },
        });
      }

      // Tính lại kết quả phiếu
      const coThieu = chiTietMoi.some((c) => !c.la_sai_hang && Number(c.sl_thieu) > 0);
      const coHong = chiTietMoi.some(
        (c) => !c.la_sai_hang && Number(c.sl_loi) > 0 && c.loai_loi === 'HONG',
      );
      const coLoi = chiTietMoi.some(
        (c) => !c.la_sai_hang && Number(c.sl_loi) > 0 && c.loai_loi !== 'HONG',
      );
      const coSaiHang = chiTietMoi.some((c) => c.la_sai_hang);
      let ketQua: KetQuaNhanHang = KetQuaNhanHang.DU;
      if (coSaiHang && !coThieu && !coHong && !coLoi) ketQua = KetQuaNhanHang.SAI_HANG;
      else if (coThieu && (coHong || coLoi)) ketQua = KetQuaNhanHang.THIEU_VA_LOI;
      else if (coThieu) ketQua = KetQuaNhanHang.THIEU;
      else if (coHong || coLoi) ketQua = KetQuaNhanHang.LOI;

      const doiSoatLuc = new Date();
      await tx.phieuNhanHang.update({
        where: { id: phieu.id },
        data: { ket_qua: ketQua, da_doi_soat: true, doi_soat_luc: doiSoatLuc },
      });

      // Tính lại trạng thái đơn đặt hàng theo tổng SL đạt chuẩn đã nhận qua mọi phiếu
      let trangThaiDonHang: TrangThaiDonHang | undefined;
      if (phieu.don_dat_hang_id) {
        const don = await tx.donDatHang.findUnique({
          where: { id: phieu.don_dat_hang_id },
          include: {
            chi_tiet_don_dats: true,
            phieu_nhan_hangs: { include: { chi_tiet_phieu_nhans: true } },
          },
        });
        if (don && don.trang_thai !== TrangThaiDonHang.DA_HUY) {
          const daNhan = new Map<string, number>();
          let donCoHong = false;
          let donCoLoi = false;
          for (const p of don.phieu_nhan_hangs) {
            for (const c of p.chi_tiet_phieu_nhans) {
              if (c.la_sai_hang) continue;
              daNhan.set(c.hang_hoa_id, (daNhan.get(c.hang_hoa_id) || 0) + Number(c.sl_thuc_nhan));
              if (Number(c.sl_loi) > 0) {
                if (c.loai_loi === 'HONG') donCoHong = true;
                else donCoLoi = true;
              }
            }
          }
          const conThieu = don.chi_tiet_don_dats.some(
            (d) => (daNhan.get(d.hang_hoa_id) || 0) < Number(d.sl_dat),
          );
          trangThaiDonHang = conThieu
            ? TrangThaiDonHang.THIEU
            : donCoHong
            ? TrangThaiDonHang.HONG
            : donCoLoi
            ? TrangThaiDonHang.LOI
            : TrangThaiDonHang.DU;
          await tx.donDatHang.update({
            where: { id: don.id },
            data: { trang_thai: trangThaiDonHang },
          });
        }
      }

      return {
        phieuNhanId: phieu.id,
        maPhieu: phieu.ma_phieu,
        ketQua,
        daDoiSoat: true,
        doiSoatLuc,
        trangThaiDonHang,
        tongCongNo: Number(tongCongNoMoi),
        chenhLechCongNo: Number(chenhLechCongNo),
      };
    });
  }

  // ============================================================================
  // 5. TRẢ HÀNG NHÀ CUNG CẤP (FR-MH-06)
  // ============================================================================
  /**
   * Lập phiếu trả hàng NCC (FR-MH-06):
   * - Hàng chưa vào tồn (lỗi lúc nhận, SAI_HANG - không có loHangId): không trừ kho.
   * - Hàng đã vào tồn (có loHangId): gọi KhoService.truKhoLoCuThe để trừ lô & ghi bien_dong_ton TRA_NCC.
   * - Hỗ trợ duyệt ngay (xacNhanNgay = true, mặc định) hoặc lập CHO_DUYET rồi gọi xacNhanPhieuTraHang.
   */
  async taoPhieuTraHang(
    chiNhanhId: string,
    creatorName: string,
    dto: TaoPhieuTraHangDto,
  ) {
    const phieuNhan = await this.prisma.phieuNhanHang.findUnique({
      where: { id: dto.phieuNhanId },
    });
    if (!phieuNhan) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Phiếu nhận hàng tham chiếu không tồn tại',
      });
    }

    const danhSachDong = dto.chiTietList || dto.dong || [];
    if (danhSachDong.length === 0) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Chi tiết trả hàng không được rỗng',
      });
    }

    const xacNhanNgay = dto.xacNhanNgay ?? true;
    const maPhieu = `PTH-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(
      1000 + Math.random() * 9000,
    )}`;

    return this.prisma.$transaction(async (tx) => {
      const phieuTra = await tx.phieuTraHang.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_phieu: maPhieu,
          phieu_nhan_id: dto.phieuNhanId,
          ly_do: dto.lyDo,
          trang_thai: xacNhanNgay
            ? TrangThaiPhieu.HOAN_TAT
            : TrangThaiPhieu.CHO_DUYET,
          tao_boi: creatorName,
        },
      });

      let tongTienTra = BigInt(0);

      for (const ct of danhSachDong) {
        const lyDoTra: LyDoTraHang =
          ct.lyDo || ct.lyDoTra || LyDoTraHang.LOI;

        await tx.chiTietPhieuTra.create({
          data: {
            phieu_id: phieuTra.id,
            lo_hang_id: ct.loHangId || null,
            hang_hoa_id: ct.hangHoaId,
            so_luong: ct.soLuong,
            ly_do_tra: lyDoTra,
            tao_boi: creatorName,
          },
        });

        // Nếu hàng đã vào tồn (có loHangId) và xác nhận ngay thì trừ lô qua KhoService & tính giảm công nợ
        if (xacNhanNgay && ct.loHangId) {
          const ketQuaTru = await this.khoService.truKhoLoCuThe(
            tx,
            chiNhanhId,
            {
              loHangId: ct.loHangId,
              hangHoaId: ct.hangHoaId,
              soLuongTru: ct.soLuong,
              loaiBienDong: LoaiBienDongTon.TRA_NCC,
              chungTuLoai: 'PHIEU_TRA_HANG',
              chungTuId: phieuTra.id,
              creatorName,
            },
          );

          const donGiaTra =
            ct.donGia !== undefined
              ? BigInt(Math.round(ct.donGia))
              : ketQuaTru.giaVon;
          tongTienTra += BigInt(
            Math.round(Number(donGiaTra) * ct.soLuong),
          );
        }
      }

      if (xacNhanNgay && tongTienTra > BigInt(0)) {
        await tx.congNoNCC.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            ncc_id: phieuNhan.ncc_id,
            phieu_tra_id: phieuTra.id,
            loai: LoaiCongNoNCC.GHI_GIAM,
            so_tien: tongTienTra,
            tao_boi: creatorName,
          },
        });
      }

      return {
        ...phieuTra,
        tongTienTra: Number(tongTienTra),
      };
    });
  }

  /**
   * Xác nhận phiếu trả hàng đang ở trạng thái CHO_DUYET (FR-MH-06: POST /phieu-tra-hang/:id/xac-nhan)
   */
  async xacNhanPhieuTraHang(
    chiNhanhId: string,
    phieuTraId: string,
    creatorName: string,
  ) {
    const phieuTra = await this.prisma.phieuTraHang.findUnique({
      where: { id: phieuTraId },
      include: {
        phieu_nhan: true,
        chi_tiet_phieu_tras: true,
      },
    });

    if (!phieuTra) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Phiếu trả hàng không tồn tại',
      });
    }

    if (phieuTra.trang_thai === TrangThaiPhieu.HOAN_TAT) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: 'Phiếu trả hàng này đã được xác nhận hoàn tất trước đó',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      let tongTienTra = BigInt(0);

      for (const ct of phieuTra.chi_tiet_phieu_tras) {
        if (ct.lo_hang_id) {
          const ketQuaTru = await this.khoService.truKhoLoCuThe(
            tx,
            chiNhanhId,
            {
              loHangId: ct.lo_hang_id,
              hangHoaId: ct.hang_hoa_id,
              soLuongTru: Number(ct.so_luong),
              loaiBienDong: LoaiBienDongTon.TRA_NCC,
              chungTuLoai: 'PHIEU_TRA_HANG',
              chungTuId: phieuTra.id,
              creatorName,
            },
          );
          tongTienTra += BigInt(
            Math.round(Number(ketQuaTru.giaVon) * Number(ct.so_luong)),
          );
        }
      }

      const updated = await tx.phieuTraHang.update({
        where: { id: phieuTraId },
        data: { trang_thai: TrangThaiPhieu.HOAN_TAT },
      });

      if (tongTienTra > BigInt(0)) {
        await tx.congNoNCC.create({
          data: {
            chi_nhanh_id: chiNhanhId,
            ncc_id: phieuTra.phieu_nhan.ncc_id,
            phieu_tra_id: phieuTra.id,
            loai: LoaiCongNoNCC.GHI_GIAM,
            so_tien: tongTienTra,
            tao_boi: creatorName,
          },
        });
      }

      return {
        ...updated,
        tongTienTra: Number(tongTienTra),
      };
    });
  }

  // ============================================================================
  // 6. CÔNG NỢ NHÀ CUNG CẤP (FR-MH-08)
  // ============================================================================
  async laySoCongNo(chiNhanhId: string, nccId?: string) {
    const where: any = { chi_nhanh_id: chiNhanhId };
    if (nccId) where.ncc_id = nccId;

    const danhSach = await this.prisma.congNoNCC.findMany({
      where,
      include: {
        ncc: { select: { id: true, ma_ncc: true, ten_ncc: true } },
      },
      orderBy: { id: 'desc' },
      take: 100,
    });

    // Tổng phải tính trên toàn bộ sổ (không chỉ 100 dòng gần nhất)
    const tatCa = await this.prisma.congNoNCC.findMany({
      where,
      select: { loai: true, so_tien: true, phieu_nhan_id: true, phieu_tra_id: true },
    });
    const t = this.phanLoaiButToanCongNo(tatCa);

    return {
      duNoHienTai: Number(t.duNo),
      // Giữ tương thích: tongGhiNo/tongGhiGiam là tổng thô theo loại bút toán
      tongGhiNo: Number(t.ghiNo),
      tongGhiGiam: Number(t.dieuChinhGiam + t.traHang + t.daThanhToan),
      tongPhaiTra: Number(t.phaiTra),
      tongTraHang: Number(t.traHang),
      tongDieuChinhGiam: Number(t.dieuChinhGiam),
      tongDaThanhToan: Number(t.daThanhToan),
      lichSu: danhSach.map((cn) => ({
        ...cn,
        id: cn.id.toString(),
        so_tien: Number(cn.so_tien),
        phanLoai:
          cn.loai === LoaiCongNoNCC.GHI_NO
            ? 'TIEN_HANG'
            : cn.phieu_tra_id
            ? 'TRA_HANG'
            : cn.phieu_nhan_id
            ? 'DIEU_CHINH_DOI_SOAT'
            : 'THANH_TOAN',
      })),
    };
  }

  /**
   * Tổng hợp công nợ theo từng Nhà cung cấp (FR-MH-08: GET /cong-no-ncc/tong-hop)
   */
  async layTongHopCongNo(chiNhanhId: string) {
    const nccs = await this.prisma.nhaCungCap.findMany({
      where: { chi_nhanh_id: chiNhanhId },
      include: { cong_no_nccs: true },
      orderBy: { ten_ncc: 'asc' },
    });

    let tongDuNoToanCuaHang = BigInt(0);
    const danhSachNcc = nccs.map((ncc) => {
      const t = this.phanLoaiButToanCongNo(ncc.cong_no_nccs);
      tongDuNoToanCuaHang += t.duNo;

      return {
        nccId: ncc.id,
        maNcc: ncc.ma_ncc,
        tenNcc: ncc.ten_ncc,
        dieuKhoanTt: ncc.dieu_khoan_tt,
        // Phải trả = tiền hàng đạt chuẩn thực nhập kho (đã trừ điều chỉnh đối soát & phiếu trả hàng)
        tongGhiNo: Number(t.phaiTra),
        // Đã thanh toán = chỉ các khoản trả tiền thực tế cho NCC
        tongGhiGiam: Number(t.daThanhToan),
        tongTraHang: Number(t.traHang),
        duNoHienTai: Number(t.duNo),
      };
    });

    return {
      tongDuNoToanCuaHang: Number(tongDuNoToanCuaHang),
      danhSachNcc,
    };
  }

  /**
   * Phân loại bút toán công nợ NCC:
   * - GHI_NO: tiền hàng đạt chuẩn nhập kho (hoặc điều chỉnh tăng khi đối soát)
   * - GHI_GIAM có phieu_nhan_id / phieu_tra_id: điều chỉnh giảm tiền hàng (đối soát / trả hàng) — KHÔNG phải thanh toán
   * - GHI_GIAM không gắn chứng từ: thanh toán thực tế
   */
  private phanLoaiButToanCongNo(
    butToans: { loai: LoaiCongNoNCC; so_tien: bigint; phieu_nhan_id: string | null; phieu_tra_id: string | null }[],
  ) {
    let ghiNo = BigInt(0);
    let dieuChinhGiam = BigInt(0);
    let traHang = BigInt(0);
    let daThanhToan = BigInt(0);
    for (const cn of butToans) {
      if (cn.loai === LoaiCongNoNCC.GHI_NO) ghiNo += cn.so_tien;
      else if (cn.phieu_tra_id) traHang += cn.so_tien;
      else if (cn.phieu_nhan_id) dieuChinhGiam += cn.so_tien;
      else daThanhToan += cn.so_tien;
    }
    const phaiTra = ghiNo - dieuChinhGiam - traHang;
    return { ghiNo, dieuChinhGiam, traHang, daThanhToan, phaiTra, duNo: phaiTra - daThanhToan };
  }

  async thanhToanCongNo(
    chiNhanhId: string,
    creatorName: string,
    dto: GhiGiamCongNoDto,
  ) {
    const ncc = await this.prisma.nhaCungCap.findUnique({ where: { id: dto.nccId } });
    if (!ncc) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Nhà cung cấp không tồn tại',
      });
    }

    const record = await this.prisma.congNoNCC.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ncc_id: dto.nccId,
        loai: LoaiCongNoNCC.GHI_GIAM,
        so_tien: BigInt(Math.round(dto.soTien)),
        tao_boi: creatorName,
      },
    });

    return {
      id: record.id.toString(),
      nccId: dto.nccId,
      soTienDaThanhToan: dto.soTien,
      thongDiep: 'Ghi giảm công nợ thành công',
    };
  }
}
