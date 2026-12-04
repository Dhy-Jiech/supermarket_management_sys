import { contextBridge, ipcRenderer } from 'electron';

export interface KetQuaKiemTraMayChu {
  ok: boolean;
  thongDiep: string;
  phienBanApi?: string;
}

contextBridge.exposeInMainWorld('keymartDesktop', {
  laDesktop: true,
  layDiaChiMayChu: (): string => {
    const url = ipcRenderer.sendSync('keymart:lay-dia-chi-may-chu') as string;
    return typeof url === 'string' && url.trim() ? url.trim() : 'http://localhost:3000';
  },
  layDiaChiMayQuetDienThoai: (loai: 'pos' | 'quan-tri'): string => {
    const url = ipcRenderer.sendSync('keymart:lay-dia-chi-may-quet', loai) as string;
    return typeof url === 'string' && url.trim() ? url.trim() : '';
  },
  layThongTinCauHinh: (): Promise<{
    diaChiMayChu: string;
    duongDanFileCauHinh: string;
  }> => ipcRenderer.invoke('keymart:lay-thong-tin-cau-hinh'),
  luuCauHinhMayChu: (
    diaChiMayChu: string,
  ): Promise<{ ok: boolean; diaChiMayChu?: string; error?: string }> =>
    ipcRenderer.invoke('keymart:luu-cau-hinh-may-chu', diaChiMayChu),
  kiemTraKetNoiMayChu: (diaChiMayChu: string): Promise<KetQuaKiemTraMayChu> =>
    ipcRenderer.invoke('keymart:kiem-tra-ket-noi', diaChiMayChu),
  moManHinh: (loai: 'pos' | 'quan-tri'): void => {
    ipcRenderer.send('keymart:mo-man-hinh', loai);
  },
  moCauHinhMayChu: (): void => {
    ipcRenderer.send('keymart:mo-cau-hinh');
  },
  inTrangHienTai: (): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke('keymart:in-trang'),
});

