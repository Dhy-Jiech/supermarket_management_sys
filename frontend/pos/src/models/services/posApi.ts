import type {
  KetQuaTraCuuHangHoaPos,
  KhuyenMaiPosXem,
  NhomHangPosTraCuu,
  SanPhamPosTraCuu,
  TrangThaiTonPos,
} from '@sieuthi/shared';
import type {
  BanChupDanhMucPos,
  CaLamViecPos,
  KetQuaKiemThuPos,
  KetQuaQrPos,
  NhatKyPosItem,
  NhomHangKiemThu,
  TaoHoaDonPayload,
  ThongTinKhachPos,
  ThongTinNguoiDungPos,
} from '../types';
import { goiApi } from './apiClient';
import { kiemThuNhanDienAi } from './aiApi';

export interface KetQuaDangNhap {
  accessToken: string;
  refreshToken: string;
  nguoiDung: ThongTinNguoiDungPos;
}

export interface KetQuaSucKhoe {
  trangThai: string;
  thoiGian: string;
  phienBanApi: string;
  phienBanToiThieuPos: string;
  csdl: string;
}

export interface KetQuaGiuDiem {
  id: string;
  khach_hang_id: string;
  muc_voucher_id: string;
  hoa_don_id: string;
  so_diem: number;
  het_han: string;
  trang_thai: string;
  soDuDiemSauKhiGiu: number;
}

export const posApi = {
  kiemTraSucKhoe(): Promise<KetQuaSucKhoe> {
    return goiApi<KetQuaSucKhoe>('/suc-khoe', { congKhai: true, timeoutMs: 3500 });
  },

  dangNhap(tenDangNhap: string, matKhau: string): Promise<KetQuaDangNhap> {
    return goiApi<KetQuaDangNhap>('/auth/dang-nhap', {
      method: 'POST',
      congKhai: true,
      body: { tenDangNhap, matKhau },
    });
  },

  dangXuat(): Promise<{ thongDiep: string }> {
    return goiApi<{ thongDiep: string }>('/auth/dang-xuat', {
      method: 'POST',
    });
  },

  duyetPin(maPin: string): Promise<{ tokenDuyet: string; hetHanSauGiay: number }> {
    return goiApi('/auth/duyet-pin', {
      method: 'POST',
      body: { maPin },
    });
  },

  layDanhMucPos(capNhatSau?: string): Promise<BanChupDanhMucPos> {
    const query = capNhatSau ? `?capNhatSau=${encodeURIComponent(capNhatSau)}` : '';
    return goiApi<BanChupDanhMucPos>(`/pos/danh-muc${query}`);
  },

  layNhomHangTraCuuPos(): Promise<NhomHangPosTraCuu[]> {
    return goiApi<NhomHangPosTraCuu[]>('/pos/nhom-hang');
  },

  traCuuHangHoaPos(params: {
    search?: string;
    danhMucId?: string;
    trangThaiTon?: TrangThaiTonPos;
    page?: number;
    limit?: number;
  }): Promise<KetQuaTraCuuHangHoaPos> {
    const sp = new URLSearchParams();
    if (params.search?.trim()) sp.set('search', params.search.trim());
    if (params.danhMucId) sp.set('danhMucId', params.danhMucId);
    if (params.trangThaiTon && params.trangThaiTon !== 'TAT_CA') {
      sp.set('trangThaiTon', params.trangThaiTon);
    }
    if (params.page) sp.set('page', String(params.page));
    if (params.limit) sp.set('limit', String(params.limit));
    const q = sp.toString();
    return goiApi<KetQuaTraCuuHangHoaPos>(`/pos/tra-cuu-hang-hoa${q ? `?${q}` : ''}`);
  },

  layChiTietTraCuuHangHoaPos(hangHoaId: string): Promise<SanPhamPosTraCuu> {
    return goiApi<SanPhamPosTraCuu>(`/pos/tra-cuu-hang-hoa/${encodeURIComponent(hangHoaId)}`);
  },

  layKhuyenMaiPos(params?: { search?: string; loai?: string }): Promise<KhuyenMaiPosXem[]> {
    const sp = new URLSearchParams();
    if (params?.search?.trim()) sp.set('search', params.search.trim());
    if (params?.loai && params.loai !== 'TAT_CA') sp.set('loai', params.loai);
    const q = sp.toString();
    return goiApi<KhuyenMaiPosXem[]>(`/pos/khuyen-mai${q ? `?${q}` : ''}`);
  },

  layCaHienTai(): Promise<CaLamViecPos | null> {
    return goiApi<CaLamViecPos | null>('/ca-lam-viec/hien-tai');
  },

  moCa(quyDauCa: number, mayId: string): Promise<CaLamViecPos> {
    return goiApi<CaLamViecPos>('/ca-lam-viec/mo', {
      method: 'POST',
      body: { quyDauCa, mayId },
    });
  },

  ketCa(
    caId: string,
    tienDem: { tienMat: number; chuyenKhoan?: number; mocKetCa?: string },
  ): Promise<Record<string, unknown>> {
    return goiApi(`/ca-lam-viec/${caId}/ket-ca`, {
      method: 'POST',
      body: {
        tienDem: tienDem.tienMat,
        tienChuyenKhoanThucTe: tienDem.chuyenKhoan,
        ...(tienDem.mocKetCa ? { mocKetCa: tienDem.mocKetCa } : {}),
      },
    });
  },

  giaiTrinhCa(
    caId: string,
    dong: Array<{ dongDoiSoatId: string; lyDo: string }>,
  ): Promise<Record<string, unknown>> {
    return goiApi(`/ca-lam-viec/${caId}/giai-trinh`, {
      method: 'POST',
      body: { dong },
    });
  },

  kiemTraTruocThanhToan(body: {
    caId: string;
    maMay: string;
    dong: Array<{
      dongId?: string;
      hangHoaId: string;
      donViId: string;
      soLuong: number;
      donGia: number;
      khuyenMaiId?: string;
    }>;
    khuyenMaiHoaDonId?: string;
  }): Promise<{ hopLe: boolean; tonKhoCapNhat?: Record<string, number> }> {
    return goiApi('/hoa-don/kiem-tra-truoc', {
      method: 'POST',
      body,
    });
  },

  chotHoaDon(
    payload: TaoHoaDonPayload,
    idempotencyKey: string,
    xTokenDuyet?: string | null,
  ): Promise<Record<string, unknown>> {
    return goiApi('/hoa-don', {
      method: 'POST',
      headers: {
        'Idempotency-Key': idempotencyKey,
        ...(xTokenDuyet ? { 'X-Token-Duyet': xTokenDuyet } : {}),
      },
      body: payload,
    });
  },

  inLaiHoaDon(hoaDonId: string): Promise<Record<string, unknown>> {
    return goiApi(`/hoa-don/${hoaDonId}/in-lai`, {
      method: 'POST',
    });
  },

  guiSuKienPos(
    danhSach: Array<Omit<NhatKyPosItem, 'id' | 'daDongBo'>>,
  ): Promise<{ soSuKienDaGhi: number }> {
    return goiApi('/nhat-ky/su-kien-pos', {
      method: 'POST',
      body: { suKien: danhSach },
    });
  },

  taoQrThanhToan(
    soTien: number,
    mayId: string,
    thamChieuHoaDon: string,
    idempotencyKey: string,
    hoaDon?: Record<string, unknown>,
  ): Promise<KetQuaQrPos> {
    return goiApi<KetQuaQrPos>('/thanh-toan/qr', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: {
        soTien,
        mayId,
        thamChieuHoaDon,
        ...(hoaDon ? { hoaDon } : {}),
      },
    });
  },

  layTrangThaiQr(qrId: string): Promise<KetQuaQrPos> {
    return goiApi<KetQuaQrPos>(`/thanh-toan/qr/${qrId}`);
  },

  xacNhanTayQr(qrId: string, lyDo: string): Promise<KetQuaQrPos> {
    return goiApi<KetQuaQrPos>(`/thanh-toan/qr/${qrId}/xac-nhan-tay`, {
      method: 'POST',
      body: { lyDo },
    });
  },

  huyQr(qrId: string): Promise<KetQuaQrPos> {
    return goiApi<KetQuaQrPos>(`/thanh-toan/qr/${qrId}/huy`, {
      method: 'POST',
    });
  },

  traCuuKhachTheoSdt(soDienThoai: string): Promise<ThongTinKhachPos> {
    return goiApi<ThongTinKhachPos>(
      `/khach-hang/tra-sdt/${encodeURIComponent(soDienThoai)}`,
    );
  },

  dangKyKhachHang(
    soDienThoai: string,
    hoTen?: string,
  ): Promise<{ id: string; ma_kh: string; so_dien_thoai: string; ho_ten: string | null; diem_hien_co: number }> {
    return goiApi('/khach-hang', {
      method: 'POST',
      body: { soDienThoai, hoTen, dongY: true },
    });
  },

  giuDiemVoucher(
    khachHangId: string,
    mucVoucherId: string,
    hoaDonId: string,
  ): Promise<KetQuaGiuDiem> {
    return goiApi<KetQuaGiuDiem>(`/khach-hang/${khachHangId}/giu-diem`, {
      method: 'POST',
      body: { mucVoucherId, hoaDonId },
    });
  },

  huyGiuDiem(giuId: string): Promise<Record<string, unknown>> {
    return goiApi(`/khach-hang/giu-diem/${giuId}/huy`, {
      method: 'POST',
    });
  },

  layNhomHang(): Promise<Array<{ id: string; ma_nhom: string; ten_nhom: string; kieu_kiem_ke?: 'NHANH' | 'CHI_TIET' }>> {
    return goiApi('/nhom-hang');
  },

  layKeHoachKiemKe(): Promise<Array<Record<string, unknown>>> {
    return goiApi('/ke-hoach-kiem-ke');
  },

  layPhieuKiemKe(): Promise<Array<Record<string, unknown>>> {
    return goiApi('/phieu-kiem-ke');
  },

  layChiTietPhieuKiemKe(id: string): Promise<Record<string, unknown>> {
    return goiApi(`/phieu-kiem-ke/${id}`);
  },

  taoPhieuKiemKe(body: {
    keHoachId?: string;
    nhomHangId?: string;
    khuVuc?: string;
    loaiKiemKe?: 'NHANH' | 'CHI_TIET';
  }): Promise<Record<string, unknown>> {
    return goiApi('/phieu-kiem-ke', {
      method: 'POST',
      body,
    });
  },

  capNhatDongKiemKe(
    phieuId: string,
    dong: Array<{
      id?: string;
      hangHoaId: string;
      loHangId?: string | null;
      slThucTe: number;
      thoiGianDem?: string;
      ghiChu?: string;
    }>,
  ): Promise<Record<string, unknown>> {
    return goiApi(`/phieu-kiem-ke/${phieuId}/dong`, {
      method: 'PUT',
      body: { dong },
    });
  },

  ghiNhanDemDongKiemKe(
    phieuId: string,
    dongId: string,
    body: { slThucTe: number; thoiDiemDem?: string; ghiChu?: string },
  ): Promise<Record<string, unknown>> {
    return goiApi(`/phieu-kiem-ke/${phieuId}/dong/${dongId}`, {
      method: 'PATCH',
      body,
    });
  },

  guiDuyetPhieuKiemKe(phieuId: string, lyDo?: string): Promise<Record<string, unknown>> {
    return goiApi(`/phieu-kiem-ke/${phieuId}/gui-duyet`, {
      method: 'POST',
      body: { lyDo },
    });
  },

  doiSoatPhieuKiemKe(phieuId: string): Promise<Record<string, unknown>> {
    return goiApi(`/phieu-kiem-ke/${phieuId}/doi-soat`, {
      method: 'POST',
    });
  },

  hoanTatPhieuKiemKe(phieuId: string): Promise<Record<string, unknown>> {
    return goiApi(`/phieu-kiem-ke/${phieuId}/hoan-tat`, {
      method: 'POST',
    });
  },

  layDanhSachLoHangConTon(tuKhoa?: string): Promise<Array<Record<string, unknown>>> {
    const sp = new URLSearchParams({ chiConTon: 'true' });
    if (tuKhoa?.trim()) sp.set('tuKhoa', tuKhoa.trim());
    return goiApi(`/lo-hang?${sp.toString()}`);
  },

  layDanhSachPhieuHuyHang(): Promise<Array<Record<string, unknown>>> {
    return goiApi('/phieu-huy-hang');
  },

  taoPhieuHuyHang(
    body: {
      lyDo?: string;
      dong: Array<{
        loHangId: string;
        soLuong: number;
        lyDoChiTiet: 'HET_HAN' | 'LOI';
      }>;
    },
    idempotencyKey: string,
  ): Promise<{ id: string; ma_phieu?: string; maPhieu?: string; trang_thai?: string; trangThai?: string }> {
    return goiApi('/phieu-huy-hang', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body,
    });
  },

  xacNhanPhieuHuyHang(id: string): Promise<Record<string, unknown>> {
    return goiApi(`/phieu-huy-hang/${id}/xac-nhan`, {
      method: 'POST',
    });
  },

  quetMaVach(maVach: string): Promise<{
    hangHoaId: string;
    donViId: string;
    maHang: string;
    tenHang: string;
    maVach: string;
    hinhAnh?: string | null;
    nhomHangId: string;
    maNhom?: string;
    tenNhom: string;
    hinhAnhMacDinhNhom?: string | null;
    loaiHang: string;
    donViCoSo: string;
    tenDonVi: string;
    heSoQuyDoi: number;
    giaBan: number;
    laCoSo: boolean;
    tongTon: number;
    trangThai?: string;
    trangThaiSanPham?: string;
    trangThaiNhom?: string;
    choPhepBan?: boolean;
    lyDoNgungBan?: string;
    nguonTraCuu: 'NOI_BO' | 'MO_RONG';
  }> {
    return goiApi(`/hang-hoa/quet-ma-vach/${encodeURIComponent(maVach)}`);
  },

  layLoHangPos(params?: {
    chiConTon?: boolean;
    tuKhoa?: string;
  }): Promise<Array<Record<string, unknown>>> {
    const sp = new URLSearchParams();
    if (params?.chiConTon !== undefined) {
      sp.set('chiConTon', params.chiConTon ? 'true' : 'false');
    }
    if (params?.tuKhoa?.trim()) {
      sp.set('tuKhoa', params.tuKhoa.trim());
    }
    const q = sp.toString();
    return goiApi<Array<Record<string, unknown>>>(`/lo-hang${q ? `?${q}` : ''}`);
  },

  taoPhieuDieuChinh(
    body: {
      phieuKiemKeId?: string;
      lyDo: string;
      dong: Array<{
        hangHoaId: string;
        loHangId?: string | null;
        chenhLech?: number;
        slThucTe?: number;
        ghiChu?: string;
      }>;
    },
    idempotencyKey: string,
  ): Promise<Record<string, unknown>> {
    return goiApi('/phieu-dieu-chinh', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body,
    });
  },

  duyetPhieuDieuChinhPos(id: string): Promise<Record<string, unknown>> {
    return goiApi(`/phieu-dieu-chinh/${encodeURIComponent(id)}/duyet`, {
      method: 'POST',
      body: {},
    });
  },

  canBangKhoKiemKe(
    phieuId: string,
    body: {
      lyDo?: string;
      dong?: Array<{
        id?: string;
        hangHoaId: string;
        loHangId?: string | null;
        slThucTe: number;
        thoiGianDem?: string;
        ghiChu?: string;
      }>;
    },
    idempotencyKey: string,
  ): Promise<Record<string, unknown>> {
    return goiApi(`/phieu-kiem-ke/${phieuId}/can-bang-kho`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body,
    });
  },

  kiemThuNhanDien(
    nhomHang: NhomHangKiemThu,
    anhBase64: string,
    maHang?: string,
  ): Promise<KetQuaKiemThuPos> {
    return kiemThuNhanDienAi(nhomHang, anhBase64, maHang);
  },

  layDonDatHangChoNhan(): Promise<
    Array<{
      id: string;
      maDon: string;
      trangThai: string;
      nccId: string;
      ncc: { id: string; maNcc: string; tenNcc: string } | null;
      chiTietList: Array<{
        hangHoaId: string;
        maHang: string;
        tenHang: string;
        donViCoSo: string;
        batBuocLo: boolean;
        batBuocHanDung: boolean;
        slDat: number;
        slDaNhan: number;
        slConLai: number;
        donGiaDuKien: number;
      }>;
    }>
  > {
    return goiApi('/don-dat-hang');
  },

  layNhaCungCapPos(): Promise<Array<{ id: string; ma_ncc?: string; maNcc?: string; ten_ncc?: string; tenNcc?: string }>> {
    return goiApi('/nha-cung-cap');
  },

  taoPhieuNhanHangPos(
    body: {
      donDatHangId?: string;
      nccId: string;
      chiTietList: Array<{
        hangHoaId: string;
        slDat?: number;
        slThucNhan: number;
        slLoi?: number;
        loaiLoi?: 'HONG' | 'LOI';
        maLo?: string;
        hanSuDung?: string;
      }>;
    },
    idempotencyKey: string,
  ): Promise<{ id: string; ma_phieu: string; ket_qua: string; trangThaiDonHang?: string; tongTienNhap: number }> {
    return goiApi('/phieu-nhan-hang', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body,
    });
  },
};

