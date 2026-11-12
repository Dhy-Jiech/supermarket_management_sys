import Dexie, { type Table } from 'dexie';
import type {
  CauHinhPos,
  DonLuuTam,
  DonViPos,
  HangDoiHoaDon,
  KhuyenMaiPos,
  KiemKeNhapItem,
  MucVoucherPos,
  NhatKyPosItem,
  SanPhamPos,
} from '../types';

export interface TrangThaiDongBoMeta {
  khoa: string;
  giaTri: string;
}

/**
 * CSDL cục bộ Dexie (IndexedDB) trên máy POS (SRS Mục 4.5):
 * - sanPham, donVi: Danh mục & giá (chỉ mục theo maVach, tenKhongDau)
 * - khuyenMai, cauHinh, mucVoucher: Khuyến mãi & cấu hình đồng bộ từ server
 * - donLuuTam: Các đơn lưu tạm (>= 5 đơn, mặc định 20) & giỏ đang lập
 * - hangDoiHoaDon: Hóa đơn chờ đồng bộ khi mất mạng
 * - kiemKeNhap: Dòng đếm kiểm kê lưu tạm
 * - nhatKyPos: Sự kiện XOA_MON, HUY_DON_LUU_TAM, IN_LAI
 */
export class PosDatabase extends Dexie {
  sanPham!: Table<SanPhamPos, string>;
  donVi!: Table<DonViPos, string>;
  khuyenMai!: Table<KhuyenMaiPos, string>;
  cauHinh!: Table<CauHinhPos, string>;
  mucVoucher!: Table<MucVoucherPos, string>;
  donLuuTam!: Table<DonLuuTam, string>;
  hangDoiHoaDon!: Table<HangDoiHoaDon, string>;
  kiemKeNhap!: Table<KiemKeNhapItem, string>;
  nhatKyPos!: Table<NhatKyPosItem, string>;
  metaDongBo!: Table<TrangThaiDongBoMeta, string>;

  constructor(tenDb = 'sieuthi_mini_pos_db') {
    super(tenDb);
    this.version(1).stores({
      sanPham: 'id, maHang, maVach, tenKhongDau, trangThai',
      donVi: 'id, hangHoaId, maVach, laCoSo',
      khuyenMai: 'id, maKm, hangHoaId, loai, trangThai',
      cauHinh: 'tenThamSo, nhom',
      mucVoucher: 'id, maMuc, kichHoat',
      donLuuTam: 'id, taoLuc, capNhatLuc',
      hangDoiHoaDon: 'uuid, trangThai, taoLuc, lanThuTiepTheoLuc',
      kiemKeNhap: 'id, phieuKiemKeId, daDongBo',
      nhatKyPos: 'id, daDongBo, thoiGian',
      metaDongBo: 'khoa',
    });
  }
}

export const posDb = new PosDatabase();
