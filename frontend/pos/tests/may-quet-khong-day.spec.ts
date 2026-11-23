import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mayQuetKhongDayClient } from '../src/models/services/mayQuetKhongDayClient';
import {
  docThamSoGhepNoiTuUrl,
  kiemTraCooldownMaVach,
} from '../src/models/services/mobileScannerClient';
import { taoBoLocMayQuetHid } from '../src/viewmodels/useBarcodeScanner';
import { useGioHangStore } from '../src/viewmodels/useGioHangStore';
import {
  taoUrlGhepNoiDienThoai,
  useMayQuetKhongDayStore,
} from '../src/viewmodels/useMayQuetKhongDay';

describe('Máy quét không dây & Luồng xử lý mã vạch hợp nhất POS', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useMayQuetKhongDayStore.setState({
      sessionId: 'AB12CD34',
      token: '0123456789abcdef',
      expiresAt: null,
      trangThai: 'connected',
      tenThietBi: 'iPhone 15',
      lyDoNgat: null,
      dangTaoPhien: false,
      loi: null,
      amThanhBat: false,
      urlCongKhai: '',
      lichSuQuet: [],
      maQuetGanNhat: null,
      thoiDiemQuetGanNhat: 0,
    });
  });

  it('1. Tạo URL ghép nối đúng chuẩn /mobile-scanner?session=...&token=... và hỗ trợ tùy chỉnh URL LAN/HTTPS', () => {
    const macDinh = taoUrlGhepNoiDienThoai('AB12CD34', '0123456789abcdef', '');
    expect(macDinh).toContain('/mobile-scanner?session=AB12CD34&token=0123456789abcdef');

    const lanUrl = taoUrlGhepNoiDienThoai(
      'AB12CD34',
      '0123456789abcdef',
      'https://pos.keymart.vn///',
    );
    expect(lanUrl).toBe(
      'https://pos.keymart.vn/mobile-scanner?session=AB12CD34&token=0123456789abcdef',
    );

    // Tự động thêm http:// cho IP LAN và https:// cho tên miền nếu người dùng quên nhập giao thức
    expect(taoUrlGhepNoiDienThoai('AB12CD34', '0123456789abcdef', '192.168.1.10:5173')).toBe(
      'http://192.168.1.10:5173/mobile-scanner?session=AB12CD34&token=0123456789abcdef',
    );
    expect(taoUrlGhepNoiDienThoai('AB12CD34', '0123456789abcdef', 'abc.trycloudflare.com')).toBe(
      'https://abc.trycloudflare.com/mobile-scanner?session=AB12CD34&token=0123456789abcdef',
    );
  });

  it('2. Xử lý mã vạch thành công từ điện thoại: thêm giỏ, lưu lịch sử và gửi phản hồi ngược qua WebSocket', async () => {
    const quetSpy = vi.spyOn(useGioHangStore.getState(), 'quetHoacNhapMaVach').mockImplementation(
      (() => {
        const res = {
          thanhCong: true as const,
          tenSanPham: 'Sữa tươi Vinamilk 180ml',
          giaBan: 9000,
          tenDonVi: 'Hộp',
        };
        return Object.assign(Promise.resolve(res), res);
      }) as any,
    );
    const feedbackSpy = vi
      .spyOn(mayQuetKhongDayClient, 'guiPhanHoi')
      .mockResolvedValue({ ok: true });

    const kq = await useMayQuetKhongDayStore.getState().xuLyMaVachHopNhat('8934673573399', {
      nguon: 'DIEN_THOAI',
      scanId: 'scan-1',
    });

    expect(quetSpy).toHaveBeenCalledWith('8934673573399');
    expect(kq.found).toBe(true);
    expect(kq.productName).toBe('Sữa tươi Vinamilk 180ml');
    expect(kq.price).toBe(9000);
    expect(feedbackSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 'AB12CD34',
        scanId: 'scan-1',
        barcode: '8934673573399',
        found: true,
        productName: 'Sữa tươi Vinamilk 180ml',
        price: 9000,
      }),
    );
    expect(useMayQuetKhongDayStore.getState().lichSuQuet).toHaveLength(1);
  });

  it('3. Chống quét trùng liên tiếp (debounce 900ms) cho cùng 1 mã vạch', async () => {
    const quetSpy = vi.spyOn(useGioHangStore.getState(), 'quetHoacNhapMaVach').mockImplementation(
      (() => {
        const res = {
          thanhCong: true as const,
          tenSanPham: 'Mì Hảo Hảo 75g',
          giaBan: 4500,
        };
        return Object.assign(Promise.resolve(res), res);
      }) as any,
    );

    const lan1 = await useMayQuetKhongDayStore
      .getState()
      .xuLyMaVachHopNhat('8934563138165', { nguon: 'HID' });
    const lan2 = await useMayQuetKhongDayStore
      .getState()
      .xuLyMaVachHopNhat('8934563138165', { nguon: 'HID' });

    expect(lan1.found).toBe(true);
    expect(lan2.daBoQuaTrung).toBe(true);
    expect(quetSpy).toHaveBeenCalledTimes(1);
  });

  it('4. Khi không tìm thấy mã vạch: lưu lịch sử lỗi và gửi found=false ngược về điện thoại', async () => {
    vi.spyOn(useGioHangStore.getState(), 'quetHoacNhapMaVach').mockImplementation((() => {
      const res = {
        thanhCong: false as const,
        thongDiep: 'Không tìm thấy sản phẩm với mã "0000000"',
      };
      return Object.assign(Promise.resolve(res), res);
    }) as any);
    const feedbackSpy = vi
      .spyOn(mayQuetKhongDayClient, 'guiPhanHoi')
      .mockResolvedValue({ ok: true });

    const kq = await useMayQuetKhongDayStore.getState().xuLyMaVachHopNhat('0000000', {
      nguon: 'DIEN_THOAI',
      scanId: 'scan-err',
    });

    expect(kq.found).toBe(false);
    expect(feedbackSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 'AB12CD34',
        scanId: 'scan-err',
        barcode: '0000000',
        found: false,
      }),
    );
  });

  it('5. Tách session & token từ URL /mobile-scanner và chuẩn hóa chữ hoa', () => {
    expect(docThamSoGhepNoiTuUrl('?session=ab12cd34&token=0123456789abcdef')).toEqual({
      sessionId: 'AB12CD34',
      token: '0123456789abcdef',
    });
    expect(docThamSoGhepNoiTuUrl('')).toEqual({ sessionId: '', token: '' });
  });

  it('6. Cooldown chống gửi lặp mã trên điện thoại (1200ms cho cùng mã, cho phép mã khác ngay)', () => {
    const t0 = 10_000;
    // Cùng mã trong vòng 1200ms -> chặn
    expect(kiemTraCooldownMaVach('8934673573399', '8934673573399', t0, t0 + 800, 1200)).toBe(true);
    // Mã khác trong vòng 1200ms -> cho phép ngay
    expect(kiemTraCooldownMaVach('8934563138165', '8934673573399', t0, t0 + 200, 1200)).toBe(false);
    // Cùng mã sau 1200ms -> cho phép quét lại
    expect(kiemTraCooldownMaVach('8934673573399', '8934673573399', t0, t0 + 1250, 1200)).toBe(false);
  });

  it('7. useBarcodeScanner (taoBoLocMayQuetHid): nhận chuỗi HID nhanh < 50ms + Enter, bỏ qua gõ tay chậm & ô input', () => {
    const boLoc = taoBoLocMayQuetHid({ nguongKhoangCachMs: 50, doDaiToiThieu: 4 });

    // 1. Máy quét HID gõ nhanh mỗi ký tự cách nhau 12ms
    let t = 1000;
    for (const ch of '8934673573399') {
      expect(boLoc.xuLy({ key: ch, nowMs: t })).toBeNull();
      t += 12;
    }
    expect(boLoc.xuLy({ key: 'Enter', nowMs: t })).toBe('8934673573399');

    // 2. Người dùng gõ tay chậm (120ms/phím) -> không kích hoạt máy quét
    t = 5000;
    for (const ch of '893467') {
      boLoc.xuLy({ key: ch, nowMs: t });
      t += 120;
    }
    expect(boLoc.xuLy({ key: 'Enter', nowMs: t })).toBeNull();

    // 3. Đang gõ trong ô input/textarea -> bỏ qua hoàn toàn
    t = 9000;
    for (const ch of '0909123456') {
      boLoc.xuLy({ key: ch, nowMs: t, dangTrongOInput: true });
      t += 10;
    }
    expect(boLoc.xuLy({ key: 'Enter', nowMs: t, dangTrongOInput: true })).toBeNull();
  });
});

