import { create } from 'zustand';
import type {
  CheDoPhanHoiAi,
  KetQuaKiemThuPos,
  NhomHangKiemThu,
  ThongTinTrangThaiAi,
  TrangThaiDichVuAi,
} from '../models/types';
import {
  guiPhanHoiKiemThuAi,
  kiemThuNhanDienAi,
  layTrangThaiDichVuAi,
} from '../models/services/aiApi';
import { useGioHangStore } from './useGioHangStore';

export type TrangThaiTuDongChup =
  | 'CHO_SAN_PHAM'
  | 'DANG_DI_CHUYEN'
  | 'GIU_YEN'
  | 'DANG_PHAN_TICH'
  | 'DA_CHUP';

/** Tham số phát hiện hết rung để tự động chụp sau 0,5s đứng yên */
export const CAU_HINH_TU_DONG_CHUP = {
  RONG_KHUNG_NHO: 160,
  CAO_KHUNG_NHO: 120,
  CHU_KY_QUET_MS: 100,
  NGUONG_CHUYEN_DONG: 4.2,
  THOI_GIAN_GIU_YEN_MS: 500,
  NGUONG_KHAC_LAN_TRUOC: 5.0,
} as const;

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

/**
 * Trích xuất ảnh xám kích thước nhỏ (160x120) từ thẻ video để so sánh độ rung nhẹ CPU.
 */
export function trichXuatAnhXamNho(
  videoEl: HTMLVideoElement | null,
  canvasTaiSuDung: HTMLCanvasElement | null,
): Uint8ClampedArray | null {
  if (
    !videoEl ||
    !canvasTaiSuDung ||
    videoEl.videoWidth === 0 ||
    videoEl.videoHeight === 0
  ) {
    return null;
  }

  const w = CAU_HINH_TU_DONG_CHUP.RONG_KHUNG_NHO;
  const h = CAU_HINH_TU_DONG_CHUP.CAO_KHUNG_NHO;
  if (canvasTaiSuDung.width !== w) canvasTaiSuDung.width = w;
  if (canvasTaiSuDung.height !== h) canvasTaiSuDung.height = h;

  const ctx = canvasTaiSuDung.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  try {
    ctx.drawImage(videoEl, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    const gray = new Uint8ClampedArray(w * h);
    for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
      // Luma chuẩn ITU-R BT.601
      gray[i] = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
    }
    return gray;
  } catch {
    return null;
  }
}

/**
 * Tính độ lệch trung bình tuyệt đối giữa 2 khung hình ảnh xám (0..255).
 */
export function tinhDoLechKhungHinh(
  khungA: Uint8ClampedArray,
  khungB: Uint8ClampedArray,
): number {
  const len = Math.min(khungA.length, khungB.length);
  if (len === 0) return 0;

  let tong = 0;
  for (let i = 0; i < len; i++) {
    tong += Math.abs(khungA[i] - khungB[i]);
  }
  return tong / len;
}

export interface KiemThuState {
  // 1 luồng Camera duy nhất
  stream: MediaStream | null;
  dangBatCamera: boolean;
  danhSachThietBi: MediaDeviceInfo[];
  thietBiHienTaiId: string | null;
  loiCamera: string | null;

  // Trạng thái Preload & Warmup dịch vụ AI
  trangThaiDichVuAi: TrangThaiDichVuAi;
  thongTinAi: ThongTinTrangThaiAi | null;
  trangThaiAi: 'TRUC_TUYEN' | 'GIA_LAP';

  // Trạng thái Kiểm thử & Tự động chụp 0,5s
  nhomDangChon: NhomHangKiemThu;
  dangXuLy: boolean;
  ketQuaHienTai: KetQuaKiemThuPos | null;
  dangHienAnhKetQua: boolean;
  tuDongChupKhiDungYen: boolean;
  trangThaiTuDongChup: TrangThaiTuDongChup;
  tienDoGiuYen: number; // 0 -> 1
  cheDoEpKetQua: 'DAT' | 'LOI' | null;
  thongBaoThaoTac: string | null;

  // Phản hồi Active Learning
  dangGuiPhanHoi: boolean;
  maLopLoiBoSot: number;
  thongBaoPhanHoi: string | null;

  // Actions
  kiemTraTrangThaiAi: () => Promise<ThongTinTrangThaiAi | null>;
  khoiDongCamera: (deviceId?: string) => Promise<boolean>;
  tatCamera: () => void;
  doiCamera: (deviceId: string) => Promise<void>;
  chuyenNhomHang: (nhom: NhomHangKiemThu) => void;
  datTuDongChupKhiDungYen: (bat: boolean) => void;
  capNhatTrangThaiTuDongChup: (
    trangThai: TrangThaiTuDongChup,
    tienDoGiuYen?: number,
  ) => void;
  quayLaiLivePreview: () => void;
  datCheDoEpKetQua: (cheDo: 'DAT' | 'LOI' | null) => void;
  datMaLopLoiBoSot: (maLop: number) => void;
  chupVaNhanDien: (
    videoEl: HTMLVideoElement | null,
  ) => Promise<KetQuaKiemThuPos | null>;
  guiPhanHoi: (cheDo: CheDoPhanHoiAi) => Promise<{
    thanhCong: boolean;
    thongDiep: string;
  }>;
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

  trangThaiDichVuAi: 'CHUA_KHOI_CHAY',
  thongTinAi: null,
  trangThaiAi: 'GIA_LAP',

  nhomDangChon: 'THUC_PHAM',
  dangXuLy: false,
  ketQuaHienTai: null,
  dangHienAnhKetQua: false,
  tuDongChupKhiDungYen: true,
  trangThaiTuDongChup: 'CHO_SAN_PHAM',
  tienDoGiuYen: 0,
  cheDoEpKetQua: null,
  thongBaoThaoTac: null,

  dangGuiPhanHoi: false,
  maLopLoiBoSot: 1,
  thongBaoPhanHoi: null,

  kiemTraTrangThaiAi: async () => {
    try {
      const thongTin = await layTrangThaiDichVuAi();
      set({
        thongTinAi: thongTin,
        trangThaiDichVuAi: thongTin.trangThai,
        trangThaiAi:
          thongTin.trangThai === 'SAN_SANG' ? 'TRUC_TUYEN' : 'GIA_LAP',
      });
      return thongTin;
    } catch {
      return get().thongTinAi;
    }
  },

  khoiDongCamera: async (deviceId?: string) => {
    // 1. Tắt sạch stream cũ trước khi mở stream mới (đảm bảo chỉ tồn tại 1 luồng camera)
    get().tatCamera();
    set({ loiCamera: null });

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      const msg =
        'Trình duyệt hoặc môi trường hiện tại không hỗ trợ WebRTC Camera (navigator.mediaDevices.getUserMedia).';
      set({ loiCamera: msg });
      return false;
    }

    try {
      const constraints: MediaStreamConstraints = {
        video: deviceId
          ? {
              deviceId: { exact: deviceId },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            }
          : {
              facingMode: 'environment',
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);

      // Nạp danh sách thiết bị camera khả dụng
      let danhSachVideo: MediaDeviceInfo[] = [];
      try {
        const tatCaThietBi = await navigator.mediaDevices.enumerateDevices();
        danhSachVideo = tatCaThietBi.filter((d) => d.kind === 'videoinput');
      } catch {
        // enumerateDevices có thể bị giới hạn nhưng stream đã mở thành công
      }

      const activeTrack = stream.getVideoTracks()[0];
      const settings = activeTrack ? activeTrack.getSettings() : null;
      const idDangChon =
        deviceId || settings?.deviceId || danhSachVideo[0]?.deviceId || null;

      set({
        stream,
        dangBatCamera: true,
        loiCamera: null,
        danhSachThietBi: danhSachVideo,
        thietBiHienTaiId: idDangChon,
        dangHienAnhKetQua: false,
        trangThaiTuDongChup: 'CHO_SAN_PHAM',
        tienDoGiuYen: 0,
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
        // Bỏ qua lỗi giải phóng track
      }
    }
    set({
      stream: null,
      dangBatCamera: false,
      trangThaiTuDongChup: 'CHO_SAN_PHAM',
      tienDoGiuYen: 0,
    });
  },

  doiCamera: async (deviceId: string) => {
    await get().khoiDongCamera(deviceId);
  },

  chuyenNhomHang: (nhom: NhomHangKiemThu) => {
    set({ nhomDangChon: nhom });
  },

  datTuDongChupKhiDungYen: (bat: boolean) => {
    set({
      tuDongChupKhiDungYen: bat,
      trangThaiTuDongChup: 'CHO_SAN_PHAM',
      tienDoGiuYen: 0,
    });
  },

  capNhatTrangThaiTuDongChup: (
    trangThai: TrangThaiTuDongChup,
    tienDoGiuYen = 0,
  ) => {
    set({
      trangThaiTuDongChup: trangThai,
      tienDoGiuYen: Math.max(0, Math.min(1, tienDoGiuYen)),
    });
  },

  quayLaiLivePreview: () => {
    set({
      dangHienAnhKetQua: false,
      trangThaiTuDongChup: 'CHO_SAN_PHAM',
      tienDoGiuYen: 0,
    });
  },

  datCheDoEpKetQua: (cheDo: 'DAT' | 'LOI' | null) => {
    set({ cheDoEpKetQua: cheDo });
  },

  datMaLopLoiBoSot: (maLop: number) => {
    set({ maLopLoiBoSot: maLop });
  },

  chupVaNhanDien: async (videoEl: HTMLVideoElement | null) => {
    if (get().dangXuLy) return null;

    const { nhomDangChon, cheDoEpKetQua } = get();
    set({
      dangXuLy: true,
      thongBaoThaoTac: null,
      thongBaoPhanHoi: null,
      trangThaiTuDongChup: 'DANG_PHAN_TICH',
      tienDoGiuYen: 1,
    });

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
        dangHienAnhKetQua: Boolean(ketQuaHoanChinh.anhKhoanhVung || frameBase64),
        trangThaiTuDongChup: 'DA_CHUP',
        tienDoGiuYen: 0,
        trangThaiAi:
          ketQua.nguonKetQua === 'AI_SERVICE' ? 'TRUC_TUYEN' : 'GIA_LAP',
        ...(ketQua.nguonKetQua === 'AI_SERVICE'
          ? { trangThaiDichVuAi: 'SAN_SANG' as TrangThaiDichVuAi }
          : {}),
      });

      return ketQuaHoanChinh;
    } catch {
      set({
        dangXuLy: false,
        trangThaiTuDongChup: 'CHO_SAN_PHAM',
        tienDoGiuYen: 0,
      });
      return null;
    }
  },

  guiPhanHoi: async (cheDo: CheDoPhanHoiAi) => {
    const { maLopLoiBoSot } = get();
    set({ dangGuiPhanHoi: true, thongBaoPhanHoi: null });
    try {
      const kq = await guiPhanHoiKiemThuAi(
        cheDo,
        cheDo === 'penalize_missed_defect' ? maLopLoiBoSot : undefined,
      );
      set({
        dangGuiPhanHoi: false,
        thongBaoPhanHoi: kq.thongDiep,
      });
      return kq;
    } catch (err) {
      const thongDiep =
        err instanceof Error ? err.message : 'Gửi phản hồi AI thất bại.';
      set({
        dangGuiPhanHoi: false,
        thongBaoPhanHoi: thongDiep,
      });
      return { thanhCong: false, thongDiep };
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
      : res.thongDiep || 'Không thể thêm sản phẩm vào giỏ hàng.';

    set({ thongBaoThaoTac: msg });
    return {
      thanhCong: res.thanhCong,
      thongDiep: msg,
    };
  },

  xoaThongBao: () => {
    set({ thongBaoThaoTac: null, thongBaoPhanHoi: null });
  },

  resetKiemThu: () => {
    set({
      ketQuaHienTai: null,
      dangHienAnhKetQua: false,
      thongBaoThaoTac: null,
      thongBaoPhanHoi: null,
      trangThaiTuDongChup: 'CHO_SAN_PHAM',
      tienDoGiuYen: 0,
    });
  },
}));
