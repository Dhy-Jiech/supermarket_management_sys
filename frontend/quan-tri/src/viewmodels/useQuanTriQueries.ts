import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { message } from 'antd';
import { quanTriApi } from '../models/services/quanTriApi';

export function useTongQuanQueries(tuNgay?: string, denNgay?: string) {
  const doanhThu = useQuery({
    queryKey: ['bao-cao', 'doanh-thu', tuNgay || '', denNgay || ''],
    queryFn: () => quanTriApi.layBaoCaoDoanhThu(tuNgay, denNgay),
  });
  const kho = useQuery({
    queryKey: ['bao-cao', 'kho'],
    queryFn: () => quanTriApi.layBaoCaoKho(),
  });
  const hangBan = useQuery({
    queryKey: ['bao-cao', 'hang-ban', tuNgay || '', denNgay || ''],
    queryFn: () => quanTriApi.layBaoCaoHangBan(tuNgay, denNgay),
  });
  const taiChinh = useQuery({
    queryKey: ['bao-cao', 'tai-chinh', tuNgay || '', denNgay || ''],
    queryFn: () => quanTriApi.layBaoCaoTaiChinh(tuNgay, denNgay),
  });

  const xuatBaoCao = async (
    loai: 'doanh-thu' | 'hang-ban' | 'kho' | 'tai-chinh',
    dinhDang: 'xlsx' | 'pdf',
  ) => {
    try {
      const blob = await quanTriApi.taiBaoCaoXuat(loai, dinhDang, tuNgay, denNgay);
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

export function useBaoCaoPhanTichQueries(params: {
  tuNgay?: string;
  denNgay?: string;
  top?: number;
  tieuChiTop?: 'soLuong' | 'doanhThu';
  hangHoaId?: string;
  donViId?: string;
  coQuyenBanHangKho?: boolean;
  coQuyenTaiChinh?: boolean;
}) {
  const coBanHangKho = params.coQuyenBanHangKho ?? true;
  const coTaiChinh = params.coQuyenTaiChinh ?? true;

  const banHangHieuSuat = useQuery({
    queryKey: [
      'bao-cao',
      'ban-hang-hieu-suat',
      params.tuNgay || '',
      params.denNgay || '',
      params.top || 10,
      params.tieuChiTop || 'soLuong',
    ],
    queryFn: () =>
      quanTriApi.layBaoCaoBanHangHieuSuat({
        tuNgay: params.tuNgay,
        denNgay: params.denNgay,
        top: params.top,
        tieuChiTop: params.tieuChiTop,
      }),
    enabled: coBanHangKho,
  });

  const nhapHangNcc = useQuery({
    queryKey: [
      'bao-cao',
      'nhap-hang-ncc',
      params.tuNgay || '',
      params.denNgay || '',
    ],
    queryFn: () =>
      quanTriApi.layBaoCaoNhapHangNcc({
        tuNgay: params.tuNgay,
        denNgay: params.denNgay,
      }),
    enabled: coBanHangKho,
  });

  const bienDongGiaNhap = useQuery({
    queryKey: [
      'bao-cao',
      'bien-dong-gia-nhap',
      params.tuNgay || '',
      params.denNgay || '',
      params.hangHoaId || '',
      params.donViId || '',
    ],
    queryFn: () =>
      quanTriApi.layBaoCaoBienDongGiaNhap({
        tuNgay: params.tuNgay,
        denNgay: params.denNgay,
        hangHoaId: params.hangHoaId,
        donViId: params.donViId,
      }),
    enabled: coBanHangKho,
  });

  const tonKhoKiemKe = useQuery({
    queryKey: [
      'bao-cao',
      'ton-kho-kiem-ke',
      params.tuNgay || '',
      params.denNgay || '',
    ],
    queryFn: () =>
      quanTriApi.layBaoCaoTonKhoKiemKe({
        tuNgay: params.tuNgay,
        denNgay: params.denNgay,
      }),
    enabled: coBanHangKho,
  });

  const taiChinhLaiLo = useQuery({
    queryKey: [
      'bao-cao',
      'tai-chinh-lai-lo',
      params.tuNgay || '',
      params.denNgay || '',
    ],
    queryFn: () =>
      quanTriApi.layBaoCaoTaiChinhLaiLo({
        tuNgay: params.tuNgay,
        denNgay: params.denNgay,
      }),
    enabled: coTaiChinh,
  });

  const danhSachHangHoa = useQuery({
    queryKey: ['bao-cao', 'danh-sach-hang-hoa-loc'],
    queryFn: () => quanTriApi.layHangHoa(),
    enabled: coBanHangKho,
  });

  const xuatBaoCao = async (
    loai: 'doanh-thu' | 'hang-ban' | 'kho' | 'tai-chinh',
    dinhDang: 'xlsx' | 'pdf',
  ) => {
    try {
      const blob = await quanTriApi.taiBaoCaoXuat(
        loai,
        dinhDang,
        params.tuNgay,
        params.denNgay,
      );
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

  return {
    banHangHieuSuat,
    nhapHangNcc,
    bienDongGiaNhap,
    tonKhoKiemKe,
    taiChinhLaiLo,
    danhSachHangHoa,
    xuatBaoCao,
  };
}

export function useThongBaoHeaderQueries(boLoc?: {
  nhomThongBao?: string;
  mucDoNghiemTrong?: string;
  daXem?: boolean;
}) {
  const qc = useQueryClient();
  const canhBao = useQuery({
    queryKey: [
      'kho',
      'canh-bao',
      boLoc?.nhomThongBao || 'TAT_CA',
      boLoc?.mucDoNghiemTrong || 'TAT_CA',
      boLoc?.daXem ?? 'ALL',
    ],
    queryFn: () => quanTriApi.layCanhBaoKho(boLoc),
    refetchInterval: 60_000,
  });
  const thongKe = useQuery({
    queryKey: ['kho', 'canh-bao', 'thong-ke'],
    queryFn: () => quanTriApi.layThongKeCanhBao(),
    refetchInterval: 60_000,
  });
  const danhDauDaXem = useMutation({
    mutationFn: (id: string) => quanTriApi.danhDauCanhBaoDaXem(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['kho', 'canh-bao'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const danhDauDaXemTatCa = useMutation({
    mutationFn: (nhomThongBao?: string) =>
      quanTriApi.danhDauCanhBaoDaXemTatCa(nhomThongBao),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['kho', 'canh-bao'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const xoaCanhBao = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaCanhBao(id),
    onSuccess: () => {
      message.success('Đã xóa thông báo');
      void qc.invalidateQueries({ queryKey: ['kho', 'canh-bao'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const xoaHangLoatCanhBao = useMutation({
    mutationFn: (p: { chiDaXem?: boolean; nhomThongBao?: string }) =>
      quanTriApi.xoaHangLoatCanhBao(p.chiDaXem ?? false, p.nhomThongBao),
    onSuccess: (res, vars) => {
      message.success(
        vars.chiDaXem
          ? `Đã xóa ${res.daXoa} thông báo đã đọc`
          : `Đã xóa ${res.daXoa} thông báo`,
      );
      void qc.invalidateQueries({ queryKey: ['kho', 'canh-bao'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  return {
    canhBao,
    thongKe,
    danhDauDaXem,
    danhDauDaXemTatCa,
    xoaCanhBao,
    xoaHangLoatCanhBao,
  };
}

export function useDanhMucQueries(tuKhoa?: string, chiLayDaXoa = false) {
  const qc = useQueryClient();
  const nhomHang = useQuery({
    queryKey: ['danh-muc', 'nhom-hang', chiLayDaXoa],
    queryFn: () => quanTriApi.layNhomHang(chiLayDaXoa),
  });
  const hangHoa = useQuery({
    queryKey: ['danh-muc', 'hang-hoa', tuKhoa || '', chiLayDaXoa],
    queryFn: () => quanTriApi.layHangHoa(tuKhoa, chiLayDaXoa),
  });

  const taoNhomHang = useMutation({
    mutationFn: (body: {
      maNhom?: string;
      tenNhom: string;
      moTa?: string;
      hinhAnhMacDinh?: string | null;
      mucCanhBao1?: number;
      mucCanhBao2?: number;
    }) => quanTriApi.taoNhomHang(body),
    onSuccess: () => {
      message.success('Đã thêm nhóm hàng mới');
      void qc.invalidateQueries({ queryKey: ['danh-muc'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const capNhatNhomHang = useMutation({
    mutationFn: (p: {
      id: string;
      tenNhom?: string;
      moTa?: string;
      hinhAnhMacDinh?: string | null;
      mucCanhBao1?: number;
      mucCanhBao2?: number;
      trangThai?: string;
    }) =>
      quanTriApi.capNhatNhomHang(p.id, {
        tenNhom: p.tenNhom,
        moTa: p.moTa,
        hinhAnhMacDinh: p.hinhAnhMacDinh,
        mucCanhBao1: p.mucCanhBao1,
        mucCanhBao2: p.mucCanhBao2,
        trangThai: p.trangThai,
      }),
    onSuccess: () => {
      message.success('Đã cập nhật nhóm hàng');
      void qc.invalidateQueries({ queryKey: ['danh-muc'] });
    },
    onError: (err: Error) => message.error(err.message),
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

  const capNhatHangHoa = useMutation({
    mutationFn: (p: { id: string; body: Record<string, unknown> }) =>
      quanTriApi.capNhatHangHoa(p.id, p.body),
    onSuccess: () => {
      message.success('Đã cập nhật hàng hóa');
      void qc.invalidateQueries({ queryKey: ['danh-muc', 'hang-hoa'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const capNhatDonViQuyDoi = useMutation({
    mutationFn: (p: {
      hangHoaId: string;
      danhSach: Parameters<typeof quanTriApi.capNhatDonViQuyDoi>[1];
    }) => quanTriApi.capNhatDonViQuyDoi(p.hangHoaId, p.danhSach),
    onSuccess: () => {
      message.success('Đã cập nhật đơn vị quy đổi & giá');
      void qc.invalidateQueries({ queryKey: ['danh-muc', 'hang-hoa'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const xoaMemNhomHang = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaMemNhomHang(id),
    onSuccess: () => {
      message.success('Đã chuyển nhóm hàng vào thùng rác');
      void qc.invalidateQueries({ queryKey: ['danh-muc'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const khoiPhucNhomHang = useMutation({
    mutationFn: (id: string) => quanTriApi.khoiPhucNhomHang(id),
    onSuccess: () => {
      message.success('Đã khôi phục nhóm hàng');
      void qc.invalidateQueries({ queryKey: ['danh-muc'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const xoaVinhVienNhomHang = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaVinhVienNhomHang(id),
    onSuccess: () => {
      message.success('Đã xóa vĩnh viễn nhóm hàng');
      void qc.invalidateQueries({ queryKey: ['danh-muc'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const xoaMemHangHoa = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaMemHangHoa(id),
    onSuccess: () => {
      message.success('Đã chuyển hàng hóa vào thùng rác');
      void qc.invalidateQueries({ queryKey: ['danh-muc', 'hang-hoa'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const khoiPhucHangHoa = useMutation({
    mutationFn: (id: string) => quanTriApi.khoiPhucHangHoa(id),
    onSuccess: () => {
      message.success('Đã khôi phục hàng hóa');
      void qc.invalidateQueries({ queryKey: ['danh-muc', 'hang-hoa'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const xoaVinhVienHangHoa = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaVinhVienHangHoa(id),
    onSuccess: () => {
      message.success('Đã xóa vĩnh viễn hàng hóa');
      void qc.invalidateQueries({ queryKey: ['danh-muc', 'hang-hoa'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  return {
    nhomHang,
    hangHoa,
    taoNhomHang,
    capNhatNhomHang,
    xoaMemNhomHang,
    khoiPhucNhomHang,
    xoaVinhVienNhomHang,
    doiGia,
    taoHangHoa,
    capNhatHangHoa,
    capNhatDonViQuyDoi,
    xoaMemHangHoa,
    khoiPhucHangHoa,
    xoaVinhVienHangHoa,
  };
}

export function useMuaHangQueries(
  chiLayDaXoaNcc = false,
  quyen?: { coQuyenMuaHang?: boolean; coQuyenCongNo?: boolean; coQuyenNhanHang?: boolean },
) {
  const qc = useQueryClient();
  const coMuaHang = quyen?.coQuyenMuaHang ?? true;
  const coCongNo = quyen?.coQuyenCongNo ?? true;
  const coNhanHang = quyen?.coQuyenNhanHang ?? true;

  const nhaCungCap = useQuery({
    queryKey: ['mua-hang', 'ncc', chiLayDaXoaNcc],
    queryFn: () => quanTriApi.layNhaCungCap(chiLayDaXoaNcc),
  });
  const deXuat = useQuery({
    queryKey: ['mua-hang', 'de-xuat'],
    queryFn: () => quanTriApi.layDeXuatMuaHang(),
    enabled: coMuaHang,
  });
  const lichSu = useQuery({
    queryKey: ['mua-hang', 'lich-su'],
    queryFn: () => quanTriApi.layLichSuMuaHang(),
    enabled: coMuaHang,
  });
  const congNo = useQuery({
    queryKey: ['mua-hang', 'cong-no'],
    queryFn: () => quanTriApi.layCongNoNcc(),
    enabled: coCongNo,
  });
  const donDatHang = useQuery({
    queryKey: ['mua-hang', 'don-dat-hang'],
    queryFn: () => quanTriApi.layDonDatHang(),
    enabled: coMuaHang || coNhanHang,
  });
  const phieuNhanHang = useQuery({
    queryKey: ['mua-hang', 'phieu-nhan-hang'],
    queryFn: () => quanTriApi.layPhieuNhanHang(),
    enabled: coNhanHang,
  });
  const phieuTraHang = useQuery({
    queryKey: ['mua-hang', 'phieu-tra-hang'],
    queryFn: () => quanTriApi.layPhieuTraHang(),
    enabled: coNhanHang,
  });

  const taoNcc = useMutation({
    mutationFn: (body: { maNcc?: string; tenNcc: string; soDienThoai?: string; diaChi?: string; dieuKhoanTt?: string }) =>
      quanTriApi.taoNhaCungCap(body),
    onSuccess: () => {
      message.success('Đã thêm nhà cung cấp');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const capNhatNcc = useMutation({
    mutationFn: (p: { id: string; body: { tenNcc?: string; soDienThoai?: string; diaChi?: string; dieuKhoanTt?: string } }) =>
      quanTriApi.capNhatNhaCungCap(p.id, p.body),
    onSuccess: () => {
      message.success('Đã cập nhật nhà cung cấp');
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

  const xoaMemNcc = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaMemNhaCungCap(id),
    onSuccess: () => {
      message.success('Đã chuyển nhà cung cấp vào thùng rác');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const khoiPhucNcc = useMutation({
    mutationFn: (id: string) => quanTriApi.khoiPhucNhaCungCap(id),
    onSuccess: () => {
      message.success('Đã khôi phục nhà cung cấp');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const xoaVinhVienNcc = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaVinhVienNhaCungCap(id),
    onSuccess: () => {
      message.success('Đã xóa vĩnh viễn nhà cung cấp');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const taoDonDatHang = useMutation({
    mutationFn: (body: Parameters<typeof quanTriApi.taoDonDatHang>[0]) =>
      quanTriApi.taoDonDatHang(body),
    onSuccess: () => {
      message.success('Đã tạo đơn đặt hàng nháp');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const capNhatDonDatHang = useMutation({
    mutationFn: (p: { id: string; body: Parameters<typeof quanTriApi.capNhatDonDatHang>[1] }) =>
      quanTriApi.capNhatDonDatHang(p.id, p.body),
    onSuccess: () => {
      message.success('Đã cập nhật đơn đặt hàng');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const guiDonDatHang = useMutation({
    mutationFn: (p: { id: string; kenhGui: 'ZALO' | 'PDF'; xacNhanDaXemXet?: boolean }) =>
      quanTriApi.guiDonDatHang(p.id, { kenhGui: p.kenhGui, xacNhanDaXemXet: p.xacNhanDaXemXet }),
    onSuccess: () => {
      message.success('Đã gửi đơn đặt hàng cho nhà cung cấp');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const huyDonDatHang = useMutation({
    mutationFn: (id: string) => quanTriApi.huyDonDatHang(id),
    onSuccess: () => {
      message.success('Đã hủy đơn đặt hàng');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const yeuCauBoSung = useMutation({
    mutationFn: (p: { id: string; ghiChu: string }) =>
      quanTriApi.yeuCauBoSungDonHang(p.id, p.ghiChu),
    onSuccess: () => {
      message.success('Đã ghi nhận yêu cầu NCC giao bổ sung');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const taoPhieuNhanHang = useMutation({
    mutationFn: (p: {
      body: Parameters<typeof quanTriApi.taoPhieuNhanHang>[0];
      idempotencyKey?: string;
    }) => quanTriApi.taoPhieuNhanHang(p.body, p.idempotencyKey),
    onSuccess: () => {
      message.success('Đã xác nhận nhận hàng & nhập kho FEFO');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
      void qc.invalidateQueries({ queryKey: ['kho'] });
      void qc.invalidateQueries({ queryKey: ['danh-muc'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const taoPhieuTraHang = useMutation({
    mutationFn: (body: Parameters<typeof quanTriApi.taoPhieuTraHang>[0]) =>
      quanTriApi.taoPhieuTraHang(body),
    onSuccess: () => {
      message.success('Đã lập phiếu trả hàng nhà cung cấp');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
      void qc.invalidateQueries({ queryKey: ['kho'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const xacNhanPhieuTraHang = useMutation({
    mutationFn: (id: string) => quanTriApi.xacNhanPhieuTraHang(id),
    onSuccess: () => {
      message.success('Đã xác nhận hoàn tất phiếu trả hàng & giảm công nợ');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
      void qc.invalidateQueries({ queryKey: ['kho'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const ganHangHoaNcc = useMutation({
    mutationFn: (p: { nccId: string; hangHoaIds: string[] }) =>
      quanTriApi.ganHangHoaChoNcc(p.nccId, p.hangHoaIds),
    onSuccess: () => {
      message.success('Đã cập nhật danh sách hàng hóa cung ứng của nhà cung cấp');
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const chotDoiSoatPhieuNhan = useMutation({
    mutationFn: (p: {
      id: string;
      body: Parameters<typeof quanTriApi.chotDoiSoatPhieuNhan>[1];
    }) => quanTriApi.chotDoiSoatPhieuNhan(p.id, p.body),
    onSuccess: () => {
      message.success(
        'Đã xác nhận hàng thiếu & hàng lỗi. Phiếu chuyển sang Chờ nhập giá NCC.',
      );
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
      void qc.invalidateQueries({ queryKey: ['kho'] });
      void qc.invalidateQueries({ queryKey: ['danh-muc'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const nhapGiaPhieuNhan = useMutation({
    mutationFn: (p: {
      id: string;
      body: Parameters<typeof quanTriApi.nhapGiaPhieuNhan>[1];
    }) => quanTriApi.nhapGiaPhieuNhan(p.id, p.body),
    onSuccess: (_data, vars) => {
      message.success(
        vars.body.choPhepCapNhatLai
          ? 'Đã cập nhật lại giá nhập NCC, giá vốn lô & công nợ'
          : 'Đã lưu giá nhập NCC, cập nhật giá vốn lô & chốt công nợ NCC',
      );
      void qc.invalidateQueries({ queryKey: ['mua-hang'] });
      void qc.invalidateQueries({ queryKey: ['kho'] });
      void qc.invalidateQueries({ queryKey: ['bao-cao'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const phanTichDeXuatAi = useMutation({
    mutationFn: (thamSo?: {
      soNgayDuTru?: number;
      ghiChuQuanLy?: string;
      khuVuc?: string;
      batTraCuuBenNgoai?: boolean;
    }) => quanTriApi.phanTichDeXuatBangAi(thamSo),
    onSuccess: (res) => {
      qc.setQueryData(['mua-hang', 'de-xuat'], res.danhSach || []);
      if (res.nguonPhanTich === 'AI_AGENT') {
        message.success(`AI Agent đã hoàn tất phân tích ${res.danhSach.length} đề xuất nhập hàng`);
      } else {
        message.info(res.moTaNguon || 'Đã cập nhật đề xuất theo công thức tốc độ bán & UOM');
      }
    },
    onError: (err: Error) => message.error(err.message),
  });

  return {
    nhaCungCap,
    deXuat,
    phanTichDeXuatAi,
    lichSu,
    congNo,
    donDatHang,
    phieuNhanHang,
    phieuTraHang,
    taoNcc,
    capNhatNcc,
    xoaMemNcc,
    khoiPhucNcc,
    xoaVinhVienNcc,
    ganHangHoaNcc,
    thanhToanNo,
    taoDonDatHang,
    capNhatDonDatHang,
    guiDonDatHang,
    huyDonDatHang,
    yeuCauBoSung,
    taoPhieuNhanHang,
    chotDoiSoatPhieuNhan,
    nhapGiaPhieuNhan,
    taoPhieuTraHang,
    xacNhanPhieuTraHang,
  };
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

  const xoaCanhBao = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaCanhBao(id),
    onSuccess: () => {
      message.success('Đã xóa cảnh báo');
      void qc.invalidateQueries({ queryKey: ['kho', 'canh-bao'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const xoaHangLoatCanhBao = useMutation({
    mutationFn: (p: { chiDaXem?: boolean; nhomThongBao?: string }) =>
      quanTriApi.xoaHangLoatCanhBao(p.chiDaXem ?? false, p.nhomThongBao),
    onSuccess: (res, vars) => {
      message.success(
        vars.chiDaXem
          ? `Đã xóa ${res.daXoa} cảnh báo đã đọc`
          : `Đã xóa ${res.daXoa} cảnh báo`,
      );
      void qc.invalidateQueries({ queryKey: ['kho', 'canh-bao'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const taoPhieuHuy = useMutation({
    mutationFn: async (p: {
      lyDo?: string;
      dong: Array<{ loHangId: string; soLuong: number; lyDoChiTiet: 'HET_HAN' | 'LOI' }>;
      xacNhanNgay?: boolean;
    }) => {
      const phieu = await quanTriApi.taoPhieuHuyHang({
        lyDo: p.lyDo,
        dong: p.dong,
      });
      if (p.xacNhanNgay && phieu.id) {
        await quanTriApi.xacNhanPhieuHuyHang(phieu.id);
        return { ...phieu, daXacNhanNgay: true };
      }
      return { ...phieu, daXacNhanNgay: false };
    },
    onSuccess: (res) => {
      message.success(
        res.daXacNhanNgay
          ? `Đã lập & xác nhận hủy phiếu ${res.maPhieu} (đã trừ tồn lô và ghi nhận chi phí hao hụt)`
          : `Đã lập phiếu hủy hàng ${res.maPhieu} ở trạng thái Chờ duyệt`,
      );
      void qc.invalidateQueries({ queryKey: ['kho'] });
      void qc.invalidateQueries({ queryKey: ['bao-cao'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const xacNhanHuy = useMutation({
    mutationFn: (id: string) => quanTriApi.xacNhanPhieuHuyHang(id),
    onSuccess: () => {
      message.success('Đã xác nhận phiếu hủy hàng, trừ tồn lô và ghi nhận hao hụt');
      void qc.invalidateQueries({ queryKey: ['kho'] });
      void qc.invalidateQueries({ queryKey: ['bao-cao'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const huyPhieuHuy = useMutation({
    mutationFn: (id: string) => quanTriApi.huyPhieuHuyHang(id),
    onSuccess: () => {
      message.success('Đã hủy phiếu hủy hàng');
      void qc.invalidateQueries({ queryKey: ['kho'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  return {
    tonKho,
    loHang,
    canhBao,
    phieuHuy,
    capNhatMucCanhBao,
    danhDauDaXem,
    xoaCanhBao,
    xoaHangLoatCanhBao,
    taoPhieuHuy,
    xacNhanHuy,
    huyPhieuHuy,
  };
}

export function useKhuyenMaiQueries(chiLayDaXoa = false) {
  const qc = useQueryClient();
  const khuyenMai = useQuery({
    queryKey: ['khuyen-mai', 'list', chiLayDaXoa],
    queryFn: () => quanTriApi.layKhuyenMai(chiLayDaXoa),
  });
  const taoKhuyenMai = useMutation({
    mutationFn: (body: Record<string, unknown>) => quanTriApi.taoKhuyenMai(body),
    onSuccess: () => {
      message.success('Đã tạo chương trình khuyến mãi');
      void qc.invalidateQueries({ queryKey: ['khuyen-mai'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const capNhatKhuyenMai = useMutation({
    mutationFn: (p: { id: string; body: Record<string, unknown> }) =>
      quanTriApi.capNhatKhuyenMai(p.id, p.body),
    onSuccess: () => {
      message.success('Đã cập nhật khuyến mãi');
      void qc.invalidateQueries({ queryKey: ['khuyen-mai'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const xoaMemKhuyenMai = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaMemKhuyenMai(id),
    onSuccess: () => {
      message.success('Đã chuyển khuyến mãi vào thùng rác');
      void qc.invalidateQueries({ queryKey: ['khuyen-mai'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const khoiPhucKhuyenMai = useMutation({
    mutationFn: (id: string) => quanTriApi.khoiPhucKhuyenMai(id),
    onSuccess: () => {
      message.success('Đã khôi phục khuyến mãi');
      void qc.invalidateQueries({ queryKey: ['khuyen-mai'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const xoaVinhVienKhuyenMai = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaVinhVienKhuyenMai(id),
    onSuccess: () => {
      message.success('Đã xóa vĩnh viễn khuyến mãi');
      void qc.invalidateQueries({ queryKey: ['khuyen-mai'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  return {
    khuyenMai,
    taoKhuyenMai,
    capNhatKhuyenMai,
    xoaMemKhuyenMai,
    khoiPhucKhuyenMai,
    xoaVinhVienKhuyenMai,
  };
}

export function useKiemKeQueries() {
  const qc = useQueryClient();
  const keHoach = useQuery({ queryKey: ['kiem-ke', 'ke-hoach'], queryFn: () => quanTriApi.layKeHoachKiemKe() });
  const phieuKiemKe = useQuery({ queryKey: ['kiem-ke', 'phieu'], queryFn: () => quanTriApi.layPhieuKiemKe() });
  const phieuDieuChinh = useQuery({ queryKey: ['kiem-ke', 'dieu-chinh'], queryFn: () => quanTriApi.layPhieuDieuChinh() });

  const taoKeHoach = useMutation({
    mutationFn: (body: Record<string, unknown>) => quanTriApi.taoKeHoachKiemKe(body),
    onSuccess: () => {
      message.success('Đã tạo kế hoạch kiểm kê');
      void qc.invalidateQueries({ queryKey: ['kiem-ke'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const taoPhieuDieuChinh = useMutation({
    mutationFn: async (p: {
      lyDo: string;
      dong: Array<{ hangHoaId: string; loHangId: string; slThucTe: number }>;
      duyetNgay?: boolean;
    }) => {
      const phieu = await quanTriApi.taoPhieuDieuChinh({
        lyDo: p.lyDo,
        dong: p.dong,
      });
      if (p.duyetNgay && phieu.id) {
        await quanTriApi.duyetPhieuDieuChinh(phieu.id, true);
      }
      return phieu;
    },
    onSuccess: (_res, vars) => {
      message.success(
        vars.duyetNgay
          ? 'Đã lập & cân bằng tồn kho theo từng lô FEFO thành công'
          : 'Đã lập phiếu điều chỉnh tồn theo lô (Chờ duyệt)',
      );
      void qc.invalidateQueries({ queryKey: ['kiem-ke'] });
      void qc.invalidateQueries({ queryKey: ['kiem-ke-giao-ca'] });
      void qc.invalidateQueries({ queryKey: ['kho'] });
      void qc.invalidateQueries({ queryKey: ['bao-cao'] });
      void qc.invalidateQueries({ queryKey: ['thong-bao-header'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const duyetDieuChinh = useMutation({
    mutationFn: (p: { id: string; dongY: boolean; lyDoTuChoi?: string }) =>
      quanTriApi.duyetPhieuDieuChinh(p.id, p.dongY, p.lyDoTuChoi),
    onSuccess: (_res, vars) => {
      message.success(
        vars.dongY
          ? 'Đã duyệt & cân bằng tồn kho theo lô FEFO'
          : 'Đã từ chối phiếu điều chỉnh tồn kho',
      );
      void qc.invalidateQueries({ queryKey: ['kiem-ke'] });
      void qc.invalidateQueries({ queryKey: ['kiem-ke-giao-ca'] });
      void qc.invalidateQueries({ queryKey: ['kho'] });
      void qc.invalidateQueries({ queryKey: ['bao-cao'] });
      void qc.invalidateQueries({ queryKey: ['thong-bao-header'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const canBangKho = useMutation({
    mutationFn: (p: { id: string; lyDo?: string }) =>
      quanTriApi.canBangKhoKiemKe(p.id, p.lyDo),
    onSuccess: () => {
      message.success('Đã duyệt & cân bằng kho theo lô FEFO hoàn tất');
      void qc.invalidateQueries({ queryKey: ['kiem-ke'] });
      void qc.invalidateQueries({ queryKey: ['kho'] });
      void qc.invalidateQueries({ queryKey: ['bao-cao'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  return {
    keHoach,
    phieuKiemKe,
    phieuDieuChinh,
    taoKeHoach,
    taoPhieuDieuChinh,
    duyetDieuChinh,
    canBangKho,
  };
}

export function useCaVaHoaDonQueries(boLocHoaDon?: {
  loaiLoc?: 'NGAY' | 'THANG' | 'NAM';
  ngay?: string;
  thang?: string;
  nam?: string;
}) {
  const qc = useQueryClient();
  const caLamViec = useQuery({ queryKey: ['ca-lam-viec', 'list'], queryFn: () => quanTriApi.layDanhSachCa() });
  const hoaDon = useQuery({
    queryKey: [
      'hoa-don',
      'list',
      boLocHoaDon?.loaiLoc || '',
      boLocHoaDon?.ngay || '',
      boLocHoaDon?.thang || '',
      boLocHoaDon?.nam || '',
    ],
    queryFn: () => quanTriApi.layDanhSachHoaDon(boLocHoaDon),
  });

  const xacNhanChenhLech = useMutation({
    mutationFn: (p: { id: string; ghiChu?: string }) =>
      quanTriApi.xacNhanChenhLechCa(p.id, p.ghiChu),
    onSuccess: () => {
      message.success('Đã xác nhận chênh lệch ca làm việc');
      void qc.invalidateQueries({ queryKey: ['ca-lam-viec'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const xuLyChenhLech = useMutation({
    mutationFn: (p: {
      id: string;
      trangThaiXuLyChenhLech: 'CHUA_XU_LY' | 'DA_TIM_DU' | 'DA_XAC_NHAN_CHENH_LECH';
      ghiChuXuLyChenhLech?: string;
    }) =>
      quanTriApi.xuLyChenhLechCa(p.id, {
        trangThaiXuLyChenhLech: p.trangThaiXuLyChenhLech,
        ghiChuXuLyChenhLech: p.ghiChuXuLyChenhLech,
      }),
    onSuccess: () => {
      message.success('Đã cập nhật trạng thái xử lý chênh lệch ca');
      void qc.invalidateQueries({ queryKey: ['ca-lam-viec'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const xoaCaLamViec = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaCaLamViec(id),
    onSuccess: (res) => {
      message.success(res.thongDiep || 'Đã xóa ca làm việc');
      void qc.invalidateQueries({ queryKey: ['ca-lam-viec'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  return { caLamViec, hoaDon, xacNhanChenhLech, xuLyChenhLech, xoaCaLamViec };
}

export function useKhachHangQueries(tuKhoa?: string, chiLayDaXoa = false) {
  const qc = useQueryClient();
  const khachHang = useQuery({
    queryKey: ['khach-hang', 'list', tuKhoa || '', chiLayDaXoa],
    queryFn: () => quanTriApi.layKhachHang(tuKhoa, chiLayDaXoa),
  });
  const mucVoucher = useQuery({
    queryKey: ['khach-hang', 'muc-voucher', chiLayDaXoa],
    queryFn: () => quanTriApi.layMucVoucher(chiLayDaXoa),
  });
  const taoKhachHang = useMutation({
    mutationFn: (body: { soDienThoai: string; hoTen?: string }) =>
      quanTriApi.taoKhachHang(body),
    onSuccess: () => {
      message.success('Đã thêm khách hàng mới');
      void qc.invalidateQueries({ queryKey: ['khach-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const capNhatKhachHang = useMutation({
    mutationFn: (p: { id: string; hoTen?: string; soDienThoai?: string }) =>
      quanTriApi.capNhatKhachHang(p.id, { hoTen: p.hoTen, soDienThoai: p.soDienThoai }),
    onSuccess: () => {
      message.success('Đã cập nhật thông tin khách hàng');
      void qc.invalidateQueries({ queryKey: ['khach-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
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
  const taoMucVoucher = useMutation({
    mutationFn: (body: { maMuc?: string; soDiemCan: number; soTienGiam: number }) =>
      quanTriApi.taoMucVoucher(body),
    onSuccess: () => {
      message.success('Đã tạo mức voucher mới');
      void qc.invalidateQueries({ queryKey: ['khach-hang', 'muc-voucher'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const capNhatMucVoucher = useMutation({
    mutationFn: (p: { id: string; soDiemCan?: number; soTienGiam?: number; kichHoat?: boolean }) =>
      quanTriApi.capNhatMucVoucher(p.id, {
        soDiemCan: p.soDiemCan,
        soTienGiam: p.soTienGiam,
        kichHoat: p.kichHoat,
      }),
    onSuccess: () => {
      message.success('Đã cập nhật mức voucher');
      void qc.invalidateQueries({ queryKey: ['khach-hang', 'muc-voucher'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const xoaMemKhachHang = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaMemKhachHang(id),
    onSuccess: () => {
      message.success('Đã chuyển khách hàng vào thùng rác');
      void qc.invalidateQueries({ queryKey: ['khach-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const khoiPhucKhachHang = useMutation({
    mutationFn: (id: string) => quanTriApi.khoiPhucKhachHang(id),
    onSuccess: () => {
      message.success('Đã khôi phục khách hàng');
      void qc.invalidateQueries({ queryKey: ['khach-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const xoaVinhVienKhachHang = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaVinhVienKhachHang(id),
    onSuccess: () => {
      message.success('Đã xóa vĩnh viễn khách hàng');
      void qc.invalidateQueries({ queryKey: ['khach-hang'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const xoaMemMucVoucher = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaMemMucVoucher(id),
    onSuccess: () => {
      message.success('Đã chuyển mức voucher vào thùng rác');
      void qc.invalidateQueries({ queryKey: ['khach-hang', 'muc-voucher'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const khoiPhucMucVoucher = useMutation({
    mutationFn: (id: string) => quanTriApi.khoiPhucMucVoucher(id),
    onSuccess: () => {
      message.success('Đã khôi phục mức voucher');
      void qc.invalidateQueries({ queryKey: ['khach-hang', 'muc-voucher'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  const xoaVinhVienMucVoucher = useMutation({
    mutationFn: (id: string) => quanTriApi.xoaVinhVienMucVoucher(id),
    onSuccess: () => {
      message.success('Đã xóa vĩnh viễn mức voucher');
      void qc.invalidateQueries({ queryKey: ['khach-hang', 'muc-voucher'] });
    },
    onError: (err: Error) => message.error(err.message),
  });
  return {
    khachHang,
    mucVoucher,
    taoKhachHang,
    capNhatKhachHang,
    xoaMemKhachHang,
    khoiPhucKhachHang,
    xoaVinhVienKhachHang,
    dieuChinhDiem,
    taoMucVoucher,
    capNhatMucVoucher,
    xoaMemMucVoucher,
    khoiPhucMucVoucher,
    xoaVinhVienMucVoucher,
  };
}

export function useHeThongVanHanhQueries() {
  const qc = useQueryClient();
  const vaiTro = useQuery({ queryKey: ['he-thong', 'vai-tro'], queryFn: () => quanTriApi.layVaiTro() });
  const taiKhoan = useQuery({ queryKey: ['he-thong', 'tai-khoan'], queryFn: () => quanTriApi.layTaiKhoan() });
  const nhatKy = useQuery({ queryKey: ['he-thong', 'nhat-ky'], queryFn: () => quanTriApi.layNhatKyHeThong() });
  const cauHinh = useQuery({ queryKey: ['he-thong', 'cau-hinh'], queryFn: () => quanTriApi.layCauHinh() });
  const sucKhoe = useQuery({ queryKey: ['van-hanh', 'suc-khoe'], queryFn: () => quanTriApi.laySucKhoe() });
  const lanChayJob = useQuery({ queryKey: ['van-hanh', 'jobs'], queryFn: () => quanTriApi.layLanChayJob() });

  const taoTaiKhoan = useMutation({
    mutationFn: (body: {
      hoTen: string;
      tenDangNhap: string;
      matKhau: string;
      vaiTroId: string;
      soDienThoai?: string;
      maPin?: string;
    }) => quanTriApi.taoTaiKhoan(body),
    onSuccess: () => {
      message.success('Đã tạo tài khoản mới');
      void qc.invalidateQueries({ queryKey: ['he-thong', 'tai-khoan'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const capNhatTaiKhoan = useMutation({
    mutationFn: (p: { id: string; hoTen?: string; vaiTroId?: string; soDienThoai?: string }) =>
      quanTriApi.capNhatTaiKhoan(p.id, {
        hoTen: p.hoTen,
        vaiTroId: p.vaiTroId,
        soDienThoai: p.soDienThoai,
      }),
    onSuccess: () => {
      message.success('Đã cập nhật tài khoản');
      void qc.invalidateQueries({ queryKey: ['he-thong', 'tai-khoan'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const datLaiMatKhau = useMutation({
    mutationFn: (p: { id: string; matKhauMoi: string }) =>
      quanTriApi.datLaiMatKhau(p.id, p.matKhauMoi),
    onSuccess: () => {
      message.success('Đã đặt lại mật khẩu tạm thành công');
    },
    onError: (err: Error) => message.error(err.message),
  });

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

  const capNhatCauHinhVanChuyen = useMutation({
    mutationFn: (p: {
      diaChiCuaHang: string;
      viDoCuaHang: number;
      kinhDoCuaHang: number;
      phiShipCoBan: number;
      kmCoBan: number;
      donGiaMoiKm: number;
      banKinhToiDaKm: number;
      nguongMienPhiShip: number;
    }) => quanTriApi.capNhatCauHinhVanChuyen(p),
    onSuccess: () => {
      message.success('Đã lưu cấu hình cửa hàng & phí vận chuyển theo khoảng cách');
      void qc.invalidateQueries({ queryKey: ['he-thong', 'cau-hinh'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const dinhViDiaChi = useMutation({
    mutationFn: (diaChi: string) => quanTriApi.dinhViDiaChi(diaChi),
    onError: (err: Error) => message.error(err.message),
  });

  const chayBuJob = useMutation({
    mutationFn: () => quanTriApi.chayBuJobHomNay(),
    onSuccess: () => {
      message.success('Đã kích hoạt chạy bù tác vụ vận hành hôm nay');
      void qc.invalidateQueries({ queryKey: ['van-hanh'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const dongBoOutbox = useMutation({
    mutationFn: () => quanTriApi.dongBoOutbox(),
    onSuccess: () => {
      message.success('Đã đồng bộ sự kiện hệ thống');
      void qc.invalidateQueries({ queryKey: ['van-hanh'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const donDepThungRac = useMutation({
    mutationFn: () => quanTriApi.donDepThungRac(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['van-hanh'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const doiMatKhauCaNhan = useMutation({
    mutationFn: (p: { matKhauHienTai: string; matKhauMoi: string }) =>
      quanTriApi.doiMatKhauCaNhan(p.matKhauHienTai, p.matKhauMoi),
    onSuccess: () => {
      message.success('Đổi mật khẩu thành công');
    },
    onError: (err: Error) => message.error(err.message),
  });

  return {
    vaiTro,
    taiKhoan,
    nhatKy,
    cauHinh,
    sucKhoe,
    lanChayJob,
    taoTaiKhoan,
    capNhatTaiKhoan,
    datLaiMatKhau,
    khoaMoTaiKhoan,
    capNhatCauHinh,
    capNhatCauHinhVanChuyen,
    dinhViDiaChi,
    chayBuJob,
    dongBoOutbox,
    donDepThungRac,
    doiMatKhauCaNhan,
  };
}

export function useChatbotQueries(phienId?: string) {
  const qc = useQueryClient();
  const lichSu = useQuery({
    queryKey: ['chatbot', 'history', phienId || 'latest'],
    queryFn: () => quanTriApi.layLichSuChatbot(phienId),
  });

  const guiTinNhan = useMutation({
    mutationFn: (payload: { noiDung: string; phienId?: string }) =>
      quanTriApi.guiTinNhanChatbot(payload.noiDung, payload.phienId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['chatbot'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const taoPhienMoi = useMutation({
    mutationFn: () => quanTriApi.taoPhienChatbot(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['chatbot'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const xoaLichSu = useMutation({
    mutationFn: (id?: string) => quanTriApi.xoaLichSuChatbot(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['chatbot'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const cauHinh = useQuery({
    queryKey: ['chatbot', 'config'],
    queryFn: () => quanTriApi.layCauHinhChatbot(),
  });

  const capNhatPrompt = useMutation({
    mutationFn: (systemPrompt: string) =>
      quanTriApi.capNhatPromptChatbot(systemPrompt),
    onSuccess: () => {
      message.success('Đã lưu System Prompt và làm mới cache');
      void qc.invalidateQueries({ queryKey: ['chatbot', 'config'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  const xoaCache = useMutation({
    mutationFn: () => quanTriApi.xoaCacheChatbot(),
    onSuccess: () => {
      message.success('Đã xóa bộ nhớ đệm Chatbot');
      void qc.invalidateQueries({ queryKey: ['chatbot', 'config'] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  return {
    lichSu,
    guiTinNhan,
    taoPhienMoi,
    xoaLichSu,
    cauHinh,
    capNhatPrompt,
    xoaCache,
  };
}
