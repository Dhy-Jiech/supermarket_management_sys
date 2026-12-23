/**
 * @file phi-ship.ts
 * @description Hàm thuần túy tính khoảng cách Haversine (fallback OSRM) và phí vận chuyển
 * tự động theo khoảng cách cho kênh bán hàng Online KeyMart.
 *
 * QUY ƯỚC BẮT BUỘC (AGENTS.md):
 * - Tiền tệ trả về là số nguyên đồng (VND, khớp kiểu BIGINT trong DB), cấm trả số thực.
 * - Làm tròn nửa lên đến 1 đồng qua `lamTronNuaLen`.
 */

import { lamTronNuaLen } from './tinh-tien.js';

export interface ToaDoDiaLy {
  viDo: number;
  kinhDo: number;
}

export type HinhThucGiaoShip = 'GIAO_TAN_NOI' | 'NHAN_TAI_QUAY';

export interface CauHinhPhiShip {
  phiShipCoBan: number;
  kmCoBan: number;
  donGiaMoiKm: number;
  banKinhToiDaKm: number;
  nguongMienPhiShip: number;
}

export interface InputTinhPhiShip {
  khoangCachKm: number | null;
  tongTienHang: number;
  hinhThucNhan?: HinhThucGiaoShip;
  cauHinh: CauHinhPhiShip;
}

export interface KetQuaTinhPhiShip {
  khoangCachKm: number | null;
  phiShip: number;
  duocMienPhiShip: boolean;
  vuotBanKinh: boolean;
  lyDo: string;
  conThieuDeMienPhi: number;
}

export const HE_SO_DUONG_BO_HAVERSINE = 1.25;

export const CAU_HINH_PHI_SHIP_MAC_DINH: CauHinhPhiShip = {
  phiShipCoBan: 15000,
  kmCoBan: 2,
  donGiaMoiKm: 5000,
  banKinhToiDaKm: 15,
  nguongMienPhiShip: 200000,
};

export const DIA_CHI_CUA_HANG_MAC_DINH =
  '128 Nguyễn Đình Chiểu, Phường Đa Kao, Quận 1, TP. Hồ Chí Minh';

export const TOA_DO_CUA_HANG_MAC_DINH: ToaDoDiaLy = {
  viDo: 10.7867,
  kinhDo: 106.6968,
};

const BAN_KINH_TRAI_DAT_KM = 6371;

function doiDoSangRadian(doGoc: number): number {
  return (doGoc * Math.PI) / 180;
}

function dinhDangKmVn(km: number): string {
  return km.toFixed(1).replace('.', ',');
}

/**
 * Tính khoảng cách đường bộ ước tính bằng công thức Haversine × hệ số đường bộ (mặc định 1.25).
 * Dùng làm fallback khi OSRM public API lỗi hoặc timeout.
 */
export function tinhKhoangCachHaversineKm(
  diemA: ToaDoDiaLy,
  diemB: ToaDoDiaLy,
  heSoDuongBo = HE_SO_DUONG_BO_HAVERSINE,
): number {
  if (diemA.viDo === diemB.viDo && diemA.kinhDo === diemB.kinhDo) {
    return 0;
  }

  const dLat = doiDoSangRadian(diemB.viDo - diemA.viDo);
  const dLng = doiDoSangRadian(diemB.kinhDo - diemA.kinhDo);
  const lat1 = doiDoSangRadian(diemA.viDo);
  const lat2 = doiDoSangRadian(diemB.viDo);

  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLng = Math.sin(dLng / 2);
  const a =
    sinHalfLat * sinHalfLat +
    Math.cos(lat1) * Math.cos(lat2) * sinHalfLng * sinHalfLng;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));

  const heSo = Number.isFinite(heSoDuongBo) && heSoDuongBo > 0 ? heSoDuongBo : 1;
  const km = BAN_KINH_TRAI_DAT_KM * c * heSo;
  return Math.max(0, Math.round(km * 100) / 100);
}

/**
 * Hàm thuần túy tính phí vận chuyển theo khoảng cách (km), tổng tiền hàng và cấu hình cửa hàng.
 * Kết quả `phiShip` luôn là số nguyên đồng (VND), làm tròn nửa lên đến 1 đồng.
 */
export function tinhPhiShipTheoKhoangCach(
  input: InputTinhPhiShip,
): KetQuaTinhPhiShip {
  const hinhThuc = input.hinhThucNhan ?? 'GIAO_TAN_NOI';
  if (hinhThuc === 'NHAN_TAI_QUAY') {
    return {
      khoangCachKm: null,
      phiShip: 0,
      duocMienPhiShip: true,
      vuotBanKinh: false,
      lyDo: 'Nhận tại siêu thị (miễn phí vận chuyển)',
      conThieuDeMienPhi: 0,
    };
  }

  const tongTien = Math.max(0, lamTronNuaLen(input.tongTienHang));
  const phiCoBan = Math.max(0, lamTronNuaLen(input.cauHinh.phiShipCoBan));
  const kmCoBan = Math.max(0, input.cauHinh.kmCoBan);
  const donGiaMoiKm = Math.max(0, lamTronNuaLen(input.cauHinh.donGiaMoiKm));
  const banKinhToiDa = Math.max(0, input.cauHinh.banKinhToiDaKm);
  const nguongMienPhi = Math.max(0, lamTronNuaLen(input.cauHinh.nguongMienPhiShip));

  const khoangCachKm =
    input.khoangCachKm === null || !Number.isFinite(input.khoangCachKm)
      ? null
      : Math.max(0, Math.round(input.khoangCachKm * 100) / 100);

  if (khoangCachKm !== null && banKinhToiDa > 0 && khoangCachKm > banKinhToiDa) {
    return {
      khoangCachKm,
      phiShip: 0,
      duocMienPhiShip: false,
      vuotBanKinh: true,
      lyDo: `Địa chỉ cách siêu thị ${dinhDangKmVn(khoangCachKm)} km, vượt quá phạm vi giao hàng tối đa ${banKinhToiDa} km`,
      conThieuDeMienPhi: 0,
    };
  }

  const datFreeship = nguongMienPhi > 0 && tongTien >= nguongMienPhi;
  const conThieuDeMienPhi =
    datFreeship || nguongMienPhi <= 0
      ? 0
      : Math.max(0, lamTronNuaLen(nguongMienPhi - tongTien));

  if (khoangCachKm === null) {
    const duocMienPhi = datFreeship || phiCoBan === 0;
    const phiShip = duocMienPhi ? 0 : phiCoBan;
    const lyDo = datFreeship
      ? `Miễn phí giao hàng cho đơn từ ${nguongMienPhi.toLocaleString('vi-VN')} đ (chưa định vị được chính xác khoảng cách)`
      : phiCoBan === 0
        ? 'Cửa hàng đang áp dụng miễn phí giao hàng'
        : 'Chưa định vị được chính xác trên bản đồ — tạm tính theo phí cơ bản. Bấm "Lấy vị trí hiện tại" để tính chính xác theo km.';
    return {
      khoangCachKm: null,
      phiShip,
      duocMienPhiShip: duocMienPhi,
      vuotBanKinh: false,
      lyDo,
      conThieuDeMienPhi,
    };
  }

  const kmPhu = Math.max(0, khoangCachKm - kmCoBan);
  const phiTinh = Math.max(0, lamTronNuaLen(phiCoBan + kmPhu * donGiaMoiKm));
  const duocMienPhi = datFreeship || phiTinh === 0;
  const phiShip = duocMienPhi ? 0 : phiTinh;

  let lyDo: string;
  if (datFreeship) {
    lyDo = `Miễn phí giao hàng cho đơn từ ${nguongMienPhi.toLocaleString('vi-VN')} đ (khoảng cách ${dinhDangKmVn(khoangCachKm)} km)`;
  } else if (phiTinh === 0) {
    lyDo = `Miễn phí giao hàng (khoảng cách ${dinhDangKmVn(khoangCachKm)} km)`;
  } else if (kmPhu <= 0) {
    lyDo = `Phí giao hàng cơ bản trong phạm vi ${kmCoBan} km đầu (${dinhDangKmVn(khoangCachKm)} km)`;
  } else {
    const kmPhuTron = Math.round(kmPhu * 100) / 100;
    lyDo = `Phí cơ bản ${phiCoBan.toLocaleString('vi-VN')} đ (${kmCoBan} km đầu) + phụ phí ${dinhDangKmVn(kmPhuTron)} km × ${donGiaMoiKm.toLocaleString('vi-VN')} đ/km`;
  }

  return {
    khoangCachKm,
    phiShip,
    duocMienPhiShip: duocMienPhi,
    vuotBanKinh: false,
    lyDo,
    conThieuDeMienPhi,
  };
}

