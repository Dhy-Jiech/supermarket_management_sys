import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as fs from 'fs';
import PgBoss from 'pg-boss';
import { PrismaService } from '../../common/prisma/prisma.service';
import { KhoService } from '../kho/kho.service';
import { KiemKeService } from '../kiem-ke/kiem-ke.service';
import { KhachHangService } from '../khach-hang/khach-hang.service';
import { ThanhToanService } from '../thanh-toan/thanh-toan.service';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import { GhiNhanSaoLuuDto } from './dto/van-hanh.dto';
import { LoaiCanhBao } from '@prisma/client';

@Injectable()
export class VanHanhService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(VanHanhService.name);
  private boss: PgBoss | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly khoService: KhoService,
    private readonly kiemKeService: KiemKeService,
    private readonly khachHangService: KhachHangService,
    private readonly thanhToanService: ThanhToanService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async onModuleInit() {
    if (process.env.NODE_ENV === 'test' || !process.env.DATABASE_URL) {
      return;
    }
    try {
      this.boss = new PgBoss(process.env.DATABASE_URL);
      this.boss.on('error', (err) => {
        this.logger.warn(`pg-boss lỗi nền: ${err.message}`);
      });
      await this.boss.start();
      await this.boss.createQueue('don-dep-thung-rac');
      await this.boss.schedule('don-dep-thung-rac', '0 2 * * *', {});
      await this.boss.work('don-dep-thung-rac', async () => {
        await this.donDepDuLieuDaXoa();
      });
    } catch (err) {
      this.logger.warn(
        `Không thể khởi chạy lịch pg-boss dọn thùng rác: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async onModuleDestroy() {
    if (this.boss) {
      try {
        await this.boss.stop({ graceful: false });
      } catch {
        // Bỏ qua lỗi khi tắt
      }
      this.boss = null;
    }
  }

  /**
   * GET /api/v1/suc-khoe (SRS 4.5 & NFR-12):
   * - POS kiểm tra mỗi 5 giây; sau 3 lần lỗi liên tiếp coi là offline.
   * - Kiểm tra kết nối CSDL PostgreSQL, hàng đợi su_kien_outbox tồn đọng và dung lượng ổ đĩa trống.
   */
  async kiemTraSucKhoe() {
    let trangThaiCsdl = 'OK';
    let hangDoiOutboxChuaPhat = 0;

    try {
      await this.prisma.$queryRaw`SELECT 1;`;
      hangDoiOutboxChuaPhat = await this.prisma.suKienOutbox.count({
        where: { da_phat_luc: null },
      });
    } catch {
      trangThaiCsdl = 'LOI_KET_NOI';
    }

    let diaTrongMb = 0;
    try {
      const stat = fs.statfsSync(process.cwd());
      diaTrongMb = Math.floor(
        (Number(stat.bavail) * Number(stat.bsize)) / (1024 * 1024),
      );
    } catch {
      diaTrongMb = -1;
    }

    const lanSaoLuuGanNhat = await this.prisma.lanChayJob.findFirst({
      where: { ten_job: 'sao-luu' },
      orderBy: { bat_dau_luc: 'desc' },
    });

    const trangThai =
      trangThaiCsdl === 'OK' && (diaTrongMb === -1 || diaTrongMb > 500)
        ? 'TOT'
        : 'CANH_BAO';

    return {
      trangThai,
      thoiGian: new Date().toISOString(),
      phienBanApi: process.env.API_VERSION || '1.0.0',
      phienBanToiThieuPos: process.env.MIN_POS_VERSION || '1.0.0',
      csdl: trangThaiCsdl,
      hangDoiOutboxChuaPhat,
      diaTrongMb,
      lanSaoLuuGanNhat: lanSaoLuuGanNhat
        ? {
            thoiGian: lanSaoLuuGanNhat.bat_dau_luc.toISOString(),
            trangThai: lanSaoLuuGanNhat.trang_thai,
          }
        : null,
    };
  }

  /**
   * Worker đồng bộ su_kien_outbox (SRS 4.2 & 4.3 job dong-bo-outbox):
   * Đọc các dòng chưa phát (da_phat_luc IS NULL), đẩy thông báo qua RealtimeGateway và đánh dấu da_phat_luc.
   * Xử lý idempotent để an toàn khi khởi động lại sau mất điện.
   */
  async dongBoOutbox(chiNhanhId?: string, gioiHan = 1000) {
    const danhSachChuaPhat = await this.prisma.suKienOutbox.findMany({
      where: {
        da_phat_luc: null,
        ...(chiNhanhId ? { chi_nhanh_id: chiNhanhId } : {}),
      },
      orderBy: { tao_luc: 'asc' },
      take: Math.min(5000, Math.max(1, gioiHan)),
    });

    if (danhSachChuaPhat.length === 0) {
      return {
        soSuKienDaPhat: 0,
        thoiGianChay: new Date().toISOString(),
      };
    }

    for (const sk of danhSachChuaPhat) {
      const noiDung: any = sk.noi_dung || {};

      switch (sk.ten_su_kien) {
        case 'CanDate':
          this.realtimeGateway.phatCanhBaoQuanLy('canh-bao.can-date', noiDung);
          break;
        case 'TonThap':
          this.realtimeGateway.phatCanhBaoQuanLy('canh-bao.ton-thap', noiDung);
          break;
        case 'DanhSachSoatHanDaLap':
          this.realtimeGateway.server
            ?.to('vai-tro:NHAN_VIEN')
            .emit('soat-han.danh-sach-san-sang', noiDung);
          break;
        case 'CaDaKet':
          if (noiDung.coChenhLechVuotNguong) {
            this.realtimeGateway.phatCaChoXacNhan({
              caId: noiDung.caId,
              tongChenhLech: Number(noiDung.tongChenhLech || 0),
            });
          }
          break;
        case 'BanHangXong':
        case 'DoiTraHoanTat':
        case 'HoaDonDaHuy':
        case 'DieuChinhDuocDuyet':
        case 'HuyHangXacNhan':
          this.realtimeGateway.phatCanhBaoQuanLy(
            `su-kien.${sk.ten_su_kien}`,
            noiDung,
          );
          break;
        default:
          this.realtimeGateway.phatCanhBaoQuanLy(
            `outbox.${sk.ten_su_kien}`,
            noiDung,
          );
          break;
      }
    }

    const ids = danhSachChuaPhat.map((sk) => sk.id);
    const capNhat = await this.prisma.suKienOutbox.updateMany({
      where: {
        id: { in: ids },
        da_phat_luc: null,
      },
      data: {
        da_phat_luc: new Date(),
        so_lan_thu: { increment: 1 },
      },
    });

    return {
      soSuKienDaPhat: capNhat.count,
      thoiGianChay: new Date().toISOString(),
    };
  }

  /**
   * Chạy bù các job hàng ngày khi khởi động máy chủ nếu hôm nay chưa chạy (SRS 4.3):
   * - Kiểm tra bảng lan_chay_job xem hôm nay đã có bản ghi THANH_CONG của 'quet-han-su-dung' chưa.
   * - Nếu chưa chạy thì tự động chạy bù và lập danh sách soát hạn kệ trong ngày.
   */
  async chayBuKhiKhoiDong(chiNhanhId: string) {
    const dauNgayHomNay = new Date();
    dauNgayHomNay.setHours(0, 0, 0, 0);

    const daChayQuetHanHomNay = await this.prisma.lanChayJob.findFirst({
      where: {
        ten_job: 'quet-han-su-dung',
        trang_thai: 'THANH_CONG',
        bat_dau_luc: { gte: dauNgayHomNay },
      },
    });

    const cacJobDaChayBu: string[] = [];

    if (!daChayQuetHanHomNay) {
      await this.khoService.jobQuetHanSuDung(chiNhanhId);
      cacJobDaChayBu.push('quet-han-su-dung');
    }

    // Luôn dọn các QR quá hạn và các bản ghi giữ điểm quá hạn 30 phút khi khởi động
    await this.thanhToanService.chayJobHetHanQr();
    await this.khachHangService.jobHoanDiemGiuQuaHan(chiNhanhId);
    await this.dongBoOutbox(chiNhanhId);
    await this.donDepDuLieuDaXoa(chiNhanhId);

    return {
      daChayBuQuetHan: !daChayQuetHanHomNay,
      cacJobDaChayBu,
      thoiGianKiemTra: new Date().toISOString(),
    };
  }

  /**
   * Dọn dẹp & xóa vĩnh viễn dữ liệu đã xóa mềm quá số ngày cấu hình (he_thong.so_ngay_luu_thung_rac, mặc định 30 ngày).
   * Bỏ qua các bản ghi đang có ràng buộc khóa ngoại lịch sử (hóa đơn, sổ cái tồn...).
   */
  async donDepDuLieuDaXoa(chiNhanhId?: string) {
    const batDauLuc = new Date();
    const cauHinh = await this.prisma.cauHinh.findFirst({
      where: {
        ten_tham_so: 'he_thong.so_ngay_luu_thung_rac',
        ...(chiNhanhId ? { chi_nhanh_id: chiNhanhId } : {}),
      },
    });
    const soNgayParsed = Number(cauHinh?.gia_tri ?? 30);
    const soNgayLuu =
      Number.isFinite(soNgayParsed) && soNgayParsed >= 1
        ? Math.floor(soNgayParsed)
        : 30;
    const mocThoiGian = new Date(Date.now() - soNgayLuu * 24 * 60 * 60 * 1000);

    const xoaHetHanTrongBang = async (delegate: {
      findMany(args: any): Promise<Array<{ id: string }>>;
      delete(args: any): Promise<unknown>;
    }) => {
      const ds = await delegate.findMany({
        where: {
          ...(chiNhanhId ? { chi_nhanh_id: chiNhanhId } : {}),
          da_xoa_luc: { lt: mocThoiGian },
        },
        select: { id: true },
      });
      let daXoa = 0;
      let boQuaDoRangBuoc = 0;
      for (const item of ds) {
        try {
          await delegate.delete({ where: { id: item.id } });
          daXoa += 1;
        } catch {
          boQuaDoRangBuoc += 1;
        }
      }
      return { daXoa, boQuaDoRangBuoc };
    };

    const ketQua = {
      mucVoucher: await xoaHetHanTrongBang(this.prisma.mucVoucher),
      khuyenMai: await xoaHetHanTrongBang(this.prisma.khuyenMai),
      khachHang: await xoaHetHanTrongBang(this.prisma.khachHang),
      nhaCungCap: await xoaHetHanTrongBang(this.prisma.nhaCungCap),
      hangHoa: await xoaHetHanTrongBang(this.prisma.hangHoa),
      nhomHang: await xoaHetHanTrongBang(this.prisma.nhomHang),
    };

    const tongDaXoa = Object.values(ketQua).reduce((s, r) => s + r.daXoa, 0);

    await this.prisma.lanChayJob.create({
      data: {
        ten_job: 'don-dep-thung-rac',
        bat_dau_luc: batDauLuc,
        ket_thuc_luc: new Date(),
        trang_thai: 'THANH_CONG',
        ket_qua: {
          soNgayLuu,
          mocThoiGian: mocThoiGian.toISOString(),
          tongDaXoa,
          chiTiet: ketQua,
        },
      },
    });

    return {
      soNgayLuu,
      mocThoiGian: mocThoiGian.toISOString(),
      tongDaXoa,
      chiTiet: ketQua,
    };
  }

  /**
   * Ghi nhận kết quả chạy sao lưu pg_dump (SRS 4.3 job sao-luu & mục 10.4, NFR-13):
   * - Nếu sao lưu lỗi (thanhCong = false), tạo cảnh báo cho quản lý để xử lý ngay.
   */
  async ghiNhanKetQuaSaoLuu(chiNhanhId: string, dto: GhiNhanSaoLuuDto) {
    const batDauLuc = new Date();
    const trangThai = dto.thanhCong ? 'THANH_CONG' : 'THAT_BAI';

    const lanChay = await this.prisma.lanChayJob.create({
      data: {
        ten_job: 'sao-luu',
        bat_dau_luc: batDauLuc,
        ket_thuc_luc: new Date(),
        trang_thai: trangThai,
        ket_qua: {
          thanhCong: dto.thanhCong,
          duongDanTep: dto.duongDanTep ?? null,
          kichThuocByte: dto.kichThuocByte ?? null,
          thongBaoLoi: dto.thongBaoLoi ?? null,
        },
      },
    });

    let canhBaoLoi = null;
    if (!dto.thanhCong) {
      canhBaoLoi = await this.prisma.canhBao.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          loai: LoaiCanhBao.TON_THAP,
          muc_do: 3,
          noi_dung: `[SRS 10.4 - LỖI SAO LƯU CSDL] Tiến trình sao lưu pg_dump thất bại: ${dto.thongBaoLoi || 'Không rõ nguyên nhân'}. Vui lòng kiểm tra ổ đĩa sao lưu ngoài máy chủ ngay.`,
        },
      });
      this.realtimeGateway.phatCanhBaoQuanLy('canh-bao.sao-luu-loi', {
        canhBaoId: canhBaoLoi.id,
        noiDung: canhBaoLoi.noi_dung,
      });
    }

    return {
      lanChayJob: lanChay,
      canhBaoLoi,
    };
  }

  /**
   * Tra cứu lịch sử chạy các tác vụ nền (bảng lan_chay_job — NFR-13)
   */
  async layDanhSachLanChayJob(tenJob?: string, gioiHan = 50) {
    return this.prisma.lanChayJob.findMany({
      where: {
        ...(tenJob ? { ten_job: tenJob } : {}),
      },
      orderBy: { bat_dau_luc: 'desc' },
      take: Math.min(200, Math.max(1, Number(gioiHan))),
    });
  }
}