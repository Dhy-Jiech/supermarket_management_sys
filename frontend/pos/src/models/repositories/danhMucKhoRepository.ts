import {
  chonKhuyenMaiHoaDonTotNhat,
  kiemTraDieuKienKhuyenMai,
  type KhuyenMaiApDung,
  type KhuyenMaiHoaDonInput,
} from '@sieuthi/shared';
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
  private spTheoId = new Map<string, SanPhamPos>();
  private donViTheoHang = new Map<string, DonViPos[]>();
  private khuyenMaiTheoHang = new Map<string, KhuyenMaiApDung[]>();
  private khuyenMaiTheoNhom = new Map<string, KhuyenMaiApDung[]>();
  private khuyenMaiToanCuaHang: KhuyenMaiApDung[] = [];
  private khuyenMaiHoaDonList: Array<
    KhuyenMaiHoaDonInput & {
      id: string;
      maKm: string;
      tenKm: string;
      donViGiam: 'PHAN_TRAM' | 'SO_TIEN';
      mucGiam: number;
      loaiDieuKien: 'TAT_CA' | 'DON_TOI_THIEU';
      giaTriDonToiThieu: number;
    }
  > = [];
  private cauHinhMap = new Map<string, string>();
  private mucVoucherList: MucVoucherPos[] = [];

  constructor(private readonly db: PosDatabase = posDb) {}

  async layMocCapNhatSau(): Promise<string | undefined> {
    const meta = await this.db.metaDongBo.get('capNhatSau');
    return meta?.giaTri;
  }

  async luuBanChup(
    banChup: BanChupDanhMucPos,
    thayTheToanBo = false,
  ): Promise<void> {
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
        if (thayTheToanBo) {
          await Promise.all([
            this.db.sanPham.clear(),
            this.db.donVi.clear(),
            this.db.khuyenMai.clear(),
            this.db.cauHinh.clear(),
            this.db.mucVoucher.clear(),
          ]);
        }
        if (banChup.hangHoa.length > 0) {
          const chuanHoa = banChup.hangHoa.map((h) => ({
            ...h,
            tenKhongDau: h.tenKhongDau || boDauTiengViet(h.tenHang),
            ...(banChup.tonKhoMap && h.loaiHang !== 'DICH_VU' && banChup.tonKhoMap[h.id] !== undefined
              ? { tonKhaDung: banChup.tonKhoMap[h.id] }
              : {}),
          }));
          await this.db.sanPham.bulkPut(chuanHoa);
        }
        if (banChup.tonKhoMap && Object.keys(banChup.tonKhoMap).length > 0) {
          const tatCaSp = await this.db.sanPham.toArray();
          const canCapNhatTon: SanPhamPos[] = [];
          for (const sp of tatCaSp) {
            if (sp.loaiHang === 'DICH_VU') continue;
            const tonMoi = banChup.tonKhoMap[sp.id];
            if (tonMoi !== undefined && sp.tonKhaDung !== tonMoi) {
              canCapNhatTon.push({ ...sp, tonKhaDung: tonMoi });
            }
          }
          if (canCapNhatTon.length > 0) {
            await this.db.sanPham.bulkPut(canCapNhatTon);
          }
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

    const sanPhamKhongXoaMem = sanPhams.filter((s) => !s.daXoaMem);
    const sanPhamHoatDong = sanPhamKhongXoaMem.filter(
      (s) => !s.daXoa && s.trangThai === 'DANG_BAN' && s.trangThaiNhom !== 'NGUNG_BAN',
    );
    this.danhSachSanPham = sanPhamKhongXoaMem;

    this.donViTheoHang.clear();
    for (const dv of donVis) {
      const list = this.donViTheoHang.get(dv.hangHoaId) || [];
      list.push(dv);
      this.donViTheoHang.set(dv.hangHoaId, list);
    }

    const now = Date.now();
    this.khuyenMaiTheoHang.clear();
    this.khuyenMaiTheoNhom.clear();
    this.khuyenMaiToanCuaHang = [];
    this.khuyenMaiHoaDonList = [];

    for (const km of khuyenMais) {
      if (km.daXoa || km.trangThai !== 'HIEU_LUC') continue;
      const bd = new Date(km.ngayBd);
      const kt = new Date(km.ngayKt);
      if (
        kt.getHours() === 0 &&
        kt.getMinutes() === 0 &&
        kt.getSeconds() === 0 &&
        kt.getMilliseconds() === 0
      ) {
        kt.setHours(23, 59, 59, 999);
      }
      if (bd.getTime() > now || kt.getTime() < now) continue;

      if (km.loai === 'GIAM_THEO_HOA_DON') {
        const donViGiam: 'PHAN_TRAM' | 'SO_TIEN' =
          km.donViGiam === 'PHAN_TRAM' ? 'PHAN_TRAM' : 'SO_TIEN';
        const loaiDieuKien: 'TAT_CA' | 'DON_TOI_THIEU' =
          km.loaiDieuKien === 'DON_TOI_THIEU' ? 'DON_TOI_THIEU' : 'TAT_CA';
        this.khuyenMaiHoaDonList.push({
          id: km.id,
          maKm: km.maKm,
          tenKm: km.tenKm,
          donViGiam,
          mucGiam: km.mucGiam,
          mucGiamPhanTram: donViGiam === 'PHAN_TRAM' ? km.mucGiam : undefined,
          mucGiamSoTien: donViGiam === 'SO_TIEN' ? km.mucGiam : undefined,
          mucGiamToiDa: km.mucGiamToiDa ?? undefined,
          loaiDieuKien,
          giaTriDonToiThieu: km.giaTriDonToiThieu ?? 0,
        });
        continue;
      }

      if (km.loai !== 'GIAM_PHAN_TRAM' && km.loai !== 'GIAM_SO_TIEN' && km.loai !== 'HA_GIA') {
        continue;
      }

      const kmApDung: KhuyenMaiApDung = {
        id: km.id,
        maKm: km.maKm,
        tenKm: km.tenKm,
        loai: km.loai,
        donViGiam:
          km.donViGiam ?? (km.loai === 'GIAM_PHAN_TRAM' ? 'PHAN_TRAM' : 'SO_TIEN'),
        mucGiam: km.mucGiam,
        mucGiamToiDa: km.mucGiamToiDa ?? undefined,
        loaiDieuKien: km.loaiDieuKien ?? 'TAT_CA',
        giaTriDonToiThieu: km.giaTriDonToiThieu ?? 0,
        apDungTheoLo: km.apDungTheoLo,
        loHangId: km.loHangId ?? undefined,
      };

      if (km.hangHoaId) {
        const list = this.khuyenMaiTheoHang.get(km.hangHoaId) || [];
        list.push(kmApDung);
        this.khuyenMaiTheoHang.set(km.hangHoaId, list);
      } else if (km.nhomHangId) {
        const list = this.khuyenMaiTheoNhom.get(km.nhomHangId) || [];
        list.push(kmApDung);
        this.khuyenMaiTheoNhom.set(km.nhomHangId, list);
      } else if (!km.apDungTheoLo) {
        this.khuyenMaiToanCuaHang.push(kmApDung);
      }
    }

    this.khuyenMaiHoaDonList.sort((a, b) => b.mucGiam - a.mucGiam);

    const spMap = new Map<string, SanPhamPos>(sanPhamKhongXoaMem.map((s) => [s.id, s]));
    this.spTheoId = spMap;
    this.mapMaVach.clear();

    for (const dv of donVis) {
      const sp = spMap.get(dv.hangHoaId);
      if (!sp) continue;
      const kmList = this.layKhuyenMaiCuaHang(sp.id, sp.nhomHangId);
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
      tongSanPham: sanPhamHoatDong.length,
      tongMaVach: this.mapMaVach.size,
    };
  }

  kiemTraNgungBan(sp: SanPhamPos): string | null {
    if (sp.trangThaiNhom === 'NGUNG_BAN') {
      return `Danh mục "${sp.tenNhom || 'của sản phẩm'}" (sản phẩm "${sp.tenHang}") đã ngừng bán`;
    }
    if (sp.trangThai !== 'DANG_BAN' || sp.daXoa) {
      return `Sản phẩm "${sp.tenHang}" hoặc danh mục của sản phẩm đã ngừng bán`;
    }
    return null;
  }

  traCuuTheoMaVach(maVach: string): KetQuaTraMaVach | null {
    return this.mapMaVach.get((maVach || '').trim()) ?? null;
  }

  laySanPhamTheoId(hangHoaId: string): SanPhamPos | undefined {
    return this.spTheoId.get(hangHoaId);
  }

  /**
   * Trả về tồn khả dụng theo đơn vị cơ sở (null nếu hàng DICH_VU hoặc mock chưa khai báo tồn)
   */
  layTonKhaDungCoSo(hangHoaId: string): number | null {
    const sp = this.spTheoId.get(hangHoaId);
    if (!sp || sp.loaiHang === 'DICH_VU') return null;
    return typeof sp.tonKhaDung === 'number' ? sp.tonKhaDung : null;
  }

  async capNhatTonKhaDungTam(tonKhoCapNhat: Record<string, number>): Promise<void> {
    const canLuu: SanPhamPos[] = [];
    for (const [id, ton] of Object.entries(tonKhoCapNhat)) {
      const sp = this.spTheoId.get(id);
      if (sp && sp.loaiHang !== 'DICH_VU') {
        const capNhat = { ...sp, tonKhaDung: Math.max(0, Number(ton.toFixed(3))) };
        this.spTheoId.set(id, capNhat);
        canLuu.push(capNhat);
      }
    }
    if (canLuu.length > 0) {
      this.danhSachSanPham = this.danhSachSanPham.map((s) => this.spTheoId.get(s.id) ?? s);
      for (const [mv, entry] of this.mapMaVach.entries()) {
        const spMoi = this.spTheoId.get(entry.sanPham.id);
        if (spMoi) {
          this.mapMaVach.set(mv, { ...entry, sanPham: spMoi });
        }
      }
      await this.db.sanPham.bulkPut(canLuu).catch(() => undefined);
    }
  }

  layDonViCuaHang(hangHoaId: string): DonViPos[] {
    return this.donViTheoHang.get(hangHoaId) || [];
  }

  layKhuyenMaiCuaHang(hangHoaId: string, nhomHangIdOverride?: string): KhuyenMaiApDung[] {
    const sp = this.spTheoId.get(hangHoaId);
    const nhomId = nhomHangIdOverride ?? sp?.nhomHangId;
    const theoHang = this.khuyenMaiTheoHang.get(hangHoaId) || [];
    const theoNhom = nhomId ? this.khuyenMaiTheoNhom.get(nhomId) || [] : [];
    const ketQua: KhuyenMaiApDung[] = [];
    const daCo = new Set<string>();
    for (const km of [...theoHang, ...theoNhom, ...this.khuyenMaiToanCuaHang]) {
      if (!daCo.has(km.id)) {
        daCo.add(km.id);
        ketQua.push(km);
      }
    }
    return ketQua;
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
            khuyenMaiList: this.layKhuyenMaiCuaHang(sp.id, sp.nhomHangId),
          });
        }
        if (ketQua.length >= gioiHan) break;
      }
    }
    return ketQua;
  }

  layDanhSachSanPhamHienThi(tuKhoa = '', tenNhom?: string, gioiHan = 80): KetQuaTraMaVach[] {
    const q = boDauTiengViet(tuKhoa);
    const ketQua: KetQuaTraMaVach[] = [];
    for (const sp of this.danhSachSanPham) {
      if (tenNhom && (sp.tenNhom || '') !== tenNhom) continue;
      if (q) {
        const khopTen = sp.tenKhongDau.includes(q);
        const khopMa = sp.maHang.toLowerCase().includes(q);
        const khopVach = (sp.maVach || '').toLowerCase().includes(q);
        if (!khopTen && !khopMa && !khopVach) continue;
      }
      const dvs = this.donViTheoHang.get(sp.id) || [];
      const dvChinh = dvs.find((d) => d.laCoSo) || dvs[0];
      if (!dvChinh) continue;
      ketQua.push({
        sanPham: sp,
        donVi: dvChinh,
        khuyenMaiList: this.layKhuyenMaiCuaHang(sp.id, sp.nhomHangId),
      });
      if (ketQua.length >= gioiHan) break;
    }
    return ketQua;
  }

  layDanhSachNhomHang(): string[] {
    const set = new Set<string>();
    for (const sp of this.danhSachSanPham) {
      if (sp.tenNhom && sp.tenNhom.trim()) {
        set.add(sp.tenNhom.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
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

  layKhuyenMaiHoaDon(
    tongThanhTienGoc: number,
    tongSauGiamDong?: number,
  ): KhuyenMaiHoaDonInput | undefined {
    const tongSau = tongSauGiamDong ?? tongThanhTienGoc;
    if (tongThanhTienGoc <= 0 || tongSau <= 0 || this.khuyenMaiHoaDonList.length === 0) {
      return undefined;
    }
    return chonKhuyenMaiHoaDonTotNhat(
      this.khuyenMaiHoaDonList,
      tongThanhTienGoc,
      tongSau,
    );
  }

  layGoiYKhuyenMaiHoaDonChuaDat(tongThanhTienGoc: number): {
    tenKm: string;
    giaTriDonToiThieu: number;
    conThieu: number;
    thongDiep: string;
  } | null {
    if (tongThanhTienGoc <= 0 || this.khuyenMaiHoaDonList.length === 0) return null;
    const chuaDat = this.khuyenMaiHoaDonList
      .map((km) => {
        const dk = kiemTraDieuKienKhuyenMai(km, tongThanhTienGoc);
        return { km, dk };
      })
      .filter((x) => !x.dk.duDieuKien && x.dk.conThieu > 0)
      .sort((a, b) => a.dk.conThieu - b.dk.conThieu);

    const ganNhat = chuaDat[0];
    if (!ganNhat || !ganNhat.dk.thongDiep) return null;
    return {
      tenKm: ganNhat.km.tenKm,
      giaTriDonToiThieu: ganNhat.km.giaTriDonToiThieu,
      conThieu: ganNhat.dk.conThieu,
      thongDiep: ganNhat.dk.thongDiep,
    };
  }
}

export const danhMucPosRepo = new DanhMucPosRepository();
