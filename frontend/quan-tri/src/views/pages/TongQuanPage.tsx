import React, { useMemo, useState } from 'react';
import {
  BarChartOutlined,
  DatabaseOutlined,
  DownloadOutlined,
  FundOutlined,
  ReloadOutlined,
  ShoppingCartOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Segmented,
  Space,
  Statistic,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import { dinhDangTienVnd } from '../../models/utils/dinhDang';
import { useAuthQuanTri } from '../../viewmodels/useAuthQuanTri';
import {
  useBaoCaoPhanTichQueries,
  useTongQuanQueries,
} from '../../viewmodels/useQuanTriQueries';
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

export const TongQuanPage: React.FC = () => {
  const { coQuyen } = useAuthQuanTri();
  const coQuyenBanHangKho = coQuyen('bao_cao.ban_hang_kho');
  const coQuyenTaiChinh = coQuyen('bao_cao.tai_chinh');

  const [preset, setPreset] = useState<PresetThoiGian>('30_NGAY');
  const [khoangNgay, setKhoangNgay] = useState<[string, string]>(() =>
    tinhKhoangNgayPreset('30_NGAY'),
  );
  const [rangePickerKey, setRangePickerKey] = useState(0);

  // Bộ lọc chi tiết từng tab
  const [tabDangChon, setTabDangChon] = useState<string>(
    coQuyenBanHangKho ? 'ban-hang' : 'tai-chinh',
  );
  const [topN, setTopN] = useState<number>(10);
  const [tieuChiTop, setTieuChiTop] = useState<'soLuong' | 'doanhThu'>('soLuong');
  const [soNgayGiaoChuan, setSoNgayGiaoChuan] = useState<number>(3);
  const [hangHoaIdChon, setHangHoaIdChon] = useState<string | undefined>(undefined);
  const [donViIdChon, setDonViIdChon] = useState<string | undefined>(undefined);

  const [tuNgay, denNgay] = khoangNgay;

  const { kho, taiChinh } = useTongQuanQueries(tuNgay, denNgay);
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
    soNgayGiaoChuan,
    hangHoaId: hangHoaIdChon,
    donViId: donViIdChon,
    coQuyenBanHangKho,
    coQuyenTaiChinh,
  });

  const khoData = (kho.data || {}) as Record<string, unknown>;
  const tcData = (taiChinh.data || {}) as Record<string, unknown>;
  const congNoTc = (tcData.congNoNhaCungCap || {}) as Record<string, unknown>;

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
    void kho.refetch();
    void taiChinh.refetch();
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

  const tabItems = [
    ...(coQuyenBanHangKho
      ? [
          {
            key: 'ban-hang',
            label: (
              <Space size={6}>
                <BarChartOutlined />
                <span>Bán hàng &amp; Hiệu suất POS</span>
              </Space>
            ),
            children: (
              <TabBanHangPos
                data={banHangHieuSuat.data}
                loading={banHangHieuSuat.isLoading}
                top={topN}
                tieuChiTop={tieuChiTop}
                onDoiTop={setTopN}
                onDoiTieuChiTop={setTieuChiTop}
              />
            ),
          },
          {
            key: 'nhap-hang',
            label: (
              <Space size={6}>
                <ShoppingCartOutlined />
                <span>Nhập hàng (PO) &amp; Nhà cung cấp</span>
              </Space>
            ),
            children: (
              <TabNhapHangNcc
                nhapHang={nhapHangNcc.data}
                loadingNhapHang={nhapHangNcc.isLoading}
                bienDongGia={bienDongGiaNhap.data}
                loadingBienDongGia={bienDongGiaNhap.isLoading}
                danhSachHangHoa={danhSachHangHoa.data || []}
                hangHoaIdChon={hangHoaIdChon}
                donViIdChon={donViIdChon}
                soNgayGiaoChuan={soNgayGiaoChuan}
                onDoiHangHoa={(id) => {
                  setHangHoaIdChon(id);
                  setDonViIdChon(undefined);
                }}
                onDoiDonVi={setDonViIdChon}
                onDoiSoNgayGiaoChuan={setSoNgayGiaoChuan}
              />
            ),
          },
          {
            key: 'ton-kho',
            label: (
              <Space size={6}>
                <DatabaseOutlined />
                <span>Tồn kho &amp; Kiểm kê</span>
              </Space>
            ),
            children: (
              <TabTonKhoKiemKe
                data={tonKhoKiemKe.data}
                loading={tonKhoKiemKe.isLoading}
              />
            ),
          },
        ]
      : []),
    ...(coQuyenTaiChinh
      ? [
          {
            key: 'tai-chinh',
            label: (
              <Space size={6}>
                <FundOutlined />
                <span>Tài chính (Lãi / Lỗ)</span>
              </Space>
            ),
            children: (
              <TabTaiChinhLaiLo
                data={taiChinhLaiLo.data}
                loading={taiChinhLaiLo.isLoading}
              />
            ),
          },
        ]
      : []),
  ];

  const loaiXuatTheoTab: 'doanh-thu' | 'hang-ban' | 'kho' | 'tai-chinh' =
    tabDangChon === 'ton-kho'
      ? 'kho'
      : tabDangChon === 'tai-chinh'
        ? 'tai-chinh'
        : 'doanh-thu';

  return (
    <div>
      {/* Header & Thanh bộ lọc thời gian dùng chung */}
      <div className="qt-page-header">
        <div>
          <Typography.Title level={4} className="qt-page-title">
            Tổng quan &amp; Báo cáo trực quan
          </Typography.Title>
          <Typography.Text type="secondary" style={{ fontSize: 13 }}>
            Kỳ báo cáo:{' '}
            <Tag color="cyan" style={{ marginInlineStart: 4 }}>
              {dinhDangHienThiYmd(tuNgay)} – {dinhDangHienThiYmd(denNgay)}
            </Tag>
          </Typography.Text>
        </div>

        <div className="qt-toolbar">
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
          <Button icon={<ReloadOutlined />} onClick={lamMoiTatCa}>
            Làm mới
          </Button>
          <Button
            icon={<DownloadOutlined />}
            onClick={() => void xuatBaoCao(loaiXuatTheoTab, 'xlsx')}
          >
            Xuất Excel
          </Button>
          <Button
            type="primary"
            icon={<DownloadOutlined />}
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
          style={{ marginBottom: 16 }}
        />
      )}

      {/* Dải KPI nhanh điều hành xuyên suốt */}
      <div className="qt-kpi-grid">
        <Card className="qt-kpi-card qt-kpi-navy" loading={banHangHieuSuat.isLoading}>
          <Statistic
            title="Doanh thu thuần trong kỳ"
            value={dinhDangTienVnd(banHangHieuSuat.data?.chiSoHoaDon.doanhThuThuan ?? 0)}
            className="so-tien"
            valueStyle={{ color: '#0b1628', fontWeight: 700 }}
          />
        </Card>
        <Card className="qt-kpi-card qt-kpi-teal" loading={taiChinhLaiLo.isLoading}>
          <Statistic
            title={coQuyenTaiChinh ? 'Lợi nhuận ròng trong kỳ' : 'Số hóa đơn trong kỳ'}
            value={
              coQuyenTaiChinh
                ? dinhDangTienVnd(taiChinhLaiLo.data?.tongHop.loiNhuanRong ?? 0)
                : `${(banHangHieuSuat.data?.chiSoHoaDon.soHoaDon ?? 0).toLocaleString('vi-VN')} đơn`
            }
            className="so-tien"
            valueStyle={{ color: '#0d9488', fontWeight: 700 }}
          />
        </Card>
        <Card className="qt-kpi-card" loading={kho.isLoading}>
          <Statistic
            title="Giá trị tồn kho hiện tại"
            value={dinhDangTienVnd(Number(khoData.tongGiaTriTon ?? 0))}
            className="so-tien"
          />
        </Card>
        <Card className="qt-kpi-card qt-kpi-amber" loading={kho.isLoading}>
          <Statistic
            title="Lô cận hạn / Dưới định mức"
            value={`${Number(khoData.soLoCanDateHoacHetHan ?? 0)} / ${Number(khoData.soHangDuoiDinhMuc ?? 0)}`}
            valueStyle={{ color: '#d97706', fontWeight: 700 }}
          />
        </Card>
        {coQuyenTaiChinh && (
          <Card className="qt-kpi-card" loading={taiChinh.isLoading}>
            <Statistic
              title="Công nợ nhà cung cấp"
              value={dinhDangTienVnd(Number(congNoTc.tongDuNoHienTai ?? 0))}
              className="so-tien"
            />
          </Card>
        )}
      </div>

      {/* 4 Tab Báo cáo trực quan chuyên sâu */}
      <Tabs
        className="qt-report-tabs"
        type="card"
        activeKey={tabDangChon}
        onChange={setTabDangChon}
        items={tabItems}
      />
    </div>
  );
};
