import { SetMetadata } from '@nestjs/common';

export const QUYEN_KEY = 'ma_quyen';
export const Quyen = (...danhSachQuyen: string[]) => SetMetadata(QUYEN_KEY, danhSachQuyen);

