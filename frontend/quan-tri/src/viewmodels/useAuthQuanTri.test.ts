import { describe, expect, it } from 'vitest';
import { layNhanTrangThai } from '@sieuthi/shared';
import { duocVaoCongQuanTri } from './useAuthQuanTri';
import { CAC_MUC_MENU } from '../views/KhungQuanTriView';

describe('Phân quyền Cổng Quản trị (3 vai trò)', () => {
  it('chặn Thu ngân đăng nhập Cổng Quản trị', () => {
    expect(
      duocVaoCongQuanTri({
        id: 'u-tn',
        maTk: 'TK-NV01',
        hoTen: 'Nguyễn Thị Lan (Thu ngân)',
        tenDangNhap: 'thungan01',
        vaiTroMa: 'THU_NGAN',
        chiNhanhId: 'cn-01',
        quyen: ['ban_hang.ban', 'ban_hang.tich_diem', 'gia.giam_tay'],
      }),
    ).toBe(false);
  });

  it('cho phép Kiểm kho và Quản lý vào Cổng Quản trị', () => {
    expect(
      duocVaoCongQuanTri({
        id: 'u-kk',
        maTk: 'TK-KK01',
        hoTen: 'Nguyễn Văn Hùng (Kiểm kho)',
        tenDangNhap: 'kiemkho01',
        vaiTroMa: 'KIEM_KHO',
        chiNhanhId: 'cn-01',
        quyen: ['kiem_ke.thuc_hien', 'kho.xem', 'nhan_hang.ghi', 'don_online.xu_ly'],
      }),
    ).toBe(true);

    expect(
      duocVaoCongQuanTri({
        id: 'u-ql',
        maTk: 'TK-QL01',
        hoTen: 'Quản lý Hệ thống',
        tenDangNhap: 'admin',
        vaiTroMa: 'QUAN_LY',
        chiNhanhId: 'cn-01',
        quyen: ['bao_cao.tai_chinh'],
      }),
    ).toBe(true);
  });

  it('hiển thị nhãn tiếng Việt có dấu và màu riêng cho 3 vai trò', () => {
    expect(layNhanTrangThai('QUAN_LY')).toEqual({ nhan: 'Quản lý', mau: 'purple' });
    expect(layNhanTrangThai('THU_NGAN')).toEqual({ nhan: 'Thu ngân', mau: 'blue' });
    expect(layNhanTrangThai('KIEM_KHO')).toEqual({ nhan: 'Kiểm kho', mau: 'cyan' });
  });

  it('đặt mục Tổng quan ở trên cùng và đẩy mục Báo cáo xuống cuối MENU CHÍNH (sau Khách hàng, trước Hệ thống)', () => {
    const keys = CAC_MUC_MENU.map((m) => m.key);
    expect(keys[0]).toBe('tong-quan');
    expect(CAC_MUC_MENU[0].label).toBe('Tổng quan');
    const idxKhachHang = keys.indexOf('khach-hang');
    const idxBaoCao = keys.indexOf('bao-cao');
    const idxHeThong = keys.indexOf('he-thong');
    expect(idxBaoCao).toBe(idxKhachHang + 1);
    expect(idxHeThong).toBe(idxBaoCao + 1);
    expect(CAC_MUC_MENU[idxBaoCao].label).toBe('Báo cáo');
  });
});

