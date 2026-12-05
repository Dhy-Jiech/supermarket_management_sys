import {
  Injectable,
  Optional,
  ConflictException,
  NotFoundException,
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { KhoService } from '../kho/kho.service';
import { AiDeXuatNhapService } from './ai-de-xuat-nhap.service';
import { tinhDeXuatNhapChoSanPham } from './de-xuat-nhap.engine';
import type {
  DeXuatDatHangItem,
  KetQuaPhanTichDeXuatAi,
} from '@sieuthi/shared';
import {
  khoiPhucBanGhi,
  xoaMemBanGhi,
  xoaVinhVienBanGhi,
} from '../../common/utils/xoa-mem.util';
import { sinhMaTuDong } from '../../common/utils/sinh-ma.util';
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
  NhapGiaPhieuNhanDto,
} from './dto/mua-hang.dto';
import {
  TrangThaiDonHang,
  TrangThaiDonHangOnline,
  TrangThaiHoaDon,
  TrangThaiPhieuNhan,
  KetQuaNhanHang,
  LoaiBienDongTon,
  LoaiCongNoNCC,
  TrangThaiPhieu,
  TrangThaiLo,
  LoaiCanhBao,
  NhomThongBao,
  MucDoNghiemTrong,
  LyDoTraHang,
} from '@prisma/client';

@Injectable()
export class MuaHangService {
  private readonly aiDeXuatNhap: AiDeXuatNhapService;

  constructor(
    private prisma: PrismaService,
    private khoService: KhoService,
    @Optional() aiDeXuatNhap?: AiDeXuatNhapService,
  ) {
    this.aiDeXuatNhap = aiDeXuatNhap ?? new AiDeXuatNhapService();
  }

  // ============================================================================
  // 1. NHÀ CUNG CẤP & DANH SÁCH HÀNG CUNG CẤP (FR-MH-01 — CHỈ LIÊN KẾT 2 CHIỀU)
  // ============================================================================
  async layDanhSachNcc(chiNhanhId: string, chiLayDaXoa = false) {
    const nccs = await this.prisma.nhaCungCap.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        da_xoa_luc: chiLayDaXoa ? { not: null } : null,
        da_xoa_vinh_vien_luc: null,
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
                hinh_anh: true,
                nhom_hang: {
                  select: { ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
                },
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
          nha_cung_cap_id: x.nha_cung_cap_id,
          hang_hoa_id: x.hang_hoa_id,
          cap_nhat_luc: x.cap_nhat_luc,
        })),
        hangHoaCungCap: (ncc.ncc_hang_hoas || []).map((x) => ({
          hangHoaId: x.hang_hoa_id,
          maHang: x.hang_hoa?.ma_hang || '',
          tenHang: x.hang_hoa?.ten_hang || '',
          donViCoSo: x.hang_hoa?.don_vi_co_so || '',
          hinhAnh: x.hang_hoa?.hinh_anh ?? null,
          hinhAnhMacDinhNhom: x.hang_hoa?.nhom_hang?.hinh_anh_mac_dinh ?? null,
          maNhom: x.hang_hoa?.nhom_hang?.ma_nhom ?? null,
          tenNhom: x.hang_hoa?.nhom_hang?.ten_nhom ?? null,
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
    const maNccChuan =
      dto.maNcc && dto.maNcc.trim()
        ? dto.maNcc.trim()
        : await sinhMaTuDong(this.prisma.nhaCungCap, 'ma_ncc', 'NCC');

    const tonTai = await this.prisma.nhaCungCap.findFirst({
      where: {
        chi_nhanh_id: chiNhanhId,
        ma_ncc: maNccChuan,
        da_xoa_vinh_vien_luc: null,
      },
    });

    if (tonTai) {
      throw new ConflictException({
        maLoi: 'TRUNG_MA',
        thongDiep: `Mã nhà cung cấp '${maNccChuan}' đã tồn tại`,
      });
    }

    return this.prisma.nhaCungCap.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_ncc: maNccChuan,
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
   * Gán danh sách hàng hóa cung ứng của nhà cung cấp (FR-MH-01: PUT /nha-cung-cap/:id/hang-hoa)
   * Chỉ lưu quan hệ 2 chiều NCC <-> Hàng hóa, không lưu giá nhập cố định.
   */
  async ganHangHoaChoNcc(nccId: string, dto: GanHangHoaNccDto) {
    const ncc = await this.prisma.nhaCungCap.findUnique({ where: { id: nccId } });
    if (!ncc) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Nhà cung cấp không tồn tại',
      });
    }

    const rawIds =
      dto.danhSach && dto.danhSach.length > 0
        ? dto.danhSach.map((i) => i.hangHoaId)
        : dto.hangHoaIds || [];
    const uniqueHangHoaIds = Array.from(new Set(rawIds.filter(Boolean)));

    await this.prisma.$transaction(async (tx) => {
      await tx.nccHangHoa.deleteMany({ where: { nha_cung_cap_id: nccId } });
      if (uniqueHangHoaIds.length > 0) {
        await tx.nccHangHoa.createMany({
          data: uniqueHangHoaIds.map((hangHoaId) => ({
            nha_cung_cap_id: nccId,
            hang_hoa_id: hangHoaId,
          })),
          skipDuplicates: true,
        });
      }
    });

    return {
      nccId,
      soHangHoaCungCap: uniqueHangHoaIds.length,
      hangHoaIds: uniqueHangHoaIds,
      danhSach: uniqueHangHoaIds.map((hangHoaId) => ({ hangHoaId })),
      thongDiep: 'Cập nhật danh sách hàng cung ứng của nhà cung cấp thành công',
    };
  }

  /**
   * Tra cứu chiều 1: Lấy danh sách mặt hàng của 1 Nhà cung cấp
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
      }));
  }

  /**
   * Tra cứu chiều 2: Lấy danh sách Nhà cung cấp có cung ứng 1 Mặt hàng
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
      }));
  }

  // ============================================================================
  // 2. ĐỀ XUẤT MUA HÀNG (FR-MH-02, D10 + UOM + AI AGENT) & LỊCH SỬ MUA HÀNG (FR-MH-09)
  // ============================================================================
  /**
   * Deterministic Engine tính đề xuất đặt hàng theo:
   * - Tồn khả dụng (trừ lô hết hạn), tồn tối thiểu, số lượng cận hạn FEFO
   * - Hàng đang chờ về từ PO chưa nhận đủ (dangDatChuaNhan -> chống đặt trùng)
   * - Tốc độ bán 14 ngày & 7 ngày (POS + Đơn Online hoàn thành, quy đổi theo he_so_quy_doi)
   * - Quy tròn lên theo đơn vị nhập hàng mặc định của NCC (ưu tiên Thùng/Lốc)
   */
  async layDeXuatDatHang(
    chiNhanhId: string,
    soNgayDuTru = 7,
  ): Promise<DeXuatDatHangItem[]> {
    const now = Date.now();
    const moc14Ngay = new Date(now - 14 * 24 * 60 * 60 * 1000);
    const moc7Ngay = new Date(now - 7 * 24 * 60 * 60 * 1000);

    const [hangHoas, chiTietHoaDons, chiTietOnlines, donPoDangCho, lichSuNhans] =
      await Promise.all([
        this.prisma.hangHoa.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            trang_thai: 'DANG_BAN',
            da_xoa_luc: null,
            da_xoa_vinh_vien_luc: null,
          },
          include: {
            nhom_hang: {
              select: { ma_nhom: true, ten_nhom: true, hinh_anh_mac_dinh: true },
            },
            lo_hangs: {
              where: {
                so_luong_ton: { gt: 0 },
                trang_thai: { not: TrangThaiLo.HET_HAN },
              },
              select: {
                so_luong_ton: true,
                trang_thai: true,
                han_su_dung: true,
                ngay_nhap: true,
              },
            },
            don_vi_quy_dois: {
              where: { da_xoa_vinh_vien_luc: null },
              select: {
                id: true,
                ten_dv: true,
                he_so_quy_doi: true,
                la_co_so: true,
                gia_nhap: true,
              },
              orderBy: { he_so_quy_doi: 'desc' },
            },
          },
        }),
        this.prisma.chiTietHoaDon.findMany({
          where: {
            hoa_don: {
              chi_nhanh_id: chiNhanhId,
              trang_thai: TrangThaiHoaDon.DA_THANH_TOAN,
              thoi_gian: { gte: moc14Ngay },
            },
          },
          select: {
            hang_hoa_id: true,
            so_luong: true,
            don_vi: { select: { he_so_quy_doi: true } },
            hoa_don: { select: { thoi_gian: true } },
          },
        }),
        this.prisma.chiTietDonHangOnline.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            don_hang_online: {
              trang_thai: TrangThaiDonHangOnline.HOAN_THANH,
              hoa_don: { is: null },
              tao_luc: { gte: moc14Ngay },
            },
          },
          select: {
            hang_hoa_id: true,
            so_luong_quy_doi: true,
            don_hang_online: { select: { tao_luc: true } },
          },
        }),
        this.prisma.donDatHang.findMany({
          where: {
            chi_nhanh_id: chiNhanhId,
            trang_thai: {
              in: [
                TrangThaiDonHang.NHAP,
                TrangThaiDonHang.DA_GUI,
                TrangThaiDonHang.THIEU,
                TrangThaiDonHang.HONG,
                TrangThaiDonHang.LOI,
              ],
            },
          },
          select: {
            chi_tiet_don_dats: {
              select: { hang_hoa_id: true, sl_dat: true },
            },
            phieu_nhan_hangs: {
              select: {
                chi_tiet_phieu_nhans: {
                  select: { hang_hoa_id: true, sl_thuc_nhan: true },
                },
              },
            },
          },
        }),
        this.prisma.chiTietPhieuNhan.findMany({
          where: {
            phieu: { chi_nhanh_id: chiNhanhId },
          },
          select: {
            hang_hoa_id: true,
            gia_nhap: true,
            phieu: {
              select: {
                ngay_nhan: true,
                don_dat_hang: { select: { gui_luc: true } },
              },
            },
          },
          orderBy: { tao_luc: 'desc' },
          take: 500,
        }),
      ]);

    // 1. Tổng hợp tốc độ bán 14 ngày & 7 ngày (quy đổi ĐVT cơ sở)
    const ban14Map = new Map<string, number>();
    const ban7Map = new Map<string, number>();
    for (const ct of chiTietHoaDons) {
      const slCoSo =
        Number(ct.so_luong) * Number(ct.don_vi?.he_so_quy_doi ?? 1);
      ban14Map.set(
        ct.hang_hoa_id,
        (ban14Map.get(ct.hang_hoa_id) ?? 0) + slCoSo,
      );
      if (ct.hoa_don.thoi_gian >= moc7Ngay) {
        ban7Map.set(
          ct.hang_hoa_id,
          (ban7Map.get(ct.hang_hoa_id) ?? 0) + slCoSo,
        );
      }
    }
    for (const ct of chiTietOnlines) {
      const slCoSo = Number(ct.so_luong_quy_doi || 0);
      ban14Map.set(
        ct.hang_hoa_id,
        (ban14Map.get(ct.hang_hoa_id) ?? 0) + slCoSo,
      );
      if (ct.don_hang_online.tao_luc >= moc7Ngay) {
        ban7Map.set(
          ct.hang_hoa_id,
          (ban7Map.get(ct.hang_hoa_id) ?? 0) + slCoSo,
        );
      }
    }

    // 2. Tổng hợp số lượng đang đặt chưa nhận từ các PO chưa hoàn tất (tránh đặt trùng)
    const dangDatMap = new Map<string, number>();
    for (const po of donPoDangCho) {
      const daNhanTheoHang = new Map<string, number>();
      for (const pn of po.phieu_nhan_hangs) {
        for (const ctn of pn.chi_tiet_phieu_nhans) {
          daNhanTheoHang.set(
            ctn.hang_hoa_id,
            (daNhanTheoHang.get(ctn.hang_hoa_id) ?? 0) +
            Number(ctn.sl_thuc_nhan),
          );
        }
      }
      for (const ctd of po.chi_tiet_don_dats) {
        const slConLai = Math.max(
          0,
          Number(ctd.sl_dat) - (daNhanTheoHang.get(ctd.hang_hoa_id) ?? 0),
        );
        if (slConLai > 0) {
          dangDatMap.set(
            ctd.hang_hoa_id,
            (dangDatMap.get(ctd.hang_hoa_id) ?? 0) + slConLai,
          );
        }
      }
    }

    // 3. Tổng hợp giá nhập gần nhất & thời gian giao hàng TB theo sản phẩm
    const giaNhapGanNhatMap = new Map<string, number>();
    const leadTimeMap = new Map<string, { tongNgay: number; soLan: number }>();
    for (const ct of lichSuNhans) {
      const gia = Number(ct.gia_nhap ?? 0);
      if (gia > 0 && !giaNhapGanNhatMap.has(ct.hang_hoa_id)) {
        giaNhapGanNhatMap.set(ct.hang_hoa_id, gia);
      }
      const guiLuc = ct.phieu.don_dat_hang?.gui_luc;
      const ngayNhan = ct.phieu.ngay_nhan;
      if (guiLuc && ngayNhan) {
        const cur = leadTimeMap.get(ct.hang_hoa_id) ?? {
          tongNgay: 0,
          soLan: 0,
        };
        if (cur.soLan < 5) {
          const soNgay = Math.max(
            0,
            (ngayNhan.getTime() - guiLuc.getTime()) / (1000 * 60 * 60 * 24),
          );
          cur.tongNgay += soNgay;
          cur.soLan += 1;
          leadTimeMap.set(ct.hang_hoa_id, cur);
        }
      }
    }

    // 4. Tính đề xuất chuẩn theo Deterministic Engine
    const deXuatList: DeXuatDatHangItem[] = [];
    for (const h of hangHoas) {
      const tonHienTai = h.lo_hangs.reduce(
        (acc, l) => acc + Number(l.so_luong_ton),
        0,
      );
      const soLuongCanDate = h.lo_hangs
        .filter(
          (l) =>
            l.trang_thai === TrangThaiLo.CAN_DATE_1 ||
            l.trang_thai === TrangThaiLo.CAN_DATE_2,
        )
        .reduce((acc, l) => acc + Number(l.so_luong_ton), 0);

      const lt = leadTimeMap.get(h.id);
      const thoiGianGiaoNgay =
        lt && lt.soLan > 0 ? lt.tongNgay / lt.soLan : 0;

      const uomCoSo = h.don_vi_quy_dois.find((u) => u.la_co_so);
      const donGiaUocTinh =
        giaNhapGanNhatMap.get(h.id) ?? Number(uomCoSo?.gia_nhap ?? 0);

      const danhSachUom = h.don_vi_quy_dois.map((u) => ({
        id: u.id,
        tenDv: u.ten_dv,
        heSoQuyDoi: Number(u.he_so_quy_doi),
        laCoSo: u.la_co_so,
        giaNhap: Number(u.gia_nhap ?? 0),
      }));

      const loHangList = h.lo_hangs.map((l) => ({
        soLuongTon: Number(l.so_luong_ton),
        hanSuDung: l.han_su_dung,
        ngayNhap: l.ngay_nhap,
        trangThai: l.trang_thai,
      }));

      const item = tinhDeXuatNhapChoSanPham({
        hangHoaId: h.id,
        maHang: h.ma_hang,
        tenHang: h.ten_hang,
        hinhAnh: h.hinh_anh ?? null,
        hinhAnhMacDinhNhom: h.nhom_hang?.hinh_anh_mac_dinh ?? null,
        maNhom: h.nhom_hang?.ma_nhom ?? null,
        tenNhom: h.nhom_hang?.ten_nhom ?? null,
        donViCoSo: h.don_vi_co_so,
        tonHienTai,
        tonToiThieu: Number(h.ton_toi_thieu),
        dangDatChuaNhan: dangDatMap.get(h.id) ?? 0,
        soLuongCanDate,
        tongBan14Ngay: ban14Map.get(h.id) ?? 0,
        tongBan7Ngay: ban7Map.get(h.id) ?? 0,
        thoiGianGiaoNgay,
        donGiaUocTinh,
        soNgayDuTru,
        danhSachUom,
        loHangList,
      });

      if (item) {
        deXuatList.push(item);
      }
    }

    // Sắp xếp ưu tiên: KHAN_CAP -> NEN_NHAP -> THEO_DOI, sau đó theo số ngày tồn còn lại tăng dần
    const thuTuUuTien: Record<string, number> = {
      KHAN_CAP: 1,
      NEN_NHAP: 2,
      THEO_DOI: 3,
    };
    deXuatList.sort((a, b) => {
      const pDiff =
        (thuTuUuTien[a.mucDoUuTien] ?? 9) - (thuTuUuTien[b.mucDoUuTien] ?? 9);
      if (pDiff !== 0) return pDiff;
      const dA = a.soNgayTonConLai ?? 9999;
      const dB = b.soNgayTonConLai ?? 9999;
      if (dA !== dB) return dA - dB;
      return b.tocDoBanNgay - a.tocDoBanNgay;
    });

    return deXuatList;
  }

  /**
   * AI Purchasing Decision Agent (Groq/OpenAI) phân tích sâu danh sách đề xuất
   * với fallback an toàn sang Deterministic Engine.
   */
  async phanTichDeXuatDatHangBangAi(
    chiNhanhId: string,
    soNgayDuTru = 7,
    tuyChon?: {
      ghiChuQuanLy?: string;
      khuVuc?: string;
      batTraCuuBenNgoai?: boolean;
    },
  ): Promise<KetQuaPhanTichDeXuatAi> {
    const danhSachNen = await this.layDeXuatDatHang(chiNhanhId, soNgayDuTru);
    return this.aiDeXuatNhap.phanTichDeXuat(danhSachNen, soNgayDuTru, tuyChon);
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
        hangHoa: ct.hang_hoa
          ? {
              ...ct.hang_hoa,
              hinhAnh: ct.hang_hoa.hinh_anh ?? null,
              hinhAnhMacDinhNhom: ct.hang_hoa.nhom_hang?.hinh_anh_mac_dinh ?? null,
              maNhom: ct.hang_hoa.nhom_hang?.ma_nhom ?? null,
              tenNhom: ct.hang_hoa.nhom_hang?.ten_nhom ?? null,
            }
          : null,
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
                hinh_anh: true,
                nhom_hang: {
                  select: {
                    ma_nhom: true,
                    ten_nhom: true,
                    hinh_anh_mac_dinh: true,
                    bat_buoc_lo: true,
                    bat_buoc_han_dung: true,
                  },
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
                hinh_anh: true,
                nhom_hang: {
                  select: {
                    ma_nhom: true,
                    ten_nhom: true,
                    hinh_anh_mac_dinh: true,
                    bat_buoc_lo: true,
                    bat_buoc_han_dung: true,
                  },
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
          hinhAnh: c.hang_hoa?.hinh_anh ?? null,
          hinhAnhMacDinhNhom: c.hang_hoa?.nhom_hang?.hinh_anh_mac_dinh ?? null,
          maNhom: c.hang_hoa?.nhom_hang?.ma_nhom ?? null,
          tenNhom: c.hang_hoa?.nhom_hang?.ten_nhom ?? null,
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

    // Không lưu giá nhập ở bước tạo PO; giá nhập thực tế sẽ do Quản lý nhập sau khi xác nhận hàng thiếu/lỗi
    const dongChuan = dto.chiTietList.map((ct) => {
      const dv = ct.donViId ? donViMap.get(ct.donViId) : undefined;
      const heSo = dv && dv.hang_hoa_id === ct.hangHoaId ? Number(dv.he_so_quy_doi) : 1;
      const slDatCoSo = Number((ct.slDat * heSo).toFixed(3));
      return { ...ct, slDat: slDatCoSo, donGiaDuKien: 0 };
    });

    return this.prisma.$transaction(async (tx) => {
      const don = await tx.donDatHang.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_don: maDon,
          ncc_id: dto.nccId,
          nguoi_lap_id: nguoiLapId,
          tong_tien: BigInt(0),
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
            don_gia_du_kien: BigInt(0),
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
      if (dto.chiTietList && dto.chiTietList.length > 0) {
        const donViIds = dto.chiTietList
          .map((c) => c.donViId)
          .filter((dvId): dvId is string => Boolean(dvId));
        const donViList =
          donViIds.length > 0
            ? await tx.donViQuyDoi.findMany({ where: { id: { in: donViIds } } })
            : [];
        const donViMap = new Map(donViList.map((d) => [d.id, d]));

        await tx.chiTietDonDat.deleteMany({ where: { don_id: id } });

        for (const ct of dto.chiTietList) {
          const dv = ct.donViId ? donViMap.get(ct.donViId) : undefined;
          const heSo = dv && dv.hang_hoa_id === ct.hangHoaId ? Number(dv.he_so_quy_doi) : 1;
          const slDatCoSo = Number((ct.slDat * heSo).toFixed(3));
          await tx.chiTietDonDat.create({
            data: {
              don_id: id,
              hang_hoa_id: ct.hangHoaId,
              sl_dat: slDatCoSo,
              sl_de_xuat: ct.slDeXuat ?? 0,
              don_gia_du_kien: BigInt(0),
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
          tong_tien: BigInt(0),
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

    const textTemplateZalo = `Kính gửi NCC ${don.ncc.ten_ncc},\nSiêu thị Mini gửi đơn đặt hàng mã: ${don.ma_don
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
    trangThai?: TrangThaiPhieuNhan,
  ) {
    const phieus = await this.prisma.phieuNhanHang.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        ...(donDatHangId ? { don_dat_hang_id: donDatHangId } : {}),
        ...(nccId ? { ncc_id: nccId } : {}),
        ...(trangThai ? { trang_thai: trangThai } : {}),
      },
      include: {
        ncc: { select: { id: true, ma_ncc: true, ten_ncc: true } },
        don_dat_hang: { select: { id: true, ma_don: true, trang_thai: true } },
        nguoi_nhan: { select: { id: true, ho_ten: true } },
        nguoi_nhap_gia: { select: { id: true, ho_ten: true } },
        chi_tiet_phieu_nhans: {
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
                don_vi_quy_dois: {
                  where: { da_xoa_vinh_vien_luc: null },
                  select: {
                    id: true,
                    ma_dv: true,
                    ten_dv: true,
                    he_so_quy_doi: true,
                    la_co_so: true,
                  },
                  orderBy: [{ la_co_so: 'desc' }, { he_so_quy_doi: 'asc' }],
                },
              },
            },
            lo_hang: { select: { id: true, ma_lo: true, han_su_dung: true, so_luong_ton: true } },
          },
        },
        phieu_tra_hangs: {
          where: { trang_thai: { not: TrangThaiPhieu.DA_HUY } },
          include: { chi_tiet_phieu_tras: true },
        },
      },
      orderBy: { ngay_nhan: 'desc' },
      take: 100,
    });

    return phieus.map((p) => {
      // Tổng hợp số lượng đã trả trước đó theo (lo_hang_id || hang_hoa_id)
      const slDaTraMap = new Map<string, number>();
      for (const pth of p.phieu_tra_hangs || []) {
        for (const ctt of pth.chi_tiet_phieu_tras || []) {
          const key = ctt.lo_hang_id ? `lo:${ctt.lo_hang_id}` : `hh:${ctt.hang_hoa_id}`;
          slDaTraMap.set(key, Number(((slDaTraMap.get(key) || 0) + Number(ctt.so_luong)).toFixed(3)));
        }
      }

      return {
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
        trangThai: p.trang_thai,
        daDoiSoat: Boolean(p.da_doi_soat),
        doiSoatLuc: p.doi_soat_luc || null,
        nguoiNhapGia: p.nguoi_nhap_gia?.ho_ten || null,
        nhapGiaLuc: p.nhap_gia_luc || null,
        tongTienNhap: p.chi_tiet_phieu_nhans
          .filter((c) => !c.la_sai_hang)
          .reduce((sum, c) => sum + Math.round(Number(c.sl_thuc_nhan) * Number(c.gia_nhap)), 0),
        chiTietList: p.chi_tiet_phieu_nhans.map((c) => {
          const slThucNhan = Number(c.sl_thuc_nhan);
          const key = c.lo_hang_id ? `lo:${c.lo_hang_id}` : `hh:${c.hang_hoa_id}`;
          const slDaTra = slDaTraMap.get(key) || 0;
          const tonLoHienTai = c.lo_hang ? Number(c.lo_hang.so_luong_ton) : null;
          const conTheoPhieu = Math.max(0, Number((slThucNhan - slDaTra).toFixed(3)));
          const slConCoTheTra =
            tonLoHienTai !== null
              ? Math.max(0, Number(Math.min(conTheoPhieu, tonLoHienTai).toFixed(3)))
              : conTheoPhieu;

          return {
            id: c.id,
            hangHoaId: c.hang_hoa_id,
            maHang: c.hang_hoa?.ma_hang || '',
            tenHang: c.hang_hoa?.ten_hang || '',
            hinhAnh: c.hang_hoa?.hinh_anh ?? null,
            hinhAnhMacDinhNhom: c.hang_hoa?.nhom_hang?.hinh_anh_mac_dinh ?? null,
            maNhom: c.hang_hoa?.nhom_hang?.ma_nhom ?? null,
            tenNhom: c.hang_hoa?.nhom_hang?.ten_nhom ?? null,
            donViCoSo: c.hang_hoa?.don_vi_co_so || '',
            donViQuyDoi: (c.hang_hoa?.don_vi_quy_dois || []).map((dv) => ({
              id: dv.id,
              maDV: dv.ma_dv,
              tenDV: dv.ten_dv,
              heSoQuyDoi: Number(dv.he_so_quy_doi),
              laCoSo: dv.la_co_so,
            })),
            loHangId: c.lo_hang_id,
            maLo: c.lo_hang?.ma_lo || null,
            slDat: Number(c.sl_dat),
            slTongGiao: slThucNhan + Number(c.sl_loi),
            slThucNhan,
            slDaTra,
            tonLoHienTai,
            slConCoTheTra,
            slThieu: Number(c.sl_thieu),
            slLoi: Number(c.sl_loi),
            loaiLoi: c.loai_loi,
            laSaiHang: c.la_sai_hang,
            hanSuDung: c.han_su_dung,
            giaNhap: Number(c.gia_nhap),
            thanhTien: c.la_sai_hang
              ? 0
              : Math.round(slThucNhan * Number(c.gia_nhap)),
          };
        }),
      };
    });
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
        hinhAnh: c.hang_hoa?.hinh_anh ?? null,
        hinhAnhMacDinhNhom: c.hang_hoa?.nhom_hang?.hinh_anh_mac_dinh ?? null,
        maNhom: c.hang_hoa?.nhom_hang?.ma_nhom ?? null,
        tenNhom: c.hang_hoa?.nhom_hang?.ten_nhom ?? null,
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

    // Quy đổi số lượng về đơn vị cơ sở nếu có truyền donViId (không nhập giá ở bước kiểm đếm nhận hàng)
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
        }
      }
    }

    // Kiểm tra trước các dòng hàng: mặt hàng tồn tại, bắt buộc lô/hạn (422 THIEU_LO_HAN)
    const maLoTheoHangMap = new Map<string, Set<string>>();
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

        // Kiểm tra chống trùng mã lô trên cùng 1 sản phẩm khi tách nhiều lô trong cùng 1 phiếu nhận
        if (maLoInput) {
          const keyLo = maLoInput.toUpperCase();
          const setLo = maLoTheoHangMap.get(ct.hangHoaId) ?? new Set<string>();
          if (setLo.has(keyLo)) {
            throw new BadRequestException({
              maLoi: 'TRUNG_MA_LO_TRONG_PHIEU',
              thongDiep: `Mặt hàng '${hangHoa.ten_hang}' bị trùng mã lô '${maLoInput}' khi tách lô trong cùng phiếu nhận. Vui lòng đặt mã lô khác nhau cho từng lô.`,
            });
          }
          setLo.add(keyLo);
          maLoTheoHangMap.set(ct.hangHoaId, setLo);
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

      // 1. Tạo phiếu nhận hàng chuyển thẳng sang CHO_NHAP_GIA_NCC (bỏ bước xác nhận thiếu/lỗi trung gian)
      const doiSoatLuc = new Date();
      const phieu = await tx.phieuNhanHang.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_phieu: maPhieu,
          don_dat_hang_id: dto.donDatHangId,
          ncc_id: dto.nccId,
          nguoi_nhan_id: nguoiNhanId,
          ket_qua: KetQuaNhanHang.DU,
          trang_thai: TrangThaiPhieuNhan.CHO_NHAP_GIA_NCC,
          da_doi_soat: true,
          doi_soat_luc: doiSoatLuc,
          tao_boi: creatorName,
        },
      });

      // Chuẩn bị tổng nhập theo hàng hóa trong phiếu hiện tại để tính thiếu chính xác khi 1 SP được tách nhiều lô
      const tongNhapTrongPhieuMap = new Map<string, number>();
      const chiSoDongCuoiTheoHang = new Map<string, number>();
      const slDatGocTheoHangMap = new Map<string, number>();
      danhSachDong.forEach((ct, idx) => {
        const laSaiHang = donDatHang !== null && !slDatMap.has(ct.hangHoaId);
        if (laSaiHang) return;
        const slLoiPre = ct.slLoi ?? 0;
        const slNhapPre =
          ct.slThieu === undefined && slLoiPre > 0
            ? Math.max(0, Number((ct.slThucNhan - slLoiPre).toFixed(3)))
            : ct.slThucNhan;
        tongNhapTrongPhieuMap.set(
          ct.hangHoaId,
          Number(((tongNhapTrongPhieuMap.get(ct.hangHoaId) ?? 0) + slNhapPre).toFixed(3)),
        );
        chiSoDongCuoiTheoHang.set(ct.hangHoaId, idx);
        if (!slDatGocTheoHangMap.has(ct.hangHoaId)) {
          const slDatGoc =
            ct.slDat !== undefined ? ct.slDat : slDatMap.get(ct.hangHoaId) ?? 0;
          slDatGocTheoHangMap.set(ct.hangHoaId, slDatGoc);
        }
      });

      // Lưu tồn còn cần nhận trước khi cộng phiếu này (để đối chiếu tổng khi tách lô)
      const slDaNhanTruocPhieuMap = new Map<string, number>(slDaNhanTruocMap);

      // 2. Xử lý từng dòng hàng: chỉ kiểm đếm số lượng đạt / thiếu / lỗi và nhập lô tạm (gia_von = 0)
      for (let idx = 0; idx < danhSachDong.length; idx++) {
        const ct = danhSachDong[idx];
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
              gia_nhap: BigInt(0),
              tao_boi: creatorName,
            },
          });
          continue;
        }

        const slLoi = ct.slLoi ?? 0;
        const slDatGoc = slDatGocTheoHangMap.get(ct.hangHoaId) ?? 0;
        const slDaNhanTruoc = slDaNhanTruocPhieuMap.get(ct.hangHoaId) ?? 0;
        const slCanNhanConLai = Math.max(0, slDatGoc - slDaNhanTruoc);

        let slNhapKho = ct.slThucNhan;
        if (ct.slThieu === undefined && slLoi > 0) {
          slNhapKho = Math.max(0, Number((ct.slThucNhan - slLoi).toFixed(3)));
        }

        const laDongCuoiCuaHang = chiSoDongCuoiTheoHang.get(ct.hangHoaId) === idx;
        const tongNhapCuaHang = tongNhapTrongPhieuMap.get(ct.hangHoaId) ?? slNhapKho;

        const slThieu =
          ct.slThieu !== undefined
            ? ct.slThieu
            : laDongCuoiCuaHang && slCanNhanConLai > 0
              ? Math.max(0, Number((slCanNhanConLai - tongNhapCuaHang).toFixed(3)))
              : 0;

        if (slThieu > 0) coThieuPhieu = true;
        if (slLoi > 0) {
          if (ct.loaiLoi === 'HONG') coHongPhieu = true;
          else coLoiPhieu = true;
        }

        let loHangId: string | null = null;

        // Nhập tồn kho ngay cho hàng đạt với gia_von tạm = 0 (để siêu thị bán ngay); sẽ cập nhật gia_von khi Quản lý chốt giá NCC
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
            giaVon: BigInt(0),
            chungTuLoai: 'PHIEU_NHAN_HANG',
            chungTuId: phieu.id,
            creatorName,
          });
          loHangId = loHang.id;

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
            gia_nhap: BigInt(0),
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

      // Lưu ý nghiệp vụ mới: CHƯA ghi cong_no_ncc ở bước kiểm đếm nhận hàng;
      // Công nợ chỉ được chốt sau khi xác nhận thiếu/lỗi và Quản lý nhập giá NCC báo.

      // Cập nhật trạng thái đơn đặt hàng ưu tiên THIEU -> HONG -> LOI -> DU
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
        trang_thai: TrangThaiPhieuNhan.CHO_NHAP_GIA_NCC,
        trangThai: TrangThaiPhieuNhan.CHO_NHAP_GIA_NCC,
        da_doi_soat: true,
        daDoiSoat: true,
        trangThaiDonHang: trangThaiDonMoi,
        tongTienNhap: 0,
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
      trangThai: phieu.trang_thai,
      daDoiSoat: phieu.da_doi_soat,
      doiSoatLuc: phieu.doi_soat_luc,
      nhapGiaLuc: phieu.nhap_gia_luc,
      coSaiHang: dongDoiSoat.some((d) => d.laSaiHang),
      tongTienNhap: dongDoiSoat.reduce((s, d) => s + d.thanhTien, 0),
      dongDoiSoat,
    };
  }

  /**
   * Xác nhận hàng thiếu & hàng lỗi (POST /phieu-nhan-hang/:id/chot-doi-soat).
   * Cho phép sửa sai số lượng / lô / HSD trước khi xác nhận. Toàn bộ chạy trong 1 transaction:
   * - Điều chỉnh tồn lô (khóa dòng FOR UPDATE) + ghi bien_dong_ton DIEU_CHINH (append-only)
   * - KHÔNG chốt công nợ ở bước này (chuyển sang CHO_NHAP_GIA_NCC để Quản lý nhập giá NCC báo)
   * - Tính lại ket_qua phiếu và trạng thái đơn đặt hàng
   * - Đặt da_doi_soat = true, trang_thai = CHO_NHAP_GIA_NCC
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
      if (phieu.trang_thai === TrangThaiPhieuNhan.HOAN_TAT) {
        throw new ConflictException({
          maLoi: 'DA_DOI_SOAT',
          thongDiep: 'Phiếu nhận hàng đã hoàn tất, không thể chốt lại',
        });
      }
      if (
        danhSachSua.length === 0 &&
        phieu.trang_thai === TrangThaiPhieuNhan.CHO_NHAP_GIA_NCC
      ) {
        return {
          phieuNhanId: phieu.id,
          maPhieu: phieu.ma_phieu,
          ketQua: phieu.ket_qua,
          trangThai: phieu.trang_thai,
          daDoiSoat: true,
          doiSoatLuc: phieu.doi_soat_luc || new Date(),
          trangThaiDonHang: undefined,
          tongCongNo: 0,
          chenhLechCongNo: 0,
          thongDiep: 'Phiếu nhận hàng đã sẵn sàng nhập giá NCC.',
        };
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
        const hanSuDungMoi =
          sua.hanSuDung !== undefined
            ? sua.hanSuDung
              ? new Date(sua.hanSuDung)
              : null
            : ct.han_su_dung;

        if (ct.la_sai_hang) {
          await tx.chiTietPhieuNhan.update({
            where: { id: ct.id },
            data: {
              sl_thuc_nhan: sua.slThucNhan,
              sl_loi: slLoiMoi,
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
            giaVon: BigInt(0),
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
            han_su_dung: hanSuDungMoi,
            phien_ban: { increment: 1 },
          },
        });
      }

      // Đọc lại chi tiết sau khi sửa
      const chiTietMoi = await tx.chiTietPhieuNhan.findMany({
        where: { phieu_id: phieu.id },
      });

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
        data: {
          ket_qua: ketQua,
          da_doi_soat: true,
          doi_soat_luc: doiSoatLuc,
          trang_thai: TrangThaiPhieuNhan.CHO_NHAP_GIA_NCC,
        },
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
        trangThai: TrangThaiPhieuNhan.CHO_NHAP_GIA_NCC,
        daDoiSoat: true,
        doiSoatLuc,
        trangThaiDonHang,
        tongCongNo: 0,
        chenhLechCongNo: 0,
        thongDiep:
          'Đã xác nhận xong hàng thiếu & hàng lỗi. Phiếu chuyển sang trạng thái Chờ nhập giá NCC.',
      };
    });
  }

  /**
   * Quản lý nhập / cập nhật giá nhà cung cấp báo sau khi đã xác nhận hàng thiếu & hàng lỗi
   * (POST /phieu-nhan-hang/:id/nhap-gia — @Quyen('nhap_hang.nhap_gia'))
   * - Chặn 409 CHUA_XAC_NHAN_DOI_SOAT nếu phiếu chưa xác nhận thiếu/lỗi (CHO_DOI_SOAT)
   * - Chặn 409 DA_CHOT_GIA_NCC nếu phiếu đã HOAN_TAT mà không bật choPhepCapNhatLai = true
   * - Hỗ trợ nhập Đơn giá theo ĐVT quy đổi hoặc Thành tiền dòng (tự chia ngược về đơn giá cơ sở)
   * - Cập nhật chi_tiet_phieu_nhan.gia_nhap & lo_hang.gia_von
   * - Ghi bút toán cong_no_ncc (append-only) CHỈ trên số lượng hàng đạt chuẩn (loại trừ thiếu/lỗi/sai hàng)
   * - Chuyển phiếu sang HOAN_TAT và đồng bộ don_dat_hang.tong_tien
   */
  async nhapGiaPhieuNhan(
    chiNhanhId: string,
    phieuId: string,
    nguoiNhapGiaId: string,
    nguoiNhapGiaTen: string,
    dto: NhapGiaPhieuNhanDto,
  ) {
    if (!dto.chiTietList || dto.chiTietList.length === 0) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Danh sách dòng nhập giá không được để trống',
      });
    }

    // Đọc ngưỡng cảnh báo biến động giá nhập
    const chBienDongGia = await this.prisma.cauHinh.findUnique({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: 'mua.nguong_bien_dong_gia_phan_tram',
        },
      },
    });
    const nguongBienDongGia = chBienDongGia ? Number(chBienDongGia.gia_tri) : 10;

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM phieu_nhan_hang WHERE id = ${phieuId}::uuid FOR UPDATE`;

      const phieu = await tx.phieuNhanHang.findUnique({
        where: { id: phieuId },
        include: {
          chi_tiet_phieu_nhans: {
            include: {
              hang_hoa: {
                select: {
                  id: true,
                  ten_hang: true,
                  don_vi_quy_dois: true,
                },
              },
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

      if (
        phieu.trang_thai === TrangThaiPhieuNhan.HOAN_TAT &&
        !dto.choPhepCapNhatLai
      ) {
        throw new ConflictException({
          maLoi: 'DA_CHOT_GIA_NCC',
          thongDiep:
            'Phiếu nhận hàng đã chốt giá NCC. Nếu muốn điều chỉnh, vui lòng mở chế độ Sửa giá NCC.',
        });
      }

      const chiNhanh = phieu.chi_nhanh_id || chiNhanhId;
      const nhapMap = new Map(dto.chiTietList.map((d) => [d.chiTietId, d]));

      // Kiểm tra bắt buộc đủ giá cho mọi dòng có số lượng hàng đạt > 0
      const dongDatChuan = phieu.chi_tiet_phieu_nhans.filter(
        (ct) => !ct.la_sai_hang && Number(ct.sl_thuc_nhan) > 0,
      );

      let tongTienMoi = BigInt(0);

      for (const ct of dongDatChuan) {
        const input = nhapMap.get(ct.id);
        if (
          !input ||
          (input.donGia === undefined && input.thanhTien === undefined)
        ) {
          throw new BadRequestException({
            maLoi: 'THIEU_GIA_NHAP',
            thongDiep: `Thiếu giá nhập NCC cho mặt hàng '${ct.hang_hoa.ten_hang}'`,
          });
        }

        const slDatChuanCoSo = Number(ct.sl_thuc_nhan);
        let heSo = 1;
        if (input.donViId) {
          const dv = ct.hang_hoa.don_vi_quy_dois.find((d) => d.id === input.donViId);
          if (dv && Number(dv.he_so_quy_doi) > 0) {
            heSo = Number(dv.he_so_quy_doi);
          }
        }

        let giaCoSo = 0;
        let thanhTienDong = 0;

        if (input.thanhTien !== undefined && input.donGia === undefined) {
          if (input.thanhTien < 0) {
            throw new BadRequestException({
              maLoi: 'DU_LIEU_KHONG_HOP_LE',
              thongDiep: `Thành tiền của '${ct.hang_hoa.ten_hang}' không được âm`,
            });
          }
          thanhTienDong = Math.round(input.thanhTien);
          giaCoSo =
            slDatChuanCoSo > 0 ? Math.round(thanhTienDong / slDatChuanCoSo) : 0;
        } else {
          const donGiaInput = input.donGia ?? 0;
          if (donGiaInput < 0) {
            throw new BadRequestException({
              maLoi: 'DU_LIEU_KHONG_HOP_LE',
              thongDiep: `Đơn giá nhập của '${ct.hang_hoa.ten_hang}' không được âm`,
            });
          }
          giaCoSo = Math.round(donGiaInput / heSo);
          thanhTienDong =
            input.thanhTien !== undefined
              ? Math.round(input.thanhTien)
              : Math.round(slDatChuanCoSo * giaCoSo);
        }

        // Cảnh báo biến động giá nhập so với lần nhập có giá gần nhất trước đó (UR-MH-06)
        if (giaCoSo > 0) {
          const lanNhapTruoc = await tx.chiTietPhieuNhan.findFirst({
            where: {
              hang_hoa_id: ct.hang_hoa_id,
              la_sai_hang: false,
              gia_nhap: { gt: BigInt(0) },
              phieu_id: { not: phieu.id },
            },
            orderBy: { tao_luc: 'desc' },
          });
          if (lanNhapTruoc && Number(lanNhapTruoc.gia_nhap) > 0) {
            const giaCu = Number(lanNhapTruoc.gia_nhap);
            const phanTramBienDong = (Math.abs(giaCoSo - giaCu) / giaCu) * 100;
            if (phanTramBienDong > nguongBienDongGia) {
              await tx.canhBao.create({
                data: {
                  chi_nhanh_id: chiNhanh,
                  loai: LoaiCanhBao.GIA_NHAP,
                  nhom_thong_bao: NhomThongBao.MUA_HANG,
                  muc_do_nghiem_trong: MucDoNghiemTrong.CANH_BAO,
                  tieu_de: 'Biến động giá nhập hàng',
                  muc_do: 2,
                  noi_dung: `Giá nhập mặt hàng '${ct.hang_hoa.ten_hang}' biến động ${phanTramBienDong.toFixed(
                    1,
                  )}% (từ ${giaCu.toLocaleString('vi-VN')} đ lên ${giaCoSo.toLocaleString(
                    'vi-VN',
                  )} đ), vượt ngưỡng ${nguongBienDongGia}%.`,
                  hang_hoa_id: ct.hang_hoa_id,
                },
              });
            }
          }
        }

        // Cập nhật giá nhập dòng phiếu & giá vốn lô FEFO tương ứng
        await tx.chiTietPhieuNhan.update({
          where: { id: ct.id },
          data: {
            gia_nhap: BigInt(giaCoSo),
            phien_ban: { increment: 1 },
          },
        });

        if (ct.lo_hang_id) {
          await tx.loHang.update({
            where: { id: ct.lo_hang_id },
            data: {
              gia_von: BigInt(giaCoSo),
              phien_ban: { increment: 1 },
            },
          });
        }

        tongTienMoi += BigInt(thanhTienDong);
      }

      // Tính chênh lệch công nợ so với các bút toán đã ghi cho phiếu này (append-only)
      const butToanCu = await tx.congNoNCC.findMany({
        where: { phieu_nhan_id: phieu.id, phieu_tra_id: null },
      });
      const congNoCu = butToanCu.reduce(
        (s, b) => (b.loai === LoaiCongNoNCC.GHI_NO ? s + b.so_tien : s - b.so_tien),
        BigInt(0),
      );
      const chenhLechCongNo = tongTienMoi - congNoCu;

      if (chenhLechCongNo !== BigInt(0)) {
        await tx.congNoNCC.create({
          data: {
            chi_nhanh_id: chiNhanh,
            ncc_id: phieu.ncc_id,
            phieu_nhan_id: phieu.id,
            loai:
              chenhLechCongNo > BigInt(0)
                ? LoaiCongNoNCC.GHI_NO
                : LoaiCongNoNCC.GHI_GIAM,
            so_tien:
              chenhLechCongNo > BigInt(0) ? chenhLechCongNo : -chenhLechCongNo,
            tao_boi: nguoiNhapGiaTen,
          },
        });
      }

      const nhapGiaLuc = new Date();
      await tx.phieuNhanHang.update({
        where: { id: phieu.id },
        data: {
          trang_thai: TrangThaiPhieuNhan.HOAN_TAT,
          nguoi_nhap_gia_id: nguoiNhapGiaId,
          nhap_gia_luc: nhapGiaLuc,
          phien_ban: { increment: 1 },
        },
      });

      // Đồng bộ tổng giá trị thực tế của Đơn đặt hàng (nếu có) từ các phiếu nhận đã chốt giá
      if (phieu.don_dat_hang_id) {
        const cacPhieuCungDon = await tx.phieuNhanHang.findMany({
          where: { don_dat_hang_id: phieu.don_dat_hang_id },
          include: { chi_tiet_phieu_nhans: true },
        });
        let tongGiaTriDon = BigInt(0);
        for (const p of cacPhieuCungDon) {
          for (const c of p.chi_tiet_phieu_nhans) {
            if (!c.la_sai_hang && Number(c.sl_thuc_nhan) > 0 && Number(c.gia_nhap) > 0) {
              tongGiaTriDon += BigInt(
                Math.round(Number(c.sl_thuc_nhan) * Number(c.gia_nhap)),
              );
            }
          }
        }
        await tx.donDatHang.update({
          where: { id: phieu.don_dat_hang_id },
          data: { tong_tien: tongGiaTriDon },
        });
      }

      return {
        phieuNhanId: phieu.id,
        maPhieu: phieu.ma_phieu,
        trangThai: TrangThaiPhieuNhan.HOAN_TAT,
        tongTienHangDat: Number(tongTienMoi),
        chenhLechCongNo: Number(chenhLechCongNo),
        nhapGiaLuc: nhapGiaLuc.toISOString(),
        nguoiNhapGia: nguoiNhapGiaTen,
        thongDiep: dto.choPhepCapNhatLai
          ? 'Đã cập nhật lại giá nhập NCC, giá vốn lô hàng và điều chỉnh công nợ thành công'
          : 'Đã lưu giá nhập NCC, cập nhật giá vốn lô hàng và chốt công nợ NCC thành công',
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
  async layChiTietPhieuTraHang(chiNhanhId: string, id: string) {
    const p = await this.prisma.phieuTraHang.findFirst({
      where: { id, chi_nhanh_id: chiNhanhId },
      include: {
        phieu_nhan: {
          select: {
            id: true,
            ma_phieu: true,
            ngay_nhan: true,
            ncc: { select: { id: true, ma_ncc: true, ten_ncc: true } },
          },
        },
        chi_tiet_phieu_tras: {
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
            lo_hang: { select: { id: true, ma_lo: true, gia_von: true } },
          },
        },
        cong_no_nccs: {
          where: { loai: LoaiCongNoNCC.GHI_GIAM },
          select: { so_tien: true },
        },
      },
    });
    if (!p) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Phiếu trả hàng không tồn tại',
      });
    }
    return {
      id: p.id,
      maPhieu: p.ma_phieu,
      phieuNhanId: p.phieu_nhan_id,
      maPhieuNhan: p.phieu_nhan?.ma_phieu || '—',
      ngayNhanGoc: p.phieu_nhan?.ngay_nhan || null,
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
        hinhAnh: c.hang_hoa?.hinh_anh ?? null,
        hinhAnhMacDinhNhom: c.hang_hoa?.nhom_hang?.hinh_anh_mac_dinh ?? null,
        maNhom: c.hang_hoa?.nhom_hang?.ma_nhom ?? null,
        tenNhom: c.hang_hoa?.nhom_hang?.ten_nhom ?? null,
        donViCoSo: c.hang_hoa?.don_vi_co_so || '',
        loHangId: c.lo_hang_id,
        maLo: c.lo_hang?.ma_lo || null,
        soLuong: Number(c.so_luong),
        lyDoTra: c.ly_do_tra,
        donGia: Number(c.lo_hang?.gia_von || 0),
      })),
    };
  }

  async taoPhieuTraHang(
    chiNhanhId: string,
    creatorName: string,
    dto: TaoPhieuTraHangDto,
  ) {
    const phieuNhan = await this.prisma.phieuNhanHang.findUnique({
      where: { id: dto.phieuNhanId },
      include: {
        chi_tiet_phieu_nhans: {
          include: {
            hang_hoa: { select: { id: true, ten_hang: true } },
            lo_hang: { select: { id: true, so_luong_ton: true } },
          },
        },
        phieu_tra_hangs: {
          where: { trang_thai: { not: TrangThaiPhieu.DA_HUY } },
          include: { chi_tiet_phieu_tras: true },
        },
      },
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
        thongDiep: 'Vui lòng chọn ít nhất 1 mặt hàng cần trả',
      });
    }

    // Tổng hợp SL đã trả trước đó trên phiếu nhận này
    const slDaTraMap = new Map<string, number>();
    for (const pth of phieuNhan.phieu_tra_hangs) {
      for (const ctt of pth.chi_tiet_phieu_tras) {
        const key = ctt.lo_hang_id ? `lo:${ctt.lo_hang_id}` : `hh:${ctt.hang_hoa_id}`;
        slDaTraMap.set(key, Number(((slDaTraMap.get(key) || 0) + Number(ctt.so_luong)).toFixed(3)));
      }
    }

    // Validate chặt từng dòng trả hàng trước khi tạo phiếu
    const dongChuanHoa: Array<{
      hangHoaId: string;
      loHangId: string | null;
      soLuong: number;
      lyDoTra: LyDoTraHang;
      donGia?: number;
    }> = [];

    for (const ct of danhSachDong) {
      const soLuongTra = Number(ct.soLuong);
      if (!Number.isFinite(soLuongTra) || soLuongTra <= 0) {
        throw new BadRequestException({
          maLoi: 'DU_LIEU_KHONG_HOP_LE',
          thongDiep: 'Số lượng trả của mỗi mặt hàng phải lớn hơn 0',
        });
      }

      const ctNhan = phieuNhan.chi_tiet_phieu_nhans.find((c) =>
        ct.loHangId
          ? c.lo_hang_id === ct.loHangId && c.hang_hoa_id === ct.hangHoaId
          : c.hang_hoa_id === ct.hangHoaId,
      );
      if (!ctNhan) {
        throw new BadRequestException({
          maLoi: 'DU_LIEU_KHONG_HOP_LE',
          thongDiep: 'Mặt hàng không thuộc phiếu nhận hàng tham chiếu',
        });
      }

      const loHangIdChuan = ct.loHangId || null;
      const key = loHangIdChuan ? `lo:${loHangIdChuan}` : `hh:${ct.hangHoaId}`;
      const slDaTra = slDaTraMap.get(key) || 0;
      if (loHangIdChuan) {
        const slConLaiTheoPhieu = Math.max(
          0,
          Number((Number(ctNhan.sl_thuc_nhan) - slDaTra).toFixed(3)),
        );
        if (soLuongTra > slConLaiTheoPhieu) {
          throw new BadRequestException({
            maLoi: 'VUOT_SO_LUONG_CO_THE_TRA',
            thongDiep: `Số lượng trả (${soLuongTra}) của '${ctNhan.hang_hoa.ten_hang}' vượt quá số lượng còn có thể trả (${slConLaiTheoPhieu})`,
          });
        }

        if (ctNhan.lo_hang) {
          const tonHienTai = Number(ctNhan.lo_hang.so_luong_ton);
          if (soLuongTra > tonHienTai) {
            throw new ConflictException({
              maLoi: 'KHONG_DU_TON',
              thongDiep: `Số lượng trả (${soLuongTra}) của '${ctNhan.hang_hoa.ten_hang}' vượt quá tồn kho khả dụng hiện tại của lô (${tonHienTai})`,
            });
          }
        }
      }

      // Cộng dồn để chặn trường hợp truyền trùng cùng mặt hàng 2 lần vượt giới hạn
      slDaTraMap.set(key, Number((slDaTra + soLuongTra).toFixed(3)));

      dongChuanHoa.push({
        hangHoaId: ct.hangHoaId,
        loHangId: loHangIdChuan,
        soLuong: soLuongTra,
        lyDoTra: ct.lyDo || ct.lyDoTra || LyDoTraHang.LOI,
        donGia: ct.donGia,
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

      for (const ct of dongChuanHoa) {
        await tx.chiTietPhieuTra.create({
          data: {
            phieu_id: phieuTra.id,
            lo_hang_id: ct.loHangId,
            hang_hoa_id: ct.hangHoaId,
            so_luong: ct.soLuong,
            ly_do_tra: ct.lyDoTra,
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
