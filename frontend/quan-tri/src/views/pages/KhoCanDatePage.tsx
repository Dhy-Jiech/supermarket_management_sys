import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  SearchOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { layNhanTrangThai, tinhDoRongOInputSoLuong } from '@sieuthi/shared';
import {
  Button,
  Card,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Tabs,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { quanTriApi } from '../../models/services/quanTriApi';
import type { CanhBaoKhoQt, LoHangQt, PhieuHuyHangQt, TonKhoQt } from '../../models/types';
import {
  dinhDangNgayGioVn,
  dinhDangNgayVn,
  dinhDangSoLuong,
  dinhDangTienVnd,
} from '../../models/utils/dinhDang';
import { useAuthQuanTri } from '../../viewmodels/useAuthQuanTri';
import { useKhoCanDateQueries } from '../../viewmodels/useQuanTriQueries';
import { ChipTrangThai, OAnhSanPham } from '../components/BentoTableCells';
import { ProductImage } from '../components/ProductImage';

interface DongLapPhieuHuy {
  loHangId: string;
  maLo: string;
  maHang: string;
  tenHang: string;
  donViCoSo: string;
  hanSuDung: string | null;
  trangThaiLo: string;
  slTon: number;
  giaVon: number;
  soLuong: number;
  lyDoChiTiet: 'HET_HAN' | 'LOI';
}

type ChiTietPhieuHuyView = Awaited<ReturnType<typeof quanTriApi.layChiTietPhieuHuyHang>>;

interface KhoCanDatePageProps {
  tabBanDau?: string;
  thongBaoNoiBatId?: string | null;
}

export const KhoCanDatePage: React.FC<KhoCanDatePageProps> = ({
  tabBanDau,
  thongBaoNoiBatId,
}) => {
  const { coQuyen } = useAuthQuanTri();
  const coQuyenDuyetKho = coQuyen('kho.duyet');
  const coXemGiaVon = coQuyen('nhap_hang.nhap_gia') || coQuyen('bao_cao.tai_chinh');
  const coSuaCanhBao = coQuyen('danh_muc.ghi');

  const {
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
  } = useKhoCanDateQueries();

  const [tabDangChon, setTabDangChon] = useState<string>(tabBanDau || 'lo-hang');

  useEffect(() => {
    if (tabBanDau) {
      setTabDangChon(tabBanDau);
    }
  }, [tabBanDau, thongBaoNoiBatId]);

  useEffect(() => {
    if (tabDangChon !== 'canh-bao' || !thongBaoNoiBatId) return;
    const t = setTimeout(() => {
      const el = document.querySelector(`[data-row-key="${thongBaoNoiBatId}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
    return () => clearTimeout(t);
  }, [tabDangChon, thongBaoNoiBatId, canhBao.data]);
  const [tuKhoa, setTuKhoa] = useState('');
  const [locTrangThai, setLocTrangThai] = useState<string | undefined>(undefined);
  const [locTon, setLocTon] = useState<'tat-ca' | 'con-ton' | 'het-ton'>('tat-ca');
  const [trangLo, setTrangLo] = useState(1);
  const [loSuaCanhBao, setLoSuaCanhBao] = useState<LoHangQt | null>(null);
  const [formLo] = Form.useForm();

  // State lập & xem chi tiết Phiếu hủy hàng (FR-KHO-07)
  const [moLapPhieuHuy, setMoLapPhieuHuy] = useState(false);
  const [lyDoPhieuHuy, setLyDoPhieuHuy] = useState('');
  const [dsDongHuy, setDsDongHuy] = useState<DongLapPhieuHuy[]>([]);
  const [loThemHuyId, setLoThemHuyId] = useState<string | undefined>(undefined);
  const [chiTietHuyXem, setChiTietHuyXem] = useState<ChiTietPhieuHuyView | null>(null);
  const [dangTaiChiTietHuy, setDangTaiChiTietHuy] = useState(false);

  const dsLoConTon = useMemo(
    () => (loHang.data || []).filter((l) => l.slTon > 0),
    [loHang.data],
  );

  const dsLoHetHanConTon = useMemo(
    () => dsLoConTon.filter((l) => l.trangThai === 'HET_HAN'),
    [dsLoConTon],
  );

  const chuyenLoSangDongHuy = (lo: LoHangQt): DongLapPhieuHuy => ({
    loHangId: lo.id,
    maLo: lo.maLo,
    maHang: lo.maHang,
    tenHang: lo.tenHang,
    donViCoSo: lo.donViCoSo,
    hanSuDung: lo.hanSuDung,
    trangThaiLo: lo.trangThai,
    slTon: lo.slTon,
    giaVon: lo.giaNhap,
    soLuong: lo.slTon,
    lyDoChiTiet: lo.trangThai === 'HET_HAN' ? 'HET_HAN' : 'LOI',
  });

  const moModalHuyChoMotLo = (lo: LoHangQt) => {
    setDsDongHuy([chuyenLoSangDongHuy(lo)]);
    setLyDoPhieuHuy(
      lo.trangThai === 'HET_HAN'
        ? `Hủy lô quá hạn ${lo.maLo} (${lo.tenHang})`
        : `Hủy hàng hỏng/lỗi lô ${lo.maLo} (${lo.tenHang})`,
    );
    setLoThemHuyId(undefined);
    setMoLapPhieuHuy(true);
  };

  const moModalHuyTatCaLoHetHan = () => {
    if (dsLoHetHanConTon.length === 0) {
      message.info('Hiện không có lô quá hạn nào còn tồn kho.');
      return;
    }
    setDsDongHuy(dsLoHetHanConTon.map(chuyenLoSangDongHuy));
    setLyDoPhieuHuy(
      `Hủy toàn bộ ${dsLoHetHanConTon.length} lô hàng đã quá hạn sử dụng`,
    );
    setLoThemHuyId(undefined);
    setMoLapPhieuHuy(true);
  };

  const moModalLapPhieuHuyMoi = () => {
    setDsDongHuy([]);
    setLyDoPhieuHuy('');
    setLoThemHuyId(undefined);
    setMoLapPhieuHuy(true);
  };

  const themLoVaoPhieuHuy = (loId?: string) => {
    if (!loId) return;
    const lo = dsLoConTon.find((x) => x.id === loId);
    if (!lo) return;
    if (dsDongHuy.some((d) => d.loHangId === lo.id)) {
      message.warning(`Lô ${lo.maLo} đã có trong danh sách hủy`);
      return;
    }
    setDsDongHuy((prev) => [...prev, chuyenLoSangDongHuy(lo)]);
    setLoThemHuyId(undefined);
  };

  const tongHaoHutDuKien = useMemo(
    () =>
      dsDongHuy.reduce((tong, d) => tong + Math.round((d.soLuong || 0) * (d.giaVon || 0)), 0),
    [dsDongHuy],
  );

  const guiPhieuHuyHang = async (xacNhanNgay: boolean) => {
    if (dsDongHuy.length === 0) {
      message.warning('Vui lòng chọn ít nhất 1 lô hàng cần hủy');
      return;
    }
    const dongKhongHopLe = dsDongHuy.find(
      (d) => !Number.isFinite(d.soLuong) || d.soLuong <= 0 || d.soLuong > d.slTon,
    );
    if (dongKhongHopLe) {
      message.error(
        `Số lượng hủy của lô ${dongKhongHopLe.maLo} phải nằm trong khoảng (0, ${dongKhongHopLe.slTon}]`,
      );
      return;
    }
    await taoPhieuHuy.mutateAsync({
      lyDo:
        lyDoPhieuHuy.trim() ||
        (dsDongHuy.every((d) => d.lyDoChiTiet === 'HET_HAN')
          ? 'Hủy hàng hết hạn sử dụng'
          : 'Hủy hàng lỗi / hỏng theo kiểm tra kho'),
      dong: dsDongHuy.map((d) => ({
        loHangId: d.loHangId,
        soLuong: Number(d.soLuong),
        lyDoChiTiet: d.lyDoChiTiet,
      })),
      xacNhanNgay,
    });
    setMoLapPhieuHuy(false);
    setDsDongHuy([]);
    setLyDoPhieuHuy('');
    setTabDangChon('phieu-huy');
  };

  const moChiTietPhieuHuy = async (id: string) => {
    setDangTaiChiTietHuy(true);
    try {
      const ct = await quanTriApi.layChiTietPhieuHuyHang(id);
      setChiTietHuyXem(ct);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Không thể tải chi tiết phiếu hủy');
    } finally {
      setDangTaiChiTietHuy(false);
    }
  };

  const chuanHoaTim = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();

  const q = chuanHoaTim(tuKhoa.trim());

  const dsLoLoc = useMemo(() => {
    return (loHang.data || []).filter((r) => {
      if (locTon === 'con-ton' && r.slTon <= 0) return false;
      if (locTon === 'het-ton' && r.slTon > 0) return false;

      if (locTrangThai) {
        if (locTrangThai === 'CAN_DATE') {
          if (r.trangThai !== 'CAN_DATE_1' && r.trangThai !== 'CAN_DATE_2') return false;
        } else if (locTrangThai === 'HET_TON') {
          if (r.slTon > 0) return false;
        } else if (locTrangThai === 'CON_HAN' || locTrangThai === 'CON_HANG') {
          if (r.trangThai !== 'CON_HAN') return false;
        } else if (
          locTrangThai === 'CAN_DATE_1' ||
          locTrangThai === 'CAN_DATE_2' ||
          locTrangThai === 'HET_HAN'
        ) {
          if (r.trangThai !== locTrangThai) return false;
        }
      }
      if (!q) return true;
      return (
        chuanHoaTim(r.maLo).includes(q) ||
        chuanHoaTim(r.tenHang).includes(q) ||
        chuanHoaTim(r.maHang).includes(q)
      );
    });
  }, [loHang.data, locTrangThai, locTon, q]);

  const dsTonLoc = useMemo(() => {
    return (tonKho.data || []).filter((r) => {
      if (!q) return true;
      return chuanHoaTim(r.maHang).includes(q) || chuanHoaTim(r.tenHang).includes(q);
    });
  }, [tonKho.data, q]);

  const dsCanhBaoLoc = useMemo(() => {
    return (canhBao.data || []).filter((r) => {
      if (locTrangThai && r.mucDo !== locTrangThai && r.loai !== locTrangThai) return false;
      if (!q) return true;
      return (
        chuanHoaTim(r.noiDung).includes(q) ||
        chuanHoaTim(r.tenHang || '').includes(q) ||
        chuanHoaTim(r.maLo || '').includes(q)
      );
    });
  }, [canhBao.data, locTrangThai, q]);

  const xuLyLuuMucCanhBao = async () => {
    if (!loSuaCanhBao) return;
    const vals = await formLo.validateFields();
    await capNhatMucCanhBao.mutateAsync({
      loId: loSuaCanhBao.id,
      mucCanhBao1: Number(vals.mucCanhBao1),
      mucCanhBao2: Number(vals.mucCanhBao2),
    });
    setLoSuaCanhBao(null);
  };

  return (
    <div>
      <Card className="qt-bento-table-card" bordered={false}>
        <div className="qt-filter-bar">
          <Space wrap>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Tìm mã lô, mã hàng, tên sản phẩm..."
              style={{ width: 260 }}
              value={tuKhoa}
              onChange={(e) => {
                setTuKhoa(e.target.value);
                setTrangLo(1);
              }}
            />
            {tabDangChon === 'canh-bao' ? (
              <Select
                allowClear
                placeholder="Lọc mức độ cảnh báo"
                style={{ width: 190 }}
                value={locTrangThai}
                onChange={(v) => {
                  setLocTrangThai(v);
                  setTrangLo(1);
                }}
                options={[
                  { value: 'KHAN_CAP', label: layNhanTrangThai('KHAN_CAP').nhan },
                  { value: 'CANH_BAO', label: layNhanTrangThai('CANH_BAO').nhan },
                  { value: 'CAN_DATE', label: layNhanTrangThai('CAN_DATE').nhan },
                  { value: 'HET_HAN', label: layNhanTrangThai('HET_HAN').nhan },
                  { value: 'TON_THAP', label: layNhanTrangThai('TON_THAP').nhan },
                ]}
              />
            ) : (
              <>
                <Select
                  allowClear
                  placeholder="Lọc trạng thái lô"
                  style={{ width: 200 }}
                  value={locTrangThai}
                  onChange={(v) => {
                    setLocTrangThai(v);
                    setTrangLo(1);
                  }}
                  options={[
                    { value: 'CON_HAN', label: layNhanTrangThai('CON_HAN').nhan },
                    { value: 'CAN_DATE', label: 'Cận hạn (Mức 1 & 2)' },
                    { value: 'CAN_DATE_1', label: layNhanTrangThai('CAN_DATE_1').nhan },
                    { value: 'CAN_DATE_2', label: layNhanTrangThai('CAN_DATE_2').nhan },
                    { value: 'HET_HAN', label: layNhanTrangThai('HET_HAN').nhan },
                    { value: 'HET_TON', label: layNhanTrangThai('HET_TON').nhan },
                  ]}
                />
                <Select
                  style={{ width: 150 }}
                  value={locTon}
                  onChange={(v) => {
                    setLocTon(v);
                    setTrangLo(1);
                  }}
                  options={[
                    { value: 'tat-ca', label: 'Tất cả tồn lô' },
                    { value: 'con-ton', label: 'Chỉ lô còn tồn' },
                    { value: 'het-ton', label: 'Chỉ lô hết tồn' },
                  ]}
                />
              </>
            )}
            {(tuKhoa || locTrangThai || locTon !== 'tat-ca') && (
              <Button
                onClick={() => {
                  setTuKhoa('');
                  setLocTrangThai(undefined);
                  setLocTon('tat-ca');
                  setTrangLo(1);
                }}
              >
                Xóa lọc
              </Button>
            )}
          </Space>
          <Space wrap>
            {dsLoHetHanConTon.length > 0 && (
              <Button
                danger
                icon={<WarningOutlined />}
                onClick={moModalHuyTatCaLoHetHan}
              >
                Hủy nhanh lô hết hạn ({dsLoHetHanConTon.length})
              </Button>
            )}
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={moModalLapPhieuHuyMoi}
            >
              Lập phiếu hủy hàng
            </Button>
          </Space>
        </div>

        <Tabs
          activeKey={tabDangChon}
          onChange={(k) => {
            setTabDangChon(k);
            setLocTrangThai(undefined);
            setTrangLo(1);
          }}
          items={[
            {
              key: 'lo-hang',
              label: `Lô hàng FEFO (${dsLoLoc.length})`,
              children: (
                <Table<LoHangQt>
                  rowKey="id"
                  loading={loHang.isLoading}
                  dataSource={dsLoLoc}
                  pagination={{
                    current: trangLo,
                    pageSize: 10,
                    onChange: (page) => setTrangLo(page),
                  }}
                  scroll={{ x: 860 }}
                  columns={[
                    {
                      title: 'Sản phẩm & Lô',
                      dataIndex: 'tenHang',
                      width: 280,
                      render: (_, r) => (
                        <OAnhSanPham
                          ten={r.tenHang}
                          ma={r.maHang}
                          anhUrl={r.hinhAnh}
                          hinhAnhMacDinhNhom={r.hinhAnhMacDinhNhom}
                          maNhom={r.maNhom}
                          tenNhom={r.tenNhom}
                          phuDe={`Lô ${r.maLo} · ${r.maHang} · ${r.donViCoSo}`}
                        />
                      ),
                    },
                    {
                      title: 'Hạn sử dụng',
                      dataIndex: 'hanSuDung',
                      width: 115,
                      render: (v) => dinhDangNgayVn(v),
                    },
                    {
                      title: 'Tồn lô',
                      dataIndex: 'slTon',
                      align: 'right',
                      render: (v, r) => (
                        <span className="so-tien">
                          <strong>{dinhDangSoLuong(v)}</strong> {r.donViCoSo}
                        </span>
                      ),
                    },
                    ...(coXemGiaVon
                      ? [
                          {
                            title: 'Giá vốn',
                            dataIndex: 'giaNhap',
                            align: 'right' as const,
                            render: (v: number) => (
                              <span className="so-tien">{dinhDangTienVnd(v)}</span>
                            ),
                          },
                        ]
                      : []),
                    {
                      title: 'Mức CB 1 / 2',
                      key: 'mucCb',
                      width: 120,
                      render: (_, r) => `${r.mucCanhBao1 ?? '—'} / ${r.mucCanhBao2 ?? '—'} ngày`,
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      width: 140,
                      render: (v) => <ChipTrangThai ma={v} />,
                    },
                    {
                      title: 'Thao tác',
                      width: 126,
                      render: (_, r) => (
                        <Space direction="vertical" size={4} style={{ width: '100%' }}>
                          {coSuaCanhBao && (
                            <Button
                              size="small"
                              block
                              icon={<EditOutlined />}
                              onClick={() => {
                                setLoSuaCanhBao(r);
                                formLo.setFieldsValue({
                                  mucCanhBao1: r.mucCanhBao1 ?? 30,
                                  mucCanhBao2: r.mucCanhBao2 ?? 7,
                                });
                              }}
                            >
                              Sửa CB
                            </Button>
                          )}
                          {r.slTon > 0 && (
                            <Button
                              size="small"
                              block
                              danger
                              type={r.trangThai === 'HET_HAN' ? 'primary' : 'default'}
                              icon={<DeleteOutlined />}
                              onClick={() => moModalHuyChoMotLo(r)}
                            >
                              Hủy lô
                            </Button>
                          )}
                        </Space>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'ton-kho',
              label: `Tổng tồn theo mặt hàng (${dsTonLoc.length})`,
              children: (
                <Table<TonKhoQt>
                  loading={tonKho.isLoading}
                  rowKey="hangHoaId"
                  dataSource={dsTonLoc}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 760 }}
                  columns={[
                    {
                      title: 'Sản phẩm',
                      dataIndex: 'tenHang',
                      render: (_, r) => (
                        <OAnhSanPham
                          ten={r.tenHang}
                          ma={r.maHang}
                          anhUrl={r.hinhAnh}
                          hinhAnhMacDinhNhom={r.hinhAnhMacDinhNhom}
                          maNhom={r.maNhom}
                          tenNhom={r.tenNhom}
                          phuDe={`${r.maHang} · ĐVT: ${r.donViCoSo}`}
                        />
                      ),
                    },
                    {
                      title: 'Tổng tồn',
                      dataIndex: 'tongTonCoSo',
                      align: 'right',
                      render: (v, r) => (
                        <span className="so-tien">
                          <strong>{dinhDangSoLuong(v)}</strong> {r.donViCoSo}
                        </span>
                      ),
                    },
                    { title: 'Tồn tối thiểu', dataIndex: 'tonToiThieu', align: 'right' },
                    ...(coXemGiaVon
                      ? [
                          {
                            title: 'Giá trị tồn',
                            dataIndex: 'tongGiaTriTon',
                            align: 'right' as const,
                            render: (v: number) => (
                              <strong className="so-tien">{dinhDangTienVnd(v)}</strong>
                            ),
                          },
                        ]
                      : []),
                  ]}
                />
              ),
            },
            {
              key: 'canh-bao',
              label: `Cảnh báo kho (${dsCanhBaoLoc.filter((c) => !c.daXem).length} mới)`,
              children: (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      marginBottom: 12,
                    }}
                  >
                    <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
                      Hiển thị tối đa 30 thông báo gần nhất. Thông báo cũ hơn 15–30 ngày sẽ được hệ thống tự động dọn dẹp hằng ngày.
                    </Typography.Text>
                    <Space size={8}>
                      <Popconfirm
                        title="Xóa tất cả cảnh báo đã đọc?"
                        okText="Xóa"
                        cancelText="Hủy"
                        onConfirm={() => xoaHangLoatCanhBao.mutate({ chiDaXem: true })}
                      >
                        <Button
                          size="small"
                          icon={<DeleteOutlined />}
                          disabled={!dsCanhBaoLoc.some((c) => c.daXem)}
                          loading={xoaHangLoatCanhBao.isPending}
                        >
                          Xóa đã đọc
                        </Button>
                      </Popconfirm>
                      <Popconfirm
                        title="Xóa toàn bộ cảnh báo kho?"
                        description="Hành động này không thể hoàn tác."
                        okText="Xóa tất cả"
                        okButtonProps={{ danger: true }}
                        cancelText="Hủy"
                        onConfirm={() => xoaHangLoatCanhBao.mutate({ chiDaXem: false })}
                      >
                        <Button
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          disabled={dsCanhBaoLoc.length === 0}
                          loading={xoaHangLoatCanhBao.isPending}
                        >
                          Xóa tất cả
                        </Button>
                      </Popconfirm>
                    </Space>
                  </div>
                  <Table<CanhBaoKhoQt>
                    rowKey="id"
                    loading={canhBao.isLoading}
                    dataSource={dsCanhBaoLoc}
                    pagination={{ pageSize: 10 }}
                    scroll={{ x: 820 }}
                    onRow={(record) => ({
                      style:
                        thongBaoNoiBatId && record.id === thongBaoNoiBatId
                          ? {
                              background: 'var(--ds-accent-soft)',
                              boxShadow: 'inset 3px 0 0 var(--ds-accent)',
                            }
                          : undefined,
                    })}
                    columns={[
                      {
                        title: 'Loại',
                        dataIndex: 'loai',
                        width: 145,
                        render: (v) => <ChipTrangThai ma={v} />,
                      },
                      {
                        title: 'Mức độ',
                        dataIndex: 'mucDo',
                        width: 120,
                        render: (v) => <ChipTrangThai ma={v} />,
                      },
                      {
                        title: 'Nội dung cảnh báo',
                        dataIndex: 'noiDung',
                        render: (v, r) =>
                          r.tenHang ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <ProductImage
                                tenSanPham={r.tenHang}
                                hinhAnh={r.hinhAnh}
                                hinhAnhMacDinhNhom={r.hinhAnhMacDinhNhom}
                                maNhom={r.maNhom}
                                tenNhom={r.tenNhom}
                                kichThuoc={36}
                                boGoc={8}
                              />
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontWeight: 600, fontSize: 13 }}>{r.tenHang}</div>
                                <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                                  {v}
                                </div>
                              </div>
                            </div>
                          ) : (
                            v
                          ),
                      },
                      {
                        title: 'Thời gian',
                        dataIndex: 'thoiGian',
                        width: 155,
                        render: (v) => dinhDangNgayGioVn(v),
                      },
                      {
                        title: 'Thao tác',
                        width: 122,
                        render: (_, r) => (
                          <Space direction="vertical" size={4} style={{ width: '100%' }}>
                            {r.daXem ? (
                              <ChipTrangThai ma="DA_XEM" nhanTuyChinh="Đã xem" bienThe="neutral" />
                            ) : (
                              <Button
                                size="small"
                                block
                                icon={<CheckOutlined />}
                                onClick={() => danhDauDaXem.mutate(r.id)}
                              >
                                Đã xem
                              </Button>
                            )}
                            <Popconfirm
                              title="Xóa cảnh báo này?"
                              okText="Xóa"
                              okButtonProps={{ danger: true }}
                              cancelText="Hủy"
                              onConfirm={() => xoaCanhBao.mutate(r.id)}
                            >
                              <Button
                                size="small"
                                block
                                danger
                                aria-label="Xóa cảnh báo"
                                icon={<DeleteOutlined />}
                              >
                                Xóa
                              </Button>
                            </Popconfirm>
                          </Space>
                        ),
                      },
                    ]}
                  />
                </div>
              ),
            },
            {
              key: 'phieu-huy',
              label: `Phiếu hủy hàng (${(phieuHuy.data || []).length})`,
              children: (
                <Table<PhieuHuyHangQt>
                  loading={phieuHuy.isLoading}
                  rowKey="id"
                  dataSource={phieuHuy.data || []}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 820 }}
                  columns={[
                    { title: 'Mã phiếu', dataIndex: 'maPhieu', width: 140 },
                    { title: 'Thời gian', dataIndex: 'thoiGian', width: 155, render: (v) => dinhDangNgayGioVn(v) },
                    { title: 'Lý do hủy', dataIndex: 'lyDo' },
                    {
                      title: 'Chi phí hao hụt',
                      dataIndex: 'chiPhiHaoHut',
                      align: 'right',
                      render: (v) => <strong className="so-tien">{dinhDangTienVnd(v)}</strong>,
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      width: 135,
                      render: (v) => <ChipTrangThai ma={v} />,
                    },
                    {
                      title: 'Thao tác',
                      width: 132,
                      render: (_, r) => {
                        const dangChoDuyet =
                          r.trangThai === 'CHO_DUYET' || r.trangThai === 'CHO_XAC_NHAN';
                        return (
                          <Space direction="vertical" size={4} style={{ width: '100%' }}>
                            <Button
                              size="small"
                              block
                              icon={<EyeOutlined />}
                              loading={dangTaiChiTietHuy}
                              onClick={() => void moChiTietPhieuHuy(r.id)}
                            >
                              Chi tiết
                            </Button>
                            {dangChoDuyet && coQuyenDuyetKho && (
                              <Popconfirm
                                title="Xác nhận hủy lô hàng này và trừ tồn kho?"
                                description="Hệ thống sẽ trừ tồn các lô tương ứng và ghi nhận chi phí hao hụt vào báo cáo P&L."
                                okText="Xác nhận hủy"
                                okButtonProps={{ danger: true }}
                                cancelText="Đóng"
                                onConfirm={() => xacNhanHuy.mutate(r.id)}
                              >
                                <Button
                                  size="small"
                                  block
                                  type="primary"
                                  icon={<CheckOutlined />}
                                  loading={xacNhanHuy.isPending}
                                >
                                  Xác nhận
                                </Button>
                              </Popconfirm>
                            )}
                            {dangChoDuyet && (
                              <Popconfirm
                                title="Hủy bỏ phiếu này?"
                                okText="Hủy phiếu"
                                okButtonProps={{ danger: true }}
                                cancelText="Đóng"
                                onConfirm={() => huyPhieuHuy.mutate(r.id)}
                              >
                                <Button
                                  size="small"
                                  block
                                  danger
                                  icon={<CloseOutlined />}
                                  loading={huyPhieuHuy.isPending}
                                >
                                  Hủy
                                </Button>
                              </Popconfirm>
                            )}
                          </Space>
                        );
                      },
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={`Cập nhật mức cảnh báo hạn — Lô ${loSuaCanhBao?.maLo || ''}`}
        open={Boolean(loSuaCanhBao)}
        onCancel={() => setLoSuaCanhBao(null)}
        onOk={() => void xuLyLuuMucCanhBao()}
        confirmLoading={capNhatMucCanhBao.isPending}
      >
        <Form form={formLo} layout="vertical">
          <Form.Item name="mucCanhBao1" label="Mức cảnh báo 1 (số ngày trước HSD)" rules={[{ required: true }]}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="mucCanhBao2" label="Mức cảnh báo 2 (số ngày khẩn cấp)" rules={[{ required: true }]}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Lập phiếu hủy hàng hết hạn / hàng lỗi */}
      <Modal
        title="Lập phiếu hủy hàng hết hạn / hư hỏng"
        open={moLapPhieuHuy}
        onCancel={() => setMoLapPhieuHuy(false)}
        width={920}
        footer={
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div style={{ fontSize: 13.5 }}>
              Tổng chi phí hao hụt dự kiến:{' '}
              <strong className="so-tien" style={{ color: '#DC2626', fontSize: 16 }}>
                {dinhDangTienVnd(tongHaoHutDuKien)}
              </strong>
            </div>
            <Space wrap>
              <Button onClick={() => setMoLapPhieuHuy(false)}>Đóng</Button>
              <Button
                disabled={dsDongHuy.length === 0}
                loading={taoPhieuHuy.isPending}
                onClick={() => void guiPhieuHuyHang(false)}
              >
                Lập phiếu chờ duyệt
              </Button>
              {coQuyenDuyetKho && (
                <Popconfirm
                  title="Lập & Xác nhận hủy hàng ngay?"
                  description="Tồn kho của các lô đã chọn sẽ bị trừ ngay lập tức và ghi nhận chi phí hao hụt vào Báo cáo Tài chính (P&L)."
                  okText="Xác nhận hủy ngay"
                  okButtonProps={{ danger: true }}
                  cancelText="Quay lại"
                  onConfirm={() => void guiPhieuHuyHang(true)}
                >
                  <Button
                    type="primary"
                    danger
                    icon={<DeleteOutlined />}
                    disabled={dsDongHuy.length === 0}
                    loading={taoPhieuHuy.isPending}
                  >
                    Lập &amp; Xác nhận hủy ngay
                  </Button>
                </Popconfirm>
              )}
            </Space>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Select
              showSearch
              allowClear
              placeholder="Chọn thêm lô hàng còn tồn để đưa vào phiếu hủy..."
              style={{ flex: 1, minWidth: 320 }}
              optionFilterProp="label"
              value={loThemHuyId}
              onChange={(v) => themLoVaoPhieuHuy(v)}
              options={dsLoConTon
                .filter((l) => !dsDongHuy.some((d) => d.loHangId === l.id))
                .map((l) => ({
                  value: l.id,
                  label: `${l.tenHang} · Lô ${l.maLo} · Tồn ${l.slTon} ${l.donViCoSo} · HSD ${l.hanSuDung ? dinhDangNgayVn(l.hanSuDung) : '—'} (${layNhanTrangThai(l.trangThai).nhan})`,
                }))}
            />
            {dsLoHetHanConTon.length > 0 && (
              <Button
                danger
                icon={<WarningOutlined />}
                onClick={() => {
                  setDsDongHuy((prev) => {
                    const daCo = new Set(prev.map((x) => x.loHangId));
                    const moi = dsLoHetHanConTon
                      .filter((l) => !daCo.has(l.id))
                      .map(chuyenLoSangDongHuy);
                    return [...prev, ...moi];
                  });
                }}
              >
                Gom tất cả lô hết hạn ({dsLoHetHanConTon.length})
              </Button>
            )}
          </div>

          <Table<DongLapPhieuHuy>
            size="small"
            rowKey="loHangId"
            pagination={false}
            dataSource={dsDongHuy}
            scroll={{ y: 300, x: 760 }}
            locale={{
              emptyText: 'Chưa chọn lô hàng nào. Hãy chọn lô ở ô trên hoặc bấm "Gom tất cả lô hết hạn".',
            }}
            columns={[
              {
                title: 'Sản phẩm & Lô',
                key: 'sp',
                render: (_, r) => (
                  <div>
                    <div style={{ fontWeight: 600 }}>{r.tenHang}</div>
                    <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                      Lô: <strong>{r.maLo}</strong> · HSD:{' '}
                      {r.hanSuDung ? dinhDangNgayVn(r.hanSuDung) : 'Không HSD'}{' '}
                      <Tag
                        color={r.trangThaiLo === 'HET_HAN' ? 'red' : 'orange'}
                        style={{ marginLeft: 4 }}
                      >
                        {layNhanTrangThai(r.trangThaiLo).nhan}
                      </Tag>
                    </div>
                  </div>
                ),
              },
              {
                title: 'Tồn lô',
                width: 95,
                align: 'right',
                render: (_, r) => (
                  <span className="so-tien">
                    {dinhDangSoLuong(r.slTon)} {r.donViCoSo}
                  </span>
                ),
              },
              {
                title: 'Số lượng hủy',
                width: 140,
                render: (_, r) => (
                  <InputNumber
                    min={0.001}
                    max={r.slTon}
                    step={1}
                    className="tabular-nums"
                    style={{
                      width: '100%',
                      minWidth: tinhDoRongOInputSoLuong(r.soLuong, {
                        toiThieuCh: 7,
                        demThemCh: 3.5,
                      }),
                    }}
                    value={r.soLuong}
                    onChange={(v) =>
                      setDsDongHuy((prev) =>
                        prev.map((item) =>
                          item.loHangId === r.loHangId
                            ? { ...item, soLuong: Number(v ?? 0) }
                            : item,
                        ),
                      )
                    }
                  />
                ),
              },
              {
                title: 'Phân loại lý do',
                width: 145,
                render: (_, r) => (
                  <Select
                    size="small"
                    style={{ width: '100%' }}
                    value={r.lyDoChiTiet}
                    onChange={(v) =>
                      setDsDongHuy((prev) =>
                        prev.map((item) =>
                          item.loHangId === r.loHangId ? { ...item, lyDoChiTiet: v } : item,
                        ),
                      )
                    }
                    options={[
                      { value: 'HET_HAN', label: 'Hết hạn sử dụng' },
                      { value: 'LOI', label: 'Hỏng / Lỗi bao bì' },
                    ]}
                  />
                ),
              },
              {
                title: 'Hao hụt vốn',
                width: 125,
                align: 'right',
                render: (_, r) => (
                  <strong className="so-tien" style={{ color: '#DC2626' }}>
                    {dinhDangTienVnd(Math.round((r.soLuong || 0) * (r.giaVon || 0)))}
                  </strong>
                ),
              },
              {
                title: '',
                width: 44,
                render: (_, r) => (
                  <Button
                    size="small"
                    type="text"
                    danger
                    aria-label={`Bỏ lô ${r.maLo}`}
                    icon={<DeleteOutlined />}
                    onClick={() =>
                      setDsDongHuy((prev) => prev.filter((x) => x.loHangId !== r.loHangId))
                    }
                  />
                ),
              },
            ]}
          />

          <div>
            <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
              Lý do lập phiếu hủy hàng
            </div>
            <Input.TextArea
              rows={2}
              value={lyDoPhieuHuy}
              onChange={(e) => setLyDoPhieuHuy(e.target.value)}
              placeholder="Ví dụ: Hủy toàn bộ lô sữa quá hạn sử dụng theo đợt rà soát định kỳ..."
            />
          </div>
        </div>
      </Modal>

      {/* Modal Xem chi tiết Phiếu hủy hàng */}
      <Modal
        title={
          chiTietHuyXem
            ? `Chi tiết Phiếu hủy hàng — ${chiTietHuyXem.maPhieu}`
            : 'Chi tiết phiếu hủy hàng'
        }
        open={Boolean(chiTietHuyXem)}
        onCancel={() => setChiTietHuyXem(null)}
        width={820}
        footer={<Button onClick={() => setChiTietHuyXem(null)}>Đóng</Button>}
      >
        {chiTietHuyXem && (
          <div>
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 14 }}>
              <Descriptions.Item label="Mã phiếu">
                <strong>{chiTietHuyXem.maPhieu}</strong>
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <ChipTrangThai ma={chiTietHuyXem.trangThai} />
              </Descriptions.Item>
              <Descriptions.Item label="Thời gian lập">
                {dinhDangNgayGioVn(chiTietHuyXem.thoiGian)}
              </Descriptions.Item>
              <Descriptions.Item label="Tổng chi phí hao hụt">
                <strong className="so-tien" style={{ color: '#DC2626' }}>
                  {dinhDangTienVnd(chiTietHuyXem.chiPhiHaoHut)}
                </strong>
              </Descriptions.Item>
              <Descriptions.Item label="Người lập / Xác nhận" span={2}>
                {chiTietHuyXem.nguoiLap || '—'}
                {chiTietHuyXem.nguoiXacNhan ? ` → ${chiTietHuyXem.nguoiXacNhan}` : ''}
              </Descriptions.Item>
              <Descriptions.Item label="Lý do hủy" span={2}>
                {chiTietHuyXem.lyDo}
              </Descriptions.Item>
            </Descriptions>

            <Table
              size="small"
              rowKey="id"
              pagination={false}
              dataSource={chiTietHuyXem.chiTietList}
              columns={[
                {
                  title: 'Sản phẩm',
                  key: 'sp',
                  render: (_, ct) => (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
                          {ct.maHang} · Lô: {ct.maLo}
                          {ct.hanSuDung ? ` · HSD: ${dinhDangNgayVn(ct.hanSuDung)}` : ''}
                        </div>
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Lý do',
                  dataIndex: 'lyDoChiTiet',
                  width: 140,
                  render: (v) => (
                    <Tag color={v === 'HET_HAN' ? 'red' : 'orange'}>
                      {v === 'HET_HAN' ? 'Hết hạn sử dụng' : 'Hỏng / Lỗi'}
                    </Tag>
                  ),
                },
                {
                  title: 'SL hủy',
                  width: 105,
                  align: 'right',
                  render: (_, ct) => (
                    <span className="so-tien">
                      {dinhDangSoLuong(ct.soLuong)} {ct.donViCoSo}
                    </span>
                  ),
                },
                {
                  title: 'Giá vốn',
                  dataIndex: 'giaVon',
                  width: 115,
                  align: 'right',
                  render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                },
                {
                  title: 'Hao hụt',
                  dataIndex: 'thanhTienHaoHut',
                  width: 125,
                  align: 'right',
                  render: (v) => (
                    <strong className="so-tien" style={{ color: '#DC2626' }}>
                      {dinhDangTienVnd(v)}
                    </strong>
                  ),
                },
              ]}
            />
          </div>
        )}
      </Modal>
    </div>
  );
};
