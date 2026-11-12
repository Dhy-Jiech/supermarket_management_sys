import React, { createContext, useCallback, useContext, useState } from 'react';
import { docTokenQuanTri, luuTokenQuanTri, LoiApiQuanTri } from '../models/services/apiClient';
import { quanTriApi } from '../models/services/quanTriApi';
import type { ThongTinNguoiDungQt } from '../models/types';
import { coQuyen as kiemTraQuyen } from '../models/utils/dinhDang';

const KHOA_NGUOI_DUNG = 'sieuthi_qt_nguoi_dung';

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
    return accessToken ? docNguoiDungLuu() : null;
  });
  const [dangTai, setDangTai] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);

  const dangNhap = useCallback(async (tenDangNhap: string, matKhau: string) => {
    setDangTai(true);
    setLoi(null);
    try {
      const kq = await quanTriApi.dangNhap(tenDangNhap, matKhau);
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

