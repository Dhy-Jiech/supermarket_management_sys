/**
 * @file tokens.ts
 * @description Bộ Design Tokens thống nhất cho toàn hệ thống (Cổng Quản trị & POS Bán hàng).
 * Tông chủ đạo: Xanh rừng đậm (#0D3B2E) + Xanh lá tươi (#7ED957 / #59C94A) + Nền trắng/xám sạch (#F6F7F8 / #FFFFFF).
 * Hỗ trợ đầy đủ Chế độ Sáng (mặc định) và Chế độ Tối, kiểu chữ Plus Jakarta Sans.
 */

export type CheDoGiaoDien = 'sang' | 'toi';

export const KHOA_LUU_CHU_DE = 'sieuthi_che_do_giao_dien';

export interface BangMauChuDe {
  nenTrang: string;
  beMat: string;
  beMatPhu: string;
  vien: string;
  chuChinh: string;
  chuPhu: string;
  nhanChinh: string;
  nhanHover: string;
  nhanLaTuoi: string;
  nhanLaTuoiDam: string;
  nhanGradient: string;
  nhanNenNhat: string;
  nhanVien: string;
  nhanChu: string;
  thanhCong: string;
  thanhCongNen: string;
  canhBao: string;
  canhBaoNen: string;
  loi: string;
  loiNen: string;
  bongDoThe: string;
  bangHeaderNen: string;
  bangHoverNen: string;
}

export const DESIGN_TOKENS = {
  mauSac: {
    sang: {
      nenTrang: '#F6F7F8',
      beMat: '#FFFFFF',
      beMatPhu: '#F9FAFB',
      vien: '#E5E7EB',
      chuChinh: '#111827',
      chuPhu: '#6B7280',
      nhanChinh: '#0D3B2E',
      nhanHover: '#082920',
      nhanLaTuoi: '#7ED957',
      nhanLaTuoiDam: '#59C94A',
      nhanGradient: 'linear-gradient(135deg, #9BE86D 0%, #5FD14A 100%)',
      nhanNenNhat: '#ECFDF3',
      nhanVien: '#BBF7D0',
      nhanChu: '#15803D',
      thanhCong: '#15803D',
      thanhCongNen: '#ECFDF3',
      canhBao: '#D97706',
      canhBaoNen: '#FFFBEB',
      loi: '#DC2626',
      loiNen: '#FEF2F2',
      bongDoThe: '0 1px 3px rgba(17, 24, 39, 0.04)',
      bangHeaderNen: '#F9FAFB',
      bangHoverNen: '#F0FDF4',
    } satisfies BangMauChuDe,
    toi: {
      nenTrang: '#0B110F',
      beMat: '#121A17',
      beMatPhu: '#18231E',
      vien: '#23322B',
      chuChinh: '#F3F6F4',
      chuPhu: '#9CA8A1',
      nhanChinh: '#59C94A',
      nhanHover: '#7ED957',
      nhanLaTuoi: '#7ED957',
      nhanLaTuoiDam: '#59C94A',
      nhanGradient: 'linear-gradient(135deg, #164E3C 0%, #0D3B2E 100%)',
      nhanNenNhat: 'rgba(126, 217, 87, 0.14)',
      nhanVien: 'rgba(126, 217, 87, 0.34)',
      nhanChu: '#7ED957',
      thanhCong: '#59C94A',
      thanhCongNen: 'rgba(89, 201, 74, 0.16)',
      canhBao: '#F59E0B',
      canhBaoNen: 'rgba(217, 119, 6, 0.16)',
      loi: '#EF4444',
      loiNen: 'rgba(220, 38, 38, 0.16)',
      bongDoThe: '0 1px 3px rgba(0, 0, 0, 0.36)',
      bangHeaderNen: '#18231E',
      bangHoverNen: 'rgba(126, 217, 87, 0.08)',
    } satisfies BangMauChuDe,
  },
  kieuChu: {
    fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    tieuDeTrang: { size: 24, weight: 700, lineHeight: 1.3 },
    tieuDeMuc: { size: 16, weight: 600, lineHeight: 1.4 },
    soLieuKpi: { size: 28, sizeLon: 32, weight: 700, lineHeight: 1.2 },
    noiDungChinh: { size: 14, weight: 400, lineHeight: 1.5 },
    chuPhu: { size: 12, weight: 500, lineHeight: 1.4 },
  },
  boGoc: {
    nut: 9999,
    input: 12,
    modal: 20,
    theKpi: 24,
    chip: 9999,
    nho: 8,
  },
  chieuCao: {
    nutChuan: 38,
    nutNho: 32,
    nutLon: 40,
    inputChuan: 38,
  },
  icon: {
    strokeWidth: 1.75,
    kichThuocNho: 16,
    kichThuocChuan: 18,
    kichThuocLon: 20,
  },
} as const;

export function layBangMau(cheDo: CheDoGiaoDien): BangMauChuDe {
  return DESIGN_TOKENS.mauSac[cheDo];
}

export function docCheDoGiaoDienDaLuu(): CheDoGiaoDien {
  if (typeof window === 'undefined') return 'sang';
  try {
    const daLuu = window.localStorage.getItem(KHOA_LUU_CHU_DE);
    if (daLuu === 'toi' || daLuu === 'sang') return daLuu;
  } catch {
    // Bỏ qua lỗi quyền truy cập storage trong môi trường bị hạn chế
  }
  return 'sang';
}

export function luuVaApDungCheDoGiaoDien(cheDo: CheDoGiaoDien): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KHOA_LUU_CHU_DE, cheDo);
  } catch {
    // Bỏ qua nếu storage không khả dụng
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', cheDo);
    document.documentElement.style.colorScheme = cheDo === 'toi' ? 'dark' : 'light';
  }
}

