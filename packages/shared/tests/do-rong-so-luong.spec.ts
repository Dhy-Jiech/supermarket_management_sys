import { describe, expect, it } from 'vitest';
import { tinhDoRongOInputSoLuong } from '../src/utils/do-rong-so-luong.js';

describe('tinhDoRongOInputSoLuong (Tự co giãn ô nhập số lượng không cắt chữ số)', () => {
  it('giữ chiều rộng tối thiểu hợp lý cho số ngắn (1–2 chữ số) và giá trị rỗng', () => {
    expect(tinhDoRongOInputSoLuong(1)).toBe('4.5ch');
    expect(tinhDoRongOInputSoLuong(99)).toBe('4.5ch');
    expect(tinhDoRongOInputSoLuong(null)).toBe('4.5ch');
    expect(tinhDoRongOInputSoLuong(undefined)).toBe('4.5ch');
  });

  it('tự động mở rộng theo độ dài chữ số cho số lớn (3–6 chữ số) và số thập phân cân ký', () => {
    expect(tinhDoRongOInputSoLuong(100)).toBe('5.4ch');
    expect(tinhDoRongOInputSoLuong(1000)).toBe('6.4ch');
    expect(tinhDoRongOInputSoLuong(10000)).toBe('7.4ch');
    expect(tinhDoRongOInputSoLuong('12.345')).toBe('8.4ch');
  });

  it('tôn trọng cấu hình toiThieuCh, toiDaCh và demThemCh', () => {
    expect(
      tinhDoRongOInputSoLuong(5, { toiThieuCh: 5.5, demThemCh: 2.6 }),
    ).toBe('5.5ch');
    expect(
      tinhDoRongOInputSoLuong('123456789012345', { toiDaCh: 12 }),
    ).toBe('12ch');
  });
});

