import { create } from 'zustand';
import { posDb } from '../models/db/posDexie';
import { danhMucPosRepo } from '../models/repositories/danhMucKhoRepository';
import { LoiApiPos } from '../models/services/apiClient';
import { posApi } from '../models/services/posApi';
import type { HangDoiHoaDon } from '../models/types';

interface DongBoState {
  laOffline: boolean;
  soLanLoiLienTiep: number;
  lanDongBoDanhMucCuoi: string | null;
  tongSanPhamCache: number;
  danhSachChoDongBo: HangDoiHoaDon[];
  dangDongBoHangDoi: boolean;
  thongBaoDongBo: string | null;

  khoiDongDongBo: () => () => void;
  kiemTraKetNoiMotLan: () => Promise<boolean>;
  dongBoDanhMuc: (buocTaiLai?: boolean) => Promise<void>;
  napHangDoiTuDexie: () => Promise<void>;
  dayHangDoiOffline: () => Promise<{ thanhCong: number; loi: number }>;
  xoaMucLoiKhoiHangDoi: (uuid: string) => Promise<void>;
  thuLaiMucLoi: (uuid: string) => Promise<void>;
  xoaThongBaoDongBo: () => void;
}

export const useDongBoStore = create<DongBoState>((set, get) => ({
  laOffline: false,
  soLanLoiLienTiep: 0,
  lanDongBoDanhMucCuoi: null,
  tongSanPhamCache: 0,
  danhSachChoDongBo: [],
  dangDongBoHangDoi: false,
  thongBaoDongBo: null,

  khoiDongDongBo: () => {
    void danhMucPosRepo.napChiMucRam().then((kq) => {
      set({ tongSanPhamCache: kq.tongSanPham });
    });
    void get().napHangDoiTuDexie();
    // Tải lại toàn bộ bản chụp danh mục khi khởi động POS để xóa sạch bản ghi/ĐVT cũ đã đổi hoặc xóa trên server
    void get().dongBoDanhMuc(true);
    void get().kiemTraKetNoiMotLan();

    // Heartbeat GET /suc-khoe mỗi 5 giây (SRS 4.5 điểm 1: 3 lần lỗi liên tiếp -> Offline)
    const timerSucKhoe = setInterval(() => {
      void get().kiemTraKetNoiMotLan();
    }, 5000);

    // Kéo danh mục tăng dần mỗi 60 giây (SRS 4.5)
    const timerDanhMuc = setInterval(() => {
      if (!get().laOffline) {
        void get().dongBoDanhMuc();
      }
    }, 60000);

    return () => {
      clearInterval(timerSucKhoe);
      clearInterval(timerDanhMuc);
    };
  },

  kiemTraKetNoiMotLan: async () => {
    try {
      await posApi.kiemTraSucKhoe();
      const dangOfflineTruocDo = get().laOffline;
      set({ laOffline: false, soLanLoiLienTiep: 0 });
      if (dangOfflineTruocDo || get().danhSachChoDongBo.some((h) => h.trangThai === 'CHO_GUI')) {
        void get().dayHangDoiOffline();
        void get().dongBoDanhMuc();
      }
      return true;
    } catch {
      const lanMoi = get().soLanLoiLienTiep + 1;
      set({
        soLanLoiLienTiep: lanMoi,
        laOffline: lanMoi >= 3 ? true : get().laOffline,
      });
      return false;
    }
  },

  dongBoDanhMuc: async (buocTaiLai = false) => {
    try {
      const moc = buocTaiLai ? undefined : await danhMucPosRepo.layMocCapNhatSau();
      const banChup = await posApi.layDanhMucPos(moc);
      await danhMucPosRepo.luuBanChup(banChup, buocTaiLai || !moc);
      const kq = await danhMucPosRepo.napChiMucRam();
      set({
        lanDongBoDanhMucCuoi: banChup.capNhatDen,
        tongSanPhamCache: kq.tongSanPham,
      });
    } catch {
      const kq = await danhMucPosRepo.napChiMucRam();
      set({ tongSanPhamCache: kq.tongSanPham });
    }
  },

  napHangDoiTuDexie: async () => {
    const danhSach = await posDb.hangDoiHoaDon.orderBy('taoLuc').toArray();
    set({ danhSachChoDongBo: danhSach });
  },

  dayHangDoiOffline: async () => {
    if (get().dangDongBoHangDoi) return { thanhCong: 0, loi: 0 };
    set({ dangDongBoHangDoi: true });

    let thanhCong = 0;
    let loi = 0;
    const now = Date.now();

    try {
      const danhSach = await posDb.hangDoiHoaDon.orderBy('taoLuc').toArray();
      for (const muc of danhSach) {
        if (muc.trangThai === 'LOI' || muc.trangThai === 'DA_GUI') continue;
        if (muc.lanThuTiepTheoLuc > now) continue;

        await posDb.hangDoiHoaDon.update(muc.uuid, { trangThai: 'DANG_GUI' });
        try {
          await posApi.chotHoaDon(muc.payload, muc.uuid, muc.xTokenDuyet);
          // Chỉ xóa bản ghi cục bộ sau khi nhận xác nhận từ server (SRS 4.5 điểm 5)
          await posDb.hangDoiHoaDon.delete(muc.uuid);
          thanhCong += 1;
        } catch (err) {
          loi += 1;
          if (err instanceof LoiApiPos && err.status >= 400 && err.status < 500) {
            await posDb.hangDoiHoaDon.update(muc.uuid, {
              trangThai: 'LOI',
              soLanThu: muc.soLanThu + 1,
              loiCuoi: `${err.maLoi}: ${err.thongDiep}`,
            });
          } else {
            const soLanMoi = muc.soLanThu + 1;
            const treMs = Math.min(300000, 5000 * 2 ** Math.min(5, soLanMoi));
            await posDb.hangDoiHoaDon.update(muc.uuid, {
              trangThai: 'CHO_GUI',
              soLanThu: soLanMoi,
              lanThuTiepTheoLuc: Date.now() + treMs,
              loiCuoi: err instanceof Error ? err.message : 'Lỗi kết nối khi đồng bộ',
            });
          }
        }
      }

      // Đẩy nhật ký POS chưa đồng bộ (FR-BH-05)
      const nhatKyChuaGui = await posDb.nhatKyPos
        .filter((n) => !n.daDongBo)
        .toArray();
      if (nhatKyChuaGui.length > 0) {
        try {
          await posApi.guiSuKienPos(
            nhatKyChuaGui.map(({ loai, hangHoaId, soLuong, nguoiThucHien, thoiGian, lyDo, mayId }) => ({
              loai,
              hangHoaId,
              soLuong,
              nguoiThucHien,
              thoiGian,
              lyDo,
              mayId,
            })),
          );
          await posDb.nhatKyPos.bulkDelete(nhatKyChuaGui.map((n) => n.id));
        } catch {
          // Giữ lại để thử ở chu kỳ sau
        }
      }

      await get().napHangDoiTuDexie();
      set({
        thongBaoDongBo:
          thanhCong > 0
            ? `Đã đồng bộ thành công ${thanhCong} hóa đơn offline lên máy chủ`
            : null,
      });
    } finally {
      set({ dangDongBoHangDoi: false });
    }

    return { thanhCong, loi };
  },

  xoaMucLoiKhoiHangDoi: async (uuid) => {
    await posDb.hangDoiHoaDon.delete(uuid);
    await get().napHangDoiTuDexie();
  },

  thuLaiMucLoi: async (uuid) => {
    await posDb.hangDoiHoaDon.update(uuid, {
      trangThai: 'CHO_GUI',
      lanThuTiepTheoLuc: 0,
    });
    await get().dayHangDoiOffline();
  },

  xoaThongBaoDongBo: () => set({ thongBaoDongBo: null }),
}));

