import type { KhuyenMaiApDung } from '@sieuthi/shared';
import { posDb, type PosDatabase } from '../db/posDexie';
import type {
  BanChupDanhMucPos,
  CauHinhPos,
  DonViPos,
  MucVoucherPos,
  SanPhamPos,
} from '../types';
import { boDauTiengViet } from '../utils/chuanHoa';

export interface KetQuaTraMaVach {
  sanPham: SanPhamPos;
  donVi: DonViPos;
  khuyenMaiList: KhuyenMaiApDung[];
}

/**
 * Kho lưu trữ & chỉ mục RAM cho danh mục POS (SRS 4.5 & NFR-01):
 * - Nạp toàn bộ sanPham & donVi vào Map<maVach, KetQuaTraMaVach> để tra < 0.3s không gọi mạng.
 * - Hỗ trợ tìm kiếm không dấu trên tenKhongDau & maHang.
 */
export class DanhMucPosRepository {
  private mapMaVach = new Map<string, KetQuaTraMaVach>();
  private danhSachSanPham: SanPhamPos[] = [];
  private donViTheoHang = new Map<string, DonViPos[]>();
  private khuyenMaiTheoHang = new Map<string, KhuyenMaiApDung[]>();
  private cauHinhMap = new Map<string, string>();
  private mucVoucherList: MucVoucherPos[] = [];

  constructor(private readonly db: PosDatabase = posDb) {}

  async layMocCapNhatSau(): Promise<string | undefined> {
    const meta = await this.db.metaDongBo.get('capNhatSau');
    return meta?.giaTri;
  }

  async luuBanChup(banChup: BanChupDanhMucPos): Promise<void> {
    await this.db.transaction(
      'rw',
      [
        this.db.sanPham,
        this.db.donVi,
        this.db.khuyenMai,
        this.db.cauHinh,
        this.db.mucVoucher,
        this.db.metaDongBo,
      ],
      async () => {
        if (banChup.hangHoa.length > 0) {
          const chuanHoa = banChup.hangHoa.map((h) => ({
            ...h,
            tenKhongDau: h.tenKhongDau || boDauTiengViet(h.tenHang),
          }));
          await this.db.sanPham.bulkPut(chuanHoa);
        }
        if (banChup.donVi.length > 0) {
          await this.db.donVi.bulkPut(banChup.donVi);
        }
        if (banChup.khuyenMai.length > 0) {
          await this.db.khuyenMai.bulkPut(banChup.khuyenMai);
        }
        if (banChup.cauHinh.length > 0) {
          await this.db.cauHinh.bulkPut(banChup.cauHinh);
        }
        if (banChup.mucVoucher.length > 0) {
          await this.db.mucVoucher.bulkPut(banChup.mucVoucher);
        }
        await this.db.metaDongBo.put({
          khoa: 'capNhatSau',
          giaTri: banChup.capNhatDen,
        });
      },
    );

    await this.napChiMucRam();
  }

  async napChiMucRam(): Promise<{ tongSanPham: number; tongMaVach: number }> {
    const [sanPhams, donVis, khuyenMais, cauHinhs, mucVouchers] =
      await Promise.all([
        this.db.sanPham.toArray(),
        this.db.donVi.toArray(),
        this.db.khuyenMai.toArray(),
        this.db.cauHinh.toArray(),
        this.db.mucVoucher.toArray(),
      ]);

    const sanPhamHoatDong = sanPhams.filter((s) => !s.daXoa && s.trangThai === 'DANG_BAN');
    this.danhSachSanPham = sanPhamHoatDong;

    this.donViTheoHang.clear();
    for (const dv of donVis) {
      const list = this.donViTheoHang.get(dv.hangHoaId) || [];
      list.push(dv);
      this.donViTheoHang.set(dv.hangHoaId, list);
    }

    const now = Date.now();
    this.khuyenMaiTheoHang.clear();
    for (const km of khuyenMais) {
      if (km.daXoa || km.trangThai !== 'HIEU_LUC') continue;
      if (new Date(km.ngayBd).getTime() > now || new Date(km.ngayKt).getTime() < now) continue;
      if (!km.hangHoaId) continue;
      if (km.loai !== 'GIAM_PHAN_TRAM' && km.loai !== 'GIAM_SO_TIEN' && km.loai !== 'HA_GIA') {
        continue;
      }
      const list = this.khuyenMaiTheoHang.get(km.hangHoaId) || [];
      list.push({
        id: km.id,
        loai: km.loai,
        mucGiam: km.mucGiam,
        mucGiamToiDa: km.mucGiamToiDa ?? undefined,
        apDungTheoLo: km.apDungTheoLo,
        loHangId: km.loHangId ?? undefined,
      });
      this.khuyenMaiTheoHang.set(km.hangHoaId, list);
    }

    const spMap = new Map<string, SanPhamPos>(sanPhamHoatDong.map((s) => [s.id, s]));
    this.mapMaVach.clear();

    for (const dv of donVis) {
      const sp = spMap.get(dv.hangHoaId);
      if (!sp) continue;
      const kmList = this.khuyenMaiTheoHang.get(sp.id) || [];
      if (dv.maVach) {
        this.mapMaVach.set(dv.maVach.trim(), { sanPham: sp, donVi: dv, khuyenMaiList: kmList });
      }
      if (dv.laCoSo && sp.maVach && !this.mapMaVach.has(sp.maVach.trim())) {
        this.mapMaVach.set(sp.maVach.trim(), { sanPham: sp, donVi: dv, khuyenMaiList: kmList });
      }
    }

    this.cauHinhMap.clear();
    for (const ch of cauHinhs) {
      this.cauHinhMap.set(ch.tenThamSo, ch.giaTri);
    }

    this.mucVoucherList = mucVouchers
      .filter((m) => m.kichHoat)
      .sort((a, b) => a.soDiemCan - b.soDiemCan);

    return {
      tongSanPham: this.danhSachSanPham.length,
      tongMaVach: this.mapMaVach.size,
    };
  }

  traCuuTheoMaVach(maVach: string): KetQuaTraMaVach | null {
    return this.mapMaVach.get((maVach || '').trim()) ?? null;
  }

  layDonViCuaHang(hangHoaId: string): DonViPos[] {
    return this.donViTheoHang.get(hangHoaId) || [];
  }

  layKhuyenMaiCuaHang(hangHoaId: string): KhuyenMaiApDung[] {
    return this.khuyenMaiTheoHang.get(hangHoaId) || [];
  }

  timKiemKhongDau(tuKhoa: string, gioiHan = 20): KetQuaTraMaVach[] {
    const q = boDauTiengViet(tuKhoa);
    if (!q) return [];

    const ketQua: KetQuaTraMaVach[] = [];
    for (const sp of this.danhSachSanPham) {
      const khopTen = sp.tenKhongDau.includes(q);
      const khopMa = sp.maHang.toLowerCase().includes(q);
      const khopVach = (sp.maVach || '').toLowerCase().includes(q);
      if (khopTen || khopMa || khopVach) {
        const dvs = this.donViTheoHang.get(sp.id) || [];
        const dvChinh = dvs.find((d) => d.laCoSo) || dvs[0];
        if (dvChinh) {
          ketQua.push({
            sanPham: sp,
            donVi: dvChinh,
            khuyenMaiList: this.khuyenMaiTheoHang.get(sp.id) || [],
          });
        }
        if (ketQua.length >= gioiHan) break;
      }
    }
    return ketQua;
  }

  layCauHinhSo(tenThamSo: string, macDinh: number): number {
    const val = Number(this.cauHinhMap.get(tenThamSo));
    return Number.isFinite(val) ? val : macDinh;
  }

  layDanhSachCauHinh(): CauHinhPos[] {
    return Array.from(this.cauHinhMap.entries()).map(([tenThamSo, giaTri]) => ({
      nhom: '',
      tenThamSo,
      giaTri,
      kieu: 'NUMBER',
    }));
  }

  layMucVoucherKichHoat(): MucVoucherPos[] {
    return this.mucVoucherList;
  }

  layKhuyenMaiHoaDon(tongSauDong: number): {
    mucGiamPhanTram?: number;
    mucGiamSoTien?: number;
    mucGiamToiDa?: number;
  } | undefined {
    void tongSauDong;
    return undefined;
  }
}

export const danhMucPosRepo = new DanhMucPosRepository();
