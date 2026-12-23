import React, { useEffect, useMemo, useState } from 'react';
import {
  AimOutlined,
  ClearOutlined,
  EditOutlined,
  EnvironmentOutlined,
  KeyOutlined,
  LockOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SearchOutlined,
  SyncOutlined,
  UnlockOutlined,
} from '@ant-design/icons';
import {
  CAU_HINH_PHI_SHIP_MAC_DINH,
  DIA_CHI_CUA_HANG_MAC_DINH,
  TOA_DO_CUA_HANG_MAC_DINH,
  layNhanTrangThai,
  tinhPhiShipTheoKhoangCach,
} from '@sieuthi/shared';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Switch,
  Tabs,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { CauHinhQt, LanChayJobQt, NhatKyHeThongQt, TaiKhoanQt } from '../../models/types';
import { dinhDangNgayGioVn } from '../../models/utils/dinhDang';
import { useHeThongVanHanhQueries } from '../../viewmodels/useQuanTriQueries';
import { ChipTrangThai, ONguoiPhuTrach } from '../components/BentoTableCells';

interface ThongTinNhomCauHinh {
  tieuDe: string;
  moTaNhom: string;
  thuTu: number;
}

const THONG_TIN_NHOM_CAU_HINH: Record<string, ThongTinNhomCauHINH> = {
  CUA_HANG: {
    tieuDe: 'Thông tin cửa hàng & Hóa đơn',
    moTaNhom: 'Tên cửa hàng, địa chỉ, số điện thoại in trên hóa đơn bán lẻ.',
    thuTu: 1,
  },
  BAN_HANG: {
    tieuDe: 'Bán hàng & Chính sách giá',
    moTaNhom: 'Quy tắc giảm giá tại quầy, bán hàng cận date và mức duyệt của quản lý.',
    thuTu: 2,
  },
  KHO_HANG: {
    tieuDe: 'Kho hàng & Cảnh báo hạn sử dụng',
    moTaNhom: 'Số ngày cảnh báo hàng sắp hết hạn (CB1/CB2) và ngưỡng tồn kho tối thiểu.',
    thuTu: 3,
  },
  KHACH_HANG: {
    tieuDe: 'Khách hàng & Tích điểm thành viên',
    moTaNhom: 'Tỷ lệ tích điểm khi mua hàng và quy đổi điểm sang tiền giảm giá.',
    thuTu: 4,
  },
  CA_LAM_VIEC: {
    tieuDe: 'Ca làm việc & Đối soát tiền mặt',
    moTaNhom: 'Ngưỡng chênh lệch tiền mặt két khi đóng ca cần quản lý xác nhận.',
    thuTu: 5,
  },
  HE_THONG: {
    tieuDe: 'Thanh toán QR & Kỹ thuật hệ thống',
    moTaNhom: 'Thời gian chờ thanh toán QR, phiên bản POS tối thiểu và kết nối kỹ thuật.',
    thuTu: 6,
  },
};

type ThongTinNhomCauHINH = ThongTinNhomCauHinh;

interface ThongTinThamSoFriendly {
  tenHienThi: string;
  goiY: string;
  nhomNghiepVu: keyof typeof THONG_TIN_NHOM_CAU_HINH;
}

const TU_DIEN_CAU_HINH: Record<string, ThongTinThamSoFriendly> = {
  TEN_CUA_HANG: {
    tenHienThi: 'Tên cửa hàng / siêu thị',
    goiY: 'Hiển thị ở phần đầu hóa đơn in cho khách và màn hình POS.',
    nhomNghiepVu: 'CUA_HANG',
  },
  DIA_CHI_CUA_HANG: {
    tenHienThi: 'Địa chỉ cửa hàng',
    goiY: 'In trên hóa đơn bán hàng và phiếu đổi trả.',
    nhomNghiepVu: 'CUA_HANG',
  },
  SO_DIEN_THOAI_CUA_HANG: {
    tenHienThi: 'Số điện thoại liên hệ',
    goiY: 'Số hotline hỗ trợ khách hàng in trên hóa đơn.',
    nhomNghiepVu: 'CUA_HANG',
  },
  CHO_PHEP_BAN_DUOI_GIA_VON: {
    tenHienThi: 'Cho phép bán dưới giá vốn (cận date)',
    goiY: 'Bật để cho phép giảm giá sâu khi thanh lý hàng cận hạn (vẫn cần quản lý duyệt).',
    nhomNghiepVu: 'BAN_HANG',
  },
  NGUONG_CANH_BAO_DATE_1_NGAY: {
    tenHienThi: 'Cảnh báo cận hạn mức 1 (số ngày)',
    goiY: 'Số ngày còn lại trước hạn sử dụng để đánh dấu cần theo dõi/giảm giá nhẹ (ví dụ: 30 ngày).',
    nhomNghiepVu: 'KHO_HANG',
  },
  NGUONG_CANH_BAO_DATE_2_NGAY: {
    tenHienThi: 'Cảnh báo cận hạn mức 2 - Khẩn cấp (số ngày)',
    goiY: 'Số ngày còn lại rất ít, cần đẩy bán gấp hoặc thanh lý (ví dụ: 7 ngày).',
    nhomNghiepVu: 'KHO_HANG',
  },
  SO_NGAY_CANH_BAO_DATE_1: {
    tenHienThi: 'Cảnh báo cận hạn mức 1 (số ngày)',
    goiY: 'Số ngày trước khi hết hạn để hệ thống nhắc nhở sớm.',
    nhomNghiepVu: 'KHO_HANG',
  },
  SO_NGAY_CANH_BAO_DATE_2: {
    tenHienThi: 'Cảnh báo cận hạn mức 2 - Khẩn cấp (số ngày)',
    goiY: 'Số ngày trước khi hết hạn ở mức khẩn cấp.',
    nhomNghiepVu: 'KHO_HANG',
  },
  NGUONG_CHENH_LECH_CA_DONG: {
    tenHienThi: 'Ngưỡng chênh lệch tiền két cho phép (đồng)',
    goiY: 'Nếu tiền thực tế lệch quá số tiền này khi đóng ca, hệ thống yêu cầu quản lý kiểm tra.',
    nhomNghiepVu: 'CA_LAM_VIEC',
  },
  TY_LE_TICH_DIEM_VND: {
    tenHienThi: 'Mức chi tiêu để tích 1 điểm (đồng)',
    goiY: 'Ví dụ: 10000 nghĩa là khách mua mỗi 10.000 đ sẽ được cộng 1 điểm.',
    nhomNghiepVu: 'KHACH_HANG',
  },
  GIA_TRI_MOT_DIEM_VND: {
    tenHienThi: 'Giá trị quy đổi 1 điểm (đồng)',
    goiY: 'Số tiền giảm giá tương ứng khi khách dùng 1 điểm tích lũy.',
    nhomNghiepVu: 'KHACH_HANG',
  },
  THOI_GIAN_HET_HAN_QR_GIAY: {
    tenHienThi: 'Thời gian chờ thanh toán QR (giây)',
    goiY: 'Mã QR thanh toán sẽ tự hết hiệu lực sau số giây này (mặc định 300 giây = 5 phút).',
    nhomNghiepVu: 'HE_THONG',
  },
  PHIEN_BAN_TOI_THIEU_POS: {
    tenHienThi: 'Phiên bản ứng dụng POS tối thiểu',
    goiY: 'Dùng để nhắc thu ngân cập nhật phần mềm quầy khi có bản mới.',
    nhomNghiepVu: 'HE_THONG',
  },
  'he_thong.so_ngay_luu_thung_rac': {
    tenHienThi: 'Số ngày giữ dữ liệu trong thùng rác trước khi xóa vĩnh viễn (mặc định: 30 ngày)',
    goiY: 'Các mục đã xóa mềm sẽ nằm trong Thùng rác để khôi phục nếu xóa nhầm, quá số ngày này hệ thống sẽ tự động dọn dẹp vĩnh viễn.',
    nhomNghiepVu: 'HE_THONG',
  },
  'diem.han_dung_thang': {
    tenHienThi: 'Thời hạn sử dụng điểm tích lũy (tháng)',
    goiY: 'Mặc định 6 tháng. Khi khách dùng (tiêu) điểm sẽ gia hạn thêm N tháng mới; quá N tháng không sử dụng điểm sẽ tự đặt lại về 0 vào 00:05 hằng ngày.',
    nhomNghiepVu: 'KHACH_HANG',
  },
};

function suyRaThongTinCauHinh(item: CauHinhQt): ThongTinThamSoFriendly {
  const tuDien = TU_DIEN_CAU_HINH[item.tenThamSo];
  if (tuDien) {
    return {
      ...tuDien,
      goiY: item.moTa || tuDien.goiY,
    };
  }

  const tenUpper = item.tenThamSo.toUpperCase();
  const nhomUpper = item.nhom.toUpperCase();
  let nhomNghiepVu: keyof typeof THONG_TIN_NHOM_CAU_HINH = 'HE_THONG';
  if (nhomUpper.includes('KHO') || tenUpper.includes('DATE') || tenUpper.includes('TON')) {
    nhomNghiepVu = 'KHO_HANG';
  } else if (nhomUpper.includes('KHACH') || tenUpper.includes('DIEM')) {
    nhomNghiepVu = 'KHACH_HANG';
  } else if (nhomUpper.includes('CA') || tenUpper.includes('CA_') || tenUpper.includes('CHENH_LECH')) {
    nhomNghiepVu = 'CA_LAM_VIEC';
  } else if (nhomUpper.includes('BAN') || tenUpper.includes('GIA') || tenUpper.includes('GIAM')) {
    nhomNghiepVu = 'BAN_HANG';
  } else if (nhomUpper.includes('CUA_HANG') || tenUpper.includes('CUA_HANG')) {
    nhomNghiepVu = 'CUA_HANG';
  }

  const tenFriendly = item.tenThamSo
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());

  return {
    tenHienThi: tenFriendly,
    goiY: item.moTa || `Tham số nhóm ${item.nhom} (${item.tenThamSo}).`,
    nhomNghiepVu,
  };
}

export const HeThongVanHanhPage: React.FC = () => {
  const {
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
  } = useHeThongVanHanhQueries();

  const [giaTriMoi, setGiaTriMoi] = useState<Record<string, string>>({});
  const [tuKhoaCauHinh, setTuKhoaCauHinh] = useState('');

  // State riêng cho khung cấu hình Cửa hàng & Phí vận chuyển theo khoảng cách
  const [diaChiCuaHang, setDiaChiCuaHang] = useState(DIA_CHI_CUA_HANG_MAC_DINH);
  const [viDoCuaHang, setViDoCuaHang] = useState<number>(TOA_DO_CUA_HANG_MAC_DINH.viDo);
  const [kinhDoCuaHang, setKinhDoCuaHang] = useState<number>(TOA_DO_CUA_HANG_MAC_DINH.kinhDo);
  const [phiShipCoBan, setPhiShipCoBan] = useState<number>(CAU_HINH_PHI_SHIP_MAC_DINH.phiShipCoBan);
  const [kmCoBan, setKmCoBan] = useState<number>(CAU_HINH_PHI_SHIP_MAC_DINH.kmCoBan);
  const [donGiaMoiKm, setDonGiaMoiKm] = useState<number>(CAU_HINH_PHI_SHIP_MAC_DINH.donGiaMoiKm);
  const [banKinhToiDaKm, setBanKinhToiDaKm] = useState<number>(CAU_HINH_PHI_SHIP_MAC_DINH.banKinhToiDaKm);
  const [nguongMienPhiShip, setNguongMienPhiShip] = useState<number>(CAU_HINH_PHI_SHIP_MAC_DINH.nguongMienPhiShip);
  const [thongBaoDinhVi, setThongBaoDinhVi] = useState<{ loai: 'success' | 'warning' | 'error'; noiDung: string } | null>(null);
  const [diaChiDaKhopToaDo, setDiaChiDaKhopToaDo] = useState(DIA_CHI_CUA_HANG_MAC_DINH);
  const [toaDoDaLuu, setToaDoDaLuu] = useState<{ viDo: number; kinhDo: number }>(TOA_DO_CUA_HANG_MAC_DINH);

  const KHOA_VAN_CHUYEN_CHUYEN_BIET = useMemo(
    () =>
      new Set([
        'dia_chi_cua_hang',
        'vi_do_cua_hang',
        'kinh_do_cua_hang',
        'phi_ship_co_ban',
        'km_co_ban',
        'don_gia_moi_km',
        'ban_kinh_toi_da_km',
        'nguong_mien_phi_ship',
        'online.phi_giao_hang',
        'online.mien_phi_giao_tu',
        'cua_hang.dia_chi',
      ]),
    [],
  );

  useEffect(() => {
    const ds = cauHinh.data || [];
    if (ds.length === 0) return;
    const map = new Map(ds.map((x) => [x.tenThamSo, x.giaTri]));
    const laySo = (k: string, fallback: number) => {
      const v = map.get(k);
      if (v === undefined || v.trim() === '') return fallback;
      const n = Number(v);
      return Number.isFinite(n) ? n : fallback;
    };
    const diaChiBanDau =
      map.get('dia_chi_cua_hang') || map.get('cua_hang.dia_chi') || DIA_CHI_CUA_HANG_MAC_DINH;
    const viDoBanDau = laySo('vi_do_cua_hang', TOA_DO_CUA_HANG_MAC_DINH.viDo);
    const kinhDoBanDau = laySo('kinh_do_cua_hang', TOA_DO_CUA_HANG_MAC_DINH.kinhDo);
    setDiaChiCuaHang(diaChiBanDau);
    setDiaChiDaKhopToaDo(diaChiBanDau);
    setViDoCuaHang(viDoBanDau);
    setKinhDoCuaHang(kinhDoBanDau);
    setToaDoDaLuu({ viDo: viDoBanDau, kinhDo: kinhDoBanDau });
    setPhiShipCoBan(
      laySo('phi_ship_co_ban', laySo('online.phi_giao_hang', CAU_HINH_PHI_SHIP_MAC_DINH.phiShipCoBan)),
    );
    setKmCoBan(laySo('km_co_ban', CAU_HINH_PHI_SHIP_MAC_DINH.kmCoBan));
    setDonGiaMoiKm(laySo('don_gia_moi_km', CAU_HINH_PHI_SHIP_MAC_DINH.donGiaMoiKm));
    setBanKinhToiDaKm(laySo('ban_kinh_toi_da_km', CAU_HINH_PHI_SHIP_MAC_DINH.banKinhToiDaKm));
    setNguongMienPhiShip(
      laySo(
        'nguong_mien_phi_ship',
        laySo('online.mien_phi_giao_tu', CAU_HINH_PHI_SHIP_MAC_DINH.nguongMienPhiShip),
      ),
    );
  }, [cauHinh.data]);

  const xuLyTimToaDo = async () => {
    setThongBaoDinhVi(null);
    if (!diaChiCuaHang.trim() || diaChiCuaHang.trim().length < 3) {
      setThongBaoDinhVi({
        loai: 'error',
        noiDung: 'Vui lòng nhập địa chỉ cửa hàng đầy đủ trước khi tìm tọa độ.',
      });
      return;
    }
    try {
      const kq = await dinhViDiaChi.mutateAsync(diaChiCuaHang.trim());
      setViDoCuaHang(kq.viDo);
      setKinhDoCuaHang(kq.kinhDo);
      setDiaChiDaKhopToaDo(diaChiCuaHang.trim());
      setToaDoDaLuu({ viDo: kq.viDo, kinhDo: kq.kinhDo });
      const ghiChuGanDung = (kq as { laToaDoGanDung?: boolean }).laToaDoGanDung
        ? ' (gần đúng theo cấp hành chính — bạn có thể tinh chỉnh lat/lng từ Google Maps nếu cần)'
        : '';
      setThongBaoDinhVi({
        loai: (kq as { laToaDoGanDung?: boolean }).laToaDoGanDung ? 'warning' : 'success',
        noiDung: `Đã xác định tọa độ: ${kq.viDo}, ${kq.kinhDo} (${kq.diaChiDayDu})${ghiChuGanDung}`,
      });
    } catch (err) {
      setThongBaoDinhVi({
        loai: 'error',
        noiDung: err instanceof Error ? err.message : 'Không tìm thấy tọa độ cho địa chỉ này.',
      });
    }
  };

  const xuLyLuuCauHinhVanChuyen = async () => {
    const diaChiSach = diaChiCuaHang.trim();
    if (!diaChiSach) {
      message.warning('Vui lòng nhập địa chỉ cửa hàng.');
      return;
    }

    let viDoLuu = viDoCuaHang;
    let kinhDoLuu = kinhDoCuaHang;
    const daDoiDiaChi = diaChiSach !== diaChiDaKhopToaDo.trim();
    const chuaDoiToaDo = viDoCuaHang === toaDoDaLuu.viDo && kinhDoCuaHang === toaDoDaLuu.kinhDo;

    if (daDoiDiaChi && chuaDoiToaDo) {
      try {
        const kq = await dinhViDiaChi.mutateAsync(diaChiSach);
        viDoLuu = kq.viDo;
        kinhDoLuu = kq.kinhDo;
        setViDoCuaHang(kq.viDo);
        setKinhDoCuaHang(kq.kinhDo);
        setDiaChiDaKhopToaDo(diaChiSach);
        setToaDoDaLuu({ viDo: kq.viDo, kinhDo: kq.kinhDo });
        const laGanDung = Boolean((kq as { laToaDoGanDung?: boolean }).laToaDoGanDung);
        setThongBaoDinhVi({
          loai: laGanDung ? 'warning' : 'success',
          noiDung: `Đã tự cập nhật tọa độ mới trước khi lưu: ${kq.viDo}, ${kq.kinhDo} (${kq.diaChiDayDu})${
            laGanDung ? ' (gần đúng theo cấp hành chính)' : ''
          }`,
        });
      } catch (err) {
        const thongDiep =
          err instanceof Error
            ? err.message
            : 'Không tự tìm được tọa độ cho địa chỉ mới.';
        setThongBaoDinhVi({
          loai: 'error',
          noiDung: `Địa chỉ mới chưa được cập nhật tọa độ nên đã tạm dừng lưu để tránh lệch vị trí tính phí ship. ${thongDiep}`,
        });
        message.warning('Vui lòng kiểm tra lại tọa độ (lat/lng) trước khi lưu cấu hình.');
        return;
      }
    }

    await capNhatCauHinhVanChuyen.mutateAsync({
      diaChiCuaHang: diaChiSach,
      viDoCuaHang: viDoLuu,
      kinhDoCuaHang: kinhDoLuu,
      phiShipCoBan: Math.max(0, Math.round(phiShipCoBan)),
      kmCoBan: Math.max(0, kmCoBan),
      donGiaMoiKm: Math.max(0, Math.round(donGiaMoiKm)),
      banKinhToiDaKm: Math.max(0.1, banKinhToiDaKm),
      nguongMienPhiShip: Math.max(0, Math.round(nguongMienPhiShip)),
    });
    setDiaChiDaKhopToaDo(diaChiSach);
    setToaDoDaLuu({ viDo: viDoLuu, kinhDo: kinhDoLuu });
  };

  const mauTinhThuPhiShip = useMemo(() => {
    const ch = {
      phiShipCoBan: Math.max(0, Math.round(phiShipCoBan)),
      kmCoBan: Math.max(0, kmCoBan),
      donGiaMoiKm: Math.max(0, Math.round(donGiaMoiKm)),
      banKinhToiDaKm: Math.max(0.1, banKinhToiDaKm),
      nguongMienPhiShip: Math.max(0, Math.round(nguongMienPhiShip)),
    };
    const cacMoc = [1.5, 5, 10, banKinhToiDaKm + 1];
    return cacMoc.map((km) => ({
      km,
      donThuong: tinhPhiShipTheoKhoangCach({
        khoangCachKm: km,
        tongTienHang: Math.max(0, ch.nguongMienPhiShip > 0 ? ch.nguongMienPhiShip - 50000 : 120000),
        cauHinh: ch,
      }),
      donFreeship:
        ch.nguongMienPhiShip > 0
          ? tinhPhiShipTheoKhoangCach({
              khoangCachKm: km,
              tongTienHang: ch.nguongMienPhiShip,
              cauHinh: ch,
            })
          : null,
    }));
  }, [phiShipCoBan, kmCoBan, donGiaMoiKm, banKinhToiDaKm, nguongMienPhiShip]);

  // Bộ lọc Tài khoản
  const [tuKhoaTk, setTuKhoaTk] = useState('');
  const [locVaiTro, setLocVaiTro] = useState<string | undefined>(undefined);
  const [locTrangThaiTk, setLocTrangThaiTk] = useState<string | undefined>(undefined);

  // Modal Tạo / Sửa tài khoản
  const [moModalTk, setMoModalTk] = useState(false);
  const [tkDangSua, setTkDangSua] = useState<TaiKhoanQt | null>(null);
  const [formTk] = Form.useForm();

  // Modal Đặt lại mật khẩu
  const [tkDatLaiMk, setTkDatLaiMk] = useState<TaiKhoanQt | null>(null);
  const [formDatLaiMk] = Form.useForm();

  // Bộ lọc Nhật ký
  const [tuKhoaNhatKy, setTuKhoaNhatKy] = useState('');

  const sk = (sucKhoe.data || {}) as Record<string, unknown>;
  const trangThaiSk = layNhanTrangThai(String(sk.trangThai || 'CHUA_XAC_DINH'));

  const dsTaiKhoanLoc = useMemo(() => {
    const kw = tuKhoaTk.trim().toLowerCase();
    return (taiKhoan.data || []).filter((item) => {
      if (locVaiTro && item.vaiTroMa !== locVaiTro) return false;
      if (locTrangThaiTk && item.trangThai !== locTrangThaiTk) return false;
      if (!kw) return true;
      return (
        item.maTk.toLowerCase().includes(kw) ||
        item.hoTen.toLowerCase().includes(kw) ||
        item.tenDangNhap.toLowerCase().includes(kw) ||
        (item.soDienThoai || '').toLowerCase().includes(kw)
      );
    });
  }, [taiKhoan.data, tuKhoaTk, locVaiTro, locTrangThaiTk]);

  const dsNhatKyLoc = useMemo(() => {
    const kw = tuKhoaNhatKy.trim().toLowerCase();
    return (nhatKy.data || []).filter((item) => {
      if (!kw) return true;
      return (
        item.hanhDong.toLowerCase().includes(kw) ||
        item.doiTuong.toLowerCase().includes(kw) ||
        (item.lyDo || '').toLowerCase().includes(kw) ||
        (item.mayId || '').toLowerCase().includes(kw)
      );
    });
  }, [nhatKy.data, tuKhoaNhatKy]);

  const nhomCauHinhTheoNghiepVu = useMemo(() => {
    const kw = tuKhoaCauHinh.trim().toLowerCase();
    const map = new Map<
      keyof typeof THONG_TIN_NHOM_CAU_HINH,
      Array<{ raw: CauHinhQt; friendly: ThongTinThamSoFriendly }>
    >();

    for (const item of cauHinh.data || []) {
      if (KHOA_VAN_CHUYEN_CHUYEN_BIET.has(item.tenThamSo)) continue;
      const friendly = suyRaThongTinCauHinh(item);
      if (kw) {
        const khop =
          friendly.tenHienThi.toLowerCase().includes(kw) ||
          friendly.goiY.toLowerCase().includes(kw) ||
          item.tenThamSo.toLowerCase().includes(kw);
        if (!khop) continue;
      }
      const list = map.get(friendly.nhomNghiepVu) || [];
      list.push({ raw: item, friendly });
      map.set(friendly.nhomNghiepVu, list);
    }

    return Array.from(map.entries()).sort(
      ([a], [b]) => THONG_TIN_NHOM_CAU_HINH[a].thuTu - THONG_TIN_NHOM_CAU_HINH[b].thuTu,
    );
  }, [cauHinh.data, tuKhoaCauHinh]);

  const moFormTaoTaiKhoan = () => {
    setTkDangSua(null);
    formTk.resetFields();
    setMoModalTk(true);
  };

  const moFormSuaTaiKhoan = (record: TaiKhoanQt) => {
    setTkDangSua(record);
    formTk.setFieldsValue({
      hoTen: record.hoTen,
      tenDangNhap: record.tenDangNhap,
      soDienThoai: record.soDienThoai || '',
      vaiTroId: record.vaiTroId || undefined,
    });
    setMoModalTk(true);
  };

  const xuLyLuuTaiKhoan = async () => {
    try {
      const values = await formTk.validateFields();
      if (tkDangSua) {
        await capNhatTaiKhoan.mutateAsync({
          id: tkDangSua.id,
          hoTen: values.hoTen,
          vaiTroId: values.vaiTroId,
          soDienThoai: values.soDienThoai || undefined,
        });
        message.success('Đã cập nhật thông tin tài khoản.');
      } else {
        await taoTaiKhoan.mutateAsync({
          hoTen: values.hoTen,
          tenDangNhap: values.tenDangNhap,
          matKhau: values.matKhau,
          vaiTroId: values.vaiTroId,
          soDienThoai: values.soDienThoai || undefined,
          maPin: values.maPin || undefined,
        });
        message.success('Đã tạo tài khoản mới thành công.');
      }
      setMoModalTk(false);
      formTk.resetFields();
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      message.error(err instanceof Error ? err.message : 'Không thể lưu tài khoản');
    }
  };

  const xuLyDatLaiMatKhau = async () => {
    if (!tkDatLaiMk) return;
    try {
      const values = await formDatLaiMk.validateFields();
      await datLaiMatKhau.mutateAsync({
        id: tkDatLaiMk.id,
        matKhauMoi: values.matKhauMoi,
      });
      message.success(`Đã đặt lại mật khẩu cho tài khoản ${tkDatLaiMk.tenDangNhap}.`);
      setTkDatLaiMk(null);
      formDatLaiMk.resetFields();
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      message.error(err instanceof Error ? err.message : 'Không thể đặt lại mật khẩu');
    }
  };

  const luuThamSoCauHinh = async (item: CauHinhQt, giaTriCapNhat: string) => {
    try {
      await capNhatCauHinh.mutateAsync({
        tenThamSo: item.tenThamSo,
        giaTri: giaTriCapNhat,
      });
      message.success(`Đã lưu thiết lập "${suyRaThongTinCauHinh(item).tenHienThi}".`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Không thể cập nhật cấu hình');
    }
  };

  return (
    <div>
      <Card className="qt-bento-table-card" bordered={false}>
      <Tabs
        items={[
          {
            key: 'tai-khoan',
            label: `Tài khoản (${(taiKhoan.data || []).length})`,
            children: (
              <div>
                <Space wrap style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
                  <Space wrap>
                    <Input
                      allowClear
                      prefix={<SearchOutlined />}
                      placeholder="Tìm theo mã, họ tên, tên đăng nhập, SĐT..."
                      value={tuKhoaTk}
                      onChange={(e) => setTuKhoaTk(e.target.value)}
                      style={{ width: 280 }}
                    />
                    <Select
                      allowClear
                      placeholder="Lọc theo vai trò"
                      value={locVaiTro}
                      onChange={setLocVaiTro}
                      style={{ width: 170 }}
                      options={(vaiTro.data || []).map((v) => ({
                        value: v.ma,
                        label: layNhanTrangThai(v.ma).nhan,
                      }))}
                    />
                    <Select
                      allowClear
                      placeholder="Lọc trạng thái"
                      value={locTrangThaiTk}
                      onChange={setLocTrangThaiTk}
                      style={{ width: 165 }}
                      options={[
                        { value: 'HOAT_DONG', label: layNhanTrangThai('HOAT_DONG').nhan },
                        { value: 'TAM_KHOA', label: layNhanTrangThai('TAM_KHOA').nhan },
                        { value: 'NGUNG_HOAT_DONG', label: layNhanTrangThai('NGUNG_HOAT_DONG').nhan },
                      ]}
                    />
                    {(tuKhoaTk || locVaiTro || locTrangThaiTk) && (
                      <Button
                        icon={<ClearOutlined />}
                        onClick={() => {
                          setTuKhoaTk('');
                          setLocVaiTro(undefined);
                          setLocTrangThaiTk(undefined);
                        }}
                      >
                        Xóa bộ lọc
                      </Button>
                    )}
                  </Space>
                  <Button type="primary" icon={<PlusOutlined />} onClick={moFormTaoTaiKhoan}>
                    Thêm tài khoản
                  </Button>
                </Space>

                <Table<TaiKhoanQt>
                  rowKey="id"
                  size="small"
                  loading={taiKhoan.isLoading}
                  dataSource={dsTaiKhoanLoc}
                  pagination={{
                    pageSize: 10,
                    showSizeChanger: true,
                    showTotal: (total) => `Tổng ${total} tài khoản`,
                  }}
                  columns={[
                    { title: 'Mã NV', dataIndex: 'maTk', width: 100 },
                    {
                      title: 'Nhân sự',
                      dataIndex: 'hoTen',
                      width: 220,
                      render: (v: string, r) => (
                        <ONguoiPhuTrach
                          ten={v}
                          phuDe={`@${r.tenDangNhap}`}
                          nhanManh={r.vaiTroMa === 'QUAN_LY'}
                        />
                      ),
                    },
                    {
                      title: 'Số điện thoại',
                      dataIndex: 'soDienThoai',
                      width: 120,
                      render: (v: string | null) => v || '—',
                    },
                    {
                      title: 'Vai trò',
                      dataIndex: 'vaiTroMa',
                      width: 145,
                      render: (v: string, r) => {
                        const info = layNhanTrangThai(v);
                        return (
                          <Tag
                            color={info.mau}
                            style={{
                              fontWeight: 600,
                              borderRadius: 999,
                              padding: '1px 10px',
                              margin: 0,
                            }}
                          >
                            {r.vaiTroTen || info.nhan}
                          </Tag>
                        );
                      },
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      width: 140,
                      render: (v: string) => <ChipTrangThai ma={v} />,
                    },
                    {
                      title: 'Ngày tạo',
                      dataIndex: 'taoLuc',
                      width: 145,
                      render: (v: string) => (v ? dinhDangNgayGioVn(v) : '—'),
                    },
                    {
                      title: 'Thao tác',
                      width: 132,
                      render: (_, r) => {
                        const dangHoatDong = r.trangThai === 'HOAT_DONG';
                        return (
                          <Space direction="vertical" size={4} style={{ width: '100%' }}>
                            <Button
                              size="small"
                              block
                              icon={<EditOutlined />}
                              onClick={() => moFormSuaTaiKhoan(r)}
                            >
                              Sửa
                            </Button>
                            <Button
                              size="small"
                              block
                              icon={<KeyOutlined />}
                              onClick={() => {
                                setTkDatLaiMk(r);
                                formDatLaiMk.resetFields();
                              }}
                            >
                              Đổi MK
                            </Button>
                            <Popconfirm
                              title={
                                dangHoatDong
                                  ? `Khóa tài khoản "${r.tenDangNhap}"?`
                                  : `Mở khóa tài khoản "${r.tenDangNhap}"?`
                              }
                              okText="Xác nhận"
                              cancelText="Hủy"
                              onConfirm={async () => {
                                try {
                                  await khoaMoTaiKhoan.mutateAsync({
                                    id: r.id,
                                    khoa: dangHoatDong,
                                  });
                                  message.success(
                                    dangHoatDong
                                      ? `Đã khóa tài khoản ${r.tenDangNhap}`
                                      : `Đã mở khóa tài khoản ${r.tenDangNhap}`,
                                  );
                                } catch (err) {
                                  message.error(
                                    err instanceof Error ? err.message : 'Thao tác thất bại',
                                  );
                                }
                              }}
                            >
                              <Button
                                size="small"
                                block
                                danger={dangHoatDong}
                                icon={dangHoatDong ? <LockOutlined /> : <UnlockOutlined />}
                              >
                                {dangHoatDong ? 'Khóa' : 'Mở khóa'}
                              </Button>
                            </Popconfirm>
                          </Space>
                        );
                      },
                    },
                  ]}
                />
              </div>
            ),
          },
          {
            key: 'cau-hinh',
            label: 'Cấu hình cửa hàng',
            children: (
              <Space direction="vertical" style={{ width: '100%' }} size="middle">
                <Card
                  size="small"
                  title={
                    <Space>
                      <EnvironmentOutlined style={{ color: '#084824' }} />
                      <span>Cửa hàng &amp; Phí vận chuyển theo khoảng cách (Kênh Online)</span>
                    </Space>
                  }
                  extra={
                    <Button
                      type="primary"
                      icon={<SaveOutlined />}
                      loading={capNhatCauHinhVanChuyen.isPending}
                      onClick={() => void xuLyLuuCauHinhVanChuyen()}
                    >
                      Lưu cấu hình vận chuyển
                    </Button>
                  }
                >
                  <Row gutter={[16, 14]}>
                    <Col xs={24} lg={16}>
                      <Typography.Text strong>Địa chỉ cửa hàng (điểm xuất phát giao hàng)</Typography.Text>
                      <Space.Compact style={{ width: '100%', marginTop: 6 }}>
                        <Input
                          value={diaChiCuaHang}
                          onChange={(e) => setDiaChiCuaHang(e.target.value)}
                          placeholder="Ví dụ: 128 Nguyễn Đình Chiểu, Phường Đa Kao, Quận 1, TP. Hồ Chí Minh"
                          prefix={<EnvironmentOutlined />}
                        />
                        <Button
                          icon={<AimOutlined />}
                          loading={dinhViDiaChi.isPending}
                          onClick={() => void xuLyTimToaDo()}
                        >
                          Tự tìm tọa độ
                        </Button>
                      </Space.Compact>
                    </Col>
                    <Col xs={12} lg={4}>
                      <Typography.Text strong>Vĩ độ (lat)</Typography.Text>
                      <InputNumber
                        style={{ width: '100%', marginTop: 6 }}
                        step={0.0001}
                        min={-90}
                        max={90}
                        value={viDoCuaHang}
                        onChange={(v) => setViDoCuaHang(Number(v ?? 0))}
                      />
                    </Col>
                    <Col xs={12} lg={4}>
                      <Typography.Text strong>Kinh độ (lng)</Typography.Text>
                      <InputNumber
                        style={{ width: '100%', marginTop: 6 }}
                        step={0.0001}
                        min={-180}
                        max={180}
                        value={kinhDoCuaHang}
                        onChange={(v) => setKinhDoCuaHang(Number(v ?? 0))}
                      />
                    </Col>

                    {thongBaoDinhVi && (
                      <Col span={24}>
                        <Alert
                          showIcon
                          type={thongBaoDinhVi.loai}
                          message={thongBaoDinhVi.noiDung}
                          closable
                          onClose={() => setThongBaoDinhVi(null)}
                        />
                      </Col>
                    )}

                    <Col xs={12} md={8} xl={4}>
                      <Typography.Text strong>Phí cơ bản (đ)</Typography.Text>
                      <InputNumber
                        style={{ width: '100%', marginTop: 6 }}
                        min={0}
                        step={1000}
                        formatter={(v) => `${v ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                        parser={(v) => Number((v || '0').replace(/\./g, ''))}
                        value={phiShipCoBan}
                        onChange={(v) => setPhiShipCoBan(Number(v ?? 0))}
                      />
                    </Col>
                    <Col xs={12} md={8} xl={5}>
                      <Typography.Text strong>Số km mở đầu (km)</Typography.Text>
                      <InputNumber
                        style={{ width: '100%', marginTop: 6 }}
                        min={0}
                        step={0.5}
                        value={kmCoBan}
                        onChange={(v) => setKmCoBan(Number(v ?? 0))}
                      />
                    </Col>
                    <Col xs={12} md={8} xl={5}>
                      <Typography.Text strong>Đơn giá km tiếp theo (đ/km)</Typography.Text>
                      <InputNumber
                        style={{ width: '100%', marginTop: 6 }}
                        min={0}
                        step={1000}
                        formatter={(v) => `${v ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                        parser={(v) => Number((v || '0').replace(/\./g, ''))}
                        value={donGiaMoiKm}
                        onChange={(v) => setDonGiaMoiKm(Number(v ?? 0))}
                      />
                    </Col>
                    <Col xs={12} md={8} xl={5}>
                      <Typography.Text strong>Bán kính tối đa (km)</Typography.Text>
                      <InputNumber
                        style={{ width: '100%', marginTop: 6 }}
                        min={0.5}
                        step={1}
                        value={banKinhToiDaKm}
                        onChange={(v) => setBanKinhToiDaKm(Number(v ?? 1))}
                      />
                    </Col>
                    <Col xs={24} md={8} xl={5}>
                      <Typography.Text strong>Miễn phí ship từ (đ)</Typography.Text>
                      <InputNumber
                        style={{ width: '100%', marginTop: 6 }}
                        min={0}
                        step={10000}
                        formatter={(v) => `${v ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                        parser={(v) => Number((v || '0').replace(/\./g, ''))}
                        value={nguongMienPhiShip}
                        onChange={(v) => setNguongMienPhiShip(Number(v ?? 0))}
                      />
                    </Col>

                    <Col span={24}>
                      <div
                        style={{
                          background: '#F6FBF8',
                          border: '1px solid #D1E7D8',
                          borderRadius: 10,
                          padding: '10px 14px',
                        }}
                      >
                        <Typography.Text strong style={{ color: '#084824', fontSize: 12 }}>
                          Xem trước bảng tính phí tự động (đồng bộ công thức @sieuthi/shared):
                        </Typography.Text>
                        <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                          {mauTinhThuPhiShip.map(({ km, donThuong }) => (
                            <Tag
                              key={km}
                              color={donThuong.vuotBanKinh ? 'red' : 'green'}
                              style={{ padding: '4px 10px', marginRight: 0, fontSize: 12 }}
                            >
                              <strong>{String(km).replace('.', ',')} km:</strong>{' '}
                              {donThuong.vuotBanKinh
                                ? `Từ chối giao (> ${banKinhToiDaKm} km)`
                                : `${donThuong.phiShip.toLocaleString('vi-VN')} đ`}
                            </Tag>
                          ))}
                          {nguongMienPhiShip > 0 && (
                            <Tag color="blue" style={{ padding: '4px 10px', marginRight: 0, fontSize: 12 }}>
                              Đơn từ {nguongMienPhiShip.toLocaleString('vi-VN')} đ (≤ {banKinhToiDaKm} km):{' '}
                              <strong>Miễn phí 0 đ</strong>
                            </Tag>
                          )}
                        </div>
                      </div>
                    </Col>
                  </Row>
                </Card>

                <Card size="small">
                  <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
                    <Typography.Text type="secondary">
                      Thiết lập các quy tắc vận hành cửa hàng bằng ngôn ngữ dễ hiểu. Thay đổi có hiệu lực ngay sau khi bấm Lưu.
                    </Typography.Text>
                    <Input
                      allowClear
                      prefix={<SearchOutlined />}
                      placeholder="Tìm nhanh cài đặt (VD: hạn sử dụng, điểm, QR...)"
                      value={tuKhoaCauHinh}
                      onChange={(e) => setTuKhoaCauHinh(e.target.value)}
                      style={{ width: 320 }}
                    />
                  </Space>
                </Card>

                {nhomCauHinhTheoNghiepVu.map(([nhomKey, danhSach]) => {
                  const thongTinNhom = THONG_TIN_NHOM_CAU_HINH[nhomKey];
                  return (
                    <Card
                      key={nhomKey}
                      size="small"
                      title={thongTinNhom.tieuDe}
                      extra={
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {thongTinNhom.moTaNhom}
                        </Typography.Text>
                      }
                    >
                      <Table<{ raw: CauHinhQt; friendly: ThongTinThamSoFriendly }>
                        rowKey={(r) => `${r.raw.nhom}-${r.raw.tenThamSo}`}
                        size="small"
                        loading={cauHinh.isLoading}
                        dataSource={danhSach}
                        pagination={false}
                        columns={[
                          {
                            title: 'Cài đặt',
                            width: '45%',
                            render: (_, { friendly, raw }) => (
                              <div>
                                <Typography.Text strong>{friendly.tenHienThi}</Typography.Text>
                                <div>
                                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                                    {friendly.goiY}
                                  </Typography.Text>
                                </div>
                                <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                                  Mã: <code>{raw.tenThamSo}</code>
                                </Typography.Text>
                              </div>
                            ),
                          },
                          {
                            title: 'Giá trị hiện tại',
                            width: '40%',
                            render: (_, { raw }) => {
                              const key = `${raw.nhom}:${raw.tenThamSo}`;
                              const giaTriHienTai = giaTriMoi[key] ?? raw.giaTri;
                              const laBoolean =
                                raw.kieu === 'BOOLEAN' ||
                                raw.giaTri === 'true' ||
                                raw.giaTri === 'false';

                              if (laBoolean) {
                                const dangBat = giaTriHienTai === 'true';
                                return (
                                  <Space>
                                    <Switch
                                      checked={dangBat}
                                      checkedChildren="Bật"
                                      unCheckedChildren="Tắt"
                                      onChange={(checked) => {
                                        const nextVal = checked ? 'true' : 'false';
                                        setGiaTriMoi((prev) => ({ ...prev, [key]: nextVal }));
                                        void luuThamSoCauHinh(raw, nextVal);
                                      }}
                                    />
                                    <Tag color={dangBat ? 'green' : 'default'}>
                                      {dangBat ? 'Đang bật' : 'Đang tắt'}
                                    </Tag>
                                  </Space>
                                );
                              }

                              return (
                                <Input
                                  value={giaTriHienTai}
                                  onChange={(e) =>
                                    setGiaTriMoi((prev) => ({
                                      ...prev,
                                      [key]: e.target.value,
                                    }))
                                  }
                                  placeholder="Nhập giá trị thiết lập"
                                />
                              );
                            },
                          },
                          {
                            title: 'Lưu',
                            width: '15%',
                            render: (_, { raw }) => {
                              const key = `${raw.nhom}:${raw.tenThamSo}`;
                              const giaTriHienTai = giaTriMoi[key] ?? raw.giaTri;
                              const daThayDoi = giaTriHienTai !== raw.giaTri;
                              return (
                                <Button
                                  size="small"
                                  type={daThayDoi ? 'primary' : 'default'}
                                  icon={<SaveOutlined />}
                                  loading={capNhatCauHinh.isPending}
                                  onClick={() => void luuThamSoCauHinh(raw, giaTriHienTai)}
                                >
                                  Lưu
                                </Button>
                              );
                            },
                          },
                        ]}
                      />
                    </Card>
                  );
                })}
              </Space>
            ),
          },
          {
            key: 'suc-khoe',
            label: 'Sức khỏe & Tác vụ nền',
            children: (
              <Space direction="vertical" style={{ width: '100%' }}>
                <Card
                  extra={
                    <Space>
                      <Button
                        icon={<ReloadOutlined />}
                        onClick={() => {
                          void sucKhoe.refetch();
                          void lanChayJob.refetch();
                        }}
                      >
                        Làm mới
                      </Button>
                      <Button
                        icon={<SyncOutlined />}
                        loading={dongBoOutbox.isPending}
                        onClick={async () => {
                          try {
                            await dongBoOutbox.mutateAsync();
                            message.success('Đã kích hoạt đồng bộ hàng đợi Outbox.');
                          } catch (err) {
                            message.error(
                              err instanceof Error ? err.message : 'Đồng bộ Outbox thất bại',
                            );
                          }
                        }}
                      >
                        Đồng bộ Outbox
                      </Button>
                      <Button
                        type="primary"
                        icon={<PlayCircleOutlined />}
                        loading={chayBuJob.isPending}
                        onClick={async () => {
                          try {
                            await chayBuJob.mutateAsync();
                            message.success('Đã chạy bù tác vụ kiểm tra cận date.');
                          } catch (err) {
                            message.error(
                              err instanceof Error ? err.message : 'Chạy bù tác vụ thất bại',
                            );
                          }
                        }}
                      >
                        Chạy bù kiểm tra cận date
                      </Button>
                      <Button
                        loading={donDepThungRac.isPending}
                        onClick={async () => {
                          try {
                            const kq = (await donDepThungRac.mutateAsync()) as {
                              tongDaXoa?: number;
                              soNgayLuu?: number;
                            };
                            message.success(
                              `Đã dọn thùng rác (giữ ${kq?.soNgayLuu ?? 30} ngày): xóa vĩnh viễn ${kq?.tongDaXoa ?? 0} bản ghi quá hạn.`,
                            );
                          } catch (err) {
                            message.error(
                              err instanceof Error ? err.message : 'Dọn dẹp thùng rác thất bại',
                            );
                          }
                        }}
                      >
                        Dọn dẹp thùng rác ngay
                      </Button>
                    </Space>
                  }
                >
                  <Descriptions bordered size="small" column={2}>
                    <Descriptions.Item label="Trạng thái tổng">
                      <Tag color={trangThaiSk.mau}>{trangThaiSk.nhan}</Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label="Cơ sở dữ liệu">
                      <Tag color="green">{String(sk.csdl || 'Đã kết nối')}</Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label="Phiên bản API">
                      {String(sk.phienBanApi || '1.0.0')}
                    </Descriptions.Item>
                    <Descriptions.Item label="Phiên bản POS tối thiểu">
                      {String(sk.phienBanToiThieuPos || '1.0.0')}
                    </Descriptions.Item>
                    <Descriptions.Item label="Sự kiện Outbox chờ phát">
                      {String(sk.hangDoiOutboxChuaPhat ?? 0)}
                    </Descriptions.Item>
                    <Descriptions.Item label="Dung lượng đĩa trống">
                      {sk.diaTrongMb != null ? `${sk.diaTrongMb} MB` : '—'}
                    </Descriptions.Item>
                  </Descriptions>
                </Card>

                <Card title="Lịch sử chạy tác vụ nền (pg-boss)">
                  <Table<LanChayJobQt>
                    rowKey="id"
                    size="small"
                    loading={lanChayJob.isLoading}
                    dataSource={lanChayJob.data || []}
                    pagination={{ pageSize: 10 }}
                    columns={[
                      { title: 'Tên tác vụ', dataIndex: 'tenJob' },
                      {
                        title: 'Bắt đầu lúc',
                        dataIndex: 'batDauLuc',
                        render: (v: string) => (v ? dinhDangNgayGioVn(v) : '—'),
                      },
                      {
                        title: 'Kết thúc lúc',
                        dataIndex: 'ketThucLuc',
                        render: (v: string | null) => (v ? dinhDangNgayGioVn(v) : '—'),
                      },
                      {
                        title: 'Trạng thái',
                        dataIndex: 'trangThai',
                        render: (v: string) => {
                          const info = layNhanTrangThai(v);
                          return <Tag color={info.mau}>{info.nhan}</Tag>;
                        },
                      },
                      {
                        title: 'Thông điệp',
                        dataIndex: 'thongDiepLoi',
                        render: (v: string | null) => v || '—',
                      },
                    ]}
                  />
                </Card>
              </Space>
            ),
          },
          {
            key: 'nhat-ky',
            label: `Nhật ký hệ thống (${(nhatKy.data || []).length})`,
            children: (
              <div>
                <Space style={{ marginBottom: 16 }}>
                  <Input
                    allowClear
                    prefix={<SearchOutlined />}
                    placeholder="Tìm theo hành động, đối tượng, lý do, máy..."
                    value={tuKhoaNhatKy}
                    onChange={(e) => setTuKhoaNhatKy(e.target.value)}
                    style={{ width: 320 }}
                  />
                </Space>
                <Table<NhatKyHeThongQt>
                  rowKey="id"
                  size="small"
                  loading={nhatKy.isLoading}
                  dataSource={dsNhatKyLoc}
                  pagination={{
                    pageSize: 15,
                    showSizeChanger: true,
                    showTotal: (t) => `Tổng ${t} dòng nhật ký`,
                  }}
                  columns={[
                    {
                      title: 'Thời gian',
                      dataIndex: 'thoiGian',
                      width: 155,
                      render: (v: string) => dinhDangNgayGioVn(v),
                    },
                    {
                      title: 'Hành động',
                      dataIndex: 'hanhDong',
                      width: 210,
                      render: (v: string) => {
                        const info = layNhanTrangThai(v);
                        return <Tag color={info.mau}>{info.nhan}</Tag>;
                      },
                    },
                    { title: 'Đối tượng', dataIndex: 'doiTuong', width: 220 },
                    {
                      title: 'Lý do / Ghi chú',
                      dataIndex: 'lyDo',
                      render: (v: string | null) => v || '—',
                    },
                    {
                      title: 'Máy thực hiện',
                      dataIndex: 'mayId',
                      width: 130,
                      render: (v: string | null) => v || '—',
                    },
                  ]}
                />
              </div>
            ),
          },
        ]}
      />
      </Card>

      <Modal
        open={moModalTk}
        title={tkDangSua ? `Cập nhật tài khoản: ${tkDangSua.tenDangNhap}` : 'Thêm tài khoản mới'}
        okText={tkDangSua ? 'Lưu thay đổi' : 'Tạo tài khoản'}
        cancelText="Hủy"
        confirmLoading={taoTaiKhoan.isPending || capNhatTaiKhoan.isPending}
        onCancel={() => setMoModalTk(false)}
        onOk={() => void xuLyLuuTaiKhoan()}
      >
        <Form form={formTk} layout="vertical">
          <Form.Item
            name="hoTen"
            label="Họ và tên"
            rules={[{ required: true, message: 'Vui lòng nhập họ tên nhân viên' }]}
          >
            <Input placeholder="Ví dụ: Nguyễn Văn An" />
          </Form.Item>
          {!tkDangSua && (
            <>
              <Form.Item
                name="tenDangNhap"
                label="Tên đăng nhập"
                rules={[
                  { required: true, message: 'Vui lòng nhập tên đăng nhập' },
                  { min: 3, message: 'Tên đăng nhập ít nhất 3 ký tự' },
                ]}
              >
                <Input placeholder="Ví dụ: thungan02" />
              </Form.Item>
              <Form.Item
                name="matKhau"
                label="Mật khẩu ban đầu"
                rules={[
                  { required: true, message: 'Vui lòng nhập mật khẩu ban đầu' },
                  { min: 6, message: 'Mật khẩu tối thiểu 6 ký tự' },
                ]}
              >
                <Input.Password placeholder="Ít nhất 6 ký tự" />
              </Form.Item>
            </>
          )}
          <Form.Item
            name="vaiTroId"
            label="Vai trò"
            rules={[{ required: true, message: 'Vui lòng chọn vai trò' }]}
          >
            <Select
              placeholder="Chọn vai trò phân quyền"
              options={(vaiTro.data || []).map((v) => ({
                value: v.id,
                label: `${v.ten} (${layNhanTrangThai(v.ma).nhan})`,
              }))}
            />
          </Form.Item>
          <Form.Item name="soDienThoai" label="Số điện thoại">
            <Input placeholder="Ví dụ: 0901234567" />
          </Form.Item>
          {!tkDangSua && (
            <Form.Item
              name="maPin"
              label="Mã PIN duyệt nhanh (tùy chọn, dành cho Quản lý)"
              rules={[{ len: 6, message: 'Mã PIN gồm đúng 6 chữ số' }]}
            >
              <Input.Password placeholder="6 chữ số (nếu có)" maxLength={6} />
            </Form.Item>
          )}
        </Form>
      </Modal>

      <Modal
        open={Boolean(tkDatLaiMk)}
        title={`Đặt lại mật khẩu: ${tkDatLaiMk?.tenDangNhap || ''}`}
        okText="Cập nhật mật khẩu"
        cancelText="Hủy"
        confirmLoading={datLaiMatKhau.isPending}
        onCancel={() => setTkDatLaiMk(null)}
        onOk={() => void xuLyDatLaiMatKhau()}
      >
        <Form form={formDatLaiMk} layout="vertical">
          <Form.Item
            name="matKhauMoi"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu mới' },
              { min: 6, message: 'Mật khẩu phải từ 6 ký tự trở lên' },
            ]}
          >
            <Input.Password placeholder="Nhập mật khẩu mới" />
          </Form.Item>
          <Form.Item
            name="xacNhanMatKhau"
            label="Xác nhận mật khẩu mới"
            dependencies={['matKhauMoi']}
            rules={[
              { required: true, message: 'Vui lòng xác nhận lại mật khẩu mới' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('matKhauMoi') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Mật khẩu xác nhận không khớp'));
                },
              }),
            ]}
          >
            <Input.Password placeholder="Nhập lại mật khẩu mới" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
