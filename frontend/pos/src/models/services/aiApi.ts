import type {
  CheDoPhanHoiAi,
  KetQuaKiemThuPos,
  NhomHangKiemThu,
  ThongTinTrangThaiAi,
} from '../types';
import { goiApi } from './apiClient';

/**
 * Lấy trạng thái preload / warmup của tiến trình AI Camera từ Backend.
 */
export async function layTrangThaiDichVuAi(): Promise<ThongTinTrangThaiAi> {
  return goiApi<ThongTinTrangThaiAi>('/ai/trang-thai', {
    method: 'GET',
    congKhai: true,
    timeoutMs: 3500,
  });
}

/**
 * Gửi frame ảnh kiểm thử ngoại quan tới backend AI proxy (/api/v1/ai/kiem-thu -> FastAPI /api/inspect).
 * Đã gỡ bỏ hoàn toàn Mock Fallback để không bao giờ hiển thị sản phẩm giả/sai trên POS.
 */
export async function kiemThuNhanDienAi(
  nhomHang: NhomHangKiemThu,
  anhBase64: string,
  maHang?: string,
  nguongTuyChinh?: number,
): Promise<KetQuaKiemThuPos> {
  const ketQua = await goiApi<KetQuaKiemThuPos>('/ai/kiem-thu', {
    method: 'POST',
    timeoutMs: 15000,
    body: {
      nhomHang,
      anhBase64,
      maHang,
      kemAnhKhoanhVung: true,
      ...(nguongTuyChinh !== undefined ? { nguongTuyChinh } : {}),
    },
  });

  if (!ketQua || !ketQua.ketLuan || !Array.isArray(ketQua.tieuChi)) {
    throw new Error('Phản hồi từ dịch vụ AI Camera không hợp lệ.');
  }
  return ketQua;
}

/**
 * Gửi phản hồi Active Learning (Thưởng / Phạt) cho lần kiểm thử gần nhất trên AI server.
 */
export async function guiPhanHoiKiemThuAi(
  cheDo: CheDoPhanHoiAi,
  maLopLoi?: number,
): Promise<{ thanhCong: boolean; thongDiep: string; duLieu?: unknown }> {
  try {
    return await goiApi<{ thanhCong: boolean; thongDiep: string; duLieu?: unknown }>(
      '/ai/phan-hoi',
      {
        method: 'POST',
        timeoutMs: 8000,
        body: {
          cheDo,
          ...(maLopLoi !== undefined ? { maLopLoi } : {}),
        },
      },
    );
  } catch (err) {
    return {
      thanhCong: false,
      thongDiep:
        err instanceof Error
          ? err.message
          : 'Không thể gửi phản hồi tới AI server.',
    };
  }
}

/**
 * Đăng ký / Thêm sản phẩm mẫu cho AI học (FAISS + PatchCore) qua POST /api/v1/ai/dang-ky-san-pham.
 */
export async function dangKySanPhamAi(
  tenSanPham: string,
  anhBase64List: string[],
  yeuCauPhatHienVatThe = true,
): Promise<{ thanhCong: boolean; thongDiep: string; duLieu?: unknown }> {
  try {
    return await goiApi<{ thanhCong: boolean; thongDiep: string; duLieu?: unknown }>(
      '/ai/dang-ky-san-pham',
      {
        method: 'POST',
        timeoutMs: 60000,
        body: {
          tenSanPham,
          anhBase64List,
          yeuCauPhatHienVatThe,
        },
      },
    );
  } catch (err) {
    return {
      thanhCong: false,
      thongDiep:
        err instanceof Error
          ? err.message
          : 'Không thể đăng ký sản phẩm cho AI nhận diện.',
    };
  }
}

/**
 * Reset toàn bộ dữ liệu sản phẩm & phản hồi đã huấn luyện của AI Camera.
 */
export async function resetDuLieuHuanLuyenAi(): Promise<{
  thanhCong: boolean;
  soTepDaXoa?: number;
  thongDiep: string;
  trangThaiAi?: ThongTinTrangThaiAi;
}> {
  try {
    return await goiApi<{
      thanhCong: boolean;
      soTepDaXoa?: number;
      thongDiep: string;
      trangThaiAi?: ThongTinTrangThaiAi;
    }>('/ai/reset-du-lieu', {
      method: 'POST',
      timeoutMs: 15000,
    });
  } catch (err) {
    return {
      thanhCong: false,
      thongDiep:
        err instanceof Error
          ? err.message
          : 'Không thể reset dữ liệu đã huấn luyện của AI.',
    };
  }
}
