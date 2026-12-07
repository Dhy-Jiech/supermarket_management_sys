import {
  Injectable,
  Inject,
  Optional,
  Logger,
  NotFoundException,
  ConflictException,
  UnprocessableEntityException,
  UnauthorizedException,
  BadRequestException,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  DICH_VU_THANH_TOAN_PORT,
  DichVuThanhToan,
  GiaoDichChuanHoa,
} from '../../ports/dich-vu-thanh-toan.port';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import { BanHangService } from '../ban-hang/ban-hang.service';
import { BanHangOnlineService } from '../ban-hang-online/ban-hang-online.service';
import type { TaoHoaDonDto } from '../ban-hang/dto/ban-hang.dto';
import { TaoQrDto, XacNhanTayQrDto } from './dto/thanh-toan.dto';
import {
  TrangThaiQR,
  TrangThaiCa,
  PhuongThucTT,
  LoaiCanhBao,
  NhomThongBao,
  MucDoNghiemTrong,
  Prisma,
} from '@prisma/client';
import * as crypto from 'crypto';

@Injectable()
export class ThanhToanService {
  private readonly logger = new Logger(ThanhToanService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(DICH_VU_THANH_TOAN_PORT)
    private readonly dichVuThanhToan: DichVuThanhToan,
    private readonly realtimeGateway: RealtimeGateway,
    @Optional() private readonly banHangService?: BanHangService,
    @Optional()
    @Inject(forwardRef(() => BanHangOnlineService))
    private readonly banHangOnlineService?: BanHangOnlineService,
  ) {}

  /**
   * FR-TT-01: Tạo yêu cầu thanh toán QR động qua SePay / VietQR
   */
  async taoQr(
    chiNhanhId: string,
    nguoiTaoId: string,
    idempotencyKey: string | undefined,
    dto: TaoQrDto,
  ) {
    if (!idempotencyKey || !idempotencyKey.trim()) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Thiếu header Idempotency-Key bắt buộc khi tạo QR thanh toán',
      });
    }

    const khoa = idempotencyKey.trim();
    const phamVi = 'THANH_TOAN_QR';

    const daXuLy = await this.prisma.khoaChongTrung.findUnique({
      where: { khoa_pham_vi: { khoa, pham_vi: phamVi } },
    });
    if (daXuLy && daXuLy.ket_qua) {
      return daXuLy.ket_qua;
    }

    // Đọc thời gian hiệu lực QR từ bảng cau_hinh (mặc định 15 phút)
    const cauHinhPhut = await this.prisma.cauHinh.findUnique({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: 'qr.thoi_gian_hieu_luc_phut',
        },
      },
    });
    const soPhutHieuLuc = cauHinhPhut ? Number(cauHinhPhut.gia_tri) || 15 : 15;
    const thoiGianHetHan = new Date(Date.now() + soPhutHieuLuc * 60 * 1000);

    // Sinh nội dung chuyển khoản duy nhất: tiền tố ST + 6 ký tự ngẫu nhiên viết hoa (SRS FR-TT-01)
    let noiDungCk = '';
    for (let thu = 0; thu < 5; thu++) {
      const ngauNhien = crypto.randomBytes(3).toString('hex').toUpperCase();
      const ungVien = `ST${ngauNhien}`;
      const tonTai = await this.prisma.chuyenKhoanQR.findUnique({
        where: { noi_dung_ck: ungVien },
      });
      if (!tonTai) {
        noiDungCk = ungVien;
        break;
      }
    }
    if (!noiDungCk) {
      noiDungCk = `ST${Date.now().toString(36).toUpperCase()}`;
    }

    const soTienBigInt = BigInt(dto.soTien);

    // Tác vụ 1 & 3 (Lớp 2 Pre-check): Nếu POS gửi kèm dữ liệu hóa đơn, kiểm tra ĐẦY ĐỦ tồn kho FEFO,
    // sản phẩm đang bán, khuyến mãi hợp lệ và chốt ca TRƯỚC KHI sinh mã QR SePay!
    let duLieuHoaDonLuu: Prisma.InputJsonValue | undefined;
    if (dto.hoaDon && typeof dto.hoaDon === 'object') {
      const hdPayload = { ...dto.hoaDon } as Record<string, unknown>;
      const caIdGuiLen = typeof hdPayload.caId === 'string' ? hdPayload.caId : '';
      let caSuDungId = caIdGuiLen;

      if (this.banHangService && Array.isArray(hdPayload.dong)) {
        await this.banHangService.kiemTraTruocThanhToan(chiNhanhId, nguoiTaoId, {
          caId: caIdGuiLen,
          maMay: (hdPayload.maMay as string) || dto.mayId,
          dong: hdPayload.dong as Array<{
            dongId?: string;
            hangHoaId: string;
            donViId: string;
            soLuong: number;
            donGia: number;
            khuyenMaiId?: string;
          }>,
          khuyenMaiHoaDonId:
            typeof hdPayload.khuyenMaiHoaDonId === 'string'
              ? hdPayload.khuyenMaiHoaDonId
              : undefined,
        });
      }

      if (caIdGuiLen) {
        const caGui = await this.prisma.caLamViec.findFirst({
          where: { id: caIdGuiLen, chi_nhanh_id: chiNhanhId },
        });
        if (caGui && caGui.trang_thai === TrangThaiCa.CHO_XAC_NHAN) {
          let caMoi = await this.prisma.caLamViec.findFirst({
            where: {
              chi_nhanh_id: chiNhanhId,
              nhan_vien_id: nguoiTaoId,
              trang_thai: TrangThaiCa.DANG_MO,
            },
            orderBy: { thoi_gian_mo: 'desc' },
          });
          if (!caMoi) {
            caMoi = await this.prisma.caLamViec.create({
              data: {
                chi_nhanh_id: chiNhanhId,
                ma_ca: `CA-${dto.mayId}-${Date.now().toString().slice(-6)}`,
                nhan_vien_id: nguoiTaoId,
                may_id: dto.mayId,
                quy_dau_ca: 0n,
                trang_thai: TrangThaiCa.DANG_MO,
                tao_boi: nguoiTaoId,
              },
            });
          }
          caSuDungId = caMoi.id;
        }
      }

      duLieuHoaDonLuu = {
        ...hdPayload,
        caId: caSuDungId,
        maMay: (hdPayload.maMay as string) || dto.mayId,
        nguoiBanId: nguoiTaoId,
      } as Prisma.InputJsonValue;
    }

    const { duongDanAnhQr } = await this.dichVuThanhToan.taoQRDong(
      dto.soTien,
      noiDungCk,
    );

    const ketQua = await this.prisma.$transaction(async (tx) => {
      const banGhi = await tx.chuyenKhoanQR.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_qr: duongDanAnhQr,
          noi_dung_ck: noiDungCk,
          so_tien: soTienBigInt,
          trang_thai_qr: TrangThaiQR.CHO_THANH_TOAN,
          thoi_gian_het_han: thoiGianHetHan,
          tu_dong: true,
          may_id: dto.mayId,
          du_lieu_hoa_don: duLieuHoaDonLuu,
          tao_boi: nguoiTaoId,
        },
      });

      const phanHoi = {
        id: banGhi.id,
        maQR: banGhi.ma_qr,
        noiDungCK: banGhi.noi_dung_ck,
        soTien: Number(banGhi.so_tien),
        trangThai: banGhi.trang_thai_qr,
        thoiGianHetHan: banGhi.thoi_gian_het_han.toISOString(),
        mayId: banGhi.may_id,
        hoaDonId: banGhi.hoa_don_id,
      };

      await tx.khoaChongTrung.create({
        data: {
          khoa,
          pham_vi: phamVi,
          ket_qua: phanHoi,
          het_han: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      return phanHoi;
    });

    return ketQua;
  }

  /**
   * FR-TT-02: Tra trạng thái mã QR (dùng khi POS kiểm tra lại sau khi nối mạng)
   */
  async layTrangThaiQr(chiNhanhId: string, id: string) {
    const qr = await this.prisma.chuyenKhoanQR.findFirst({
      where: { id, chi_nhanh_id: chiNhanhId },
    });
    if (!qr) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy yêu cầu thanh toán QR',
      });
    }

    // Tự động chuyển HET_HAN nếu quá hạn và vẫn đang CHO_THANH_TOAN
    if (
      qr.trang_thai_qr === TrangThaiQR.CHO_THANH_TOAN &&
      qr.thoi_gian_het_han.getTime() < Date.now()
    ) {
      const daHetHan = await this.prisma.chuyenKhoanQR.update({
        where: { id: qr.id },
        data: {
          trang_thai_qr: TrangThaiQR.HET_HAN,
          phien_ban: { increment: 1 },
        },
      });
      return this.chuanHoaQr(daHetHan);
    }

    return this.chuanHoaQr(qr, await this.layMaHoaDonNeuCo(qr.hoa_don_id));
  }

  private async layMaHoaDonNeuCo(hoaDonId?: string | null): Promise<string | null> {
    if (!hoaDonId) return null;
    const hd = await this.prisma.hoaDon.findUnique({
      where: { id: hoaDonId },
      select: { ma_hd: true },
    });
    return hd?.ma_hd ?? null;
  }

  private async tuDongLuuHoaDonChoQr(qr: {
    id: string;
    chi_nhanh_id: string;
    so_tien: bigint;
    may_id: string;
    hoa_don_id: string | null;
    du_lieu_hoa_don: Prisma.JsonValue | null;
    tao_boi: string | null;
  }): Promise<{ hoaDonId: string; maHoaDon: string } | null> {
    if (!this.banHangService || !qr.du_lieu_hoa_don) {
      if (qr.hoa_don_id) {
        const maHd = await this.layMaHoaDonNeuCo(qr.hoa_don_id);
        return maHd ? { hoaDonId: qr.hoa_don_id, maHoaDon: maHd } : null;
      }
      return null;
    }

    if (qr.hoa_don_id) {
      const maHd = await this.layMaHoaDonNeuCo(qr.hoa_don_id);
      if (maHd) return { hoaDonId: qr.hoa_don_id, maHoaDon: maHd };
    }

    try {
      const raw = qr.du_lieu_hoa_don as Record<string, unknown>;
      const nguoiBanId =
        (typeof raw.nguoiBanId === 'string' && raw.nguoiBanId) || qr.tao_boi || '';
      const tienMatKemTheo = Number(raw.tienMatKemTheo ?? 0);
      const tienKhachDuaMat = Number(raw.tienKhachDuaMat ?? tienMatKemTheo);

      const thanhToan: Array<{
        phuongThuc: PhuongThucTT;
        soTien: number;
        qrId?: string;
        tienKhachDua?: number;
      }> = [];
      if (tienMatKemTheo > 0) {
        thanhToan.push({
          phuongThuc: PhuongThucTT.TIEN_MAT,
          soTien: Math.round(tienMatKemTheo),
          tienKhachDua: Math.round(tienKhachDuaMat),
        });
      }
      thanhToan.push({
        phuongThuc: PhuongThucTT.CHUYEN_KHOAN,
        soTien: Number(qr.so_tien),
        qrId: qr.id,
      });

      const dtoHoaDon: TaoHoaDonDto = {
        id:
          typeof raw.id === 'string' && raw.id.trim()
            ? raw.id.trim()
            : crypto.randomUUID(),
        caId: String(raw.caId || ''),
        maMay: String(raw.maMay || qr.may_id),
        khachHang: raw.khachHang as TaoHoaDonDto['khachHang'],
        mucVoucherId: typeof raw.mucVoucherId === 'string' ? raw.mucVoucherId : undefined,
        giuDiemId: typeof raw.giuDiemId === 'string' ? raw.giuDiemId : undefined,
        giamTay: (raw.giamTay ?? raw.giamGiaTay) as TaoHoaDonDto['giamTay'],
        dong: (Array.isArray(raw.dong) ? raw.dong : []) as TaoHoaDonDto['dong'],
        thanhToan,
      };

      const hd = (await this.banHangService.taoHoaDon(
        qr.chi_nhanh_id,
        nguoiBanId,
        'QUAN_LY',
        raw.coTokenDuyet ? nguoiBanId : undefined,
        `qr-auto-${qr.id}`,
        dtoHoaDon,
      )) as { id: string; maHd: string };

      if (hd?.id) {
        await this.prisma.chuyenKhoanQR.update({
          where: { id: qr.id },
          data: { hoa_don_id: hd.id },
        });
        return { hoaDonId: hd.id, maHoaDon: hd.maHd };
      }
      return null;
    } catch (err) {
      this.logger.error(
        `Lỗi tự động lưu hóa đơn cho QR ${qr.id}: ${err instanceof Error ? err.message : String(err)}`,
      );
      return null;
    }
  }

  /**
   * FR-TT-03 & SRS 8.2: Xử lý Webhook từ SePay
   */
  async xuLyWebhookSepay(
    authorizationHeader: string | undefined,
    body: Record<string, unknown>,
  ) {
    let giaoDich: GiaoDichChuanHoa;
    try {
      giaoDich = this.dichVuThanhToan.xacThucWebhook(authorizationHeader, body);
    } catch {
      throw new UnauthorizedException({
        maLoi: 'SAI_THONG_TIN',
        thongDiep: 'Khóa xác thực Webhook SePay không hợp lệ',
      });
    }

    return this.khopGiaoDichNganHang(giaoDich);
  }

  /**
   * Thuật toán khớp giao dịch ngân hàng (dùng chung cho Webhook và Job đối soát định kỳ - SRS 8.2)
   * Hỗ trợ cả luồng POS (ST...) và Website Online (DH...), trích xuất mã từ code + content + description.
   */
  async khopGiaoDichNganHang(giaoDich: GiaoDichChuanHoa) {
    // 1. Chỉ xét giao dịch loại tiền vào
    if (giaoDich.loaiGiaoDich !== 'VAO') {
      this.logger.log(
        `[SePay Webhook] Bỏ qua giao dịch tiền RA | maGD=${giaoDich.maGiaoDich}`,
      );
      return { daXuLy: false, lyDo: 'BO_QUA_GIAO_DICH_RA' };
    }

    // Kiểm tra chống trùng theo ma_giao_dich
    const daTonTai = await this.prisma.giaoDichNganHang.findUnique({
      where: { ma_giao_dich: giaoDich.maGiaoDich },
    });
    if (daTonTai) {
      this.logger.log(
        `[SePay Webhook] Bỏ qua giao dịch trùng lặp (idempotent) | maGD=${daTonTai.ma_giao_dich} | trangThaiKhop=${daTonTai.trang_thai_khop}`,
      );
      return {
        daXuLy: true,
        trungLap: true,
        trangThaiKhop: daTonTai.trang_thai_khop,
        maGiaoDich: daTonTai.ma_giao_dich,
      };
    }

    const chuoiGop = [
      giaoDich.maThanhToan || '',
      giaoDich.noiDung || '',
      giaoDich.moTa || '',
    ]
      .join(' ')
      .trim();
    const noiDungChuan = chuoiGop.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const maTachDuoc = Array.from(
      new Set(
        (chuoiGop.toUpperCase().match(/\b(?:ST|DH)[A-Z0-9-]{4,18}\b/g) || []).map((m) =>
          m.replace(/[^A-Z0-9]/g, ''),
        ),
      ),
    );
    const hienTai = new Date();

    // 2. Tìm các QR đang CHO_THANH_TOAN (bao gồm cả POS ST... và Website DH...)
    const cacQrDangCho = await this.prisma.chuyenKhoanQR.findMany({
      where: {
        trang_thai_qr: TrangThaiQR.CHO_THANH_TOAN,
      },
      orderBy: { tao_luc: 'desc' },
    });

    let qrKhopNoiDung = cacQrDangCho.find((q) => {
      const maQrChuan = q.noi_dung_ck.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      return Boolean(maQrChuan) && (noiDungChuan.includes(maQrChuan) || maTachDuoc.includes(maQrChuan));
    });

    // 2b. Dự phòng cho Website (DH...): nếu khách ghi mã đơn (VD: DH261203-DD03) thay vì mã QR ngắn (DH8EF601),
    // tra tiếp theo DonHangOnline chưa thanh toán để tìm bản ghi QR gắn với đơn đó.
    if (!qrKhopNoiDung) {
      const donOnlineCho = await this.prisma.donHangOnline.findMany({
        where: {
          trang_thai_thanh_toan: 'CHO_THANH_TOAN',
          trang_thai: { not: 'DA_HUY' },
        },
        include: {
          chuyen_khoan_qrs: {
            where: { trang_thai_qr: TrangThaiQR.CHO_THANH_TOAN },
            orderBy: { tao_luc: 'desc' },
            take: 1,
          },
        },
        orderBy: { tao_luc: 'desc' },
        take: 100,
      });

      const donKhop = donOnlineCho.find((d) => {
        const maDonChuan = d.ma_don.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
        return Boolean(maDonChuan) && (noiDungChuan.includes(maDonChuan) || maTachDuoc.includes(maDonChuan));
      });
      if (donKhop?.chuyen_khoan_qrs?.[0]) {
        qrKhopNoiDung = donKhop.chuyen_khoan_qrs[0];
      }
    }

    const soTienGiaoDichBigInt = BigInt(giaoDich.soTien);
    const loaiLuong = qrKhopNoiDung
      ? qrKhopNoiDung.don_hang_online_id
        ? 'WEBSITE_ONLINE'
        : 'POS'
      : 'KHONG_TIM_THAY';

    // Kiểm tra khớp nội dung, chưa hết hạn và tiền vào ĐỦ (transferAmount >= soTien)
    const khopHopLe =
      qrKhopNoiDung &&
      qrKhopNoiDung.thoi_gian_het_han.getTime() >= hienTai.getTime() &&
      soTienGiaoDichBigInt >= qrKhopNoiDung.so_tien;

    if (khopHopLe && qrKhopNoiDung) {
      const tienThua = soTienGiaoDichBigInt - qrKhopNoiDung.so_tien;
      this.logger.log(
        `[SePay Webhook] KHỚP THÀNH CÔNG (${loaiLuong}) | maGD=${giaoDich.maGiaoDich} | maTach=${maTachDuoc.join(',') || qrKhopNoiDung.noi_dung_ck} | qrId=${qrKhopNoiDung.id} | yeuCau=${qrKhopNoiDung.so_tien.toString()} | thucNhan=${soTienGiaoDichBigInt.toString()}${tienThua > 0n ? ` | thua=${tienThua.toString()}` : ''}`,
      );

      const ketQua = await this.prisma.$transaction(async (tx) => {
        await tx.giaoDichNganHang.create({
          data: {
            ma_giao_dich: giaoDich.maGiaoDich,
            thoi_gian: giaoDich.thoiGian,
            so_tien: soTienGiaoDichBigInt,
            noi_dung: giaoDich.noiDung,
            trang_thai_khop: 'DA_KHOP',
          },
        });

        const qrCapNhat = await tx.chuyenKhoanQR.update({
          where: { id: qrKhopNoiDung.id },
          data: {
            trang_thai_qr: TrangThaiQR.XAC_NHAN_TU_DONG,
            ma_giao_dich: giaoDich.maGiaoDich,
            tu_dong: true,
            phien_ban: { increment: 1 },
          },
        });

        // Nếu khách chuyển thừa tiền -> vẫn xác nhận thanh toán thành công và ghi thông báo nhẹ cho Quản lý
        if (tienThua > 0n) {
          await tx.canhBao.create({
            data: {
              chi_nhanh_id: qrCapNhat.chi_nhanh_id,
              loai: LoaiCanhBao.GIAO_DICH_KHONG_KHOP,
              nhom_thong_bao: NhomThongBao.DON_HANG,
              muc_do_nghiem_trong: MucDoNghiemTrong.THONG_TIN,
              tieu_de: 'Khách chuyển khoản thừa tiền qua VietQR',
              muc_do: 1,
              noi_dung: `[SePay] Mã ${qrCapNhat.noi_dung_ck} (${loaiLuong === 'WEBSITE_ONLINE' ? 'Đơn Online' : `Quầy ${qrCapNhat.may_id}`}) đã tự động xác nhận: yêu cầu ${qrCapNhat.so_tien.toString()} đ, thực nhận ${soTienGiaoDichBigInt.toString()} đ (thừa ${tienThua.toString()} đ).`,
            },
          });
        }

        await tx.suKienOutbox.create({
          data: {
            chi_nhanh_id: qrCapNhat.chi_nhanh_id,
            ten_su_kien: 'ThanhToanQRXacNhan',
            noi_dung: {
              chuyenKhoanQrId: qrCapNhat.id,
              soTien: Number(qrCapNhat.so_tien),
              maGiaoDich: giaoDich.maGiaoDich,
              tuDong: true,
              mayId: qrCapNhat.may_id,
            },
          },
        });

        return qrCapNhat;
      });

      // Nếu QR gắn với Đơn hàng Online: tự cập nhật trạng thái thanh toán & chuyển sang Đang chuẩn bị
      let hdDaLuu: { hoaDonId: string; maHoaDon: string } | null = null;
      if (ketQua.don_hang_online_id && this.banHangOnlineService) {
        await this.banHangOnlineService.xuLyWebhookThanhToanThanhCongChoDonOnline(
          ketQua.don_hang_online_id,
          giaoDich.maGiaoDich,
        );
      } else {
        // Tác vụ 1: Tự động chốt và lưu chính thức HoaDon + trừ kho FEFO ngay tại backend cho quầy POS
        hdDaLuu = await this.tuDongLuuHoaDonChoQr(ketQua);
      }

      // Phát thông báo realtime tới máy POS tạo QR kèm hoaDonId & maHoaDon
      this.realtimeGateway.phatThanhToanQrXacNhan(ketQua.may_id, {
        qrId: ketQua.id,
        soTien: Number(ketQua.so_tien),
        maGiaoDich: giaoDich.maGiaoDich,
        tuDong: true,
        hoaDonId: hdDaLuu?.hoaDonId ?? ketQua.hoa_don_id ?? null,
        maHoaDon: hdDaLuu?.maHoaDon ?? null,
      });

      return {
        daXuLy: true,
        trungLap: false,
        trangThaiKhop: 'DA_KHOP',
        qrId: ketQua.id,
        hoaDonId: hdDaLuu?.hoaDonId ?? ketQua.hoa_don_id ?? null,
        maHoaDon: hdDaLuu?.maHoaDon ?? null,
      };
    }

    // 4. Không khớp (thiếu tiền, sai nội dung hoặc QR đã hết hạn): lưu KHONG_KHOP và tạo cảnh báo cho Quản lý
    const lyDoLog = !qrKhopNoiDung
      ? 'KHONG_KHOP_MA'
      : qrKhopNoiDung.thoi_gian_het_han.getTime() < hienTai.getTime()
        ? 'HET_HAN'
        : 'THIEU_TIEN';
    this.logger.warn(
      `[SePay Webhook] KHÔNG KHỚP (${lyDoLog}) | maGD=${giaoDich.maGiaoDich} | maTach=${maTachDuoc.join(',') || '(không có)'} | content="${giaoDich.noiDung}" | thucNhan=${soTienGiaoDichBigInt.toString()}${qrKhopNoiDung ? ` | qrYeuCau=${qrKhopNoiDung.so_tien.toString()} (${qrKhopNoiDung.noi_dung_ck})` : ''}`,
    );

    const chiNhanhMacDinh =
      qrKhopNoiDung?.chi_nhanh_id ||
      (await this.prisma.chiNhanh.findFirst({ select: { id: true } }))?.id;

    await this.prisma.$transaction(async (tx) => {
      await tx.giaoDichNganHang.create({
        data: {
          ma_giao_dich: giaoDich.maGiaoDich,
          thoi_gian: giaoDich.thoiGian,
          so_tien: soTienGiaoDichBigInt,
          noi_dung: giaoDich.noiDung,
          trang_thai_khop: 'KHONG_KHOP',
        },
      });

      if (chiNhanhMacDinh) {
        let lyDoKhongKhop = 'Nội dung chuyển khoản không khớp với bất kỳ mã QR đang chờ nào';
        if (qrKhopNoiDung) {
          if (qrKhopNoiDung.thoi_gian_het_han.getTime() < hienTai.getTime()) {
            lyDoKhongKhop = `Tiền về sau khi mã QR (${qrKhopNoiDung.noi_dung_ck}) đã hết hạn`;
          } else if (soTienGiaoDichBigInt < qrKhopNoiDung.so_tien) {
            lyDoKhongKhop = `Thiếu tiền cho mã QR (${qrKhopNoiDung.noi_dung_ck}): yêu cầu ${qrKhopNoiDung.so_tien.toString()} đ, thực nhận ${soTienGiaoDichBigInt.toString()} đ`;
          }
        }

        await tx.canhBao.create({
          data: {
            chi_nhanh_id: chiNhanhMacDinh,
            loai: LoaiCanhBao.GIAO_DICH_KHONG_KHOP,
            nhom_thong_bao: NhomThongBao.DON_HANG,
            muc_do_nghiem_trong: MucDoNghiemTrong.CANH_BAO,
            tieu_de: 'Giao dịch SePay không khớp hóa đơn',
            muc_do: 1,
            noi_dung: `[SePay] Giao dịch ${giaoDich.maGiaoDich} (${giaoDich.soTien.toString()} đ - "${giaoDich.noiDung}") không khớp: ${lyDoKhongKhop}`,
          },
        });
      }
    });

    return {
      daXuLy: true,
      trungLap: false,
      trangThaiKhop: 'KHONG_KHOP',
      lyDo: lyDoLog,
    };
  }

  /**
   * FR-TT-04: Nhân viên / Quản lý xác nhận tay QR (bắt buộc nhập lý do)
   */
  async xacNhanTayQr(
    chiNhanhId: string,
    nguoiXacNhanId: string,
    id: string,
    dto: XacNhanTayQrDto,
  ) {
    if (!dto.lyDo || !dto.lyDo.trim()) {
      throw new UnprocessableEntityException({
        maLoi: 'THIEU_LY_DO',
        thongDiep: 'Bắt buộc nhập lý do khi xác nhận thanh toán QR bằng tay',
      });
    }

    const qr = await this.prisma.chuyenKhoanQR.findFirst({
      where: { id, chi_nhanh_id: chiNhanhId },
    });
    if (!qr) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy yêu cầu thanh toán QR',
      });
    }

    if (qr.trang_thai_qr !== TrangThaiQR.CHO_THANH_TOAN) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: `Chỉ có thể xác nhận tay mã QR đang ở trạng thái CHO_THANH_TOAN (hiện tại: ${qr.trang_thai_qr})`,
      });
    }

    const capNhat = await this.prisma.$transaction(async (tx) => {
      const banGhi = await tx.chuyenKhoanQR.update({
        where: { id: qr.id },
        data: {
          trang_thai_qr: TrangThaiQR.XAC_NHAN_TAY,
          tu_dong: false,
          ly_do_xac_nhan_tay: dto.lyDo.trim(),
          nguoi_xac_nhan_id: nguoiXacNhanId,
          phien_ban: { increment: 1 },
        },
      });

      await tx.nhatKyHeThong.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: nguoiXacNhanId,
          hanh_dong: 'XAC_NHAN_QR_TAY',
          doi_tuong: 'chuyen_khoan_qr',
          doi_tuong_id: qr.id,
          gia_tri_truoc: { trangThaiQr: qr.trang_thai_qr },
          gia_tri_sau: {
            trangThaiQr: TrangThaiQR.XAC_NHAN_TAY,
            tuDong: false,
            soTien: Number(qr.so_tien),
          },
          ly_do: dto.lyDo.trim(),
          may_id: qr.may_id,
        },
      });

      await tx.suKienOutbox.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ten_su_kien: 'ThanhToanQRXacNhan',
          noi_dung: {
            chuyenKhoanQrId: banGhi.id,
            soTien: Number(banGhi.so_tien),
            maGiaoDich: null,
            tuDong: false,
            mayId: banGhi.may_id,
          },
        },
      });

      return banGhi;
    });

    const hdDaLuu = await this.tuDongLuuHoaDonChoQr(capNhat);

    this.realtimeGateway.phatThanhToanQrXacNhan(capNhat.may_id, {
      qrId: capNhat.id,
      soTien: Number(capNhat.so_tien),
      maGiaoDich: null,
      tuDong: false,
      hoaDonId: hdDaLuu?.hoaDonId ?? capNhat.hoa_don_id ?? null,
      maHoaDon: hdDaLuu?.maHoaDon ?? null,
    });

    return this.chuanHoaQr(
      { ...capNhat, hoa_don_id: hdDaLuu?.hoaDonId ?? capNhat.hoa_don_id },
      hdDaLuu?.maHoaDon ?? null,
    );
  }

  /**
   * FR-TT-05: Hủy mã QR đang chờ thanh toán
   */
  async huyQr(chiNhanhId: string, id: string) {
    const qr = await this.prisma.chuyenKhoanQR.findFirst({
      where: { id, chi_nhanh_id: chiNhanhId },
    });
    if (!qr) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Không tìm thấy yêu cầu thanh toán QR',
      });
    }

    if (qr.trang_thai_qr !== TrangThaiQR.CHO_THANH_TOAN) {
      throw new ConflictException({
        maLoi: 'TRANG_THAI_KHONG_HOP_LE',
        thongDiep: `Không thể hủy mã QR ở trạng thái ${qr.trang_thai_qr}`,
      });
    }

    const capNhat = await this.prisma.chuyenKhoanQR.update({
      where: { id: qr.id },
      data: {
        trang_thai_qr: TrangThaiQR.DA_HUY,
        phien_ban: { increment: 1 },
      },
    });

    return this.chuanHoaQr(capNhat);
  }

  /**
   * FR-TT-05: Job quét và đánh dấu HET_HAN các mã QR quá thời gian hiệu lực
   */
  async chayJobHetHanQr() {
    const batDau = new Date();
    const ketQua = await this.prisma.chuyenKhoanQR.updateMany({
      where: {
        trang_thai_qr: TrangThaiQR.CHO_THANH_TOAN,
        thoi_gian_het_han: { lt: batDau },
      },
      data: {
        trang_thai_qr: TrangThaiQR.HET_HAN,
      },
    });

    await this.prisma.lanChayJob.create({
      data: {
        ten_job: 'het-han-qr',
        bat_dau_luc: batDau,
        ket_thuc_luc: new Date(),
        trang_thai: 'THANH_CONG',
        ket_qua: { soQrHetHan: ketQua.count },
      },
    });

    return { soQrHetHan: ketQua.count };
  }

  private chuanHoaQr(
    qr: {
      id: string;
      ma_qr: string;
      noi_dung_ck: string;
      so_tien: bigint;
      trang_thai_qr: TrangThaiQR;
      thoi_gian_het_han: Date;
      ma_giao_dich: string | null;
      tu_dong: boolean;
      ly_do_xac_nhan_tay: string | null;
      nguoi_xac_nhan_id: string | null;
      may_id: string;
      hoa_don_id?: string | null;
    },
    maHoaDon?: string | null,
  ) {
    return {
      id: qr.id,
      maQR: qr.ma_qr,
      noiDungCK: qr.noi_dung_ck,
      soTien: Number(qr.so_tien),
      trangThai: qr.trang_thai_qr,
      thoiGianHetHan: qr.thoi_gian_het_han.toISOString(),
      maGiaoDich: qr.ma_giao_dich,
      tuDong: qr.tu_dong,
      lyDoXacNhanTay: qr.ly_do_xac_nhan_tay,
      nguoiXacNhanId: qr.nguoi_xac_nhan_id,
      mayId: qr.may_id,
      hoaDonId: qr.hoa_don_id ?? null,
      maHoaDon: maHoaDon ?? null,
    };
  }
}
