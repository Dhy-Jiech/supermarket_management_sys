import React, { createContext, useCallback, useContext, useState } from 'react';
import { docTokenQuanTri, luuTokenQuanTri, LoiApiQuanTri } from '../models/services/apiClient';
import { quanTriApi } from '../models/services/quanTriApi';
import type { ThongTinNguoiDungQt } from '../models/types';
import { coQuyen as kiemTraQuyen } from '../models/utils/dinhDang';

const KHOA_NGUOI_DUNG = 'sieuthi_qt_nguoi_dung';

const QUYEN_CONG_QUAN_TRI = [
  'bao_cao.ban_hang_kho',
  'bao_cao.tai_chinh',
  'don_online.xu_ly',
  'danh_muc.ghi',
  'gia.sua',
  'mua_hang.ghi',
  'nhan_hang.ghi',
  'kho.xem',
  'kho.duyet',
  'can_date.xu_ly',
  'kiem_ke.thuc_hien',
  'kiem_ke.ke_hoach',
  'ca.xac_nhan_chenh_lech',
  'hoa_don.huy_doi_tra_duyet',
  'ca.lap_lich',
  'khach_hang.quan_ly',
  'khach_hang.dieu_chinh_diem',
  'tai_khoan.quan_ly',
  'cau_hinh.diem_voucher',
];

export function duocVaoCongQuanTri(nd: ThongTinNguoiDungQt | null): boolean {
  if (!nd) return false;
  return QUYEN_CONG_QUAN_TRI.some((q) => kiemTraQuyen(nd, q));
}

function docNguoiDungLuu(): ThongTinNguoiDungQt | null {
  if (typeof globalThis.localStorage === 'undefined') return null;
  const raw = globalThis.localStorage.getItem(KHOA_NGUOI_DUNG);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ThongTinNguoiDungQt;
  } catch {
    return null;
  }
}

function luuNguoiDung(nd: ThongTinNguoiDungQt | null): void {
  if (typeof globalThis.localStorage === 'undefined') return;
  if (nd) globalThis.localStorage.setItem(KHOA_NGUOI_DUNG, JSON.stringify(nd));
  else globalThis.localStorage.removeItem(KHOA_NGUOI_DUNG);
}

interface AuthQuanTriContextValue {
  nguoiDung: ThongTinNguoiDungQt | null;
  dangTai: boolean;
  loi: string | null;
  dangNhap: (tenDangNhap: string, matKhau: string) => Promise<boolean>;
  dangXuat: () => void;
  coQuyen: (maQuyen: string) => boolean;
}

const AuthQuanTriContext = createContext<AuthQuanTriContextValue | null>(null);

export const AuthQuanTriProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [nguoiDung, setNguoiDung] = useState<ThongTinNguoiDungQt | null>(() => {
    const { accessToken } = docTokenQuanTri();
    if (!accessToken) return null;
    const ndLuu = docNguoiDungLuu();
    if (!duocVaoCongQuanTri(ndLuu)) {
      luuTokenQuanTri(null, null);
      luuNguoiDung(null);
      return null;
    }
    return ndLuu;
  });
  const [dangTai, setDangTai] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);

  const dangNhap = useCallback(async (tenDangNhap: string, matKhau: string) => {
    setDangTai(true);
    setLoi(null);
    try {
      const kq = await quanTriApi.dangNhap(tenDangNhap, matKhau);
      if (!duocVaoCongQuanTri(kq.nguoiDung)) {
        if (kq.refreshToken) {
          void quanTriApi.dangXuat(kq.refreshToken).catch(() => undefined);
        }
        luuTokenQuanTri(null, null);
        luuNguoiDung(null);
        setNguoiDung(null);
        setLoi(
          'Tài khoản Thu ngân chỉ sử dụng trên màn hình bán hàng POS. Vui lòng đăng nhập bằng tài khoản Quản lý hoặc Kiểm kho.',
        );
        return false;
      }
      luuTokenQuanTri(kq.accessToken, kq.refreshToken);
      luuNguoiDung(kq.nguoiDung);
      setNguoiDung(kq.nguoiDung);
      return true;
    } catch (err) {
      const msg =
        err instanceof LoiApiQuanTri
          ? err.message
          : 'Không thể đăng nhập hệ thống quản trị';
      setLoi(msg);
      return false;
    } finally {
      setDangTai(false);
    }
  }, []);

  const dangXuat = useCallback(() => {
    const { refreshToken } = docTokenQuanTri();
    if (refreshToken) {
      void quanTriApi.dangXuat(refreshToken).catch(() => undefined);
    }
    luuTokenQuanTri(null, null);
    luuNguoiDung(null);
    setNguoiDung(null);
  }, []);

  const coQuyen = useCallback(
    (maQuyen: string) => kiemTraQuyen(nguoiDung, maQuyen),
    [nguoiDung],
  );

  return (
    <AuthQuanTriContext.Provider
      value={{ nguoiDung, dangTai, loi, dangNhap, dangXuat, coQuyen }}
    >
      {children}
    </AuthQuanTriContext.Provider>
  );
};

export function useAuthQuanTri(): AuthQuanTriContextValue {
  const ctx = useContext(AuthQuanTriContext);
  if (!ctx) {
    throw new Error('useAuthQuanTri phải được gọi bên trong AuthQuanTriProvider');
  }
  return ctx;
}

