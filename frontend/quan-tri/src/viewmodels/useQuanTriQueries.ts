import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { message } from 'antd';
import { quanTriApi } from '../models/services/quanTriApi';

export function useTongQuanQueries(kichHoat = true) {
  const doanhThu = useQuery({
    queryKey: ['bao-cao', 'doanh-thu'],
    queryFn: () => quanTriApi.layBaoCaoDoanhThu(),
    enabled: kichHoat,
  });
  const kho = useQuery({
    queryKey: ['bao-cao', 'kho'],
    queryFn: () => quanTriApi.layBaoCaoKho(),
    enabled: kichHoat,
  });
  const hangBan = useQuery({
    queryKey: ['bao-cao', 'hang-ban'],
    queryFn: () => quanTriApi.layBaoCaoHangBan(),
    enabled: kichHoat,
  });
  const taiChinh = useQuery({
    queryKey: ['bao-cao', 'tai-chinh'],
    queryFn: () => quanTriApi.layBaoCaoTaiChinh(),
    enabled: kichHoat,
  });

  const xuatBaoCao = async (loai: string, dinhDang: 'xlsx' | 'pdf') => {
    try {
      const blob = await quanTriApi.taiBaoCaoXuat(loai, dinhDang);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bao-cao-${loai}.${dinhDang}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Không thể xuất báo cáo');
    }
  };

  return { doanhThu, kho, hangBan, taiChinh, xuatBaoCao };
}

export function useDanhMucQueries(tuKhoa?: string) {
  const qc = useQueryClient();
  const nhomHang = useQuery({
    queryKey: ['danh-muc', 'nhom-hang'],
    queryFn: () => quanTriApi.layNhomHang(),
  });
  const hangHoa = useQuery({
    queryKey: ['danh-muc', 'hang-hoa', tuKhoa || ''],
    queryFn: () => quanTriApi.layHangHoa(tuKhoa),
  });

  const doiGia = useMutation({
    mutationFn: (p: { donViId: string; giaMoi: number; lyDo: string }) =>
      quanTriApi.doiGiaDonVi(p.donViId, p.giaMoi, p.lyDo),
    onSuccess: () => {
      message.success('Đã cập nhật giá bán mới');
      void qc.invalidateQueries({ queryKey: ['danh-muc', 'hang-hoa'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const taoHangHoa = useMutation({
    mutationFn: (body: Record<string, unknown>) => quanTriApi.taoHangHoa(body),
    onSuccess: () => {
      message.success('Đã thêm hàng hóa mới');
      void qc.invalidateQueries({ queryKey: ['danh-muc', 'hang-hoa'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  return { nhomHang, hangHoa, doiGia, taoHangHoa };
}

export function useMuaHangQueries() {
  const qc = useQueryClient();
  const nhaCungCap = useQuery({
    queryKey: ['mua-hang', 'ncc'],
    queryFn: () => quanTriApi.layNhaCungCap(),
  });
  const deXuat = useQuery({
    queryKey: ['mua-hang', 'de-xuat'],
    queryFn: () => quanTriApi.layDeXuatMuaHang(),
  });
  const lichSu = useQuery({
    queryKey: ['mua-hang', 'lich-su'],
    queryFn: () => quanTriApi.layLichSuMuaHang(),
  });
  const congNo = useQuery({
    queryKey: ['mua-hang', 'cong-no'],
    queryFn: () => quanTriApi.layCongNoNcc(),
  });

  const taoNcc = useMutation({
    mutationFn: (body: { maNcc: string; tenNcc: string; soDienThoai?: string; diaChi?: string }) =>
      quanTriApi.taoNhaCungCap(body),
    onSuccess: () => {
      message.success('Đã thêm nhà cung cấp');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const thanhToanNo = useMutation({
    mutationFn: (body: { nhaCungCapId: string; soTien: number; ghiChu?: string }) =>
      quanTriApi.thanhToanCongNoNcc(body),
    onSuccess: () => {
      message.success('Đã ghi nhận thanh toán công nợ NCC');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  return { nhaCungCap, deXuat, lichSu, congNo, taoNcc, thanhToanNo };
}

export function useKhoCanDateQueries() {
  const qc = useQueryClient();
  const tonKho = useQuery({ queryKey: ['kho', 'ton-kho'], queryFn: () => quanTriApi.layTonKho() });
  const loHang = useQuery({ queryKey: ['kho', 'lo-hang'], queryFn: () => quanTriApi.layLoHang(true) });
  const canhBao = useQuery({ queryKey: ['kho', 'canh-bao'], queryFn: () => quanTriApi.layCanhBaoKho() });
  const phieuHuy = useQuery({ queryKey: ['kho', 'phieu-huy'], queryFn: () => quanTriApi.layPhieuHuyHang() });

  const capNhatMucCanhBao = useMutation({
    mutationFn: (p: { loId: string; mucCanhBao1: number; mucCanhBao2: number }) =>
      quanTriApi.capNhatMucCanhBaoLo(p.loId, p.mucCanhBao1, p.mucCanhBao2),
    onSuccess: () => {
      message.success('Đã cập nhật mức cảnh báo hạn lô hàng');
      void qc.invalidateQueries({ queryKey: ['kho'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const danhDauDaXem = useMutation({
    mutationFn: (id: string) => quanTriApi.danhDauCanhBaoDaXem(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['kho', 'canh-bao'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  return { tonKho, loHang, canhBao, phieuHuy, capNhatMucCanhBao, danhDauDaXem };
}

export function useKhuyenMaiQueries() {
  const qc = useQueryClient();
  const khuyenMai = useQuery({
    queryKey: ['khuyen-mai', 'list'],
    queryFn: () => quanTriApi.layKhuyenMai(),
  });
  const doiTrangThai = useMutation({
    mutationFn: (p: { id: string; trangThai: string }) =>
      quanTriApi.capNhatTrangThaiKm(p.id, p.trangThai),
    onSuccess: () => {
      message.success('Đã cập nhật trạng thái khuyến mãi');
      void qc.invalidateQueries({ queryKey: ['khuyen-mai'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  return { khuyenMai, doiTrangThai };
}

export function useKiemKeQueries() {
  const qc = useQueryClient();
  const keHoach = useQuery({ queryKey: ['kiem-ke', 'ke-hoach'], queryFn: () => quanTriApi.layKeHoachKiemKe() });
  const phieuKiemKe = useQuery({ queryKey: ['kiem-ke', 'phieu'], queryFn: () => quanTriApi.layPhieuKiemKe() });
  const phieuDieuChinh = useQuery({ queryKey: ['kiem-ke', 'dieu-chinh'], queryFn: () => quanTriApi.layPhieuDieuChinh() });

  const duyetDieuChinh = useMutation({
    mutationFn: (p: { id: string; dongY: boolean; lyDoTuChoi?: string }) =>
      quanTriApi.duyetPhieuDieuChinh(p.id, p.dongY, p.lyDoTuChoi),
    onSuccess: () => {
      message.success('Đã xử lý phiếu điều chỉnh tồn kho');
      void qc.invalidateQueries({ queryKey: ['kiem-ke'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  return { keHoach, phieuKiemKe, phieuDieuChinh, duyetDieuChinh };
}

export function useCaVaHoaDonQueries() {
  const caLamViec = useQuery({ queryKey: ['ca-lam-viec', 'list'], queryFn: () => quanTriApi.layDanhSachCa() });
  const hoaDon = useQuery({ queryKey: ['hoa-don', 'list'], queryFn: () => quanTriApi.layDanhSachHoaDon() });
  return { caLamViec, hoaDon };
}

export function useKhachHangQueries(tuKhoa?: string) {
  const qc = useQueryClient();
  const khachHang = useQuery({
    queryKey: ['khach-hang', 'list', tuKhoa || ''],
    queryFn: () => quanTriApi.layKhachHang(tuKhoa),
  });
  const mucVoucher = useQuery({
    queryKey: ['khach-hang', 'muc-voucher'],
    queryFn: () => quanTriApi.layMucVoucher(),
  });
  const dieuChinhDiem = useMutation({
    mutationFn: (p: { id: string; soDiem: number; lyDo: string }) =>
      quanTriApi.dieuChinhDiemKhach(p.id, p.soDiem, p.lyDo),
    onSuccess: () => {
      message.success('Đã điều chỉnh điểm khách hàng');
      void qc.invalidateQueries({ queryKey: ['khach-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  return { khachHang, mucVoucher, dieuChinhDiem };
}

export function useHeThongVanHanhQueries() {
  const qc = useQueryClient();
  const taiKhoan = useQuery({ queryKey: ['he-thong', 'tai-khoan'], queryFn: () => quanTriApi.layTaiKhoan() });
  const nhatKy = useQuery({ queryKey: ['he-thong', 'nhat-ky'], queryFn: () => quanTriApi.layNhatKyHeThong() });
  const cauHinh = useQuery({ queryKey: ['he-thong', 'cau-hinh'], queryFn: () => quanTriApi.layCauHinh() });
  const sucKhoe = useQuery({ queryKey: ['van-hanh', 'suc-khoe'], queryFn: () => quanTriApi.laySucKhoe() });
  const lanChayJob = useQuery({ queryKey: ['van-hanh', 'jobs'], queryFn: () => quanTriApi.layLanChayJob() });

  const khoaMoTaiKhoan = useMutation({
    mutationFn: (p: { id: string; khoa: boolean }) => quanTriApi.khoaMoTaiKhoan(p.id, p.khoa),
    onSuccess: () => {
      message.success('Đã cập nhật trạng thái tài khoản');
      void qc.invalidateQueries({ queryKey: ['he-thong', 'tai-khoan'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const capNhatCauHinh = useMutation({
    mutationFn: (p: { tenThamSo: string; giaTri: string }) =>
      quanTriApi.capNhatCauHinh(p.tenThamSo, p.giaTri),
    onSuccess: () => {
      message.success('Đã lưu tham số cấu hình');
      void qc.invalidateQueries({ queryKey: ['he-thong', 'cau-hinh'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const chayBuJob = useMutation({
    mutationFn: () => quanTriApi.chayBuJobHomNay(),
    onSuccess: () => {
      message.success('Đã kích hoạt chạy bù job vận hành hôm nay');
      void qc.invalidateQueries({ queryKey: ['van-hanh'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const dongBoOutbox = useMutation({
    mutationFn: () => quanTriApi.dongBoOutbox(),
    onSuccess: () => {
      message.success('Đã đồng bộ sự kiện outbox');
      void qc.invalidateQueries({ queryKey: ['van-hanh'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  return {
    taiKhoan,
    nhatKy,
    cauHinh,
    sucKhoe,
    lanChayJob,
    khoaMoTaiKhoan,
    capNhatCauHinh,
    chayBuJob,
    dongBoOutbox,
  };
}

