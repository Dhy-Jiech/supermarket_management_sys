import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { posDb } from '../src/models/db/posDexie';
import { danhMucPosRepo } from '../src/models/repositories/danhMucKhoRepository';
import { kiemThuNhanDienAi } from '../src/models/services/aiApi';
import type { BanChupDanhMucPos, KetQuaKiemThuPos } from '../src/models/types';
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
  ],
  khuyenMai: [],
  cauHinh: [],
  mucVoucher: [],
};

describe('Màn hình Camera AI POS: Không Mock fallback, Thêm SP cho AI học & Reset dữ liệu huấn luyện', () => {
  beforeEach(async () => {
    await posDb.sanPham.clear();
    await posDb.donVi.clear();
    await posDb.khuyenMai.clear();
    await posDb.cauHinh.clear();
    await posDb.mucVoucher.clear();
    await posDb.donLuuTam.clear();
    await posDb.hangDoiHoaDon.clear();
    await posDb.nhatKyPos.clear();

    await danhMucPosRepo.luuBanChup(BAN_CHUP_MAU, true);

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
      cheDoModal: 'KIEM_THU',
      nhomDangChon: 'THUC_PHAM',
      dangXuLy: false,
      ketQuaHienTai: null,
      loiKiemThu: null,
      dangHienAnhKetQua: false,
      tuDongChupKhiDungYen: true,
      trangThaiTuDongChup: 'CHO_SAN_PHAM',
      tienDoGiuYen: 0,
      thongBaoThaoTac: null,
      tenSanPhamDangKy: '',
      danhSachAnhMau: [],
      dangDangKySp: false,
      thongBaoDangKySp: null,
      dangResetDuLieu: false,
      thongBaoReset: null,
      trangThaiAi: 'GIA_LAP',
      dangGuiPhanHoi: false,
      maLopLoiBoSot: 1,
      thongBaoPhanHoi: null,
    });

    vi.restoreAllMocks();
  });

  it('1. useKiemThuStore: Trạng thái ban đầu & chuyển đổi chế độ Kiểm thử / Thêm SP cho AI học', () => {
    const store = useKiemThuStore.getState();
    expect(store.nhomDangChon).toBe('THUC_PHAM');
    expect(store.cheDoModal).toBe('KIEM_THU');
    expect(store.ketQuaHienTai).toBeNull();

    store.chuyenNhomHang('GIA_DUNG');
    expect(useKiemThuStore.getState().nhomDangChon).toBe('GIA_DUNG');

    store.datCheDoModal('DANG_KY_SP');
    expect(useKiemThuStore.getState().cheDoModal).toBe('DANG_KY_SP');
  });

  it('2. Gỡ bỏ hoàn toàn Mock Fallback: Khi AI server lỗi/offline sẽ báo lỗi thật thay vì trả sản phẩm giả', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Failed to fetch'));

    await expect(
      kiemThuNhanDienAi('THUC_PHAM', 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='),
    ).rejects.toThrow();
  });

  it('3. Phân loại và bản địa hóa tiếng Việt các mã lỗi Camera (dichLoiCamera)', () => {
    expect(dichLoiCamera({ name: 'NotAllowedError' })).toContain(
      'Quyền truy cập Camera bị từ chối',
    );
    expect(dichLoiCamera({ name: 'NotFoundError' })).toContain(
      'Không tìm thấy thiết bị Camera nào',
    );
    expect(dichLoiCamera({ name: 'NotReadableError' })).toContain(
      'Camera đang bị ứng dụng khác chiếm dụng',
    );
    expect(dichLoiCamera(null)).toContain('Lỗi không xác định');
  });

  it('4. Quản lý luồng Camera: Khởi động, dừng ngắt track tắt đèn LED và xử lý từ chối quyền', async () => {
    const mockTrackStop = vi.fn();
    const mockTrack = {
      stop: mockTrackStop,
      enabled: true,
      getSettings: () => ({ deviceId: 'cam-1' }),
    };
    const mockStream = {
      getTracks: () => [mockTrack],
      getVideoTracks: () => [mockTrack],
    } as unknown as MediaStream;

    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: vi.fn().mockResolvedValue(mockStream),
        enumerateDevices: vi.fn().mockResolvedValue([
          { deviceId: 'cam-1', kind: 'videoinput', label: 'USB HD Webcam' },
        ]),
      },
    });

    const store = useKiemThuStore.getState();
    expect(await store.khoiDongCamera()).toBe(true);
    expect(useKiemThuStore.getState().dangBatCamera).toBe(true);

    store.tatCamera();
    expect(mockTrackStop).toHaveBeenCalled();
    expect(useKiemThuStore.getState().dangBatCamera).toBe(false);
  });

  it('5. Chụp khung hình từ Video: chupAnhTuVideo kiểm tra an toàn kích thước thẻ video', () => {
    expect(chupAnhTuVideo(null)).toBeNull();

    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn().mockReturnValue({ drawImage: vi.fn() }),
      toDataURL: vi.fn().mockReturnValue('data:image/jpeg;base64,frame123'),
    };
    vi.stubGlobal('document', {
      createElement: vi.fn().mockReturnValue(mockCanvas),
    });

    const videoHopLe = { videoWidth: 1280, videoHeight: 720 } as HTMLVideoElement;
    expect(chupAnhTuVideo(videoHopLe)).toBe('data:image/jpeg;base64,frame123');
  });

  it('6. Thêm sản phẩm từ kết quả AI thật vào giỏ hàng POS', async () => {
    const kqAiThat: KetQuaKiemThuPos = {
      nhomHang: 'THUC_PHAM',
      diemTongHop: 0.92,
      nguongDat: 0.85,
      ketLuan: 'DAT',
      lyDoLoi: [],
      nhanDien: {
        tenSanPhanGoiY: 'Sữa tươi tiệt trùng Vinamilk 1L',
        maHangGoiY: 'SUA001',
        maVachPhatHien: '8934673100112',
        doTinCayNhanDien: 0.93,
      },
      tieuChi: [],
      nguonKetQua: 'AI_SERVICE',
      thoiGianXuLyMs: 140,
    };

    useKiemThuStore.setState({ ketQuaHienTai: kqAiThat });
    const res = await useKiemThuStore.getState().themVaoGioHang(kqAiThat);
    expect(res.thanhCong).toBe(true);

    const don = useGioHangStore
      .getState()
      .danhSachDon.find((d) => d.id === useGioHangStore.getState().donDangChonId);
    expect(don?.dong).toHaveLength(1);
    expect(don?.dong[0].maHang).toBe('SUA001');
  });

  it('7. Tự động chụp sau 0,5s đứng yên: tinhDoLechKhungHinh & điều khiển trạng thái auto-capture', () => {
    expect(CAU_HINH_TU_DONG_CHUP.THOI_GIAN_GIU_YEN_MS).toBe(500);
    const k1 = new Uint8ClampedArray([100, 100, 100, 100]);
    const k2 = new Uint8ClampedArray([130, 140, 120, 150]);
    expect(tinhDoLechKhungHinh(k1, k2)).toBeGreaterThan(
      CAU_HINH_TU_DONG_CHUP.NGUONG_CHUYEN_DONG,
    );
  });

  it('8. Thêm sản phẩm cho AI học (dangKySanPham) & Reset dữ liệu đã huấn luyện (resetDuLieuDaHuanLuyen)', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            duLieu: {
              thanhCong: true,
              thongDiep: 'Đã huấn luyện & thêm "tra_xanh_c2_dao" (2 ảnh mẫu) vào AI thành công!',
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
              duongDanThucThi: 'ai_server/ai_server.exe',
              daTuKhoiChay: true,
              modelLoaded: true,
              faissVectors: 150,
              patchcoreBanks: 5,
              thoiGianWarmupMs: 500,
              thongBao: 'Sẵn sàng',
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
              soTepDaXoa: 12,
              thongDiep: 'Đã xóa sạch dữ liệu đã huấn luyện (12 tệp).',
              trangThaiAi: {
                trangThai: 'DANG_KHOI_DONG',
                url: 'http://127.0.0.1:8000',
                duongDanThucThi: 'ai_server/ai_server.exe',
                daTuKhoiChay: true,
                modelLoaded: false,
                faissVectors: 0,
                patchcoreBanks: 0,
                thoiGianWarmupMs: null,
                thongBao: 'Đang khởi động lại AI...',
                capNhatLuc: new Date().toISOString(),
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const store = useKiemThuStore.getState();
    store.datTenSanPhamDangKy('tra_xanh_c2_dao');
    store.themAnhMauBase64('data:image/jpeg;base64,img1');
    store.themAnhMauBase64('data:image/jpeg;base64,img2');
    expect(useKiemThuStore.getState().danhSachAnhMau).toHaveLength(2);

    const kqDk = await store.guiDangKySanPham();
    expect(kqDk.thanhCong).toBe(true);
    expect(useKiemThuStore.getState().danhSachAnhMau).toHaveLength(0);
    expect(useKiemThuStore.getState().tenSanPhamDangKy).toBe('');

    const kqReset = await store.resetDuLieuDaHuanLuyen();
    expect(kqReset.thanhCong).toBe(true);
    expect(useKiemThuStore.getState().thongTinAi?.faissVectors).toBe(0);
    expect(useKiemThuStore.getState().thongTinAi?.patchcoreBanks).toBe(0);
  });
});
