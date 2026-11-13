import { create } from 'zustand';
import type { KetQuaKiemThuPos, NhomHangKiemThu } from '../models/types';
import { kiemThuNhanDienAi } from '../models/services/aiApi';
import { useGioHangStore } from './useGioHangStore';

/**
 * Phân loại và bản địa hóa thông báo lỗi Camera sang tiếng Việt có hướng dẫn xử lý cụ thể.
 */
export function dichLoiCamera(err: unknown): string {
  if (!err || typeof err !== 'object') {
    return 'Lỗi không xác định khi truy cập Camera.';
  }

  const errorObj = err as { name?: string; message?: string };
  const name = errorObj.name || '';

  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Quyền truy cập Camera bị từ chối. Vui lòng cho phép quyền Camera trên trình duyệt hoặc tại Windows Settings > Privacy & security > Camera.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'Không tìm thấy thiết bị Camera nào. Vui lòng kiểm tra lại dây cắm webcam USB hoặc webcam tích hợp trên máy.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Camera đang bị ứng dụng khác chiếm dụng (Zoom, Teams, Zalo...). Vui lòng tắt các ứng dụng đó và bấm Thử lại.';
    case 'OverconstrainedError':
      return 'Cấu hình Camera yêu cầu không tương thích với thiết bị. Vui lòng thử lại với camera khác.';
    default:
      return errorObj.message || 'Không thể khởi động Camera. Vui lòng kiểm tra lại thiết bị.';
  }
}

/**
 * Chụp một khung hình từ thẻ video sang DataURL (base64 image/jpeg).
 */
export function chupAnhTuVideo(videoEl: HTMLVideoElement | null): string | null {
  if (!videoEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
    return null;
  }

  if (typeof document === 'undefined') {
    return null;
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth;
    canvas.height = videoEl.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } catch {
    return null;
  }
}

export interface KiemThuState {
  // Trạng thái Camera
  stream: MediaStream | null;
  dangBatCamera: boolean;
  danhSachThietBi: MediaDeviceInfo[];
  thietBiHienTaiId: string | null;
  loiCamera: string | null;

  // Trạng thái Kiểm thử & Nhóm hàng
  nhomDangChon: NhomHangKiemThu;
  dangXuLy: boolean;
  ketQuaHienTai: KetQuaKiemThuPos | null;
  cheDoEpKetQua: 'DAT' | 'LOI' | null;
  thongBaoThaoTac: string | null;
  trangThaiAi: 'TRUC_TUYEN' | 'GIA_LAP';

  // Actions
  khoiDongCamera: (deviceId?: string) => Promise<boolean>;
  tatCamera: () => void;
  doiCamera: (deviceId: string) => Promise<void>;
  chuyenNhomHang: (nhom: NhomHangKiemThu) => void;
  datCheDoEpKetQua: (cheDo: 'DAT' | 'LOI' | null) => void;
  chupVaNhanDien: (videoEl: HTMLVideoElement | null) => Promise<KetQuaKiemThuPos | null>;
  themVaoGioHang: (ketQua?: KetQuaKiemThuPos | null) => Promise<{
    thanhCong: boolean;
    thongDiep: string;
  }>;
  xoaThongBao: () => void;
  resetKiemThu: () => void;
}

export const useKiemThuStore = create<KiemThuState>((set, get) => ({
  stream: null,
  dangBatCamera: false,
  danhSachThietBi: [],
  thietBiHienTaiId: null,
  loiCamera: null,

  nhomDangChon: 'THUC_PHAM',
  dangXuLy: false,
  ketQuaHienTai: null,
  cheDoEpKetQua: null,
  thongBaoThaoTac: null,
  trangThaiAi: 'GIA_LAP',

  khoiDongCamera: async (deviceId?: string) => {
    // 1. Tắt stream cũ nếu đang chạy để ngắt camera an toàn
    get().tatCamera();
    set({ loiCamera: null });

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      const msg = 'Trình duyệt hoặc môi trường hiện tại không hỗ trợ WebRTC Camera (navigator.mediaDevices.getUserMedia).';
      set({ loiCamera: msg });
      return false;
    }

    try {
      const constraints: MediaStreamConstraints = {
        video: deviceId
          ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);

      // Nạp danh sách camera khả dụng
      let danhSachVideo: MediaDeviceInfo[] = [];
      try {
        const tatCaThietBi = await navigator.mediaDevices.enumerateDevices();
        danhSachVideo = tatCaThietBi.filter((d) => d.kind === 'videoinput');
      } catch {
        // enumerateDevices có thể bị giới hạn nhưng stream đã thành công
      }

      const activeTrack = stream.getVideoTracks()[0];
      const settings = activeTrack ? activeTrack.getSettings() : null;
      const idDangChon = deviceId || (settings?.deviceId) || (danhSachVideo[0]?.deviceId) || null;

      set({
        stream,
        dangBatCamera: true,
        loiCamera: null,
        danhSachThietBi: danhSachVideo,
        thietBiHienTaiId: idDangChon,
      });

      return true;
    } catch (err: unknown) {
      const msgLoi = dichLoiCamera(err);
      set({
        stream: null,
        dangBatCamera: false,
        loiCamera: msgLoi,
      });
      return false;
    }
  },

  tatCamera: () => {
    const { stream } = get();
    if (stream) {
      try {
        stream.getTracks().forEach((track) => {
          track.stop();
          track.enabled = false;
        });
      } catch {
        // bỏ qua lỗi giải phóng track
      }
    }
    set({
      stream: null,
      dangBatCamera: false,
    });
  },

  doiCamera: async (deviceId: string) => {
    await get().khoiDongCamera(deviceId);
  },

  chuyenNhomHang: (nhom: NhomHangKiemThu) => {
    set({ nhomDangChon: nhom });
  },

  datCheDoEpKetQua: (cheDo: 'DAT' | 'LOI' | null) => {
    set({ cheDoEpKetQua: cheDo });
  },

  chupVaNhanDien: async (videoEl: HTMLVideoElement | null) => {
    const { nhomDangChon, cheDoEpKetQua } = get();
    set({ dangXuLy: true, thongBaoThaoTac: null });

    // Chụp frame từ video
    const frameBase64 = chupAnhTuVideo(videoEl);

    try {
      const ketQua = await kiemThuNhanDienAi(
        nhomDangChon,
        frameBase64 || '',
        undefined,
        cheDoEpKetQua || undefined,
      );

      const ketQuaHoanChinh: KetQuaKiemThuPos = {
        ...ketQua,
        khungHinhChup: frameBase64 || undefined,
      };

      set({
        dangXuLy: false,
        ketQuaHienTai: ketQuaHoanChinh,
        trangThaiAi: ketQua.nguonKetQua === 'AI_SERVICE' ? 'TRUC_TUYEN' : 'GIA_LAP',
      });

      return ketQuaHoanChinh;
    } catch {
      set({ dangXuLy: false });
      return null;
    }
  },

  themVaoGioHang: async (ketQuaParam?: KetQuaKiemThuPos | null) => {
    const ketQua = ketQuaParam || get().ketQuaHienTai;
    if (!ketQua) {
      return {
        thanhCong: false,
        thongDiep: 'Chưa có kết quả nhận diện để thêm vào giỏ hàng.',
      };
    }

    const maVach =
      ketQua.nhanDien?.maVachPhatHien || ketQua.nhanDien?.maHangGoiY;

    if (!maVach) {
      return {
        thanhCong: false,
        thongDiep: 'Sản phẩm không có mã vạch hoặc mã hàng để thêm vào giỏ.',
      };
    }

    const gioHangStore = useGioHangStore.getState();
    const res = await gioHangStore.quetHoacNhapMaVach(maVach);

    const msg = res.thanhCong
      ? `Đã thêm "${ketQua.nhanDien?.tenSanPhanGoiY || maVach}" vào giỏ hàng POS!`
      : (res.thongDiep || 'Không thể thêm sản phẩm vào giỏ hàng.');

    set({ thongBaoThaoTac: msg });
    return {
      thanhCong: res.thanhCong,
      thongDiep: msg,
    };
  },

  xoaThongBao: () => {
    set({ thongBaoThaoTac: null });
  },

  resetKiemThu: () => {
    set({
      ketQuaHienTai: null,
      thongBaoThaoTac: null,
    });
  },
}));
