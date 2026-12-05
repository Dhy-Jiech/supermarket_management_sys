import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, DatePicker, Empty, Progress, Segmented, Space, Table, Tag, Typography } from 'antd';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  Globe,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  layNhanTrangThai,
  type PhanBoSanPhamDanhMucItem,
  type PhanBoTonKhoDanhMucItem,
  type TopKhuyenMaiItem,
} from '@sieuthi/shared';
import { quanTriApi } from '../../models/services/quanTriApi';
import type { HoaDonQt } from '../../models/types';
import { dinhDangNgayGioVn, dinhDangTienVnd } from '../../models/utils/dinhDang';
import { useAuthQuanTri } from '../../viewmodels/useAuthQuanTri';
import { useChuDeQuanTri } from '../../viewmodels/useChuDeQuanTri';
import { useBaoCaoPhanTichQueries } from '../../viewmodels/useQuanTriQueries';
import type { MucMenu } from '../KhungQuanTriView';
import { ProductImage } from '../components/ProductImage';

function dinhDangYmdLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dinhDangDmy(ymd: string): string {
  const [y, m, d] = ymd.split('-');
  if (!y || !m || !d) return ymd;
  return `${d}/${m}/${y}`;
}

interface DiemDoanhThu7Ngay {
  ngay: string;
  ngayFull: string;
  doanhThu: number;
  soDon: number;
}

const TooltipDoanhThu7Ngay: React.FC<{
  active?: boolean;
  payload?: Array<{ payload?: DiemDoanhThu7Ngay }>;
  laToi: boolean;
}> = ({ active, payload, laToi }) => {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;
  return (
    <div
      style={{
        background: laToi ? '#16241D' : '#FFFFFF',
        color: laToi ? '#E7EFEA' : '#111827',
        border: `1px solid ${laToi ? '#2C4237' : '#E5E7EB'}`,
        borderRadius: 12,
        padding: '10px 14px',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14)',
        fontSize: 12.5,
        minWidth: 185,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 6 }}>
        Ngày {dinhDangDmy(item.ngayFull)}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 3 }}>
        <span style={{ opacity: 0.78 }}>Doanh thu:</span>
        <strong className="so-tien" style={{ color: laToi ? '#7ED957' : '#084824' }}>
          {dinhDangTienVnd(item.doanhThu)}
        </strong>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
        <span style={{ opacity: 0.78 }}>Số hóa đơn:</span>
        <strong className="so-tien">{item.soDon.toLocaleString('vi-VN')} đơn</strong>
      </div>
    </div>
  );
};

const BANG_MAU_DONUT_SANG = [
  '#084824',
  '#649C1C',
  '#15803D',
  '#D97706',
  '#475569',
  '#94A3B8',
];

const BANG_MAU_DONUT_TOI = [
  '#7ED957',
  '#9BE86D',
  '#34D399',
  '#F59E0B',
  '#64748B',
  '#94A3B8',
];

const TooltipPhanBoSanPham: React.FC<{
  active?: boolean;
  payload?: Array<{ payload?: PhanBoSanPhamDanhMucItem }>;
  laToi: boolean;
}> = ({ active, payload, laToi }) => {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;
  return (
    <div
      style={{
        background: laToi ? '#16241D' : '#FFFFFF',
        color: laToi ? '#E7EFEA' : '#111827',
        border: `1px solid ${laToi ? '#2C4237' : '#E5E7EB'}`,
        borderRadius: 12,
        padding: '10px 14px',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14)',
        fontSize: 12.5,
        maxWidth: 260,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 6, lineHeight: 1.35 }}>
        {item.tenDanhMuc}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 3 }}>
        <span style={{ opacity: 0.78 }}>Số lượng SP:</span>
        <strong className="so-tien" style={{ color: laToi ? '#7ED957' : '#084824' }}>
          {item.soLuongSanPham.toLocaleString('vi-VN')} sản phẩm
        </strong>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
        <span style={{ opacity: 0.78 }}>Tỷ trọng:</span>
        <strong className="so-tien">{item.tyLePhanTram.toLocaleString('vi-VN')}%</strong>
      </div>
    </div>
  );
};

const TooltipPhanBoTonKho: React.FC<{
  active?: boolean;
  payload?: Array<{ payload?: PhanBoTonKhoDanhMucItem }>;
  laToi: boolean;
}> = ({ active, payload, laToi }) => {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;
  return (
    <div
      style={{
        background: laToi ? '#16241D' : '#FFFFFF',
        color: laToi ? '#E7EFEA' : '#111827',
        border: `1px solid ${laToi ? '#2C4237' : '#E5E7EB'}`,
        borderRadius: 12,
        padding: '10px 14px',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14)',
        fontSize: 12.5,
        minWidth: 215,
        maxWidth: 280,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 6, lineHeight: 1.35 }}>
        {item.tenDanhMuc}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 3 }}>
        <span style={{ opacity: 0.78 }}>Giá trị tồn:</span>
        <strong className="so-tien" style={{ color: laToi ? '#7ED957' : '#084824' }}>
          {dinhDangTienVnd(item.giaTriTon)}
        </strong>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 3 }}>
        <span style={{ opacity: 0.78 }}>Tổng SL tồn:</span>
        <strong className="so-tien">{item.soLuongTon.toLocaleString('vi-VN')}</strong>
      </div>
      {item.soLoCanDate > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 2 }}>
          <span style={{ color: '#D97706' }}>Lô cận hạn FEFO:</span>
          <strong className="so-tien" style={{ color: '#D97706' }}>
            {item.soLoCanDate} lô
          </strong>
        </div>
      )}
      {item.soLoHetHan > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
          <span style={{ color: '#DC2626' }}>Lô hết hạn:</span>
          <strong className="so-tien" style={{ color: '#DC2626' }}>
            {item.soLoHetHan} lô
          </strong>
        </div>
      )}
    </div>
  );
};

type PresetLocNgay = 'HOM_NAY' | '7_NGAY' | '30_NGAY' | 'THANG_NAY' | 'TUY_CHON';

function tinhKhoangNgayPreset(preset: Exclude<PresetLocNgay, 'TUY_CHON'>): [string, string] {
  const now = new Date();
  const den = dinhDangYmdLocal(now);
  if (preset === 'HOM_NAY') return [den, den];
  if (preset === '7_NGAY') {
    const tu = new Date(now);
    tu.setDate(tu.getDate() - 6);
    return [dinhDangYmdLocal(tu), den];
  }
  if (preset === '30_NGAY') {
    const tu = new Date(now);
    tu.setDate(tu.getDate() - 29);
    return [dinhDangYmdLocal(tu), den];
  }
  const dauThang = new Date(now.getFullYear(), now.getMonth(), 1);
  return [dinhDangYmdLocal(dauThang), den];
}

const TooltipTopKhuyenMai: React.FC<{
  active?: boolean;
  payload?: Array<{ payload?: TopKhuyenMaiItem }>;
  laToi: boolean;
}> = ({ active, payload, laToi }) => {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;
  return (
    <div
      style={{
        background: laToi ? '#16241D' : '#FFFFFF',
        color: laToi ? '#E7EFEA' : '#111827',
        border: `1px solid ${laToi ? '#2C4237' : '#E5E7EB'}`,
        borderRadius: 12,
        padding: '10px 14px',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14)',
        fontSize: 12.5,
        minWidth: 220,
        maxWidth: 290,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 2, lineHeight: 1.35 }}>
        {item.tenKm}
      </div>
      <div style={{ fontSize: 11.5, opacity: 0.72, marginBottom: 6 }}>
        Mã: {item.maKm}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 3 }}>
        <span style={{ opacity: 0.78 }}>Số lượt dùng:</span>
        <strong className="so-tien" style={{ color: laToi ? '#7ED957' : '#084824' }}>
          {item.soLuotDung.toLocaleString('vi-VN')} lượt
        </strong>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 3 }}>
        <span style={{ opacity: 0.78 }}>Số hóa đơn áp dụng:</span>
        <strong className="so-tien">{item.soHoaDon.toLocaleString('vi-VN')} đơn</strong>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
        <span style={{ opacity: 0.78 }}>Tổng tiền đã giảm:</span>
        <strong className="so-tien" style={{ color: '#D97706' }}>
          {dinhDangTienVnd(item.tongTienGiam)}
        </strong>
      </div>
    </div>
  );
};

export const TongQuanNhanhPage: React.FC<{ onChuyenMuc?: (muc: MucMenu) => void }> = ({
  onChuyenMuc,
}) => {
  const { coQuyen } = useAuthQuanTri();
  const { laToi } = useChuDeQuanTri();
  const coBanHangKho = coQuyen('bao_cao.ban_hang_kho');
  const coDonOnline = coQuyen('don_online.xu_ly');

  const mauRung = laToi ? '#7ED957' : '#084824';
  const mauLaTuoi = laToi ? '#9BE86D' : '#649C1C';
  const mauLuoi = laToi ? '#23322B' : '#E5E7EB';
  const mauTruc = laToi ? '#9CA8A1' : '#64748B';

  const homNay = useMemo(() => dinhDangYmdLocal(new Date()), []);
  const [presetNgay, setPresetNgay] = useState<PresetLocNgay>('7_NGAY');
  const [khoangNgay, setKhoangNgay] = useState<[string, string]>(() =>
    tinhKhoangNgayPreset('7_NGAY'),
  );
  const [rangePickerKey, setRangePickerKey] = useState(0);
  const [tuNgayLoc, denNgayLoc] = khoangNgay;

  const nhanKyLoc = useMemo(() => {
    if (presetNgay === 'HOM_NAY') return 'hôm nay';
    if (presetNgay === '7_NGAY') return '7 ngày';
    if (presetNgay === '30_NGAY') return '30 ngày';
    if (presetNgay === 'THANG_NAY') return 'tháng này';
    return `${dinhDangDmy(tuNgayLoc)} – ${dinhDangDmy(denNgayLoc)}`;
  }, [presetNgay, tuNgayLoc, denNgayLoc]);

  const xuLyDoiPreset = (val: PresetLocNgay) => {
    setPresetNgay(val);
    if (val !== 'TUY_CHON') {
      setKhoangNgay(tinhKhoangNgayPreset(val));
      setRangePickerKey((k) => k + 1);
    }
  };

  const { banHangHieuSuat } = useBaoCaoPhanTichQueries({
    tuNgay: tuNgayLoc,
    denNgay: denNgayLoc,
    top: 5,
    tieuChiTop: 'doanhThu',
    coQuyenBanHangKho: coBanHangKho,
    coQuyenTaiChinh: false,
  });

  const donOnlineQuery = useQuery({
    queryKey: ['tong-quan-nhanh', 'don-online'],
    queryFn: () => quanTriApi.layThongKeNhanhDonOnline(),
    enabled: coDonOnline,
    refetchInterval: 20_000,
  });

  const baoCaoKhoQuery = useQuery({
    queryKey: ['tong-quan-nhanh', 'bao-cao-kho'],
    queryFn: () => quanTriApi.layBaoCaoKho(),
    enabled: coBanHangKho,
    refetchInterval: 30_000,
  });

  const canhBaoQuery = useQuery({
    queryKey: ['tong-quan-nhanh', 'canh-bao'],
    queryFn: () => quanTriApi.layCanhBaoKho({ daXem: false }),
    refetchInterval: 30_000,
  });

  const caLamViecQuery = useQuery({
    queryKey: ['tong-quan-nhanh', 'ca-lam-viec'],
    queryFn: () => quanTriApi.layDanhSachCa(),
    refetchInterval: 30_000,
  });

  const hoaDonQuery = useQuery({
    queryKey: ['tong-quan-nhanh', 'hoa-don', homNay],
    queryFn: () => quanTriApi.layDanhSachHoaDon({ loaiLoc: 'NGAY', ngay: homNay }),
    refetchInterval: 30_000,
  });

  // 1. Doanh thu & số đơn hôm nay + chuỗi 7 ngày gần nhất
  const bieuDo7Ngay = useMemo<DiemDoanhThu7Ngay[]>(() => {
    const list = banHangHieuSuat.data?.xuHuongTheoNgay || [];
    return list.map((d) => ({
      ngay: d.ngay.slice(5).split('-').reverse().join('/'),
      ngayFull: d.ngay,
      doanhThu: Number(d.doanhThuThuan || 0),
      soDon: Number(d.soHoaDon || 0),
    }));
  }, [banHangHieuSuat.data]);

  const doanhThuKyLoc = banHangHieuSuat.data?.chiSoHoaDon?.doanhThuThuan ?? 0;
  const soDonKyLoc = banHangHieuSuat.data?.chiSoHoaDon?.soHoaDon ?? 0;
  const duLieuHomNay = bieuDo7Ngay.find((d) => d.ngayFull === homNay);
  const doanhThuHienThi = presetNgay === 'HOM_NAY' ? (duLieuHomNay?.doanhThu ?? doanhThuKyLoc) : doanhThuKyLoc;
  const soDonHienThi = presetNgay === 'HOM_NAY' ? (duLieuHomNay?.soDon ?? soDonKyLoc) : soDonKyLoc;

  // 2. Đơn Online chờ xử lý
  const soDonOnlineCho = donOnlineQuery.data?.canXuLy ?? 0;
  const soDonOnlineMoi = donOnlineQuery.data?.choXacNhan ?? 0;

  // 3. Cảnh báo kho & cận hạn (tách rõ lô cận/hết hạn và SP dưới định mức)
  const khoData = (baoCaoKhoQuery.data || {}) as Record<string, unknown>;
  const dsCanhBao = canhBaoQuery.data || [];
  const soLoCanDate =
    khoData.soLoCanDateHoacHetHan !== undefined
      ? Number(khoData.soLoCanDateHoacHetHan)
      : dsCanhBao.filter(
          (c) => c.loai === 'HET_HAN' || c.loai === 'CAN_DATE_MUC_1' || c.loai === 'CAN_DATE_MUC_2',
        ).length;
  const soHangDuoiDinhMuc =
    khoData.soHangDuoiDinhMuc !== undefined
      ? Number(khoData.soHangDuoiDinhMuc)
      : dsCanhBao.filter((c) => c.loai === 'DUOI_DINH_MUC').length;
  const tongCanhBaoKho = soLoCanDate + soHangDuoiDinhMuc;

  // 4. Ca làm việc hiện tại
  const dsCa = caLamViecQuery.data || [];
  const soCaDangMo = dsCa.filter((c) => c.trangThai === 'DANG_MO').length;
  const soCaChoXacNhan = dsCa.filter((c) => c.trangThai === 'CHO_XAC_NHAN').length;

  // 5. Top 5 sản phẩm bán chạy nhất (theo kỳ lọc) — sắp xếp chuẩn giảm dần theo Doanh thu
  const top5SanPham = useMemo(() => {
    const ds = [...(banHangHieuSuat.data?.topBanChay || [])];
    ds.sort((a, b) => Number(b.doanhThu || 0) - Number(a.doanhThu || 0));
    return ds.slice(0, 5);
  }, [banHangHieuSuat.data]);
  const maxDoanhThuTop = Math.max(
    1,
    ...top5SanPham.map((sp) => Number(sp.doanhThu || 0)),
  );

  // 5b. Top 5 sản phẩm bán chậm nhất (theo kỳ lọc) — sắp xếp tăng dần theo SL bán / doanh thu
  const top5BanCham = useMemo(() => {
    const ds = [...(banHangHieuSuat.data?.topBanCham || [])];
    ds.sort((a, b) =>
      Number(a.soLuongBan || 0) !== Number(b.soLuongBan || 0)
        ? Number(a.soLuongBan || 0) - Number(b.soLuongBan || 0)
        : Number(a.doanhThu || 0) - Number(b.doanhThu || 0),
    );
    return ds.slice(0, 5);
  }, [banHangHieuSuat.data]);
  const maxSlBanCham = Math.max(
    1,
    ...top5BanCham.map((sp) => Number(sp.soLuongBan || 0)),
  );

  // 5c. Top 5 khuyến mãi dùng nhiều nhất (theo kỳ lọc)
  const top5KhuyenMai = useMemo<TopKhuyenMaiItem[]>(() => {
    const ds = [...(banHangHieuSuat.data?.topKhuyenMai || [])];
    ds.sort((a, b) =>
      b.soLuotDung !== a.soLuotDung
        ? b.soLuotDung - a.soLuotDung
        : b.tongTienGiam - a.tongTienGiam,
    );
    return ds.slice(0, 5);
  }, [banHangHieuSuat.data]);

  // 6. Phân bổ sản phẩm theo danh mục (tối đa 6 lát theo chuẩn Donut — nhóm phần dư vào "Khác")
  const tongSoSanPham = Number(khoData.tongSoSanPham || 0);
  const bangMauDonut = laToi ? BANG_MAU_DONUT_TOI : BANG_MAU_DONUT_SANG;
  const phanBoSanPhamDonut = useMemo<PhanBoSanPhamDanhMucItem[]>(() => {
    const raw = Array.isArray(khoData.phanBoSanPhamTheoDanhMuc)
      ? (khoData.phanBoSanPhamTheoDanhMuc as PhanBoSanPhamDanhMucItem[])
      : [];
    if (raw.length <= 6) return raw;
    const top5 = raw.slice(0, 5);
    const conLai = raw.slice(5);
    const tongConLai = conLai.reduce((acc, i) => acc + Number(i.soLuongSanPham || 0), 0);
    const tong = Math.max(
      1,
      raw.reduce((acc, i) => acc + Number(i.soLuongSanPham || 0), 0),
    );
    return [
      ...top5,
      {
        nhomHangId: 'KHAC',
        tenDanhMuc: `Khác (${conLai.length} danh mục)`,
        soLuongSanPham: tongConLai,
        tyLePhanTram: Number(((tongConLai / tong) * 100).toFixed(1)),
      },
    ];
  }, [khoData.phanBoSanPhamTheoDanhMuc]);

  // 7. Phân bổ tồn kho theo danh mục (Top 8 theo giá trị tồn VNĐ)
  const phanBoTonKhoChart = useMemo<PhanBoTonKhoDanhMucItem[]>(() => {
    const raw = Array.isArray(khoData.phanBoTonKho)
      ? (khoData.phanBoTonKho as PhanBoTonKhoDanhMucItem[])
      : [];
    return raw.slice(0, 8);
  }, [khoData.phanBoTonKho]);

  // 8. Danh sách hóa đơn hôm nay (phân trang 5 dòng/trang, không cắt cụt)
  const dsHoaDonHomNay = useMemo(() => {
    return hoaDonQuery.data || [];
  }, [hoaDonQuery.data]);

  return (
    <>
      <style>{`
        .qt-overview-compact-table .ant-table-thead > tr > th {
          padding: 7px 12px !important;
          font-size: 11.5px !important;
        }
        .qt-overview-compact-table .ant-table-tbody > tr > td {
          padding: 6px 12px !important;
          font-size: 12.5px !important;
        }
        .qt-overview-compact-table .ant-table-pagination.ant-pagination {
          margin: 10px 0 2px !important;
        }
        .qt-overview-compact-card .ant-card-head {
          min-height: 38px !important;
          padding: 0 14px !important;
        }
        .qt-overview-compact-card .ant-card-head-title {
          padding: 8px 0 !important;
          font-size: 13.5px !important;
        }
        .qt-overview-compact-card .ant-card-extra {
          padding: 6px 0 !important;
        }
      `}</style>
      <Space direction="vertical" size={10} style={{ width: '100%', paddingBottom: 24 }}>
      {/* Thanh lọc thời gian dùng chung cho toàn bộ KPI & Biểu đồ Tổng quan */}
      <Card
        size="small"
        styles={{ body: { padding: '8px 14px' } }}
        style={{ borderRadius: 14 }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <Space wrap size={8}>
            <Calendar size={15} color={mauRung} />
            <Typography.Text strong style={{ fontSize: 13 }}>
              Kỳ thống kê:
            </Typography.Text>
            <Segmented
              size="small"
              value={presetNgay}
              onChange={(v) => xuLyDoiPreset(v as PresetLocNgay)}
              options={[
                { label: 'Hôm nay', value: 'HOM_NAY' },
                { label: '7 ngày', value: '7_NGAY' },
                { label: '30 ngày', value: '30_NGAY' },
                { label: 'Tháng này', value: 'THANG_NAY' },
              ]}
            />
            <DatePicker.RangePicker
              key={rangePickerKey}
              size="small"
              format="DD/MM/YYYY"
              placeholder={['Từ ngày', 'Đến ngày']}
              onChange={(_dates, dateStrings) => {
                if (dateStrings?.[0] && dateStrings?.[1]) {
                  const [d1, m1, y1] = dateStrings[0].split('/');
                  const [d2, m2, y2] = dateStrings[1].split('/');
                  if (y1 && m1 && d1 && y2 && m2 && d2) {
                    setPresetNgay('TUY_CHON');
                    setKhoangNgay([`${y1}-${m1}-${d1}`, `${y2}-${m2}-${d2}`]);
                  }
                }
              }}
            />
          </Space>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Đang xem: <strong>{dinhDangDmy(tuNgayLoc)}</strong> → <strong>{dinhDangDmy(denNgayLoc)}</strong>
          </Typography.Text>
        </div>
      </Card>

      {/* 4 thẻ KPI cơ bản đồng nhất (tối ưu chiều cao để toàn bộ 3 khối vừa khít 1 khung hình đầu) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 10,
        }}
      >
        <Card
          hoverable
          size="small"
          styles={{ body: { padding: '10px 14px' } }}
          style={{ borderRadius: 14, borderColor: 'rgba(8, 72, 36, 0.18)' }}
          onClick={() => onChuyenMuc?.('bao-cao')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography.Text type="secondary" style={{ fontSize: 12, fontWeight: 600 }}>
              Doanh thu ({nhanKyLoc})
            </Typography.Text>
            <TrendingUp size={16} color={mauRung} />
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 8,
              marginTop: 4,
            }}
          >
            <span
              className="so-tien"
              style={{
                fontSize: 'clamp(19px, 1.45vw, 22px)',
                fontWeight: 800,
                color: mauRung,
                whiteSpace: 'nowrap',
                lineHeight: 1.25,
              }}
            >
              {dinhDangTienVnd(doanhThuHienThi)}
            </span>
            <span style={{ fontSize: 12, color: mauRung, fontWeight: 600, whiteSpace: 'nowrap' }}>
              Báo cáo <ArrowRight size={12} style={{ verticalAlign: 'middle' }} />
            </span>
          </div>
          <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
            {soDonHienThi} hóa đơn phát sinh trong kỳ
          </Typography.Text>
        </Card>

        <Card
          hoverable
          size="small"
          styles={{ body: { padding: '10px 14px' } }}
          style={{ borderRadius: 14, borderColor: 'rgba(100, 156, 28, 0.25)' }}
          onClick={() => onChuyenMuc?.('don-hang-online')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography.Text type="secondary" style={{ fontSize: 12, fontWeight: 600 }}>
              Đơn Online chờ xử lý
            </Typography.Text>
            <Globe size={16} color={mauLaTuoi} />
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 8,
              marginTop: 4,
            }}
          >
            <span
              className="so-tien"
              style={{
                fontSize: 'clamp(19px, 1.45vw, 22px)',
                fontWeight: 800,
                color: mauLaTuoi,
                whiteSpace: 'nowrap',
                lineHeight: 1.25,
              }}
            >
              {soDonOnlineCho}
            </span>
            <span style={{ fontSize: 12, color: mauRung, fontWeight: 600, whiteSpace: 'nowrap' }}>
              Xử lý ngay <ArrowRight size={12} style={{ verticalAlign: 'middle' }} />
            </span>
          </div>
          <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
            {soDonOnlineMoi} đơn mới chờ xác nhận
          </Typography.Text>
        </Card>

        <Card
          hoverable
          size="small"
          styles={{ body: { padding: '10px 14px' } }}
          style={{ borderRadius: 14 }}
          onClick={() => onChuyenMuc?.('kho-can-date')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography.Text type="secondary" style={{ fontSize: 12, fontWeight: 600 }}>
              Cảnh báo kho &amp; Cận hạn
            </Typography.Text>
            <AlertTriangle size={16} color={soLoCanDate > 0 ? '#DC2626' : '#D97706'} />
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 8,
              marginTop: 4,
            }}
          >
            <span
              className="so-tien"
              style={{
                fontSize: 'clamp(19px, 1.45vw, 22px)',
                fontWeight: 800,
                color: soLoCanDate > 0 ? '#DC2626' : '#D97706',
                whiteSpace: 'nowrap',
                lineHeight: 1.25,
              }}
            >
              {tongCanhBaoKho}
            </span>
            <span style={{ fontSize: 12, color: mauRung, fontWeight: 600, whiteSpace: 'nowrap' }}>
              Kiểm tra kho <ArrowRight size={12} style={{ verticalAlign: 'middle' }} />
            </span>
          </div>
          <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
            {soLoCanDate} lô cận/hết hạn · {soHangDuoiDinhMuc} SP dưới định mức
          </Typography.Text>
        </Card>

        <Card
          hoverable
          size="small"
          styles={{ body: { padding: '10px 14px' } }}
          style={{ borderRadius: 14 }}
          onClick={() => onChuyenMuc?.('ca-hoa-don')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography.Text type="secondary" style={{ fontSize: 12, fontWeight: 600 }}>
              Ca làm việc hiện tại
            </Typography.Text>
            <Clock size={16} color={laToi ? '#60A5FA' : '#2563EB'} />
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 8,
              marginTop: 4,
            }}
          >
            <span
              className="so-tien"
              style={{
                fontSize: 'clamp(19px, 1.45vw, 22px)',
                fontWeight: 800,
                color: laToi ? '#60A5FA' : '#2563EB',
                whiteSpace: 'nowrap',
                lineHeight: 1.25,
              }}
            >
              {soCaDangMo} đang mở
            </span>
            <span style={{ fontSize: 12, color: mauRung, fontWeight: 600, whiteSpace: 'nowrap' }}>
              Xem ca làm việc <ArrowRight size={12} style={{ verticalAlign: 'middle' }} />
            </span>
          </div>
          <Typography.Text
            type={soCaChoXacNhan > 0 ? 'warning' : 'secondary'}
            style={{ fontSize: 11.5 }}
          >
            {soCaChoXacNhan > 0
              ? `${soCaChoXacNhan} ca chờ duyệt chênh lệch`
              : 'Không có ca lệch chờ duyệt'}
          </Typography.Text>
        </Card>
      </div>

      {/* 2 Biểu đồ cơ bản đồng đều chiều cao */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: 10,
          alignItems: 'stretch',
        }}
      >
        <Card
          size="small"
          className="qt-overview-compact-card"
          title={`Doanh thu theo ngày (${nhanKyLoc})`}
          styles={{ body: { padding: '8px 14px 10px' } }}
          style={{ borderRadius: 14, height: '100%' }}
          extra={
            <Button
              type="link"
              size="small"
              style={{ paddingInline: 0, color: mauRung, fontWeight: 600, fontSize: 12.5 }}
              onClick={() => onChuyenMuc?.('bao-cao')}
            >
              Xem báo cáo chi tiết →
            </Button>
          }
        >
          {bieuDo7Ngay.length === 0 ? (
            <Empty description="Chưa có dữ liệu doanh thu 7 ngày" />
          ) : (
            <div style={{ width: '100%', height: 172 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bieuDo7Ngay} margin={{ top: 8, right: 10, left: -4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={mauLuoi} vertical={false} />
                  <XAxis
                    dataKey="ngay"
                    tick={{ fontSize: 11.5, fill: mauTruc }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: mauTruc }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) =>
                      v >= 1_000_000
                        ? `${(v / 1_000_000).toFixed(1)}tr`
                        : `${Math.round(v / 1000)}k`
                    }
                  />
                  <Tooltip
                    cursor={{
                      fill: laToi ? 'rgba(126, 217, 87, 0.08)' : 'rgba(8, 72, 36, 0.06)',
                    }}
                    content={<TooltipDoanhThu7Ngay laToi={laToi} />}
                  />
                  <Bar
                    dataKey="doanhThu"
                    fill={mauRung}
                    radius={[7, 7, 0, 0]}
                    maxBarSize={34}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card
          size="small"
          className="qt-overview-compact-card"
          title={`Top 5 sản phẩm bán chạy nhất (${nhanKyLoc})`}
          styles={{ body: { padding: '8px 14px 10px' } }}
          style={{ borderRadius: 14, height: '100%' }}
          extra={
            <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
              Xếp theo doanh thu
            </Typography.Text>
          }
        >
          {top5SanPham.length === 0 ? (
            <Empty description="Chưa có dữ liệu sản phẩm bán chạy" />
          ) : (
            <Space direction="vertical" size={6} style={{ width: '100%' }}>
              {top5SanPham.map((sp, idx) => {
                const dt = Number(sp.doanhThu || 0);
                const sl = Number(sp.soLuongBan || 0);
                const pct = Math.max(4, Math.round((dt / maxDoanhThuTop) * 100));
                return (
                  <div key={sp.hangHoaId || idx}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        gap: 10,
                        fontSize: 12.5,
                        lineHeight: 1.3,
                        marginBottom: 1,
                      }}
                    >
                      <div
                        style={{
                          minWidth: 0,
                          flex: 1,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <ProductImage
                          tenSanPham={sp.tenHang}
                          hinhAnh={sp.hinhAnh}
                          hinhAnhMacDinhNhom={sp.hinhAnhMacDinhNhom}
                          maNhom={sp.maNhom}
                          tenNhom={sp.tenNhom}
                          kichThuoc={28}
                          boGoc={7}
                        />
                        <div
                          style={{
                            minWidth: 0,
                            flex: 1,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <span
                            style={{
                              fontWeight: 600,
                              color: 'var(--ds-text-primary)',
                              marginRight: 6,
                            }}
                          >
                            {idx + 1}. {sp.tenHang}
                          </span>
                          <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                            ({sl.toLocaleString('vi-VN')} {sp.donViCoSo || 'SP'})
                          </Typography.Text>
                        </div>
                      </div>
                      <span
                        className="so-tien"
                        style={{
                          fontWeight: 700,
                          color: mauRung,
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        {dinhDangTienVnd(dt)}
                      </span>
                    </div>
                    <Progress
                      percent={pct}
                      size="small"
                      strokeColor={idx === 0 ? mauRung : mauLaTuoi}
                      showInfo={false}
                      style={{ marginBottom: 0, lineHeight: 1 }}
                    />
                  </div>
                );
              })}
            </Space>
          )}
        </Card>
      </div>

      {/* Hàng Bento Grid 2 cột mới: Phân bổ sản phẩm theo danh mục (Donut) & Phân bổ tồn kho (Bar ngang) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: 10,
          alignItems: 'stretch',
        }}
      >
        <Card
          size="small"
          className="qt-overview-compact-card"
          title="Phân bổ sản phẩm theo danh mục"
          styles={{ body: { padding: '10px 14px 12px' } }}
          style={{ borderRadius: 14, height: '100%' }}
          extra={
            <Button
              type="link"
              size="small"
              style={{ paddingInline: 0, color: mauRung, fontWeight: 600, fontSize: 12.5 }}
              onClick={() => onChuyenMuc?.('danh-muc')}
            >
              Danh mục →
            </Button>
          }
        >
          {phanBoSanPhamDonut.length === 0 ? (
            <Empty description="Chưa có dữ liệu sản phẩm theo danh mục" />
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                minHeight: 215,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ position: 'relative', width: 196, height: 196, flexShrink: 0, margin: '0 auto' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={phanBoSanPhamDonut}
                      dataKey="soLuongSanPham"
                      nameKey="tenDanhMuc"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={2}
                      startAngle={90}
                      endAngle={-270}
                      stroke="none"
                    >
                      {phanBoSanPhamDonut.map((entry, idx) => (
                        <Cell
                          key={entry.nhomHangId || idx}
                          fill={bangMauDonut[idx % bangMauDonut.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<TooltipPhanBoSanPham laToi={laToi} />} />
                  </PieChart>
                </ResponsiveContainer>
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none',
                  }}
                >
                  <span
                    className="so-tien"
                    style={{
                      fontSize: 22,
                      fontWeight: 800,
                      color: mauRung,
                      lineHeight: 1.1,
                    }}
                  >
                    {tongSoSanPham.toLocaleString('vi-VN')}
                  </span>
                  <Typography.Text type="secondary" style={{ fontSize: 11.5, marginTop: 2 }}>
                    Sản phẩm
                  </Typography.Text>
                </div>
              </div>

              <div
                style={{
                  flex: 1,
                  minWidth: 180,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7,
                }}
              >
                {phanBoSanPhamDonut.map((dm, idx) => (
                  <div
                    key={dm.nhomHangId || idx}
                    title={`${dm.tenDanhMuc}: ${dm.soLuongSanPham} SP (${dm.tyLePhanTram}%)`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      fontSize: 12.5,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        minWidth: 0,
                        flex: 1,
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 3,
                          background: bangMauDonut[idx % bangMauDonut.length],
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          color: 'var(--ds-text-primary)',
                          fontWeight: 500,
                        }}
                      >
                        {dm.tenDanhMuc}
                      </span>
                    </div>
                    <span
                      className="so-tien"
                      style={{
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                        fontWeight: 600,
                        color: 'var(--ds-text-primary)',
                      }}
                    >
                      {dm.soLuongSanPham}{' '}
                      <Typography.Text type="secondary" style={{ fontSize: 11.5, fontWeight: 400 }}>
                        ({dm.tyLePhanTram}%)
                      </Typography.Text>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card
          size="small"
          className="qt-overview-compact-card"
          title="Phân bổ tồn kho theo danh mục"
          styles={{ body: { padding: '10px 14px 12px' } }}
          style={{ borderRadius: 14, height: '100%' }}
          extra={
            <Button
              type="link"
              size="small"
              style={{ paddingInline: 0, color: mauRung, fontWeight: 600, fontSize: 12.5 }}
              onClick={() => onChuyenMuc?.('kho-can-date')}
            >
              Chi tiết kho →
            </Button>
          }
        >
          {phanBoTonKhoChart.length === 0 ? (
            <Empty description="Chưa có dữ liệu tồn kho theo danh mục" />
          ) : (
            <div style={{ width: '100%', height: 215 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={phanBoTonKhoChart}
                  layout="vertical"
                  margin={{ top: 4, right: 14, left: 4, bottom: 2 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={mauLuoi} horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: mauTruc }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) =>
                      v >= 1_000_000
                        ? `${(v / 1_000_000).toFixed(1)}tr`
                        : `${Math.round(v / 1000)}k`
                    }
                  />
                  <YAxis
                    type="category"
                    dataKey="tenDanhMuc"
                    width={126}
                    tick={{ fontSize: 11.5, fill: mauTruc }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val: string) =>
                      val.length > 16 ? `${val.slice(0, 15)}…` : val
                    }
                  />
                  <Tooltip
                    cursor={{
                      fill: laToi ? 'rgba(126, 217, 87, 0.08)' : 'rgba(8, 72, 36, 0.06)',
                    }}
                    content={<TooltipPhanBoTonKho laToi={laToi} />}
                  />
                  <Bar dataKey="giaTriTon" radius={[0, 7, 7, 0]} maxBarSize={22}>
                    {phanBoTonKhoChart.map((entry, idx) => (
                      <Cell
                        key={entry.nhomHangId || idx}
                        fill={idx === 0 ? mauRung : mauLaTuoi}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Hàng Bento Grid 2 cột mới: Top 5 sản phẩm bán chậm & Top 5 khuyến mãi dùng nhiều nhất */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: 10,
          alignItems: 'stretch',
        }}
      >
        <Card
          size="small"
          className="qt-overview-compact-card"
          title={`Top 5 sản phẩm bán chậm nhất (${nhanKyLoc})`}
          styles={{ body: { padding: '8px 14px 10px' } }}
          style={{ borderRadius: 14, height: '100%' }}
          extra={
            <Button
              type="link"
              size="small"
              style={{ paddingInline: 0, color: mauRung, fontWeight: 600, fontSize: 12.5 }}
              onClick={() => onChuyenMuc?.('kho-can-date')}
            >
              Kho &amp; Cận date →
            </Button>
          }
        >
          {top5BanCham.length === 0 ? (
            <Empty description="Chưa có dữ liệu sản phẩm bán chậm trong kỳ" />
          ) : (
            <Space direction="vertical" size={6} style={{ width: '100%' }}>
              {top5BanCham.map((sp, idx) => {
                const sl = Number(sp.soLuongBan || 0);
                const dt = Number(sp.doanhThu || 0);
                const pct = sl === 0 ? 4 : Math.max(8, Math.round((sl / maxSlBanCham) * 100));
                return (
                  <div key={sp.hangHoaId || idx}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                        fontSize: 12.5,
                        lineHeight: 1.3,
                        marginBottom: 2,
                      }}
                    >
                      <div
                        style={{
                          minWidth: 0,
                          flex: 1,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <ProductImage
                          tenSanPham={sp.tenHang}
                          hinhAnh={sp.hinhAnh}
                          hinhAnhMacDinhNhom={sp.hinhAnhMacDinhNhom}
                          maNhom={sp.maNhom}
                          tenNhom={sp.tenNhom}
                          kichThuoc={28}
                          boGoc={7}
                        />
                        <div
                          style={{
                            minWidth: 0,
                            flex: 1,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <span
                            style={{
                              fontWeight: 600,
                              color: 'var(--ds-text-primary)',
                              marginRight: 6,
                            }}
                          >
                            {idx + 1}. {sp.tenHang}
                          </span>
                          <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                            ({sl.toLocaleString('vi-VN')} {sp.donViCoSo || 'SP'})
                          </Typography.Text>
                        </div>
                      </div>
                      {sl === 0 ? (
                        <Tag color="orange" style={{ marginInlineEnd: 0, fontSize: 11 }}>
                          0 lượt bán
                        </Tag>
                      ) : (
                        <span
                          className="so-tien"
                          style={{
                            fontWeight: 700,
                            color: '#D97706',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          {dinhDangTienVnd(dt)}
                        </span>
                      )}
                    </div>
                    <Progress
                      percent={pct}
                      size="small"
                      strokeColor={sl === 0 ? '#DC2626' : '#D97706'}
                      showInfo={false}
                      style={{ marginBottom: 0, lineHeight: 1 }}
                    />
                  </div>
                );
              })}
            </Space>
          )}
        </Card>

        <Card
          size="small"
          className="qt-overview-compact-card"
          title={`Top 5 khuyến mãi dùng nhiều nhất (${nhanKyLoc})`}
          styles={{ body: { padding: '10px 14px 12px' } }}
          style={{ borderRadius: 14, height: '100%' }}
          extra={
            <Button
              type="link"
              size="small"
              style={{ paddingInline: 0, color: mauRung, fontWeight: 600, fontSize: 12.5 }}
              onClick={() => onChuyenMuc?.('khuyen-mai')}
            >
              Khuyến mãi →
            </Button>
          }
        >
          {top5KhuyenMai.length === 0 ? (
            <Empty description="Chưa có khuyến mãi nào được áp dụng trong kỳ này" />
          ) : (
            <div style={{ width: '100%', height: 215 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={top5KhuyenMai}
                  layout="vertical"
                  margin={{ top: 4, right: 18, left: 4, bottom: 2 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={mauLuoi} horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: mauTruc }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${v} lượt`}
                  />
                  <YAxis
                    type="category"
                    dataKey="tenKm"
                    width={136}
                    tick={{ fontSize: 11.5, fill: mauTruc }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val: string) =>
                      val.length > 18 ? `${val.slice(0, 17)}…` : val
                    }
                  />
                  <Tooltip
                    cursor={{
                      fill: laToi ? 'rgba(126, 217, 87, 0.08)' : 'rgba(8, 72, 36, 0.06)',
                    }}
                    content={<TooltipTopKhuyenMai laToi={laToi} />}
                  />
                  <Bar dataKey="soLuotDung" radius={[0, 7, 7, 0]} maxBarSize={24}>
                    {top5KhuyenMai.map((entry, idx) => (
                      <Cell
                        key={entry.khuyenMaiId || idx}
                        fill={idx === 0 ? mauRung : mauLaTuoi}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Khối Hóa đơn hôm nay — phân trang đầy đủ 5 dòng/trang, căn trái tránh nút Chatbot, cuộn thoáng */}
      <Card
        size="small"
        className="qt-overview-compact-card"
        title="Hóa đơn gần nhất hôm nay"
        styles={{ body: { padding: '6px 12px 10px' } }}
        style={{ borderRadius: 14 }}
        extra={
          <Button
            type="link"
            size="small"
            style={{ paddingInline: 0, color: mauRung, fontWeight: 600, fontSize: 12.5 }}
            onClick={() => onChuyenMuc?.('ca-hoa-don')}
          >
            Xem tất cả hóa đơn →
          </Button>
        }
      >
        <Table<HoaDonQt>
          className="qt-overview-compact-table"
          size="small"
          rowKey="id"
          loading={hoaDonQuery.isLoading}
          dataSource={dsHoaDonHomNay}
          pagination={{
            pageSize: 5,
            size: 'small',
            showSizeChanger: false,
            position: ['bottomLeft'],
            showTotal: (total, range) => `${range[0]}–${range[1]} / ${total} hóa đơn hôm nay`,
          }}
          scroll={{ x: 520 }}
          columns={[
            {
              title: 'Mã hóa đơn',
              dataIndex: 'maHd',
              width: 175,
              render: (v: string) => <strong>{v}</strong>,
            },
            {
              title: 'Thời gian',
              dataIndex: 'thoiGian',
              width: 165,
              render: (v: string) => dinhDangNgayGioVn(v),
            },
            {
              title: 'Thanh toán',
              dataIndex: 'soTienPhaiTra',
              align: 'right',
              width: 150,
              render: (v: number, r: HoaDonQt) => (
                <strong className="so-tien" style={{ color: mauRung, whiteSpace: 'nowrap' }}>
                  {dinhDangTienVnd(v ?? r.tongTien ?? 0)}
                </strong>
              ),
            },
            {
              title: 'Trạng thái',
              dataIndex: 'trangThai',
              width: 135,
              render: (v: string) => {
                const info = layNhanTrangThai(v);
                return <Tag color={info.mau}>{info.nhan}</Tag>;
              },
            },
          ]}
        />
      </Card>
    </Space>
    </>
  );
};
