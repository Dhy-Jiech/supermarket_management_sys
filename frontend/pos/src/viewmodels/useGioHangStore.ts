import { create } from 'zustand';
import {
  tinhTienHoaDon,
  type GiamGiaTayInput,
  type TinhTienHoaDonKetQua,
} from '@sieuthi/shared';
import { posDb } from '../models/db/posDexie';
import {
  danhMucPosRepo,
  type KetQuaTraMaVach,
} from '../models/repositories/danhMucKhoRepository';
import { thietBiPos } from '../models/devices/thietBi';
import { LoiApiPos } from '../models/services/apiClient';
import { posApi } from '../models/services/posApi';
import type {
  DonLuuTam,
  DongGioHang,
  DonViPos,
  DuLieuInHoaDon,
  GiuDiemDangChon,
  HangDoiHoaDon,
  LoaiHangPos,
  PhuongThucThanhToan,
  SanPhamPos,
  TaoHoaDonPayload,
  ThanhToanItemPayload,
  ThongTinKhachPos,
} from '../models/types';
import { boDauTiengViet, taoMaHoaDonTam, taoUuidV7 } from '../models/utils/chuanHoa';
import { useDongBoStore } from './useDongBoStore';

let timerLuuDexie: ReturnType<typeof setTimeout> | null = null;

function taoDonMoiTrong(chiSo: number): DonLuuTam {
  const now = new Date().toISOString();
  return {
    id: taoUuidV7(),
    tenDon: `Đơn #${chiSo}`,
    taoLuc: now,
    capNhatLuc: now,
    dong: [],
    khachHang: null,
    giuDiem: null,
    giamTayHoaDon: null,
    xTokenDuyet: null,
  };
}

export function tinhToanKetQuaDon(don: DonLuuTam | undefined): TinhTienHoaDonKetQua {
  if (!don || don.dong.length === 0) {
    return {
      dongHangList: [],
      tongThanhTienGoc: 0,
      tongGiamKhuyenMaiDong: 0,
      tongGiamTayDong: 0,
      tongGiamHoaDon: 0,
      tongGiamTayHoaDon: 0,
      tienGiamVoucher: 0,
      tongTienGiam: 0,
      soTienPhaiTra: 0,
    };
  }

  const tongGocTam = don.dong.reduce((acc, d) => acc + Math.round(d.soLuong * d.donGia), 0);

  return tinhTienHoaDon({
    dongHangList: don.dong.map((d) => {
      const kmTuRepo = danhMucPosRepo.layKhuyenMaiCuaHang(d.hangHoaId);
      const kmMap = new Map<string, (typeof kmTuRepo)[number]>();
      for (const km of [...(d.khuyenMaiList || []), ...kmTuRepo]) {
        kmMap.set(km.id, km);
      }
      return {
        dongId: d.dongId,
        hangHoaId: d.hangHoaId,
        tenHang: d.tenHang,
        donViId: d.donViId,
        soLuong: d.soLuong,
        giaBan: d.donGia,
        khuyenMaiList: Array.from(kmMap.values()),
        giamTay: d.giamTay,
        choPhepDuoiGiaVon: d.choPhepDuoiGiaVon,
      };
    }),
    giamTayHoaDon: don.giamTayHoaDon ?? undefined,
    khuyenMaiHoaDon: danhMucPosRepo.layKhuyenMaiHoaDon(tongGocTam),
    voucher: don.giuDiem
      ? {
          mucVoucherId: don.giuDiem.mucVoucherId,
          soTienGiam: don.giuDiem.soTienGiam,
        }
      : undefined,
  });
}

function kiemTraDuTonChoGioHang(
  hangHoaId: string,
  tenHang: string,
  donViCoSo: string,
  loaiHang: LoaiHangPos | string | undefined,
  tongCoSoMoi: number,
  tonFallback?: number | null,
): string | null {
  if (loaiHang === 'DICH_VU') return null;
  const tonTuRepo = danhMucPosRepo.layTonKhaDungCoSo(hangHoaId);
  const ton =
    tonTuRepo !== null
      ? tonTuRepo
      : typeof tonFallback === 'number' && Number.isFinite(tonFallback)
        ? tonFallback
        : null;
  if (ton === null) return null;
  if (ton <= 0) {
    return `Sản phẩm "${tenHang}" đã hết hàng`;
  }
  const slChuan = Number(tongCoSoMoi.toFixed(3));
  const tonChuan = Number(ton.toFixed(3));
  if (slChuan > tonChuan) {
    return `Không đủ tồn kho cho "${tenHang}" (tối đa còn ${tonChuan} ${donViCoSo || 'đv'})`;
  }
  return null;
}

interface GioHangState {
  danhSachDon: DonLuuTam[];
  donDangChonId: string;
  dongDangChonId: string | null;
  billGanNhat: DuLieuInHoaDon | null;
  hoaDonIdGanNhat: string | null;
  thongBaoTrangThai: string | null;
  loiNghiepVu: string | null;
  thoiDiemThongBao: number;
  dangThanhToan: boolean;

  khoiPhucDonLuuTam: () => Promise<void>;
  chonDon: (donId: string) => void;
  taoDonLuuTamMoi: () => void;
  chuyenDonLuuTamTiepTheo: () => void;
  huyDonHienTai: (nguoiThucHien: string, mayId: string, laOffline: boolean) => Promise<void>;

  themHangTuKetQuaTraCuu: (kq: KetQuaTraMaVach, soLuong?: number) => boolean;
  quetHoacNhapMaVach: (
    maVach: string,
    laOffline?: boolean,
  ) => {
    thanhCong: boolean;
    daChanNgungBan?: boolean;
    thongDiep?: string;
    tenSanPham?: string;
    giaBan?: number;
    tenDonVi?: string;
  } & Promise<{
    thanhCong: boolean;
    daChanNgungBan?: boolean;
    thongDiep?: string;
    tenSanPham?: string;
    giaBan?: number;
    tenDonVi?: string;
  }>;
  capNhatSoLuongDong: (dongId: string, soLuongMoi: number) => void;
  docCanChoDong: (dongId: string) => Promise<void>;
  doiDonViDong: (dongId: string, donViId: string) => void;
  xoaDong: (
    dongId: string,
    nguoiThucHien: string,
    mayId: string,
    laOffline: boolean,
  ) => Promise<void>;
  chonDong: (dongId: string | null) => void;

  apDungGiamGiaTay: (
    phamVi: 'DONG' | 'HOA_DON',
    loai: 'PHAN_TRAM' | 'SO_TIEN',
    giaTri: number,
    lyDo: string,
    xTokenDuyet?: string | null,
  ) => void;
  goGiamGiaTay: (phamVi: 'DONG' | 'HOA_DON') => void;

  ganKhachHangTheoSdt: (
    soDienThoai: string,
    laOffline: boolean,
  ) => Promise<{ timThay: boolean; thongDiep: string }>;
  dangKyVaGanKhachHang: (
    soDienThoai: string,
    hoTen: string,
    laOffline: boolean,
  ) => Promise<boolean>;
  goKhachHang: (laOffline: boolean) => Promise<void>;

  chonVoucherGiuDiem: (
    mucVoucherId: string,
    laOffline: boolean,
  ) => Promise<boolean>;
  huyVoucherGiuDiem: (laOffline: boolean) => Promise<void>;

  kiemTraTruocMoThanhToan: (params: {
    caId?: string | null;
    mayId: string;
    laOffline: boolean;
    phuongThuc?: PhuongThucThanhToan;
  }) => Promise<boolean>;

  thanhToanHoaDon: (params: {
    caId: string;
    mayId: string;
    tenNhanVien: string;
    laOffline: boolean;
    thanhToan: Array<{
      phuongThuc: PhuongThucThanhToan;
      soTien: number;
      qrId?: string;
      tienKhachDua?: number;
    }>;
    hoaDonDaLuu?: { id: string; maHd: string } | null;
  }) => Promise<{ thanhCong: boolean; duLieuIn?: DuLieuInHoaDon; thongDiep?: string }>;

  inLaiBillGanNhat: (nguoiThucHien: string, mayId: string, laOffline: boolean) => Promise<void>;
  lamMoiKhuyenMaiGioHang: () => void;
  xoaThongBao: () => void;
}

function lenLichLuuDexie(danhSachDon: DonLuuTam[], donDangChonId: string) {
  if (timerLuuDexie) clearTimeout(timerLuuDexie);
  timerLuuDexie = setTimeout(() => {
    void (async () => {
      await posDb.donLuuTam.clear();
      await posDb.donLuuTam.bulkPut(danhSachDon);
      await posDb.metaDongBo.put({ khoa: 'donDangChonId', giaTri: donDangChonId });
    })();
  }, 300);
}

function dongBoManHinhKhach(don: DonLuuTam | undefined, trangThai: 'DANG_BAN' | 'DA_THANH_TOAN' = 'DANG_BAN') {
  const kq = tinhToanKetQuaDon(don);
  void thietBiPos.capNhat({
    tenDon: don?.tenDon || 'Đơn mới',
    dongHang: (don?.dong || []).map((d, idx) => ({
      tenHang: d.tenHang,
      soLuong: d.soLuong,
      thanhTien: kq.dongHangList[idx]?.thanhTienThucTe ?? Math.round(d.soLuong * d.donGia),
    })),
    tongCong: kq.soTienPhaiTra,
    trangThai,
  });
}

const donMacDinhBanDau = taoDonMoiTrong(1);

export const useGioHangStore = create<GioHangState>((set, get) => ({
  danhSachDon: [donMacDinhBanDau],
  donDangChonId: donMacDinhBanDau.id,
  dongDangChonId: null,
  billGanNhat: null,
  hoaDonIdGanNhat: null,
  thongBaoTrangThai: null,
  loiNghiepVu: null,
  thoiDiemThongBao: 0,
  dangThanhToan: false,

  khoiPhucDonLuuTam: async () => {
    const [cacDon, metaChon] = await Promise.all([
      posDb.donLuuTam.orderBy('taoLuc').toArray(),
      posDb.metaDongBo.get('donDangChonId'),
    ]);

    if (cacDon.length > 0) {
      const chonId =
        metaChon && cacDon.some((d) => d.id === metaChon.giaTri)
          ? metaChon.giaTri
          : cacDon[0].id;
      set({ danhSachDon: cacDon, donDangChonId: chonId });
      dongBoManHinhKhach(cacDon.find((d) => d.id === chonId));
    }
  },

  chonDon: (donId) => {
    set({ donDangChonId: donId, dongDangChonId: null, loiNghiepVu: null });
    const don = get().danhSachDon.find((d) => d.id === donId);
    dongBoManHinhKhach(don);
    lenLichLuuDexie(get().danhSachDon, donId);
  },

  taoDonLuuTamMoi: () => {
    const gioiHan = danhMucPosRepo.layCauHinhSo('pos.so_don_luu_tam_toi_da', 20);
    const danhSach = get().danhSachDon;
    if (danhSach.length >= gioiHan) {
      set({
        loiNghiepVu: `Đã đạt giới hạn tối đa ${gioiHan} đơn lưu tạm (pos.so_don_luu_tam_toi_da)`,
        thoiDiemThongBao: Date.now(),
      });
      return;
    }

    const donMoi = taoDonMoiTrong(danhSach.length + 1);
    const moi = [...danhSach, donMoi];
    set({
      danhSachDon: moi,
      donDangChonId: donMoi.id,
      dongDangChonId: null,
      thongBaoTrangThai: `Đã mở ${donMoi.tenDon}`,
      loiNghiepVu: null,
      thoiDiemThongBao: Date.now(),
    });
    dongBoManHinhKhach(donMoi);
    lenLichLuuDexie(moi, donMoi.id);
  },

  chuyenDonLuuTamTiepTheo: () => {
    const { danhSachDon, donDangChonId } = get();
    if (danhSachDon.length <= 1) {
      get().taoDonLuuTamMoi();
      return;
    }
    const idx = danhSachDon.findIndex((d) => d.id === donDangChonId);
    const next = danhSachDon[(idx + 1) % danhSachDon.length];
    get().chonDon(next.id);
  },

  huyDonHienTai: async (nguoiThucHien, mayId, laOffline) => {
    const { danhSachDon, donDangChonId } = get();
    const don = danhSachDon.find((d) => d.id === donDangChonId);
    if (!don) return;

    // Nếu đơn đang giữ điểm voucher thì hoàn điểm ngay (FR-KH-07)
    if (don.giuDiem && !laOffline) {
      await posApi.huyGiuDiem(don.giuDiem.giuDiemId).catch(() => undefined);
    }

    if (don.dong.length > 0) {
      const sk = {
        id: taoUuidV7(),
        loai: 'HUY_DON_LUU_TAM' as const,
        nguoiThucHien,
        thoiGian: new Date().toISOString(),
        lyDo: `Hủy ${don.tenDon}`,
        mayId,
        daDongBo: false,
      };
      if (!laOffline) {
        await posApi
          .guiSuKienPos([
            {
              loai: sk.loai,
              nguoiThucHien: sk.nguoiThucHien,
              thoiGian: sk.thoiGian,
              lyDo: sk.lyDo,
              mayId: sk.mayId,
            },
          ])
          .catch(async () => {
            await posDb.nhatKyPos.put(sk);
          });
      } else {
        await posDb.nhatKyPos.put(sk);
      }
    }

    let conLai = danhSachDon.filter((d) => d.id !== donDangChonId);
    if (conLai.length === 0) {
      conLai = [taoDonMoiTrong(1)];
    }
    const chonMoi = conLai[0];
    set({
      danhSachDon: conLai,
      donDangChonId: chonMoi.id,
      dongDangChonId: null,
      thongBaoTrangThai: `Đã hủy ${don.tenDon}`,
      loiNghiepVu: null,
      thoiDiemThongBao: Date.now(),
    });
    dongBoManHinhKhach(chonMoi);
    lenLichLuuDexie(conLai, chonMoi.id);
  },

  themHangTuKetQuaTraCuu: (kq, soLuongThem = 1) => {
    const lyDoNgung = danhMucPosRepo.kiemTraNgungBan(kq.sanPham);
    if (lyDoNgung) {
      set({ loiNghiepVu: lyDoNgung, thoiDiemThongBao: Date.now() });
      return false;
    }

    if (soLuongThem <= 0) {
      set({
        loiNghiepVu: 'Số lượng thêm vào giỏ phải lớn hơn 0',
        thoiDiemThongBao: Date.now(),
      });
      return false;
    }

    const { danhSachDon, donDangChonId } = get();
    const idxDon = danhSachDon.findIndex((d) => d.id === donDangChonId);
    if (idxDon === -1) return false;

    const don = danhSachDon[idxDon];

    // Lớp 1: Kiểm tra tổng số lượng theo đơn vị cơ sở (gộp tất cả ĐVT của cùng hàng hóa trong giỏ)
    const tongCoSoTrongGio = don.dong
      .filter((x) => x.hangHoaId === kq.sanPham.id)
      .reduce((acc, x) => acc + x.soLuong * x.heSoQuyDoi, 0);
    const tongCoSoSauThem = tongCoSoTrongGio + soLuongThem * kq.donVi.heSoQuyDoi;
    const loiTon = kiemTraDuTonChoGioHang(
      kq.sanPham.id,
      kq.sanPham.tenHang,
      kq.sanPham.donViCoSo,
      kq.sanPham.loaiHang,
      tongCoSoSauThem,
      kq.sanPham.tonKhaDung,
    );
    if (loiTon) {
      set({ loiNghiepVu: loiTon, thoiDiemThongBao: Date.now() });
      return false;
    }

    const idxDong = don.dong.findIndex(
      (x) => x.hangHoaId === kq.sanPham.id && x.donViId === kq.donVi.id,
    );

    let dongMoiList: DongGioHang[];
    let dongChonId: string;

    if (idxDong >= 0) {
      const dongCu = don.dong[idxDong];
      dongChonId = dongCu.dongId;
      const slMoi = Number((dongCu.soLuong + soLuongThem).toFixed(3));
      dongMoiList = don.dong.map((item, i) =>
        i === idxDong ? { ...item, soLuong: slMoi } : item,
      );
    } else {
      dongChonId = taoUuidV7();
      const dongMoi: DongGioHang = {
        dongId: dongChonId,
        hangHoaId: kq.sanPham.id,
        maHang: kq.sanPham.maHang,
        tenHang: kq.sanPham.tenHang,
        loaiHang: kq.sanPham.loaiHang,
        donViId: kq.donVi.id,
        tenDonVi: kq.donVi.tenDV,
        heSoQuyDoi: kq.donVi.heSoQuyDoi,
        soLuong: Number(soLuongThem.toFixed(3)),
        donGia: kq.donVi.giaBan,
        khuyenMaiList: kq.khuyenMaiList,
      };
      dongMoiList = [...don.dong, dongMoi];
    }

    const donCapNhat: DonLuuTam = {
      ...don,
      dong: dongMoiList,
      capNhatLuc: new Date().toISOString(),
    };
    const moi = danhSachDon.map((d, i) => (i === idxDon ? donCapNhat : d));

    set({
      danhSachDon: moi,
      dongDangChonId: dongChonId,
      loiNghiepVu: null,
    });
    dongBoManHinhKhach(donCapNhat);
    lenLichLuuDexie(moi, donDangChonId);
    return true;
  },

  quetHoacNhapMaVach: (maVach, laOfflineParam) => {
    const ma = (maVach || '').trim();
    if (!ma) {
      const msg = 'Mã vạch không được để trống';
      set({ loiNghiepVu: msg, thoiDiemThongBao: Date.now() });
      const res = { thanhCong: false as const, thongDiep: msg };
      return Object.assign(Promise.resolve(res), res);
    }

    // 1. Tra cứu siêu tốc trong RAM cache của Dexie (NFR-01 < 0.3s)
    const kq = danhMucPosRepo.traCuuTheoMaVach(ma);
    if (kq) {
      const lyDoNgung = danhMucPosRepo.kiemTraNgungBan(kq.sanPham);
      if (lyDoNgung) {
        set({ loiNghiepVu: lyDoNgung, thoiDiemThongBao: Date.now() });
        const res = {
          thanhCong: false as const,
          daChanNgungBan: true as const,
          thongDiep: lyDoNgung,
        };
        return Object.assign(Promise.resolve(res), res);
      }

      const daThem = get().themHangTuKetQuaTraCuu(kq, 1);
      if (!daThem) {
        const msg = get().loiNghiepVu || `Sản phẩm "${kq.sanPham.tenHang}" không đủ tồn kho`;
        const res = {
          thanhCong: false as const,
          thongDiep: msg,
        };
        return Object.assign(Promise.resolve(res), res);
      }

      const res = {
        thanhCong: true as const,
        tenSanPham: kq.sanPham.tenHang,
        giaBan: kq.donVi.giaBan,
        tenDonVi: kq.donVi.tenDV,
      };
      return Object.assign(Promise.resolve(res), res);
    }

    // 2. Nếu không thấy trong Dexie RAM, kiểm tra trạng thái mạng
    const laOffline = laOfflineParam ?? useDongBoStore.getState().laOffline;
    if (laOffline) {
      const msg = `Không tìm thấy sản phẩm với mã "${ma}" (đang ngoại tuyến)`;
      set({ loiNghiepVu: msg, thoiDiemThongBao: Date.now() });
      const res = { thanhCong: false as const, thongDiep: msg };
      return Object.assign(Promise.resolve(res), res);
    }

    // 3. Máy đang trực tuyến -> Gọi online fallback tới posApi.quetMaVach (chỉ nhận hàng nội bộ của cửa hàng)
    const onlinePromise = (async () => {
      try {
        const data = await posApi.quetMaVach(ma);
        const laHangNoiBo =
          Boolean(data && (data.hangHoaId || data.maHang)) &&
          (!data.nguonTraCuu || data.nguonTraCuu === 'NOI_BO') &&
          !String(data.maHang || '').startsWith('EXT-');

        if (laHangNoiBo && data) {
          const spId = data.hangHoaId || taoUuidV7();
          const dvId = data.donViId || taoUuidV7();
          const heSo = Number(data.heSoQuyDoi || 1);
          const tonCoSoOnline =
            typeof data.tongTon === 'number'
              ? Number((data.tongTon * heSo).toFixed(3))
              : undefined;
          const biNgungBan =
            data.choPhepBan === false ||
            data.trangThai === 'NGUNG_BAN' ||
            data.trangThaiSanPham === 'NGUNG_BAN' ||
            data.trangThaiNhom === 'NGUNG_BAN';

          const spMoi: SanPhamPos = {
            id: spId,
            maHang: data.maHang,
            tenHang: data.tenHang,
            tenKhongDau: boDauTiengViet(data.tenHang),
            maVach: data.maVach || ma,
            hinhAnh: data.hinhAnh ?? null,
            loaiHang: (data.loaiHang as LoaiHangPos) || 'THUONG',
            donViCoSo: data.donViCoSo || data.tenDonVi || 'Cái',
            nhomHangId: data.nhomHangId || '',
            maNhom: data.maNhom || '',
            tenNhom: data.tenNhom || '',
            hinhAnhMacDinhNhom: data.hinhAnhMacDinhNhom ?? null,
            trangThai: biNgungBan ? 'NGUNG_BAN' : 'DANG_BAN',
            trangThaiSanPham: data.trangThaiSanPham || data.trangThai || 'DANG_BAN',
            trangThaiNhom: data.trangThaiNhom || 'DANG_BAN',
            daXoa: biNgungBan,
            daXoaMem: false,
            giaCombo: null,
            tonKhaDung: tonCoSoOnline,
            capNhatLuc: new Date().toISOString(),
          };

          const dvMoi: DonViPos = {
            id: dvId,
            hangHoaId: spId,
            maDV: data.maHang,
            tenDV: data.tenDonVi || data.donViCoSo || 'Cái',
            heSoQuyDoi: heSo,
            maVach: data.maVach || ma,
            giaBan: Number(data.giaBan || 0),
            laCoSo: data.laCoSo ?? true,
            capNhatLuc: new Date().toISOString(),
          };

          // Lưu vào Dexie và nạp lại RAM cache
          await posDb.sanPham.put(spMoi);
          await posDb.donVi.put(dvMoi);
          await danhMucPosRepo.napChiMucRam();

          if (biNgungBan) {
            const msg =
              data.lyDoNgungBan ||
              danhMucPosRepo.kiemTraNgungBan(spMoi) ||
              `Sản phẩm "${data.tenHang}" hoặc danh mục của sản phẩm đã ngừng bán`;
            set({ loiNghiepVu: msg, thoiDiemThongBao: Date.now() });
            return {
              thanhCong: false as const,
              daChanNgungBan: true as const,
              thongDiep: msg,
            };
          }

          const kqOnline: KetQuaTraMaVach = {
            sanPham: spMoi,
            donVi: dvMoi,
            khuyenMaiList: danhMucPosRepo.layKhuyenMaiCuaHang(spId, spMoi.nhomHangId),
          };
          const daThem = get().themHangTuKetQuaTraCuu(kqOnline, 1);
          if (!daThem) {
            const msg = get().loiNghiepVu || `Sản phẩm "${spMoi.tenHang}" không đủ tồn kho`;
            return {
              thanhCong: false as const,
              thongDiep: msg,
            };
          }

          return {
            thanhCong: true as const,
            tenSanPham: spMoi.tenHang,
            giaBan: dvMoi.giaBan,
            tenDonVi: dvMoi.tenDV,
          };
        }

        const msg = `Không tìm thấy sản phẩm với mã "${ma}"`;
        set({ loiNghiepVu: msg, thoiDiemThongBao: Date.now() });
        return { thanhCong: false as const, thongDiep: msg };
      } catch (err: any) {
        const msg =
          err?.thongDiep || `Không tìm thấy sản phẩm với mã "${ma}"`;
        set({ loiNghiepVu: msg, thoiDiemThongBao: Date.now() });
        return { thanhCong: false as const, thongDiep: msg };
      }
    })();

    return Object.assign(onlinePromise, {
      thanhCong: false,
      thongDiep: `Đang tra cứu trực tuyến mã "${ma}"...`,
    });
  },

  capNhatSoLuongDong: (dongId, soLuongMoi) => {
    if (soLuongMoi <= 0) return;
    const { danhSachDon, donDangChonId } = get();
    const don = danhSachDon.find((d) => d.id === donDangChonId);
    const dongMucTieu = don?.dong.find((x) => x.dongId === dongId);
    if (!don || !dongMucTieu) return;

    const slChuan = Number(soLuongMoi.toFixed(3));
    if (slChuan > dongMucTieu.soLuong) {
      const sp = danhMucPosRepo.laySanPhamTheoId(dongMucTieu.hangHoaId);
      const tongCoSoKhac = don.dong
        .filter((x) => x.hangHoaId === dongMucTieu.hangHoaId && x.dongId !== dongId)
        .reduce((acc, x) => acc + x.soLuong * x.heSoQuyDoi, 0);
      const tongCoSoMoi = tongCoSoKhac + slChuan * dongMucTieu.heSoQuyDoi;
      const loiTon = kiemTraDuTonChoGioHang(
        dongMucTieu.hangHoaId,
        dongMucTieu.tenHang,
        sp?.donViCoSo || dongMucTieu.tenDonVi,
        dongMucTieu.loaiHang,
        tongCoSoMoi,
        sp?.tonKhaDung,
      );
      if (loiTon) {
        set({ loiNghiepVu: loiTon, thoiDiemThongBao: Date.now() });
        return;
      }
    }

    const moi = danhSachDon.map((d) =>
      d.id !== donDangChonId
        ? d
        : {
            ...d,
            capNhatLuc: new Date().toISOString(),
            dong: d.dong.map((item) =>
              item.dongId === dongId ? { ...item, soLuong: slChuan } : item,
            ),
          },
    );
    set({ danhSachDon: moi, loiNghiepVu: null });
    dongBoManHinhKhach(moi.find((d) => d.id === donDangChonId));
    lenLichLuuDexie(moi, donDangChonId);
  },

  docCanChoDong: async (dongId) => {
    try {
      const khoiLuong = await thietBiPos.docKhoiLuongOnDinh();
      get().capNhatSoLuongDong(dongId, khoiLuong);
      if (!get().loiNghiepVu) {
        set({
          thongBaoTrangThai: `Đã nhận khối lượng từ cân: ${khoiLuong} kg`,
          thoiDiemThongBao: Date.now(),
        });
      }
    } catch (err) {
      set({
        loiNghiepVu:
          err instanceof Error ? err.message : 'Không đọc được số liệu từ cân điện tử',
        thoiDiemThongBao: Date.now(),
      });
    }
  },

  doiDonViDong: (dongId, donViId) => {
    const { danhSachDon, donDangChonId } = get();
    const don = danhSachDon.find((d) => d.id === donDangChonId);
    const dongMucTieu = don?.dong.find((x) => x.dongId === dongId);
    if (!don || !dongMucTieu) return;

    const dvList = danhMucPosRepo.layDonViCuaHang(dongMucTieu.hangHoaId);
    const dv = dvList.find((x) => x.id === donViId);
    if (!dv) return;

    const sp = danhMucPosRepo.laySanPhamTheoId(dongMucTieu.hangHoaId);
    const tongCoSoKhac = don.dong
      .filter((x) => x.hangHoaId === dongMucTieu.hangHoaId && x.dongId !== dongId)
      .reduce((acc, x) => acc + x.soLuong * x.heSoQuyDoi, 0);
    const tongCoSoMoi = tongCoSoKhac + dongMucTieu.soLuong * dv.heSoQuyDoi;
    const loiTon = kiemTraDuTonChoGioHang(
      dongMucTieu.hangHoaId,
      dongMucTieu.tenHang,
      sp?.donViCoSo || dongMucTieu.tenDonVi,
      dongMucTieu.loaiHang,
      tongCoSoMoi,
      sp?.tonKhaDung,
    );
    if (loiTon) {
      set({ loiNghiepVu: loiTon, thoiDiemThongBao: Date.now() });
      return;
    }

    const moi = danhSachDon.map((d) => {
      if (d.id !== donDangChonId) return d;
      return {
        ...d,
        capNhatLuc: new Date().toISOString(),
        dong: d.dong.map((item) => {
          if (item.dongId !== dongId) return item;
          return {
            ...item,
            donViId: dv.id,
            tenDonVi: dv.tenDV,
            heSoQuyDoi: dv.heSoQuyDoi,
            donGia: dv.giaBan,
          };
        }),
      };
    });
    set({ danhSachDon: moi, loiNghiepVu: null });
    dongBoManHinhKhach(moi.find((d) => d.id === donDangChonId));
    lenLichLuuDexie(moi, donDangChonId);
  },

  xoaDong: async (dongId, nguoiThucHien, mayId, laOffline) => {
    const { danhSachDon, donDangChonId } = get();
    const don = danhSachDon.find((d) => d.id === donDangChonId);
    const dongXoa = don?.dong.find((x) => x.dongId === dongId);
    if (!don || !dongXoa) return;

    const sk = {
      id: taoUuidV7(),
      loai: 'XOA_MON' as const,
      hangHoaId: dongXoa.hangHoaId,
      soLuong: dongXoa.soLuong,
      nguoiThucHien,
      thoiGian: new Date().toISOString(),
      lyDo: `Xóa dòng ${dongXoa.tenHang}`,
      mayId,
      daDongBo: false,
    };

    if (!laOffline) {
      await posApi
        .guiSuKienPos([
          {
            loai: sk.loai,
            hangHoaId: sk.hangHoaId,
            soLuong: sk.soLuong,
            nguoiThucHien: sk.nguoiThucHien,
            thoiGian: sk.thoiGian,
            lyDo: sk.lyDo,
            mayId: sk.mayId,
          },
        ])
        .catch(async () => {
          await posDb.nhatKyPos.put(sk);
        });
    } else {
      await posDb.nhatKyPos.put(sk);
    }

    const moi = danhSachDon.map((d) =>
      d.id !== donDangChonId
        ? d
        : {
            ...d,
            capNhatLuc: new Date().toISOString(),
            dong: d.dong.filter((x) => x.dongId !== dongId),
          },
    );
    set({
      danhSachDon: moi,
      dongDangChonId: moi.find((d) => d.id === donDangChonId)?.dong[0]?.dongId ?? null,
    });
    dongBoManHinhKhach(moi.find((d) => d.id === donDangChonId));
    lenLichLuuDexie(moi, donDangChonId);
  },

  chonDong: (dongId) => set({ dongDangChonId: dongId }),

  apDungGiamGiaTay: (phamVi, loai, giaTri, lyDo, xTokenDuyet) => {
    const { danhSachDon, donDangChonId, dongDangChonId } = get();
    const don = danhSachDon.find((d) => d.id === donDangChonId);
    if (!don) return;

    const lyDoTrim = lyDo.trim();
    if (!lyDoTrim) {
      set({ loiNghiepVu: 'Bắt buộc nhập lý do giảm giá tay (FR-BH-03)' });
      return;
    }

    const moi = danhSachDon.map((d) => {
      if (d.id !== donDangChonId) return d;
      if (phamVi === 'DONG') {
        const targetId = dongDangChonId || d.dong[0]?.dongId;
        return {
          ...d,
          xTokenDuyet: xTokenDuyet || d.xTokenDuyet,
          dong: d.dong.map((item) =>
            item.dongId === targetId
              ? {
                  ...item,
                  giamTay: {
                    dongId: item.dongId,
                    loai,
                    giaTri: Math.round(giaTri),
                    lyDo: lyDoTrim,
                  },
                }
              : item,
          ),
        };
      }
      return {
        ...d,
        xTokenDuyet: xTokenDuyet || d.xTokenDuyet,
        giamTayHoaDon: {
          loai,
          giaTri: Math.round(giaTri),
          lyDo: lyDoTrim,
        },
      };
    });

    set({
      danhSachDon: moi,
      thongBaoTrangThai: 'Đã áp dụng giảm giá tay (sẽ ghi cảnh báo Quản lý theo CQ-02)',
      loiNghiepVu: null,
    });
    dongBoManHinhKhach(moi.find((d) => d.id === donDangChonId));
    lenLichLuuDexie(moi, donDangChonId);
  },

  goGiamGiaTay: (phamVi) => {
    const { danhSachDon, donDangChonId, dongDangChonId } = get();
    const moi = danhSachDon.map((d) => {
      if (d.id !== donDangChonId) return d;
      if (phamVi === 'DONG') {
        return {
          ...d,
          dong: d.dong.map((item) =>
            item.dongId === dongDangChonId ? { ...item, giamTay: undefined } : item,
          ),
        };
      }
      return { ...d, giamTayHoaDon: null };
    });
    set({ danhSachDon: moi });
    dongBoManHinhKhach(moi.find((d) => d.id === donDangChonId));
    lenLichLuuDexie(moi, donDangChonId);
  },

  ganKhachHangTheoSdt: async (soDienThoai, laOffline) => {
    const sdt = soDienThoai.replace(/[\s.\-()]/g, '');
    if (laOffline) {
      // Offline: ghi tạm số điện thoại vào đơn để tích điểm khi đồng bộ (SRS 4.5 điểm 2 & FR-KH-13)
      const khTam: ThongTinKhachPos = {
        soDienThoai: sdt,
        hoTen: null,
        diemHienCo: 0,
        duDiemDoiVoucher: false,
        thongBao: 'Chế độ Offline: Điểm sẽ được cộng khi đồng bộ lên máy chủ',
        cacMucDoiDuoc: [],
      };
      const moi = get().danhSachDon.map((d) =>
        d.id === get().donDangChonId ? { ...d, khachHang: khTam, giuDiem: null } : d,
      );
      set({ danhSachDon: moi, loiNghiepVu: null });
      lenLichLuuDexie(moi, get().donDangChonId);
      return { timThay: true, thongDiep: khTam.thongBao || '' };
    }

    try {
      const kq = await posApi.traCuuKhachTheoSdt(sdt);
      const kh: ThongTinKhachPos = {
        ...kq,
        soDienThoai: sdt,
      };
      const moi = get().danhSachDon.map((d) =>
        d.id === get().donDangChonId ? { ...d, khachHang: kh } : d,
      );
      set({
        danhSachDon: moi,
        thongBaoTrangThai: kh.duDiemDoiVoucher
          ? `Khách ${kh.hoTen || sdt}: ${kh.thongBao || 'Khách đủ điểm đổi voucher'}`
          : `Đã gắn khách hàng ${kh.hoTen || sdt} (${kh.diemHienCo} điểm)`,
        loiNghiepVu: null,
      });
      lenLichLuuDexie(moi, get().donDangChonId);
      return { timThay: true, thongDiep: kh.thongBao || '' };
    } catch (err) {
      if (err instanceof LoiApiPos && err.status === 404) {
        return {
          timThay: false,
          thongDiep: 'Chưa có khách hàng với SĐT này. Có thể đăng ký nhanh ngay tại quầy.',
        };
      }
      const msg = err instanceof LoiApiPos ? err.thongDiep : 'Lỗi tra cứu khách hàng';
      set({ loiNghiepVu: msg });
      return { timThay: false, thongDiep: msg };
    }
  },

  dangKyVaGanKhachHang: async (soDienThoai, hoTen, laOffline) => {
    const sdt = soDienThoai.replace(/[\s.\-()]/g, '');
    if (laOffline) {
      const khTam: ThongTinKhachPos = {
        soDienThoai: sdt,
        hoTen: hoTen.trim() || null,
        diemHienCo: 0,
        duDiemDoiVoucher: false,
        thongBao: 'Đăng ký tạm Offline (sẽ đồng bộ khi có mạng)',
        cacMucDoiDuoc: [],
      };
      const moi = get().danhSachDon.map((d) =>
        d.id === get().donDangChonId ? { ...d, khachHang: khTam, giuDiem: null } : d,
      );
      set({ danhSachDon: moi });
      lenLichLuuDexie(moi, get().donDangChonId);
      return true;
    }

    try {
      const kq = await posApi.dangKyKhachHang(sdt, hoTen.trim() || undefined);
      const kh: ThongTinKhachPos = {
        id: kq.id,
        maKh: kq.ma_kh,
        soDienThoai: kq.so_dien_thoai,
        hoTen: kq.ho_ten,
        diemHienCo: kq.diem_hien_co,
        duDiemDoiVoucher: false,
        cacMucDoiDuoc: [],
      };
      const moi = get().danhSachDon.map((d) =>
        d.id === get().donDangChonId ? { ...d, khachHang: kh } : d,
      );
      set({
        danhSachDon: moi,
        thongBaoTrangThai: `Đã đăng ký và gắn khách ${kh.hoTen || kh.soDienThoai}`,
        loiNghiepVu: null,
      });
      lenLichLuuDexie(moi, get().donDangChonId);
      return true;
    } catch (err) {
      set({
        loiNghiepVu:
          err instanceof LoiApiPos ? err.thongDiep : 'Không thể đăng ký khách hàng',
      });
      return false;
    }
  },

  goKhachHang: async (laOffline) => {
    const don = get().danhSachDon.find((d) => d.id === get().donDangChonId);
    if (don?.giuDiem && !laOffline) {
      await posApi.huyGiuDiem(don.giuDiem.giuDiemId).catch(() => undefined);
    }
    const moi = get().danhSachDon.map((d) =>
      d.id === get().donDangChonId ? { ...d, khachHang: null, giuDiem: null } : d,
    );
    set({ danhSachDon: moi });
    lenLichLuuDexie(moi, get().donDangChonId);
  },

  chonVoucherGiuDiem: async (mucVoucherId, laOffline) => {
    if (laOffline) {
      set({
        loiNghiepVu:
          'Chế độ Offline không được phép đổi điểm voucher (UR-KH-17 / FR-KH-13)',
      });
      return false;
    }

    const don = get().danhSachDon.find((d) => d.id === get().donDangChonId);
    if (!don?.khachHang?.id) {
      set({ loiNghiepVu: 'Cần gắn khách hàng thành viên trước khi đổi voucher' });
      return false;
    }

    try {
      // Nếu đơn đang giữ 1 voucher khác thì hủy trước (D16: tối đa 1 voucher/hóa đơn)
      if (don.giuDiem && don.giuDiem.mucVoucherId !== mucVoucherId) {
        await posApi.huyGiuDiem(don.giuDiem.giuDiemId);
      }

      const muc = don.khachHang.cacMucDoiDuoc.find((m) => m.id === mucVoucherId);
      if (!muc) {
        set({ loiNghiepVu: 'Mức voucher không hợp lệ hoặc khách chưa đủ điểm' });
        return false;
      }

      const giu = await posApi.giuDiemVoucher(don.khachHang.id, mucVoucherId, don.id);
      const giuMoi: GiuDiemDangChon = {
        giuDiemId: giu.id,
        mucVoucherId,
        maMuc: muc.maMuc,
        soDiemCan: muc.soDiemCan,
        soTienGiam: muc.soTienGiam,
        hetHan: giu.het_han,
      };

      const moi = get().danhSachDon.map((d) =>
        d.id !== don.id
          ? d
          : {
              ...d,
              giuDiem: giuMoi,
              khachHang: d.khachHang
                ? { ...d.khachHang, diemHienCo: giu.soDuDiemSauKhiGiu }
                : null,
            },
      );

      set({
        danhSachDon: moi,
        thongBaoTrangThai: `Đã giữ ${muc.soDiemCan} điểm đổi voucher ${muc.maMuc} (giảm ${muc.soTienGiam.toLocaleString('vi-VN')} đ)`,
        loiNghiepVu: null,
      });
      dongBoManHinhKhach(moi.find((d) => d.id === don.id));
      lenLichLuuDexie(moi, don.id);
      return true;
    } catch (err) {
      set({
        loiNghiepVu:
          err instanceof LoiApiPos ? err.thongDiep : 'Không thể giữ điểm đổi voucher',
      });
      return false;
    }
  },

  huyVoucherGiuDiem: async (laOffline) => {
    const don = get().danhSachDon.find((d) => d.id === get().donDangChonId);
    if (!don?.giuDiem) return;
    if (!laOffline) {
      await posApi.huyGiuDiem(don.giuDiem.giuDiemId).catch(() => undefined);
    }
    const hoanDiem = don.giuDiem.soDiemCan;
    const moi = get().danhSachDon.map((d) =>
      d.id !== don.id
        ? d
        : {
            ...d,
            giuDiem: null,
            khachHang: d.khachHang
              ? { ...d.khachHang, diemHienCo: d.khachHang.diemHienCo + hoanDiem }
              : null,
          },
    );
    set({
      danhSachDon: moi,
      thongBaoTrangThai: `Đã gỡ voucher và hoàn lại ${hoanDiem} điểm`,
      thoiDiemThongBao: Date.now(),
    });
    dongBoManHinhKhach(moi.find((d) => d.id === don.id));
    lenLichLuuDexie(moi, don.id);
  },

  kiemTraTruocMoThanhToan: async ({ caId, mayId, laOffline, phuongThuc }) => {
    const { danhSachDon, donDangChonId } = get();
    const don = danhSachDon.find((d) => d.id === donDangChonId);
    if (!don || don.dong.length === 0) {
      set({
        loiNghiepVu: 'Giỏ hàng đang trống — không thể thanh toán',
        thoiDiemThongBao: Date.now(),
      });
      return false;
    }

    if (!caId) {
      set({
        loiNghiepVu: 'Quầy chưa mở ca làm việc — vui lòng mở ca trước khi thanh toán',
        thoiDiemThongBao: Date.now(),
      });
      return false;
    }

    if (laOffline && phuongThuc === 'CHUYEN_KHOAN') {
      set({
        loiNghiepVu: 'Không thể tạo mã QR SePay khi máy đang ngoại tuyến (Offline)',
        thoiDiemThongBao: Date.now(),
      });
      return false;
    }

    if (laOffline && don.giuDiem) {
      set({
        loiNghiepVu: 'Hóa đơn offline không được áp dụng voucher đổi điểm (UR-KH-17)',
        thoiDiemThongBao: Date.now(),
      });
      return false;
    }

    // Kiểm tra SL > 0, trạng thái ngừng bán và tổng tồn kho cơ sở trên từng sản phẩm trong giỏ
    const tongCoSoTheoSp = new Map<
      string,
      { tenHang: string; donViCoSo: string; loaiHang: LoaiHangPos; tongCoSo: number }
    >();
    for (const d of don.dong) {
      if (!Number.isFinite(d.soLuong) || d.soLuong <= 0) {
        set({
          loiNghiepVu: `Số lượng của "${d.tenHang}" phải lớn hơn 0`,
          thoiDiemThongBao: Date.now(),
        });
        return false;
      }
      const sp = danhMucPosRepo.laySanPhamTheoId(d.hangHoaId);
      if (sp) {
        const lyDoNgung = danhMucPosRepo.kiemTraNgungBan(sp);
        if (lyDoNgung) {
          set({ loiNghiepVu: lyDoNgung, thoiDiemThongBao: Date.now() });
          return false;
        }
      }
      const prev = tongCoSoTheoSp.get(d.hangHoaId);
      tongCoSoTheoSp.set(d.hangHoaId, {
        tenHang: d.tenHang,
        donViCoSo: sp?.donViCoSo || d.tenDonVi,
        loaiHang: d.loaiHang,
        tongCoSo: (prev?.tongCoSo ?? 0) + d.soLuong * d.heSoQuyDoi,
      });
    }

    for (const [hangHoaId, info] of tongCoSoTheoSp.entries()) {
      const sp = danhMucPosRepo.laySanPhamTheoId(hangHoaId);
      const loiTon = kiemTraDuTonChoGioHang(
        hangHoaId,
        info.tenHang,
        info.donViCoSo,
        info.loaiHang,
        info.tongCoSo,
        sp?.tonKhaDung,
      );
      if (loiTon) {
        set({ loiNghiepVu: loiTon, thoiDiemThongBao: Date.now() });
        return false;
      }
    }

    // Lớp 2: Kiểm tra trực tiếp trên Backend trước khi mở thanh toán Tiền mặt / tạo QR SePay
    if (!laOffline) {
      const ketQuaTinh = tinhToanKetQuaDon(don);
      try {
        await posApi.kiemTraTruocThanhToan({
          caId,
          maMay: mayId,
          dong: don.dong.map((d, idx) => ({
            hangHoaId: d.hangHoaId,
            donViId: d.donViId,
            soLuong: d.soLuong,
            donGia: d.donGia,
            ...(ketQuaTinh.dongHangList[idx]?.khuyenMaiDuocChon?.id
              ? { khuyenMaiId: ketQuaTinh.dongHangList[idx].khuyenMaiDuocChon!.id }
              : {}),
          })),
          ...(ketQuaTinh.khuyenMaiHoaDonDuocChon?.id
            ? { khuyenMaiHoaDonId: ketQuaTinh.khuyenMaiHoaDonDuocChon.id }
            : {}),
        });
      } catch (err) {
        if (err instanceof LoiApiPos) {
          const chiTiet = err.chiTiet as
            | { tonKhoCapNhat?: Record<string, number>; danhSachLoi?: string[] }
            | undefined;
          if (chiTiet?.tonKhoCapNhat) {
            void danhMucPosRepo.capNhatTonKhaDungTam(chiTiet.tonKhoCapNhat);
          }
          const thongDiepChiTiet =
            Array.isArray(chiTiet?.danhSachLoi) && chiTiet.danhSachLoi.length > 0
              ? chiTiet.danhSachLoi.join(' | ')
              : err.thongDiep;
          set({
            loiNghiepVu: thongDiepChiTiet,
            thoiDiemThongBao: Date.now(),
          });
          return false;
        }
        if (phuongThuc === 'CHUYEN_KHOAN') {
          set({
            loiNghiepVu: 'Không thể kết nối máy chủ để kiểm tra tồn kho và tạo mã QR SePay',
            thoiDiemThongBao: Date.now(),
          });
          return false;
        }
      }
    }

    set({ loiNghiepVu: null });
    return true;
  },

  thanhToanHoaDon: async ({ caId, mayId, tenNhanVien, laOffline, thanhToan, hoaDonDaLuu }) => {
    const { danhSachDon, donDangChonId } = get();
    const don = danhSachDon.find((d) => d.id === donDangChonId);
    if (!don || don.dong.length === 0) {
      return { thanhCong: false, thongDiep: 'Giỏ hàng đang trống' };
    }

    if (laOffline && don.giuDiem) {
      return {
        thanhCong: false,
        thongDiep: 'Hóa đơn offline không được áp dụng voucher đổi điểm (UR-KH-17)',
      };
    }

    set({ dangThanhToan: true, loiNghiepVu: null });

    const ketQuaTinh = tinhToanKetQuaDon(don);
    const thoiGianBan = new Date().toISOString();
    const maHdTam = taoMaHoaDonTam(mayId);

    const giamTayList: GiamGiaTayInput[] = [];
    for (const d of don.dong) {
      if (d.giamTay) {
        giamTayList.push(d.giamTay);
      }
    }
    if (don.giamTayHoaDon) {
      giamTayList.push(don.giamTayHoaDon);
    }

    const thanhToanChuan: ThanhToanItemPayload[] = thanhToan.map((t) => ({
      phuongThuc: t.phuongThuc,
      soTien: Math.round(t.soTien),
      ...(t.qrId ? { qrId: t.qrId } : {}),
      ...(t.tienKhachDua !== undefined ? { tienKhachDua: Math.round(t.tienKhachDua) } : {}),
    }));

    const payload: TaoHoaDonPayload = {
      id: don.id,
      maMay: mayId,
      caId,
      thoiGian: thoiGianBan,
      laDongBoOffline: laOffline,
      ...(don.khachHang
        ? {
            khachHang: {
              soDienThoai: don.khachHang.soDienThoai,
              ...(don.khachHang.hoTen ? { hoTen: don.khachHang.hoTen } : {}),
            },
          }
        : {}),
      dong: don.dong.map((d, idx) => ({
        hangHoaId: d.hangHoaId,
        donViId: d.donViId,
        soLuong: d.soLuong,
        donGia: d.donGia,
        ...(ketQuaTinh.dongHangList[idx]?.khuyenMaiDuocChon?.id
          ? { khuyenMaiId: ketQuaTinh.dongHangList[idx].khuyenMaiDuocChon!.id }
          : {}),
      })),
      ...(giamTayList.length > 0 ? { giamTay: giamTayList } : {}),
      ...(ketQuaTinh.khuyenMaiHoaDonDuocChon?.id
        ? { khuyenMaiHoaDonId: ketQuaTinh.khuyenMaiHoaDonDuocChon.id }
        : {}),
      ...(don.giuDiem
        ? {
            mucVoucherId: don.giuDiem.mucVoucherId,
            giuDiemId: don.giuDiem.giuDiemId,
          }
        : {}),
      thanhToan: thanhToanChuan,
    };

    const taoDuLieuIn = (laBanOffline: boolean, tuServer?: Record<string, unknown>): DuLieuInHoaDon => {
      const duLieuInServer = tuServer?.duLieuIn as Record<string, unknown> | undefined;
      return {
        maHd: String(tuServer?.maHd || maHdTam),
        thoiGian: thoiGianBan,
        banInLai: false,
        laOffline: laBanOffline,
        tenNhanVien,
        tenKhachHang: don.khachHang?.hoTen || don.khachHang?.soDienThoai || null,
        dongHang: don.dong.map((d, idx) => ({
          tenHang: d.tenHang,
          tenDonVi: d.tenDonVi,
          soLuong: d.soLuong,
          donGia: d.donGia,
          thanhTien: ketQuaTinh.dongHangList[idx]?.thanhTienThucTe ?? Math.round(d.soLuong * d.donGia),
        })),
        tongTienHang: ketQuaTinh.tongThanhTienGoc,
        tienGiam: ketQuaTinh.tongTienGiam - ketQuaTinh.tienGiamVoucher,
        tienGiamVoucher: ketQuaTinh.tienGiamVoucher,
        soTienPhaiTra: ketQuaTinh.soTienPhaiTra,
        thanhToan: thanhToanChuan.map((tt) => ({
          ...tt,
          ...(tt.phuongThuc === 'TIEN_MAT' && tt.tienKhachDua !== undefined
            ? { tienThoiLai: Math.max(0, tt.tienKhachDua - tt.soTien) }
            : {}),
        })),
        thongTinDiem: (duLieuInServer?.thongTinDiem as DuLieuInHoaDon['thongTinDiem']) ?? null,
      };
    };

    const dayVaoHangDoiOffline = async (loiMang?: string) => {
      const mucHangDoi: HangDoiHoaDon = {
        uuid: don.id,
        maHdTam,
        payload: { ...payload, laDongBoOffline: true },
        xTokenDuyet: don.xTokenDuyet,
        soTienPhaiTra: ketQuaTinh.soTienPhaiTra,
        tenKhach: don.khachHang?.hoTen || don.khachHang?.soDienThoai || null,
        trangThai: 'CHO_GUI',
        soLanThu: 0,
        lanThuTiepTheoLuc: 0,
        loiCuoi: loiMang || null,
        taoLuc: thoiGianBan,
      };
      await posDb.hangDoiHoaDon.put(mucHangDoi);
      return taoDuLieuIn(true);
    };

    let duLieuInKetQua: DuLieuInHoaDon;
    let hoaDonIdServer: string | null = null;
    let laLuuOffline = laOffline;

    try {
      if (hoaDonDaLuu?.id) {
        // Hóa đơn đã được Backend tự động lưu ngay khi SePay Webhook xác nhận -> tránh tạo trùng 2 hóa đơn
        hoaDonIdServer = hoaDonDaLuu.id;
        duLieuInKetQua = taoDuLieuIn(false, { id: hoaDonDaLuu.id, maHd: hoaDonDaLuu.maHd });
      } else if (!laOffline) {
        const res = await posApi.chotHoaDon(payload, don.id, don.xTokenDuyet);
        hoaDonIdServer = String(res.id || don.id);
        duLieuInKetQua = taoDuLieuIn(false, res);
      } else {
        duLieuInKetQua = await dayVaoHangDoiOffline();
      }
    } catch (err) {
      // Nếu lỗi nghiệp vụ (4xx) -> báo ngay cho thu ngân xử lý, KHÔNG đẩy vào hàng đợi để tránh treo sai
      if (err instanceof LoiApiPos && err.status >= 400 && err.status < 500) {
        set({
          dangThanhToan: false,
          loiNghiepVu: `${err.maLoi}: ${err.thongDiep}`,
          thoiDiemThongBao: Date.now(),
        });
        return { thanhCong: false, thongDiep: err.thongDiep };
      }
      // Lỗi mạng/timeout -> chuyển sang lưu hàng đợi offline để không mất đơn (NFR-04, NFR-05)
      laLuuOffline = true;
      duLieuInKetQua = await dayVaoHangDoiOffline(
        err instanceof Error ? err.message : 'Mất kết nối máy chủ khi thanh toán',
      );
    }

    // Cập nhật giảm trừ tồn khả dụng cục bộ ngay lập tức sau khi chốt đơn thành công
    const tonCapNhat: Record<string, number> = {};
    for (const d of don.dong) {
      if (d.loaiHang === 'DICH_VU') continue;
      const tonHienTai =
        tonCapNhat[d.hangHoaId] ?? danhMucPosRepo.layTonKhaDungCoSo(d.hangHoaId);
      if (tonHienTai !== null) {
        tonCapNhat[d.hangHoaId] = Math.max(
          0,
          Number((tonHienTai - d.soLuong * d.heSoQuyDoi).toFixed(3)),
        );
      }
    }
    if (Object.keys(tonCapNhat).length > 0) {
      void danhMucPosRepo.capNhatTonKhaDungTam(tonCapNhat);
    }
    if (!laLuuOffline) {
      void useDongBoStore.getState().dongBoDanhMuc();
    }

    // In bill & mở két (lỗi in không chặn thanh toán - NFR-06)
    if (thanhToanChuan.some((t) => t.phuongThuc === 'TIEN_MAT')) {
      void thietBiPos.moKet();
    }
    const kqIn = await thietBiPos.inHoaDon(duLieuInKetQua);

    // Chuyển sang đơn mới trống
    let conLai = danhSachDon.filter((d) => d.id !== donDangChonId);
    if (conLai.length === 0) {
      conLai = [taoDonMoiTrong(1)];
    }
    const donTiepTheo = conLai[0];

    set({
      danhSachDon: conLai,
      donDangChonId: donTiepTheo.id,
      dongDangChonId: null,
      billGanNhat: duLieuInKetQua,
      hoaDonIdGanNhat: hoaDonIdServer,
      dangThanhToan: false,
      thongBaoTrangThai: laLuuOffline
        ? `Đã lưu hóa đơn ${duLieuInKetQua.maHd} vào hàng đợi Offline`
        : `Thanh toán thành công ${duLieuInKetQua.maHd}${!kqIn.thanhCong ? ' (Cảnh báo: lỗi máy in, bấm F7 để in lại)' : ''}`,
      loiNghiepVu: null,
      thoiDiemThongBao: Date.now(),
    });
    dongBoManHinhKhach(donTiepTheo, 'DA_THANH_TOAN');
    lenLichLuuDexie(conLai, donTiepTheo.id);

    return { thanhCong: true, duLieuIn: duLieuInKetQua };
  },

  inLaiBillGanNhat: async (nguoiThucHien, mayId, laOffline) => {
    const { billGanNhat, hoaDonIdGanNhat } = get();
    if (!billGanNhat) {
      set({
        loiNghiepVu: 'Chưa có hóa đơn nào vừa thanh toán để in lại (F7)',
        thoiDiemThongBao: Date.now(),
      });
      return;
    }

    const billInLai: DuLieuInHoaDon = { ...billGanNhat, banInLai: true };
    if (!laOffline && hoaDonIdGanNhat) {
      await posApi.inLaiHoaDon(hoaDonIdGanNhat).catch(() => undefined);
    } else {
      await posDb.nhatKyPos.put({
        id: taoUuidV7(),
        loai: 'IN_LAI',
        nguoiThucHien,
        thoiGian: new Date().toISOString(),
        lyDo: `In lại bill ${billGanNhat.maHd}`,
        mayId,
        daDongBo: false,
      });
    }

    await thietBiPos.inHoaDon(billInLai);
    set({
      thongBaoTrangThai: `Đã in lại bản sao hóa đơn ${billInLai.maHd}`,
      loiNghiepVu: null,
      thoiDiemThongBao: Date.now(),
    });
  },

  lamMoiKhuyenMaiGioHang: () => {
    const { danhSachDon, donDangChonId } = get();
    const capNhat = danhSachDon.map((don) => ({
      ...don,
      dong: don.dong.map((d) => ({
        ...d,
        khuyenMaiList: danhMucPosRepo.layKhuyenMaiCuaHang(d.hangHoaId),
      })),
    }));
    set({ danhSachDon: capNhat });
    lenLichLuuDexie(capNhat, donDangChonId);
  },

  xoaThongBao: () => set({ thongBaoTrangThai: null, loiNghiepVu: null }),
}));

