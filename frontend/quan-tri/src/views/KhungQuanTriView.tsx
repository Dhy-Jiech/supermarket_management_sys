import React, { useEffect, useMemo, useState } from 'react';
import { layNhanTrangThai } from '@sieuthi/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import {
  Badge,
  Button,
  Descriptions,
  Divider,
  Dropdown,
  Empty,
  Form,
  Input,
  List,
  Modal,
  Popconfirm,
  Popover,
  Segmented,
  Space,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import type { MenuProps } from 'antd';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Bell,
  Check,
  ClipboardCheck,
  Clock,
  Database,
  FileBarChart2,
  Gift,
  Globe,
  HelpCircle,
  Info,
  KeyRound,
  LayoutGrid,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Share2,
  ShoppingBag,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import logoIcon from '@sieuthi/shared/logo/logo1.png';
import logoChu from '@sieuthi/shared/logo/logo2.png';
import { layBaseUrlWs } from '../models/services/apiClient';
import { quanTriApi } from '../models/services/quanTriApi';
import type { MucDoNghiemTrongQt, NhomThongBaoQt } from '../models/types';
import { dinhDangNgayGioVn } from '../models/utils/dinhDang';
import { useAuthQuanTri } from '../viewmodels/useAuthQuanTri';
import {
  useHeThongVanHanhQueries,
  useThongBaoHeaderQueries,
} from '../viewmodels/useQuanTriQueries';
import { BieuTuong, NutChuyenChuDe, STROKE_WIDTH_CHUAN } from './components/BieuTuong';
import { ChatbotWidget } from './components/ChatbotWidget';
import { DanhMucPage } from './pages/DanhMucPage';
import { DonHangOnlinePage } from './pages/DonHangOnlinePage';
import { HeThongVanHanhPage } from './pages/HeThongVanHanhPage';
import { HuongDanVaThongTinHeThongPage } from './pages/HuongDanVaThongTinHeThongPage';
import { KhoCanDatePage } from './pages/KhoCanDatePage';
import { KiemKeGiaoCaPage } from './pages/KiemKeGiaoCaPage';
import { MuaHangPage } from './pages/MuaHangPage';
import {
  CaHoaDonPage,
  KhachHangPage,
  KhuyenMaiPage,
} from './pages/NghiepVuKhacPages';
import { TongQuanNhanhPage } from './pages/TongQuanNhanhPage';
import { TongQuanPage } from './pages/TongQuanPage';

export type MucMenu =
  | 'tong-quan'
  | 'bao-cao'
  | 'danh-muc'
  | 'mua-hang'
  | 'kho-can-date'
  | 'khuyen-mai'
  | 'kiem-ke'
  | 'ca-hoa-don'
  | 'khach-hang'
  | 'don-hang-online'
  | 'he-thong'
  | 'huong-dan-he-thong';

export interface ThietLapMucMenu {
  key: MucMenu;
  icon: React.ReactNode;
  label: string;
  moTa: string;
  quyen: string | string[];
}

export const CAC_MUC_MENU: ThietLapMucMenu[] = [
  {
    key: 'tong-quan',
    icon: <BarChart3 size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    label: 'Tổng quan',
    moTa: 'Bức tranh vận hành nhanh trong ngày: doanh thu, đơn Online, cảnh báo kho và ca làm việc',
    quyen: ['bao_cao.ban_hang_kho', 'bao_cao.tai_chinh'],
  },
  {
    key: 'don-hang-online',
    icon: <Globe size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    label: 'Đơn hàng Online',
    moTa: 'Tiếp nhận, chuẩn bị, giao hàng và phát hành hóa đơn cho đơn đặt từ Website KeyMart',
    quyen: ['don_online.xu_ly'],
  },
  {
    key: 'danh-muc',
    icon: <LayoutGrid size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    label: 'Danh mục',
    moTa: 'Quản lý nhóm hàng, sản phẩm, đơn vị quy đổi và lịch sử giá bán',
    quyen: ['danh_muc.ghi', 'gia.sua'],
  },
  {
    key: 'mua-hang',
    icon: <ShoppingBag size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    label: 'Mua hàng',
    moTa: 'Đơn đặt hàng (PO), phiếu nhận hàng, trả hàng NCC và công nợ',
    quyen: ['mua_hang.ghi', 'nhan_hang.ghi'],
  },
  {
    key: 'kho-can-date',
    icon: <Database size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    label: 'Kho & Cận date',
    moTa: 'Theo dõi lô hàng FEFO, cảnh báo hạn dùng, soát hạn và phiếu hủy hàng',
    quyen: ['kho.xem', 'kho.duyet', 'can_date.xu_ly'],
  },
  {
    key: 'khuyen-mai',
    icon: <Gift size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    label: 'Khuyến mãi',
    moTa: 'Chương trình khuyến mãi theo đơn, nhóm hàng, sản phẩm và combo',
    quyen: ['danh_muc.ghi', 'gia.sua'],
  },
  {
    key: 'kiem-ke',
    icon: <ClipboardCheck size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    label: 'Kiểm kê',
    moTa: 'Kế hoạch kiểm kê cuốn chiếu, đối soát chênh lệch và phiếu điều chỉnh',
    quyen: ['kiem_ke.thuc_hien', 'kiem_ke.ke_hoach'],
  },
  {
    key: 'ca-hoa-don',
    icon: <Clock size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    label: 'Ca & Hóa đơn',
    moTa: 'Quản lý ca thu ngân, đối soát kết ca và tra cứu chi tiết hóa đơn',
    quyen: ['ca.xac_nhan_chenh_lech', 'hoa_don.huy_doi_tra_duyet', 'ca.lap_lich'],
  },
  {
    key: 'khach-hang',
    icon: <Users size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    label: 'Khách hàng',
    moTa: 'Hồ sơ khách hàng thân thiết, lịch sử tích điểm và đổi voucher',
    quyen: ['khach_hang.quan_ly', 'khach_hang.dieu_chinh_diem'],
  },
  {
    key: 'bao-cao',
    icon: <FileBarChart2 size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    label: 'Báo cáo',
    moTa: 'Báo cáo phân tích chi tiết doanh thu, nhập hàng NCC, tồn kho, tài chính P&L và xuất Excel/PDF',
    quyen: ['bao_cao.ban_hang_kho', 'bao_cao.tai_chinh'],
  },
  {
    key: 'he-thong',
    icon: <Settings size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    label: 'Hệ thống',
    moTa: 'Tài khoản nhân sự, lịch làm việc, cấu hình vận hành và nhật ký',
    quyen: ['tai_khoan.quan_ly', 'cau_hinh.diem_voucher'],
  },
  {
    key: 'huong-dan-he-thong',
    icon: <HelpCircle size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
    label: 'Hướng dẫn & Thông tin hệ thống',
    moTa: 'Quy trình vận hành chuẩn, trạng thái kết nối dịch vụ và công thức báo cáo',
    quyen: [],
  },
];

export function layMucMenuMacDinh(coQuyen: (ma: string) => boolean): MucMenu {
  const allowed = CAC_MUC_MENU.find((m) => {
    if (m.key === 'huong-dan-he-thong') return false;
    return Array.isArray(m.quyen) ? m.quyen.some((q) => coQuyen(q)) : coQuyen(m.quyen);
  });
  return allowed ? allowed.key : 'tong-quan';
}

function layChuCaiDau(hoTen?: string | null): string {
  if (!hoTen) return 'NV';
  const parts = hoTen.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export const KhungQuanTriView: React.FC = () => {
  const queryClient = useQueryClient();
  const { nguoiDung, dangXuat, coQuyen } = useAuthQuanTri();
  const coQuyenDonOnline = coQuyen('don_online.xu_ly');

  const thongKeDonOnlineQuery = useQuery({
    queryKey: ['don-hang-online', 'thong-ke-nhanh'],
    queryFn: () => quanTriApi.layThongKeNhanhDonOnline(),
    enabled: coQuyenDonOnline,
    refetchInterval: 20_000,
  });

  useEffect(() => {
    if (!nguoiDung?.chiNhanhId || !coQuyenDonOnline) return;
    const baseWs = layBaseUrlWs();
    const socket = io(baseWs ? `${baseWs}/ws` : '/ws', { transports: ['websocket', 'polling'] });
    socket.on('connect', () => {
      socket.emit('tham-gia-chi-nhanh', { chiNhanhId: nguoiDung.chiNhanhId });
    });
    socket.on('don-online.moi', (payload?: { maDon?: string; hoTenNguoiNhan?: string }) => {
      message.info(
        payload?.maDon
          ? `Có đơn hàng Online mới #${payload.maDon} từ ${payload.hoTenNguoiNhan || 'khách hàng'}!`
          : 'Có đơn hàng Online mới từ Website KeyMart!',
      );
      void queryClient.invalidateQueries({ queryKey: ['don-hang-online'] });
      void queryClient.invalidateQueries({ queryKey: ['thong-bao-header'] });
    });
    socket.on('don-online.cap-nhat', () => {
      void queryClient.invalidateQueries({ queryKey: ['don-hang-online'] });
      void queryClient.invalidateQueries({ queryKey: ['thong-bao-header'] });
    });
    return () => {
      socket.disconnect();
    };
  }, [nguoiDung?.chiNhanhId, coQuyenDonOnline, queryClient]);
  const [mucDangChon, setMucDangChon] = useState<MucMenu>(() => layMucMenuMacDinh(coQuyen));
  const [sidebarThuGon, setSidebarThuGon] = useState<boolean>(() => {
    try {
      return localStorage.getItem('st_qt_sidebar_thu_gon') === '1';
    } catch {
      return false;
    }
  });

  const doiTrangThaiSidebar = () => {
    setSidebarThuGon((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('st_qt_sidebar_thu_gon', next ? '1' : '0');
      } catch {
        // Bỏ qua nếu môi trường không có localStorage
      }
      return next;
    });
  };

  useEffect(() => {
    const hopLe = CAC_MUC_MENU.some((m) => {
      if (m.key !== mucDangChon) return false;
      if (Array.isArray(m.quyen) && m.quyen.length === 0) return true;
      return Array.isArray(m.quyen) ? m.quyen.some((q) => coQuyen(q)) : coQuyen(m.quyen);
    });
    if (!hopLe) {
      setMucDangChon(layMucMenuMacDinh(coQuyen));
    }
  }, [coQuyen, mucDangChon]);

  const [moThongBao, setMoThongBao] = useState(false);
  const [tabKhoMacDinh, setTabKhoMacDinh] = useState<string>('lo-hang');
  const [thongBaoNoiBatId, setThongBaoNoiBatId] = useState<string | null>(null);
  const [nhomThongBaoDangChon, setNhomThongBaoDangChon] = useState<'TAT_CA' | NhomThongBaoQt>(
    'TAT_CA',
  );
  const [mucDoDangChon, setMucDoDangChon] = useState<'TAT_CA' | MucDoNghiemTrongQt>('TAT_CA');
  const [chiChuaDoc, setChiChuaDoc] = useState(false);
  const [moTaiKhoanCaNhan, setMoTaiKhoanCaNhan] = useState(false);
  const [dangXuatFile, setDangXuatFile] = useState(false);
  const [formDoiMk] = Form.useForm();

  const {
    canhBao,
    thongKe,
    danhDauDaXem,
    danhDauDaXemTatCa,
    xoaCanhBao,
    xoaHangLoatCanhBao,
  } = useThongBaoHeaderQueries({
    nhomThongBao: nhomThongBaoDangChon,
    mucDoNghiemTrong: mucDoDangChon,
    daXem: chiChuaDoc ? false : undefined,
  });
  const { doiMatKhauCaNhan } = useHeThongVanHanhQueries();

  // Lấy danh sách nhân sự đang hoạt động cho cụm avatar trên góc phải (chỉ gọi khi có quyền)
  const coQuyenXemNhanSu = coQuyen('tai_khoan.quan_ly');
  const dsNhanSuQuery = useQuery({
    queryKey: ['header-nhan-su-trong-ca'],
    queryFn: () => quanTriApi.layTaiKhoan(),
    enabled: coQuyenXemNhanSu,
    staleTime: 60_000,
  });

  const nhanSuHienThi = useMemo(() => {
    const tuApi = (dsNhanSuQuery.data || [])
      .filter((tk) => tk.trangThai === 'HOAT_DONG')
      .map((tk) => ({
        id: tk.id,
        hoTen: tk.hoTen || tk.tenDangNhap,
        vaiTro: layNhanTrangThai(tk.vaiTroMa).nhan,
      }));
    if (tuApi.length > 0) return tuApi;
    if (nguoiDung) {
      return [
        {
          id: nguoiDung.id,
          hoTen: nguoiDung.hoTen || nguoiDung.tenDangNhap,
          vaiTro: layNhanTrangThai(nguoiDung.vaiTroMa).nhan,
        },
      ];
    }
    return [];
  }, [dsNhanSuQuery.data, nguoiDung]);

  const dsThongBao = useMemo(() => {
    const list = [...(canhBao.data || [])];
    return list.sort((a, b) => Number(a.daXem) - Number(b.daXem));
  }, [canhBao.data]);

  const soChuaDoc = useMemo(
    () => thongKe.data?.tongChuaDoc ?? dsThongBao.filter((item) => !item.daXem).length,
    [thongKe.data, dsThongBao],
  );

  const danhSachMenuDuocPhep = useMemo(() => {
    const loc = CAC_MUC_MENU.filter((m) => {
      if (Array.isArray(m.quyen) && m.quyen.length === 0) return true;
      return Array.isArray(m.quyen) ? m.quyen.some((q) => coQuyen(q)) : coQuyen(m.quyen);
    });
    return loc.length > 0 ? loc : CAC_MUC_MENU;
  }, [coQuyen]);

  const mucCoQuyenSet = useMemo(
    () => new Set<MucMenu>(danhSachMenuDuocPhep.map((m) => m.key)),
    [danhSachMenuDuocPhep],
  );

  const mucHienTaiMeta = useMemo(
    () => CAC_MUC_MENU.find((m) => m.key === mucDangChon) ?? CAC_MUC_MENU[0],
    [mucDangChon],
  );

  const xuLyXuatNhanh = async (
    loai: 'doanh-thu' | 'kho' | 'tai-chinh',
    dinhDang: 'xlsx' | 'pdf',
  ) => {
    setDangXuatFile(true);
    try {
      const blob = await quanTriApi.taiBaoCaoXuat(loai, dinhDang);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bao-cao-${loai}.${dinhDang}`;
      a.click();
      URL.revokeObjectURL(url);
      message.success(`Đã xuất tệp bao-cao-${loai}.${dinhDang}`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Không thể xuất báo cáo');
    } finally {
      setDangXuatFile(false);
    }
  };

  const menuChiaSeXuat: MenuProps['items'] = [
    ...(coQuyen('bao_cao.ban_hang_kho')
      ? [
        {
          key: 'xuat-dt-xlsx',
          label: 'Xuất Doanh thu (Excel .xlsx)',
          onClick: () => void xuLyXuatNhanh('doanh-thu', 'xlsx'),
        },
        {
          key: 'xuat-dt-pdf',
          label: 'Xuất Doanh thu (PDF)',
          onClick: () => void xuLyXuatNhanh('doanh-thu', 'pdf'),
        },
        {
          key: 'xuat-kho-xlsx',
          label: 'Xuất Tồn kho (Excel .xlsx)',
          onClick: () => void xuLyXuatNhanh('kho', 'xlsx'),
        },
      ]
      : []),
    ...(coQuyen('bao_cao.tai_chinh')
      ? [
        {
          key: 'xuat-tc-pdf',
          label: 'Xuất Tài chính Lãi/Lỗ (PDF)',
          onClick: () => void xuLyXuatNhanh('tai-chinh', 'pdf'),
        },
      ]
      : []),
    { type: 'divider' as const },
    {
      key: 'copy-link',
      label: 'Sao chép liên kết trang hiện tại',
      onClick: async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          message.success('Đã sao chép liên kết vào bộ nhớ tạm.');
        } catch {
          message.info(window.location.href);
        }
      },
    },
  ];

  // Tách danh sách menu được phép thành 2 nhóm gọn gàng cho Sidebar dọc: MENU CHÍNH & HỆ THỐNG
  const menuChinh = useMemo(
    () =>
      danhSachMenuDuocPhep.filter(
        (m) => m.key !== 'he-thong' && m.key !== 'huong-dan-he-thong',
      ),
    [danhSachMenuDuocPhep],
  );
  const menuHeThong = useMemo(
    () => danhSachMenuDuocPhep.filter((m) => m.key === 'he-thong'),
    [danhSachMenuDuocPhep],
  );

  const noiDungTrang = () => {
    switch (mucDangChon) {
      case 'tong-quan':
        return <TongQuanNhanhPage onChuyenMuc={setMucDangChon} />;
      case 'bao-cao':
        return <TongQuanPage onChuyenMuc={setMucDangChon} />;
      case 'don-hang-online':
        return <DonHangOnlinePage />;
      case 'danh-muc':
        return <DanhMucPage />;
      case 'mua-hang':
        return <MuaHangPage />;
      case 'kho-can-date':
        return (
          <KhoCanDatePage
            tabBanDau={tabKhoMacDinh}
            thongBaoNoiBatId={thongBaoNoiBatId}
          />
        );
      case 'khuyen-mai':
        return <KhuyenMaiPage />;
      case 'kiem-ke':
        return <KiemKeGiaoCaPage />;
      case 'ca-hoa-don':
        return <CaHoaDonPage />;
      case 'khach-hang':
        return <KhachHangPage />;
      case 'he-thong':
        return <HeThongVanHanhPage />;
      case 'huong-dan-he-thong':
        return <HuongDanVaThongTinHeThongPage />;
    }
  };

  const xuLyDoiMatKhauCaNhan = async () => {
    try {
      const values = await formDoiMk.validateFields();
      await doiMatKhauCaNhan.mutateAsync({
        matKhauHienTai: values.matKhauHienTai,
        matKhauMoi: values.matKhauMoi,
      });
      message.success('Đổi mật khẩu thành công.');
      formDoiMk.resetFields();
      setMoTaiKhoanCaNhan(false);
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      message.error(err instanceof Error ? err.message : 'Đổi mật khẩu thất bại');
    }
  };

  const moTrangThongBao = (thongBao?: { id: string; daXem: boolean; loai?: string }) => {
    setMoThongBao(false);
    if (thongBao && !thongBao.daXem) {
      danhDauDaXem.mutate(thongBao.id);
    }
    if (thongBao?.loai === 'DON_ONLINE_MOI' && mucCoQuyenSet.has('don-hang-online')) {
      setMucDangChon('don-hang-online');
      return;
    }
    setTabKhoMacDinh('canh-bao');
    setThongBaoNoiBatId(thongBao?.id ?? null);
    if (mucCoQuyenSet.has('kho-can-date')) {
      setMucDangChon('kho-can-date');
    } else {
      message.info('Tài khoản của bạn không có quyền mở trang Kho & Cảnh báo.');
    }
  };

  const xuLyDocTatCa = async (nhom?: NhomThongBaoQt) => {
    try {
      await danhDauDaXemTatCa.mutateAsync(nhom);
      message.success(
        nhom
          ? 'Đã đánh dấu đã đọc toàn bộ thông báo trong mục này.'
          : 'Đã đánh dấu tất cả thông báo là đã đọc.',
      );
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Không thể cập nhật thông báo');
    }
  };

  const NHOM_META: Record<NhomThongBaoQt, { nhan: string; mau: string; icon: React.ReactNode }> = {
    TON_KHO: { nhan: 'Tồn kho/FEFO', mau: 'volcano', icon: <BieuTuong icon={Database} kichThuoc={14} /> },
    MUA_HANG: { nhan: 'Nhập hàng', mau: 'green', icon: <BieuTuong icon={ShoppingBag} kichThuoc={14} /> },
    DON_HANG: { nhan: 'Đơn hàng', mau: 'green', icon: <BieuTuong icon={ClipboardCheck} kichThuoc={14} /> },
    KHUYEN_MAI: { nhan: 'Khuyến mãi', mau: 'purple', icon: <BieuTuong icon={Gift} kichThuoc={14} /> },
    HE_THONG: { nhan: 'Hệ thống', mau: 'default', icon: <BieuTuong icon={Settings} kichThuoc={14} /> },
  };

  const MUC_DO_META: Record<MucDoNghiemTrongQt, { nhan: string; mau: string; icon: React.ReactNode }> = {
    KHAN_CAP: { nhan: 'Khẩn cấp', mau: 'red', icon: <BieuTuong icon={AlertCircle} kichThuoc={14} /> },
    CANH_BAO: { nhan: 'Cảnh báo', mau: 'orange', icon: <BieuTuong icon={AlertTriangle} kichThuoc={14} /> },
    THONG_TIN: { nhan: 'Thông tin', mau: 'green', icon: <BieuTuong icon={Info} kichThuoc={14} /> },
  };

  const demTheoNhom = thongKe.data?.theoNhom;
  const soChuaDocMucDangChon =
    nhomThongBaoDangChon === 'TAT_CA'
      ? soChuaDoc
      : (demTheoNhom?.[nhomThongBaoDangChon] ?? 0);

  const tabItems = [
    {
      key: 'TAT_CA',
      label: (
        <Space size={4}>
          <span>Tất cả</span>
          {soChuaDoc > 0 && <Badge count={soChuaDoc} size="small" />}
        </Space>
      ),
    },
    ...(['TON_KHO', 'MUA_HANG', 'DON_HANG', 'KHUYEN_MAI', 'HE_THONG'] as NhomThongBaoQt[]).map(
      (nhom) => {
        const count = demTheoNhom?.[nhom] ?? 0;
        const meta = NHOM_META[nhom];
        return {
          key: nhom,
          label: (
            <Space size={4}>
              {meta.icon}
              <span>{meta.nhan}</span>
              {count > 0 && <Badge count={count} size="small" />}
            </Space>
          ),
        };
      },
    ),
  ];

  const noiDungThongBao = (
    <div style={{ width: 520 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 4,
        }}
      >
        <Typography.Text strong>Thông báo &amp; Cảnh báo ({soChuaDoc} chưa đọc)</Typography.Text>
        <Space size={4}>
          {nhomThongBaoDangChon !== 'TAT_CA' && soChuaDocMucDangChon > 0 && (
            <Button
              type="link"
              size="small"
              icon={<BieuTuong icon={Check} kichThuoc={14} />}
              loading={danhDauDaXemTatCa.isPending}
              onClick={() => void xuLyDocTatCa(nhomThongBaoDangChon)}
            >
              Đọc mục này
            </Button>
          )}
          {soChuaDoc > 0 && (
            <Button
              type="link"
              size="small"
              icon={<BieuTuong icon={Check} kichThuoc={14} />}
              loading={danhDauDaXemTatCa.isPending}
              onClick={() => void xuLyDocTatCa()}
            >
              Đọc tất cả
            </Button>
          )}
        </Space>
      </div>

      <Tabs
        size="small"
        activeKey={nhomThongBaoDangChon}
        onChange={(k) => setNhomThongBaoDangChon(k as 'TAT_CA' | NhomThongBaoQt)}
        items={tabItems}
        style={{ marginBottom: 6 }}
      />

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
          gap: 8,
        }}
      >
        <Segmented
          size="small"
          value={mucDoDangChon}
          onChange={(v) => setMucDoDangChon(v as 'TAT_CA' | MucDoNghiemTrongQt)}
          options={[
            { label: 'Mọi mức', value: 'TAT_CA' },
            { label: 'Khẩn cấp', value: 'KHAN_CAP' },
            { label: 'Cảnh báo', value: 'CANH_BAO' },
            { label: 'Thông tin', value: 'THONG_TIN' },
          ]}
        />
        <Button
          size="small"
          type={chiChuaDoc ? 'primary' : 'default'}
          onClick={() => setChiChuaDoc((prev) => !prev)}
        >
          {chiChuaDoc ? 'Đang lọc chưa đọc' : 'Chỉ chưa đọc'}
        </Button>
      </div>

      <div style={{ maxHeight: 360, overflowY: 'auto' }}>
        {dsThongBao.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có thông báo phù hợp" />
        ) : (
          <List
            size="small"
            dataSource={dsThongBao.slice(0, 25)}
            renderItem={(item) => {
              const mucDoMeta = MUC_DO_META[item.mucDoNghiemTrong] ?? MUC_DO_META.CANH_BAO;
              const nhomMeta = NHOM_META[item.nhomThongBao] ?? NHOM_META.TON_KHO;
              return (
                <List.Item
                  onClick={() => moTrangThongBao(item)}
                  style={{
                    cursor: 'pointer',
                    background: item.daXem ? 'transparent' : 'var(--ds-accent-soft)',
                    padding: '8px 10px',
                    borderRadius: 12,
                    marginBottom: 4,
                    borderLeft: item.daXem
                      ? '3px solid transparent'
                      : `3px solid ${item.mucDoNghiemTrong === 'KHAN_CAP'
                        ? 'var(--ds-danger)'
                        : item.mucDoNghiemTrong === 'CANH_BAO'
                          ? 'var(--ds-warning)'
                          : 'var(--ds-accent)'
                      }`,
                  }}
                  actions={[
                    item.daXem ? (
                      <Tag key="read" style={{ marginInlineEnd: 0 }}>
                        Đã đọc
                      </Tag>
                    ) : (
                      <Button
                        key="mark"
                        type="link"
                        size="small"
                        onClick={async (e) => {
                          e.stopPropagation();
                          try {
                            await danhDauDaXem.mutateAsync(item.id);
                          } catch (err) {
                            message.error(
                              err instanceof Error ? err.message : 'Không thể đánh dấu đã đọc',
                            );
                          }
                        }}
                      >
                        Đã đọc
                      </Button>
                    ),
                    <span key="del" onClick={(e) => e.stopPropagation()}>
                      <Popconfirm
                        title="Xóa thông báo này?"
                        okText="Xóa"
                        okButtonProps={{ danger: true }}
                        cancelText="Hủy"
                        onConfirm={() => xoaCanhBao.mutate(item.id)}
                      >
                        <Button
                          type="text"
                          size="small"
                          danger
                          aria-label="Xóa thông báo"
                          icon={<BieuTuong icon={Trash2} kichThuoc={15} />}
                        />
                      </Popconfirm>
                    </span>,
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Space size={4} wrap>
                        <Tag color={mucDoMeta.mau} icon={mucDoMeta.icon}>
                          {mucDoMeta.nhan}
                        </Tag>
                        <Tag color={nhomMeta.mau} icon={nhomMeta.icon}>
                          {nhomMeta.nhan}
                        </Tag>
                        <Typography.Text strong={!item.daXem} style={{ fontSize: 13 }}>
                          {item.tieuDe || item.tenHang || layNhanTrangThai(item.loai).nhan}
                        </Typography.Text>
                      </Space>
                    }
                    description={
                      <div>
                        <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                          {item.noiDung}
                        </div>
                        {item.thoiGian && (
                          <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                            {dinhDangNgayGioVn(item.thoiGian)}
                          </Typography.Text>
                        )}
                      </div>
                    }
                  />
                </List.Item>
              );
            }}
          />
        )}
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          marginTop: 8,
          paddingTop: 8,
          borderTop: '1px solid var(--ds-border)',
        }}
      >
        <Button
          type="link"
          size="small"
          style={{ paddingInline: 0, fontWeight: 600 }}
          onClick={() => moTrangThongBao()}
        >
          Xem tất cả thông báo →
        </Button>
        <Space size={4}>
          <Popconfirm
            title="Xóa tất cả thông báo đã đọc?"
            okText="Xóa"
            cancelText="Hủy"
            onConfirm={() =>
              xoaHangLoatCanhBao.mutate({
                chiDaXem: true,
                nhomThongBao: nhomThongBaoDangChon,
              })
            }
          >
            <Button
              size="small"
              type="text"
              icon={<BieuTuong icon={Trash2} kichThuoc={14} />}
              disabled={!dsThongBao.some((i) => i.daXem)}
              loading={xoaHangLoatCanhBao.isPending}
            >
              Xóa đã đọc
            </Button>
          </Popconfirm>
          <Popconfirm
            title="Xóa tất cả thông báo trong mục này?"
            okText="Xóa tất cả"
            okButtonProps={{ danger: true }}
            cancelText="Hủy"
            onConfirm={() =>
              xoaHangLoatCanhBao.mutate({
                chiDaXem: false,
                nhomThongBao: nhomThongBaoDangChon,
              })
            }
          >
            <Button
              size="small"
              type="text"
              danger
              icon={<BieuTuong icon={Trash2} kichThuoc={14} />}
              disabled={dsThongBao.length === 0}
              loading={xoaHangLoatCanhBao.isPending}
            >
              Xóa tất cả
            </Button>
          </Popconfirm>
        </Space>
      </div>
    </div>
  );

  const vaiTroNhan = layNhanTrangThai(nguoiDung?.vaiTroMa || 'QUAN_LY');
  const avatarToiDa = 3;
  const nhanSuHienThiCat = nhanSuHienThi.slice(0, avatarToiDa);
  const soNhanSuDu = Math.max(0, nhanSuHienThi.length - avatarToiDa);

  const renderMucSidebar = (
    key: string,
    icon: React.ReactNode,
    label: string,
    active: boolean,
    onClick: () => void,
  ) => {
    const button = (
      <button
        key={key}
        type="button"
        className={`qt-sidebar-item${active ? ' is-active' : ''}`}
        onClick={onClick}
        aria-current={active ? 'page' : undefined}
        aria-label={label}
      >
        <span className="qt-sidebar-item-icon" aria-hidden="true">
          {icon}
        </span>
        {!sidebarThuGon && <span className="qt-sidebar-item-label">{label}</span>}
      </button>
    );

    if (sidebarThuGon) {
      return (
        <Tooltip key={key} title={label} placement="right">
          {button}
        </Tooltip>
      );
    }
    return button;
  };

  return (
    <div className="qt-desktop-shell">
      {/* 1. Thanh Sidebar dọc cố định bên trái (236px, có nút Thu gọn/Mở rộng còn 72px) */}
      <aside
        className={`qt-sidebar${sidebarThuGon ? ' is-collapsed' : ''}`}
        aria-label="Điều hướng quản trị"
      >
        <div className="qt-sidebar-header">
          <button
            type="button"
            className="qt-sidebar-brand"
            onClick={() => setMucDangChon(layMucMenuMacDinh(coQuyen))}
            title="KeyMart — Về trang chính"
          >
            <span className="qt-brand-logo-wrap" aria-hidden="true">
              <img src={logoIcon} alt="KeyMart" className="qt-brand-logo-icon" />
            </span>
            {!sidebarThuGon && (
              <span className="qt-sidebar-brand-text">
                <img src={logoChu} alt="KeyMart" className="qt-brand-logo-wordmark" />
                <span className="qt-brand-sub">Cổng Quản trị</span>
              </span>
            )}
          </button>

          <Tooltip title={sidebarThuGon ? 'Mở rộng menu' : 'Thu gọn menu'} placement="right">
            <button
              type="button"
              className="qt-sidebar-toggle"
              onClick={doiTrangThaiSidebar}
              aria-label={sidebarThuGon ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
              aria-expanded={!sidebarThuGon}
            >
              {sidebarThuGon ? (
                <PanelLeftOpen size={17} strokeWidth={STROKE_WIDTH_CHUAN} />
              ) : (
                <PanelLeftClose size={17} strokeWidth={STROKE_WIDTH_CHUAN} />
              )}
            </button>
          </Tooltip>
        </div>

        <nav className="qt-sidebar-nav" aria-label="Điều hướng chính">
          <div className="qt-sidebar-section">
            {!sidebarThuGon && <div className="qt-sidebar-section-title">MENU CHÍNH</div>}
            <div className="qt-sidebar-group">
              {menuChinh.map((item) => {
                const soDonCanXuLy =
                  item.key === 'don-hang-online'
                    ? (thongKeDonOnlineQuery.data?.canXuLy ?? 0)
                    : 0;
                const nhanHienThi =
                  soDonCanXuLy > 0 ? `${item.label} (${soDonCanXuLy})` : item.label;
                return renderMucSidebar(
                  item.key,
                  item.icon,
                  nhanHienThi,
                  item.key === mucDangChon,
                  () => setMucDangChon(item.key),
                );
              })}
            </div>
          </div>

          <div className="qt-sidebar-section qt-sidebar-section-bottom">
            {!sidebarThuGon && <div className="qt-sidebar-section-title">HỆ THỐNG</div>}
            <div className="qt-sidebar-group">
              {menuHeThong.map((item) =>
                renderMucSidebar(
                  item.key,
                  item.icon,
                  'Hệ thống & Cài đặt',
                  item.key === mucDangChon,
                  () => setMucDangChon(item.key),
                ),
              )}
              {renderMucSidebar(
                'huong-dan-he-thong',
                <HelpCircle size={17} strokeWidth={STROKE_WIDTH_CHUAN} />,
                'Hướng dẫn & Hệ thống',
                mucDangChon === 'huong-dan-he-thong',
                () => setMucDangChon('huong-dan-he-thong'),
              )}
            </div>
          </div>
        </nav>
      </aside>

      {/* 2. Cột nội dung chính bên phải: Header siêu thoáng + Nội dung cuộn độc lập */}
      <div className="qt-main-column">
        <header className="qt-topbar">
          <div className="qt-topbar-left">
            <div className="qt-topbar-heading">
              <span className="qt-topbar-title">{mucHienTaiMeta.label}</span>
              <span className="qt-topbar-sub">{mucHienTaiMeta.moTa}</span>
            </div>
          </div>

          {/* Góc trên bên phải: Avatar nhân sự (+N), Chia sẻ/Xuất báo cáo, Sáng/Tối, Chuông, Tài khoản */}
          <div className="qt-topbar-right">
            <Tooltip
              title={
                <div>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>Nhân sự đang hoạt động</div>
                  {nhanSuHienThi.map((ns) => (
                    <div key={ns.id} style={{ fontSize: 12 }}>
                      • {ns.hoTen} ({ns.vaiTro})
                    </div>
                  ))}
                </div>
              }
            >
              <div
                className="qt-staff-avatars"
                onClick={() => {
                  if (mucCoQuyenSet.has('he-thong')) setMucDangChon('he-thong');
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && mucCoQuyenSet.has('he-thong')) setMucDangChon('he-thong');
                }}
              >
                <div className="qt-avatar-stack">
                  {nhanSuHienThiCat.map((ns, idx) => (
                    <span
                      key={ns.id}
                      className={`qt-avatar-circle${idx === 0 ? ' is-dark' : ''}`}
                    >
                      {layChuCaiDau(ns.hoTen)}
                    </span>
                  ))}
                </div>
                {soNhanSuDu > 0 && <span className="qt-avatar-overflow">+{soNhanSuDu}</span>}
              </div>
            </Tooltip>

            <Dropdown menu={{ items: menuChiaSeXuat }} trigger={['click']} placement="bottomRight">
              <button
                type="button"
                className="qt-share-btn"
                disabled={dangXuatFile}
              >
                <Share2 size={15} strokeWidth={STROKE_WIDTH_CHUAN} />
                <span>Chia sẻ / Xuất báo cáo</span>
              </button>
            </Dropdown>

            <NutChuyenChuDe />

            <Popover
              content={noiDungThongBao}
              trigger="click"
              placement="bottomRight"
              open={moThongBao}
              onOpenChange={setMoThongBao}
            >
              <Badge count={soChuaDoc} size="small" overflowCount={99}>
                <button
                  type="button"
                  className="qt-circle-btn"
                  aria-label="Thông báo"
                  title="Thông báo & Cảnh báo"
                >
                  <Bell size={18} strokeWidth={STROKE_WIDTH_CHUAN} />
                </button>
              </Badge>
            </Popover>

            <Tooltip title={`${nguoiDung?.hoTen || nguoiDung?.tenDangNhap} (${vaiTroNhan.nhan})`}>
              <button
                type="button"
                className="qt-circle-btn"
                aria-label="Tài khoản cá nhân"
                onClick={() => {
                  formDoiMk.resetFields();
                  setMoTaiKhoanCaNhan(true);
                }}
              >
                <User size={18} strokeWidth={STROKE_WIDTH_CHUAN} />
              </button>
            </Tooltip>

            <Tooltip title="Đăng xuất">
              <button
                type="button"
                className="qt-circle-btn"
                aria-label="Đăng xuất"
                onClick={dangXuat}
              >
                <LogOut size={18} strokeWidth={STROKE_WIDTH_CHUAN} />
              </button>
            </Tooltip>
          </div>
        </header>

        <main className="qt-shell-content">
          <div className="qt-content-inner">{noiDungTrang()}</div>
        </main>
      </div>

      {/* Modal Tài khoản cá nhân & Đổi mật khẩu */}
      <Modal
        open={moTaiKhoanCaNhan}
        title="Tài khoản cá nhân"
        footer={null}
        onCancel={() => setMoTaiKhoanCaNhan(false)}
      >
        <Descriptions bordered size="small" column={1}>
          <Descriptions.Item label="Họ và tên">{nguoiDung?.hoTen || '—'}</Descriptions.Item>
          <Descriptions.Item label="Tên đăng nhập">{nguoiDung?.tenDangNhap || '—'}</Descriptions.Item>
          <Descriptions.Item label="Vai trò">
            <Tag color={vaiTroNhan.mau}>{vaiTroNhan.nhan}</Tag>
          </Descriptions.Item>
        </Descriptions>

        <Divider orientation="left">Đổi mật khẩu</Divider>

        <Form form={formDoiMk} layout="vertical" onFinish={() => void xuLyDoiMatKhauCaNhan()}>
          <Form.Item
            name="matKhauHienTai"
            label="Mật khẩu hiện tại"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại' }]}
          >
            <Input.Password
              prefix={<BieuTuong icon={KeyRound} kichThuoc={15} />}
              placeholder="Nhập mật khẩu hiện tại"
            />
          </Form.Item>
          <Form.Item
            name="matKhauMoi"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu mới' },
              { min: 6, message: 'Mật khẩu mới phải có ít nhất 6 ký tự' },
            ]}
          >
            <Input.Password
              prefix={<BieuTuong icon={KeyRound} kichThuoc={15} />}
              placeholder="Ít nhất 6 ký tự"
            />
          </Form.Item>
          <Form.Item
            name="xacNhanMatKhau"
            label="Xác nhận mật khẩu mới"
            dependencies={['matKhauMoi']}
            rules={[
              { required: true, message: 'Vui lòng xác nhận mật khẩu mới' },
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
            <Input.Password
              prefix={<BieuTuong icon={KeyRound} kichThuoc={15} />}
              placeholder="Nhập lại mật khẩu mới"
            />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setMoTaiKhoanCaNhan(false)}>Đóng</Button>
              <Button type="primary" htmlType="submit" loading={doiMatKhauCaNhan.isPending}>
                Cập nhật mật khẩu
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <ChatbotWidget />
    </div>
  );
};
