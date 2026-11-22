import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import * as fs from 'fs';
import PgBoss from 'pg-boss';
import { PrismaService } from '../../common/prisma/prisma.service';
import { KhoService } from '../kho/kho.service';
import { KiemKeService } from '../kiem-ke/kiem-ke.service';
import { KhachHangService } from '../khach-hang/khach-hang.service';
import { ThanhToanService } from '../thanh-toan/thanh-toan.service';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import {
  GhiNhanSaoLuuDto,
  KiemThuAiDto,
  PhanHoiAiDto,
} from './dto/van-hanh.dto';
import { AiProcessManagerService } from './ai-process-manager.service';
import {
  LoaiCanhBao,
  NhomThongBao,
  MucDoNghiemTrong,
} from '@prisma/client';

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
    @Optional()
    private readonly aiProcessManager?: AiProcessManagerService,
  ) { }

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
      ai: this.aiProcessManager?.layTrangThai() ?? null,
    };
  }

  async layTrangThaiAi() {
    if (!this.aiProcessManager) {
      return {
        trangThai: 'KHONG_KHA_DUNG' as const,
        url: (process.env.AI_URL || 'http://127.0.0.1:8000').replace(/\/+$/, ''),
        duongDanThucThi: null,
        daTuKhoiChay: false,
        modelLoaded: false,
        faissVectors: 0,
        patchcoreBanks: 0,
        thoiGianWarmupMs: null,
        thongBao: 'Trình quản lý tiến trình AI chưa được nạp.',
        capNhatLuc: new Date().toISOString(),
      };
    }
    return this.aiProcessManager.dongBoTrangThaiNhanh();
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
   * Nếu bản ghi đã có giao dịch lịch sử (lỗi FK P2003), tự động đánh dấu da_xoa_vinh_vien_luc = now()
   * để ẩn hoàn toàn khỏi danh mục & thùng rác trong khi vẫn bảo toàn báo cáo lịch sử.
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

    const xoaHetHanTrongBang = async (
      delegate: {
        findMany(args: any): Promise<Array<{ id: string }>>;
        delete(args: any): Promise<unknown>;
        update(args: any): Promise<unknown>;
      },
      xuLySauKhiAn?: (id: string) => Promise<void>,
    ) => {
      const ds = await delegate.findMany({
        where: {
          ...(chiNhanhId ? { chi_nhanh_id: chiNhanhId } : {}),
          da_xoa_luc: { lt: mocThoiGian },
          da_xoa_vinh_vien_luc: null,
        },
        select: { id: true },
      });
      let daXoa = 0;
      let daAnLichSu = 0;
      let boQuaDoRangBuoc = 0;
      for (const item of ds) {
        try {
          await delegate.delete({ where: { id: item.id } });
          daXoa += 1;
        } catch {
          try {
            await delegate.update({
              where: { id: item.id },
              data: { da_xoa_vinh_vien_luc: new Date() },
            });
            if (xuLySauKhiAn) {
              await xuLySauKhiAn(item.id);
            }
            daAnLichSu += 1;
          } catch {
            boQuaDoRangBuoc += 1;
          }
        }
      }
      return { daXoa, daAnLichSu, boQuaDoRangBuoc };
    };

    const anDonViKhiXoaHang = async (hangHoaId: string) => {
      const dsDonVi = await this.prisma.donViQuyDoi.findMany({
        where: { hang_hoa_id: hangHoaId, da_xoa_vinh_vien_luc: null },
        select: { id: true },
      });
      const now = new Date();
      for (const dv of dsDonVi) {
        try {
          await this.prisma.donViQuyDoi.delete({ where: { id: dv.id } });
        } catch {
          await this.prisma.donViQuyDoi.update({
            where: { id: dv.id },
            data: { da_xoa_vinh_vien_luc: now },
          });
        }
      }
    };

    const ketQua = {
      mucVoucher: await xoaHetHanTrongBang(this.prisma.mucVoucher),
      khuyenMai: await xoaHetHanTrongBang(this.prisma.khuyenMai),
      khachHang: await xoaHetHanTrongBang(this.prisma.khachHang),
      nhaCungCap: await xoaHetHanTrongBang(this.prisma.nhaCungCap),
      hangHoa: await xoaHetHanTrongBang(this.prisma.hangHoa, anDonViKhiXoaHang),
      nhomHang: await xoaHetHanTrongBang(this.prisma.nhomHang),
    };

    const tongDaXoa = Object.values(ketQua).reduce(
      (s, r) => s + r.daXoa + r.daAnLichSu,
      0,
    );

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
          nhom_thong_bao: NhomThongBao.HE_THONG,
          muc_do_nghiem_trong: MucDoNghiemTrong.KHAN_CAP,
          tieu_de: 'Lỗi sao lưu cơ sở dữ liệu',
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

  private giaiMaAnhBase64(anhBase64?: string): {
    buffer: Buffer;
    mimeType: string;
  } | null {
    if (!anhBase64 || !anhBase64.trim()) return null;
    const raw = anhBase64.trim();
    const match = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    const mimeType = match ? match[1] : 'image/jpeg';
    const b64 = match ? match[2] : raw;
    try {
      const buffer = Buffer.from(b64, 'base64');
      if (buffer.length === 0) return null;
      return { buffer, mimeType };
    } catch {
      return null;
    }
  }

  private chuyenDoiKetQuaInspect(
    dto: KiemThuAiDto,
    data: Record<string, any>,
    batDau: number,
  ) {
    const detections: Array<Record<string, any>> = Array.isArray(data.detections)
      ? data.detections
      : [];
    const nguongDat =
      dto.nhomHang === 'THUC_PHAM'
        ? 0.85
        : dto.nhomHang === 'GIA_DUNG'
          ? 0.8
          : 0.75;
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    const thoiGianXuLyMs = Number(data.elapsed_ms ?? Date.now() - batDau);
    const anhKhoanhVung =
      typeof data.annotated_image === 'string'
        ? data.annotated_image
        : undefined;

    if (detections.length === 0) {
      return {
        nhomHang: dto.nhomHang,
        diemTongHop: 0,
        nguongDat,
        ketLuan: 'LOI' as const,
        khongPhatHienVatThe: true,
        lyDoLoi: [
          'Không phát hiện thấy sản phẩm nào trong khung hình. Vui lòng đặt sản phẩm vào giữa khung ngắm và chụp lại.',
        ],
        nhanDien: undefined,
        tieuChi: [
          {
            maTieuChi: 'dinh_danh_faiss',
            tenTieuChi: 'Định danh sản phẩm (DINOv2 + FAISS)',
            trongSo: 0.35,
            diemSo: 0,
            nguongToiThieu: 0.68,
            datYeuCau: false,
          },
          {
            maTieuChi: 'phat_hien_loi_yolo',
            tenTieuChi: 'Kiểm tra khuyết tật ngoại quan (YOLO)',
            trongSo: 0.35,
            diemSo: 0,
            nguongToiThieu: 0.75,
            datYeuCau: false,
          },
          {
            maTieuChi: 'bat_thuong_patchcore',
            tenTieuChi: 'Độ toàn vẹn bề mặt (PatchCore)',
            trongSo: 0.3,
            diemSo: 0,
            nguongToiThieu: 0.75,
            datYeuCau: false,
          },
        ],
        anhKhoanhVung,
        chiTietPhatHien: [],
        nguonKetQua: 'AI_SERVICE' as const,
        thoiGianXuLyMs,
      };
    }

    const detChinh =
      detections.find((d) => Boolean(d.is_defective)) || detections[0];
    const simScore = clamp01(Number(detChinh.sim_score ?? 0));
    const anomScore = Number(detChinh.anomaly_score ?? 0);
    const thresh = Number(detChinh.threshold ?? 0.55);
    const yoloDefects: string[] = Array.isArray(detChinh.yolo_defects)
      ? detChinh.yolo_defects.map(String)
      : [];

    const diemPatchCore =
      thresh > 0
        ? anomScore <= thresh
          ? clamp01(1 - 0.2 * (anomScore / thresh))
          : clamp01(0.75 * (thresh / Math.max(anomScore, 1e-6)))
        : detChinh.is_defective
          ? 0.5
          : 0.95;

    const diemYolo =
      yoloDefects.length === 0
        ? 0.98
        : clamp01(0.7 - 0.15 * yoloDefects.length);

    const diemTongHop = Number(
      (0.35 * simScore + 0.35 * diemYolo + 0.3 * diemPatchCore).toFixed(3),
    );
    const coLoi = Boolean(data.has_defect);
    const lyDoLoi: string[] = [];

    if (coLoi) {
      for (const d of detections) {
        const tenSp = String(d.name || d.product_key || 'Sản phẩm');
        const dsLoiYolo: string[] = Array.isArray(d.yolo_defects)
          ? d.yolo_defects.map(String)
          : [];
        for (const l of dsLoiYolo) {
          lyDoLoi.push(`${tenSp}: ${l}`);
        }
        const aScore = Number(d.anomaly_score ?? 0);
        const aThresh = Number(d.threshold ?? 0.55);
        if (Boolean(d.is_defective) && aScore > aThresh) {
          lyDoLoi.push(
            `${tenSp}: Bất thường bề mặt PatchCore (${aScore.toFixed(2)} > ngưỡng ${aThresh.toFixed(2)})`,
          );
        }
      }
      if (lyDoLoi.length === 0) {
        lyDoLoi.push('Phát hiện bất thường ngoại quan trên sản phẩm.');
      }
    }

    return {
      nhomHang: dto.nhomHang,
      diemTongHop,
      nguongDat,
      ketLuan: coLoi ? ('LOI' as const) : ('DAT' as const),
      khongPhatHienVatThe: false,
      lyDoLoi,
      nhanDien: {
        tenSanPhanGoiY: String(detChinh.name || 'Sản phẩm chưa đăng ký'),
        maHangGoiY: detChinh.product_key
          ? String(detChinh.product_key)
          : undefined,
        maVachPhatHien: undefined,
        doTinCayNhanDien: simScore,
      },
      tieuChi: [
        {
          maTieuChi: 'dinh_danh_faiss',
          tenTieuChi: 'Định danh sản phẩm (DINOv2 + FAISS)',
          trongSo: 0.35,
          diemSo: Number(simScore.toFixed(3)),
          nguongToiThieu: 0.68,
          datYeuCau: simScore >= 0.68,
        },
        {
          maTieuChi: 'phat_hien_loi_yolo',
          tenTieuChi: 'Kiểm tra khuyết tật ngoại quan (YOLO)',
          trongSo: 0.35,
          diemSo: Number(diemYolo.toFixed(3)),
          nguongToiThieu: 0.75,
          datYeuCau: yoloDefects.length === 0,
          ghiChu:
            yoloDefects.length > 0 ? yoloDefects.join(', ') : 'Không có vết lỗi',
        },
        {
          maTieuChi: 'bat_thuong_patchcore',
          tenTieuChi: 'Độ toàn vẹn bề mặt (PatchCore)',
          trongSo: 0.3,
          diemSo: Number(diemPatchCore.toFixed(3)),
          nguongToiThieu: 0.75,
          datYeuCau: anomScore <= thresh,
          ghiChu: `Điểm ${anomScore.toFixed(2)} / Ngưỡng ${thresh.toFixed(2)}`,
        },
      ],
      anhKhoanhVung,
      chiTietPhatHien: detections.map((d) => ({
        productKey: d.product_key ? String(d.product_key) : null,
        name: String(d.name || 'Chưa định danh'),
        simScore: Number(d.sim_score ?? 0),
        isDefective: Boolean(d.is_defective),
        yoloDefects: Array.isArray(d.yolo_defects)
          ? d.yolo_defects.map(String)
          : [],
        anomalyScore: Number(d.anomaly_score ?? 0),
        threshold: Number(d.threshold ?? 0.55),
        heatmapImage:
          typeof d.heatmap_image === 'string' ? d.heatmap_image : undefined,
      })),
      nguonKetQua: 'AI_SERVICE' as const,
      thoiGianXuLyMs,
    };
  }

  /**
   * Chuyển tiếp yêu cầu kiểm thử ngoại quan tới AI Service (POST ${AI_URL}/api/inspect),
   * hoặc tự động fallback sang Mock Engine khi AI service offline / timeout (SRS Mục 8.5).
   */
  async kiemThuNgoaiQuan(dto: KiemThuAiDto) {
    const aiUrl = (
      this.aiProcessManager?.layAiUrl() ||
      process.env.AI_URL ||
      'http://127.0.0.1:8000'
    ).replace(/\/+$/, '');
    const batDau = Date.now();

    // 1. Thử gọi tới FastAPI /api/inspect (multipart/form-data) nếu không ép kết quả kiểm thử
    if (!dto.epKetQua) {
      const anhDecoded = this.giaiMaAnhBase64(dto.anhBase64);
      if (anhDecoded) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 10000);
          const formData = new FormData();
          formData.append(
            'file',
            new Blob([new Uint8Array(anhDecoded.buffer)], {
              type: anhDecoded.mimeType,
            }),
            'frame.jpg',
          );
          formData.append(
            'include_annotated_image',
            String(dto.kemAnhKhoanhVung ?? true),
          );
          formData.append(
            'include_heatmap',
            String(dto.kemBanDoNhiet ?? false),
          );
          if (
            dto.nguongTuyChinh !== undefined &&
            Number.isFinite(dto.nguongTuyChinh)
          ) {
            formData.append('custom_threshold', String(dto.nguongTuyChinh));
          }

          const res = await fetch(`${aiUrl}/api/inspect`, {
            method: 'POST',
            body: formData,
            signal: controller.signal,
          });
          clearTimeout(timeoutId);

          if (res.ok) {
            const data = (await res.json()) as Record<string, any>;
            return this.chuyenDoiKetQuaInspect(dto, data, batDau);
          }
        } catch {
          // Fallback tự động xuống Mock Inspection Engine bên dưới
        }
      }
    }

    // 2. Mock Fallback Engine chuẩn xác theo công thức và ngưỡng của 3 nhóm hàng
    const laDat = dto.epKetQua ? dto.epKetQua === 'DAT' : true;

    if (dto.nhomHang === 'THUC_PHAM') {
      const baoBi = laDat ? 0.92 : 0.68;
      const maVach = laDat ? 0.95 : 0.65;
      const hanDung = laDat ? 0.88 : 0.6;
      const diemTong = Number(
        (0.4 * baoBi + 0.35 * maVach + 0.25 * hanDung).toFixed(3),
      );
      const ketLuan = diemTong >= 0.85 && baoBi >= 0.8 ? 'DAT' : 'LOI';

      return {
        nhomHang: dto.nhomHang,
        diemTongHop: diemTong,
        nguongDat: 0.85,
        ketLuan,
        lyDoLoi:
          ketLuan === 'LOI'
            ? [
              'Bao bì có dấu hiệu móp méo / rách mép',
              'Mã vạch mờ khó nhận diện',
            ]
            : [],
        nhanDien: {
          tenSanPhanGoiY: 'Sữa tươi tiệt trùng Vinamilk 1L',
          maHangGoiY: 'SUA001',
          maVachPhatHien: '8934673100112',
          doTinCayNhanDien: 0.94,
        },
        tieuChi: [
          {
            maTieuChi: 'bao_bi',
            tenTieuChi: 'Độ nguyên vẹn bao bì',
            trongSo: 0.4,
            diemSo: baoBi,
            nguongToiThieu: 0.8,
            datYeuCau: baoBi >= 0.8,
          },
          {
            maTieuChi: 'ma_vach',
            tenTieuChi: 'Mã vạch & Đối soát danh mục',
            trongSo: 0.35,
            diemSo: maVach,
            nguongToiThieu: 0.7,
            datYeuCau: maVach >= 0.7,
          },
          {
            maTieuChi: 'han_dung',
            tenTieuChi: 'Độ sắc nét NSX/HSD',
            trongSo: 0.25,
            diemSo: hanDung,
            nguongToiThieu: 0.7,
            datYeuCau: hanDung >= 0.7,
          },
        ],
        nguonKetQua: 'GIA_LAP_MOCK',
        thoiGianXuLyMs: Date.now() - batDau,
      };
    }

    if (dto.nhomHang === 'GIA_DUNG') {
      const hinhDang = laDat ? 0.89 : 0.71;
      const nhanMac = laDat ? 0.91 : 0.64;
      const beMat = laDat ? 0.86 : 0.68;
      const diemTong = Number(
        (0.5 * hinhDang + 0.35 * nhanMac + 0.15 * beMat).toFixed(3),
      );
      const ketLuan = diemTong >= 0.8 && hinhDang >= 0.75 ? 'DAT' : 'LOI';

      return {
        nhomHang: dto.nhomHang,
        diemTongHop: diemTong,
        nguongDat: 0.8,
        ketLuan,
        lyDoLoi:
          ketLuan === 'LOI'
            ? [
              'Sai lệch hình khối chuẩn (nguy cơ móp nắp)',
              'Tem nhãn trầy xước',
            ]
            : [],
        nhanDien: {
          tenSanPhanGoiY: 'Nước rửa chén Sunlight Chanh 750g',
          maHangGoiY: 'GD002',
          maVachPhatHien: '8934868112001',
          doTinCayNhanDien: 0.91,
        },
        tieuChi: [
          {
            maTieuChi: 'hinh_dang',
            tenTieuChi: 'Đường nét & Hình dáng chuẩn',
            trongSo: 0.5,
            diemSo: hinhDang,
            nguongToiThieu: 0.75,
            datYeuCau: hinhDang >= 0.75,
          },
          {
            maTieuChi: 'nhan_mac',
            tenTieuChi: 'Nhãn mác & Tem tiếng Việt',
            trongSo: 0.35,
            diemSo: nhanMac,
            nguongToiThieu: 0.7,
            datYeuCau: nhanMac >= 0.7,
          },
          {
            maTieuChi: 'be_mat',
            tenTieuChi: 'Độ nhẵn bóng & Không nứt vỡ',
            trongSo: 0.15,
            diemSo: beMat,
            nguongToiThieu: 0.7,
            datYeuCau: beMat >= 0.7,
          },
        ],
        nguonKetQua: 'GIA_LAP_MOCK',
        thoiGianXuLyMs: Date.now() - batDau,
      };
    }

    // RAU_CU
    const tuoiMoi = laDat ? 0.93 : 0.62;
    const chungLoai = laDat ? 0.9 : 0.72;
    const khongKhuyetTat = laDat ? 0.87 : 0.55;
    const diemTong = Number(
      (0.45 * tuoiMoi + 0.35 * chungLoai + 0.2 * khongKhuyetTat).toFixed(3),
    );
    const ketLuan = diemTong >= 0.75 && tuoiMoi >= 0.7 ? 'DAT' : 'LOI';

    return {
      nhomHang: dto.nhomHang,
      diemTongHop: diemTong,
      nguongDat: 0.75,
      ketLuan,
      lyDoLoi:
        ketLuan === 'LOI'
          ? [
            'Phát hiện đốm thâm dập trên vỏ',
            'Sắc tố màu ngả vàng / héo úa',
          ]
          : [],
      nhanDien: {
        tenSanPhanGoiY: 'Táo Envy New Zealand (Hàng cân ký)',
        maHangGoiY: 'TAO001',
        maVachPhatHien: '8930000000222',
        doTinCayNhanDien: 0.92,
      },
      tieuChi: [
        {
          maTieuChi: 'tuoi_moi',
          tenTieuChi: 'Độ tươi mới & Màu sắc tươi sáng',
          trongSo: 0.45,
          diemSo: tuoiMoi,
          nguongToiThieu: 0.7,
          datYeuCau: tuoiMoi >= 0.7,
        },
        {
          maTieuChi: 'chung_loai',
          tenTieuChi: 'Độ đồng đều & Định danh chủng loại',
          trongSo: 0.35,
          diemSo: chungLoai,
          nguongToiThieu: 0.7,
          datYeuCau: chungLoai >= 0.7,
        },
        {
          maTieuChi: 'khong_khuyet_tat',
          tenTieuChi: 'Không dập nát / nấm mốc',
          trongSo: 0.2,
          diemSo: khongKhuyetTat,
          nguongToiThieu: 0.75,
          datYeuCau: khongKhuyetTat >= 0.75,
        },
      ],
      nguonKetQua: 'GIA_LAP_MOCK',
      thoiGianXuLyMs: Date.now() - batDau,
    };
  }

  /**
   * Chuyển tiếp phản hồi Active Learning (Thưởng/Phạt) từ POS sang AI server (POST /api/feedback).
   */
  async guiPhanHoiAi(dto: PhanHoiAiDto) {
    const aiUrl = (
      this.aiProcessManager?.layAiUrl() ||
      process.env.AI_URL ||
      'http://127.0.0.1:8000'
    ).replace(/\/+$/, '');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(`${aiUrl}/api/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: dto.cheDo,
          defect_class_id: dto.maLopLoi ?? null,
        }),
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => ({}))) as Record<string, any>;

      if (!res.ok) {
        const detail = json.detail as Record<string, any> | undefined;
        return {
          thanhCong: false,
          thongDiep:
            detail?.message ||
            json.message ||
            `AI server từ chối phản hồi (HTTP ${res.status}).`,
        };
      }

      return {
        thanhCong: true,
        thongDiep:
          json.data?.msg || 'Đã gửi phản hồi huấn luyện cho AI thành công.',
        duLieu: json.data ?? null,
      };
    } catch {
      return {
        thanhCong: false,
        thongDiep:
          'Không thể gửi phản hồi vì dịch vụ AI Camera trực tuyến hiện chưa sẵn sàng.',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
