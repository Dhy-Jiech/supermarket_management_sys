import { describe, expect, it } from 'vitest';
import {
  CAU_HINH_PHI_SHIP_MAC_DINH,
  TOA_DO_CUA_HANG_MAC_DINH,
  tinhKhoangCachHaversineKm,
  tinhPhiShipTheoKhoangCach,
} from '../src/tinh-tien/phi-ship.js';

describe('tinhKhoangCachHaversineKm', () => {
  it('trả về 0 khi hai tọa độ trùng nhau', () => {
    expect(
      tinhKhoangCachHaversineKm(TOA_DO_CUA_HANG_MAC_DINH, TOA_DO_CUA_HANG_MAC_DINH),
    ).toBe(0);
  });

  it('tính khoảng cách giữa 2 điểm tại TP.HCM nhân hệ số đường bộ 1.25', () => {
    // 128 Nguyễn Đình Chiểu (Q.1) -> Chợ Bến Thành (~1.6km chim bay -> ~2km đường bộ)
    const benThanh = { viDo: 10.7725, kinhDo: 106.698 };
    const km = tinhKhoangCachHaversineKm(TOA_DO_CUA_HANG_MAC_DINH, benThanh);
    expect(km).toBeGreaterThan(1.5);
    expect(km).toBeLessThan(3);
  });

  it('dùng hệ số mặc định 1 khi truyền heSoDuongBo <= 0 hoặc không hợp lệ', () => {
    const benThanh = { viDo: 10.7725, kinhDo: 106.698 };
    const kmRaw = tinhKhoangCachHaversineKm(TOA_DO_CUA_HANG_MAC_DINH, benThanh, 1);
    expect(tinhKhoangCachHaversineKm(TOA_DO_CUA_HANG_MAC_DINH, benThanh, 0)).toBe(kmRaw);
    expect(tinhKhoangCachHaversineKm(TOA_DO_CUA_HANG_MAC_DINH, benThanh, Number.NaN)).toBe(kmRaw);
  });
});

describe('tinhPhiShipTheoKhoangCach', () => {
  it('miễn phí vận chuyển khi chọn Nhận tại siêu thị', () => {
    const kq = tinhPhiShipTheoKhoangCach({
      khoangCachKm: 20,
      tongTienHang: 50000,
      hinhThucNhan: 'NHAN_TAI_QUAY',
      cauHinh: CAU_HINH_PHI_SHIP_MAC_DINH,
    });
    expect(kq.phiShip).toBe(0);
    expect(kq.duocMienPhiShip).toBe(true);
    expect(kq.vuotBanKinh).toBe(false);
    expect(kq.khoangCachKm).toBeNull();
    expect(kq.conThieuDeMienPhi).toBe(0);
  });

  it('áp dụng phí cơ bản khi khoảng cách nằm trong kmCoBan', () => {
    const kq = tinhPhiShipTheoKhoangCach({
      khoangCachKm: 1.8,
      tongTienHang: 100000,
      cauHinh: CAU_HINH_PHI_SHIP_MAC_DINH,
    });
    expect(kq.phiShip).toBe(15000);
    expect(kq.duocMienPhiShip).toBe(false);
    expect(kq.vuotBanKinh).toBe(false);
    expect(kq.conThieuDeMienPhi).toBe(100000);
    expect(kq.lyDo).toContain('cơ bản');
  });

  it('cộng phụ phí theo phần km vượt quá kmCoBan và làm tròn nửa lên đến 1 đồng', () => {
    // 2 km đầu = 15000, vượt 1.5001 km * 5000 = 7500.5 -> làm tròn nửa lên 7501 -> 22501
    const kq = tinhPhiShipTheoKhoangCach({
      khoangCachKm: 3.5,
      tongTienHang: 120000,
      cauHinh: {
        ...CAU_HINH_PHI_SHIP_MAC_DINH,
        donGiaMoiKm: 3333,
      },
    });
    // 15000 + 1.5 * 3333 = 15000 + 4999.5 = 19999.5 -> làm tròn nửa lên 20000
    expect(kq.phiShip).toBe(20000);
    expect(Number.isInteger(kq.phiShip)).toBe(true);
    expect(kq.vuotBanKinh).toBe(false);
    expect(kq.lyDo).toContain('phụ phí');
  });

  it('cho phép đặt hàng đúng bằng bán kính tối đa (km === banKinhToiDaKm)', () => {
    const kq = tinhPhiShipTheoKhoangCach({
      khoangCachKm: 15,
      tongTienHang: 100000,
      cauHinh: CAU_HINH_PHI_SHIP_MAC_DINH,
    });
    // 15000 + (15 - 2) * 5000 = 80000
    expect(kq.vuotBanKinh).toBe(false);
    expect(kq.phiShip).toBe(80000);
  });

  it('báo vuotBanKinh khi vượt quá bán kính giao tối đa kể cả đơn đủ ngưỡng freeship', () => {
    const kq = tinhPhiShipTheoKhoangCach({
      khoangCachKm: 15.1,
      tongTienHang: 500000,
      cauHinh: CAU_HINH_PHI_SHIP_MAC_DINH,
    });
    expect(kq.vuotBanKinh).toBe(true);
    expect(kq.duocMienPhiShip).toBe(false);
    expect(kq.phiShip).toBe(0);
    expect(kq.lyDo).toContain('15,1 km');
    expect(kq.lyDo).toContain('15 km');
  });

  it('miễn phí giao hàng khi đạt ngưỡng nguongMienPhiShip trong bán kính', () => {
    const kq = tinhPhiShipTheoKhoangCach({
      khoangCachKm: 8,
      tongTienHang: 200000,
      cauHinh: CAU_HINH_PHI_SHIP_MAC_DINH,
    });
    expect(kq.phiShip).toBe(0);
    expect(kq.duocMienPhiShip).toBe(true);
    expect(kq.vuotBanKinh).toBe(false);
    expect(kq.conThieuDeMienPhi).toBe(0);
    expect(kq.lyDo).toContain('Miễn phí giao hàng');
  });

  it('fallback mềm về phí cơ bản khi khoangCachKm = null và chưa đạt freeship', () => {
    const kq = tinhPhiShipTheoKhoangCach({
      khoangCachKm: null,
      tongTienHang: 90000,
      cauHinh: CAU_HINH_PHI_SHIP_MAC_DINH,
    });
    expect(kq.khoangCachKm).toBeNull();
    expect(kq.phiShip).toBe(15000);
    expect(kq.duocMienPhiShip).toBe(false);
    expect(kq.vuotBanKinh).toBe(false);
    expect(kq.conThieuDeMienPhi).toBe(110000);
    expect(kq.lyDo).toContain('Lấy vị trí hiện tại');
  });

  it('miễn phí khi khoangCachKm = null nhưng đơn đã đạt ngưỡng freeship', () => {
    const kq = tinhPhiShipTheoKhoangCach({
      khoangCachKm: null,
      tongTienHang: 250000,
      cauHinh: CAU_HINH_PHI_SHIP_MAC_DINH,
    });
    expect(kq.phiShip).toBe(0);
    expect(kq.duocMienPhiShip).toBe(true);
    expect(kq.conThieuDeMienPhi).toBe(0);
  });

  it('miễn phí khi phiShipCoBan = 0 và không có phụ phí', () => {
    const kqKmNull = tinhPhiShipTheoKhoangCach({
      khoangCachKm: null,
      tongTienHang: 50000,
      cauHinh: { ...CAU_HINH_PHI_SHIP_MAC_DINH, phiShipCoBan: 0, nguongMienPhiShip: 0 },
    });
    expect(kqKmNull.phiShip).toBe(0);
    expect(kqKmNull.duocMienPhiShip).toBe(true);

    const kqKmCo = tinhPhiShipTheoKhoangCach({
      khoangCachKm: 1.2,
      tongTienHang: 50000,
      cauHinh: { ...CAU_HINH_PHI_SHIP_MAC_DINH, phiShipCoBan: 0, nguongMienPhiShip: 0 },
    });
    expect(kqKmCo.phiShip).toBe(0);
    expect(kqKmCo.duocMienPhiShip).toBe(true);
  });

  it('chuẩn hóa khoảng cách âm hoặc NaN an toàn', () => {
    const kqAm = tinhPhiShipTheoKhoangCach({
      khoangCachKm: -3,
      tongTienHang: 100000,
      cauHinh: CAU_HINH_PHI_SHIP_MAC_DINH,
    });
    expect(kqAm.khoangCachKm).toBe(0);
    expect(kqAm.phiShip).toBe(15000);

    const kqNaN = tinhPhiShipTheoKhoangCach({
      khoangCachKm: Number.NaN,
      tongTienHang: 100000,
      cauHinh: CAU_HINH_PHI_SHIP_MAC_DINH,
    });
    expect(kqNaN.khoangCachKm).toBeNull();
    expect(kqNaN.phiShip).toBe(15000);
  });
});

