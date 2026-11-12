import { httpClient } from './apiClient';
import type {
  CaLamViecQt,
  CanhBaoKhoQt,
  CauHinhQt,
  HangHoaQt,
  KhachHangQt,
  KhuyenMaiQt,
  LoHangQt,
  MucVoucherQt,
  NhaCungCapQt,
  NhomHangQt,
  TaiKhoanQt,
  ThongTinNguoiDungQt,
} from '../types';

export const quanTriApi = {
  // Auth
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

  // Báo cáo & Tổng quan
  async layBaoCaoDoanhThu(tuNgay?: string, denNgay?: string) {
    const res = await httpClient.get<Record<string, unknown>>('/bao-cao/doanh-thu', {
      params: { tuNgay, denNgay },
    });
    return res.data;
  },
  async layBaoCaoHangBan(tuNgay?: string, denNgay?: string) {
    const res = await httpClient.get<Record<string, unknown>>('/bao-cao/hang-ban', {
      params: { tuNgay, denNgay },
    });
    return res.data;
  },
  async layBaoCaoKho() {
    const res = await httpClient.get<Record<string, unknown>>('/bao-cao/kho');
    return res.data;
  },
  async layBaoCaoTaiChinh(tuNgay?: string, denNgay?: string) {
    const res = await httpClient.get<Record<string, unknown>>('/bao-cao/tai-chinh', {
      params: { tuNgay, denNgay },
    });
    return res.data;
  },
  async taiBaoCaoXuat(loai: string, dinhDang: 'xlsx' | 'pdf') {
    const res = await httpClient.get<Blob>('/bao-cao/xuat', {
      params: { loai, dinhDang },
      responseType: 'blob',
    });
    return res.data;
  },

  // Danh mục & Giá
  async layNhomHang() {
    const res = await httpClient.get<NhomHangQt[]>('/nhom-hang');
    return res.data;
  },
  async taoNhomHang(body: { maNhom: string; tenNhom: string; nguongAnToanMacDinh: number }) {
    const res = await httpClient.post<NhomHangQt>('/nhom-hang', body);
    return res.data;
  },
  async layHangHoa(tuKhoa?: string) {
    const res = await httpClient.get<HangHoaQt[] | { items: HangHoaQt[] }>('/hang-hoa', {
      params: tuKhoa ? { tuKhoa } : undefined,
    });
    return Array.isArray(res.data) ? res.data : res.data.items || [];
  },
  async taoHangHoa(body: Record<string, unknown>) {
    const res = await httpClient.post<HangHoaQt>('/hang-hoa', body);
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
  async layNhaCungCap() {
    const res = await httpClient.get<NhaCungCapQt[]>('/nha-cung-cap');
    return res.data;
  },
  async taoNhaCungCap(body: { maNcc: string; tenNcc: string; soDienThoai?: string; diaChi?: string }) {
    const res = await httpClient.post<NhaCungCapQt>('/nha-cung-cap', body);
    return res.data;
  },
  async layDeXuatMuaHang() {
    const res = await httpClient.get<Record<string, unknown>[]>('/mua-hang/de-xuat');
    return res.data;
  },
  async layLichSuMuaHang() {
    const res = await httpClient.get<Record<string, unknown>>('/mua-hang/lich-su');
    return res.data;
  },
  async layCongNoNcc() {
    const res = await httpClient.get<Record<string, unknown>[]>('/cong-no-ncc/tong-hop');
    return res.data;
  },
  async thanhToanCongNoNcc(body: { nhaCungCapId: string; soTien: number; ghiChu?: string }) {
    const res = await httpClient.post('/cong-no-ncc/thanh-toan', body);
    return res.data;
  },

  // Kho, Lô FEFO & Cận date
  async layTonKho() {
    const res = await httpClient.get<Record<string, unknown>[]>('/ton-kho');
    return res.data;
  },
  async layLoHang(chiConTon = true) {
    const res = await httpClient.get<LoHangQt[]>('/lo-hang', {
      params: { chiConTon },
    });
    return res.data;
  },
  async capNhatMucCanhBaoLo(loId: string, mucCanhBao1: number, mucCanhBao2: number) {
    const res = await httpClient.patch(`/lo-hang/${loId}/muc-canh-bao`, {
      mucCanhBao1,
      mucCanhBao2,
    });
    return res.data;
  },
  async layCanhBaoKho() {
    const res = await httpClient.get<CanhBaoKhoQt[]>('/canh-bao');
    return res.data;
  },
  async danhDauCanhBaoDaXem(id: string) {
    const res = await httpClient.patch(`/canh-bao/${id}/da-xem`);
    return res.data;
  },
  async laySoatHanHomNay() {
    const res = await httpClient.get<Record<string, unknown>>('/soat-han/hom-nay');
    return res.data;
  },
  async layPhieuHuyHang() {
    const res = await httpClient.get<Record<string, unknown>[]>('/phieu-huy-hang');
    return res.data;
  },

  // Khuyến mãi & Combo
  async layKhuyenMai() {
    const res = await httpClient.get<KhuyenMaiQt[]>('/khuyen-mai');
    return res.data;
  },
  async taoKhuyenMai(body: Record<string, unknown>) {
    const res = await httpClient.post<KhuyenMaiQt>('/khuyen-mai', body);
    return res.data;
  },
  async capNhatTrangThaiKm(id: string, trangThai: string) {
    const res = await httpClient.patch(`/khuyen-mai/${id}`, { trangThai });
    return res.data;
  },

  // Kiểm kê & Điều chỉnh
  async layKeHoachKiemKe() {
    const res = await httpClient.get<Record<string, unknown>[]>('/ke-hoach-kiem-ke');
    return res.data;
  },
  async layPhieuKiemKe() {
    const res = await httpClient.get<Record<string, unknown>[]>('/phieu-kiem-ke');
    return res.data;
  },
  async layPhieuDieuChinh() {
    const res = await httpClient.get<Record<string, unknown>[]>('/phieu-dieu-chinh');
    return res.data;
  },
  async duyetPhieuDieuChinh(id: string, dongY: boolean, lyDoTuChoi?: string) {
    const url = dongY ? `/phieu-dieu-chinh/${id}/duyet` : `/phieu-dieu-chinh/${id}/khong-duyet`;
    const res = await httpClient.post(url, dongY ? {} : { lyDoTuChoi });
    return res.data;
  },

  // Ca làm việc & Hóa đơn
  async layDanhSachCa() {
    const res = await httpClient.get<CaLamViecQt[]>('/ca-lam-viec');
    return res.data;
  },
  async layDanhSachHoaDon() {
    const res = await httpClient.get<Record<string, unknown>[]>('/hoa-don');
    return res.data;
  },

  // Khách hàng & Voucher
  async layKhachHang(tuKhoa?: string) {
    const res = await httpClient.get<KhachHangQt[]>('/khach-hang', {
      params: tuKhoa ? { tuKhoa } : undefined,
    });
    return res.data;
  },
  async layMucVoucher() {
    const res = await httpClient.get<MucVoucherQt[]>('/muc-voucher');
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
  async layTaiKhoan() {
    const res = await httpClient.get<TaiKhoanQt[]>('/tai-khoan');
    return res.data;
  },
  async khoaMoTaiKhoan(id: string, khoa: boolean) {
    const res = await httpClient.post(`/tai-khoan/${id}/${khoa ? 'khoa' : 'mo-khoa'}`);
    return res.data;
  },
  async layNhatKyHeThong() {
    const res = await httpClient.get<Record<string, unknown>[]>('/nhat-ky-he-thong');
    return res.data;
  },
  async layCauHinh() {
    const res = await httpClient.get<CauHinhQt[]>('/cau-hinh');
    return res.data;
  },
  async capNhatCauHinh(tenThamSo: string, giaTri: string) {
    const res = await httpClient.put(`/cau-hinh/${tenThamSo}`, { giaTri });
    return res.data;
  },
  async laySucKhoe() {
    const res = await httpClient.get<Record<string, unknown>>('/suc-khoe');
    return res.data;
  },
  async layLanChayJob() {
    const res = await httpClient.get<Record<string, unknown>>('/van-hanh/lan-chay-job');
    return res.data;
  },
  async chayBuJobHomNay() {
    const res = await httpClient.post('/van-hanh/chay-bu-hom-nay');
    return res.data;
  },
  async dongBoOutbox() {
    const res = await httpClient.post('/van-hanh/dong-bo-outbox');
    return res.data;
  },
};

