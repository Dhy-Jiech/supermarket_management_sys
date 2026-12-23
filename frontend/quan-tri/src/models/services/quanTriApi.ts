import { httpClient } from './apiClient';
import type {
  BaoCaoBanHangHieuSuat,
  BaoCaoBienDongGiaNhap,
  BaoCaoNhapHangNcc,
  BaoCaoTaiChinhLaiLo,
  BaoCaoTonKhoKiemKe,
} from '@sieuthi/shared';
import type {
  CaLamViecQt,
  CanhBaoKhoQt,
  CauHinhQt,
  CongNoNccQt,
  DeXuatMuaHangQt,
  DonDatHangQt,
  HangHoaNccQt,
  HangHoaQt,
  HoaDonQt,
  KetQuaPhanTichDeXuatAi,
  KeHoachKiemKeQt,
  KhachHangQt,
  KhuyenMaiQt,
  LanChayJobQt,
  LoHangQt,
  MucVoucherQt,
  NhaCungCapQt,
  NhatKyHeThongQt,
  NhomHangQt,
  PhieuDieuChinhQt,
  PhieuHuyHangQt,
  PhieuKiemKeQt,
  PhieuNhanHangQt,
  PhieuTraHangQt,
  TaiKhoanQt,
  ThongKeThongBaoQt,
  ThongTinNguoiDungQt,
  TonKhoQt,
  VaiTroQt,
} from '../types';

type RawObj = Record<string, unknown>;

function str(v: unknown, def = ''): string {
  return typeof v === 'string' ? v : v != null ? String(v) : def;
}

function num(v: unknown, def = 0): number {
  if (v === null || v === undefined) return def;
  if (typeof v === 'number') return Number.isFinite(v) ? v : def;
  if (typeof v === 'bigint') return Number(v);
  if (typeof v === 'string') {
    const trimmed = v.trim();
    if (!trimmed) return def;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : def;
  }
  if (typeof v === 'object') {
    const obj = v as {
      toNumber?: () => number;
      s?: unknown;
      e?: unknown;
      d?: unknown;
    };
    if (typeof obj.toNumber === 'function') {
      const n = obj.toNumber();
      return Number.isFinite(n) ? n : def;
    }
    if (
      typeof obj.s === 'number' &&
      typeof obj.e === 'number' &&
      Array.isArray(obj.d) &&
      obj.d.length > 0
    ) {
      const sign = obj.s < 0 ? -1 : 1;
      const digits = obj.d
        .map((chunk, idx) =>
          idx === 0 ? String(chunk) : String(chunk).padStart(7, '0'),
        )
        .join('');
      const exp = obj.e - (digits.length - 1);
      const parsed = sign * Number(`${digits}e${exp}`);
      return Number.isFinite(parsed) ? parsed : def;
    }
  }
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}

function chuanHoaPhieuDieuChinhQt(r: RawObj): PhieuDieuChinhQt {
  const pkk = (r.phieu_kiem_ke || {}) as RawObj;
  const nl = (r.nguoi_lap || {}) as RawObj;
  const nd = (r.nguoi_duyet || {}) as RawObj;
  const chiTietsRaw = Array.isArray(r.chi_tiet_dieu_chinhs)
    ? (r.chi_tiet_dieu_chinhs as RawObj[])
    : [];

  return {
    id: str(r.id),
    maPhieu: str(r.ma_phieu ?? r.maPhieu),
    phieuKiemKeId:
      r.phieu_kiem_ke_id != null
        ? str(r.phieu_kiem_ke_id)
        : pkk.id != null
          ? str(pkk.id)
          : null,
    maPhieuKiemKe: pkk.ma_phieu ? str(pkk.ma_phieu) : null,
    lyDo: str(r.ly_do ?? r.lyDo),
    giaTriTruoc: num(r.gia_tri_truoc ?? r.giaTriTruoc),
    giaTriSau: num(r.gia_tri_sau ?? r.giaTriSau),
    trangThai: str(r.trang_thai ?? r.trangThai),
    nguoiLap: nl.ho_ten ? str(nl.ho_ten) : null,
    nguoiDuyet: nd.ho_ten ? str(nd.ho_ten) : null,
    taoLuc: str(r.tao_luc ?? r.taoLuc),
    chiTietList: chiTietsRaw.map((ct) => {
      const hh = (ct.hang_hoa || {}) as RawObj;
      const nhHh = (hh.nhom_hang || {}) as RawObj;
      const lo = (ct.lo_hang || {}) as RawObj;
      const chenhLech = num(ct.chenhLech ?? ct.chenh_lech);
      const tonLoHienTai = num(lo.so_luong_ton);
      const tonTruoc =
        ct.tonTruoc != null ? num(ct.tonTruoc) : tonLoHienTai;
      const tonSau =
        ct.tonSau != null
          ? num(ct.tonSau)
          : Math.max(0, Number((tonTruoc + chenhLech).toFixed(3)));
      return {
        id: str(ct.id),
        hangHoaId: str(ct.hang_hoa_id ?? ct.hangHoaId),
        loHangId: str(ct.lo_hang_id ?? ct.loHangId),
        maHang: str(ct.maHang ?? hh.ma_hang),
        tenHang: str(ct.tenHang ?? hh.ten_hang),
        hinhAnh: (ct.hinhAnh ?? hh.hinh_anh) != null ? str(ct.hinhAnh ?? hh.hinh_anh) : null,
        hinhAnhMacDinhNhom:
          (ct.hinhAnhMacDinhNhom ?? nhHh.hinh_anh_mac_dinh) != null
            ? str(ct.hinhAnhMacDinhNhom ?? nhHh.hinh_anh_mac_dinh)
            : null,
        maNhom: (ct.maNhom ?? nhHh.ma_nhom) != null ? str(ct.maNhom ?? nhHh.ma_nhom) : null,
        tenNhom: (ct.tenNhom ?? nhHh.ten_nhom) != null ? str(ct.tenNhom ?? nhHh.ten_nhom) : null,
        donViCoSo: str(ct.donViCoSo ?? hh.don_vi_co_so, 'Cái'),
        maLo: str(ct.maLo ?? lo.ma_lo, 'KHONG_LO'),
        hanSuDung:
          (ct.hanSuDung ?? lo.han_su_dung) != null
            ? str(ct.hanSuDung ?? lo.han_su_dung)
            : null,
        trangThaiLo:
          (ct.trangThaiLo ?? lo.trang_thai) != null
            ? str(ct.trangThaiLo ?? lo.trang_thai)
            : null,
        tonTruoc,
        tonSau,
        chenhLech,
        giaVon: num(ct.giaVon ?? lo.gia_von),
      };
    }),
  };
}

export const quanTriApi = {
  // Auth & Tài khoản cá nhân
  async dangNhap(tenDangNhap: string, matKhau: string) {
    const res = await httpClient.post<{
      accessToken: string;
      refreshToken: string;
      nguoiDung: ThongTinNguoiDungQt;
    }>('/auth/dang-nhap', { tenDangNhap, matKhau });
    return res.data;
  },

  async dangXuat(refreshToken: string) {
    await httpClient.post('/auth/dang-xuat', { refreshToken });
  },

  async doiMatKhauCaNhan(matKhauHienTai: string, matKhauMoi: string) {
    const res = await httpClient.post('/auth/doi-mat-khau', {
      matKhauHienTai,
      matKhauMoi,
    });
    return res.data;
  },

  // Báo cáo & Tổng quan
  async layBaoCaoDoanhThu(tuNgay?: string, denNgay?: string) {
    const res = await httpClient.get<RawObj>('/bao-cao/doanh-thu', {
      params: { tuNgay, denNgay },
    });
    return res.data;
  },
  async layBaoCaoHangBan(tuNgay?: string, denNgay?: string) {
    const res = await httpClient.get<RawObj>('/bao-cao/hang-ban', {
      params: { tuNgay, denNgay },
    });
    return res.data;
  },
  async layBaoCaoKho() {
    const res = await httpClient.get<RawObj>('/bao-cao/kho');
    return res.data;
  },
  async layBaoCaoTaiChinh(tuNgay?: string, denNgay?: string) {
    const res = await httpClient.get<RawObj>('/bao-cao/tai-chinh', {
      params: { tuNgay, denNgay },
    });
    return res.data;
  },
  async taiBaoCaoXuat(
    loai: 'doanh-thu' | 'hang-ban' | 'kho' | 'tai-chinh',
    dinhDang: 'xlsx' | 'pdf',
    tuNgay?: string,
    denNgay?: string,
  ) {
    const res = await httpClient.get<Blob>(`/bao-cao/${loai}`, {
      params: { dinhDang, tuNgay, denNgay },
      responseType: 'blob',
    });
    return res.data;
  },
  async layBaoCaoBanHangHieuSuat(params: {
    tuNgay?: string;
    denNgay?: string;
    top?: number;
    tieuChiTop?: 'soLuong' | 'doanhThu';
  }): Promise<BaoCaoBanHangHieuSuat> {
    const res = await httpClient.get<BaoCaoBanHangHieuSuat>(
      '/bao-cao/ban-hang-hieu-suat',
      { params },
    );
    return res.data;
  },
  async layBaoCaoNhapHangNcc(params: {
    tuNgay?: string;
    denNgay?: string;
  }): Promise<BaoCaoNhapHangNcc> {
    const res = await httpClient.get<BaoCaoNhapHangNcc>(
      '/bao-cao/nhap-hang-ncc',
      { params },
    );
    return res.data;
  },
  async layBaoCaoBienDongGiaNhap(params: {
    tuNgay?: string;
    denNgay?: string;
    hangHoaId?: string;
    donViId?: string;
  }): Promise<BaoCaoBienDongGiaNhap> {
    const res = await httpClient.get<BaoCaoBienDongGiaNhap>(
      '/bao-cao/bien-dong-gia-nhap',
      { params },
    );
    return res.data;
  },
  async layBaoCaoTonKhoKiemKe(params: {
    tuNgay?: string;
    denNgay?: string;
  }): Promise<BaoCaoTonKhoKiemKe> {
    const res = await httpClient.get<BaoCaoTonKhoKiemKe>(
      '/bao-cao/ton-kho-kiem-ke',
      { params },
    );
    return res.data;
  },
  async layBaoCaoTaiChinhLaiLo(params: {
    tuNgay?: string;
    denNgay?: string;
  }): Promise<BaoCaoTaiChinhLaiLo> {
    const res = await httpClient.get<BaoCaoTaiChinhLaiLo>(
      '/bao-cao/tai-chinh-lai-lo',
      { params },
    );
    return res.data;
  },

  // Danh mục & Giá
  async layNhomHang(chiLayDaXoa = false): Promise<NhomHangQt[]> {
    const res = await httpClient.get<RawObj[]>('/nhom-hang', {
      params: chiLayDaXoa ? { chiLayDaXoa: 'true' } : undefined,
    });
    return (res.data || []).map((r) => {
      const cnt = (r._count || {}) as RawObj;
      return {
        id: str(r.id),
        maNhom: str(r.ma_nhom ?? r.maNhom),
        tenNhom: str(r.ten_nhom ?? r.tenNhom),
        moTa: r.mo_ta != null ? str(r.mo_ta) : null,
        hinhAnhMacDinh:
          (r.hinh_anh_mac_dinh ?? r.hinhAnhMacDinh) != null
            ? str(r.hinh_anh_mac_dinh ?? r.hinhAnhMacDinh)
            : null,
        nguongAnToanMacDinh: num(r.nguong_an_toan_mac_dinh ?? r.nguongAnToanMacDinh ?? 5),
        mucCanhBao1: num(r.muc_canh_bao_1 ?? 30),
        mucCanhBao2: num(r.muc_canh_bao_2 ?? 7),
        soHangHoa: num(cnt.hang_hoas),
        trangThai: str(r.trang_thai ?? r.trangThai, 'DANG_BAN'),
        daXoaLuc: r.da_xoa_luc != null ? str(r.da_xoa_luc) : null,
      };
    });
  },
  async taoNhomHang(body: {
    maNhom?: string;
    tenNhom: string;
    moTa?: string;
    hinhAnhMacDinh?: string | null;
    mucCanhBao1?: number;
    mucCanhBao2?: number;
  }) {
    const res = await httpClient.post('/nhom-hang', body);
    return res.data;
  },
  async capNhatNhomHang(
    id: string,
    body: {
      tenNhom?: string;
      moTa?: string;
      hinhAnhMacDinh?: string | null;
      mucCanhBao1?: number;
      mucCanhBao2?: number;
      trangThai?: string;
    },
  ) {
    const res = await httpClient.patch(`/nhom-hang/${id}`, body);
    return res.data;
  },
  async uploadAnhSanPham(
    file: File,
    loai: 'san-pham' | 'danh-muc' = 'san-pham',
  ): Promise<{
    url: string;
    tenFile: string;
    kichThuoc: number;
    dinhDang: string;
  }> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await httpClient.post<{
      url: string;
      tenFile: string;
      kichThuoc: number;
      dinhDang: string;
    }>('/uploads/san-pham', formData, {
      params: { loai },
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },
  async xoaMemNhomHang(id: string) {
    const res = await httpClient.delete(`/nhom-hang/${id}`);
    return res.data;
  },
  async khoiPhucNhomHang(id: string) {
    const res = await httpClient.post(`/nhom-hang/${id}/khoi-phuc`);
    return res.data;
  },
  async xoaVinhVienNhomHang(id: string) {
    const res = await httpClient.delete(`/nhom-hang/${id}/vinh-vien`);
    return res.data;
  },

  async layHangHoa(tuKhoa?: string, chiLayDaXoa = false): Promise<HangHoaQt[]> {
    const res = await httpClient.get<RawObj[] | { danhSach?: RawObj[]; items?: RawObj[] }>('/hang-hoa', {
      params: {
        ...(tuKhoa ? { tuKhoa } : {}),
        ...(chiLayDaXoa ? { chiLayDaXoa: 'true' } : {}),
        gioiHan: 200,
      },
    });
    const list = Array.isArray(res.data)
      ? res.data
      : res.data.danhSach || res.data.items || [];
    return list.map((r) => {
      const nh = (r.nhom_hang || r.nhomHang || {}) as RawObj;
      const dvs = (r.don_vi_quy_dois || r.donViQuyDoi || []) as RawObj[];
      return {
        id: str(r.id),
        maHang: str(r.ma_hang ?? r.maHang),
        tenHang: str(r.ten_hang ?? r.tenHang),
        maVach: r.ma_vach != null ? str(r.ma_vach) : (r.maVach != null ? str(r.maVach) : null),
        hinhAnh:
          (r.hinh_anh ?? r.hinhAnh) != null
            ? str(r.hinh_anh ?? r.hinhAnh)
            : null,
        hienThiOnline: Boolean(r.hien_thi_online ?? r.hienThiOnline ?? true),
        loaiHang: str(r.loai_hang ?? r.loaiHang, 'THUONG'),
        donViCoSo: str(r.don_vi_co_so ?? r.donViCoSo, 'Cái'),
        nhomHangId: str(r.nhom_hang_id ?? r.nhomHangId),
        maNhom: str(nh.ma_nhom ?? nh.maNhom ?? r.nhom_hang_ma),
        tenNhom: str(nh.ten_nhom ?? nh.tenNhom ?? r.nhom_hang_ten),
        hinhAnhMacDinhNhom:
          (nh.hinh_anh_mac_dinh ??
            nh.hinhAnhMacDinh ??
            r.nhom_hang_hinh_anh_mac_dinh) != null
            ? str(
                nh.hinh_anh_mac_dinh ??
                  nh.hinhAnhMacDinh ??
                  r.nhom_hang_hinh_anh_mac_dinh,
              )
            : null,
        trangThaiNhom: str(nh.trang_thai ?? nh.trangThai ?? r.nhom_hang_trang_thai, 'DANG_BAN'),
        trangThai: str(r.trang_thai ?? r.trangThai, 'DANG_BAN'),
        tonToiThieu: num(r.ton_toi_thieu ?? r.tonToiThieu),
        daXoaLuc: r.da_xoa_luc != null ? str(r.da_xoa_luc) : null,
        donViQuyDoi: dvs.map((dv) => ({
          id: str(dv.id),
          maDV: str(dv.ma_dv ?? dv.maDV),
          tenDV: str(dv.ten_dv ?? dv.tenDV),
          heSoQuyDoi: num(dv.he_so_quy_doi ?? dv.heSoQuyDoi, 1),
          maVach: dv.ma_vach != null ? str(dv.ma_vach) : null,
          giaBan: num(dv.gia_ban ?? dv.giaBan),
          giaNhap: num(dv.gia_nhap ?? dv.giaNhap),
          laCoSo: Boolean(dv.la_co_so ?? dv.laCoSo),
        })),
      };
    });
  },
  async quetMaVach(maVach: string) {
    const res = await httpClient.get<RawObj>(`/hang-hoa/quet-ma-vach/${encodeURIComponent(maVach)}`);
    return res.data;
  },
  async traCuuGoiYMaVach(maVach: string) {
    const res = await httpClient.get<import('@sieuthi/shared').KetQuaTraCuuGoiYMaVach>(
      `/hang-hoa/tra-cuu-goi-y/${encodeURIComponent(maVach)}`,
    );
    return res.data;
  },
  async taoHangHoa(body: RawObj) {
    const res = await httpClient.post('/hang-hoa', body);
    return res.data;
  },
  async capNhatHangHoa(id: string, body: RawObj) {
    const res = await httpClient.patch(`/hang-hoa/${id}`, body);
    return res.data;
  },
  async capNhatDonViQuyDoi(
    hangHoaId: string,
    danhSach: {
      id?: string;
      maDv?: string;
      tenDv: string;
      heSoQuyDoi: number;
      maVach?: string;
      giaBan: number;
      giaNhap?: number;
    }[],
  ) {
    const res = await httpClient.put(`/hang-hoa/${hangHoaId}/don-vi-quy-doi`, { danhSach });
    return res.data;
  },
  async xoaMemHangHoa(id: string) {
    const res = await httpClient.delete(`/hang-hoa/${id}`);
    return res.data;
  },
  async khoiPhucHangHoa(id: string) {
    const res = await httpClient.post(`/hang-hoa/${id}/khoi-phuc`);
    return res.data;
  },
  async xoaVinhVienHangHoa(id: string) {
    const res = await httpClient.delete(`/hang-hoa/${id}/vinh-vien`);
    return res.data;
  },
  async doiGiaDonVi(donViId: string, giaMoi: number, lyDo: string) {
    const res = await httpClient.post(`/don-vi-quy-doi/${donViId}/doi-gia`, {
      giaMoi,
      lyDo,
    });
    return res.data;
  },

  // Mua hàng & Công nợ NCC
  async layNhaCungCap(chiLayDaXoa = false): Promise<NhaCungCapQt[]> {
    const res = await httpClient.get<RawObj[]>('/nha-cung-cap', {
      params: chiLayDaXoa ? { chiLayDaXoa: 'true' } : undefined,
    });
    return (res.data || []).map((r) => ({
      id: str(r.id),
      maNcc: str(r.ma_ncc ?? r.maNcc),
      tenNcc: str(r.ten_ncc ?? r.tenNcc),
      soDienThoai: r.so_dien_thoai != null ? str(r.so_dien_thoai) : null,
      diaChi: r.dia_chi != null ? str(r.dia_chi) : null,
      dieuKhoanTt: r.dieu_khoan_tt != null ? str(r.dieu_khoan_tt) : null,
      congNoHienTai: num(r.cong_no_hien_tai ?? r.congNoHienTai),
      daXoaLuc: r.da_xoa_luc != null ? str(r.da_xoa_luc) : null,
      hangHoaCungCap: Array.isArray(r.hangHoaCungCap)
        ? (r.hangHoaCungCap as RawObj[]).map((h) => ({
            hangHoaId: str(h.hangHoaId),
            maHang: str(h.maHang),
            tenHang: str(h.tenHang),
            donViCoSo: str(h.donViCoSo),
            hinhAnh: h.hinhAnh != null ? str(h.hinhAnh) : null,
            hinhAnhMacDinhNhom: h.hinhAnhMacDinhNhom != null ? str(h.hinhAnhMacDinhNhom) : null,
            maNhom: h.maNhom != null ? str(h.maNhom) : null,
            tenNhom: h.tenNhom != null ? str(h.tenNhom) : null,
          }))
        : [],
    }));
  },
  async taoNhaCungCap(body: { maNcc?: string; tenNcc: string; soDienThoai?: string; diaChi?: string; dieuKhoanTt?: string }) {
    const res = await httpClient.post('/nha-cung-cap', body);
    return res.data;
  },
  async capNhatNhaCungCap(id: string, body: { tenNcc?: string; soDienThoai?: string; diaChi?: string; dieuKhoanTt?: string }) {
    const res = await httpClient.patch(`/nha-cung-cap/${id}`, body);
    return res.data;
  },
  async xoaMemNhaCungCap(id: string) {
    const res = await httpClient.delete(`/nha-cung-cap/${id}`);
    return res.data;
  },
  async khoiPhucNhaCungCap(id: string) {
    const res = await httpClient.post(`/nha-cung-cap/${id}/khoi-phuc`);
    return res.data;
  },
  async xoaVinhVienNhaCungCap(id: string) {
    const res = await httpClient.delete(`/nha-cung-cap/${id}/vinh-vien`);
    return res.data;
  },
  async ganHangHoaChoNcc(id: string, hangHoaIds: string[]) {
    const res = await httpClient.put(`/nha-cung-cap/${id}/hang-hoa`, { hangHoaIds });
    return res.data;
  },
  async layHangHoaTheoNcc(nccId: string): Promise<HangHoaNccQt[]> {
    const res = await httpClient.get<RawObj[]>(`/nha-cung-cap/${nccId}/hang-hoa`);
    return (res.data || []).map((r) => ({
      hangHoaId: str(r.hangHoaId),
      maHang: str(r.maHang),
      tenHang: str(r.tenHang),
      donViCoSo: str(r.donViCoSo),
    }));
  },
  async layNccTheoHangHoa(hangHoaId: string): Promise<HangHoaNccQt[]> {
    const res = await httpClient.get<RawObj[]>(`/nha-cung-cap/theo-hang-hoa/${hangHoaId}`);
    return (res.data || []).map((r) => ({
      hangHoaId: str(r.hangHoaId),
      maHang: str(r.maHang),
      tenHang: str(r.tenHang),
      donViCoSo: str(r.donViCoSo),
    }));
  },
  async layDeXuatMuaHang(soNgayDuTru = 7): Promise<DeXuatMuaHangQt[]> {
    const res = await httpClient.get<RawObj[]>('/mua-hang/de-xuat', {
      params: { soNgayDuTru },
    });
    return (res.data || []).map((r) => ({
      hangHoaId: str(r.hangHoaId),
      maHang: str(r.maHang),
      tenHang: str(r.tenHang),
      hinhAnh: r.hinhAnh != null ? str(r.hinhAnh) : null,
      hinhAnhMacDinhNhom: r.hinhAnhMacDinhNhom != null ? str(r.hinhAnhMacDinhNhom) : null,
      maNhom: r.maNhom != null ? str(r.maNhom) : null,
      tenNhom: r.tenNhom != null ? str(r.tenNhom) : null,
      donViCoSo: str(r.donViCoSo),
      tonHienTai: num(r.tonHienTai),
      tonKhaDungBanKip:
        r.tonKhaDungBanKip !== undefined && r.tonKhaDungBanKip !== null
          ? num(r.tonKhaDungBanKip)
          : undefined,
      soLuongRuiRoHetHan:
        r.soLuongRuiRoHetHan !== undefined && r.soLuongRuiRoHetHan !== null
          ? num(r.soLuongRuiRoHetHan)
          : undefined,
      hsdGanNhat: r.hsdGanNhat != null ? str(r.hsdGanNhat) : null,
      soNgayConLaiHsdGanNhat:
        r.soNgayConLaiHsdGanNhat !== undefined && r.soNgayConLaiHsdGanNhat !== null
          ? num(r.soNgayConLaiHsdGanNhat)
          : null,
      vongDoiHsdNgay:
        r.vongDoiHsdNgay !== undefined && r.vongDoiHsdNgay !== null
          ? num(r.vongDoiHsdNgay)
          : null,
      soNgayDuTruHieuLuc:
        r.soNgayDuTruHieuLuc !== undefined && r.soNgayDuTruHieuLuc !== null
          ? num(r.soNgayDuTruHieuLuc)
          : undefined,
      tonToiThieu: num(r.tonToiThieu),
      dangDatChuaNhan: num(r.dangDatChuaNhan),
      soLuongCanDate: num(r.soLuongCanDate),
      tocDoBanNgay: num(r.tocDoBanNgay ?? r.tieuThuTrungBinhNgay),
      tocDoBan7Ngay: num(r.tocDoBan7Ngay),
      xuHuongBan: (str(r.xuHuongBan) as 'TANG' | 'GIAM' | 'ON_DINH') || 'ON_DINH',
      soNgayTonConLai:
        r.soNgayTonConLai === null || r.soNgayTonConLai === undefined
          ? null
          : num(r.soNgayTonConLai),
      soNgayDuTru: num(r.soNgayDuTru) || 7,
      slDeXuat: num(r.slDeXuat),
      tieuThuTrungBinhNgay: num(r.tieuThuTrungBinhNgay),
      thoiGianGiaoNgay: num(r.thoiGianGiaoNgay),
      donGiaUocTinh: num(r.donGiaUocTinh),
      uomDeXuatId: r.uomDeXuatId ? str(r.uomDeXuatId) : undefined,
      uomDeXuat: str(r.uomDeXuat) || str(r.donViCoSo),
      heSoQuyDoiUom: num(r.heSoQuyDoiUom) || 1,
      soLuongUomDeXuat: num(r.soLuongUomDeXuat) || 1,
      soLuongCoSoTuongUng: num(r.soLuongCoSoTuongUng ?? r.slDeXuat),
      danhSachUom: Array.isArray(r.danhSachUom)
        ? (r.danhSachUom as RawObj[]).map((u) => ({
            id: str(u.id),
            tenDv: str(u.tenDv),
            heSoQuyDoi: num(u.heSoQuyDoi) || 1,
            laCoSo: Boolean(u.laCoSo),
            giaNhap: num(u.giaNhap),
          }))
        : [],
      mucDoUuTien:
        (str(r.mucDoUuTien) as 'KHAN_CAP' | 'NEN_NHAP' | 'THEO_DOI') || 'NEN_NHAP',
      lyDoDeXuat: str(r.lyDoDeXuat),
      nguonDeXuat:
        str(r.nguonDeXuat) === 'AI_AGENT' ? 'AI_AGENT' : 'CONG_THUC_NOI_BO',
    }));
  },
  async phanTichDeXuatBangAi(thamSo?: {
    soNgayDuTru?: number;
    ghiChuQuanLy?: string;
    khuVuc?: string;
    batTraCuuBenNgoai?: boolean;
  }): Promise<KetQuaPhanTichDeXuatAi> {
    const res = await httpClient.post<KetQuaPhanTichDeXuatAi>(
      '/mua-hang/de-xuat/phan-tich-ai',
      {
        soNgayDuTru: thamSo?.soNgayDuTru ?? 7,
        ...(thamSo?.ghiChuQuanLy?.trim() ? { ghiChuQuanLy: thamSo.ghiChuQuanLy.trim() } : {}),
        ...(thamSo?.khuVuc ? { khuVuc: thamSo.khuVuc } : {}),
        ...(thamSo?.batTraCuuBenNgoai !== undefined
          ? { batTraCuuBenNgoai: thamSo.batTraCuuBenNgoai }
          : {}),
      },
    );
    return res.data;
  },
  async layLichSuMuaHang(): Promise<RawObj[]> {
    const res = await httpClient.get<{ lichSuNhap?: RawObj[] } | RawObj[]>('/mua-hang/lich-su');
    return Array.isArray(res.data) ? res.data : res.data?.lichSuNhap || [];
  },
  async layCongNoNcc(): Promise<{ tongDuNo: number; danhSach: CongNoNccQt[] }> {
    const res = await httpClient.get<{ tongDuNoToanCuaHang?: number; danhSachNcc?: RawObj[] }>('/cong-no-ncc/tong-hop');
    const ds = res.data?.danhSachNcc || [];
    return {
      tongDuNo: num(res.data?.tongDuNoToanCuaHang),
      danhSach: ds.map((r) => {
        const ghiNo = num(r.tongGhiNo);
        const ghiGiam = num(r.tongGhiGiam);
        return {
          nccId: str(r.nccId),
          maNcc: str(r.maNcc),
          tenNcc: str(r.tenNcc),
          dieuKhoanTt: r.dieuKhoanTt != null ? str(r.dieuKhoanTt) : null,
          tongGhiNo: ghiNo,
          tongGhiGiam: ghiGiam,
          tongTraHang: num(r.tongTraHang),
          duNoHienTai: num(r.duNoHienTai, ghiNo - ghiGiam),
        };
      }),
    };
  },
  async thanhToanCongNoNcc(body: { nhaCungCapId: string; soTien: number; ghiChu?: string }) {
    const res = await httpClient.post('/cong-no-ncc/thanh-toan', {
      nccId: body.nhaCungCapId,
      soTien: body.soTien,
      ghiChu: body.ghiChu,
    });
    return res.data;
  },
  async layDonDatHang(trangThai?: string): Promise<DonDatHangQt[]> {
    const res = await httpClient.get<DonDatHangQt[]>('/don-dat-hang', {
      params: trangThai ? { trangThai } : undefined,
    });
    return res.data || [];
  },
  async taoDonDatHang(body: {
    nccId: string;
    ghiChu?: string;
    chiTietList: {
      hangHoaId: string;
      donViId?: string;
      slDat: number;
      donGiaDuKien?: number;
      slDeXuat?: number;
      daXemXet?: boolean;
    }[];
  }) {
    const res = await httpClient.post('/don-dat-hang', body);
    return res.data;
  },
  async capNhatDonDatHang(
    id: string,
    body: {
      ghiChu?: string;
      daXemXetTatCa?: boolean;
      chiTietList?: {
        hangHoaId: string;
        donViId?: string;
        slDat: number;
        donGiaDuKien?: number;
        slDeXuat?: number;
        daXemXet?: boolean;
      }[];
    },
  ) {
    const res = await httpClient.patch(`/don-dat-hang/${id}`, body);
    return res.data;
  },
  async guiDonDatHang(
    id: string,
    body: { kenhGui: 'ZALO' | 'PDF'; xacNhanDaXemXet?: boolean },
  ) {
    const res = await httpClient.post<{
      maDon: string;
      trangThai: string;
      kenhGui: string;
      guiLuc: string;
      textTemplateZalo: string;
      pdfMetadata: { tieuDe: string; nhaCungCap: string; tongTien: number; soDong: number };
    }>(`/don-dat-hang/${id}/gui`, body);
    return res.data;
  },
  async huyDonDatHang(id: string) {
    const res = await httpClient.post(`/don-dat-hang/${id}/huy`);
    return res.data;
  },
  async yeuCauBoSungDonHang(id: string, ghiChu: string) {
    const res = await httpClient.post(`/don-dat-hang/${id}/yeu-cau-bo-sung`, { ghiChu });
    return res.data;
  },
  async layPhieuNhanHang(donDatHangId?: string): Promise<PhieuNhanHangQt[]> {
    const res = await httpClient.get<PhieuNhanHangQt[]>('/phieu-nhan-hang', {
      params: donDatHangId ? { donDatHangId } : undefined,
    });
    return res.data || [];
  },
  async taoPhieuNhanHang(
    body: {
      donDatHangId?: string;
      nccId: string;
      chiTietList: {
        hangHoaId: string;
        donViId?: string;
        slDat?: number;
        slThucNhan: number;
        slLoi?: number;
        loaiLoi?: 'HONG' | 'LOI';
        maLo?: string;
        hanSuDung?: string;
        mucCanhBao1?: number;
        mucCanhBao2?: number;
        giaNhap?: number;
      }[];
    },
    idempotencyKey?: string,
  ) {
    const res = await httpClient.post('/phieu-nhan-hang', body, {
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    });
    return res.data;
  },
  async doiSoatPhieuNhan(id: string) {
    const res = await httpClient.get<{
      phieuNhanId: string;
      maPhieu: string;
      donDatHangId: string | null;
      nccId: string;
      ketQua: string;
      coSaiHang: boolean;
      daDoiSoat: boolean;
      doiSoatLuc: string | null;
      tongTienNhap: number;
      dongDoiSoat: {
        chiTietId: string;
        hangHoaId: string;
        maHang: string;
        tenHang: string;
        loHangId: string | null;
        maLo: string | null;
        hanSuDung: string | null;
        slDat: number;
        slThucNhan: number;
        slTongGiao: number;
        slNhapKho: number;
        slThieu: number;
        slLoi: number;
        loaiLoi: string | null;
        giaNhap: number;
        thanhTien: number;
        laSaiHang: boolean;
        deXuatTraHang: boolean;
      }[];
    }>(`/phieu-nhan-hang/${id}/doi-soat`);
    return res.data;
  },
  async chotDoiSoatPhieuNhan(
    id: string,
    body: {
      chiTietList: {
        chiTietId?: string;
        hangHoaId: string;
        slThucNhan: number;
        slLoi?: number;
        loaiLoi?: 'HONG' | 'LOI';
        maLo?: string;
        hanSuDung?: string;
      }[];
    },
  ) {
    const res = await httpClient.post(`/phieu-nhan-hang/${id}/chot-doi-soat`, body);
    return res.data;
  },
  async nhapGiaPhieuNhan(
    id: string,
    body: {
      chiTietList: {
        chiTietId: string;
        donViId?: string;
        donGia?: number;
        thanhTien?: number;
      }[];
      choPhepCapNhatLai?: boolean;
      ghiChu?: string;
    },
  ) {
    const res = await httpClient.post(`/phieu-nhan-hang/${id}/nhap-gia`, body);
    return res.data;
  },
  async layPhieuTraHang(): Promise<PhieuTraHangQt[]> {
    const res = await httpClient.get<PhieuTraHangQt[]>('/phieu-tra-hang');
    return res.data || [];
  },
  async taoPhieuTraHang(body: {
    phieuNhanId: string;
    lyDo?: string;
    xacNhanNgay?: boolean;
    chiTietList: {
      hangHoaId: string;
      loHangId?: string;
      soLuong: number;
      lyDoTra: 'THIEU' | 'LOI' | 'SAI_HANG';
      donGia?: number;
    }[];
  }) {
    const res = await httpClient.post('/phieu-tra-hang', body);
    return res.data;
  },
  async xacNhanPhieuTraHang(id: string) {
    const res = await httpClient.post(`/phieu-tra-hang/${id}/xac-nhan`);
    return res.data;
  },

  // Kho, Lô FEFO & Cận date
  async layTonKho(): Promise<TonKhoQt[]> {
    const res = await httpClient.get<RawObj[]>('/ton-kho');
    return (res.data || []).map((r) => ({
      hangHoaId: str(r.hangHoaId),
      maHang: str(r.maHang),
      tenHang: str(r.tenHang),
      hinhAnh: r.hinhAnh != null ? str(r.hinhAnh) : null,
      hinhAnhMacDinhNhom: r.hinhAnhMacDinhNhom != null ? str(r.hinhAnhMacDinhNhom) : null,
      maNhom: r.maNhom != null ? str(r.maNhom) : null,
      tenNhom: r.tenNhom != null ? str(r.tenNhom) : null,
      loaiHang: str(r.loaiHang, 'THUONG'),
      donViCoSo: str(r.donViCoSo, 'Cái'),
      tonToiThieu: num(r.tonToiThieu),
      tongTonCoSo: num(r.tongTonCoSo),
      tongGiaTriTon: num(r.tongGiaTriTon),
    }));
  },
  async layLoHang(chiConTon = true, tuKhoa?: string): Promise<LoHangQt[]> {
    const res = await httpClient.get<RawObj[]>('/lo-hang', {
      params: {
        chiConTon,
        ...(tuKhoa?.trim() ? { tuKhoa: tuKhoa.trim() } : {}),
      },
    });
    return (res.data || []).map((r) => {
      const hh = (r.hang_hoa || r.hangHoa || {}) as RawObj;
      const nh = (hh.nhom_hang || {}) as RawObj;
      return {
        id: str(r.id),
        maLo: str(r.ma_lo ?? r.maLo),
        hangHoaId: str(r.hang_hoa_id ?? r.hangHoaId),
        tenHang: str(hh.ten_hang ?? hh.tenHang, str(r.hang_hoa_id)),
        maHang: str(hh.ma_hang ?? hh.maHang),
        hinhAnh: (r.hinhAnh ?? hh.hinh_anh ?? hh.hinhAnh) != null ? str(r.hinhAnh ?? hh.hinh_anh ?? hh.hinhAnh) : null,
        hinhAnhMacDinhNhom:
          (r.hinhAnhMacDinhNhom ?? nh.hinh_anh_mac_dinh) != null
            ? str(r.hinhAnhMacDinhNhom ?? nh.hinh_anh_mac_dinh)
            : null,
        maNhom: (r.maNhom ?? nh.ma_nhom) != null ? str(r.maNhom ?? nh.ma_nhom) : null,
        tenNhom: (r.tenNhom ?? nh.ten_nhom) != null ? str(r.tenNhom ?? nh.ten_nhom) : null,
        donViCoSo: str(hh.don_vi_co_so ?? hh.donViCoSo),
        ngayNhap: str(r.ngay_nhap ?? r.ngayNhap),
        hanSuDung: r.han_su_dung != null ? str(r.han_su_dung) : null,
        slTon: num(r.so_luong_ton ?? r.slTon),
        giaNhap: num(r.gia_von ?? r.giaNhap),
        mucCanhBao1: r.muc_canh_bao_1 != null ? num(r.muc_canh_bao_1) : null,
        mucCanhBao2: r.muc_canh_bao_2 != null ? num(r.muc_canh_bao_2) : null,
        trangThai: str(r.trang_thai ?? r.trangThai, 'CON_HANG'),
      };
    });
  },
  async capNhatMucCanhBaoLo(loId: string, mucCanhBao1: number, mucCanhBao2: number) {
    const res = await httpClient.patch(`/lo-hang/${loId}/muc-canh-bao`, {
      mucCanhBao1,
      mucCanhBao2,
    });
    return res.data;
  },
  async layCanhBaoKho(thamSo?: {
    nhomThongBao?: string;
    mucDoNghiemTrong?: string;
    daXem?: boolean;
  }): Promise<CanhBaoKhoQt[]> {
    const params: Record<string, string | boolean> = {};
    if (thamSo?.nhomThongBao && thamSo.nhomThongBao !== 'TAT_CA') {
      params.nhomThongBao = thamSo.nhomThongBao;
    }
    if (thamSo?.mucDoNghiemTrong && thamSo.mucDoNghiemTrong !== 'TAT_CA') {
      params.mucDoNghiemTrong = thamSo.mucDoNghiemTrong;
    }
    if (thamSo?.daXem !== undefined) {
      params.daXem = thamSo.daXem;
    }
    const res = await httpClient.get<RawObj[]>('/canh-bao', { params });
    return (res.data || []).map((r) => {
      const hh = (r.hang_hoa || {}) as RawObj;
      const nhHh = (hh.nhom_hang || {}) as RawObj;
      const lo = (r.lo_hang || {}) as RawObj;
      const nhomThongBao = str(
        r.nhomThongBao ?? r.nhom_thong_bao,
        'TON_KHO',
      ) as CanhBaoKhoQt['nhomThongBao'];
      const mucDoNghiemTrong = str(
        r.mucDoNghiemTrong ?? r.muc_do_nghiem_trong,
        'CANH_BAO',
      ) as CanhBaoKhoQt['mucDoNghiemTrong'];
      return {
        id: str(r.id),
        loai: str(r.loai),
        nhomThongBao,
        mucDoNghiemTrong,
        tieuDe: str(r.tieuDe ?? r.tieu_de, 'Thông báo hệ thống'),
        category: str(r.category, 'inventory') as CanhBaoKhoQt['category'],
        severity: str(r.severity, 'warning') as CanhBaoKhoQt['severity'],
        mucDo: str(r.muc_do ?? r.mucDo, 'CANH_BAO'),
        noiDung: str(r.noi_dung ?? r.noiDung),
        daXem: Boolean(r.da_xem ?? r.daXem),
        thoiGian: str(r.thoi_gian ?? r.tao_luc),
        tenHang: hh.ten_hang ? str(hh.ten_hang) : undefined,
        hinhAnh: (r.hinhAnh ?? hh.hinh_anh) != null ? str(r.hinhAnh ?? hh.hinh_anh) : null,
        hinhAnhMacDinhNhom:
          (r.hinhAnhMacDinhNhom ?? nhHh.hinh_anh_mac_dinh) != null
            ? str(r.hinhAnhMacDinhNhom ?? nhHh.hinh_anh_mac_dinh)
            : null,
        maNhom: (r.maNhom ?? nhHh.ma_nhom) != null ? str(r.maNhom ?? nhHh.ma_nhom) : null,
        tenNhom: (r.tenNhom ?? nhHh.ten_nhom) != null ? str(r.tenNhom ?? nhHh.ten_nhom) : null,
        maLo: lo.ma_lo ? str(lo.ma_lo) : undefined,
        soNgayConLai: r.so_ngay_con_lai != null ? num(r.so_ngay_con_lai) : null,
      };
    });
  },
  async layThongKeCanhBao(): Promise<ThongKeThongBaoQt> {
    const res = await httpClient.get<ThongKeThongBaoQt>('/canh-bao/thong-ke');
    return res.data;
  },
  async danhDauCanhBaoDaXem(id: string) {
    const res = await httpClient.patch(`/canh-bao/${id}/da-xem`);
    return res.data;
  },
  async danhDauCanhBaoDaXemTatCa(nhomThongBao?: string) {
    const body =
      nhomThongBao && nhomThongBao !== 'TAT_CA' ? { nhomThongBao } : {};
    const res = await httpClient.post('/canh-bao/da-xem-tat-ca', body);
    return res.data;
  },
  async xoaCanhBao(id: string) {
    const res = await httpClient.delete<{ daXoa: number; id: string }>(`/canh-bao/${id}`);
    return res.data;
  },
  async xoaHangLoatCanhBao(chiDaXem = false, nhomThongBao?: string) {
    const params: Record<string, string> = {};
    if (chiDaXem) params.chiDaXem = 'true';
    if (nhomThongBao && nhomThongBao !== 'TAT_CA') {
      params.nhomThongBao = nhomThongBao;
    }
    const res = await httpClient.delete<{ daXoa: number }>('/canh-bao', { params });
    return res.data;
  },
  async layPhieuHuyHang(): Promise<PhieuHuyHangQt[]> {
    const res = await httpClient.get<RawObj[]>('/phieu-huy-hang');
    return (res.data || []).map((r) => {
      const nl = (r.nguoi_lap || {}) as RawObj;
      return {
        id: str(r.id),
        maPhieu: str(r.ma_phieu ?? r.maPhieu),
        thoiGian: str(r.thoi_gian ?? r.tao_luc),
        lyDo: str(r.ly_do ?? r.lyDo),
        chiPhiHaoHut: num(r.chi_phi_hao_hut ?? r.chiPhiHaoHut),
        trangThai: str(r.trang_thai ?? r.trangThai),
        nguoiLap: nl.ho_ten ? str(nl.ho_ten) : undefined,
      };
    });
  },
  async taoPhieuHuyHang(
    body: {
      lyDo?: string;
      dong: Array<{
        loHangId: string;
        soLuong: number;
        lyDoChiTiet: 'HET_HAN' | 'LOI';
      }>;
    },
    idempotencyKey?: string,
  ): Promise<{ id: string; maPhieu: string; trangThai: string; chiPhiHaoHut: number }> {
    const key =
      idempotencyKey ||
      (typeof globalThis.crypto?.randomUUID === 'function'
        ? globalThis.crypto.randomUUID()
        : `phh-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
    const res = await httpClient.post<RawObj>('/phieu-huy-hang', body, {
      headers: { 'Idempotency-Key': key },
    });
    const d = res.data || {};
    return {
      id: str(d.id),
      maPhieu: str(d.ma_phieu ?? d.maPhieu),
      trangThai: str(d.trang_thai ?? d.trangThai),
      chiPhiHaoHut: num(d.chi_phi_hao_hut ?? d.chiPhiHaoHut),
    };
  },
  async layChiTietPhieuHuyHang(id: string): Promise<{
    id: string;
    maPhieu: string;
    thoiGian: string;
    lyDo: string;
    chiPhiHaoHut: number;
    trangThai: string;
    nguoiLap?: string;
    nguoiXacNhan?: string;
    chiTietList: Array<{
      id: string;
      maHang: string;
      tenHang: string;
      hinhAnh?: string | null;
      hinhAnhMacDinhNhom?: string | null;
      maNhom?: string | null;
      tenNhom?: string | null;
      donViCoSo: string;
      maLo: string;
      hanSuDung: string | null;
      soLuong: number;
      giaVon: number;
      thanhTienHaoHut: number;
      lyDoChiTiet: string;
    }>;
  }> {
    const res = await httpClient.get<RawObj>(`/phieu-huy-hang/${id}`);
    const r = res.data || {};
    const nl = (r.nguoi_lap || {}) as RawObj;
    const nxn = (r.nguoi_xac_nhan || {}) as RawObj;
    const cts = Array.isArray(r.chi_tiet_huys) ? (r.chi_tiet_huys as RawObj[]) : [];
    return {
      id: str(r.id),
      maPhieu: str(r.ma_phieu ?? r.maPhieu),
      thoiGian: str(r.thoi_gian ?? r.tao_luc),
      lyDo: str(r.ly_do ?? r.lyDo),
      chiPhiHaoHut: num(r.chi_phi_hao_hut ?? r.chiPhiHaoHut),
      trangThai: str(r.trang_thai ?? r.trangThai),
      nguoiLap: nl.ho_ten ? str(nl.ho_ten) : undefined,
      nguoiXacNhan: nxn.ho_ten ? str(nxn.ho_ten) : undefined,
      chiTietList: cts.map((ct) => {
        const lo = (ct.lo_hang || {}) as RawObj;
        const hh = (lo.hang_hoa || {}) as RawObj;
        const nhHh = (hh.nhom_hang || {}) as RawObj;
        const sl = num(ct.so_luong ?? ct.soLuong);
        const gv = num(ct.gia_von ?? ct.giaVon ?? lo.gia_von);
        return {
          id: str(ct.id),
          maHang: str(hh.ma_hang),
          tenHang: str(hh.ten_hang),
          hinhAnh: hh.hinh_anh != null ? str(hh.hinh_anh) : null,
          hinhAnhMacDinhNhom: nhHh.hinh_anh_mac_dinh != null ? str(nhHh.hinh_anh_mac_dinh) : null,
          maNhom: nhHh.ma_nhom != null ? str(nhHh.ma_nhom) : null,
          tenNhom: nhHh.ten_nhom != null ? str(nhHh.ten_nhom) : null,
          donViCoSo: str(hh.don_vi_co_so, 'Cái'),
          maLo: str(lo.ma_lo),
          hanSuDung: lo.han_su_dung != null ? str(lo.han_su_dung) : null,
          soLuong: sl,
          giaVon: gv,
          thanhTienHaoHut: Math.round(sl * gv),
          lyDoChiTiet: str(ct.ly_do_chi_tiet ?? ct.lyDoChiTiet, 'HET_HAN'),
        };
      }),
    };
  },
  async xacNhanPhieuHuyHang(id: string) {
    const res = await httpClient.post(`/phieu-huy-hang/${id}/xac-nhan`);
    return res.data;
  },
  async huyPhieuHuyHang(id: string) {
    const res = await httpClient.post(`/phieu-huy-hang/${id}/huy-phieu`);
    return res.data;
  },

  // Khuyến mãi
  async layKhuyenMai(chiLayDaXoa = false): Promise<KhuyenMaiQt[]> {
    const res = await httpClient.get<RawObj[]>('/khuyen-mai', {
      params: chiLayDaXoa ? { chiLayDaXoa: 'true' } : undefined,
    });
    return (res.data || []).map((r) => {
      const nh = (r.nhom_hang || r.nhomHang || {}) as RawObj;
      const hh = (r.hang_hoa || r.hangHoa || {}) as RawObj;
      const nhCuaHh = (hh.nhom_hang || {}) as RawObj;
      const loaiStr = str(r.loai);
      const donViGiamRaw = str(
        r.don_vi_giam ?? r.donViGiam,
        loaiStr === 'GIAM_PHAN_TRAM' ? 'PHAN_TRAM' : 'SO_TIEN',
      );
      const loaiDieuKienRaw = str(r.loai_dieu_kien ?? r.loaiDieuKien, 'TAT_CA');
      return {
        id: str(r.id),
        maKm: str(r.ma_km ?? r.maKm),
        tenKm: str(r.ten_km ?? r.tenKm),
        loai: loaiStr,
        donViGiam: donViGiamRaw === 'PHAN_TRAM' ? 'PHAN_TRAM' : 'SO_TIEN',
        mucGiam: num(r.muc_giam ?? r.mucGiam),
        mucGiamToiDa: r.muc_giam_toi_da != null ? num(r.muc_giam_toi_da) : null,
        loaiDieuKien: loaiDieuKienRaw === 'DON_TOI_THIEU' ? 'DON_TOI_THIEU' : 'TAT_CA',
        giaTriDonToiThieu: num(r.gia_tri_don_toi_thieu ?? r.giaTriDonToiThieu),
        ngayBd: str(r.ngay_bd ?? r.ngayBd),
        ngayKt: str(r.ngay_kt ?? r.ngayKt),
        apDungTheoLo: Boolean(r.ap_dung_theo_lo ?? r.apDungTheoLo),
        nhomHangId: (r.nhom_hang_id ?? r.nhomHangId) != null ? str(r.nhom_hang_id ?? r.nhomHangId) : null,
        tenNhom: nh.ten_nhom ? str(nh.ten_nhom) : (nhCuaHh.ten_nhom ? str(nhCuaHh.ten_nhom) : null),
        maNhom: nh.ma_nhom ? str(nh.ma_nhom) : (nhCuaHh.ma_nhom ? str(nhCuaHh.ma_nhom) : null),
        hinhAnhMacDinhNhom:
          (nh.hinh_anh_mac_dinh ?? nhCuaHh.hinh_anh_mac_dinh) != null
            ? str(nh.hinh_anh_mac_dinh ?? nhCuaHh.hinh_anh_mac_dinh)
            : null,
        hangHoaId: (r.hang_hoa_id ?? r.hangHoaId) != null ? str(r.hang_hoa_id ?? r.hangHoaId) : null,
        tenHang: hh.ten_hang ? str(hh.ten_hang) : null,
        hinhAnh: hh.hinh_anh != null ? str(hh.hinh_anh) : null,
        trangThai: str(r.trang_thai ?? r.trangThai),
        daXoaLuc: r.da_xoa_luc != null ? str(r.da_xoa_luc) : null,
      };
    });
  },
  async taoKhuyenMai(body: RawObj) {
    const res = await httpClient.post('/khuyen-mai', body);
    return res.data;
  },
  async capNhatKhuyenMai(id: string, body: RawObj) {
    const res = await httpClient.patch(`/khuyen-mai/${id}`, body);
    return res.data;
  },
  async xoaMemKhuyenMai(id: string) {
    const res = await httpClient.delete(`/khuyen-mai/${id}`);
    return res.data;
  },
  async khoiPhucKhuyenMai(id: string) {
    const res = await httpClient.post(`/khuyen-mai/${id}/khoi-phuc`);
    return res.data;
  },
  async xoaVinhVienKhuyenMai(id: string) {
    const res = await httpClient.delete(`/khuyen-mai/${id}/vinh-vien`);
    return res.data;
  },

  // Kiểm kê & Điều chỉnh
  async layKeHoachKiemKe(): Promise<KeHoachKiemKeQt[]> {
    const res = await httpClient.get<RawObj[]>('/ke-hoach-kiem-ke');
    return (res.data || []).map((r) => {
      const nh = (r.nhom_hang || {}) as RawObj;
      return {
        id: str(r.id),
        maKh: str(r.ma_kh ?? r.maKh),
        ngayBatDau: str(r.ngay_bat_dau ?? r.ngayBatDau),
        ngayKetThuc: str(r.ngay_ket_thuc ?? r.ngayKetThuc),
        loaiKiemKe: str(r.loai_kiem_ke ?? r.loaiKiemKe),
        khuVuc: r.khu_vuc != null ? str(r.khu_vuc) : null,
        nhomHangId: r.nhom_hang_id != null ? str(r.nhom_hang_id) : null,
        tenNhom: nh.ten_nhom ? str(nh.ten_nhom) : null,
      };
    });
  },
  async taoKeHoachKiemKe(body: RawObj) {
    const res = await httpClient.post('/ke-hoach-kiem-ke', body);
    return res.data;
  },
  async layPhieuKiemKe(loaiPhieu?: string): Promise<PhieuKiemKeQt[]> {
    const res = await httpClient.get<RawObj[]>('/phieu-kiem-ke', {
      params: loaiPhieu ? { loaiPhieu } : undefined,
    });
    return (res.data || []).map((r) => {
      const nk = (r.nguoi_kiem || {}) as RawObj;
      const kh = (r.ke_hoach || {}) as RawObj;
      const nh = (kh.nhom_hang || {}) as RawObj;
      const cnt = (r._count || {}) as RawObj;
      const pdcList = Array.isArray(r.phieu_dieu_chinhs)
        ? (r.phieu_dieu_chinhs as RawObj[]).map(chuanHoaPhieuDieuChinhQt)
        : [];
      return {
        id: str(r.id),
        maPhieu: str(r.ma_phieu ?? r.maPhieu),
        loaiPhieu: str(r.loaiPhieu ?? r.loai_phieu, 'DOT_XUAT'),
        caLamViecId: r.caLamViecId != null ? str(r.caLamViecId) : (r.ca_lam_viec_id != null ? str(r.ca_lam_viec_id) : null),
        maCa: r.maCa != null ? str(r.maCa) : null,
        mocKetCa: r.mocKetCa != null ? str(r.mocKetCa) : (r.moc_ket_ca != null ? str(r.moc_ket_ca) : null),
        tongSoDong: num(r.tongSoDong ?? cnt.chi_tiet_kiem_kes),
        soDongDaDem: num(r.soDongDaDem),
        soDongChenhLech: num(r.soDongChenhLech),
        loaiKiemKe: kh.loai_kiem_ke ? str(kh.loai_kiem_ke) : undefined,
        khuVuc: kh.khu_vuc != null ? str(kh.khu_vuc) : null,
        tenNhom: nh.ten_nhom ? str(nh.ten_nhom) : null,
        thoiGianBatDau: str(r.thoi_gian_bat_dau ?? r.tao_luc),
        chotLuc: r.chot_luc != null ? str(r.chot_luc) : null,
        trangThai: str(r.trang_thai ?? r.trangThai),
        nguoiKiem: nk.ho_ten ? str(nk.ho_ten) : undefined,
        soDong: num(r.tongSoDong ?? cnt.chi_tiet_kiem_kes),
        phieuDieuChinhs: pdcList,
      };
    });
  },
  async layChiTietPhieuKiemKe(id: string): Promise<PhieuKiemKeQt> {
    const res = await httpClient.get<RawObj>(`/phieu-kiem-ke/${id}`);
    const r = res.data || {};
    const nk = (r.nguoi_kiem || {}) as RawObj;
    const kh = (r.ke_hoach || {}) as RawObj;
    const nh = (kh.nhom_hang || {}) as RawObj;
    const chiTietsRaw = Array.isArray(r.chi_tiet_kiem_kes)
      ? (r.chi_tiet_kiem_kes as RawObj[])
      : [];
    const pdcList = Array.isArray(r.phieu_dieu_chinhs)
      ? (r.phieu_dieu_chinhs as RawObj[]).map(chuanHoaPhieuDieuChinhQt)
      : [];

    return {
      id: str(r.id),
      maPhieu: str(r.ma_phieu ?? r.maPhieu),
      loaiPhieu: str(r.loaiPhieu ?? r.loai_phieu, 'DOT_XUAT'),
      caLamViecId: r.caLamViecId != null ? str(r.caLamViecId) : (r.ca_lam_viec_id != null ? str(r.ca_lam_viec_id) : null),
      maCa: r.maCa != null ? str(r.maCa) : null,
      mocKetCa: r.mocKetCa != null ? str(r.mocKetCa) : (r.moc_ket_ca != null ? str(r.moc_ket_ca) : null),
      tongSoDong: num(r.tongSoDong, chiTietsRaw.length),
      soDongDaDem: num(r.soDongDaDem),
      soDongChenhLech: num(r.soDongChenhLech),
      loaiKiemKe: kh.loai_kiem_ke ? str(kh.loai_kiem_ke) : undefined,
      khuVuc: kh.khu_vuc != null ? str(kh.khu_vuc) : null,
      tenNhom: nh.ten_nhom ? str(nh.ten_nhom) : null,
      thoiGianBatDau: str(r.thoi_gian_bat_dau ?? r.tao_luc),
      chotLuc: r.chot_luc != null ? str(r.chot_luc) : null,
      trangThai: str(r.trang_thai ?? r.trangThai),
      nguoiKiem: nk.ho_ten ? str(nk.ho_ten) : undefined,
      soDong: chiTietsRaw.length,
      phieuDieuChinhs: pdcList,
      chiTietList: chiTietsRaw.map((ct) => {
        const hh = (ct.hang_hoa || {}) as RawObj;
        const nhCt = (hh.nhom_hang || {}) as RawObj;
        const lo = (ct.lo_hang || {}) as RawObj;
        const daDem = Boolean(ct.daDem ?? ct.thoi_gian_dem);
        const tonHeThong = num(ct.tonHeThong ?? ct.sl_so_sach ?? ct.ton_chot);
        const slThucTe = daDem ? num(ct.slThucTe ?? ct.sl_thuc_te, 0) : num(ct.slThucTe ?? ct.sl_thuc_te, tonHeThong);
        const chenhLech = daDem ? Number((slThucTe - tonHeThong).toFixed(3)) : 0;
        return {
          id: str(ct.id),
          hangHoaId: str(ct.hang_hoa_id ?? hh.id),
          loHangId: ct.lo_hang_id != null ? str(ct.lo_hang_id) : null,
          maHang: str(hh.ma_hang),
          tenHang: str(hh.ten_hang),
          hinhAnh: hh.hinh_anh != null ? str(hh.hinh_anh) : null,
          hinhAnhMacDinhNhom: nhCt.hinh_anh_mac_dinh != null ? str(nhCt.hinh_anh_mac_dinh) : null,
          maNhom: nhCt.ma_nhom != null ? str(nhCt.ma_nhom) : null,
          donViCoSo: str(hh.don_vi_co_so, 'Cái'),
          tenNhom: nhCt.ten_nhom
            ? str(nhCt.ten_nhom)
            : ct.tenNhom
              ? str(ct.tenNhom)
              : null,
          maLo: lo.ma_lo ? str(lo.ma_lo) : null,
          hanSuDung: lo.han_su_dung != null ? str(lo.han_su_dung) : null,
          trangThaiHanLo:
            (ct.trangThaiHanLo ?? lo.trang_thai) != null
              ? str(ct.trangThaiHanLo ?? lo.trang_thai)
              : null,
          soNgayConLai:
            ct.soNgayConLai != null ? num(ct.soNgayConLai) : null,
          tonHeThong,
          slThucTe,
          chenhLech,
          soLuongBanTrongCa: num(ct.soLuongBanTrongCa ?? ct.so_luong_ban_trong_ca),
          thoiDiemDem: ct.thoiDiemDem != null ? str(ct.thoiDiemDem) : (ct.thoi_gian_dem != null ? str(ct.thoi_gian_dem) : null),
          daDem,
          tonLyThuyetTaiThoiDiem: daDem ? num(ct.tonLyThuyetTaiThoiDiem ?? ct.sl_so_sach, tonHeThong) : null,
          ghiChu: ct.ghi_chu != null ? str(ct.ghi_chu) : null,
          danhSachMaVach: Array.isArray(ct.danhSachMaVach) ? (ct.danhSachMaVach as string[]) : [],
        };
      }),
    };
  },
  async taoPhieuKiemKeDotXuat(body: { nhomHangId?: string; khuVuc?: string }) {
    const res = await httpClient.post('/phieu-kiem-ke', body);
    return res.data;
  },
  async ghiNhanDemDongKiemKe(
    phieuId: string,
    dongId: string,
    body: { slThucTe: number; thoiDiemDem?: string; ghiChu?: string },
  ) {
    const res = await httpClient.patch(`/phieu-kiem-ke/${phieuId}/dong/${dongId}`, body);
    return res.data;
  },
  async guiDuyetPhieuKiemKe(phieuId: string, lyDo?: string) {
    const res = await httpClient.post(`/phieu-kiem-ke/${phieuId}/gui-duyet`, { lyDo });
    return res.data;
  },
  async canBangKhoKiemKe(id: string, lyDo?: string) {
    const res = await httpClient.post(`/phieu-kiem-ke/${id}/can-bang-kho`, {
      lyDo,
    });
    return res.data;
  },
  async layPhieuDieuChinh(): Promise<PhieuDieuChinhQt[]> {
    const res = await httpClient.get<RawObj[]>('/phieu-dieu-chinh');
    return (res.data || []).map(chuanHoaPhieuDieuChinhQt);
  },
  async taoPhieuDieuChinh(
    body: {
      lyDo: string;
      dong: Array<{
        hangHoaId: string;
        loHangId: string;
        slThucTe: number;
      }>;
    },
    idempotencyKey?: string,
  ): Promise<PhieuDieuChinhQt> {
    const key =
      idempotencyKey ||
      (typeof globalThis.crypto?.randomUUID === 'function'
        ? globalThis.crypto.randomUUID()
        : `pdc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
    const res = await httpClient.post<RawObj>('/phieu-dieu-chinh', body, {
      headers: { 'Idempotency-Key': key },
    });
    return chuanHoaPhieuDieuChinhQt(res.data || {});
  },
  async duyetPhieuDieuChinh(id: string, dongY: boolean, lyDoTuChoi?: string) {
    const url = dongY ? `/phieu-dieu-chinh/${id}/duyet` : `/phieu-dieu-chinh/${id}/khong-duyet`;
    const res = await httpClient.post(url, dongY ? {} : { lyDoTuChoi });
    return res.data;
  },

  // Ca làm việc & Hóa đơn
  async layDanhSachCa(): Promise<CaLamViecQt[]> {
    const res = await httpClient.get<RawObj[]>('/ca-lam-viec');
    return (res.data || []).map((r) => {
      const nv = (r.nhanVien || r.nguoiMo || {}) as RawObj;
      const dongDoiSoatRaw = Array.isArray(r.dongDoiSoat) ? (r.dongDoiSoat as RawObj[]) : [];
      const bbRaw = (r.bienBanKetCa || null) as RawObj | null;
      return {
        id: str(r.id),
        maCa: str(r.maCa),
        mayId: str(r.mayId),
        tenNhanVien: str(nv.hoTen ?? nv.ho_ten ?? nv.tenDangNhap, '—'),
        thoiGianMo: str(r.thoiGianMo),
        thoiGianKet: r.thoiGianKet != null ? str(r.thoiGianKet) : null,
        quyDauCa: num(r.quyDauCa),
        doanhThuTienMat: num(r.doanhThuTienMat),
        doanhThuChuyenKhoan: num(r.doanhThuChuyenKhoan),
        tongDoanhThuCa: num(r.tongDoanhThuCa),
        tienMatDemDuoc: r.tienMatDemDuoc != null ? num(r.tienMatDemDuoc) : null,
        tienDuKien: r.tienDuKien != null ? num(r.tienDuKien) : null,
        tienThucTe: r.tienThucTe != null ? num(r.tienThucTe) : null,
        chenhLech: r.chenhLech != null ? num(r.chenhLech) : null,
        lyDoChenhLech: r.lyDoChenhLech != null ? str(r.lyDoChenhLech) : null,
        trangThaiXuLyChenhLech: str(
          r.trangThaiXuLyChenhLech,
          'KHONG_CHENH_LECH',
        ) as CaLamViecQt['trangThaiXuLyChenhLech'],
        ghiChuXuLyChenhLech: r.ghiChuXuLyChenhLech != null ? str(r.ghiChuXuLyChenhLech) : null,
        thoiGianXacNhan: r.thoiGianXacNhan != null ? str(r.thoiGianXacNhan) : null,
        trangThai: str(r.trangThai),
        dongDoiSoat: dongDoiSoatRaw.map((d) => ({
          id: str(d.id),
          phuongThuc: str(d.phuongThuc),
          soTienHeThong: num(d.soTienHeThong),
          soTienThucTe: num(d.soTienThucTe),
          chenhLech: num(d.chenhLech),
          lyDoGiaiTrinh: d.lyDoGiaiTrinh != null ? str(d.lyDoGiaiTrinh) : null,
          daXacNhan: Boolean(d.daXacNhan),
        })),
        bienBanKetCa: bbRaw
          ? {
              maBb: str(bbRaw.maBb),
              tongDoanhThu: num(bbRaw.tongDoanhThu),
              tongChenhLech: num(bbRaw.tongChenhLech),
              ghiChu: bbRaw.ghiChu != null ? str(bbRaw.ghiChu) : null,
            }
          : null,
      };
    });
  },
  async xacNhanChenhLechCa(id: string, ghiChu?: string) {
    const res = await httpClient.post(`/ca-lam-viec/${id}/xac-nhan-chenh-lech`, { ghiChu });
    return res.data;
  },
  async xuLyChenhLechCa(
    id: string,
    body: {
      trangThaiXuLyChenhLech: 'CHUA_XU_LY' | 'DA_TIM_DU' | 'DA_XAC_NHAN_CHENH_LECH';
      ghiChuXuLyChenhLech?: string;
    },
  ) {
    const res = await httpClient.patch(`/ca-lam-viec/${id}/xu-ly-chenh-lech`, body);
    return res.data;
  },
  async xoaCaLamViec(id: string) {
    const res = await httpClient.delete<{ id: string; maCa: string; thongDiep: string }>(
      `/ca-lam-viec/${id}`,
    );
    return res.data;
  },
  async layDanhSachHoaDon(boLoc?: {
    loaiLoc?: 'NGAY' | 'THANG' | 'NAM';
    ngay?: string;
    thang?: string;
    nam?: string;
  }): Promise<HoaDonQt[]> {
    const params: Record<string, string> = {};
    if (boLoc?.loaiLoc) params.loaiLoc = boLoc.loaiLoc;
    if (boLoc?.ngay) params.ngay = boLoc.ngay;
    if (boLoc?.thang) params.thang = boLoc.thang;
    if (boLoc?.nam) params.nam = boLoc.nam;
    const res = await httpClient.get<RawObj[]>('/hoa-don', { params });
    return (res.data || []).map((r) => ({
      id: str(r.id),
      maHd: str(r.maHd),
      thoiGian: str(r.thoiGian),
      tenThuNgan: r.tenThuNgan != null ? str(r.tenThuNgan) : undefined,
      tongTien: num(r.tongTien),
      tienGiam: num(r.tienGiam),
      tienGiamVoucher: num(r.tienGiamVoucher),
      soTienPhaiTra: num(r.soTienPhaiTra),
      trangThai: str(r.trangThai),
    }));
  },
  async layChiTietHoaDon(id: string) {
    const res = await httpClient.get<{
      id: string;
      maHd: string;
      caId: string;
      mayId: string;
      tenThuNgan: string;
      khachHang: {
        id: string;
        maKh: string;
        hoTen: string | null;
        soDienThoai: string;
      } | null;
      thoiGian: string;
      trangThai: string;
      tongThanhTienGoc: number;
      tienGiam: number;
      tienGiamVoucher: number;
      soTienPhaiTra: number;
      diemDung: number;
      diemTich: number;
      soLanIn: number;
      chiTiet: {
        id: string;
        hangHoaId: string;
        maHang: string;
        maVach: string | null;
        tenHang: string;
        hinhAnh?: string | null;
        hinhAnhMacDinhNhom?: string | null;
        maNhom?: string | null;
        tenNhom?: string | null;
        donViId: string;
        tenDonVi: string;
        soLuong: number;
        donGia: number;
        giamGiaDong: number;
        tenKhuyenMai: string | null;
        thanhTien: number;
      }[];
      thanhToan: {
        id: string;
        phuongThuc: string;
        soTien: number;
        tienKhachDua?: number;
        tienThoiLai?: number;
      }[];
    }>(`/hoa-don/${id}`);
    return res.data;
  },

  // Khách hàng & Voucher
  async layKhachHang(tuKhoa?: string, chiLayDaXoa = false): Promise<KhachHangQt[]> {
    const res = await httpClient.get<{ duLieu?: RawObj[] } | RawObj[]>('/khach-hang', {
      params: {
        ...(tuKhoa ? { tuKhoa } : {}),
        ...(chiLayDaXoa ? { chiLayDaXoa: 'true' } : {}),
      },
    });
    const list = Array.isArray(res.data) ? res.data : res.data?.duLieu || [];
    return list.map((r) => ({
      id: str(r.id),
      maKh: str(r.ma_kh ?? r.maKh),
      hoTen: r.ho_ten != null ? str(r.ho_ten) : null,
      soDienThoai: str(r.so_dien_thoai ?? r.soDienThoai),
      diemHienCo: num(r.diem_hien_co ?? r.diemHienCo),
      hanSuDungDiem: r.han_su_dung_diem != null ? str(r.han_su_dung_diem) : (r.hanSuDungDiem != null ? str(r.hanSuDungDiem) : null),
      ngaySuDungDiemCuoi: r.ngay_su_dung_diem_cuoi != null ? str(r.ngay_su_dung_diem_cuoi) : null,
      trangThai: str(r.trang_thai ?? r.trangThai, 'HOAT_DONG'),
      taoLuc: str(r.tao_luc ?? r.taoLuc),
      daXoaLuc: r.da_xoa_luc != null ? str(r.da_xoa_luc) : null,
    }));
  },
  async taoKhachHang(body: { soDienThoai: string; hoTen?: string }) {
    const res = await httpClient.post('/khach-hang', { ...body, dongY: true });
    return res.data;
  },
  async capNhatKhachHang(id: string, body: { hoTen?: string; soDienThoai?: string }) {
    const res = await httpClient.patch(`/khach-hang/${id}`, body);
    return res.data;
  },
  async xoaMemKhachHang(id: string) {
    const res = await httpClient.delete(`/khach-hang/${id}`);
    return res.data;
  },
  async khoiPhucKhachHang(id: string) {
    const res = await httpClient.post(`/khach-hang/${id}/khoi-phuc`);
    return res.data;
  },
  async xoaVinhVienKhachHang(id: string) {
    const res = await httpClient.delete(`/khach-hang/${id}/vinh-vien`);
    return res.data;
  },
  async layMucVoucher(chiLayDaXoa = false): Promise<MucVoucherQt[]> {
    const res = await httpClient.get<RawObj[]>('/muc-voucher', {
      params: chiLayDaXoa ? { chiLayDaXoa: 'true' } : undefined,
    });
    return (res.data || []).map((r) => ({
      id: str(r.id),
      maMuc: str(r.ma_muc ?? r.maMuc),
      soDiemCan: num(r.so_diem_can ?? r.soDiemCan),
      soTienGiam: num(r.so_tien_giam ?? r.soTienGiam),
      kichHoat: Boolean(r.kich_hoat ?? r.kichHoat),
      daXoaLuc: r.da_xoa_luc != null ? str(r.da_xoa_luc) : null,
    }));
  },
  async taoMucVoucher(body: { maMuc?: string; soDiemCan: number; soTienGiam: number }) {
    const res = await httpClient.post('/muc-voucher', body);
    return res.data;
  },
  async capNhatMucVoucher(id: string, body: { soDiemCan?: number; soTienGiam?: number; kichHoat?: boolean }) {
    const res = await httpClient.patch(`/muc-voucher/${id}`, body);
    return res.data;
  },
  async xoaMemMucVoucher(id: string) {
    const res = await httpClient.delete(`/muc-voucher/${id}`);
    return res.data;
  },
  async khoiPhucMucVoucher(id: string) {
    const res = await httpClient.post(`/muc-voucher/${id}/khoi-phuc`);
    return res.data;
  },
  async xoaVinhVienMucVoucher(id: string) {
    const res = await httpClient.delete(`/muc-voucher/${id}/vinh-vien`);
    return res.data;
  },
  async dieuChinhDiemKhach(id: string, soDiem: number, lyDo: string) {
    const res = await httpClient.post(`/khach-hang/${id}/dieu-chinh-diem`, {
      soDiem,
      lyDo,
    });
    return res.data;
  },

  // Hệ thống & Vận hành
  async layVaiTro(): Promise<VaiTroQt[]> {
    const res = await httpClient.get<VaiTroQt[]>('/vai-tro');
    return res.data || [];
  },
  async layTaiKhoan(): Promise<TaiKhoanQt[]> {
    const res = await httpClient.get<RawObj[]>('/tai-khoan');
    return (res.data || []).map((r) => {
      const vt = (r.vai_tro || r.vaiTro || {}) as RawObj;
      return {
        id: str(r.id),
        maTk: str(r.ma_tk ?? r.maTk),
        hoTen: str(r.ho_ten ?? r.hoTen),
        tenDangNhap: str(r.ten_dang_nhap ?? r.tenDangNhap),
        soDienThoai: r.so_dien_thoai != null ? str(r.so_dien_thoai) : null,
        vaiTroId: str(vt.id),
        vaiTroMa: str(vt.ma),
        vaiTroTen: str(vt.ten, str(vt.ma, '—')),
        trangThai: str(r.trang_thai ?? r.trangThai, 'HOAT_DONG'),
        taoLuc: str(r.tao_luc ?? r.taoLuc),
      };
    });
  },
  async taoTaiKhoan(body: {
    hoTen: string;
    tenDangNhap: string;
    matKhau: string;
    vaiTroId: string;
    soDienThoai?: string;
    maPin?: string;
  }) {
    const res = await httpClient.post('/tai-khoan', body);
    return res.data;
  },
  async capNhatTaiKhoan(id: string, body: { hoTen?: string; vaiTroId?: string; soDienThoai?: string }) {
    const res = await httpClient.patch(`/tai-khoan/${id}`, body);
    return res.data;
  },
  async datLaiMatKhau(id: string, matKhauMoi: string) {
    const res = await httpClient.post(`/tai-khoan/${id}/dat-lai-mat-khau`, { matKhauMoi });
    return res.data;
  },
  async khoaMoTaiKhoan(id: string, khoa: boolean) {
    const res = await httpClient.post(`/tai-khoan/${id}/${khoa ? 'khoa' : 'mo-khoa'}`);
    return res.data;
  },
  async layNhatKyHeThong(): Promise<NhatKyHeThongQt[]> {
    const res = await httpClient.get<RawObj[]>('/nhat-ky-he-thong');
    return (res.data || []).map((r) => ({
      id: str(r.id),
      thoiGian: str(r.thoi_gian ?? r.thoiGian),
      hanhDong: str(r.hanh_dong ?? r.hanhDong),
      doiTuong: str(r.doi_tuong ?? r.doiTuong),
      lyDo: r.ly_do != null ? str(r.ly_do) : null,
      mayId: r.may_id != null ? str(r.may_id) : null,
    }));
  },
  async layCauHinh(): Promise<CauHinhQt[]> {
    const res = await httpClient.get<RawObj[]>('/cau-hinh');
    return (res.data || []).map((r) => ({
      nhom: str(r.nhom),
      tenThamSo: str(r.ten_tham_so ?? r.tenThamSo),
      giaTri: str(r.gia_tri ?? r.giaTri),
      kieu: str(r.kieu),
      moTa: r.mo_ta != null ? str(r.mo_ta) : null,
    }));
  },
  async capNhatCauHinh(tenThamSo: string, giaTri: string) {
    const res = await httpClient.put(`/cau-hinh/${tenThamSo}`, { giaTri });
    return res.data;
  },
  async capNhatCauHinhVanChuyen(body: {
    diaChiCuaHang: string;
    viDoCuaHang: number;
    kinhDoCuaHang: number;
    phiShipCoBan: number;
    kmCoBan: number;
    donGiaMoiKm: number;
    banKinhToiDaKm: number;
    nguongMienPhiShip: number;
  }) {
    const res = await httpClient.put('/cau-hinh/van-chuyen', body);
    return res.data;
  },
  async dinhViDiaChi(diaChi: string): Promise<{
    viDo: number;
    kinhDo: number;
    diaChiDayDu: string;
  }> {
    const res = await httpClient.post<{
      viDo: number;
      kinhDo: number;
      diaChiDayDu: string;
    }>('/cau-hinh/dinh-vi-dia-chi', { diaChi });
    return res.data;
  },
  async laySucKhoe() {
    const res = await httpClient.get<RawObj>('/suc-khoe');
    return res.data;
  },
  async layLanChayJob(): Promise<LanChayJobQt[]> {
    const res = await httpClient.get<RawObj[]>('/van-hanh/lan-chay-job');
    return (res.data || []).map((r) => ({
      id: str(r.id),
      tenJob: str(r.ten_job ?? r.tenJob),
      batDauLuc: str(r.bat_dau_luc ?? r.batDauLuc),
      ketThucLuc: r.ket_thuc_luc != null ? str(r.ket_thuc_luc) : null,
      trangThai: str(r.trang_thai ?? r.trangThai),
      thongDiepLoi: r.thong_diep_loi != null ? str(r.thong_diep_loi) : null,
    }));
  },
  async chayBuJobHomNay() {
    const res = await httpClient.post('/van-hanh/chay-bu-hom-nay');
    return res.data;
  },
  async dongBoOutbox() {
    const res = await httpClient.post('/van-hanh/dong-bo-outbox');
    return res.data;
  },
  async donDepThungRac() {
    const res = await httpClient.post('/van-hanh/don-dep-thung-rac');
    return res.data;
  },
  async layLichSuChatbot(phienId?: string) {
    const res = await httpClient.get<RawObj>('/chatbot/history', {
      params: phienId ? { phienId } : undefined,
    });
    const d = res.data || {};
    const mapPhien = (p: RawObj) => ({
      id: str(p.id),
      tieuDe: str(p.tieu_de ?? p.tieuDe, 'Cuộc trò chuyện mới'),
      taoLuc: str(p.tao_luc ?? p.taoLuc),
      capNhatLuc: str(p.cap_nhat_luc ?? p.capNhatLuc),
    });
    const mapTin = (t: RawObj) => ({
      id: str(t.id),
      vaiTro: str(t.vai_tro ?? t.vaiTro, 'TRO_LY') as 'NGUOI_DUNG' | 'TRO_LY',
      noiDung: str(t.noi_dung ?? t.noiDung),
      nguonXuLy: t.nguon_xu_ly != null ? str(t.nguon_xu_ly) : null,
      taoLuc: str(t.tao_luc ?? t.taoLuc),
    });
    return {
      phienHienTai: d.phienHienTai ? mapPhien(d.phienHienTai as RawObj) : null,
      danhSachPhien: Array.isArray(d.danhSachPhien)
        ? (d.danhSachPhien as RawObj[]).map(mapPhien)
        : [],
      tinNhans: Array.isArray(d.tinNhans)
        ? (d.tinNhans as RawObj[]).map(mapTin)
        : [],
    };
  },
  async guiTinNhanChatbot(noiDung: string, phienId?: string) {
    const res = await httpClient.post<RawObj>('/chatbot/message', {
      noiDung,
      ...(phienId ? { phienId } : {}),
    });
    const d = res.data || {};
    const mapTin = (t: RawObj) => ({
      id: str(t.id),
      vaiTro: str(t.vai_tro ?? t.vaiTro, 'TRO_LY') as 'NGUOI_DUNG' | 'TRO_LY',
      noiDung: str(t.noi_dung ?? t.noiDung),
      nguonXuLy: t.nguon_xu_ly != null ? str(t.nguon_xu_ly) : null,
      taoLuc: str(t.tao_luc ?? t.taoLuc),
    });
    return {
      phienId: str(d.phienId),
      tinNguoiDung: mapTin((d.tinNguoiDung || {}) as RawObj),
      tinTroLy: mapTin((d.tinTroLy || {}) as RawObj),
    };
  },
  async taoPhienChatbot() {
    const res = await httpClient.post<RawObj>('/chatbot/session');
    const p = res.data || {};
    return {
      id: str(p.id),
      tieuDe: str(p.tieu_de ?? p.tieuDe, 'Cuộc trò chuyện mới'),
      taoLuc: str(p.tao_luc ?? p.taoLuc),
      capNhatLuc: str(p.cap_nhat_luc ?? p.capNhatLuc),
    };
  },
  async xoaLichSuChatbot(phienId?: string) {
    const res = await httpClient.delete('/chatbot/history', {
      params: phienId ? { phienId } : undefined,
    });
    return res.data;
  },
  async layCauHinhChatbot() {
    const res = await httpClient.get<RawObj>('/chatbot/config');
    return res.data;
  },
  async capNhatPromptChatbot(systemPrompt: string) {
    const res = await httpClient.put<RawObj>('/chatbot/config', { systemPrompt });
    return res.data;
  },
  async xoaCacheChatbot() {
    const res = await httpClient.post('/chatbot/cache/clear');
    return res.data;
  },

  // Quản trị Đơn hàng Online (Website KeyMart)
  async layThongKeNhanhDonOnline(): Promise<import('../types').ThongKeDonOnlineQt> {
    const res = await httpClient.get<RawObj>('/don-hang-online/thong-ke-nhanh');
    const d = res.data || {};
    return {
      choXacNhan: num(d.choXacNhan),
      dangChuanBi: num(d.dangChuanBi),
      dangGiao: num(d.dangGiao),
      hoanThanh: num(d.hoanThanh),
      daHuy: num(d.daHuy),
      canXuLy: num(d.canXuLy),
    };
  },

  async layDanhSachDonOnline(thamSo?: {
    trangThai?: string;
    trangThaiThanhToan?: string;
    tuKhoa?: string;
    page?: number;
    limit?: number;
  }): Promise<import('../types').KetQuaDanhSachDonOnlineQt> {
    const res = await httpClient.get<import('../types').KetQuaDanhSachDonOnlineQt>(
      '/don-hang-online',
      { params: thamSo },
    );
    return res.data;
  },

  async layChiTietDonOnline(
    id: string,
  ): Promise<import('@sieuthi/shared').DonHangOnlineView> {
    const res = await httpClient.get<import('@sieuthi/shared').DonHangOnlineView>(
      `/don-hang-online/${id}`,
    );
    return res.data;
  },

  async chuyenTrangThaiDonOnline(
    id: string,
    body: {
      trangThaiMoi: 'DANG_CHUAN_BI' | 'DANG_GIAO' | 'HOAN_THANH' | 'DA_HUY';
      lyDoHuy?: string;
      choPhepDuoiGiaVon?: boolean;
    },
  ): Promise<import('@sieuthi/shared').DonHangOnlineView> {
    const res = await httpClient.patch<import('@sieuthi/shared').DonHangOnlineView>(
      `/don-hang-online/${id}/trang-thai`,
      {
        trangThai: body.trangThaiMoi,
        ...(body.lyDoHuy ? { lyDoHuy: body.lyDoHuy } : {}),
        ...(body.choPhepDuoiGiaVon !== undefined
          ? { choPhepDuoiGiaVon: body.choPhepDuoiGiaVon }
          : {}),
      },
    );
    return res.data;
  },

  async xacNhanThanhToanTayDonOnline(
    id: string,
    body: { lyDo: string; maThamChieuNganHang?: string },
  ): Promise<import('@sieuthi/shared').DonHangOnlineView> {
    const res = await httpClient.post<import('@sieuthi/shared').DonHangOnlineView>(
      `/don-hang-online/${id}/xac-nhan-thanh-toan`,
      body,
    );
    return res.data;
  },

  async layDanhSachDanhGiaSanPham(thamSo?: {
    trangThai?: string;
    soSao?: number;
    chuaPhanHoi?: boolean;
    tuKhoa?: string;
    page?: number;
    limit?: number;
  }): Promise<import('@sieuthi/shared').KetQuaDanhSachDanhGiaQuanTri> {
    const res = await httpClient.get<
      import('@sieuthi/shared').KetQuaDanhSachDanhGiaQuanTri
    >('/danh-gia-san-pham', {
      params: {
        ...(thamSo?.trangThai ? { trangThai: thamSo.trangThai } : {}),
        ...(thamSo?.soSao ? { soSao: thamSo.soSao } : {}),
        ...(thamSo?.chuaPhanHoi ? { chuaPhanHoi: 'true' } : {}),
        ...(thamSo?.tuKhoa ? { tuKhoa: thamSo.tuKhoa } : {}),
        page: thamSo?.page ?? 1,
        limit: thamSo?.limit ?? 15,
      },
    });
    return res.data;
  },

  async capNhatTrangThaiDanhGia(
    id: string,
    trangThai: 'HIEN_THI' | 'DA_AN',
  ): Promise<import('@sieuthi/shared').DanhGiaSanPhamQuanTriView> {
    const res = await httpClient.patch<
      import('@sieuthi/shared').DanhGiaSanPhamQuanTriView
    >(`/danh-gia-san-pham/${id}/trang-thai`, { trangThai });
    return res.data;
  },

  async phanHoiDanhGiaSanPham(
    id: string,
    phanHoiCuaHang: string,
  ): Promise<import('@sieuthi/shared').DanhGiaSanPhamQuanTriView> {
    const res = await httpClient.patch<
      import('@sieuthi/shared').DanhGiaSanPhamQuanTriView
    >(`/danh-gia-san-pham/${id}/phan-hoi`, { phanHoiCuaHang });
    return res.data;
  },

  async kiemTraSucKhoeHeThong(): Promise<{
    trangThai: string;
    csdl: string;
    phienBanApi?: string;
    soSuKienOutboxCho?: number;
    dungLuongDiaTrongMb?: number | null;
    thoiGianMayChu?: string;
  }> {
    const res = await httpClient.get<RawObj>('/suc-khoe');
    const d = (res.data || {}) as RawObj;
    const csdlObj = (d.csdl && typeof d.csdl === 'object' ? d.csdl : null) as RawObj | null;
    return {
      trangThai: str(d.trangThai ?? d.status, 'OK'),
      csdl: csdlObj ? str(csdlObj.trangThai, 'OK') : str(d.csdl, 'OK'),
      phienBanApi: str(d.phienBanApi ?? d.phienBan, '1.0.0'),
      soSuKienOutboxCho: num(d.soSuKienOutboxCho ?? d.outboxCho),
      dungLuongDiaTrongMb:
        d.dungLuongDiaTrongMb != null ? num(d.dungLuongDiaTrongMb) : null,
      thoiGianMayChu: str(d.thoiGianMayChu ?? d.thoiGian ?? new Date().toISOString()),
    };
  },

  async layTrangThaiAiHeThong(): Promise<{
    trangThai: string;
    sanSang: boolean;
    thongDiep?: string;
  }> {
    const res = await httpClient.get<RawObj>('/ai/trang-thai');
    const d = (res.data || {}) as RawObj;
    const tt = str(d.trangThai ?? d.trang_thai, 'CHUA_KET_NOI');
    return {
      trangThai: tt,
      sanSang: tt === 'SAN_SANG' || tt === 'TRUC_TUYEN' || Boolean(d.sanSang),
      thongDiep: d.thongDiep ? str(d.thongDiep) : undefined,
    };
  },
};
