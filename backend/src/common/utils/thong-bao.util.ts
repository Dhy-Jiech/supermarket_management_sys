import { LoaiCanhBao, MucDoNghiemTrong, NhomThongBao } from '@prisma/client';

const NHOM_ALIAS_MAP: Record<string, NhomThongBao> = {
  TON_KHO: NhomThongBao.TON_KHO,
  INVENTORY: NhomThongBao.TON_KHO,
  DON_HANG: NhomThongBao.DON_HANG,
  ORDER: NhomThongBao.DON_HANG,
  MUA_HANG: NhomThongBao.MUA_HANG,
  PURCHASE: NhomThongBao.MUA_HANG,
  KHUYEN_MAI: NhomThongBao.KHUYEN_MAI,
  PROMOTION: NhomThongBao.KHUYEN_MAI,
  HE_THONG: NhomThongBao.HE_THONG,
  SYSTEM: NhomThongBao.HE_THONG,
};

const MUC_DO_ALIAS_MAP: Record<string, MucDoNghiemTrong> = {
  THONG_TIN: MucDoNghiemTrong.THONG_TIN,
  INFO: MucDoNghiemTrong.THONG_TIN,
  CANH_BAO: MucDoNghiemTrong.CANH_BAO,
  WARNING: MucDoNghiemTrong.CANH_BAO,
  KHAN_CAP: MucDoNghiemTrong.KHAN_CAP,
  CRITICAL: MucDoNghiemTrong.KHAN_CAP,
};

export const NHOM_SANG_CATEGORY: Record<NhomThongBao, 'inventory' | 'order' | 'purchase' | 'promotion' | 'system'> = {
  [NhomThongBao.TON_KHO]: 'inventory',
  [NhomThongBao.DON_HANG]: 'order',
  [NhomThongBao.MUA_HANG]: 'purchase',
  [NhomThongBao.KHUYEN_MAI]: 'promotion',
  [NhomThongBao.HE_THONG]: 'system',
};

export const MUC_DO_SANG_SEVERITY: Record<MucDoNghiemTrong, 'info' | 'warning' | 'critical'> = {
  [MucDoNghiemTrong.THONG_TIN]: 'info',
  [MucDoNghiemTrong.CANH_BAO]: 'warning',
  [MucDoNghiemTrong.KHAN_CAP]: 'critical',
};

export function chuanHoaNhomThongBao(giaTri?: string | null): NhomThongBao | undefined {
  if (!giaTri) return undefined;
  return NHOM_ALIAS_MAP[giaTri.trim().toUpperCase()];
}

export function chuanHoaMucDoNghiemTrong(giaTri?: string | null): MucDoNghiemTrong | undefined {
  if (!giaTri) return undefined;
  return MUC_DO_ALIAS_MAP[giaTri.trim().toUpperCase()];
}

export function suyRaPhanLoaiCanhBao(
  loai: LoaiCanhBao,
  mucDo = 1,
): { nhomThongBao: NhomThongBao; mucDoNghiemTrong: MucDoNghiemTrong } {
  let nhomThongBao: NhomThongBao = NhomThongBao.TON_KHO;
  if (loai === LoaiCanhBao.GIA_NHAP) {
    nhomThongBao = NhomThongBao.MUA_HANG;
  } else if (
    loai === LoaiCanhBao.GIAM_TAY ||
    loai === LoaiCanhBao.GIAO_DICH_KHONG_KHOP ||
    loai === LoaiCanhBao.BO_SUNG_SAU_KET_CA ||
    loai === LoaiCanhBao.LECH_DIEM
  ) {
    nhomThongBao = NhomThongBao.DON_HANG;
  }

  let mucDoNghiemTrong: MucDoNghiemTrong = MucDoNghiemTrong.CANH_BAO;
  if (loai === LoaiCanhBao.HET_HAN || loai === LoaiCanhBao.TON_AM || mucDo >= 3) {
    mucDoNghiemTrong = MucDoNghiemTrong.KHAN_CAP;
  } else if (loai === LoaiCanhBao.CAN_DATE && mucDo >= 2) {
    mucDoNghiemTrong = MucDoNghiemTrong.KHAN_CAP;
  } else if (loai === LoaiCanhBao.GIAM_TAY && mucDo <= 1) {
    mucDoNghiemTrong = MucDoNghiemTrong.THONG_TIN;
  }

  return { nhomThongBao, mucDoNghiemTrong };
}

