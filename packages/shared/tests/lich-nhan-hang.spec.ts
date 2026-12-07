import { describe, expect, it } from 'vitest';
import {
  NHAN_GIAO_NHANH,
  NHAN_TAI_QUAY_NHANH,
  congNgayIso,
  dinhDangLichNhanHang,
  dinhDangNgayNhanVn,
  kiemTraNgayMuonNhanHopLe,
  layDanhSachKhungGioHopLe,
  layNgayHienTaiVn,
  layNgayNhanMacDinh,
} from '../src/utils/lich-nhan-hang';

describe('Tiện ích Ngày muốn nhận & Khung giờ giao/nhận hàng (UTC+7)', () => {
  it('1. Chặn ngày quá khứ, sai định dạng và ngày vượt quá 7 ngày theo múi giờ VN', () => {
    // 2026-12-04 09:00:00+07:00 = 2026-12-04T02:00:00Z
    const moc = new Date('2026-12-04T02:00:00.000Z');
    expect(layNgayHienTaiVn(moc)).toBe('2026-12-04');
    expect(congNgayIso('2026-12-04', 1)).toBe('2026-12-05');
    expect(dinhDangNgayNhanVn('2026-12-04')).toBe('04/12/2026');

    expect(kiemTraNgayMuonNhanHopLe('2026-12-04', moc).hopLe).toBe(true);
    expect(kiemTraNgayMuonNhanHopLe('2026-12-11', moc).hopLe).toBe(true);

    const quaKhu = kiemTraNgayMuonNhanHopLe('2026-12-03', moc);
    expect(quaKhu.hopLe).toBe(false);
    expect(quaKhu.maLoi).toBe('NGAY_QUA_KHU');

    const vuotHan = kiemTraNgayMuonNhanHopLe('2026-12-12', moc);
    expect(vuotHan.hopLe).toBe(false);
    expect(vuotHan.maLoi).toBe('VUOT_QUA_GIOI_HAN');

    const saiDinhDang = kiemTraNgayMuonNhanHopLe('2026-02-30', moc);
    expect(saiDinhDang.hopLe).toBe(false);
    expect(saiDinhDang.maLoi).toBe('DINH_DANG_KHONG_HOP_LE');
  });

  it('2. Hôm nay: hiển thị Giao nhanh 20–30 phút (hoặc Nhận tại quầy 15–20 phút) và ẩn khung giờ đã trôi qua', () => {
    // 14:30 giờ VN -> Đã qua Khung sáng (08:00-11:00), còn Khung chiều & Khung tối
    const mocChieu = new Date('2026-12-04T07:30:00.000Z');
    const dsGiao = layDanhSachKhungGioHopLe('2026-12-04', 'GIAO_TAN_NOI', mocChieu);
    expect(dsGiao.map((x) => x.nhan)).toEqual([
      NHAN_GIAO_NHANH,
      'Khung chiều (14:00 – 17:00)',
      'Khung tối (18:00 – 20:30)',
    ]);

    const dsTaiQuay = layDanhSachKhungGioHopLe('2026-12-04', 'NHAN_TAI_QUAY', mocChieu);
    expect(dsTaiQuay[0].nhan).toBe(NHAN_TAI_QUAY_NHANH);

    // 19:00 giờ VN -> Chỉ còn Giao nhanh + Khung tối
    const mocToi = new Date('2026-12-04T12:00:00.000Z');
    const dsToi = layDanhSachKhungGioHopLe('2026-12-04', 'GIAO_TAN_NOI', mocToi);
    expect(dsToi.map((x) => x.nhan)).toEqual([NHAN_GIAO_NHANH, 'Khung tối (18:00 – 20:30)']);
  });

  it('3. Ngày mai trở đi: ẩn Giao nhanh, mở đầy đủ cả 3 khung cố định; sau 20:30 tự gợi ý Ngày mai', () => {
    // 20:45 giờ VN -> đã qua cả 3 khung cố định hôm nay
    const mocMuon = new Date('2026-12-04T13:45:00.000Z');
    const macDinh = layNgayNhanMacDinh(mocMuon);
    expect(macDinh.daQuaKhungCoDinhHomNay).toBe(true);
    expect(macDinh.ngayMacDinh).toBe('2026-12-05');

    const dsNgayMai = layDanhSachKhungGioHopLe('2026-12-05', 'GIAO_TAN_NOI', mocMuon);
    expect(dsNgayMai.map((x) => x.nhan)).toEqual([
      'Khung sáng (08:00 – 11:00)',
      'Khung chiều (14:00 – 17:00)',
      'Khung tối (18:00 – 20:30)',
    ]);
    expect(dsNgayMai.some((x) => x.laGiaoNhanh)).toBe(false);
  });

  it('4. Ghép chuỗi hiển thị Ngày + Khung giờ tương thích ngược với đơn cũ', () => {
    expect(dinhDangLichNhanHang('2026-12-04', NHAN_GIAO_NHANH)).toBe(
      `04/12/2026 · ${NHAN_GIAO_NHANH}`,
    );
    expect(dinhDangLichNhanHang(null, 'Khung sáng (08:00 – 11:00)')).toBe(
      'Khung sáng (08:00 – 11:00)',
    );
    expect(dinhDangLichNhanHang(null, null)).toBe('—');
  });
});

