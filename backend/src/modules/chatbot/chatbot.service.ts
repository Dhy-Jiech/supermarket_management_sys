import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import * as crypto from 'crypto';
import {
  TrangThaiLo,
  TrangThaiDonHang,
  VaiTroTinNhanChatbot,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { BaoCaoPhanTichService } from '../bao-cao/bao-cao-phan-tich.service';
import { GuiTinNhanChatbotDto } from './dto/chatbot.dto';

export const SYSTEM_PROMPT_MAC_DINH = `Bạn là Trợ lý Quản trị Nội bộ của Hệ thống Quản lý Siêu thị Mini KeyMart.
QUY TẮC BẮT BUỘC (TUYỆT ĐỐI KHÔNG VI PHẠM):
1. Bạn có các công cụ (tools) truy vấn trực tiếp dữ liệu thật từ cùng nguồn tính toán với Báo cáo & Tổng quan của KeyMart. Bắt buộc gọi đúng công cụ cần thiết trước khi trả lời bất kỳ câu hỏi số liệu nào.
2. CHỈ được phép sử dụng nguyên văn số liệu trả về từ công cụ hệ thống (tên sản phẩm, đơn vị cơ sở, số lượng bán đã quy đổi, doanh thu, thứ hạng, khoảng ngày). TUYỆT ĐỐI KHÔNG tự bịa đặt con số, KHÔNG tự đảo thứ hạng, KHÔNG tự cộng/trừ lại sai khác với JSON công cụ.
3. Luôn ghi rõ khoảng thời gian đang thống kê (VD: hôm nay dd/MM/yyyy, 7 ngày gần nhất...) và tiêu chí xếp hạng (theo số lượng quy đổi về đơn vị cơ sở hoặc theo doanh thu).
4. Nếu câu hỏi nằm ngoài nghiệp vụ quản trị siêu thị hoặc công cụ trả về danh sách rỗng, trả lời thẳng thắn rằng hệ thống chưa có dữ liệu phát sinh trong kỳ đó.
5. Trả lời bằng tiếng Việt có dấu, rõ ràng, súc tích, ưu tiên bảng Markdown cho số liệu và kèm nhận xét/gợi ý hành động thực tế cho người quản lý.`;

const KHOA_CAU_HINH_PROMPT = 'chatbot.system_prompt';
const TTL_DU_LIEU_MS = 10 * 1000;
const TTL_PHAN_HOI_MS = 15 * 1000;
const GIOI_HAN_CACHE = 500;

interface MucCache<T> {
  giaTri: T;
  hetHanLuc: number;
}

type KhoangThoiGian = 'HOM_NAY' | '7_NGAY' | 'TUAN_NAY' | '30_NGAY' | 'THANG_NAY';
type YDinhChatbot =
  | 'DOANH_THU'
  | 'BAN_CHAY'
  | 'KHACH_HANG'
  | 'SAP_HET_TON'
  | 'CAN_DATE_FEFO'
  | 'NHAP_HANG_NCC'
  | 'KHUYEN_MAI'
  | 'CA_NHAN_VIEN'
  | 'HUONG_DAN'
  | 'TRA_CUU_SAN_PHAM'
  | 'TONG_QUAN';

function boDauTiengViet(chuoi: string): string {
  return chuoi
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function dinhDangTien(soTien: number | bigint): string {
  return `${Math.round(Number(soTien)).toLocaleString('vi-VN')} đ`;
}

function dinhDangYmdVn(msVnUtc: number): string {
  const d = new Date(msVnUtc);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dinhDangDmyTuYmd(ymd: string): string {
  const [y, m, d] = ymd.split('-');
  if (!y || !m || !d) return ymd;
  return `${d}/${m}/${y}`;
}

function layMocThoiGianVn(khoang: KhoangThoiGian): {
  tuNgay: Date;
  denNgay: Date;
  tuNgayYmd: string;
  denNgayYmd: string;
  nhan: string;
} {
  const now = new Date();
  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const vnNow = new Date(now.getTime() + vnOffsetMs);
  const year = vnNow.getUTCFullYear();
  const month = vnNow.getUTCMonth();
  const date = vnNow.getUTCDate();
  const todayStartVnMs = Date.UTC(year, month, date, 0, 0, 0, 0);
  const denNgayYmd = dinhDangYmdVn(todayStartVnMs);

  let startVnUtcMs: number;
  let nhan: string;
  if (khoang === '7_NGAY') {
    startVnUtcMs = Date.UTC(year, month, date - 6, 0, 0, 0, 0);
    nhan = '7 ngày gần nhất';
  } else if (khoang === 'TUAN_NAY') {
    const day = vnNow.getUTCDay();
    const diffToMon = day === 0 ? 6 : day - 1;
    startVnUtcMs = Date.UTC(year, month, date - diffToMon, 0, 0, 0, 0);
    nhan = 'tuần này';
  } else if (khoang === '30_NGAY') {
    startVnUtcMs = Date.UTC(year, month, date - 29, 0, 0, 0, 0);
    nhan = '30 ngày gần nhất';
  } else if (khoang === 'THANG_NAY') {
    startVnUtcMs = Date.UTC(year, month, 1, 0, 0, 0, 0);
    nhan = 'tháng này';
  } else {
    startVnUtcMs = todayStartVnMs;
    nhan = 'hôm nay';
  }

  return {
    tuNgay: new Date(startVnUtcMs - vnOffsetMs),
    denNgay: now,
    tuNgayYmd: dinhDangYmdVn(startVnUtcMs),
    denNgayYmd,
    nhan,
  };
}

const KHAI_BAO_CONG_CU = [
  {
    name: 'truy_van_doanh_thu_va_don_hang',
    description:
      'Lấy tổng doanh thu thuần (đã trừ hoàn trả), số hóa đơn hoàn thành, giá trị trung bình đơn (AOV) và số sản phẩm/đơn (UPT) khớp 100% trang Báo cáo theo hôm nay, 7 ngày, tuần này, 30 ngày hoặc tháng này.',
    parameters: {
      type: 'OBJECT',
      properties: {
        khoangThoiGian: {
          type: 'STRING',
          enum: ['HOM_NAY', '7_NGAY', 'TUAN_NAY', '30_NGAY', 'THANG_NAY'],
          description: 'Khoảng thời gian thống kê (mặc định HOM_NAY)',
        },
      },
    },
  },
  {
    name: 'truy_van_san_pham_ban_chay',
    description:
      'Lấy danh sách Top sản phẩm bán chạy nhất hoặc bán chậm nhất khớp 100% màn hình Báo cáo (số lượng bán ĐÃ quy đổi theo hệ số quy đổi đơn vị về đơn vị cơ sở).',
    parameters: {
      type: 'OBJECT',
      properties: {
        khoangThoiGian: {
          type: 'STRING',
          enum: ['HOM_NAY', '7_NGAY', 'TUAN_NAY', '30_NGAY', 'THANG_NAY'],
          description: 'Khoảng thời gian thống kê (mặc định HOM_NAY nếu hỏi hôm nay)',
        },
        gioiHan: {
          type: 'INTEGER',
          description: 'Số sản phẩm cần lấy (mặc định 10)',
        },
        tieuChi: {
          type: 'STRING',
          enum: ['soLuong', 'doanhThu'],
          description: 'Tiêu chí xếp hạng: soLuong (mặc định) hoặc doanhThu',
        },
        loai: {
          type: 'STRING',
          enum: ['BAN_CHAY', 'BAN_CHAM'],
          description: 'BAN_CHAY (mặc định) hoặc BAN_CHAM',
        },
      },
    },
  },
  {
    name: 'truy_van_khach_hang',
    description:
      'Lấy danh sách khách hàng thành viên, số điện thoại, điểm tích lũy, số đơn hàng đã mua. Có thể lọc theo tên hoặc SĐT.',
    parameters: {
      type: 'OBJECT',
      properties: {
        tuKhoa: {
          type: 'STRING',
          description: 'Tên hoặc số điện thoại khách hàng (tùy chọn)',
        },
        gioiHan: {
          type: 'INTEGER',
          description: 'Số khách hàng tối đa (mặc định 10)',
        },
      },
    },
  },
  {
    name: 'truy_van_ton_kho_va_san_pham',
    description:
      'Tra cứu sản phẩm theo tên/mã/mã vạch hoặc lấy danh sách sản phẩm sắp hết tồn kho (tồn hiện tại <= tồn tối thiểu).',
    parameters: {
      type: 'OBJECT',
      properties: {
        tuKhoa: {
          type: 'STRING',
          description: 'Tên, mã hàng hoặc mã vạch cần tìm (tùy chọn)',
        },
        chiSapHet: {
          type: 'BOOLEAN',
          description: 'Nếu true thì chỉ lọc các sản phẩm chạm ngưỡng tồn thấp',
        },
      },
    },
  },
  {
    name: 'truy_van_lo_hang_fefo',
    description:
      'Lấy danh sách lô hàng đã hết hạn hoặc sắp cận date (FEFO) kèm số lượng tồn và ngày hết hạn.',
    parameters: {
      type: 'OBJECT',
      properties: {
        soNgayToi: {
          type: 'INTEGER',
          description: 'Số ngày tới để quét hạn sử dụng (mặc định 30)',
        },
      },
    },
  },
  {
    name: 'truy_van_nhap_hang_va_ncc',
    description:
      'Lấy tình trạng các đơn đặt hàng NCC đang xử lý và danh sách công nợ nhà cung cấp.',
    parameters: {
      type: 'OBJECT',
      properties: {},
    },
  },
  {
    name: 'truy_van_khuyen_mai',
    description:
      'Lấy danh sách chương trình khuyến mãi đang hiệu lực (tên, phạm vi, mức giảm, ngày hết hạn).',
    parameters: {
      type: 'OBJECT',
      properties: {},
    },
  },
  {
    name: 'truy_van_ca_lam_viec_va_nhan_vien',
    description:
      'Lấy thông tin các ca làm việc đang mở/gần đây và danh sách nhân viên/tài khoản trong chi nhánh.',
    parameters: {
      type: 'OBJECT',
      properties: {},
    },
  },
  {
    name: 'truy_van_canh_bao_chua_doc',
    description:
      'Lấy thống kê và danh sách các thông báo/cảnh báo chưa đọc mới nhất (tồn kho, FEFO, đơn hàng, mua hàng, hệ thống).',
    parameters: {
      type: 'OBJECT',
      properties: {
        gioiHan: {
          type: 'INTEGER',
          description: 'Số cảnh báo mới nhất cần lấy (mặc định 10)',
        },
      },
    },
  },
];

@Injectable()
export class ChatbotService {
  private readonly logger = new Logger(ChatbotService.name);
  private readonly boDemDuLieu = new Map<string, MucCache<Record<string, any>>>();
  private readonly boDemPhanHoi = new Map<
    string,
    MucCache<{ noiDung: string; nguonXuLy: string }>
  >();
  private tongLuotHoi = 0;
  private soLuotHitCachePhanHoi = 0;
  private soLuotHitCacheDuLieu = 0;
  private loiLlmGanNhat: string | null = null;

  private readonly baoCaoPhanTich: BaoCaoPhanTichService;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() baoCaoPhanTich?: BaoCaoPhanTichService,
  ) {
    this.baoCaoPhanTich = baoCaoPhanTich ?? new BaoCaoPhanTichService(prisma);
  }

  private layThongTinLlmTuEnv(): {
    nhaCungCap: 'GROQ' | 'GEMINI' | 'OPENAI' | 'NONE';
    apiKey: string;
    model: string | null;
    baseUrl: string | null;
  } {
    const aiKey = process.env.AI_API_KEY?.trim();
    const aiModel = process.env.AI_MODEL?.trim();
    const aiProvider = process.env.AI_PROVIDER?.trim().toLowerCase();
    const aiBaseUrl = process.env.AI_BASE_URL?.trim();

    if (aiKey) {
      if (
        aiProvider === 'groq' ||
        aiKey.startsWith('gsk_') ||
        (aiModel &&
          !aiModel.startsWith('gpt-') &&
          !aiModel.startsWith('gemini-'))
      ) {
        return {
          nhaCungCap: 'GROQ',
          apiKey: aiKey,
          model: aiModel || 'llama-3.3-70b-versatile',
          baseUrl: aiBaseUrl || 'https://api.groq.com/openai/v1',
        };
      }
      if (
        aiProvider === 'gemini' ||
        aiKey.startsWith('AIza') ||
        aiModel?.startsWith('gemini-')
      ) {
        return {
          nhaCungCap: 'GEMINI',
          apiKey: aiKey,
          model: aiModel || 'gemini-3.8-flash',
          baseUrl: null,
        };
      }
      return {
        nhaCungCap: 'OPENAI',
        apiKey: aiKey,
        model: aiModel || process.env.OPENAI_MODEL || 'gpt-4o-mini',
        baseUrl:
          aiBaseUrl || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
      };
    }

    const groqKey = process.env.GROQ_API_KEY?.trim();
    if (groqKey) {
      return {
        nhaCungCap: 'GROQ',
        apiKey: groqKey,
        model: process.env.GROQ_MODEL || aiModel || 'llama-3.3-70b-versatile',
        baseUrl: aiBaseUrl || 'https://api.groq.com/openai/v1',
      };
    }

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey) {
      return {
        nhaCungCap: 'GEMINI',
        apiKey: geminiKey,
        model: process.env.GEMINI_MODEL || aiModel || 'gemini-3.8-flash',
        baseUrl: null,
      };
    }

    const openaiKey = process.env.OPENAI_API_KEY?.trim();
    if (openaiKey) {
      return {
        nhaCungCap: 'OPENAI',
        apiKey: openaiKey,
        model: process.env.OPENAI_MODEL || aiModel || 'gpt-4o-mini',
        baseUrl:
          aiBaseUrl || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
      };
    }

    return {
      nhaCungCap: 'NONE',
      apiKey: '',
      model: null,
      baseUrl: null,
    };
  }

  async layCauHinhChatbot(chiNhanhId: string) {
    const cauHinh = await this.prisma.cauHinh.findUnique({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: KHOA_CAU_HINH_PROMPT,
        },
      },
    });
    const systemPrompt = cauHinh?.gia_tri?.trim() || SYSTEM_PROMPT_MAC_DINH;
    const tyLeTietKiemPhanTram =
      this.tongLuotHoi > 0
        ? Math.round((this.soLuotHitCachePhanHoi / this.tongLuotHoi) * 100)
        : 0;

    const llm = this.layThongTinLlmTuEnv();

    return {
      systemPrompt,
      systemPromptMacDinh: SYSTEM_PROMPT_MAC_DINH,
      trangThaiLlm: {
        daCauHinhKey: llm.nhaCungCap !== 'NONE',
        nhaCungCap: llm.nhaCungCap,
        model: llm.model,
        loiGanNhat: this.loiLlmGanNhat,
      },
      thongKeCache: {
        tongLuotHoi: this.tongLuotHoi,
        soLuotHitCachePhanHoi: this.soLuotHitCachePhanHoi,
        soLuotHitCacheDuLieu: this.soLuotHitCacheDuLieu,
        soMucCachePhanHoi: this.boDemPhanHoi.size,
        soMucCacheDuLieu: this.boDemDuLieu.size,
        tyLeTietKiemPhanTram,
      },
    };
  }

  async capNhatSystemPrompt(
    chiNhanhId: string,
    systemPrompt: string,
    nguoiSua?: string,
  ) {
    const noiDungSach = systemPrompt.trim();
    await this.prisma.cauHinh.upsert({
      where: {
        chi_nhanh_id_ten_tham_so: {
          chi_nhanh_id: chiNhanhId,
          ten_tham_so: KHOA_CAU_HINH_PROMPT,
        },
      },
      update: {
        gia_tri: noiDungSach,
        tao_boi: nguoiSua || 'QUAN_LY',
      },
      create: {
        chi_nhanh_id: chiNhanhId,
        nhom: 'chatbot',
        ten_tham_so: KHOA_CAU_HINH_PROMPT,
        gia_tri: noiDungSach,
        kieu: 'STRING',
        mo_ta: 'System Prompt chỉ dẫn Chatbot chỉ trả lời dựa trên dữ liệu thật của hệ thống',
        tao_boi: nguoiSua || 'QUAN_LY',
      },
    });

    this.xoaCache(chiNhanhId);
    return this.layCauHinhChatbot(chiNhanhId);
  }

  xoaCache(chiNhanhId?: string) {
    if (!chiNhanhId) {
      this.boDemDuLieu.clear();
      this.boDemPhanHoi.clear();
      return { daXoa: true };
    }
    for (const key of this.boDemDuLieu.keys()) {
      if (key.startsWith(`${chiNhanhId}:`)) this.boDemDuLieu.delete(key);
    }
    for (const key of this.boDemPhanHoi.keys()) {
      if (key.startsWith(`${chiNhanhId}:`)) this.boDemPhanHoi.delete(key);
    }
    return { daXoa: true };
  }

  private datCache<T>(
    map: Map<string, MucCache<T>>,
    key: string,
    giaTri: T,
    ttlMs: number,
  ) {
    if (map.size >= GIOI_HAN_CACHE) {
      const oldestKey = map.keys().next().value;
      if (oldestKey) map.delete(oldestKey);
    }
    map.set(key, { giaTri, hetHanLuc: Date.now() + ttlMs });
  }

  private layCache<T>(map: Map<string, MucCache<T>>, key: string): T | null {
    const item = map.get(key);
    if (!item) return null;
    if (Date.now() > item.hetHanLuc) {
      map.delete(key);
      return null;
    }
    return item.giaTri;
  }

  async layLichSu(
    chiNhanhId: string,
    taiKhoanId: string,
    phienId?: string,
  ) {
    const danhSachPhien = await this.prisma.phienTroChuyen.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        tai_khoan_id: taiKhoanId,
        da_xoa_luc: null,
      },
      orderBy: { cap_nhat_luc: 'desc' },
      take: 10,
      select: {
        id: true,
        tieu_de: true,
        tao_luc: true,
        cap_nhat_luc: true,
      },
    });

    const phienHienTai = phienId
      ? danhSachPhien.find((p) => p.id === phienId) ??
      (await this.prisma.phienTroChuyen.findFirst({
        where: {
          id: phienId,
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: taiKhoanId,
          da_xoa_luc: null,
        },
        select: {
          id: true,
          tieu_de: true,
          tao_luc: true,
          cap_nhat_luc: true,
        },
      }))
      : danhSachPhien[0] ?? null;

    const tinNhans = phienHienTai
      ? await this.prisma.tinNhanTroChuyen.findMany({
        where: { phien_id: phienHienTai.id },
        orderBy: { tao_luc: 'asc' },
        select: {
          id: true,
          vai_tro: true,
          noi_dung: true,
          nguon_xu_ly: true,
          tao_luc: true,
        },
      })
      : [];

    return {
      phienHienTai,
      danhSachPhien,
      tinNhans,
    };
  }

  async taoPhienMoi(
    chiNhanhId: string,
    taiKhoanId: string,
    taoBoi?: string,
  ) {
    return this.prisma.phienTroChuyen.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        tai_khoan_id: taiKhoanId,
        tieu_de: 'Cuộc trò chuyện mới',
        tao_boi: taoBoi || taiKhoanId,
      },
      select: {
        id: true,
        tieu_de: true,
        tao_luc: true,
        cap_nhat_luc: true,
      },
    });
  }

  async xoaPhien(
    chiNhanhId: string,
    taiKhoanId: string,
    phienId?: string,
  ) {
    const where: any = {
      chi_nhanh_id: chiNhanhId,
      tai_khoan_id: taiKhoanId,
      da_xoa_luc: null,
    };
    if (phienId) {
      where.id = phienId;
    }

    const res = await this.prisma.phienTroChuyen.updateMany({
      where,
      data: { da_xoa_luc: new Date() },
    });

    return {
      daXoa: res.count,
      phienId: phienId ?? null,
    };
  }

  async guiTinNhan(
    chiNhanhId: string,
    taiKhoanId: string,
    taoBoi: string | undefined,
    dto: GuiTinNhanChatbotDto,
  ) {
    let phien = dto.phienId
      ? await this.prisma.phienTroChuyen.findFirst({
        where: {
          id: dto.phienId,
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: taiKhoanId,
          da_xoa_luc: null,
        },
      })
      : await this.prisma.phienTroChuyen.findFirst({
        where: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: taiKhoanId,
          da_xoa_luc: null,
        },
        orderBy: { cap_nhat_luc: 'desc' },
      });

    if (dto.phienId && !phien) {
      throw new NotFoundException({
        maLoi: 'KHONG_TIM_THAY',
        thongDiep: 'Phiên trò chuyện không tồn tại hoặc đã bị xóa',
      });
    }

    if (!phien) {
      phien = await this.prisma.phienTroChuyen.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          tai_khoan_id: taiKhoanId,
          tieu_de: dto.noiDung.trim().slice(0, 80),
          tao_boi: taoBoi || taiKhoanId,
        },
      });
    } else if (phien.tieu_de === 'Cuộc trò chuyện mới') {
      await this.prisma.phienTroChuyen.update({
        where: { id: phien.id },
        data: { tieu_de: dto.noiDung.trim().slice(0, 80) },
      });
    }

    const tinNguoiDung = await this.prisma.tinNhanTroChuyen.create({
      data: {
        phien_id: phien.id,
        chi_nhanh_id: chiNhanhId,
        vai_tro: VaiTroTinNhanChatbot.NGUOI_DUNG,
        noi_dung: dto.noiDung.trim(),
        tao_boi: taoBoi || taiKhoanId,
      },
    });

    this.tongLuotHoi++;
    const { systemPrompt } = await this.layCauHinhChatbot(chiNhanhId);

    // Lấy dữ liệu thô theo phút (bucket 1 phút) để làm cacheKey chính xác cho Response Cache
    const phutHienTai = Math.floor(Date.now() / TTL_PHAN_HOI_MS);
    const promptHash = crypto
      .createHash('sha256')
      .update(systemPrompt)
      .digest('hex')
      .slice(0, 8);
    const cacheKey = `${chiNhanhId}:${boDauTiengViet(dto.noiDung)}:${promptHash}:${phutHienTai}`;
    const cacheHit = this.layCache(this.boDemPhanHoi, cacheKey);

    let ketQua: { noiDung: string; nguonXuLy: string; duLieu?: any };
    if (cacheHit) {
      this.soLuotHitCachePhanHoi++;
      ketQua = { noiDung: cacheHit.noiDung, nguonXuLy: 'CACHE_NOI_BO' };
    } else {
      ketQua = await this.xuLyHoiDapThongMinh(
        chiNhanhId,
        phien.id,
        dto.noiDung,
        systemPrompt,
      );
      if (!ketQua.noiDung.includes('⚠️ Không thể kết nối LLM')) {
        this.datCache(
          this.boDemPhanHoi,
          cacheKey,
          { noiDung: ketQua.noiDung, nguonXuLy: ketQua.nguonXuLy },
          TTL_PHAN_HOI_MS,
        );
      }
    }

    const tinTroLy = await this.prisma.tinNhanTroChuyen.create({
      data: {
        phien_id: phien.id,
        chi_nhanh_id: chiNhanhId,
        vai_tro: VaiTroTinNhanChatbot.TRO_LY,
        noi_dung: ketQua.noiDung,
        nguon_xu_ly: ketQua.nguonXuLy,
        du_lieu_kem: (ketQua.duLieu ?? null) as any,
        tao_boi: 'CHATBOT',
      },
    });

    await this.prisma.phienTroChuyen.update({
      where: { id: phien.id },
      data: { cap_nhat_luc: new Date() },
    });

    return {
      phienId: phien.id,
      tinNguoiDung: {
        id: tinNguoiDung.id,
        vai_tro: tinNguoiDung.vai_tro,
        noi_dung: tinNguoiDung.noi_dung,
        tao_luc: tinNguoiDung.tao_luc,
      },
      tinTroLy: {
        id: tinTroLy.id,
        vai_tro: tinTroLy.vai_tro,
        noi_dung: tinTroLy.noi_dung,
        nguon_xu_ly: tinTroLy.nguon_xu_ly,
        tao_luc: tinTroLy.tao_luc,
      },
    };
  }

  private async xuLyHoiDapThongMinh(
    chiNhanhId: string,
    phienId: string,
    cauHoi: string,
    systemPrompt: string,
  ): Promise<{ noiDung: string; nguonXuLy: string; duLieu?: any }> {
    const llm = this.layThongTinLlmTuEnv();

    // 1. Khi có API Key và không phải môi trường test -> dùng Function Calling thật
    if (process.env.NODE_ENV !== 'test' && llm.nhaCungCap !== 'NONE') {
      const lichSuGan = await this.prisma.tinNhanTroChuyen.findMany({
        where: { phien_id: phienId },
        orderBy: { tao_luc: 'desc' },
        take: 3,
        select: { vai_tro: true, noi_dung: true },
      });
      // Bỏ tin nhắn user mới nhất vừa tạo để tránh lặp
      const hoiThoaiTruoc = lichSuGan.slice(1).reverse();

      try {
        if (llm.nhaCungCap === 'GEMINI') {
          const kq = await this.chayGeminiFunctionCalling(
            chiNhanhId,
            cauHoi,
            systemPrompt,
            hoiThoaiTruoc,
            llm.apiKey,
            llm.model || 'gemini-3.8-flash',
          );
          this.loiLlmGanNhat = null;
          return kq;
        }
        if (llm.nhaCungCap === 'GROQ' || llm.nhaCungCap === 'OPENAI') {
          const kq = await this.chayOpenAiFunctionCalling(
            chiNhanhId,
            cauHoi,
            systemPrompt,
            hoiThoaiTruoc,
            llm.apiKey,
            llm.baseUrl || 'https://api.openai.com/v1',
            llm.model || 'gpt-4o-mini',
            llm.nhaCungCap,
          );
          this.loiLlmGanNhat = null;
          return kq;
        }
      } catch (err) {
        const msg = (err as Error).message || 'Lỗi không xác định khi gọi LLM';
        this.loiLlmGanNhat = msg;
        this.logger.error(`Lỗi gọi LLM Function Calling: ${msg}`);

        // Trả về dữ liệu fallback KÈM thông báo lỗi rõ ràng để người dùng biết lý do
        const fallback = await this.traLoiNoiBoFallback(chiNhanhId, cauHoi);
        return {
          noiDung: `${fallback.noiDung}\n\n---\n> ⚠️ Không thể kết nối LLM (${msg}). Đang hiển thị kết quả tra cứu nội bộ.`,
          nguonXuLy: 'CSDL_NOI_BO',
          duLieu: fallback.duLieu,
        };
      }
    }

    // 2. Không có API Key hoặc đang chạy test -> dùng bộ phân tích đa intent nội bộ
    return this.traLoiNoiBoFallback(chiNhanhId, cauHoi);
  }

  private async goiGeminiApiCoThuLai(
    modelChinh: string,
    geminiKey: string,
    payload: Record<string, any>,
  ): Promise<any> {
    const goiMotLan = async (
      model: string,
      timeoutMs = 6000,
    ): Promise<{ ok: boolean; status: number; text?: string; json?: any }> => {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          return { ok: false, status: res.status, text: await res.text() };
        }
        return { ok: true, status: res.status, json: await res.json() };
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          return {
            ok: false,
            status: 408,
            text: `Timeout chờ phản hồi từ Gemini (${Math.round(timeoutMs / 1000)}s)`,
          };
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    };

    const maTamThoi = new Set([408, 429, 500, 502, 503, 504]);
    const kq = await goiMotLan(modelChinh, 6000);
    if (kq.ok) return kq.json;

    const loiChinh = new Error(
      `Gemini HTTP ${kq.status}: ${(kq.text || '').slice(0, 180)}`,
    );
    if (!maTamThoi.has(kq.status)) {
      throw loiChinh;
    }

    if (modelChinh === 'gemini-3.8-flash') {
      this.logger.warn(
        `Gemini (${modelChinh}) gặp HTTP ${kq.status}, chuyển nhanh sang gemini-3.8-flash-lite...`,
      );
      const kqDuPhong = await goiMotLan('gemini-3.8-flash-lite', 5000);
      if (kqDuPhong.ok) return kqDuPhong.json;
    }

    throw loiChinh;
  }

  private async chayGeminiFunctionCalling(
    chiNhanhId: string,
    cauHoi: string,
    systemPrompt: string,
    hoiThoaiTruoc: { vai_tro: VaiTroTinNhanChatbot; noi_dung: string }[],
    geminiKey: string,
    model = process.env.AI_MODEL || process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  ): Promise<{ noiDung: string; nguonXuLy: string; duLieu: any }> {

    const contents: any[] = hoiThoaiTruoc.map((t) => ({
      role: t.vai_tro === VaiTroTinNhanChatbot.NGUOI_DUNG ? 'user' : 'model',
      parts: [{ text: t.noi_dung }],
    }));
    contents.push({ role: 'user', parts: [{ text: cauHoi }] });

    const duLieuThuThap: Record<string, any> = {};

    for (let vong = 0; vong < 4; vong++) {
      const json = await this.goiGeminiApiCoThuLai(model, geminiKey, {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        tools: [{ functionDeclarations: KHAI_BAO_CONG_CU }],
        generationConfig: { temperature: 0.1 },
        contents,
      });

      const candidate = json?.candidates?.[0];
      const parts = candidate?.content?.parts || [];
      const functionCalls = parts.filter((p: any) => p.functionCall);

      if (functionCalls.length === 0) {
        const text = parts
          .map((p: any) => p.text || '')
          .join('')
          .trim();
        if (!text) {
          throw new Error('Gemini không trả về nội dung văn bản');
        }
        return {
          noiDung: text,
          nguonXuLy: 'HYBRID_GEMINI',
          duLieu: duLieuThuThap,
        };
      }

      contents.push({ role: 'model', parts });
      const responseParts: any[] = [];
      for (const part of functionCalls) {
        const { name, args } = part.functionCall;
        const kqTool = await this.thucThiCongCuCoCache(
          chiNhanhId,
          name,
          args || {},
        );
        duLieuThuThap[name] = kqTool;
        responseParts.push({
          functionResponse: {
            name,
            response: { result: kqTool },
          },
        });
      }
      contents.push({ role: 'user', parts: responseParts });
    }

    throw new Error('Vượt quá số vòng gọi công cụ Gemini');
  }

  private async chayOpenAiFunctionCalling(
    chiNhanhId: string,
    cauHoi: string,
    systemPrompt: string,
    hoiThoaiTruoc: { vai_tro: VaiTroTinNhanChatbot; noi_dung: string }[],
    apiKey: string,
    baseUrl = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    model = process.env.OPENAI_MODEL || 'gpt-4o-mini',
    nhaCungCap: 'GROQ' | 'OPENAI' = 'OPENAI',
  ): Promise<{ noiDung: string; nguonXuLy: string; duLieu: any }> {
    const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;

    const toolsOpenAi = KHAI_BAO_CONG_CU.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: {
          type: 'object',
          properties: Object.fromEntries(
            Object.entries(t.parameters.properties || {}).map(([k, v]: any) => [
              k,
              { ...v, type: String(v.type).toLowerCase() },
            ]),
          ),
        },
      },
    }));

    const messages: any[] = [
      { role: 'system', content: systemPrompt },
      ...hoiThoaiTruoc.map((t) => ({
        role:
          t.vai_tro === VaiTroTinNhanChatbot.NGUOI_DUNG ? 'user' : 'assistant',
        content: t.noi_dung,
      })),
      { role: 'user', content: cauHoi },
    ];

    const duLieuThuThap: Record<string, any> = {};

    for (let vong = 0; vong < 4; vong++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      let json: any;
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          signal: controller.signal,
          body: JSON.stringify({
            model,
            messages,
            tools: toolsOpenAi,
            temperature: 0.1,
          }),
        });
        if (!res.ok) {
          const errText = await res.text();
          throw new Error(
            `${nhaCungCap} HTTP ${res.status}: ${errText.slice(0, 180)}`,
          );
        }
        json = await res.json();
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          throw new Error(`Timeout chờ phản hồi từ ${nhaCungCap} (10s)`);
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }

      const msg = json?.choices?.[0]?.message;
      if (!msg?.tool_calls?.length) {
        const text = msg?.content?.trim();
        if (!text) {
          throw new Error(`${nhaCungCap} không trả về nội dung văn bản`);
        }
        return {
          noiDung: text,
          nguonXuLy: `HYBRID_${nhaCungCap}`,
          duLieu: duLieuThuThap,
        };
      }

      messages.push(msg);
      for (const tc of msg.tool_calls) {
        const name = tc.function.name;
        const args = JSON.parse(tc.function.arguments || '{}');
        const kqTool = await this.thucThiCongCuCoCache(chiNhanhId, name, args);
        duLieuThuThap[name] = kqTool;
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(kqTool),
        });
      }
    }

    throw new Error(`Vượt quá số vòng gọi công cụ ${nhaCungCap}`);
  }

  private async thucThiCongCuCoCache(
    chiNhanhId: string,
    tenCongCu: string,
    args: Record<string, any>,
  ): Promise<Record<string, any>> {
    const cacheKey = `${chiNhanhId}:TOOL:${tenCongCu}:${JSON.stringify(args)}`;
    const cached = this.layCache(this.boDemDuLieu, cacheKey);
    if (cached) {
      this.soLuotHitCacheDuLieu++;
      return cached;
    }

    let kq: Record<string, any>;
    switch (tenCongCu) {
      case 'truy_van_doanh_thu_va_don_hang':
        kq = await this.toolDoanhThu(
          chiNhanhId,
          (args.khoangThoiGian as KhoangThoiGian) || 'HOM_NAY',
        );
        break;
      case 'truy_van_san_pham_ban_chay':
        kq = await this.toolBanChay(
          chiNhanhId,
          (args.khoangThoiGian as KhoangThoiGian) || 'HOM_NAY',
          Number(args.gioiHan || 10),
          args.tieuChi === 'doanhThu' ? 'doanhThu' : 'soLuong',
          args.loai === 'BAN_CHAM' ? 'BAN_CHAM' : 'BAN_CHAY',
        );
        break;
      case 'truy_van_khach_hang':
        kq = await this.toolKhachHang(
          chiNhanhId,
          args.tuKhoa ? String(args.tuKhoa) : undefined,
          Number(args.gioiHan || 10),
        );
        break;
      case 'truy_van_ton_kho_va_san_pham':
        kq = args.chiSapHet
          ? await this.toolSapHetTon(chiNhanhId)
          : await this.toolTraCuuSanPham(
            chiNhanhId,
            args.tuKhoa ? String(args.tuKhoa) : '',
          );
        break;
      case 'truy_van_lo_hang_fefo':
        kq = await this.toolLoHangFefo(chiNhanhId, Number(args.soNgayToi || 30));
        break;
      case 'truy_van_nhap_hang_va_ncc':
        kq = await this.toolNhapHangNcc(chiNhanhId);
        break;
      case 'truy_van_khuyen_mai':
        kq = await this.toolKhuyenMai(chiNhanhId);
        break;
      case 'truy_van_ca_lam_viec_va_nhan_vien':
        kq = await this.toolCaVaNhanVien(chiNhanhId);
        break;
      case 'truy_van_canh_bao_chua_doc':
        kq = await this.toolCanhBaoChuaDoc(chiNhanhId, Number(args.gioiHan || 10));
        break;
      default:
        kq = { thongBao: `Không hỗ trợ công cụ ${tenCongCu}` };
    }

    this.datCache(this.boDemDuLieu, cacheKey, kq, TTL_DU_LIEU_MS);
    return kq;
  }

  // ============================================================================
  // CÁC HÀM TRUY VẤN DỮ LIỆU CHỈ ĐỌC TỪ POSTGRESQL (SINGLE SOURCE OF TRUTH)
  // ============================================================================

  private async toolDoanhThu(chiNhanhId: string, khoang: KhoangThoiGian) {
    const { tuNgayYmd, denNgayYmd, nhan } = layMocThoiGianVn(khoang);
    const bc = await this.baoCaoPhanTich.baoCaoBanHangHieuSuat(chiNhanhId, {
      tuNgay: tuNgayYmd,
      denNgay: denNgayYmd,
      top: '5',
      tieuChiTop: 'soLuong',
    });
    return {
      loai: 'DOANH_THU',
      nhan,
      kyDuLieu: `${dinhDangDmyTuYmd(tuNgayYmd)} – ${dinhDangDmyTuYmd(denNgayYmd)}`,
      soDon: bc.chiSoHoaDon.soHoaDon,
      doanhThu: bc.chiSoHoaDon.doanhThuThuan,
      tongSoLuongBan: bc.chiSoHoaDon.tongSoLuongBan,
      trungBinhDon: bc.chiSoHoaDon.aov,
      upt: bc.chiSoHoaDon.upt,
    };
  }

  private async toolBanChay(
    chiNhanhId: string,
    khoang: KhoangThoiGian,
    gioiHan = 10,
    tieuChi: 'soLuong' | 'doanhThu' = 'soLuong',
    loaiXepHang: 'BAN_CHAY' | 'BAN_CHAM' = 'BAN_CHAY',
  ) {
    const { tuNgayYmd, denNgayYmd, nhan } = layMocThoiGianVn(khoang);
    const top = Math.min(20, Math.max(1, gioiHan));
    const bc = await this.baoCaoPhanTich.baoCaoBanHangHieuSuat(chiNhanhId, {
      tuNgay: tuNgayYmd,
      denNgay: denNgayYmd,
      top: String(top),
      tieuChiTop: tieuChi,
    });
    const nguon =
      loaiXepHang === 'BAN_CHAM'
        ? bc.topBanCham
        : bc.topBanChay.filter((x) => x.soLuongBan > 0);

    return {
      loai: 'BAN_CHAY',
      loaiXepHang,
      tieuChi,
      nhan,
      kyDuLieu: `${dinhDangDmyTuYmd(tuNgayYmd)} – ${dinhDangDmyTuYmd(denNgayYmd)}`,
      luuYDonVi: 'soLuongBan đã quy đổi chính xác về đơn vị cơ sở (nhân he_so_quy_doi), khớp 100% Báo cáo Bán hàng & POS',
      items: nguon.map((item, idx) => ({
        hang: idx + 1,
        maHang: item.maHang,
        maVach: item.maVach || null,
        tenHang: item.tenHang,
        donVi: item.donViCoSo,
        soLuongBan: item.soLuongBan,
        doanhThu: item.doanhThu,
        loiNhuanGop: item.loiNhuanGop,
      })),
    };
  }

  private async toolKhachHang(
    chiNhanhId: string,
    tuKhoa?: string,
    gioiHan = 10,
  ) {
    const khs = await this.prisma.khachHang.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        da_xoa_luc: null,
        da_xoa_vinh_vien_luc: null,
        ...(tuKhoa
          ? {
            OR: [
              { ho_ten: { contains: tuKhoa, mode: 'insensitive' } },
              { so_dien_thoai: { contains: tuKhoa } },
              { ma_kh: { contains: tuKhoa, mode: 'insensitive' } },
            ],
          }
          : {}),
      },
      orderBy: [{ diem_hien_co: 'desc' }, { tao_luc: 'desc' }],
      take: Math.min(20, Math.max(1, gioiHan)),
      select: {
        ma_kh: true,
        ho_ten: true,
        so_dien_thoai: true,
        diem_hien_co: true,
        _count: { select: { hoa_dons: true } },
      },
    });
    const tongKhachHang = await this.prisma.khachHang.count({
      where: {
        chi_nhanh_id: chiNhanhId,
        da_xoa_luc: null,
        da_xoa_vinh_vien_luc: null,
      },
    });

    return {
      loai: 'KHACH_HANG',
      tongKhachHang,
      items: khs.map((k) => ({
        maKh: k.ma_kh,
        hoTen: k.ho_ten || 'Khách chưa đặt tên',
        soDienThoai: k.so_dien_thoai,
        diemHienCo: k.diem_hien_co,
        soDonDaMua: k._count.hoa_dons,
      })),
    };
  }

  private async toolTraCuuSanPham(chiNhanhId: string, tuKhoa: string) {
    const tuLoc = boDauTiengViet(tuKhoa)
      .replace(
        /\b(gia|ban|ton|kho|san|pham|hang|hoa|con|bao|nhieu|la|gi|the|nao|cua|cho|hoi)\b/g,
        ' ',
      )
      .replace(/\s+/g, ' ')
      .trim();
    const hangs = await this.prisma.hangHoa.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        da_xoa_luc: null,
        da_xoa_vinh_vien_luc: null,
        ...(tuLoc
          ? {
            OR: [
              { ten_khong_dau: { contains: tuLoc, mode: 'insensitive' } },
              { ma_hang: { contains: tuLoc, mode: 'insensitive' } },
              { ma_vach: { contains: tuLoc, mode: 'insensitive' } },
            ],
          }
          : {}),
      },
      take: 10,
      select: {
        ma_hang: true,
        ten_hang: true,
        don_vi_co_so: true,
        trang_thai: true,
        don_vi_quy_dois: {
          where: { la_co_so: true, da_xoa_vinh_vien_luc: null },
          take: 1,
          select: { gia_ban: true, gia_nhap: true },
        },
        lo_hangs: {
          where: { so_luong_ton: { gt: 0 } },
          select: { so_luong_ton: true },
        },
      },
    });
    return {
      loai: 'TRA_CUU_SAN_PHAM',
      tuKhoa: tuLoc || 'tổng hợp',
      items: hangs.map((h) => ({
        maHang: h.ma_hang,
        tenHang: h.ten_hang,
        donVi: h.don_vi_co_so,
        trangThai: h.trang_thai,
        giaBan: Number(h.don_vi_quy_dois[0]?.gia_ban ?? 0),
        tonKho: h.lo_hangs.reduce((s, l) => s + Number(l.so_luong_ton), 0),
      })),
    };
  }

  private async toolSapHetTon(chiNhanhId: string) {
    const hangs = await this.prisma.hangHoa.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        da_xoa_luc: null,
        da_xoa_vinh_vien_luc: null,
        trang_thai: 'DANG_BAN',
        ton_toi_thieu: { gt: 0 },
      },
      select: {
        ma_hang: true,
        ten_hang: true,
        don_vi_co_so: true,
        ton_toi_thieu: true,
        lo_hangs: {
          where: {
            so_luong_ton: { gt: 0 },
            trang_thai: { not: TrangThaiLo.HET_HAN },
          },
          select: { so_luong_ton: true },
        },
      },
      take: 100,
    });

    const sapHet = hangs
      .map((h) => {
        const tongTon = h.lo_hangs.reduce(
          (s, l) => s + Number(l.so_luong_ton),
          0,
        );
        const toiThieu = Number(h.ton_toi_thieu);
        return {
          maHang: h.ma_hang,
          tenHang: h.ten_hang,
          donVi: h.don_vi_co_so,
          tongTon,
          tonToiThieu: toiThieu,
        };
      })
      .filter((h) => h.tongTon <= h.tonToiThieu)
      .sort((a, b) => a.tongTon - b.tongTon)
      .slice(0, 10);

    return { loai: 'SAP_HET_TON', items: sapHet };
  }

  private async toolLoHangFefo(chiNhanhId: string, soNgayToi = 30) {
    const hanMoc = new Date(Date.now() + soNgayToi * 24 * 60 * 60 * 1000);
    const loHangs = await this.prisma.loHang.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        so_luong_ton: { gt: 0 },
        OR: [
          {
            trang_thai: {
              in: [
                TrangThaiLo.CAN_DATE_1,
                TrangThaiLo.CAN_DATE_2,
                TrangThaiLo.HET_HAN,
              ],
            },
          },
          { han_su_dung: { lte: hanMoc } },
        ],
      },
      orderBy: [{ han_su_dung: 'asc' }],
      take: 10,
      select: {
        ma_lo: true,
        so_luong_ton: true,
        han_su_dung: true,
        trang_thai: true,
        hang_hoa: {
          select: { ten_hang: true, don_vi_co_so: true },
        },
      },
    });

    return {
      loai: 'CAN_DATE_FEFO',
      items: loHangs.map((l) => ({
        maLo: l.ma_lo,
        tenHang: l.hang_hoa.ten_hang,
        donVi: l.hang_hoa.don_vi_co_so,
        soLuongTon: Number(l.so_luong_ton),
        hanSuDung: l.han_su_dung
          ? l.han_su_dung.toLocaleDateString('vi-VN')
          : 'Không có',
        trangThai: l.trang_thai,
      })),
    };
  }

  private async toolNhapHangNcc(chiNhanhId: string) {
    const [donCho, congNoRaw, nccs] = await Promise.all([
      this.prisma.donDatHang.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          trang_thai: {
            in: [
              TrangThaiDonHang.NHAP,
              TrangThaiDonHang.DA_GUI,
              TrangThaiDonHang.THIEU,
            ],
          },
        },
        orderBy: { tao_luc: 'desc' },
        take: 6,
        select: {
          ma_don: true,
          trang_thai: true,
          tong_tien: true,
          ncc: { select: { ten_ncc: true } },
        },
      }),
      this.prisma.congNoNCC.groupBy({
        by: ['ncc_id', 'loai'],
        where: { chi_nhanh_id: chiNhanhId },
        _sum: { so_tien: true },
      }),
      this.prisma.nhaCungCap.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          da_xoa_luc: null,
          da_xoa_vinh_vien_luc: null,
        },
        select: { id: true, ma_ncc: true, ten_ncc: true },
      }),
    ]);

    const duNoTheoNcc = new Map<string, number>();
    for (const row of congNoRaw) {
      const cur = duNoTheoNcc.get(row.ncc_id) ?? 0;
      const val = Number(row._sum.so_tien ?? 0);
      duNoTheoNcc.set(
        row.ncc_id,
        row.loai === 'GHI_NO' ? cur + val : cur - val,
      );
    }

    const congNoNccs = nccs
      .map((n) => ({
        maNcc: n.ma_ncc,
        tenNcc: n.ten_ncc,
        duNo: duNoTheoNcc.get(n.id) ?? 0,
      }))
      .filter((n) => n.duNo > 0)
      .sort((a, b) => b.duNo - a.duNo)
      .slice(0, 6);

    return {
      loai: 'NHAP_HANG_NCC',
      tongNcc: nccs.length,
      donDatHangs: donCho.map((d) => ({
        maDon: d.ma_don,
        tenNcc: d.ncc.ten_ncc,
        trangThai: d.trang_thai,
        tongTien: Number(d.tong_tien),
      })),
      congNoNccs,
    };
  }

  private async toolKhuyenMai(chiNhanhId: string) {
    const now = new Date();
    const kms = await this.prisma.khuyenMai.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        da_xoa_luc: null,
        da_xoa_vinh_vien_luc: null,
        trang_thai: 'HIEU_LUC',
        ngay_bd: { lte: now },
        ngay_kt: { gte: now },
      },
      take: 10,
      select: {
        ten_km: true,
        loai: true,
        muc_giam: true,
        ngay_kt: true,
        hang_hoa: { select: { ten_hang: true } },
        nhom_hang: { select: { ten_nhom: true } },
      },
    });

    return {
      loai: 'KHUYEN_MAI',
      items: kms.map((k) => ({
        tenKm: k.ten_km,
        loaiKm: k.loai,
        giaTriGiam: Number(k.muc_giam),
        phamVi:
          k.hang_hoa?.ten_hang ||
          (k.nhom_hang?.ten_nhom
            ? `Nhóm ${k.nhom_hang.ten_nhom}`
            : 'Toàn cửa hàng'),
        hetHan: k.ngay_kt.toLocaleDateString('vi-VN'),
      })),
    };
  }

  private async toolCaVaNhanVien(chiNhanhId: string) {
    const [cas, taiKhoans] = await Promise.all([
      this.prisma.caLamViec.findMany({
        where: { chi_nhanh_id: chiNhanhId },
        orderBy: { thoi_gian_mo: 'desc' },
        take: 5,
        select: {
          ma_ca: true,
          trang_thai: true,
          thoi_gian_mo: true,
          thoi_gian_ket: true,
          nhan_vien_id: true,
        },
      }),
      this.prisma.taiKhoan.findMany({
        where: { chi_nhanh_id: chiNhanhId, trang_thai: 'HOAT_DONG' },
        select: {
          id: true,
          ten_dang_nhap: true,
          ho_ten: true,
          vai_tro: { select: { ma: true, ten: true } },
        },
      }),
    ]);

    const mapNv = new Map(
      taiKhoans.map((t) => [t.id, t.ho_ten || t.ten_dang_nhap]),
    );

    return {
      loai: 'CA_NHAN_VIEN',
      nhanViens: taiKhoans.map((t) => ({
        tenDangNhap: t.ten_dang_nhap,
        hoTen: t.ho_ten,
        vaiTro: t.vai_tro.ten,
      })),
      caGanDay: cas.map((c) => ({
        maCa: c.ma_ca,
        trangThai: c.trang_thai,
        nhanVien: mapNv.get(c.nhan_vien_id) || c.nhan_vien_id,
        moLuc: c.thoi_gian_mo.toLocaleString('vi-VN'),
      })),
    };
  }

  private async toolCanhBaoChuaDoc(chiNhanhId: string, gioiHan = 10) {
    const [tongChuaDoc, danhSach] = await Promise.all([
      this.prisma.canhBao.count({
        where: { chi_nhanh_id: chiNhanhId, da_xem: false },
      }),
      this.prisma.canhBao.findMany({
        where: { chi_nhanh_id: chiNhanhId, da_xem: false },
        orderBy: { thoi_gian: 'desc' },
        take: Math.min(15, Math.max(1, gioiHan)),
        select: {
          nhom_thong_bao: true,
          muc_do_nghiem_trong: true,
          tieu_de: true,
          noi_dung: true,
        },
      }),
    ]);
    return { loai: 'CANH_BAO', tongChuaDoc, items: danhSach };
  }

  // ============================================================================
  // FALLBACK NỘI BỘ KHI CHƯA CÓ API KEY HOẶC CHẠY TEST
  // ============================================================================

  private phanTichKhoangThoiGian(cauHoi: string): KhoangThoiGian {
    const khongDau = boDauTiengViet(cauHoi);
    if (khongDau.includes('30 ngay')) return '30_NGAY';
    if (khongDau.includes('7 ngay')) return '7_NGAY';
    if (khongDau.includes('thang')) return 'THANG_NAY';
    if (khongDau.includes('tuan')) return 'TUAN_NAY';
    return 'HOM_NAY';
  }

  private phanTichCacYDinh(cauHoi: string): YDinhChatbot[] {
    const q = boDauTiengViet(cauHoi);
    const ketQua: YDinhChatbot[] = [];

    if (
      q.includes('huong dan') ||
      q.includes('cach ') ||
      q.includes('lam sao') ||
      q.includes('thao tac')
    ) {
      ketQua.push('HUONG_DAN');
    }
    if (
      q.includes('khach hang') ||
      q.includes('thanh vien') ||
      q.includes('khach quen')
    ) {
      ketQua.push('KHACH_HANG');
    }
    if (
      q.includes('ca lam') ||
      q.includes('nhan vien') ||
      q.includes('thu ngan')
    ) {
      ketQua.push('CA_NHAN_VIEN');
    }
    if (
      q.includes('het han') ||
      q.includes('can date') ||
      q.includes('fefo') ||
      q.includes('hsd') ||
      q.includes('lo hang')
    ) {
      ketQua.push('CAN_DATE_FEFO');
    }
    if (
      q.includes('het ton') ||
      q.includes('het hang') ||
      q.includes('sap het') ||
      q.includes('ton thap') ||
      q.includes('thieu hang')
    ) {
      ketQua.push('SAP_HET_TON');
    }
    if (
      q.includes('ban chay') ||
      q.includes('ban cham') ||
      q.includes('top ') ||
      q.includes('mua nhieu')
    ) {
      ketQua.push('BAN_CHAY');
    }
    if (
      q.includes('nhap hang') ||
      q.includes('don dat') ||
      q.includes('nha cung cap') ||
      q.includes('ncc') ||
      q.includes('cong no')
    ) {
      ketQua.push('NHAP_HANG_NCC');
    }
    if (q.includes('khuyen mai') || q.includes('giam gia') || q.includes('combo')) {
      ketQua.push('KHUYEN_MAI');
    }
    if (
      q.includes('doanh thu') ||
      q.includes('hoa don') ||
      q.includes('don hang') ||
      q.includes('ban duoc')
    ) {
      ketQua.push('DOANH_THU');
    }
    if (
      ketQua.length === 0 &&
      (q.includes('gia ') ||
        q.includes('ton kho') ||
        q.includes('san pham') ||
        q.includes('hang hoa') ||
        q.includes('con bao nhieu'))
    ) {
      ketQua.push('TRA_CUU_SAN_PHAM');
    }
    if (ketQua.length === 0) {
      ketQua.push('TONG_QUAN');
    }
    return ketQua;
  }

  private async traLoiNoiBoFallback(chiNhanhId: string, cauHoi: string) {
    const cacYDinh = this.phanTichCacYDinh(cauHoi);
    const khoang = this.phanTichKhoangThoiGian(cauHoi);
    const duLieu: Record<string, any> = {};
    const phanNoiDung: string[] = [];

    for (const yDinh of cacYDinh) {
      let data: Record<string, any>;
      if (yDinh === 'DOANH_THU') {
        data = await this.thucThiCongCuCoCache(
          chiNhanhId,
          'truy_van_doanh_thu_va_don_hang',
          { khoangThoiGian: khoang },
        );
      } else if (yDinh === 'BAN_CHAY') {
        const qNorm = boDauTiengViet(cauHoi);
        const tieuChi: 'soLuong' | 'doanhThu' = qNorm.includes('doanh thu')
          ? 'doanhThu'
          : 'soLuong';
        const loai: 'BAN_CHAY' | 'BAN_CHAM' = qNorm.includes('ban cham')
          ? 'BAN_CHAM'
          : 'BAN_CHAY';
        data = await this.thucThiCongCuCoCache(
          chiNhanhId,
          'truy_van_san_pham_ban_chay',
          {
            khoangThoiGian: khoang,
            gioiHan: 10,
            tieuChi,
            loai,
          },
        );
      } else if (yDinh === 'KHACH_HANG') {
        data = await this.thucThiCongCuCoCache(
          chiNhanhId,
          'truy_van_khach_hang',
          { gioiHan: 8 },
        );
      } else if (yDinh === 'SAP_HET_TON') {
        data = await this.thucThiCongCuCoCache(
          chiNhanhId,
          'truy_van_ton_kho_va_san_pham',
          { chiSapHet: true },
        );
      } else if (yDinh === 'CAN_DATE_FEFO') {
        data = await this.thucThiCongCuCoCache(
          chiNhanhId,
          'truy_van_lo_hang_fefo',
          { soNgayToi: 30 },
        );
      } else if (yDinh === 'NHAP_HANG_NCC') {
        data = await this.thucThiCongCuCoCache(
          chiNhanhId,
          'truy_van_nhap_hang_va_ncc',
          {},
        );
      } else if (yDinh === 'KHUYEN_MAI') {
        data = await this.thucThiCongCuCoCache(
          chiNhanhId,
          'truy_van_khuyen_mai',
          {},
        );
      } else if (yDinh === 'CA_NHAN_VIEN') {
        data = await this.thucThiCongCuCoCache(
          chiNhanhId,
          'truy_van_ca_lam_viec_va_nhan_vien',
          {},
        );
      } else if (yDinh === 'TRA_CUU_SAN_PHAM') {
        data = await this.thucThiCongCuCoCache(
          chiNhanhId,
          'truy_van_ton_kho_va_san_pham',
          { tuKhoa: cauHoi },
        );
      } else if (yDinh === 'HUONG_DAN') {
        data = { loai: 'HUONG_DAN' };
      } else {
        const [dt, cb, nh] = await Promise.all([
          this.thucThiCongCuCoCache(
            chiNhanhId,
            'truy_van_doanh_thu_va_don_hang',
            { khoangThoiGian: 'HOM_NAY' },
          ),
          this.thucThiCongCuCoCache(
            chiNhanhId,
            'truy_van_canh_bao_chua_doc',
            { gioiHan: 5 },
          ),
          this.thucThiCongCuCoCache(
            chiNhanhId,
            'truy_van_nhap_hang_va_ncc',
            {},
          ),
        ]);
        data = {
          loai: 'TONG_QUAN',
          doanhThuHomNay: dt.doanhThu,
          soDonHomNay: dt.soDon,
          canhBaoChuaDoc: cb.tongChuaDoc,
          donChoNhan: nh.donDatHangs?.length ?? 0,
        };
      }
      duLieu[yDinh] = data;
      phanNoiDung.push(this.dinhDangCauTraLoi(yDinh, data));
    }

    return {
      noiDung: phanNoiDung.join('\n\n---\n\n'),
      nguonXuLy: 'CSDL_NOI_BO',
      duLieu,
    };
  }

  private dinhDangCauTraLoi(
    yDinh: YDinhChatbot,
    duLieu: Record<string, any>,
  ): string {
    if (yDinh === 'KHACH_HANG') {
      if (!duLieu.items?.length) {
        return 'Hệ thống hiện chưa có dữ liệu khách hàng thành viên.';
      }
      const rows = duLieu.items.map(
        (k: any) =>
          `| ${k.hoTen} | ${k.soDienThoai} | ${k.diemHienCo} | ${k.soDonDaMua} |`,
      );
      return [
        `### 👥 Khách hàng thành viên (${duLieu.tongKhachHang} khách)`,
        '',
        `| Họ tên | SĐT | Điểm | Số đơn |`,
        `| :--- | :--- | ---: | ---: |`,
        ...rows,
      ].join('\n');
    }

    if (yDinh === 'CA_NHAN_VIEN') {
      const nvRows = (duLieu.nhanViens || []).map(
        (n: any) => `| ${n.hoTen || n.tenDangNhap} | ${n.vaiTro} |`,
      );
      return [
        `### 🧑‍💼 Nhân sự & Ca làm việc`,
        '',
        `| Nhân viên | Vai trò |`,
        `| :--- | :--- |`,
        ...nvRows,
      ].join('\n');
    }

    if (yDinh === 'TRA_CUU_SAN_PHAM') {
      if (!duLieu.items?.length) {
        return 'Không tìm thấy sản phẩm phù hợp trong danh mục hệ thống.';
      }
      const rows = duLieu.items.map(
        (item: any) =>
          `| ${item.maHang} | ${item.tenHang} | ${dinhDangTien(item.giaBan)} | ${item.tonKho} ${item.donVi} |`,
      );
      return [
        `### 🔍 Kết quả tra cứu sản phẩm (${duLieu.items.length})`,
        '',
        `| Mã | Tên sản phẩm | Giá bán | Tồn kho |`,
        `| :--- | :--- | ---: | ---: |`,
        ...rows,
      ].join('\n');
    }

    if (yDinh === 'DOANH_THU') {
      return [
        `### 📊 Doanh thu ${duLieu.nhan} (${duLieu.kyDuLieu || ''})`,
        '',
        `| Chỉ số | Giá trị |`,
        `| :--- | ---: |`,
        `| Doanh thu thuần | **${dinhDangTien(duLieu.doanhThu)}** |`,
        `| Số hóa đơn hoàn thành | **${duLieu.soDon}** đơn |`,
        `| Giá trị trung bình/đơn (AOV) | ${dinhDangTien(duLieu.trungBinhDon)} |`,
        `| Số sản phẩm TB/đơn (UPT) | ${Number(duLieu.upt ?? 0).toLocaleString('vi-VN')} SP |`,
      ].join('\n');
    }

    if (yDinh === 'BAN_CHAY') {
      const laBanCham = duLieu.loaiXepHang === 'BAN_CHAM';
      if (!duLieu.items?.length) {
        return `Chưa có dữ liệu hóa đơn hoàn thành trong ${duLieu.nhan} (${duLieu.kyDuLieu || ''}) để thống kê sản phẩm.`;
      }
      const rows = duLieu.items.map(
        (item: any, idx: number) =>
          `| ${idx + 1} | ${item.tenHang} | ${item.donVi} | ${Number(item.soLuongBan).toLocaleString('vi-VN')} | ${dinhDangTien(item.doanhThu)} |`,
      );
      return [
        `### 🏆 Top sản phẩm ${laBanCham ? 'bán chậm' : 'bán chạy'} nhất ${duLieu.nhan} (${duLieu.kyDuLieu || ''})`,
        '',
        `| Hạng | Sản phẩm | Đơn vị | SL bán | Doanh thu |`,
        `| :---: | :--- | :--- | ---: | ---: |`,
        ...rows,
      ].join('\n');
    }

    if (yDinh === 'SAP_HET_TON') {
      if (!duLieu.items?.length) {
        return 'Hiện chưa có mặt hàng nào chạm ngưỡng tồn kho tối thiểu.';
      }
      const rows = duLieu.items.map(
        (item: any) =>
          `| ${item.tenHang} | ${item.tongTon} ${item.donVi} | ${item.tonToiThieu} ${item.donVi} |`,
      );
      return [
        `### 📦 Sản phẩm sắp hết tồn kho (${duLieu.items.length} mặt hàng)`,
        '',
        `| Sản phẩm | Tồn hiện tại | Tối thiểu |`,
        `| :--- | ---: | ---: |`,
        ...rows,
      ].join('\n');
    }

    if (yDinh === 'CAN_DATE_FEFO') {
      if (!duLieu.items?.length) {
        return 'Hiện không có lô hàng nào hết hạn hoặc sắp cận date trong 30 ngày tới.';
      }
      const rows = duLieu.items.map(
        (item: any) =>
          `| ${item.maLo} | ${item.tenHang} | ${item.soLuongTon} ${item.donVi} | ${item.hanSuDung} |`,
      );
      return [
        `### ⏳ Lô hàng cận date / hết hạn (FEFO)`,
        '',
        `| Mã lô | Sản phẩm | Tồn | Hạn sử dụng |`,
        `| :--- | :--- | ---: | :--- |`,
        ...rows,
      ].join('\n');
    }

    if (yDinh === 'NHAP_HANG_NCC') {
      const parts: string[] = ['### 🚚 Tình hình Nhập hàng & Công nợ NCC'];
      if (duLieu.donDatHangs?.length) {
        parts.push(
          '',
          '**Đơn đặt hàng đang xử lý:**',
          '| Mã đơn | Nhà cung cấp | Trạng thái | Dự kiến |',
          '| :--- | :--- | :--- | ---: |',
          ...duLieu.donDatHangs.map(
            (d: any) =>
              `| ${d.maDon} | ${d.tenNcc} | ${d.trangThai} | ${dinhDangTien(d.tongTien)} |`,
          ),
        );
      } else {
        parts.push('', '- Hiện không có đơn đặt hàng nào đang chờ nhập.');
      }

      if (duLieu.congNoNccs?.length) {
        parts.push(
          '',
          '**Công nợ Nhà cung cấp cần lưu ý:**',
          '| Nhà cung cấp | Dư nợ hiện tại |',
          '| :--- | ---: |',
          ...duLieu.congNoNccs.map(
            (n: any) => `| ${n.tenNcc} | ${dinhDangTien(n.duNo)} |`,
          ),
        );
      }
      return parts.join('\n');
    }

    if (yDinh === 'KHUYEN_MAI') {
      if (!duLieu.items?.length) {
        return 'Hiện tại không có chương trình khuyến mãi nào đang hoạt động.';
      }
      const rows = duLieu.items.map(
        (k: any) =>
          `| ${k.tenKm} | ${k.phamVi} | ${k.loaiKm === 'PHAN_TRAM' ? `${k.giaTriGiam}%` : dinhDangTien(k.giaTriGiam)} | ${k.hetHan} |`,
      );
      return [
        `### 🎁 Chương trình khuyến mãi đang chạy (${duLieu.items.length})`,
        '',
        `| Chương trình | Phạm vi | Mức giảm | Hết hạn |`,
        `| :--- | :--- | ---: | :--- |`,
        ...rows,
      ].join('\n');
    }

    if (yDinh === 'HUONG_DAN') {
      return [
        '### 📘 Hướng dẫn thao tác nhanh trong Trang Quản trị',
        '- **Thêm sản phẩm & quy đổi ĐVT:** Vào *Danh mục & Giá* → *Thêm hàng hóa* (hỗ trợ quét mã vạch tự điền) → *+ Thêm đơn vị quy đổi*.',
        '- **Đặt & Nhận hàng NCC:** Vào *Mua hàng & Công nợ* → *Mua hàng* để tạo đơn đặt theo giá nhập từng ĐVT → *Nhận hàng* để nhập kho theo lô & HSD.',
        '- **Xử lý hàng cận date FEFO:** Vào *Kho & Cận date* → xem cảnh báo mức 1/2 hoặc lập phiếu hủy / giảm giá xả hàng.',
        '- **Tạo khuyến mãi:** Vào *Khuyến mãi & Combo* → chọn phạm vi Toàn cửa hàng, Nhóm hàng hoặc Sản phẩm.',
      ].join('\n');
    }

    return [
      '### 👋 Tổng quan nhanh hôm nay',
      '',
      `| Chỉ số | Giá trị |`,
      `| :--- | ---: |`,
      `| Doanh thu hôm nay | **${dinhDangTien(duLieu.doanhThuHomNay)}** |`,
      `| Số đơn hoàn thành | **${duLieu.soDonHomNay}** đơn |`,
      `| Đơn nhập chờ xử lý | **${duLieu.donChoNhan}** đơn |`,
      `| Cảnh báo chưa đọc | **${duLieu.canhBaoChuaDoc}** mục |`,
      '',
      'Bạn có thể hỏi tôi về: *Doanh thu hôm nay/tuần/tháng*, *Sản phẩm bán chạy*, *Khách hàng thành viên*, *Hàng sắp hết tồn*, *Lô cận date FEFO*, *Công nợ NCC* hoặc *Khuyến mãi đang chạy*.',
    ].join('\n');
  }
}
