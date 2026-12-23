import axios, { AxiosError } from 'axios';
import type {
  DanhGiaSanPhamView,
  DanhMucStorefront,
  DonHangOnlineView,
  DongGioHangStorefrontInput,
  HinhThucNhanOnlineType,
  KetQuaDanhGiaSanPhamStorefront,
  KetQuaDanhSachSanPhamStorefront,
  KetQuaKiemTraDuDieuKienDanhGia,
  KetQuaTinhThuGioHangStorefront,
  KhuyenMaiStorefront,
  PhuongThucThanhToanOnlineType,
  SanPhamStorefront,
  ThongTinCuaHangStorefront,
} from '@sieuthi/shared';
import { taoUuidV7 } from './dinhDang';

export class LoiStorefrontApi extends Error {
  constructor(
    public readonly status: number,
    public readonly maLoi: string,
    thongDiep: string,
  ) {
    super(thongDiep);
    this.name = 'LoiStorefrontApi';
  }
}

export function layBaseUrlApiV1(): string {
  const envUrl = import.meta.env?.VITE_API_URL as string | undefined;
  return (envUrl || '/api/v1').replace(/\/$/, '');
}

export function layBaseUrlStorefront(): string {
  return `${layBaseUrlApiV1()}/storefront`;
}

const storefrontHttp = axios.create({
  baseURL: layBaseUrlStorefront(),
  timeout: 15000,
});

const onlineHttp = axios.create({
  baseURL: `${layBaseUrlApiV1()}/online`,
  timeout: 15000,
});

for (const client of [storefrontHttp, onlineHttp]) {
  client.interceptors.response.use(
    (res) => {
      if (
        res.data &&
        typeof res.data === 'object' &&
        'duLieu' in res.data &&
        'thanhCong' in res.data
      ) {
        res.data = (res.data as { duLieu: unknown }).duLieu;
      }
      return res;
    },
    (
      err: AxiosError<{
        thongDiep?: string | string[];
        message?: string | string[];
        maLoi?: string;
        code?: string;
      }>,
    ) => {
      const status = err.response?.status ?? 0;
      const rawMsg =
        err.response?.data?.thongDiep ??
        err.response?.data?.message ??
        err.message ??
        'Không thể kết nối đến hệ thống KeyMart';
      const thongDiep = Array.isArray(rawMsg) ? rawMsg.join('; ') : String(rawMsg);
      const maLoi = err.response?.data?.maLoi ?? err.response?.data?.code ?? 'LOI_HE_THONG';
      return Promise.reject(new LoiStorefrontApi(status, maLoi, thongDiep));
    },
  );
}

export interface ThamSoLocSanPhamStorefront {
  tuKhoa?: string;
  nhomHangId?: string;
  chiKhuyenMai?: boolean;
  chiConHang?: boolean;
  giaTu?: number;
  giaDen?: number;
  sapXep?: 'MOI_NHAT' | 'GIA_TANG' | 'GIA_GIAM' | 'TEN_AZ';
  page?: number;
  limit?: number;
}

export interface DuLieuDatHangOnlineInput {
  hoTenNguoiNhan: string;
  soDienThoai: string;
  hinhThucNhan: HinhThucNhanOnlineType;
  diaChiGiao?: string;
  viDoGiao?: number | null;
  kinhDoGiao?: number | null;
  ngayMuonNhan?: string;
  khungGioNhan?: string;
  ghiChu?: string;
  phuongThucThanhToan: PhuongThucThanhToanOnlineType;
  maKhuyenMai?: string;
  dong: DongGioHangStorefrontInput[];
}

export interface KetQuaTinhPhiShipOnline {
  khoangCachKm: number | null;
  phiShip: number;
  duocMienPhiShip: boolean;
  lyDo: string;
  vuotBanKinh: boolean;
  conThieuDeMienPhi: number;
  viDoGiao: number | null;
  kinhDoGiao: number | null;
  nguonKhoangCach: 'OSRM' | 'HAVERSINE' | null;
}

export const storefrontApi = {
  async layThongTinCuaHang(): Promise<ThongTinCuaHangStorefront> {
    const { data } = await storefrontHttp.get<ThongTinCuaHangStorefront>('/thong-tin-cua-hang');
    return data;
  },

  async layDanhSachDanhMuc(): Promise<DanhMucStorefront[]> {
    const { data } = await storefrontHttp.get<DanhMucStorefront[]>('/danh-muc');
    return Array.isArray(data) ? data : [];
  },

  async layDanhSachSanPham(
    thamSo: ThamSoLocSanPhamStorefront = {},
  ): Promise<KetQuaDanhSachSanPhamStorefront> {
    const { data } = await storefrontHttp.get<KetQuaDanhSachSanPhamStorefront>('/san-pham', {
      params: {
        tuKhoa: thamSo.tuKhoa?.trim() || undefined,
        nhomHangId: thamSo.nhomHangId || undefined,
        chiKhuyenMai: thamSo.chiKhuyenMai ? true : undefined,
        chiConHang: thamSo.chiConHang ? true : undefined,
        giaTu: typeof thamSo.giaTu === 'number' ? thamSo.giaTu : undefined,
        giaDen: typeof thamSo.giaDen === 'number' ? thamSo.giaDen : undefined,
        sapXep: thamSo.sapXep || undefined,
        page: thamSo.page ?? 1,
        limit: thamSo.limit ?? 24,
      },
    });
    return data;
  },

  async layChiTietSanPham(id: string): Promise<SanPhamStorefront> {
    const { data } = await storefrontHttp.get<SanPhamStorefront>(`/san-pham/${id}`);
    return data;
  },

  async layDanhSachKhuyenMai(): Promise<KhuyenMaiStorefront[]> {
    const { data } = await storefrontHttp.get<KhuyenMaiStorefront[]>('/khuyen-mai');
    return Array.isArray(data) ? data : [];
  },

  async tinhThuGioHang(payload: {
    dong: DongGioHangStorefrontInput[];
    hinhThucNhan: HinhThucNhanOnlineType;
    maKhuyenMai?: string | null;
  }): Promise<KetQuaTinhThuGioHangStorefront> {
    const { data } = await storefrontHttp.post<KetQuaTinhThuGioHangStorefront>(
      '/gio-hang/tinh-thu',
      {
        dong: payload.dong,
        hinhThucNhan: payload.hinhThucNhan,
        maKhuyenMai: payload.maKhuyenMai || undefined,
      },
    );
    return data;
  },

  async datHangOnline(
    payload: DuLieuDatHangOnlineInput,
    idempotencyKey?: string,
  ): Promise<DonHangOnlineView> {
    const khoaChongTrung = idempotencyKey || taoUuidV7();
    const { data } = await storefrontHttp.post<DonHangOnlineView>('/don-hang', payload, {
      headers: {
        'Idempotency-Key': khoaChongTrung,
      },
    });
    return data;
  },

  async traCuuDonHang(maDon: string, soDienThoai: string): Promise<DonHangOnlineView> {
    const { data } = await storefrontHttp.get<DonHangOnlineView>('/don-hang/tra-cuu', {
      params: {
        maDon: maDon.trim().toUpperCase(),
        soDienThoai: soDienThoai.trim(),
      },
    });
    return data;
  },

  async tuHuyDonHang(
    maDon: string,
    soDienThoai: string,
    lyDo?: string,
  ): Promise<DonHangOnlineView> {
    const { data } = await storefrontHttp.post<DonHangOnlineView>('/don-hang/huy', {
      maDon: maDon.trim().toUpperCase(),
      soDienThoai: soDienThoai.trim(),
      lyDo: lyDo?.trim() || undefined,
    });
    return data;
  },

  async tinhPhiShipOnline(payload: {
    diaChi?: string;
    viDo?: number | null;
    kinhDo?: number | null;
    tongTienHang: number;
    hinhThucNhan?: HinhThucNhanOnlineType;
  }): Promise<KetQuaTinhPhiShipOnline> {
    const { data } = await onlineHttp.post<KetQuaTinhPhiShipOnline>('/tinh-phi-ship', {
      diaChi: payload.diaChi?.trim() || undefined,
      viDo: typeof payload.viDo === 'number' ? payload.viDo : undefined,
      kinhDo: typeof payload.kinhDo === 'number' ? payload.kinhDo : undefined,
      tongTienHang: Math.max(0, Math.round(payload.tongTienHang)),
      hinhThucNhan: payload.hinhThucNhan ?? 'GIAO_TAN_NOI',
    });
    return data;
  },

  async dinhViNguocOnline(
    viDo: number,
    kinhDo: number,
  ): Promise<{ diaChiGoiY: string | null }> {
    const { data } = await onlineHttp.post<{ diaChiGoiY: string | null }>('/dinh-vi-nguoc', {
      viDo,
      kinhDo,
    });
    return data;
  },

  async layDanhGiaSanPham(
    hangHoaId: string,
    thamSo: { soSao?: number; page?: number; limit?: number } = {},
  ): Promise<KetQuaDanhGiaSanPhamStorefront> {
    const { data } = await onlineHttp.get<KetQuaDanhGiaSanPhamStorefront>(
      `/san-pham/${hangHoaId}/danh-gia`,
      {
        params: {
          soSao: thamSo.soSao || undefined,
          page: thamSo.page ?? 1,
          limit: thamSo.limit ?? 10,
        },
      },
    );
    return data;
  },

  async kiemTraDuDieuKienDanhGia(
    hangHoaId: string,
    soDienThoai: string,
  ): Promise<KetQuaKiemTraDuDieuKienDanhGia> {
    const { data } = await onlineHttp.get<KetQuaKiemTraDuDieuKienDanhGia>(
      '/danh-gia/du-dieu-kien',
      {
        params: {
          hangHoaId,
          soDienThoai: soDienThoai.trim(),
        },
      },
    );
    return data;
  },

  async guiDanhGiaSanPham(payload: {
    donHangOnlineId: string;
    hangHoaId: string;
    soDienThoai: string;
    soSao: number;
    noiDung?: string;
  }): Promise<DanhGiaSanPhamView> {
    const { data } = await onlineHttp.post<DanhGiaSanPhamView>('/danh-gia', {
      donHangOnlineId: payload.donHangOnlineId,
      hangHoaId: payload.hangHoaId,
      soDienThoai: payload.soDienThoai.trim(),
      soSao: payload.soSao,
      noiDung: payload.noiDung?.trim() || undefined,
    });
    return data;
  },
};
