import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  DatePicker,
  Segmented,
} from 'antd';
import {
  BarChart3,
  Download,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { useAuthQuanTri } from '../../viewmodels/useAuthQuanTri';
import { useBaoCaoPhanTichQueries } from '../../viewmodels/useQuanTriQueries';
import type { MucMenu } from '../KhungQuanTriView';
import { STROKE_WIDTH_CHUAN } from '../components/BieuTuong';
import { TabBanHangPos } from '../components/bao-cao/TabBanHangPos';
import { TabNhapHangNcc } from '../components/bao-cao/TabNhapHangNcc';
import { TabTaiChinhLaiLo } from '../components/bao-cao/TabTaiChinhLaiLo';
import { TabTonKhoKiemKe } from '../components/bao-cao/TabTonKhoKiemKe';

type PresetThoiGian = 'HOM_NAY' | '7_NGAY' | '30_NGAY' | 'THANG_NAY' | 'TUY_CHON';

function dinhDangYmdLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dinhDangHienThiYmd(ymd?: string): string {
  if (!ymd) return '—';
  const [y, m, d] = ymd.split('-');
  if (!y || !m || !d) return ymd;
  return `${d}/${m}/${y}`;
}

function tinhKhoangNgayPreset(preset: Exclude<PresetThoiGian, 'TUY_CHON'>): [string, string] {
  const homNay = new Date();
  const den = dinhDangYmdLocal(homNay);
  if (preset === 'HOM_NAY') return [den, den];
  if (preset === '7_NGAY') {
    const tu = new Date(homNay);
    tu.setDate(tu.getDate() - 6);
    return [dinhDangYmdLocal(tu), den];
  }
  if (preset === '30_NGAY') {
    const tu = new Date(homNay);
    tu.setDate(tu.getDate() - 29);
    return [dinhDangYmdLocal(tu), den];
  }
  const dauThang = new Date(homNay.getFullYear(), homNay.getMonth(), 1);
  return [dinhDangYmdLocal(dauThang), den];
}

export const TongQuanPage: React.FC<{ onChuyenMuc?: (muc: MucMenu) => void }> = ({
  onChuyenMuc,
}) => {
  const { coQuyen } = useAuthQuanTri();
  const coQuyenBanHangKho = coQuyen('bao_cao.ban_hang_kho');
  const coQuyenTaiChinh = coQuyen('bao_cao.tai_chinh');

  const [preset, setPreset] = useState<PresetThoiGian>('30_NGAY');
  const [khoangNgay, setKhoangNgay] = useState<[string, string]>(() =>
    tinhKhoangNgayPreset('30_NGAY'),
  );
  const [rangePickerKey, setRangePickerKey] = useState(0);

  const [tabDangChon, setTabDangChon] = useState<string>(
    coQuyenBanHangKho ? 'ban-hang' : 'tai-chinh',
  );
  const [topN, setTopN] = useState<number>(10);
  const [tieuChiTop, setTieuChiTop] = useState<'soLuong' | 'doanhThu'>('soLuong');
  const [hangHoaIdChon, setHangHoaIdChon] = useState<string | undefined>(undefined);
  const [donViIdChon, setDonViIdChon] = useState<string | undefined>(undefined);

  const [tuNgay, denNgay] = khoangNgay;

  const {
    banHangHieuSuat,
    nhapHangNcc,
    bienDongGiaNhap,
    tonKhoKiemKe,
    taiChinhLaiLo,
    danhSachHangHoa,
    xuatBaoCao,
  } = useBaoCaoPhanTichQueries({
    tuNgay,
    denNgay,
    top: topN,
    tieuChiTop,
    hangHoaId: hangHoaIdChon,
    donViId: donViIdChon,
    coQuyenBanHangKho,
    coQuyenTaiChinh,
  });

  const loiMsg = useMemo(() => {
    const errors = [
      banHangHieuSuat.error,
      nhapHangNcc.error,
      tonKhoKiemKe.error,
      taiChinhLaiLo.error,
    ].filter(Boolean) as Error[];
    return errors[0]?.message || null;
  }, [
    banHangHieuSuat.error,
    nhapHangNcc.error,
    tonKhoKiemKe.error,
    taiChinhLaiLo.error,
  ]);

  const xuLyDoiPreset = (val: PresetThoiGian) => {
    setPreset(val);
    if (val !== 'TUY_CHON') {
      setKhoangNgay(tinhKhoangNgayPreset(val));
      setRangePickerKey((k) => k + 1);
    }
  };

  const lamMoiTatCa = () => {
    if (coQuyenBanHangKho) {
      void banHangHieuSuat.refetch();
      void nhapHangNcc.refetch();
      void bienDongGiaNhap.refetch();
      void tonKhoKiemKe.refetch();
    }
    if (coQuyenTaiChinh) {
      void taiChinhLaiLo.refetch();
    }
  };

  const loaiXuatTheoTab: 'doanh-thu' | 'hang-ban' | 'kho' | 'tai-chinh' =
    tabDangChon === 'ton-kho'
      ? 'kho'
      : tabDangChon === 'tai-chinh'
        ? 'tai-chinh'
        : 'doanh-thu';

  const tabDanhSach = [
    ...(coQuyenBanHangKho
      ? [
          {
            key: 'ban-hang',
            label: 'Bán hàng & POS',
            icon: <BarChart3 size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
          },
          {
            key: 'nhap-hang',
            label: 'Nhập hàng & NCC',
            icon: <ShoppingBag size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
          },
          {
            key: 'ton-kho',
            label: 'Tồn kho & Kiểm kê',
            icon: <Package size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
          },
        ]
      : []),
    ...(coQuyenTaiChinh
      ? [
          {
            key: 'tai-chinh',
            label: 'Tài chính (Lãi / Lỗ)',
            icon: <TrendingUp size={16} strokeWidth={STROKE_WIDTH_CHUAN} />,
          },
        ]
      : []),
  ];

  return (
    <div>
      {/* Thanh lọc kỳ ngày gọn gàng (bỏ tiêu đề & mô tả lặp đã có ở Header trên cùng) */}
      <div
        className="qt-toolbar"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <Segmented
            value={preset}
            onChange={(v) => xuLyDoiPreset(v as PresetThoiGian)}
            options={[
              { label: 'Hôm nay', value: 'HOM_NAY' },
              { label: '7 ngày', value: '7_NGAY' },
              { label: '30 ngày', value: '30_NGAY' },
              { label: 'Tháng này', value: 'THANG_NAY' },
              { label: 'Tùy chọn', value: 'TUY_CHON' },
            ]}
          />
          <DatePicker.RangePicker
            key={rangePickerKey}
            format="DD/MM/YYYY"
            placeholder={['Từ ngày', 'Đến ngày']}
            onChange={(dates) => {
              if (!dates || !dates[0] || !dates[1]) {
                xuLyDoiPreset('30_NGAY');
              } else {
                setPreset('TUY_CHON');
                setKhoangNgay([
                  dates[0].format('YYYY-MM-DD'),
                  dates[1].format('YYYY-MM-DD'),
                ]);
              }
            }}
          />
          <span
            style={{
              fontSize: 12.5,
              color: 'var(--ds-text-secondary, #64748B)',
              whiteSpace: 'nowrap',
            }}
          >
            Kỳ dữ liệu:{' '}
            <strong style={{ color: 'var(--ds-text-primary, #0F172A)' }}>
              {dinhDangHienThiYmd(tuNgay)} – {dinhDangHienThiYmd(denNgay)}
            </strong>
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Button
            icon={<RefreshCw size={15} strokeWidth={STROKE_WIDTH_CHUAN} />}
            onClick={lamMoiTatCa}
          >
            Làm mới
          </Button>
          <Button
            icon={<Download size={15} strokeWidth={STROKE_WIDTH_CHUAN} />}
            onClick={() => void xuatBaoCao(loaiXuatTheoTab, 'xlsx')}
          >
            Excel
          </Button>
          <Button
            type="primary"
            icon={<Download size={15} strokeWidth={STROKE_WIDTH_CHUAN} />}
            onClick={() => void xuatBaoCao(loaiXuatTheoTab, 'pdf')}
          >
            Xuất PDF
          </Button>
        </div>
      </div>

      {loiMsg && (
        <Alert
          type="warning"
          showIcon
          message={`Không thể tải đầy đủ dữ liệu báo cáo: ${loiMsg}`}
          style={{ marginBottom: 16, borderRadius: 16 }}
        />
      )}

      {/* Bộ chuyển 4 Tab Báo cáo dạng Pill */}
      <div
        className="qt-report-pill-tabs"
        role="tablist"
        aria-label="Phân loại báo cáo"
        style={{ marginBottom: 14 }}
      >
        {tabDanhSach.map((tab) => {
          const active = tabDangChon === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              className={`qt-report-pill-tab${active ? ' is-active' : ''}`}
              onClick={() => setTabDangChon(tab.key)}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Nội dung Tab đang chọn */}
      {tabDangChon === 'ban-hang' && coQuyenBanHangKho && (
        <TabBanHangPos
          data={banHangHieuSuat.data}
          loading={banHangHieuSuat.isLoading}
          top={topN}
          tieuChiTop={tieuChiTop}
          onDoiTop={setTopN}
          onDoiTieuChiTop={setTieuChiTop}
        />
      )}

      {tabDangChon === 'nhap-hang' && coQuyenBanHangKho && (
        <TabNhapHangNcc
          nhapHang={nhapHangNcc.data}
          loadingNhapHang={nhapHangNcc.isLoading}
          bienDongGia={bienDongGiaNhap.data}
          loadingBienDongGia={bienDongGiaNhap.isLoading}
          danhSachHangHoa={danhSachHangHoa.data || []}
          hangHoaIdChon={hangHoaIdChon}
          donViIdChon={donViIdChon}
          onDoiHangHoa={(id) => {
            setHangHoaIdChon(id);
            setDonViIdChon(undefined);
          }}
          onDoiDonVi={setDonViIdChon}
        />
      )}

      {tabDangChon === 'ton-kho' && coQuyenBanHangKho && (
        <TabTonKhoKiemKe data={tonKhoKiemKe.data} loading={tonKhoKiemKe.isLoading} />
      )}

      {tabDangChon === 'tai-chinh' && coQuyenTaiChinh && (
        <TabTaiChinhLaiLo
          data={taiChinhLaiLo.data}
          loading={taiChinhLaiLo.isLoading}
          onChuyenMuc={onChuyenMuc}
        />
      )}
    </div>
  );
};
