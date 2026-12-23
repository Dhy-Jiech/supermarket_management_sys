import { Injectable, Logger } from '@nestjs/common';
import {
  HE_SO_DUONG_BO_HAVERSINE,
  tinhKhoangCachHaversineKm,
  type ToaDoDiaLy,
} from '@sieuthi/shared';

export interface KetQuaTimToaDo {
  viDo: number;
  kinhDo: number;
  diaChiDayDu: string;
  laToaDoGanDung?: boolean;
}

export interface KetQuaQuangDuong {
  khoangCachKm: number;
  nguon: 'OSRM' | 'HAVERSINE';
}

const REGEX_TIEN_TO_CHI_TIET_VN =
  /^(số|so|ngõ|ngo|ngách|ngach|hẻm|hem|thôn|thon|xóm|xom|tổ|to|ấp|ap|khu\s+phố|kp\.?|lô|lo|nhà|nha|tầng|tang|phòng|phong)\b/i;

/**
 * Tạo danh sách truy vấn địa chỉ Việt Nam rút gọn dần (tối đa 4 mức) để fallback
 * khi OpenStreetMap Nominatim không tìm thấy địa chỉ quá chi tiết có số nhà/ngõ/thôn.
 */
export function taoDanhSachTruyVanDiaChiVn(diaChiRaw: string): string[] {
  const sach = (diaChiRaw || '')
    .replace(/\s*,\s*/g, ', ')
    .replace(/,+/g, ',')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^,\s*|\s*,$/g, '');
  if (sach.length < 3) return [];

  const ketQua: string[] = [];
  const daCo = new Set<string>();
  const them = (ungVien: string) => {
    const chuan = ungVien.replace(/\s*,\s*/g, ', ').replace(/\s+/g, ' ').trim();
    if (chuan.length < 3) return;
    const khoa = chuan.toLowerCase();
    if (!daCo.has(khoa)) {
      daCo.add(khoa);
      ketQua.push(chuan);
    }
  };

  // Mức 1: địa chỉ đầy đủ đã chuẩn hóa khoảng trắng/dấu phẩy
  them(sach);

  const cacPhan = sach
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (cacPhan.length >= 2) {
    // Mức 2: bỏ các tiền tố chi tiết ở đầu (số nhà, ngõ, ngách, hẻm, thôn, xóm, tổ, ấp...)
    const phanHanhChinh = [...cacPhan];
    while (
      phanHanhChinh.length > 2 &&
      REGEX_TIEN_TO_CHI_TIET_VN.test(phanHanhChinh[0])
    ) {
      phanHanhChinh.shift();
    }
    if (phanHanhChinh.length >= 2) {
      them(phanHanhChinh.join(', '));
    }

    // Mức 3+: bỏ dần từng phần bên trái, giữ lại tối thiểu 2 cấp cuối
    for (let i = 1; i <= cacPhan.length - 2; i += 1) {
      them(cacPhan.slice(i).join(', '));
    }
  }

  return ketQua.slice(0, 4);
}

interface MucCache<T> {
  giaTri: T;
  hetHan: number;
}

const TTL_CACHE_MS = 10 * 60 * 1000;
const SO_MUC_CACHE_TOI_DA = 500;
const USER_AGENT_NOMINATIM = 'KeyMartSupermarket/1.0 (hotro@keymart.vn)';

@Injectable()
export class DinhViBanDoService {
  private readonly logger = new Logger(DinhViBanDoService.name);
  private readonly cacheGeocode = new Map<string, MucCache<KetQuaTimToaDo | null>>();
  private readonly cacheReverse = new Map<string, MucCache<string | null>>();
  private readonly cacheRoute = new Map<string, MucCache<KetQuaQuangDuong>>();

  private docCache<T>(map: Map<string, MucCache<T>>, key: string): { hit: boolean; value?: T } {
    const muc = map.get(key);
    if (!muc) return { hit: false };
    if (Date.now() > muc.hetHan) {
      map.delete(key);
      return { hit: false };
    }
    return { hit: true, value: muc.giaTri };
  }

  private ghiCache<T>(map: Map<string, MucCache<T>>, key: string, giaTri: T): void {
    if (map.size >= SO_MUC_CACHE_TOI_DA) {
      const khoaDau = map.keys().next().value;
      if (khoaDau !== undefined) {
        map.delete(khoaDau);
      }
    }
    map.set(key, { giaTri, hetHan: Date.now() + TTL_CACHE_MS });
  }

  private chuanHoaKhoaDiaChi(diaChi: string): string {
    return diaChi.trim().toLowerCase().replace(/\s+/g, ' ');
  }

  private taoKhoaToaDo(viDo: number, kinhDo: number): string {
    return `${viDo.toFixed(5)},${kinhDo.toFixed(5)}`;
  }

  /**
   * Gọi Nominatim cho đúng 1 chuỗi truy vấn địa chỉ.
   */
  private async goiNominatimSearch(truyVan: string): Promise<{
    ketQua: KetQuaTimToaDo | null;
    loiKetNoi: boolean;
  }> {
    try {
      const url =
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=vn&addressdetails=1&q=` +
        encodeURIComponent(truyVan);
      const res = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT_NOMINATIM,
          'Accept-Language': 'vi',
        },
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) {
        this.logger.warn(`Nominatim search lỗi HTTP ${res.status} cho "${truyVan}"`);
        return { ketQua: null, loiKetNoi: true };
      }

      const data = (await res.json()) as Array<{
        lat?: string;
        lon?: string;
        display_name?: string;
      }>;
      if (!Array.isArray(data) || data.length === 0) {
        return { ketQua: null, loiKetNoi: false };
      }

      const viDo = Number(data[0].lat);
      const kinhDo = Number(data[0].lon);
      if (!Number.isFinite(viDo) || !Number.isFinite(kinhDo)) {
        return { ketQua: null, loiKetNoi: false };
      }

      return {
        ketQua: {
          viDo: Math.round(viDo * 1e7) / 1e7,
          kinhDo: Math.round(kinhDo * 1e7) / 1e7,
          diaChiDayDu: String(data[0].display_name || truyVan),
        },
        loiKetNoi: false,
      };
    } catch (err) {
      this.logger.warn(
        `Nominatim search thất bại/timeout cho "${truyVan}": ${err instanceof Error ? err.message : String(err)}`,
      );
      return { ketQua: null, loiKetNoi: true };
    }
  }

  /**
   * Chuyển đổi địa chỉ sang tọa độ (lat, lng) qua OpenStreetMap Nominatim.
   * Tự động fallback rút gọn theo từng cấp hành chính khi địa chỉ quá chi tiết (ngõ/ngách/thôn).
   * Có cache 10 phút trong bộ nhớ theo địa chỉ gốc để tránh gọi lặp & vượt giới hạn tần suất.
   */
  async timToaDoTuDiaChi(diaChi: string): Promise<KetQuaTimToaDo | null> {
    const sach = (diaChi || '').trim();
    if (sach.length < 3) return null;

    const cacheKey = this.chuanHoaKhoaDiaChi(sach);
    const cached = this.docCache(this.cacheGeocode, cacheKey);
    if (cached.hit) return cached.value ?? null;

    const danhSachTruyVan = taoDanhSachTruyVanDiaChiVn(sach);
    let coLoiKetNoi = false;

    for (let i = 0; i < danhSachTruyVan.length; i += 1) {
      const truyVan = danhSachTruyVan[i];
      const { ketQua, loiKetNoi } = await this.goiNominatimSearch(truyVan);
      if (loiKetNoi) {
        coLoiKetNoi = true;
        break;
      }
      if (ketQua) {
        const ketQuaDayDu: KetQuaTimToaDo =
          i > 0 ? { ...ketQua, laToaDoGanDung: true } : ketQua;
        if (i > 0) {
          this.logger.log(
            `Nominatim fallback cấp ${i + 1} thành công cho "${sach}" bằng "${truyVan}"`,
          );
        }
        this.ghiCache(this.cacheGeocode, cacheKey, ketQuaDayDu);
        return ketQuaDayDu;
      }
    }

    if (!coLoiKetNoi) {
      this.ghiCache(this.cacheGeocode, cacheKey, null);
    }
    return null;
  }

  /**
   * Reverse Geocoding: lấy địa chỉ gợi ý tiếng Việt từ cặp tọa độ GPS (lat, lng).
   */
  async layDiaChiTuToaDo(viDo: number, kinhDo: number): Promise<string | null> {
    if (!Number.isFinite(viDo) || !Number.isFinite(kinhDo)) return null;

    const cacheKey = this.taoKhoaToaDo(viDo, kinhDo);
    const cached = this.docCache(this.cacheReverse, cacheKey);
    if (cached.hit) return cached.value ?? null;

    try {
      const url =
        `https://nominatim.openstreetmap.org/reverse?format=json&zoom=18&addressdetails=1` +
        `&lat=${encodeURIComponent(String(viDo))}&lon=${encodeURIComponent(String(kinhDo))}`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT_NOMINATIM,
          'Accept-Language': 'vi',
        },
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) {
        this.logger.warn(`Nominatim reverse lỗi HTTP ${res.status}`);
        this.ghiCache(this.cacheReverse, cacheKey, null);
        return null;
      }

      const data = (await res.json()) as { display_name?: string };
      const diaChi = data?.display_name ? String(data.display_name).trim() : null;
      this.ghiCache(this.cacheReverse, cacheKey, diaChi);
      return diaChi;
    } catch (err) {
      this.logger.warn(
        `Nominatim reverse thất bại/timeout: ${err instanceof Error ? err.message : String(err)}`,
      );
      return null;
    }
  }

  /**
   * Tính quãng đường đường bộ (km) qua OSRM public API.
   * Nếu OSRM lỗi hoặc timeout, tự động fallback sang công thức Haversine × 1.25.
   */
  async tinhQuangDuongKm(
    diemA: ToaDoDiaLy,
    diemB: ToaDoDiaLy,
  ): Promise<KetQuaQuangDuong> {
    if (diemA.viDo === diemB.viDo && diemA.kinhDo === diemB.kinhDo) {
      return { khoangCachKm: 0, nguon: 'OSRM' };
    }

    const cacheKey = `${this.taoKhoaToaDo(diemA.viDo, diemA.kinhDo)}->${this.taoKhoaToaDo(diemB.viDo, diemB.kinhDo)}`;
    const cached = this.docCache(this.cacheRoute, cacheKey);
    if (cached.hit && cached.value) return cached.value;

    try {
      const url =
        `https://router.project-osrm.org/route/v1/driving/` +
        `${diemA.kinhDo},${diemA.viDo};${diemB.kinhDo},${diemB.viDo}?overview=false`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT_NOMINATIM,
        },
        signal: AbortSignal.timeout(4000),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          code?: string;
          routes?: Array<{ distance?: number }>;
        };
        const distMeters = data?.routes?.[0]?.distance;
        if (
          data?.code === 'Ok' &&
          typeof distMeters === 'number' &&
          Number.isFinite(distMeters) &&
          distMeters >= 0
        ) {
          const khoangCachKm = Math.round((distMeters / 1000) * 100) / 100;
          const kq: KetQuaQuangDuong = { khoangCachKm, nguon: 'OSRM' };
          this.ghiCache(this.cacheRoute, cacheKey, kq);
          return kq;
        }
      }
      this.logger.warn(`OSRM không trả tuyến hợp lệ (HTTP ${res.status}), chuyển sang Haversine × ${HE_SO_DUONG_BO_HAVERSINE}`);
    } catch (err) {
      this.logger.warn(
        `OSRM thất bại/timeout (${err instanceof Error ? err.message : String(err)}), chuyển sang Haversine × ${HE_SO_DUONG_BO_HAVERSINE}`,
      );
    }

    const khoangCachKm = tinhKhoangCachHaversineKm(
      diemA,
      diemB,
      HE_SO_DUONG_BO_HAVERSINE,
    );
    return { khoangCachKm, nguon: 'HAVERSINE' };
  }
}

