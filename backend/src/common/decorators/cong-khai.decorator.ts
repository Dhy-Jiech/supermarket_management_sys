import { SetMetadata } from '@nestjs/common';

export const CONG_KHAI_KEY = 'la_cong_khai';
export const CongKhai = () => SetMetadata(CONG_KHAI_KEY, true);

