import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarcodeOutlined,
  CheckCircleOutlined,
  CheckOutlined,
  ClockCircleOutlined,
  CloseOutlined,
  EyeOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SearchOutlined,
  SendOutlined,
  SlidersOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { layNhanTrangThai } from '@sieuthi/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Button,
  Card,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Progress,
  Segmented,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import { quanTriApi } from '../../models/services/quanTriApi';
import type {
  ChiTietDieuChinhQt,
  ChiTietPhieuKiemKeQt,
  PhieuDieuChinhQt,
  PhieuKiemKeQt,
} from '../../models/types';
import {
  dinhDangNgayGioVn,
  dinhDangNgayVn,
  dinhDangSoLuong,
  dinhDangTienVnd,
} from '../../models/utils/dinhDang';
import { useAuthQuanTri } from '../../viewmodels/useAuthQuanTri';
import { useDanhMucQueries, useKiemKeQueries } from '../../viewmodels/useQuanTriQueries';
import { ChipTrangThai } from '../components/BentoTableCells';
import { DieuChinhLoKiemKeModal } from '../components/DieuChinhLoKiemKeModal';
import { ProductImage } from '../components/ProductImage';

function dinhDangGioDemNgan(iso?: string | null): string {
  if (!iso) return 'Chưa đếm';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    hour12: false,
  }).format(d);
}

export const KiemKeGiaoCaPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { coQuyen } = useAuthQuanTri();
  const coQuyenDuyetKho = coQuyen('kho.duyet');
  const { nhomHang } = useDanhMucQueries();
  const { phieuDieuChinh, taoPhieuDieuChinh, duyetDieuChinh } = useKiemKeQueries();

  const [tabChinh, setTabChinh] = useState<'lenh-kiem-ke' | 'phieu-dieu-chinh'>('lenh-kiem-ke');
  const [locLoai, setLocLoai] = useState<'GIAO_CA' | 'TAT_CA' | 'DOT_XUAT'>('GIAO_CA');
  const [locTrangThai, setLocTrangThai] = useState<string>('TAT_CA');
  const [tuKhoa, setTuKhoa] = useState('');
  const [phieuDangMoId, setPhieuDangMoId] = useState<string | null>(null);

  // State tab Phiếu điều chỉnh tồn theo lô (Quản lý duyệt/từ chối)
  const [locTrangThaiDc, setLocTrangThaiDc] = useState<string>('TAT_CA');
  const [tuKhoaDc, setTuKhoaDc] = useState('');
  const [phieuDcXem, setPhieuDcXem] = useState<PhieuDieuChinhQt | null>(null);
  const [lyDoTuChoiDc, setLyDoTuChoiDc] = useState('');
  const [moDieuChinhLo, setMoDieuChinhLo] = useState(false);

  // State trong Drawer chi tiết kiểm đếm
  const [tuKhoaDong, setTuKhoaDong] = useState('');
  const [nhapSlMap, setNhapSlMap] = useState<Record<string, number>>({});
  const [nhapGhiChuMap, setNhapGhiChuMap] = useState<Record<string, string>>({});
  const [dongNoiBatId, setDongNoiBatId] = useState<string | null>(null);
  const [dongDangLuuId, setDongDangLuuId] = useState<string | null>(null);
  const oQuetRef = useRef<any>(null);

  // Modal tạo kiểm kê đột xuất (nút phụ)
  const [moTaoDotXuat, setMoTaoDotXuat] = useState(false);
  const [formDotXuat] = Form.useForm();

  const danhSachQuery = useQuery({
    queryKey: ['kiem-ke-giao-ca', 'danh-sach', locLoai],
    queryFn: () => quanTriApi.layPhieuKiemKe(locLoai === 'TAT_CA' ? undefined : locLoai),
    refetchInterval: 20_000,
  });

  const chiTietQuery = useQuery({
    queryKey: ['kiem-ke-giao-ca', 'chi-tiet', phieuDangMoId],
    queryFn: () => quanTriApi.layChiTietPhieuKiemKe(phieuDangMoId!),
    enabled: Boolean(phieuDangMoId),
  });

  const phieuChiTiet = chiTietQuery.data || null;

  useEffect(() => {
    if (!phieuChiTiet?.chiTietList) return;
    const slMoi: Record<string, number> = {};
    const gcMoi: Record<string, string> = {};
    for (const d of phieuChiTiet.chiTietList) {
      slMoi[d.id] = d.daDem ? d.slThucTe : d.tonHeThong;
      gcMoi[d.id] = d.ghiChu || '';
    }
    setNhapSlMap(slMoi);
    setNhapGhiChuMap(gcMoi);
  }, [phieuChiTiet?.id, phieuChiTiet?.chiTietList]);

  const lamMoiTatCa = () => {
    void queryClient.invalidateQueries({ queryKey: ['kiem-ke-giao-ca'] });
    void queryClient.invalidateQueries({ queryKey: ['kiem-ke'] });
    void queryClient.invalidateQueries({ queryKey: ['thong-bao-header'] });
  };

  const ghiNhanDemMut = useMutation({
    mutationFn: (thamSo: {
      phieuId: string;
      dongId: string;
      slThucTe: number;
      ghiChu?: string;
    }) =>
      quanTriApi.ghiNhanDemDongKiemKe(thamSo.phieuId, thamSo.dongId, {
        slThucTe: thamSo.slThucTe,
        ghiChu: thamSo.ghiChu,
      }),
    onSuccess: (_kq, vars) => {
      message.success('Đã ghi nhận số đếm & tính tồn lý thuyết từ Thẻ kho tại thời điểm T');
      setDongNoiBatId(vars.dongId);
      lamMoiTatCa();
    },
    onError: (err) => {
      message.error(err instanceof Error ? err.message : 'Không thể lưu số đếm');
    },
    onSettled: () => setDongDangLuuId(null),
  });

  const guiDuyetMut = useMutation({
    mutationFn: (phieuId: string) => quanTriApi.guiDuyetPhieuKiemKe(phieuId),
    onSuccess: (kq: any) => {
      if (kq?.trang_thai === 'HOAN_TAT' || kq?.trangThai === 'HOAN_TAT') {
        message.success('Kiểm đếm khớp 100% — Lệnh kiểm kê đã tự động hoàn tất!');
      } else {
        message.success('Đã gửi Quản lý duyệt chênh lệch kiểm kê!');
      }
      lamMoiTatCa();
    },
    onError: (err) => {
      message.error(err instanceof Error ? err.message : 'Không thể gửi duyệt lệnh kiểm kê');
    },
  });

  const canBangKhoMut = useMutation({
    mutationFn: (phieuId: string) =>
      quanTriApi.canBangKhoKiemKe(phieuId, 'Quản lý duyệt cân bằng kho sau kiểm kê giao ca'),
    onSuccess: () => {
      message.success('Đã duyệt & ghi bút toán điều chỉnh Thẻ kho, cân bằng tồn lô FEFO!');
      lamMoiTatCa();
    },
    onError: (err) => {
      message.error(err instanceof Error ? err.message : 'Không thể duyệt cân bằng kho');
    },
  });

  const taoDotXuatMut = useMutation({
    mutationFn: (vals: { nhomHangId?: string; khuVuc?: string }) =>
      quanTriApi.taoPhieuKiemKeDotXuat(vals),
    onSuccess: (kq: any) => {
      message.success(`Đã tạo phiếu kiểm kê đột xuất ${kq?.ma_phieu || ''}`);
      setMoTaoDotXuat(false);
      formDotXuat.resetFields();
      setLocLoai('TAT_CA');
      lamMoiTatCa();
      if (kq?.id) setPhieuDangMoId(kq.id);
    },
    onError: (err) => {
      message.error(err instanceof Error ? err.message : 'Không thể tạo kiểm kê đột xuất');
    },
  });

  const dsLoc = useMemo(() => {
    const q = tuKhoa.trim().toLowerCase();
    return (danhSachQuery.data || []).filter((p) => {
      if (locTrangThai !== 'TAT_CA' && p.trangThai !== locTrangThai) return false;
      if (!q) return true;
      return (
        p.maPhieu.toLowerCase().includes(q) ||
        (p.maCa || '').toLowerCase().includes(q) ||
        (p.nguoiKiem || '').toLowerCase().includes(q)
      );
    });
  }, [danhSachQuery.data, locTrangThai, tuKhoa]);

  const dsDongLoc = useMemo(() => {
    const list = phieuChiTiet?.chiTietList || [];
    const q = tuKhoaDong.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (d) =>
        d.maHang.toLowerCase().includes(q) ||
        d.tenHang.toLowerCase().includes(q) ||
        (d.maLo || '').toLowerCase().includes(q) ||
        (d.danhSachMaVach || []).some((mv) => mv.toLowerCase().includes(q)),
    );
  }, [phieuChiTiet?.chiTietList, tuKhoaDong]);

  const xuLyEnterQuetMa = () => {
    const q = tuKhoaDong.trim().toLowerCase();
    if (!q || !phieuChiTiet?.chiTietList) return;
    const khop = phieuChiTiet.chiTietList.find(
      (d) =>
        d.maHang.toLowerCase() === q ||
        (d.danhSachMaVach || []).some((mv) => mv.toLowerCase() === q),
    );
    if (khop) {
      setDongNoiBatId(khop.id);
      message.info(`Đã tìm thấy ${khop.tenHang} (Lô ${khop.maLo || '—'})`);
    }
  };

  const coTheChinhSuaPhieu =
    phieuChiTiet &&
    phieuChiTiet.trangThai !== 'HOAN_TAT' &&
    phieuChiTiet.trangThai !== 'DA_HUY';

  const dsDieuChinhLoc = useMemo(() => {
    const q = tuKhoaDc.trim().toLowerCase();
    return (phieuDieuChinh.data || []).filter((p) => {
      if (locTrangThaiDc !== 'TAT_CA' && p.trangThai !== locTrangThaiDc) return false;
      if (!q) return true;
      return (
        p.maPhieu.toLowerCase().includes(q) ||
        (p.lyDo || '').toLowerCase().includes(q) ||
        (p.nguoiLap || '').toLowerCase().includes(q) ||
        (p.chiTietList || []).some(
          (ct) =>
            ct.tenHang.toLowerCase().includes(q) ||
            ct.maHang.toLowerCase().includes(q) ||
            ct.maLo.toLowerCase().includes(q),
        )
      );
    });
  }, [phieuDieuChinh.data, locTrangThaiDc, tuKhoaDc]);

  const soPhieuDcChoDuyet = useMemo(
    () => (phieuDieuChinh.data || []).filter((p) => p.trangThai === 'CHO_DUYET').length,
    [phieuDieuChinh.data],
  );

  const tapHangLechLoDc = useMemo(() => {
    const map = new Map<string, { duong: boolean; am: boolean }>();
    for (const ct of phieuDcXem?.chiTietList || []) {
      const entry = map.get(ct.hangHoaId) || { duong: false, am: false };
      if (ct.chenhLech > 0) entry.duong = true;
      if (ct.chenhLech < 0) entry.am = true;
      map.set(ct.hangHoaId, entry);
    }
    const res = new Set<string>();
    for (const [hhId, v] of map) {
      if (v.duong && v.am) res.add(hhId);
    }
    return res;
  }, [phieuDcXem]);

  const tongDongChiTiet = phieuChiTiet?.chiTietList?.length ?? 0;
  const soDongDaDemChiTiet =
    phieuChiTiet?.chiTietList?.filter((d) => d.daDem).length ?? 0;
  const soDongLechChiTiet =
    phieuChiTiet?.chiTietList?.filter((d) => d.daDem && Math.abs(d.chenhLech) >= 0.001)
      .length ?? 0;

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card size="small" style={{ borderRadius: 16 }} bodyStyle={{ padding: '4px 18px 0' }}>
        <Tabs
          activeKey={tabChinh}
          onChange={(k) => setTabChinh(k as 'lenh-kiem-ke' | 'phieu-dieu-chinh')}
          style={{ marginBottom: -1 }}
          items={[
            {
              key: 'lenh-kiem-ke',
              label: `Lệnh kiểm kê (${dsLoc.length})`,
            },
            {
              key: 'phieu-dieu-chinh',
              label: (
                <Space size={6}>
                  <span>Phiếu điều chỉnh tồn ({(phieuDieuChinh.data || []).length})</span>
                  {soPhieuDcChoDuyet > 0 ? (
                    <Badge count={`${soPhieuDcChoDuyet} chờ duyệt`} color="#D97706" />
                  ) : null}
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {tabChinh === 'lenh-kiem-ke' ? (
        <>
          <Card
            size="small"
            style={{ borderRadius: 16 }}
            bodyStyle={{ padding: '14px 18px' }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <Space wrap size={10}>
                <Segmented
                  value={locLoai}
                  onChange={(v) => setLocLoai(v as 'GIAO_CA' | 'TAT_CA' | 'DOT_XUAT')}
                  options={[
                    { label: 'Lệnh kiểm kê giao ca', value: 'GIAO_CA' },
                    { label: 'Kiểm kê đột xuất', value: 'DOT_XUAT' },
                    { label: 'Tất cả', value: 'TAT_CA' },
                  ]}
                />
                <Select
                  value={locTrangThai}
                  onChange={setLocTrangThai}
                  style={{ width: 185 }}
                  options={[
                    { label: 'Tất cả trạng thái', value: 'TAT_CA' },
                    { label: 'Chờ kiểm đếm', value: 'CHO_KIEM_DEM' },
                    { label: 'Đang kiểm đếm', value: 'DANG_KIEM_DEM' },
                    { label: 'Chờ duyệt chênh lệch', value: 'CHO_DUYET' },
                    { label: 'Hoàn thành', value: 'HOAN_TAT' },
                  ]}
                />
                <Input
                  allowClear
                  prefix={<SearchOutlined />}
                  placeholder="Tìm mã lệnh, mã ca..."
                  value={tuKhoa}
                  onChange={(e) => setTuKhoa(e.target.value)}
                  style={{ width: 220 }}
                />
              </Space>

              <Space wrap>
                <Button
                  icon={<ReloadOutlined />}
                  onClick={() => lamMoiTatCa()}
                  loading={danhSachQuery.isFetching || phieuDieuChinh.isFetching}
                >
                  Làm mới
                </Button>
                <Button
                  type="primary"
                  icon={<SlidersOutlined />}
                  onClick={() => setMoDieuChinhLo(true)}
                >
                  Điều chỉnh tồn theo lô
                </Button>
                <Button
                  icon={<PlusOutlined />}
                  onClick={() => setMoTaoDotXuat(true)}
                >
                  Tạo kiểm kê đột xuất
                </Button>
              </Space>
            </div>
          </Card>

          <Card size="small" style={{ borderRadius: 16 }}>
        <Table<PhieuKiemKeQt>
          rowKey="id"
          loading={danhSachQuery.isLoading}
          dataSource={dsLoc}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 960 }}
          columns={[
            {
              title: 'Mã lệnh & Loại',
              dataIndex: 'maPhieu',
              width: 220,
              render: (v: string, r) => (
                <div>
                  <div style={{ fontWeight: 700, color: '#084824' }}>{v}</div>
                  <Tag
                    color={layNhanTrangThai(r.loaiPhieu || 'DOT_XUAT').mau}
                    style={{ marginTop: 4, borderRadius: 999 }}
                  >
                    {layNhanTrangThai(r.loaiPhieu || 'DOT_XUAT').nhan}
                  </Tag>
                </div>
              ),
            },
            {
              title: 'Ca giao & Mốc kết ca',
              key: 'ca',
              width: 210,
              render: (_, r) => (
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {r.maCa ? `Ca ${r.maCa}` : r.tenNhom || 'Kiểm kê đột xuất'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                    <ClockCircleOutlined style={{ marginRight: 4 }} />
                    Mốc: {dinhDangNgayGioVn(r.mocKetCa || r.chotLuc)}
                  </div>
                </div>
              ),
            },
            {
              title: 'Tiến độ kiểm đếm',
              key: 'tienDo',
              width: 190,
              render: (_, r) => {
                const tong = r.tongSoDong ?? r.soDong ?? 0;
                const daDem = r.soDongDaDem ?? 0;
                const pct = tong > 0 ? Math.round((daDem / tong) * 100) : 0;
                return (
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                      {daDem} / {tong} dòng
                    </div>
                    <Progress
                      percent={pct}
                      size="small"
                      strokeColor={pct === 100 ? '#649C1C' : '#084824'}
                      showInfo={false}
                    />
                  </div>
                );
              },
            },
            {
              title: 'Phát hiện lệch',
              dataIndex: 'soDongChenhLech',
              align: 'center',
              width: 130,
              render: (v: number | undefined) => {
                const soLech = v ?? 0;
                return soLech > 0 ? (
                  <Tag color="red" icon={<WarningOutlined />} style={{ fontWeight: 700 }}>
                    {soLech} mã lệch
                  </Tag>
                ) : (
                  <Tag color="green">Khớp</Tag>
                );
              },
            },
            {
              title: 'Trạng thái',
              dataIndex: 'trangThai',
              width: 165,
              render: (v: string) => <ChipTrangThai ma={v} />,
            },
            {
              title: 'Thao tác',
              key: 'act',
              width: 170,
              render: (_, r) => (
                <Space direction="vertical" size={4} style={{ width: '100%' }}>
                  <Button
                    size="small"
                    block
                    type={r.trangThai === 'HOAN_TAT' ? 'default' : 'primary'}
                    onClick={() => {
                      setTuKhoaDong('');
                      setDongNoiBatId(null);
                      setPhieuDangMoId(r.id);
                    }}
                  >
                    {r.trangThai === 'HOAN_TAT' ? 'Xem chi tiết' : 'Mở kiểm đếm'}
                  </Button>
                  {coQuyenDuyetKho &&
                    r.trangThai !== 'HOAN_TAT' &&
                    (r.soDongChenhLech ?? 0) > 0 && (
                      <Popconfirm
                        title="Duyệt & Cân bằng kho?"
                        description="Hệ thống sẽ ghi bút toán điều chỉnh vào Thẻ kho theo đúng mức chênh lệch tại thời điểm đếm T."
                        onConfirm={() => canBangKhoMut.mutate(r.id)}
                      >
                        <Button
                          size="small"
                          block
                          style={{
                            background: '#649C1C',
                            borderColor: '#649C1C',
                            color: '#fff',
                          }}
                          icon={<CheckCircleOutlined />}
                          loading={canBangKhoMut.isPending}
                        >
                          Duyệt &amp; Cân bằng
                        </Button>
                      </Popconfirm>
                    )}
                </Space>
              ),
            },
          ]}
        />
          </Card>
        </>
      ) : (
        <>
          <Card
            size="small"
            style={{ borderRadius: 16 }}
            bodyStyle={{ padding: '14px 18px' }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <Space wrap size={10}>
                <Select
                  value={locTrangThaiDc}
                  onChange={setLocTrangThaiDc}
                  style={{ width: 185 }}
                  options={[
                    { label: 'Tất cả trạng thái', value: 'TAT_CA' },
                    { label: 'Chờ duyệt', value: 'CHO_DUYET' },
                    { label: 'Hoàn thành', value: 'HOAN_TAT' },
                    { label: 'Không duyệt', value: 'KHONG_DUYET' },
                  ]}
                />
                <Input
                  allowClear
                  prefix={<SearchOutlined />}
                  placeholder="Tìm mã phiếu, sản phẩm, mã lô, lý do..."
                  value={tuKhoaDc}
                  onChange={(e) => setTuKhoaDc(e.target.value)}
                  style={{ width: 270 }}
                />
              </Space>

              <Space wrap>
                <Button
                  icon={<ReloadOutlined />}
                  onClick={() => lamMoiTatCa()}
                  loading={phieuDieuChinh.isFetching}
                >
                  Làm mới
                </Button>
                <Button
                  type="primary"
                  icon={<SlidersOutlined />}
                  onClick={() => setMoDieuChinhLo(true)}
                >
                  Điều chỉnh tồn theo lô
                </Button>
              </Space>
            </div>
          </Card>

          <Card size="small" style={{ borderRadius: 16 }}>
            <Table<PhieuDieuChinhQt>
              size="middle"
              rowKey="id"
              loading={phieuDieuChinh.isLoading}
              dataSource={dsDieuChinhLoc}
              pagination={{ pageSize: 10 }}
              scroll={{ x: 1040 }}
              columns={[
                {
                  title: 'Mã phiếu',
                  dataIndex: 'maPhieu',
                  width: 170,
                  render: (v: string, r) => (
                    <div>
                      <div style={{ fontWeight: 700, color: '#084824' }}>{v}</div>
                      {r.maPhieuKiemKe ? (
                        <div style={{ fontSize: 11, color: 'var(--ds-text-secondary)' }}>
                          Từ {r.maPhieuKiemKe}
                        </div>
                      ) : (
                        <div style={{ fontSize: 11, color: 'var(--ds-text-secondary)' }}>
                          Điều chỉnh trực tiếp theo lô
                        </div>
                      )}
                    </div>
                  ),
                },
                {
                  title: 'Số lô điều chỉnh',
                  key: 'soLo',
                  width: 150,
                  render: (_, r) => {
                    const coLechLo = (() => {
                      const m = new Map<string, { d: boolean; a: boolean }>();
                      for (const c of r.chiTietList || []) {
                        const cur = m.get(c.hangHoaId) || { d: false, a: false };
                        if (c.chenhLech > 0) cur.d = true;
                        if (c.chenhLech < 0) cur.a = true;
                        m.set(c.hangHoaId, cur);
                      }
                      return Array.from(m.values()).some((x) => x.d && x.a);
                    })();
                    return (
                      <Space size={6} wrap>
                        <Tag color="green">{(r.chiTietList || []).length} lô</Tag>
                        {coLechLo ? <Tag color="gold">Lệch lô FEFO</Tag> : null}
                      </Space>
                    );
                  },
                },
                {
                  title: 'Lý do điều chỉnh',
                  dataIndex: 'lyDo',
                  ellipsis: true,
                },
                {
                  title: 'Giá trị vốn trước → sau',
                  key: 'gt',
                  width: 215,
                  render: (_, r) => {
                    const chenhGt = r.giaTriSau - r.giaTriTruoc;
                    return (
                      <div className="tabular-nums">
                        <div>
                          {dinhDangTienVnd(r.giaTriTruoc)} →{' '}
                          <strong>{dinhDangTienVnd(r.giaTriSau)}</strong>
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            color:
                              chenhGt < 0
                                ? '#DC2626'
                                : chenhGt > 0
                                  ? '#D97706'
                                  : '#15803D',
                          }}
                        >
                          {chenhGt === 0
                            ? 'Chênh lệch vốn: 0 đ'
                            : `Chênh lệch vốn: ${chenhGt > 0 ? '+' : ''}${dinhDangTienVnd(chenhGt)}`}
                        </div>
                      </div>
                    );
                  },
                },
                {
                  title: 'Người lập',
                  dataIndex: 'nguoiLap',
                  width: 140,
                  render: (v: string) => v || '—',
                },
                {
                  title: 'Thời gian',
                  dataIndex: 'taoLuc',
                  width: 145,
                  render: (v: string) => (
                    <span className="tabular-nums">{dinhDangNgayGioVn(v)}</span>
                  ),
                },
                {
                  title: 'Trạng thái',
                  dataIndex: 'trangThai',
                  width: 130,
                  render: (v: string) => <ChipTrangThai ma={v} />,
                },
                {
                  title: 'Thao tác',
                  key: 'thaoTac',
                  width: 145,
                  fixed: 'right',
                  render: (_, r) => (
                    <Space direction="vertical" size={4} style={{ width: '100%' }}>
                      <Button
                        size="small"
                        block
                        icon={<EyeOutlined />}
                        onClick={() => {
                          setLyDoTuChoiDc('');
                          setPhieuDcXem(r);
                        }}
                      >
                        Chi tiết
                      </Button>
                      {r.trangThai === 'CHO_DUYET' && coQuyenDuyetKho ? (
                        <Popconfirm
                          title="Duyệt & cân bằng tồn kho theo từng lô FEFO?"
                          description="Hệ thống sẽ cập nhật tồn thực tế từng lô và ghi sổ biến động tồn."
                          okText="Duyệt & Cân bằng"
                          cancelText="Hủy"
                          onConfirm={() =>
                            duyetDieuChinh.mutate({ id: r.id, dongY: true })
                          }
                        >
                          <Button
                            size="small"
                            block
                            type="primary"
                            icon={<CheckOutlined />}
                            loading={duyetDieuChinh.isPending}
                          >
                            Duyệt
                          </Button>
                        </Popconfirm>
                      ) : null}
                    </Space>
                  ),
                },
              ]}
            />
          </Card>
        </>
      )}

      {/* Ngăn kéo chi tiết kiểm đếm từng mã theo thời điểm T */}
      <Drawer
        open={Boolean(phieuDangMoId)}
        onClose={() => setPhieuDangMoId(null)}
        width={1080}
        title={
          phieuChiTiet ? (
            <Space wrap>
              <span>Lệnh kiểm kê {phieuChiTiet.maPhieu}</span>
              <ChipTrangThai ma={phieuChiTiet.trangThai} />
              {phieuChiTiet.maCa && <Tag color="cyan">Ca {phieuChiTiet.maCa}</Tag>}
            </Space>
          ) : (
            'Chi tiết lệnh kiểm kê'
          )
        }
        extra={
          phieuChiTiet && coTheChinhSuaPhieu ? (
            <Space>
              <Button
                type="primary"
                icon={<SendOutlined />}
                disabled={tongDongChiTiet === 0 || soDongDaDemChiTiet < tongDongChiTiet}
                loading={guiDuyetMut.isPending}
                onClick={() => guiDuyetMut.mutate(phieuChiTiet.id)}
              >
                Hoàn tất kiểm đếm (Gửi duyệt)
              </Button>
              {coQuyenDuyetKho && (
                <Popconfirm
                  title="Duyệt & Cân bằng kho ngay?"
                  description="Ghi bút toán điều chỉnh vào Thẻ kho (bien_dong_ton) bằng đúng mức chênh lệch tại thời điểm đếm T, không ảnh hưởng giao dịch ca sau."
                  onConfirm={() => canBangKhoMut.mutate(phieuChiTiet.id)}
                >
                  <Button
                    type="primary"
                    style={{ background: '#649C1C', borderColor: '#649C1C' }}
                    icon={<CheckCircleOutlined />}
                    loading={canBangKhoMut.isPending}
                  >
                    Duyệt &amp; Cân bằng kho
                  </Button>
                </Popconfirm>
              )}
            </Space>
          ) : null
        }
      >
        {chiTietQuery.isLoading || !phieuChiTiet ? (
          <div style={{ padding: 28, textAlign: 'center' }}>Đang tải chi tiết lệnh kiểm kê...</div>
        ) : (
          <Space direction="vertical" size={14} style={{ width: '100%' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                padding: '10px 14px',
                borderRadius: 12,
                background: 'var(--ds-surface-subtle, #F8FAFC)',
                border: '1px solid var(--ds-border, #E2E8F0)',
              }}
            >
              <Space wrap size={16}>
                <div>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    Mốc kết ca
                  </Typography.Text>
                  <div style={{ fontWeight: 700 }}>
                    {dinhDangNgayGioVn(phieuChiTiet.mocKetCa || phieuChiTiet.chotLuc)}
                  </div>
                </div>
                <div>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    Tiến độ đếm
                  </Typography.Text>
                  <div style={{ fontWeight: 700, color: '#084824' }}>
                    {soDongDaDemChiTiet} / {tongDongChiTiet} dòng
                  </div>
                </div>
                <div>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    Phát hiện chênh lệch
                  </Typography.Text>
                  <div
                    style={{
                      fontWeight: 700,
                      color: soDongLechChiTiet > 0 ? '#DC2626' : '#16A34A',
                    }}
                  >
                    {soDongLechChiTiet} dòng lệch
                  </div>
                </div>
              </Space>

              <Input
                ref={oQuetRef}
                allowClear
                prefix={<BarcodeOutlined />}
                placeholder="Quét mã vạch hoặc tìm tên/mã hàng, mã lô..."
                value={tuKhoaDong}
                onChange={(e) => setTuKhoaDong(e.target.value)}
                onPressEnter={xuLyEnterQuetMa}
                style={{ width: 320 }}
              />
            </div>

            <Table<ChiTietPhieuKiemKeQt>
              rowKey="id"
              size="small"
              dataSource={dsDongLoc}
              pagination={false}
              scroll={{ x: 960 }}
              rowClassName={(r) =>
                r.id === dongNoiBatId
                  ? 'ant-table-row-selected'
                  : r.daDem && r.chenhLech < 0
                    ? 'dong-kiem-ke-thieu'
                    : ''
              }
              columns={[
                {
                  title: 'Sản phẩm & Lô FEFO',
                  key: 'sp',
                  width: 245,
                  render: (_, r) => (
                    <div>
                      <div style={{ fontWeight: 600 }}>{r.tenHang}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ds-text-secondary)' }}>
                        {r.maHang} · Lô <strong>{r.maLo || '—'}</strong> · HSD:{' '}
                        {dinhDangNgayVn(r.hanSuDung)}
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Đã bán trong ca',
                  dataIndex: 'soLuongBanTrongCa',
                  align: 'right',
                  width: 115,
                  render: (v: number | undefined, r) => (
                    <span className="so-tien" style={{ fontWeight: 600 }}>
                      {dinhDangSoLuong(v ?? 0)} {r.donViCoSo}
                    </span>
                  ),
                },
                {
                  title: 'Thời điểm đếm (T)',
                  dataIndex: 'thoiDiemDem',
                  width: 138,
                  render: (v: string | null | undefined, r) =>
                    r.daDem ? (
                      <Tag color="blue" style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>
                        {dinhDangGioDemNgan(v)}
                      </Tag>
                    ) : (
                      <Tag color="default" style={{ margin: 0 }}>
                        Chưa đếm
                      </Tag>
                    ),
                },
                {
                  title: 'Tồn lý thuyết tại T',
                  key: 'tonLyThuyet',
                  align: 'right',
                  width: 130,
                  render: (_, r) =>
                    r.daDem ? (
                      <strong className="so-tien">
                        {dinhDangSoLuong(r.tonLyThuyetTaiThoiDiem ?? r.tonHeThong)} {r.donViCoSo}
                      </strong>
                    ) : (
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        Tính khi lưu đếm
                      </Typography.Text>
                    ),
                },
                {
                  title: 'Thực tế đếm',
                  key: 'thucTe',
                  width: 165,
                  render: (_, r) =>
                    coTheChinhSuaPhieu ? (
                      <Space.Compact style={{ width: '100%' }}>
                        <InputNumber
                          size="small"
                          min={0}
                          step={1}
                          value={nhapSlMap[r.id] ?? (r.daDem ? r.slThucTe : r.tonHeThong)}
                          onChange={(val) =>
                            setNhapSlMap((prev) => ({ ...prev, [r.id]: Number(val ?? 0) }))
                          }
                          style={{ width: 88 }}
                        />
                        <Button
                          size="small"
                          type="primary"
                          icon={<SaveOutlined />}
                          loading={dongDangLuuId === r.id && ghiNhanDemMut.isPending}
                          onClick={() => {
                            setDongDangLuuId(r.id);
                            ghiNhanDemMut.mutate({
                              phieuId: phieuChiTiet.id,
                              dongId: r.id,
                              slThucTe: nhapSlMap[r.id] ?? 0,
                              ghiChu: nhapGhiChuMap[r.id] ?? '',
                            });
                          }}
                        >
                          Lưu
                        </Button>
                      </Space.Compact>
                    ) : (
                      <strong className="so-tien">
                        {dinhDangSoLuong(r.slThucTe)} {r.donViCoSo}
                      </strong>
                    ),
                },
                {
                  title: 'Chênh lệch',
                  dataIndex: 'chenhLech',
                  align: 'right',
                  width: 105,
                  render: (v: number, r) => {
                    if (!r.daDem) return <Typography.Text type="secondary">—</Typography.Text>;
                    if (Math.abs(v) < 0.001) {
                      return <Tag color="green">Khớp (0)</Tag>;
                    }
                    return (
                      <Tag
                        color={v < 0 ? 'red' : 'blue'}
                        style={{ fontWeight: 800, fontSize: 13 }}
                      >
                        {v > 0 ? `+${dinhDangSoLuong(v)}` : dinhDangSoLuong(v)}
                      </Tag>
                    );
                  },
                },
                {
                  title: 'Ghi chú',
                  key: 'ghiChu',
                  width: 170,
                  render: (_, r) =>
                    coTheChinhSuaPhieu ? (
                      <Input
                        size="small"
                        placeholder="Lý do lệch..."
                        value={nhapGhiChuMap[r.id] ?? ''}
                        onChange={(e) =>
                          setNhapGhiChuMap((prev) => ({ ...prev, [r.id]: e.target.value }))
                        }
                      />
                    ) : (
                      <span>{r.ghiChu || '—'}</span>
                    ),
                },
              ]}
            />
          </Space>
        )}
      </Drawer>

      {/* Modal phụ: Tạo kiểm kê đột xuất */}
      <Modal
        open={moTaoDotXuat}
        title="Tạo phiếu kiểm kê đột xuất"
        onCancel={() => setMoTaoDotXuat(false)}
        onOk={async () => {
          const vals = await formDotXuat.validateFields();
          taoDotXuatMut.mutate(vals);
        }}
        confirmLoading={taoDotXuatMut.isPending}
        okText="Bắt đầu kiểm kê"
        cancelText="Hủy"
      >
        <Form form={formDotXuat} layout="vertical">
          <Form.Item name="nhomHangId" label="Nhóm hàng (bỏ trống để kiểm toàn cửa hàng)">
            <Select
              allowClear
              placeholder="Toàn bộ nhóm hàng"
              options={(nhomHang.data || []).map((n) => ({
                label: n.tenNhom,
                value: n.id,
              }))}
            />
          </Form.Item>
          <Form.Item name="khuVuc" label="Khu vực / Ghi chú">
            <Input placeholder="VD: Kệ đồ uống A1, tủ mát..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Xem chi tiết & Duyệt / Từ chối Phiếu điều chỉnh tồn theo lô */}
      <Modal
        title={
          phieuDcXem
            ? `Đối chiếu & Duyệt điều chỉnh tồn theo Lô FEFO — ${phieuDcXem.maPhieu}`
            : 'Chi tiết phiếu điều chỉnh'
        }
        open={Boolean(phieuDcXem)}
        onCancel={() => setPhieuDcXem(null)}
        width={920}
        footer={
          phieuDcXem ? (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              {phieuDcXem.trangThai === 'CHO_DUYET' && coQuyenDuyetKho ? (
                <Input
                  placeholder="Nhập lý do nếu từ chối phiếu điều chỉnh..."
                  value={lyDoTuChoiDc}
                  onChange={(e) => setLyDoTuChoiDc(e.target.value)}
                  style={{ maxWidth: 360 }}
                />
              ) : (
                <span />
              )}
              <Space>
                <Button onClick={() => setPhieuDcXem(null)}>Đóng</Button>
                {phieuDcXem.trangThai === 'CHO_DUYET' && coQuyenDuyetKho ? (
                  <>
                    <Popconfirm
                      title="Từ chối phiếu điều chỉnh này?"
                      description="Tồn kho các lô sẽ giữ nguyên không thay đổi."
                      okText="Xác nhận từ chối"
                      cancelText="Hủy"
                      okButtonProps={{ danger: true }}
                      onConfirm={async () => {
                        await duyetDieuChinh.mutateAsync({
                          id: phieuDcXem.id,
                          dongY: false,
                          lyDoTuChoi:
                            lyDoTuChoiDc.trim() || 'Từ chối trên cổng quản trị',
                        });
                        setPhieuDcXem(null);
                      }}
                    >
                      <Button
                        danger
                        icon={<CloseOutlined />}
                        loading={duyetDieuChinh.isPending}
                      >
                        Từ chối
                      </Button>
                    </Popconfirm>
                    <Button
                      type="primary"
                      icon={<CheckOutlined />}
                      loading={duyetDieuChinh.isPending}
                      onClick={async () => {
                        await duyetDieuChinh.mutateAsync({
                          id: phieuDcXem.id,
                          dongY: true,
                        });
                        setPhieuDcXem(null);
                      }}
                    >
                      Duyệt &amp; Cân bằng kho ngay
                    </Button>
                  </>
                ) : null}
              </Space>
            </div>
          ) : null
        }
      >
        {phieuDcXem ? (
          <div>
            <Descriptions
              bordered
              size="small"
              column={2}
              style={{ marginBottom: 16 }}
            >
              <Descriptions.Item label="Mã phiếu điều chỉnh">
                <strong>{phieuDcXem.maPhieu}</strong>
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <ChipTrangThai ma={phieuDcXem.trangThai} />
              </Descriptions.Item>
              <Descriptions.Item label="Phiếu kiểm kê nguồn">
                {phieuDcXem.maPhieuKiemKe || 'Điều chỉnh trực tiếp theo lô'}
              </Descriptions.Item>
              <Descriptions.Item label="Người lập / Duyệt">
                {phieuDcXem.nguoiLap || '—'}
                {phieuDcXem.nguoiDuyet ? ` → ${phieuDcXem.nguoiDuyet}` : ''}
              </Descriptions.Item>
              <Descriptions.Item label="Giá trị vốn trước → sau" span={2}>
                <span className="tabular-nums">
                  {dinhDangTienVnd(phieuDcXem.giaTriTruoc)} →{' '}
                  <strong>{dinhDangTienVnd(phieuDcXem.giaTriSau)}</strong>
                  {tapHangLechLoDc.size > 0 ? (
                    <Tag color="gold" style={{ marginLeft: 10 }}>
                      Có điều chỉnh lệch lô FEFO ({tapHangLechLoDc.size} sản phẩm)
                    </Tag>
                  ) : null}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="Lý do / Giải trình" span={2}>
                {phieuDcXem.lyDo}
              </Descriptions.Item>
            </Descriptions>

            <Table<ChiTietDieuChinhQt>
              size="small"
              rowKey="id"
              pagination={false}
              dataSource={phieuDcXem.chiTietList}
              scroll={{ y: 360 }}
              columns={[
                {
                  title: 'Sản phẩm',
                  key: 'sp',
                  render: (_, ct) => (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ProductImage
                        tenSanPham={ct.tenHang}
                        hinhAnh={ct.hinhAnh}
                        hinhAnhMacDinhNhom={ct.hinhAnhMacDinhNhom}
                        maNhom={ct.maNhom}
                        tenNhom={ct.tenNhom}
                        kichThuoc={34}
                        boGoc={8}
                      />
                      <div>
                        <div style={{ fontWeight: 600 }}>{ct.tenHang}</div>
                        <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                          {ct.maHang} · ĐVT: {ct.donViCoSo}
                        </div>
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Lô hàng & HSD',
                  key: 'lo',
                  width: 190,
                  render: (_, ct) => (
                    <div>
                      <div style={{ fontWeight: 600 }}>Lô: {ct.maLo}</div>
                      <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                        HSD: {ct.hanSuDung ? dinhDangNgayVn(ct.hanSuDung) : 'Không HSD'}
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Trước điều chỉnh → Sau điều chỉnh',
                  key: 'truocSau',
                  width: 225,
                  align: 'right',
                  render: (_, ct) => (
                    <span className="tabular-nums" style={{ fontSize: 14 }}>
                      <span>{ct.tonTruoc}</span>
                      <span style={{ margin: '0 8px', color: 'var(--ds-text-secondary)' }}>
                        →
                      </span>
                      <strong style={{ color: '#0D3B2E' }}>{ct.tonSau}</strong>{' '}
                      <span style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                        {ct.donViCoSo}
                      </span>
                    </span>
                  ),
                },
                {
                  title: 'Chênh lệch lô',
                  key: 'chenh',
                  width: 155,
                  align: 'right',
                  render: (_, ct) => (
                    <Space direction="vertical" size={2} style={{ alignItems: 'flex-end' }}>
                      <Tag
                        color={
                          ct.chenhLech > 0
                            ? 'orange'
                            : ct.chenhLech < 0
                              ? 'red'
                              : 'green'
                        }
                        style={{ margin: 0, fontWeight: 700 }}
                      >
                        {ct.chenhLech > 0 ? `+${ct.chenhLech}` : ct.chenhLech}{' '}
                        {ct.donViCoSo}
                      </Tag>
                      {tapHangLechLoDc.has(ct.hangHoaId) ? (
                        <span style={{ fontSize: 11, color: '#B45309', fontWeight: 600 }}>
                          Bù trừ lệch lô FEFO
                        </span>
                      ) : null}
                    </Space>
                  ),
                },
              ]}
            />
          </div>
        ) : null}
      </Modal>

      <DieuChinhLoKiemKeModal
        open={moDieuChinhLo}
        onCancel={() => setMoDieuChinhLo(false)}
        coQuyenDuyetKho={coQuyenDuyetKho}
        dangGui={taoPhieuDieuChinh.isPending}
        onSubmit={async (payload) => {
          await taoPhieuDieuChinh.mutateAsync(payload);
          setTabChinh('phieu-dieu-chinh');
        }}
      />
    </Space>
  );
};
