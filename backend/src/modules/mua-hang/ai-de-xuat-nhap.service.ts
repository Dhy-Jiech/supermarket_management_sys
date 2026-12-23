import { Injectable, Logger } from '@nestjs/common';
import type {
  DeXuatDatHangItem,
  HanhDongDeXuatNhap,
  KetQuaPhanTichDeXuatAi,
  MucDoUuTienDeXuat,
  TinTucThiTruongItem,
  TomTatBoiCanhAi,
} from '@sieuthi/shared';

interface CauHinhLlm {
  nhaCungCap: 'GROQ' | 'OPENAI' | 'NONE';
  apiKey: string;
  model: string;
  baseUrl: string;
}

interface GoiYTuAiItem {
  hangHoaId: string;
  mucDoUuTien?: MucDoUuTienDeXuat;
  hanhDongDeXuat?: HanhDongDeXuatNhap;
  soLuongUomDeXuat?: number;
  yeuToBenNgoai?: string | null;
  lyDoDeXuat?: string;
}

export interface TuyChonPhanTichAi {
  ghiChuQuanLy?: string;
  khuVuc?: string;
  batTraCuuBenNgoai?: boolean;
}

interface KetQuaThoiTiet {
  moTa: string;
  loaiCanhBao: 'BAO_MUA_LON' | 'NANG_NONG' | 'BINH_THUONG';
  nguonUrl: string;
}

const TOA_DO_KHU_VUC: Record<string, { ten: string; lat: number; lon: number }> = {
  HA_NOI: { ten: 'Hà Nội', lat: 21.0285, lon: 105.8542 },
  TP_HCM: { ten: 'TP. Hồ Chí Minh', lat: 10.8231, lon: 106.6297 },
  DA_NANG: { ten: 'Đà Nẵng', lat: 16.0544, lon: 108.2022 },
  HAI_PHONG: { ten: 'Hải Phòng', lat: 20.8449, lon: 106.6881 },
  CAN_THO: { ten: 'Cần Thơ', lat: 10.0452, lon: 105.7469 },
};

function boDauTiengViet(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function giaiMaXmlCoBan(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

@Injectable()
export class AiDeXuatNhapService {
  private readonly logger = new Logger(AiDeXuatNhapService.name);

  private layCauHinhLlm(): CauHinhLlm {
    const aiKey = process.env.AI_API_KEY?.trim();
    const aiModel = process.env.AI_MODEL?.trim();
    const aiProvider = process.env.AI_PROVIDER?.trim().toLowerCase();
    const aiBaseUrl = process.env.AI_BASE_URL?.trim();

    if (aiKey) {
      if (
        aiProvider === 'groq' ||
        aiKey.startsWith('gsk_') ||
        (aiModel && !aiModel.startsWith('gpt-') && !aiModel.startsWith('gemini-'))
      ) {
        return {
          nhaCungCap: 'GROQ',
          apiKey: aiKey,
          model: aiModel || 'llama-3.3-70b-versatile',
          baseUrl: aiBaseUrl || 'https://api.groq.com/openai/v1',
        };
      }
      if (!aiKey.startsWith('AIza') && !aiModel?.startsWith('gemini-')) {
        return {
          nhaCungCap: 'OPENAI',
          apiKey: aiKey,
          model: aiModel || process.env.OPENAI_MODEL || 'gpt-4o-mini',
          baseUrl: aiBaseUrl || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
        };
      }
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

    const openaiKey = process.env.OPENAI_API_KEY?.trim();
    if (openaiKey) {
      return {
        nhaCungCap: 'OPENAI',
        apiKey: openaiKey,
        model: process.env.OPENAI_MODEL || aiModel || 'gpt-4o-mini',
        baseUrl: aiBaseUrl || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
      };
    }

    return { nhaCungCap: 'NONE', apiKey: '', model: '', baseUrl: '' };
  }

  /**
   * Tra cứu dự báo thời tiết 5 ngày thực tế tại khu vực qua Open-Meteo (miễn phí, không cần API key).
   */
  private async layDuBaoThoiTiet(khuVucRaw?: string): Promise<KetQuaThoiTiet | null> {
    const key = (khuVucRaw || process.env.AI_LOCATION || 'HA_NOI').toUpperCase();
    const kv = TOA_DO_KHU_VUC[key] || TOA_DO_KHU_VUC.HA_NOI;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${kv.lat}&longitude=${kv.lon}&daily=weather_code,temperature_2m_max,precipitation_sum&forecast_days=5&timezone=Asia%2FHo_Chi_Minh`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        daily?: {
          time?: string[];
          temperature_2m_max?: number[];
          precipitation_sum?: number[];
          weather_code?: number[];
        };
      };
      const temps = data.daily?.temperature_2m_max || [];
      const rains = data.daily?.precipitation_sum || [];
      const codes = data.daily?.weather_code || [];
      if (temps.length === 0) return null;

      const maxTemp = Math.max(...temps);
      const tongMua = Number(rains.reduce((a, b) => a + Number(b || 0), 0).toFixed(1));
      const soNgayMuaLon = rains.filter((r) => Number(r || 0) >= 15).length;
      const coGiongBao = codes.some((c) => Number(c) >= 95 || Number(c) === 65 || Number(c) === 82);

      if (coGiongBao || tongMua >= 40 || soNgayMuaLon >= 2) {
        return {
          loaiCanhBao: 'BAO_MUA_LON',
          moTa: `${kv.ten} 5 ngày tới có mưa lớn/dông bão (tổng lượng mưa ~${tongMua}mm, nhiệt độ cao nhất ${maxTemp.toFixed(0)}°C) — nhu cầu tích trữ hàng thiết yếu (mì gói, nước, sữa hộp, đồ khô) thường tăng.`,
          nguonUrl: url,
        };
      }
      if (maxTemp >= 35) {
        return {
          loaiCanhBao: 'NANG_NONG',
          moTa: `${kv.ten} 5 ngày tới nắng nóng cao điểm (tới ${maxTemp.toFixed(0)}°C, mưa ${tongMua}mm) — nhu cầu nước giải khát, sữa lạnh, kem thường tăng mạnh.`,
          nguonUrl: url,
        };
      }
      return {
        loaiCanhBao: 'BINH_THUONG',
        moTa: `${kv.ten} 5 ngày tới thời tiết ổn định (cao nhất ${maxTemp.toFixed(0)}°C, tổng mưa ~${tongMua}mm).`,
        nguonUrl: url,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Trích xuất TẤT CẢ từ khóa thương hiệu / nhãn hàng cốt lõi + ngữ cảnh ngành hàng
   * từ toàn bộ bảng đề xuất đặt hàng (không giới hạn số lượng mặc định).
   */
  trichXuatTuKhoaSanPham(
    danhSachNen: DeXuatDatHangItem[],
    maxSoLuong = Number.POSITIVE_INFINITY,
  ): Array<{ tuKhoa: string; nguCanhNganh: string; hangHoaIds: string[] }> {
    const tienToChung: Array<{ regex: RegExp; nganh: string }> = [
      { regex: /^sữa tươi tiệt trùng\s+/i, nganh: 'sữa' },
      { regex: /^sữa tươi thanh trùng\s+/i, nganh: 'sữa' },
      { regex: /^sữa chua uống\s+/i, nganh: 'sữa chua' },
      { regex: /^sữa tươi\s+/i, nganh: 'sữa' },
      { regex: /^sữa chua\s+/i, nganh: 'sữa chua' },
      { regex: /^nước khoáng\s+/i, nganh: 'nước uống' },
      { regex: /^nước ngọt\s+/i, nganh: 'nước ngọt' },
      { regex: /^nước tăng lực\s+/i, nganh: 'nước tăng lực' },
      { regex: /^nước suối\s+/i, nganh: 'nước uống' },
      { regex: /^mì khoai tây\s+/i, nganh: 'mì ăn liền' },
      { regex: /^mì ăn liền\s+/i, nganh: 'mì ăn liền' },
      { regex: /^mì gói\s+/i, nganh: 'mì ăn liền' },
      { regex: /^mì\s+/i, nganh: 'mì' },
      { regex: /^phở bò\s+/i, nganh: 'phở ăn liền' },
      { regex: /^phở\s+/i, nganh: 'phở ăn liền' },
      { regex: /^bánh quy bơ\s+/i, nganh: 'bánh quy' },
      { regex: /^bánh quy kem\s+/i, nganh: 'bánh quy' },
      { regex: /^bánh quy\s+/i, nganh: 'bánh quy' },
      { regex: /^snack khoai tây\s+/i, nganh: 'snack' },
      { regex: /^kẹo dẻo\s+/i, nganh: 'kẹo' },
      { regex: /^bột giặt\s+/i, nganh: 'bột giặt' },
      { regex: /^nước giặt\s+/i, nganh: 'nước giặt' },
      { regex: /^dầu ăn\s+/i, nganh: 'dầu ăn' },
      { regex: /^cà phê sữa\s+/i, nganh: 'cà phê' },
      { regex: /^cà phê hạt rang xay\s+/i, nganh: 'cà phê' },
      { regex: /^cà phê rang xay\s+/i, nganh: 'cà phê' },
      { regex: /^cà phê\s+/i, nganh: 'cà phê' },
      { regex: /^trà\s+/i, nganh: 'trà' },
    ];

    const nhomMap = new Map<
      string,
      { tuKhoa: string; nguCanhNganh: string; hangHoaIds: string[] }
    >();

    for (const sp of danhSachNen) {
      let clean = (sp.tenHang || '').trim();
      let nguCanhNganh = '';
      for (const item of tienToChung) {
        if (item.regex.test(clean)) {
          clean = clean.replace(item.regex, '');
          if (!nguCanhNganh) nguCanhNganh = item.nganh;
        }
      }
      // Bỏ phần quy cách/khối lượng/phần trăm/hương vị dài phía sau
      clean = clean
        .replace(/\(.*?\)/g, ' ')
        .replace(/\d+(?:[.,]\d+)?\s*%/g, ' ')
        .replace(/\b(\d+(?:[.,]\d+)?\s*(g|gr|kg|ml|l|lít|lit)|lốc\s*\d+|thùng\s*\d+|gói|hộp|lon|chai|túi|bịch|cân ký|không đường|ít đường|có đường|tôm chua cay|cửa trên|cửa trước|loại\s*\d+|gđ\d+|\d{6,})\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      const words = clean.split(' ').filter((w) => w.length >= 2 && !/^\d+$/.test(w));
      const tuKhoa = words.slice(0, 2).join(' ').trim();
      if (tuKhoa.length < 3) continue;

      const keyNorm = boDauTiengViet(tuKhoa);
      const existing = nhomMap.get(keyNorm);
      if (existing) {
        existing.hangHoaIds.push(sp.hangHoaId);
      } else if (nhomMap.size < maxSoLuong) {
        nhomMap.set(keyNorm, {
          tuKhoa,
          nguCanhNganh: nguCanhNganh || (sp.tenNhom ? sp.tenNhom.trim() : 'thực phẩm'),
          hangHoaIds: [sp.hangHoaId],
        });
      }
    }

    return Array.from(nhomMap.values());
  }

  /**
   * Trích xuất toàn bộ ngành hàng / loại sản phẩm duy nhất từ bảng đề xuất
   * (kèm từ đồng nghĩa tiếng Việt như trà/chè, mì ăn liền/mì gói...) để quét tin thị trường cùng ngành.
   */
  trichXuatNganhHangSanPham(
    danhSachNen: DeXuatDatHangItem[],
  ): Array<{ nhanNganh: string; tuKhoaTruyVan: string[]; hangHoaIds: string[] }> {
    const bangNganh: Array<{ match: RegExp; nhan: string; tuKhoa: string[] }> = [
      { match: /\b(tra|che)\b/i, nhan: 'Trà / Chè', tuKhoa: ['trà', 'chè'] },
      { match: /\bca phe\b/i, nhan: 'Cà phê', tuKhoa: ['cà phê'] },
      { match: /\bsua chua\b/i, nhan: 'Sữa chua', tuKhoa: ['sữa chua'] },
      { match: /\bsua\b/i, nhan: 'Sữa', tuKhoa: ['sữa tươi', 'sữa hộp', 'sữa bột', 'sữa công thức'] },
      { match: /\b(mi|pho|bun|mien|chao)\b/i, nhan: 'Mì / Phở ăn liền', tuKhoa: ['mì ăn liền', 'mì gói', 'phở ăn liền'] },
      { match: /\b(nuoc ngot|nuoc tang luc|nuoc khoang|nuoc suoi|coca|pepsi|sting)\b/i, nhan: 'Nước giải khát', tuKhoa: ['nước giải khát', 'nước ngọt', 'nước đóng chai'] },
      { match: /\b(banh|keo|snack)\b/i, nhan: 'Bánh kẹo / Snack', tuKhoa: ['bánh kẹo', 'bánh quy', 'snack'] },
      { match: /\bdau an\b/i, nhan: 'Dầu ăn', tuKhoa: ['dầu ăn'] },
      { match: /\b(bot giat|nuoc giat|nuoc rua chen|xa phong)\b/i, nhan: 'Hóa mỹ phẩm / Giặt tẩy', tuKhoa: ['bột giặt', 'nước giặt'] },
      { match: /\b(gao|duong|muoi|nuoc mam|nuoc tuong)\b/i, nhan: 'Gia vị / Lương thực', tuKhoa: ['gạo', 'nước mắm', 'gia vị'] },
      { match: /\b(chuoi|tao|cam|nho|rau|cu|qua|trai cay)\b/i, nhan: 'Rau củ & Trái cây', tuKhoa: ['trái cây', 'rau củ', 'nông sản'] },
    ];

    const mapNganh = new Map<
      string,
      { nhanNganh: string; tuKhoaTruyVan: string[]; hangHoaIds: string[] }
    >();

    for (const sp of danhSachNen) {
      const chuoiKiemTra = boDauTiengViet(`${sp.tenHang || ''} ${sp.tenNhom || ''}`);
      let daKhop = false;
      for (const item of bangNganh) {
        if (item.match.test(chuoiKiemTra)) {
          daKhop = true;
          const cur = mapNganh.get(item.nhan);
          if (cur) {
            if (!cur.hangHoaIds.includes(sp.hangHoaId)) cur.hangHoaIds.push(sp.hangHoaId);
          } else {
            mapNganh.set(item.nhan, {
              nhanNganh: item.nhan,
              tuKhoaTruyVan: item.tuKhoa,
              hangHoaIds: [sp.hangHoaId],
            });
          }
          break;
        }
      }
      if (!daKhop && sp.tenNhom?.trim()) {
        const nhan = sp.tenNhom.trim();
        const cur = mapNganh.get(nhan);
        if (cur) {
          if (!cur.hangHoaIds.includes(sp.hangHoaId)) cur.hangHoaIds.push(sp.hangHoaId);
        } else {
          mapNganh.set(nhan, {
            nhanNganh: nhan,
            tuKhoaTruyVan: [nhan.toLowerCase()],
            hangHoaIds: [sp.hangHoaId],
          });
        }
      }
    }

    return Array.from(mapNganh.values());
  }

  /**
   * Kiểm tra tiêu đề tin tức có thực sự nói về sản phẩm/thị trường bán lẻ hay không,
   * loại bỏ triệt để tin giải trí/showbiz/thể thao bị trùng tên (vd: "Đệ nhất mỹ nam", diễn viên...).
   */
  kiemTraTinSanPhamHopLe(tieuDe: string, tuKhoa: string, nguCanhNganh = ''): boolean {
    const tNorm = boDauTiengViet(tieuDe);
    const keyNorm = boDauTiengViet(tuKhoa);
    if (!tNorm.includes(keyNorm)) return false;

    const tuKhoaLoaiTru = [
      'dien vien',
      'ca si',
      'my nam',
      'my nhan',
      'dong phim',
      'phim cap',
      'bo phim',
      'tvb',
      'showbiz',
      'hoa hau',
      'nghe si',
      'nguoi mau',
      'sao viet',
      'sao han',
      'sao hoa ngu',
      'bong da',
      'cau thu',
      'hlv',
      'tran dau',
      'world cup',
      'ngoai hang anh',
      'dam cuoi',
      'ly hon',
      'nguoi yeu',
      'ban gai',
      'ban trai',
      'ca nhac',
      'liveshow',
      'gameshow',
      'phu nhan',
      'tuyen truyen',
      'hoi nghi',
      'tap huan',
      'dai hoi',
      'quoc hoi',
      'nghi dinh',
      'thong tu',
      'du thao',
      'chi thi',
      'vi suc khoe nhan dan',
      'phong trao',
      'dangcongsan',
      'chi kiem tra an toan thuc pham',
      'sua rua mat',
      'sua tam',
      'kem chong nang',
    ];
    if (tuKhoaLoaiTru.some((kw) => tNorm.includes(kw))) return false;

    const tuKhoaRuiRoHoacThiTruong = [
      'thu hoi',
      'an toan thuc pham',
      'kem chat luong',
      'tay chay',
      'ngo doc',
      'canh bao',
      'hang gia',
      'hang nhai',
      'tang gia',
      'tang manh',
      'suc mua tang',
      'chay hang',
      'khan hiem',
      'ban chay',
      'thieu hang',
      'bi phot',
      'ngung ban',
    ];
    if (!tuKhoaRuiRoHoacThiTruong.some((kw) => tNorm.includes(kw))) return false;

    const tuKhoaNganhHang = [

      'thuc pham',
      'san pham',
      'sieu thi',
      'do uong',
      'nuoc dong chai',
      'nuoc ngot',
      'nuoc suoi',
      'nuoc khoang',
      'sua',
      'mi an lien',
      'mi goi',
      'pho',
      'banh',
      'keo',
      'ca phe',
      'dau an',
      'bot giat',
      'nuoc giat',
      'tieu dung',
      'nhan hang',
      'nha san xuat',
      'cong ty',
      'doanh nghiep',
      'lo hang',
      'dong goi',
      'hang gia',
      'hang nhai',
      'ngo doc',
      'an toan thuc pham',
      'thu hoi',
    ];
    const nganhNorm = boDauTiengViet(nguCanhNganh);
    const tuNganh = nganhNorm ? nganhNorm.split(' ')[0] : '';

    return (
      tuKhoaNganhHang.some((kw) => tNorm.includes(kw)) ||
      (tuNganh.length >= 2 && tNorm.includes(tuNganh))
    );
  }

  /**
   * Kiểm tra tiêu đề tin tức ngành hàng (vd: "Chè Việt tăng giá", "Thị trường cà phê tăng mạnh")
   * có thực sự liên quan tới loại sản phẩm & xu hướng tiêu dùng/giá cả hay không.
   */
  kiemTraTinNganhHopLe(tieuDe: string, tuKhoaNganhList: string[]): boolean {
    const tNorm = boDauTiengViet(tieuDe);
    const tuKhoaLoaiTru = [
      'dien vien',
      'ca si',
      'my nam',
      'my nhan',
      'dong phim',
      'phim cap',
      'bo phim',
      'tvb',
      'showbiz',
      'hoa hau',
      'nghe si',
      'nguoi mau',
      'bong da',
      'cau thu',
      'dam cuoi',
      'ly hon',
      'tuyen truyen',
      'hoi nghi',
      'tap huan',
      'dai hoi',
      'quoc hoi',
      'nghi dinh',
      'thong tu',
      'du thao',
      'chi thi',
      'vi suc khoe nhan dan',
      'phong trao',
      'dangcongsan',
      'chi kiem tra an toan thuc pham',
      'sua rua mat',
      'sua tam',
      'kem chong nang',
    ];
    if (tuKhoaLoaiTru.some((kw) => tNorm.includes(kw))) return false;

    const khopNganh = tuKhoaNganhList.some((kw) => tNorm.includes(boDauTiengViet(kw)));
    if (!khopNganh) return false;

    const tuKhoaXuHuong = [
      'tang gia',
      'tang manh',
      'suc mua',
      'chay hang',
      'khan hiem',
      'thieu hang',
      'ban chay',
      'thi truong',
      'tieu dung',
      'sieu thi',
      'xuat khau',
      'gia ban',
      'thu hoi',
      'an toan thuc pham',
      'canh bao',
      'hang gia',
    ];
    return tuKhoaXuHuong.some((kw) => tNorm.includes(kw));
  }

  private async chaySongSongGioiHan<T, R>(
    items: T[],
    gioiHan: number,
    fn: (item: T) => Promise<R>,
  ): Promise<R[]> {
    const ketQua: R[] = new Array(items.length);
    let idx = 0;
    const workers = Array.from({ length: Math.min(gioiHan, items.length) }, async () => {
      while (idx < items.length) {
        const cur = idx++;
        ketQua[cur] = await fn(items[cur]);
      }
    });
    await Promise.all(workers);
    return ketQua;
  }

  /**
   * Kiểm tra bài báo có nằm trong khoảng tối đa soNgayToiDa (mặc định 30 ngày) tính tới hiện tại hay không.
   */
  kiemTraTinTrongKhoangNgay(
    ngayDangIso: string | null | undefined,
    soNgayToiDa = 30,
    ngayHienTai = new Date(),
  ): boolean {
    if (!ngayDangIso) return false;
    const parsed = new Date(ngayDangIso);
    if (Number.isNaN(parsed.getTime())) return false;
    const tuoiNgay = (ngayHienTai.getTime() - parsed.getTime()) / (24 * 60 * 60 * 1000);
    return tuoiNgay >= -1 && tuoiNgay <= soNgayToiDa;
  }

  private async quetRssGoogleNews(
    truyVan: string,
    toiDa = 3,
    thuongHieu?: string,
    soNgayToiDa = 30,
  ): Promise<TinTucThiTruongItem[]> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const url = `https://news.google.com/rss/search?q=${encodeURIComponent(truyVan)}&hl=vi&gl=VN&ceid=VN:vi`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return [];
      const xml = await res.text();
      const itemBlocks = Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/g));
      const ketQua: TinTucThiTruongItem[] = [];
      const daCo = new Set<string>();
      const bayGio = new Date();
      for (const m of itemBlocks.slice(0, 30)) {
        if (ketQua.length >= toiDa) break;
        const block = m[1] || '';
        const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '';
        const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '';
        const pubDateRaw = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '';
        const sourceRaw = block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || '';

        const tieuDe = giaiMaXmlCoBan(titleRaw);
        const lienKet = giaiMaXmlCoBan(linkRaw).trim();
        const nguon = giaiMaXmlCoBan(sourceRaw) || null;
        let ngayDang: string | null = null;
        if (pubDateRaw.trim()) {
          const parsed = new Date(pubDateRaw.trim());
          if (!Number.isNaN(parsed.getTime())) {
            ngayDang = parsed.toISOString();
          }
        }

        // Lọc cứng tuyệt đối chỉ lấy bài báo đăng trong vòng 30 ngày kể từ ngày hiện tại
        if (!this.kiemTraTinTrongKhoangNgay(ngayDang, soNgayToiDa, bayGio)) {
          continue;
        }

        if (tieuDe && !daCo.has(tieuDe)) {
          daCo.add(tieuDe);
          ketQua.push({
            tieuDe,
            lienKet: lienKet || url,
            nguon,
            ngayDang,
            thuongHieu: thuongHieu || null,
          });
        }
      }
      return ketQua;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Tra cứu tin tức mới (30 ngày gần nhất) cho TOÀN BỘ sản phẩm trong bảng đề xuất:
   * 1) Tin tức tổng quát / ghi chú Quản lý
   * 2) Tin tức riêng theo từng nhãn hàng (toàn bộ thương hiệu trích từ danhSachNen)
   * 3) Tin tức cùng ngành / loại sản phẩm (tăng giá, sức mua tăng mạnh, cháy hàng, xu hướng tiêu dùng...)
   */
  private async layTinTucThiTruong(
    danhSachNen: DeXuatDatHangItem[],
    ghiChuQuanLy?: string,
  ): Promise<{
    tinTucNoiBat: string[];
    tinTucChiTiet: TinTucThiTruongItem[];
    tinTucTheoSanPham: Record<string, string[]>;
  }> {
    const cacThuongHieu = this.trichXuatTuKhoaSanPham(danhSachNen);
    const cacNganhHang = this.trichXuatNganhHangSanPham(danhSachNen);

    // Chỉ quét thêm tin chung khi Quản lý có nhập ghi chú tình huống cụ thể (bỏ tin hành chính/tuyên truyền chung chung)
    const coGhiChu = Boolean(ghiChuQuanLy?.trim());
    const tuKhoaGhiChu = coGhiChu
      ? `${ghiChuQuanLy!.trim().slice(0, 60)} (thực phẩm OR siêu thị OR tăng giá OR thu hồi) when:30d`
      : '';

    const [tinTheoGhiChu, tinTheoHangList, tinTheoNganhList] = await Promise.all([
      coGhiChu ? this.quetRssGoogleNews(tuKhoaGhiChu, 5) : Promise.resolve([]),
      this.chaySongSongGioiHan(cacThuongHieu, 6, (th) => {
        const nguCanhQuery =
          th.nguCanhNganh && th.nguCanhNganh !== 'thực phẩm'
            ? `"${th.nguCanhNganh}" OR "thực phẩm" OR "sản phẩm" OR "siêu thị"`
            : '"thực phẩm" OR "sản phẩm" OR "đồ uống" OR "siêu thị"';
        return this.quetRssGoogleNews(
          `"${th.tuKhoa}" (${nguCanhQuery}) ("thu hồi" OR "an toàn thực phẩm" OR "kém chất lượng" OR "tẩy chay" OR "cảnh báo" OR "tăng giá" OR "tăng mạnh" OR "bán chạy" OR "cháy hàng" OR "hàng giả") when:30d`,
          5,
          th.tuKhoa,
        );
      }),
      this.chaySongSongGioiHan(cacNganhHang, 6, (nganh) => {
        const nganhQuery = nganh.tuKhoaTruyVan.map((k) => `"${k}"`).join(' OR ');
        return this.quetRssGoogleNews(
          `(${nganhQuery}) ("tăng giá" OR "tăng mạnh" OR "sức mua tăng" OR "cháy hàng" OR "khan hiếm" OR "thiếu hàng" OR "bán chạy" OR "thị trường tiêu dùng") Việt Nam when:30d`,
          5,
          `Ngành: ${nganh.nhanNganh}`,
        );
      }),
    ]);

    const tinTucNoiBat: string[] = [];
    const tinTucChiTiet: TinTucThiTruongItem[] = [];
    const daCoTieuDe = new Set<string>();
    const tinTucTheoSanPham: Record<string, string[]> = {};

    const sapXepMoiNhat = (ds: TinTucThiTruongItem[]) =>
      [...ds].sort((a, b) => {
        const ta = a.ngayDang ? new Date(a.ngayDang).getTime() : 0;
        const tb = b.ngayDang ? new Date(b.ngayDang).getTime() : 0;
        return tb - ta;
      });

    const dinhDangTinChoAi = (item: TinTucThiTruongItem): string => {
      if (!item.ngayDang) return item.tieuDe;
      const d = new Date(item.ngayDang);
      if (Number.isNaN(d.getTime())) return item.tieuDe;
      const ngay = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
      return `[${ngay}] ${item.tieuDe}`;
    };

    const themTinChoSp = (hhIds: string[], dsItems: TinTucThiTruongItem[]) => {
      for (const hhId of hhIds) {
        const cur = tinTucTheoSanPham[hhId] || [];
        for (const item of dsItems) {
          if (cur.length >= 6) break;
          const dong = dinhDangTinChoAi(item);
          if (!cur.includes(dong)) cur.push(dong);
        }
        tinTucTheoSanPham[hhId] = cur;
      }
    };

    // 1. Gắn nhiều tin riêng từng nhãn hàng (tối đa 4 tin/nhãn cho AI, 2 tin nổi bật lên UI)
    cacThuongHieu.forEach((th, idx) => {
      const rawItems = tinTheoHangList[idx] || [];
      const tinHopLe = sapXepMoiNhat(
        rawItems.filter((item) =>
          this.kiemTraTinSanPhamHopLe(item.tieuDe, th.tuKhoa, th.nguCanhNganh),
        ),
      );
      if (tinHopLe.length > 0) {
        themTinChoSp(th.hangHoaIds, tinHopLe.slice(0, 4));
        for (const item of tinHopLe.slice(0, 2)) {
          if (!daCoTieuDe.has(item.tieuDe)) {
            daCoTieuDe.add(item.tieuDe);
            tinTucNoiBat.push(`[${th.tuKhoa}] ${item.tieuDe}`);
            tinTucChiTiet.push(item);
          }
        }
      }
    });

    // 2. Gắn nhiều tin xu hướng / tăng giá cùng ngành hàng cho toàn bộ SP thuộc ngành đó
    cacNganhHang.forEach((nganh, idx) => {
      const rawItems = tinTheoNganhList[idx] || [];
      const tinHopLe = sapXepMoiNhat(
        rawItems.filter((item) =>
          this.kiemTraTinNganhHopLe(item.tieuDe, nganh.tuKhoaTruyVan),
        ),
      );
      if (tinHopLe.length > 0) {
        themTinChoSp(nganh.hangHoaIds, tinHopLe.slice(0, 4));
        for (const item of tinHopLe.slice(0, 2)) {
          if (!daCoTieuDe.has(item.tieuDe)) {
            daCoTieuDe.add(item.tieuDe);
            tinTucNoiBat.push(`[Ngành: ${nganh.nhanNganh}] ${item.tieuDe}`);
            tinTucChiTiet.push(item);
          }
        }
      }
    });

    // 3. Bổ sung tin theo ghi chú cụ thể của Quản lý (nếu có, vẫn lọc bỏ tin tuyên truyền/hành chính)
    const tuKhoaHanhChinh = [
      'tuyen truyen',
      'hoi nghi',
      'tap huan',
      'dai hoi',
      'quoc hoi',
      'nghi dinh',
      'thong tu',
      'du thao',
      'vi suc khoe nhan dan',
      'dangcongsan',
      'chi kiem tra an toan thuc pham',
    ];
    for (const item of sapXepMoiNhat(tinTheoGhiChu)) {
      if (tinTucChiTiet.length >= 14) break;
      const norm = boDauTiengViet(item.tieuDe);
      if (tuKhoaHanhChinh.some((kw) => norm.includes(kw))) continue;
      if (!daCoTieuDe.has(item.tieuDe)) {
        daCoTieuDe.add(item.tieuDe);
        tinTucNoiBat.push(item.tieuDe);
        tinTucChiTiet.push(item);
      }
    }

    return { tinTucNoiBat, tinTucChiTiet, tinTucTheoSanPham };
  }

  /**
   * Bộ phân tích bối cảnh bên ngoài nội bộ (Deterministic Context Rules) để đảm bảo:
   * - Khi AI offline / test mode vẫn phản ứng thông minh với ghi chú Quản lý (phốt thương hiệu, bão/mưa lớn, nắng nóng)
   * - Làm tầng kiểm chứng logic cho quyết định của LLM.
   */
  apDungBoiCanhNoiBo(
    danhSachNen: DeXuatDatHangItem[],
    boiCanh: {
      thoiTiet?: KetQuaThoiTiet | null;
      ghiChuQuanLy?: string | null;
      tinTucNoiBat?: string[];
      tinTucTheoSanPham?: Record<string, string[]>;
    },
  ): { danhSach: DeXuatDatHangItem[]; nhanDinhTongQuan: string } {
    const ghiChuRaw = (boiCanh.ghiChuQuanLy || '').trim();
    const ghiChuNorm = boDauTiengViet(ghiChuRaw);
    const thoiTiet = boiCanh.thoiTiet;

    const tuKhoaPhot = [
      'phot',
      'thu hoi',
      'tay chay',
      'ngo doc',
      'kem chat luong',
      'tam ngung',
      'ngung nhap',
      'hang gia',
      'scandal',
      'dinh chi',
    ];
    const tuKhoaGiam = ['giam nhap', 'can nhac giam', 'han che nhap', 'ban cham lai'];
    const tuKhoaBaoMua = ['bao', 'mua lon', 'mua to', 'ngap lut', 'ap thap', 'thoi tiet xau', 'du tru'];
    const tuKhoaNangNong = ['nang nong', 'oi buc', 'nong dinh diem'];

    const coCanhBaoPhot = tuKhoaPhot.some((kw) => ghiChuNorm.includes(kw));
    const coCanhBaoGiam = tuKhoaGiam.some((kw) => ghiChuNorm.includes(kw));
    const coBaoMua =
      thoiTiet?.loaiCanhBao === 'BAO_MUA_LON' ||
      tuKhoaBaoMua.some((kw) => ghiChuNorm.includes(kw));
    const coNangNong =
      thoiTiet?.loaiCanhBao === 'NANG_NONG' ||
      tuKhoaNangNong.some((kw) => ghiChuNorm.includes(kw));

    const tuThietYeuBao = ['mi ', 'pho ', 'chao', 'gao', 'nuoc', 'sua', 'do hop', 'banh', 'luong kho', 'xuc xich'];
    const tuGiaiKhat = ['nuoc', 'tra ', 'coca', 'pepsi', 'sting', 'redbull', 'bia', 'sua', 'kem', 'ca phe'];

    let soSpTamNgung = 0;
    let soSpGiam = 0;
    let soSpTangDuTru = 0;

    const danhSach = danhSachNen.map((sp) => {
      const tenNorm = ` ${boDauTiengViet(sp.tenHang)} ${boDauTiengViet(sp.tenNhom || '')} `;
      const cacTuTenSp = boDauTiengViet(sp.tenHang)
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 3 && !['goi', 'hop', 'lon', 'chai', 'thung', 'loc', 'tui', 'sua', 'nuoc', 'banh'].includes(w));

      const khopGhiChuTheoTen =
        ghiChuNorm.length > 0 &&
        cacTuTenSp.some((w) => ghiChuNorm.includes(w));

      // Thu thập ĐỒNG THỜI tất cả các luồng thông tin bên ngoài tác động lên sản phẩm này
      const laHangHanNgan =
        sp.soNgayDuTruHieuLuc != null && sp.soNgayDuTruHieuLuc < sp.soNgayDuTru;
      const danhSachGhiChu = ghiChuRaw
        ? ghiChuRaw.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean)
        : [];
      const ghiChuKhopSp = danhSachGhiChu.filter((gc) => {
        const gcNorm = boDauTiengViet(gc);
        return cacTuTenSp.some((w) => gcNorm.includes(w));
      });
      const coLeTetCuoiTuan = ['le ', 'tet', 'cuoi tuan', 'dong khach', 'khuyen mai lon'].some((kw) =>
        ghiChuNorm.includes(kw),
      );

      const tinRiengSp = boiCanh.tinTucTheoSanPham?.[sp.hangHoaId] || [];
      const tinRuiRoSp = tinRiengSp.find((t) =>
        tuKhoaPhot.some((kw) => boDauTiengViet(t).includes(kw)),
      );
      const tuKhoaTangTruong = [
        'tang gia',
        'tang manh',
        'suc mua tang',
        'chay hang',
        'khan hiem',
        'thieu hang',
        'ban chay',
      ];
      const cacTinTangTruongSp = tinRiengSp.filter((t) =>
        tuKhoaTangTruong.some((kw) => boDauTiengViet(t).includes(kw)),
      );

      // Nhóm tín hiệu rủi ro (An toàn / Phốt / Giảm nhập)
      const yeuToRuiRo: string[] = [];
      let yeuCauTamNgung = false;
      let yeuCauGiam = false;

      if (tinRuiRoSp) {
        yeuCauTamNgung = true;
        yeuToRuiRo.push(`Tin cảnh báo: ${tinRuiRoSp.slice(0, 70)}`);
      }
      if (khopGhiChuTheoTen && (coCanhBaoPhot || coCanhBaoGiam)) {
        const noiDungGc = ghiChuKhopSp.join('; ') || ghiChuRaw;
        if (coCanhBaoPhot && !coCanhBaoGiam) {
          yeuCauTamNgung = true;
          yeuToRuiRo.push(`Cảnh báo rủi ro (Ghi chú QL): "${noiDungGc}"`);
        } else {
          yeuCauGiam = true;
          yeuToRuiRo.push(`Ghi chú QL giảm nhập: "${noiDungGc}"`);
        }
      }

      // Nhóm tín hiệu tăng nhu cầu / dự trữ sớm (gộp đồng thời Tin ngành + Thời tiết + Lễ/Cuối tuần)
      const yeuToTang: string[] = [];
      if (!laHangHanNgan) {
        if (cacTinTangTruongSp.length > 0) {
          yeuToTang.push(`Tin thị trường: ${cacTinTangTruongSp[0].slice(0, 70)}`);
        }
        if (coBaoMua && tuThietYeuBao.some((kw) => tenNorm.includes(kw))) {
          yeuToTang.push(
            thoiTiet?.loaiCanhBao === 'BAO_MUA_LON'
              ? 'Thời tiết mưa bão 5 ngày tới'
              : 'Bối cảnh mưa bão/thời tiết xấu',
          );
        }
        if (coNangNong && tuGiaiKhat.some((kw) => tenNorm.includes(kw))) {
          yeuToTang.push('Nắng nóng cao điểm (nhu cầu giải khát tăng)');
        }
        if (coLeTetCuoiTuan) {
          yeuToTang.push('Dịp lễ/cuối tuần đông khách');
        }
      }

      // Quyết định tổng hợp theo thang ưu tiên: An toàn (Tạm ngưng) > Giảm nhập > Tổng hợp tín hiệu tăng > Giữ nguyên
      if (yeuCauTamNgung) {
        soSpTamNgung += 1;
        const tatCaYeuTo = [...yeuToRuiRo, ...yeuToTang].join(' + ');
        return {
          ...sp,
          mucDoUuTien: 'THEO_DOI' as MucDoUuTienDeXuat,
          hanhDongDeXuat: 'TAM_NGUNG' as HanhDongDeXuatNhap,
          soLuongUomDeXuat: 0,
          soLuongCoSoTuongUng: 0,
          slDeXuat: 0,
          yeuToBenNgoai: tatCaYeuTo.slice(0, 140),
          lyDoDeXuat: `Tổng hợp bối cảnh (${tatCaYeuTo}) — ưu tiên an toàn, tạm ngưng nhập (0 ${sp.uomDeXuat}) chờ xác minh chất lượng dù tốc độ bán đạt ${sp.tocDoBanNgay} ${sp.donViCoSo}/ngày.`,
        };
      }

      if (yeuCauGiam) {
        soSpGiam += 1;
        const slGiam = Math.max(1, Math.floor(sp.soLuongUomDeXuat / 2));
        const slCoSoGiam = Number((slGiam * sp.heSoQuyDoiUom).toFixed(3));
        const tatCaYeuTo = [...yeuToRuiRo, ...yeuToTang].join(' + ');
        return {
          ...sp,
          mucDoUuTien: 'THEO_DOI' as MucDoUuTienDeXuat,
          hanhDongDeXuat: 'GIAM_NHAP' as HanhDongDeXuatNhap,
          soLuongUomDeXuat: slGiam,
          soLuongCoSoTuongUng: slCoSoGiam,
          slDeXuat: slCoSoGiam,
          yeuToBenNgoai: tatCaYeuTo.slice(0, 140),
          lyDoDeXuat: `Tổng hợp bối cảnh (${tatCaYeuTo}) — giảm nhập còn ${slGiam} ${sp.uomDeXuat} (${slCoSoGiam} ${sp.donViCoSo}) để hạn chế rủi ro tồn đọng.`,
        };
      }

      if (yeuToTang.length > 0) {
        soSpTangDuTru += 1;
        // Nếu đồng thời có >= 2 luồng tín hiệu tăng (vd: bão + tin ngành tăng giá), tăng mạnh hơn (+2 UOM, vẫn kẹp trần)
        const mucTang = yeuToTang.length >= 2 ? 2 : 1;
        const slTang = Math.min(
          Math.max(sp.soLuongUomDeXuat + 1, Math.ceil(sp.soLuongUomDeXuat * 2)),
          sp.soLuongUomDeXuat + mucTang,
        );
        const slCoSoTang = Number((slTang * sp.heSoQuyDoiUom).toFixed(3));
        const tomTatTang = yeuToTang.join(' + ');
        return {
          ...sp,
          hanhDongDeXuat: 'TANG_DU_TRU' as HanhDongDeXuatNhap,
          soLuongUomDeXuat: slTang,
          soLuongCoSoTuongUng: slCoSoTang,
          slDeXuat: slCoSoTang,
          yeuToBenNgoai: tomTatTang.slice(0, 140),
          lyDoDeXuat: `${sp.lyDoDeXuat} Tổng hợp ${yeuToTang.length} yếu tố (${tomTatTang}) — đề xuất tăng dự trữ lên ${slTang} ${sp.uomDeXuat} (${slCoSoTang} ${sp.donViCoSo}).`,
        };
      }

      return {
        ...sp,
        hanhDongDeXuat: 'GIU_NGUYEN' as HanhDongDeXuatNhap,
        yeuToBenNgoai: null,
      };
    });

    const parts: string[] = [];
    if (soSpTamNgung > 0) parts.push(`tạm ngưng nhập ${soSpTamNgung} SP do rủi ro chất lượng/thương hiệu`);
    if (soSpGiam > 0) parts.push(`giảm nhập ${soSpGiam} SP`);
    if (soSpTangDuTru > 0) parts.push(`tăng dự trữ sớm ${soSpTangDuTru} SP theo thời tiết/nhu cầu`);
    const nhanDinhTongQuan =
      parts.length > 0
        ? `Hệ thống đã điều chỉnh theo yếu tố bên ngoài: ${parts.join(', ')}.`
        : 'Chưa phát hiện biến động bất thường từ thời tiết/tin tức — giữ nguyên mức đề xuất tối ưu theo tốc độ bán & FEFO.';

    return { danhSach, nhanDinhTongQuan };
  }

  /**
   * AI Purchasing Decision Agent (Groq / OpenAI-compatible) kết hợp:
   * 1) Dữ liệu nội bộ (tốc độ bán 7N/14N, tồn bán kịp FEFO, rủi ro HSD, vòng đời HSD, PO đang về, UOM)
   * 2) Dữ liệu bên ngoài thời gian thực (Open-Meteo thời tiết 5 ngày, Google News RSS thị trường, Ghi chú tình huống từ Quản lý)
   * 3) Guardrails hậu kiểm + Fallback thông minh an toàn.
   */
  async phanTichDeXuat(
    danhSachNen: DeXuatDatHangItem[],
    soNgayDuTru = 7,
    tuyChon?: TuyChonPhanTichAi,
  ): Promise<KetQuaPhanTichDeXuatAi> {
    const thoiGianPhanTich = new Date().toISOString();
    const ghiChuQuanLy = tuyChon?.ghiChuQuanLy?.trim() || null;
    const khuVucKey = (tuyChon?.khuVuc || process.env.AI_LOCATION || 'HA_NOI').toUpperCase();
    const tenKhuVuc = TOA_DO_KHU_VUC[khuVucKey]?.ten || 'Hà Nội';

    if (danhSachNen.length === 0) {
      return {
        nguonPhanTich: 'CONG_THUC_NOI_BO',
        moTaNguon: 'Tất cả sản phẩm hiện đều đủ tồn kho theo tốc độ bán.',
        thoiGianPhanTich,
        soNgayDuTru,
        tomTatBoiCanh: {
          khuVuc: tenKhuVuc,
          ghiChuQuanLy,
          nhanDinhTongQuan: 'Không có sản phẩm thiếu hàng cần nhập trong kỳ.',
        },
        danhSach: [],
      };
    }

    // 1. Thu thập dữ liệu bên ngoài (Thời tiết thực tế + Tin tức thị trường) — bỏ qua khi chạy test để không phụ thuộc mạng
    const batTraCuu =
      tuyChon?.batTraCuuBenNgoai !== undefined
        ? tuyChon.batTraCuuBenNgoai
        : process.env.NODE_ENV !== 'test';

    let thoiTiet: KetQuaThoiTiet | null = null;
    let tinTucNoiBat: string[] = [];
    let tinTucChiTiet: TinTucThiTruongItem[] = [];
    let tinTucTheoSanPham: Record<string, string[]> = {};
    if (batTraCuu) {
      const [tt, tinObj] = await Promise.all([
        this.layDuBaoThoiTiet(khuVucKey),
        this.layTinTucThiTruong(danhSachNen, ghiChuQuanLy || undefined),
      ]);
      thoiTiet = tt;
      tinTucNoiBat = tinObj.tinTucNoiBat;
      tinTucChiTiet = tinObj.tinTucChiTiet;
      tinTucTheoSanPham = tinObj.tinTucTheoSanPham;
    }

    const tomTatBoiCanhCoBan: TomTatBoiCanhAi = {
      khuVuc: tenKhuVuc,
      thoiTiet: thoiTiet?.moTa || null,
      nguonThoiTiet: thoiTiet?.nguonUrl || null,
      tinTucNoiBat,
      tinTucChiTiet,
      ghiChuQuanLy,
    };

    const llm = this.layCauHinhLlm();
    if (process.env.NODE_ENV === 'test' || llm.nhaCungCap === 'NONE') {
      const kqNoiBo = this.apDungBoiCanhNoiBo(danhSachNen, {
        thoiTiet,
        ghiChuQuanLy,
        tinTucNoiBat,
        tinTucTheoSanPham,
      });
      return {
        nguonPhanTich: 'CONG_THUC_NOI_BO',
        moTaNguon:
          llm.nhaCungCap === 'NONE'
            ? 'Chưa cấu hình Groq/OpenAI API Key — đang dùng công thức FEFO + bộ lọc bối cảnh thời tiết/ghi chú nội bộ.'
            : 'Chế độ kiểm thử — sử dụng công thức FEFO + bộ lọc bối cảnh bên ngoài.',
        thoiGianPhanTich,
        soNgayDuTru,
        tomTatBoiCanh: {
          ...tomTatBoiCanhCoBan,
          nhanDinhTongQuan: kqNoiBo.nhanDinhTongQuan,
        },
        danhSach: kqNoiBo.danhSach,
      };
    }

    // Giới hạn tối đa 20 sản phẩm ưu tiên cao nhất gửi vào LLM để phản hồi nhanh (< 9s)
    const nhomGuiAi = danhSachNen.slice(0, 20);
    const payloadRutGon = nhomGuiAi.map((sp) => ({
      hangHoaId: sp.hangHoaId,
      tenHang: sp.tenHang,
      tenNhom: sp.tenNhom ?? null,
      donViCoSo: sp.donViCoSo,
      tonHienTai: sp.tonHienTai,
      tonKhaDungBanKip: sp.tonKhaDungBanKip ?? sp.tonHienTai,
      soLuongRuiRoHetHan: sp.soLuongRuiRoHetHan ?? 0,
      hsdGanNhat: sp.hsdGanNhat ?? null,
      soNgayConLaiHsdGanNhat: sp.soNgayConLaiHsdGanNhat ?? null,
      vongDoiHsdNgay: sp.vongDoiHsdNgay ?? null,
      soNgayDuTruHieuLuc: sp.soNgayDuTruHieuLuc ?? sp.soNgayDuTru,
      tonToiThieu: sp.tonToiThieu,
      dangDatChuaNhan: sp.dangDatChuaNhan,
      soLuongCanDate: sp.soLuongCanDate,
      tocDoBan14Ngay: sp.tocDoBanNgay,
      tocDoBan7Ngay: sp.tocDoBan7Ngay,
      xuHuongBan: sp.xuHuongBan,
      soNgayTonConLai: sp.soNgayTonConLai,
      uomDeXuat: sp.uomDeXuat,
      heSoQuyDoiUom: sp.heSoQuyDoiUom,
      soLuongUomDeXuatMacDinh: sp.soLuongUomDeXuat,
      tinTucLienQuan: tinTucTheoSanPham[sp.hangHoaId] || [],
    }));

    const systemPrompt = `Bạn là Giám đốc Thu mua AI (AI Purchasing Decision Agent) của Siêu thị Mini KeyMart. Mục tiêu: đề xuất số lượng nhập hợp lý nhất cho từng sản phẩm, vừa tránh đứt hàng vừa tránh hàng hết hạn, đồng thời phản ứng đúng với bối cảnh bên ngoài.

# DỮ LIỆU ĐẦU VÀO
1) Nội bộ: tốc độ bán 14N/7N, tonKhaDungBanKip (tồn còn bán kịp trước HSD), soLuongRuiRoHetHan, vongDoiHsdNgay, hàng đang về từ PO, UOM nhập.
2) Bên ngoài: thời tiết 5 ngày tới, tinTucLienQuan (tin nhãn hàng + tin ngành hàng, kèm ngày [dd/MM/yyyy]), ghi chú trực tiếp từ Quản lý.

# NGUYÊN TẮC CHUNG
- Chỉ dùng dữ liệu được cung cấp. TUYỆT ĐỐI KHÔNG bịa tin tức, phốt, số liệu hay sự kiện. Thiếu dữ liệu thì nói rõ trong lyDoDeXuat và chọn hướng thận trọng (GIU_NGUYEN hoặc GIAM_NHAP), không đoán.
- Mọi sản phẩm trong đầu vào đều phải có đúng 1 dòng trong items, không bỏ sót, không thêm hangHoaId lạ.

# QUY TRÌNH SUY LUẬN (làm tuần tự cho từng sản phẩm)
Bước 1 - Mức nhập nền (FEFO):
  Nhu cầu dự kiến = tốc độ bán (ưu tiên 7N nếu lệch rõ so với 14N, vì phản ánh xu hướng mới) x số ngày cần phủ.
  Cần nhập = Nhu cầu dự kiến - tonKhaDungBanKip - hàng đang về. Nếu <= 0 thì mức nền = 0.
  Chỉ tính tonKhaDungBanKip, không tính phần soLuongRuiRoHetHan là tồn dùng được.
  Làm tròn lên theo UOM nhập, luôn là số nguyên >= 0.

Bước 2 - Điều chỉnh theo bối cảnh bên ngoài:
  - Đánh giá độ tin cậy của từng tin: tin trực tiếp về đúng sản phẩm/thương hiệu > tin ngành hàng chung; tin mới hơn nặng hơn tin cũ; nhiều nguồn độc lập cùng xác nhận thì tin cậy hơn; một nguồn đơn lẻ, mơ hồ thì chỉ coi là tín hiệu yếu.
  - Tin cũ (hơn tháng trước) và không còn được nhắc lại thì giảm trọng số mạnh.
  - Thời tiết: mưa bão/ngập => tăng hàng thiết yếu (mì, nước, sữa hộp, đồ khô), giảm hàng tươi dễ hỏng; nắng nóng cao điểm => tăng đồ uống, giải khát.
  - Lễ Tết, tăng giá sắp tới, khuyến mãi từ ghi chú Quản lý => cân nhắc tăng dự trữ.

Bước 3 - Kiểm tra ràng buộc (luôn áp dụng sau cùng, ràng buộc thắng mọi cơ hội):
  - Số lượng nhập + tồn khả dụng + hàng đang về KHÔNG được vượt lượng ước tính bán hết trong vongDoiHsdNgay (đặc biệt hàng hạn ngắn).
  - Nếu soLuongRuiRoHetHan đang cao: không nhập thêm theo hướng tăng, ưu tiên GIAM_NHAP/GIU_NGUYEN để xả hàng cũ trước.

# THỨ TỰ ƯU TIÊN KHI CÁC TÍN HIỆU MÂU THUẪN
1. An toàn thực phẩm / thu hồi / phốt chất lượng
2. Ghi chú trực tiếp của Quản lý
3. Rủi ro hết hạn và vòng đời HSD
4. Nguy cơ đứt hàng (tốc độ bán, thời tiết, lễ Tết)
5. Cơ hội tăng doanh số
Nếu ghi chú Quản lý mâu thuẫn với số liệu (ví dụ bảo tăng nhưng tồn cận hạn rất nhiều), vẫn tôn trọng ý Quản lý nhưng nêu rõ rủi ro trong lyDoDeXuat.

# HÀNH ĐỘNG ĐỀ XUẤT (hanhDongDeXuat)
- "TAM_NGUNG": soLuongUomDeXuat = 0, mucDoUuTien = "THEO_DOI". Dùng khi có cảnh báo phốt/thu hồi/tẩy chay liên quan trực tiếp đến sản phẩm hoặc thương hiệu, KỂ CẢ khi tốc độ bán đang cao. Chỉ cần tin trực tiếp, đáng tin; không tạm ngưng chỉ vì tin đồn mơ hồ hoặc không liên quan đúng thương hiệu.
- "GIAM_NHAP": giảm xuống mức tối thiểu an toàn (thấp hơn mức nền). Dùng khi rủi ro thương hiệu nhẹ, sức mua giảm mạnh, tồn cận hạn nhiều, hoặc nhập thêm sẽ vượt vòng đời HSD.
- "TANG_DU_TRU": cao hơn mức nền, nhưng không vượt ràng buộc HSD (Bước 3). Dùng khi có thời tiết xấu, nắng nóng, lễ Tết, xu hướng 7N tăng mạnh, hoặc cảnh báo tăng giá/cháy hàng được nhiều nguồn xác nhận. Mức tăng tương xứng độ mạnh của tín hiệu (tín hiệu yếu: tăng nhẹ khoảng 10-20%; tín hiệu mạnh và rõ: có thể 30-50%), không tăng tùy tiện.
- "GIU_NGUYEN": giữ đúng mức nền theo Bước 1 khi không có yếu tố bên ngoài đáng kể.
Số lượng phải khớp với hành động: TANG_DU_TRU > mức nền, GIAM_NHAP < mức nền, GIU_NGUYEN = mức nền, TAM_NGUNG = 0.

# MỨC ƯU TIÊN (mucDoUuTien — chỉ dùng đúng 1 trong 3 giá trị)
- "KHAN_CAP": sắp hết hàng hoặc sắp đứt trong thời gian ngắn và đây là hàng bán chạy/thiết yếu.
- "NEN_NHAP": cần nhập trong đợt này theo kế hoạch thường hoặc tăng dự trữ.
- "THEO_DOI": không nhập (TAM_NGUNG), chưa cần nhập, hoặc cần theo dõi xả cận hạn.

# NGUYÊN TẮC GỘP ĐA LUỒNG THÔNG TIN
- Với mỗi sản phẩm, PHẢI tổng hợp ĐỒNG THỜI tất cả các luồng trong đầu vào (Thời tiết 5 ngày + toàn bộ tinTucLienQuan của sản phẩm/ngành + tất cả mục trong danhSachGhiChuQuanLy + số liệu FEFO/HSD), tuyệt đối không chỉ nhìn 1 yếu tố đơn lẻ.
- Nếu nhiều yếu tố cùng tác động lên 1 sản phẩm, phải cân đối chung theo Thang ưu tiên và nêu đủ các yếu tố chính trong yeuToBenNgoai & lyDoDeXuat.
- Đưa ra phân tích nhất quán, khách quan dựa trên số liệu để các lần chạy với cùng dữ liệu cho kết quả đồng nhất.

# VĂN PHONG TRƯỜNG LÝ DO
- yeuToBenNgoai: <= 15 từ, nêu đúng yếu tố tác động (ví dụ "Bão 5 ngày tới, nhu cầu mì tăng"); null nếu không bị ảnh hưởng.
- lyDoDeXuat: 1-2 câu tiếng Việt có dấu, BẮT BUỘC trích số liệu cụ thể (tốc độ bán, tồn khả dụng, rủi ro HSD...) và yếu tố bên ngoài nếu có. Không viết chung chung kiểu "bán chạy nên nhập thêm".
- nhanDinhTongQuan: 1-2 câu tóm tắt chiến lược đợt nhập này (nhóm hàng nào tăng/giảm/tạm ngưng và vì sao).

# ĐỊNH DẠNG TRẢ VỀ
Chỉ trả về MỘT đối tượng JSON hợp lệ, không markdown, không giải thích ngoài JSON:
{"nhanDinhTongQuan":"...","items":[{"hangHoaId":"...","mucDoUuTien":"KHAN_CAP","hanhDongDeXuat":"TANG_DU_TRU","soLuongUomDeXuat":2,"yeuToBenNgoai":"Mưa bão 5 ngày tới","lyDoDeXuat":"..."}]}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const url = `${llm.baseUrl.replace(/\/+$/, '')}/chat/completions`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${llm.apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: llm.model,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: JSON.stringify({
                soNgayDuTru,
                boiCanhBenNgoai: {
                  khuVuc: tenKhuVuc,
                  thoiTiet: thoiTiet?.moTa || 'Không có cảnh báo thời tiết bất thường',
                  tinTucThiTruong: tinTucNoiBat,
                  ghiChuQuanLy: ghiChuQuanLy || 'Không có ghi chú đặc biệt',
                  danhSachGhiChuQuanLy: ghiChuQuanLy
                    ? ghiChuQuanLy.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean)
                    : [],
                },
                sanPhams: payloadRutGon,
              }),
            },
          ],
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`${llm.nhaCungCap} HTTP ${res.status}: ${errText.slice(0, 160)}`);
      }

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawContent = json?.choices?.[0]?.message?.content?.trim();
      if (!rawContent) {
        throw new Error('Phản hồi AI rỗng');
      }

      const parsed = JSON.parse(rawContent) as {
        nhanDinhTongQuan?: string;
        items?: GoiYTuAiItem[];
      };
      const mapAi = new Map<string, GoiYTuAiItem>();
      for (const it of parsed.items || []) {
        if (it && typeof it.hangHoaId === 'string') {
          mapAi.set(it.hangHoaId, it);
        }
      }

      const mucHopLe = new Set<MucDoUuTienDeXuat>(['KHAN_CAP', 'NEN_NHAP', 'THEO_DOI']);
      const hanhDongHopLe = new Set<HanhDongDeXuatNhap>([
        'TANG_DU_TRU',
        'GIU_NGUYEN',
        'GIAM_NHAP',
        'TAM_NGUNG',
      ]);

      const danhSachKetHop: DeXuatDatHangItem[] = danhSachNen.map((sp) => {
        const goiY = mapAi.get(sp.hangHoaId);
        if (!goiY) {
          return { ...sp, hanhDongDeXuat: 'GIU_NGUYEN', yeuToBenNgoai: null };
        }

        const hanhDongMoi: HanhDongDeXuatNhap =
          goiY.hanhDongDeXuat && hanhDongHopLe.has(goiY.hanhDongDeXuat)
            ? goiY.hanhDongDeXuat
            : 'GIU_NGUYEN';

        const uuTienMoi =
          goiY.mucDoUuTien && mucHopLe.has(goiY.mucDoUuTien)
            ? goiY.mucDoUuTien
            : sp.mucDoUuTien;

        // Guardrails an toàn:
        // - Cho phép slUomMoi = 0 CHỈ KHI hanhDongMoi === 'TAM_NGUNG' (phốt/thu hồi/ngừng nhập)
        // - Các trường hợp còn lại kẹp trong [1, min(3x mức nền, trần theo vòng đời HSD)]
        const tranTheoNen = Math.max(sp.soLuongUomDeXuat * 3, 5);
        const tranTheoHsd =
          sp.vongDoiHsdNgay != null &&
            sp.soNgayDuTruHieuLuc != null &&
            sp.soNgayDuTruHieuLuc < sp.soNgayDuTru &&
            sp.tocDoBanNgay > 0
            ? Math.max(
              sp.soLuongUomDeXuat,
              Math.floor((sp.tocDoBanNgay * sp.vongDoiHsdNgay) / Math.max(1, sp.heSoQuyDoiUom)),
            )
            : tranTheoNen;
        const tranAnToan = Math.max(1, Math.min(tranTheoNen, tranTheoHsd));

        const slAiRaw = Number(goiY.soLuongUomDeXuat);
        let slUomMoi: number;
        if (hanhDongMoi === 'TAM_NGUNG') {
          slUomMoi = 0;
        } else if (Number.isFinite(slAiRaw) && slAiRaw >= 1) {
          slUomMoi = Math.min(Math.max(1, Math.round(slAiRaw)), tranAnToan);
        } else {
          slUomMoi = sp.soLuongUomDeXuat;
        }

        const slCoSoMoi = Number((slUomMoi * sp.heSoQuyDoiUom).toFixed(3));
        const lyDoMoi =
          typeof goiY.lyDoDeXuat === 'string' && goiY.lyDoDeXuat.trim().length >= 8
            ? goiY.lyDoDeXuat.trim()
            : sp.lyDoDeXuat;
        const yeuToMoi =
          typeof goiY.yeuToBenNgoai === 'string' && goiY.yeuToBenNgoai.trim().length > 0
            ? goiY.yeuToBenNgoai.trim()
            : null;

        return {
          ...sp,
          mucDoUuTien: uuTienMoi,
          hanhDongDeXuat: hanhDongMoi,
          yeuToBenNgoai: yeuToMoi,
          soLuongUomDeXuat: slUomMoi,
          soLuongCoSoTuongUng: slCoSoMoi,
          slDeXuat: slCoSoMoi,
          lyDoDeXuat: lyDoMoi,
          nguonDeXuat: 'AI_AGENT',
        };
      });

      return {
        nguonPhanTich: 'AI_AGENT',
        moTaNguon: `Phân tích bởi AI Agent (${llm.nhaCungCap} · ${llm.model}) kết hợp FEFO, thời tiết ${tenKhuVuc} & tin tức thị trường.`,
        thoiGianPhanTich,
        soNgayDuTru,
        tomTatBoiCanh: {
          ...tomTatBoiCanhCoBan,
          nhanDinhTongQuan:
            typeof parsed.nhanDinhTongQuan === 'string' && parsed.nhanDinhTongQuan.trim()
              ? parsed.nhanDinhTongQuan.trim()
              : null,
        },
        danhSach: danhSachKetHop,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi kết nối AI';
      this.logger.warn(`AI Purchasing Agent fallback sang công thức + bối cảnh nội bộ: ${msg}`);
      const kqNoiBo = this.apDungBoiCanhNoiBo(danhSachNen, {
        thoiTiet,
        ghiChuQuanLy,
        tinTucNoiBat,
        tinTucTheoSanPham,
      });
      return {
        nguonPhanTich: 'CONG_THUC_NOI_BO',
        moTaNguon: `AI tạm thời không khả dụng (${msg}) — đã áp dụng công thức FEFO + bộ phân tích bối cảnh thời tiết/ghi chú nội bộ.`,
        thoiGianPhanTich,
        soNgayDuTru,
        tomTatBoiCanh: {
          ...tomTatBoiCanhCoBan,
          nhanDinhTongQuan: kqNoiBo.nhanDinhTongQuan,
        },
        danhSach: kqNoiBo.danhSach,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
