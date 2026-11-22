import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { posDb } from '../src/models/db/posDexie';
import { danhMucPosRepo } from '../src/models/repositories/danhMucKhoRepository';
import { posApi } from '../src/models/services/posApi';
import { kiemThuNhanDienAi, sinhKetQuaMockKiemThu } from '../src/models/services/aiApi';
import type { BanChupDanhMucPos } from '../src/models/types';
import { useGioHangStore } from '../src/viewmodels/useGioHangStore';
import {
  CAU_HINH_TU_DONG_CHUP,
  chupAnhTuVideo,
  dichLoiCamera,
  tinhDoLechKhungHinh,
  useKiemThuStore,
} from '../src/viewmodels/useKiemThuStore';

const BAN_CHUP_MAU: BanChupDanhMucPos = {
  capNhatDen: '2026-11-13T00:00:00.000Z',
  hangHoa: [
    {
      id: 'hh-sua-1',
      maHang: 'SUA001',
      tenHang: 'Sữa tươi tiệt trùng Vinamilk 1L',
      tenKhongDau: 'sua tuoi tiet trung vinamilk 1l',
      maVach: '8934673100112',
      loaiHang: 'THUONG',
      donViCoSo: 'Hộp',
      nhomHangId: 'nh-thuc-pham',
      trangThai: 'DANG_BAN',
      daXoa: false,
      giaCombo: null,
      capNhatLuc: '2026-11-13T00:00:00.000Z',
    },
    {
      id: 'hh-gd-1',
      maHang: 'GD002',
      tenHang: 'Nước rửa chén Sunlight Chanh 750g',
      tenKhongDau: 'nuoc rua chen sunlight chanh 750g',
      maVach: '8934868112001',
      loaiHang: 'THUONG',
      donViCoSo: 'Chai',
      nhomHangId: 'nh-gia-dung',
      trangThai: 'DANG_BAN',
      daXoa: false,
      giaCombo: null,
      capNhatLuc: '2026-11-13T00:00:00.000Z',
    },
    {
      id: 'hh-tao-1',
      maHang: 'TAO001',
      tenHang: 'Táo Envy New Zealand (Hàng cân ký)',
      tenKhongDau: 'tao envy new zealand hang can ky',
      maVach: '8930000000222',
      loaiHang: 'CAN_KY',
      donViCoSo: 'kg',
      nhomHangId: 'nh-rau-cu',
      trangThai: 'DANG_BAN',
      daXoa: false,
      giaCombo: null,
      capNhatLuc: '2026-11-13T00:00:00.000Z',
    },
  ],
  donVi: [
    {
      id: 'dv-sua-1',
      hangHoaId: 'hh-sua-1',
      maDV: 'HOP',
      tenDV: 'Hộp',
      heSoQuyDoi: 1,
      maVach: '8934673100112',
      giaBan: 34000,
      laCoSo: true,
      capNhatLuc: '2026-11-13T00:00:00.000Z',
    },
    {
      id: 'dv-gd-1',
      hangHoaId: 'hh-gd-1',
      maDV: 'CHAI',
      tenDV: 'Chai',
      heSoQuyDoi: 1,
      maVach: '8934868112001',
      giaBan: 28000,
      laCoSo: true,
      capNhatLuc: '2026-11-13T00:00:00.000Z',
    },
    {
      id: 'dv-tao-1',
      hangHoaId: 'hh-tao-1',
      maDV: 'KG',
      tenDV: 'kg',
      heSoQuyDoi: 1,
      maVach: '8930000000222',
      giaBan: 95000,
      laCoSo: true,
      capNhatLuc: '2026-11-13T00:00:00.000Z',
    },
  ],
  khuyenMai: [],
  cauHinh: [],
  mucVoucher: [],
};

describe('Milestone 3 (R3): Màn hình Kiểm thử POS với Camera trực tiếp & 3 chế độ AI', () => {
  beforeEach(async () => {
    await posDb.sanPham.clear();
    await posDb.donVi.clear();
    await posDb.khuyenMai.clear();
    await posDb.cauHinh.clear();
    await posDb.mucVoucher.clear();
    await posDb.donLuuTam.clear();
    await posDb.hangDoiHoaDon.clear();
    await posDb.nhatKyPos.clear();

    await danhMucPosRepo.luuBanChup(BAN_CHUP_MAU);

    useGioHangStore.setState({
      danhSachDon: [
        {
          id: 'don-mac-dinh-test',
          tenDon: 'Đơn 1',
          dong: [],
          taoLuc: new Date().toISOString(),
          capNhatLuc: new Date().toISOString(),
        },
      ],
      donDangChonId: 'don-mac-dinh-test',
      dongDangChonId: null,
      thongBaoTrangThai: null,
      loiNghiepVu: null,
    });

    useKiemThuStore.setState({
      stream: null,
      dangBatCamera: false,
      danhSachThietBi: [],
      thietBiHienTaiId: null,
      loiCamera: null,
      trangThaiDichVuAi: 'CHUA_KHOI_CHAY',
      thongTinAi: null,
      nhomDangChon: 'THUC_PHAM',
      dangXuLy: false,
      ketQuaHienTai: null,
      dangHienAnhKetQua: false,
      tuDongChupKhiDungYen: true,
      trangThaiTuDongChup: 'CHO_SAN_PHAM',
      tienDoGiuYen: 0,
      cheDoEpKetQua: null,
      thongBaoThaoTac: null,
      trangThaiAi: 'GIA_LAP',
      dangGuiPhanHoi: false,
      maLopLoiBoSot: 1,
      thongBaoPhanHoi: null,
    });

    vi.restoreAllMocks();
  });

  it('1. useKiemThuStore: Trạng thái ban đầu và chuyển đổi linh hoạt giữa 3 nhóm hàng', () => {
    const store = useKiemThuStore.getState();
    expect(store.nhomDangChon).toBe('THUC_PHAM');
    expect(store.dangBatCamera).toBe(false);
    expect(store.stream).toBeNull();
    expect(store.ketQuaHienTai).toBeNull();

    // Chuyển sang Đồ gia dụng
    store.chuyenNhomHang('GIA_DUNG');
    expect(useKiemThuStore.getState().nhomDangChon).toBe('GIA_DUNG');

    // Chuyển sang Rau củ quả
    store.chuyenNhomHang('RAU_CU');
    expect(useKiemThuStore.getState().nhomDangChon).toBe('RAU_CU');

    // Chuyển lại Thực phẩm đóng gói
    store.chuyenNhomHang('THUC_PHAM');
    expect(useKiemThuStore.getState().nhomDangChon).toBe('THUC_PHAM');
  });

  it('2. Thuật toán chấm điểm nhóm Thực phẩm đóng gói (THUC_PHAM): Ngưỡng >= 0.85, trọng số (0.4, 0.35, 0.25)', () => {
    // Trường hợp ĐẠT
    const kqDat = sinhKetQuaMockKiemThu('THUC_PHAM', 'DAT');
    expect(kqDat.nhomHang).toBe('THUC_PHAM');
    expect(kqDat.nguongDat).toBe(0.85);
    expect(kqDat.diemTongHop).toBeGreaterThanOrEqual(0.85);
    expect(kqDat.ketLuan).toBe('DAT');
    expect(kqDat.lyDoLoi).toHaveLength(0);
    expect(kqDat.nhanDien?.maHangGoiY).toBe('SUA001');
    expect(kqDat.nhanDien?.maVachPhatHien).toBe('8934673100112');

    // Kiểm tra 3 tiêu chí
    const tcBaoBi = kqDat.tieuChi.find((t) => t.maTieuChi === 'bao_bi');
    const tcMaVach = kqDat.tieuChi.find((t) => t.maTieuChi === 'ma_vach');
    const tcHanDung = kqDat.tieuChi.find((t) => t.maTieuChi === 'han_dung');

    expect(tcBaoBi?.trongSo).toBe(0.4);
    expect(tcMaVach?.trongSo).toBe(0.35);
    expect(tcHanDung?.trongSo).toBe(0.25);
    expect(tcBaoBi?.datYeuCau).toBe(true);

    // Trường hợp LỖI
    const kqLoi = sinhKetQuaMockKiemThu('THUC_PHAM', 'LOI');
    expect(kqLoi.ketLuan).toBe('LOI');
    expect(kqLoi.diemTongHop).toBeLessThan(0.85);
    expect(kqLoi.lyDoLoi?.length).toBeGreaterThan(0);
  });

  it('3. Thuật toán chấm điểm nhóm Đồ gia dụng (GIA_DUNG): Ngưỡng >= 0.80, trọng số (0.5, 0.35, 0.15)', () => {
    // Trường hợp ĐẠT
    const kqDat = sinhKetQuaMockKiemThu('GIA_DUNG', 'DAT');
    expect(kqDat.nhomHang).toBe('GIA_DUNG');
    expect(kqDat.nguongDat).toBe(0.8);
    expect(kqDat.diemTongHop).toBeGreaterThanOrEqual(0.8);
    expect(kqDat.ketLuan).toBe('DAT');
    expect(kqDat.nhanDien?.maHangGoiY).toBe('GD002');
    expect(kqDat.nhanDien?.maVachPhatHien).toBe('8934868112001');

    const tcHinhDang = kqDat.tieuChi.find((t) => t.maTieuChi === 'hinh_dang');
    const tcNhanMac = kqDat.tieuChi.find((t) => t.maTieuChi === 'nhan_mac');
    const tcBeMat = kqDat.tieuChi.find((t) => t.maTieuChi === 'be_mat');

    expect(tcHinhDang?.trongSo).toBe(0.5);
    expect(tcNhanMac?.trongSo).toBe(0.35);
    expect(tcBeMat?.trongSo).toBe(0.15);
    expect(tcHinhDang?.datYeuCau).toBe(true);

    // Trường hợp LỖI
    const kqLoi = sinhKetQuaMockKiemThu('GIA_DUNG', 'LOI');
    expect(kqLoi.ketLuan).toBe('LOI');
    expect(kqLoi.diemTongHop).toBeLessThan(0.8);
    expect(kqLoi.lyDoLoi?.length).toBeGreaterThan(0);
  });

  it('4. Thuật toán chấm điểm nhóm Rau củ quả (RAU_CU): Ngưỡng >= 0.75, trọng số (0.45, 0.35, 0.20)', () => {
    // Trường hợp ĐẠT
    const kqDat = sinhKetQuaMockKiemThu('RAU_CU', 'DAT');
    expect(kqDat.nhomHang).toBe('RAU_CU');
    expect(kqDat.nguongDat).toBe(0.75);
    expect(kqDat.diemTongHop).toBeGreaterThanOrEqual(0.75);
    expect(kqDat.ketLuan).toBe('DAT');
    expect(kqDat.nhanDien?.maHangGoiY).toBe('TAO001');
    expect(kqDat.nhanDien?.maVachPhatHien).toBe('8930000000222');

    const tcTuoiMoi = kqDat.tieuChi.find((t) => t.maTieuChi === 'tuoi_moi');
    const tcChungLoai = kqDat.tieuChi.find((t) => t.maTieuChi === 'chung_loai');
    const tcKhongKhuyetTat = kqDat.tieuChi.find((t) => t.maTieuChi === 'khong_khuyet_tat');

    expect(tcTuoiMoi?.trongSo).toBe(0.45);
    expect(tcChungLoai?.trongSo).toBe(0.35);
    expect(tcKhongKhuyetTat?.trongSo).toBe(0.2);
    expect(tcTuoiMoi?.datYeuCau).toBe(true);

    // Trường hợp LỖI
    const kqLoi = sinhKetQuaMockKiemThu('RAU_CU', 'LOI');
    expect(kqLoi.ketLuan).toBe('LOI');
    expect(kqLoi.diemTongHop).toBeLessThan(0.75);
    expect(kqLoi.lyDoLoi?.length).toBeGreaterThan(0);
  });

  it('5. Phân loại và bản địa hóa tiếng Việt các mã lỗi Camera (dichLoiCamera)', () => {
    expect(dichLoiCamera({ name: 'NotAllowedError' })).toContain(
      'Quyền truy cập Camera bị từ chối',
    );
    expect(dichLoiCamera({ name: 'PermissionDeniedError' })).toContain(
      'Quyền truy cập Camera bị từ chối',
    );
    expect(dichLoiCamera({ name: 'NotFoundError' })).toContain(
      'Không tìm thấy thiết bị Camera nào',
    );
    expect(dichLoiCamera({ name: 'DevicesNotFoundError' })).toContain(
      'Không tìm thấy thiết bị Camera nào',
    );
    expect(dichLoiCamera({ name: 'NotReadableError' })).toContain(
      'Camera đang bị ứng dụng khác chiếm dụng',
    );
    expect(dichLoiCamera({ name: 'TrackStartError' })).toContain(
      'Camera đang bị ứng dụng khác chiếm dụng',
    );
    expect(dichLoiCamera({ name: 'OverconstrainedError' })).toContain(
      'Cấu hình Camera yêu cầu không tương thích',
    );
    expect(dichLoiCamera(null)).toContain('Lỗi không xác định');
  });

  it('6. Quản lý luồng Camera: Khởi động, dừng ngắt track tắt đèn LED và xử lý từ chối quyền', async () => {
    const mockTrackStop = vi.fn();
    const mockTrack = {
      stop: mockTrackStop,
      enabled: true,
      getSettings: () => ({ deviceId: 'cam-mock-1' }),
    };
    const mockStream = {
      getTracks: () => [mockTrack],
      getVideoTracks: () => [mockTrack],
    } as unknown as MediaStream;

    const mockEnumerateDevices = vi.fn().mockResolvedValue([
      { deviceId: 'cam-mock-1', kind: 'videoinput', label: 'USB HD Webcam' },
      { deviceId: 'cam-mock-2', kind: 'videoinput', label: 'Integrated Camera' },
    ]);

    const mockGetUserMedia = vi.fn().mockResolvedValue(mockStream);

    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: mockGetUserMedia,
        enumerateDevices: mockEnumerateDevices,
      },
    });

    const store = useKiemThuStore.getState();

    // 1. Khởi động Camera thành công
    const ok = await store.khoiDongCamera();
    expect(ok).toBe(true);
    expect(useKiemThuStore.getState().dangBatCamera).toBe(true);
    expect(useKiemThuStore.getState().stream).toBe(mockStream);
    expect(useKiemThuStore.getState().danhSachThietBi).toHaveLength(2);

    // 2. Tắt camera: Ngắt toàn bộ tracks để giải phóng phần cứng
    store.tatCamera();
    expect(mockTrackStop).toHaveBeenCalled();
    expect(mockTrack.enabled).toBe(false);
    expect(useKiemThuStore.getState().dangBatCamera).toBe(false);
    expect(useKiemThuStore.getState().stream).toBeNull();

    // 3. Xử lý lỗi từ chối quyền (NotAllowedError)
    const errNotAllowed = new Error('Permission denied');
    errNotAllowed.name = 'NotAllowedError';
    mockGetUserMedia.mockRejectedValueOnce(errNotAllowed);

    const okLoi = await store.khoiDongCamera();
    expect(okLoi).toBe(false);
    expect(useKiemThuStore.getState().dangBatCamera).toBe(false);
    expect(useKiemThuStore.getState().loiCamera).toContain('Quyền truy cập Camera bị từ chối');
  });

  it('7. Chụp khung hình từ Video: chupAnhTuVideo kiểm tra an toàn kích thước thẻ video', () => {
    // Thẻ video null hoặc kích thước 0
    expect(chupAnhTuVideo(null)).toBeNull();

    const videoRong = { videoWidth: 0, videoHeight: 0 } as HTMLVideoElement;
    expect(chupAnhTuVideo(videoRong)).toBeNull();

    // Thẻ video có kích thước hợp lệ
    const mockContext = {
      drawImage: vi.fn(),
    };
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn().mockReturnValue(mockContext),
      toDataURL: vi.fn().mockReturnValue('data:image/jpeg;base64,mockframe123'),
    };
    vi.stubGlobal('document', {
      createElement: vi.fn().mockReturnValue(mockCanvas),
    });

    const videoHopLe = { videoWidth: 1280, videoHeight: 720 } as HTMLVideoElement;
    const res = chupAnhTuVideo(videoHopLe);
    expect(res).toBe('data:image/jpeg;base64,mockframe123');
    expect(mockContext.drawImage).toHaveBeenCalledWith(videoHopLe, 0, 0, 1280, 720);
  });

  it('8. Fallback Mock Inspection Engine hoạt động ổn định khi AI Service ngoại tuyến', async () => {
    // Khi gọi kiemThuNhanDienAi trong lúc không có AI server hoặc mạng offline
    const res = await kiemThuNhanDienAi('THUC_PHAM', 'data:image/jpeg;base64,test');
    expect(res).toBeDefined();
    expect(res.nhomHang).toBe('THUC_PHAM');
    expect(res.nguonKetQua).toBe('GIA_LAP_MOCK');
    expect(res.tieuChi).toHaveLength(3);

    // Cũng hỗ trợ gọi qua posApi.kiemThuNhanDien
    const resApi = await posApi.kiemThuNhanDien('RAU_CU', 'data:image/jpeg;base64,test');
    expect(resApi.nhomHang).toBe('RAU_CU');
    expect(resApi.nguonKetQua).toBe('GIA_LAP_MOCK');
  });

  it('9. Tích hợp thêm sản phẩm từ kết quả kiểm thử ngoại quan vào giỏ hàng POS', async () => {
    const store = useKiemThuStore.getState();

    // Nhận diện sản phẩm sữa Vinamilk 1L (mã vạch: 8934673100112)
    const kq = sinhKetQuaMockKiemThu('THUC_PHAM', 'DAT');
    useKiemThuStore.setState({ ketQuaHienTai: kq });

    const ketQuaThem = await store.themVaoGioHang(kq);
    expect(ketQuaThem.thanhCong).toBe(true);
    expect(ketQuaThem.thongDiep).toContain('Đã thêm');

    // Kiểm tra giỏ hàng POS đã có sản phẩm này
    const gioHang = useGioHangStore.getState();
    const don = gioHang.danhSachDon.find((d) => d.id === gioHang.donDangChonId);
    expect(don).toBeDefined();
    expect(don?.dong).toHaveLength(1);
    expect(don?.dong[0].maHang).toBe('SUA001');
    expect(don?.dong[0].tenHang).toBe('Sữa tươi tiệt trùng Vinamilk 1L');
    expect(don?.dong[0].soLuong).toBe(1);
    expect(don?.dong[0].donGia).toBe(34000);
  });

  it('10. Tự động chụp sau 0,5s đứng yên: tinhDoLechKhungHinh & điều khiển trạng thái auto-capture trên 1 camera duy nhất', () => {
    expect(CAU_HINH_TU_DONG_CHUP.THOI_GIAN_GIU_YEN_MS).toBe(500);

    const khung1 = new Uint8ClampedArray([100, 100, 100, 100]);
    const khungGiong = new Uint8ClampedArray([101, 100, 99, 100]);
    const khungKhac = new Uint8ClampedArray([130, 140, 120, 150]);

    expect(tinhDoLechKhungHinh(khung1, khungGiong)).toBeLessThan(
      CAU_HINH_TU_DONG_CHUP.NGUONG_CHUYEN_DONG,
    );
    expect(tinhDoLechKhungHinh(khung1, khungKhac)).toBeGreaterThan(
      CAU_HINH_TU_DONG_CHUP.NGUONG_CHUYEN_DONG,
    );

    const store = useKiemThuStore.getState();
    expect(store.tuDongChupKhiDungYen).toBe(true);
    store.capNhatTrangThaiTuDongChup('GIU_YEN', 0.6);
    expect(useKiemThuStore.getState().trangThaiTuDongChup).toBe('GIU_YEN');
    expect(useKiemThuStore.getState().tienDoGiuYen).toBe(0.6);

    store.datTuDongChupKhiDungYen(false);
    expect(useKiemThuStore.getState().tuDongChupKhiDungYen).toBe(false);
    expect(useKiemThuStore.getState().trangThaiTuDongChup).toBe('CHO_SAN_PHAM');

    useKiemThuStore.setState({ dangHienAnhKetQua: true });
    store.quayLaiLivePreview();
    expect(useKiemThuStore.getState().dangHienAnhKetQua).toBe(false);
  });

  it('11. Đồng bộ trạng thái preload/warmup AI & gửi phản hồi Active Learning', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            duLieu: {
              trangThai: 'DANG_WARMUP',
              url: 'http://127.0.0.1:8000',
              duongDanThucThi: 'SupermarketDefectAI/ai_server.exe',
              daTuKhoiChay: true,
              modelLoaded: false,
              faissVectors: 0,
              patchcoreBanks: 0,
              thoiGianWarmupMs: null,
              thongBao: 'Đang hoàn tất nạp sẵn AI...',
              capNhatLuc: new Date().toISOString(),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            duLieu: {
              trangThai: 'SAN_SANG',
              url: 'http://127.0.0.1:8000',
              duongDanThucThi: 'SupermarketDefectAI/ai_server.exe',
              daTuKhoiChay: true,
              modelLoaded: true,
              faissVectors: 92,
              patchcoreBanks: 5,
              thoiGianWarmupMs: 850,
              thongBao: 'Dịch vụ AI Camera đã sẵn sàng.',
              capNhatLuc: new Date().toISOString(),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            duLieu: {
              thanhCong: true,
              thongDiep: 'Đã ghi nhận phản hồi AI thành công.',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const store = useKiemThuStore.getState();

    // Đang warmup -> chưa báo lỗi, giữ trạng thái DANG_WARMUP
    await store.kiemTraTrangThaiAi();
    expect(useKiemThuStore.getState().trangThaiDichVuAi).toBe('DANG_WARMUP');

    // Warmup hoàn tất -> chuyển SAN_SANG & TRUC_TUYEN
    await store.kiemTraTrangThaiAi();
    expect(useKiemThuStore.getState().trangThaiDichVuAi).toBe('SAN_SANG');
    expect(useKiemThuStore.getState().trangThaiAi).toBe('TRUC_TUYEN');

    // Gửi phản hồi Active Learning
    const kqFb = await store.guiPhanHoi('reward_correct');
    expect(kqFb.thanhCong).toBe(true);
    expect(useKiemThuStore.getState().thongBaoPhanHoi).toContain(
      'Đã ghi nhận phản hồi AI',
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
