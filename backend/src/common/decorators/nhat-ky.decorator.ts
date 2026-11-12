import { SetMetadata } from '@nestjs/common';

export const NHAT_KY_KEY = 'thong_tin_nhat_ky';

export interface ThongTinNhatKyOptions {
  hanhDong: string;
  doiTuong: string;
}

export const GhiNhatKy = (hanhDong: string, doiTuong: string) =>
  SetMetadata(NHAT_KY_KEY, { hanhDong, doiTuong });

