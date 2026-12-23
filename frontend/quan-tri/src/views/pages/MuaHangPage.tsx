import React, { useMemo, useState } from 'react';
import {
  AppstoreOutlined,
  CheckOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  DollarOutlined,
  EditOutlined,
  EyeOutlined,
  InboxOutlined,
  PlusOutlined,
  RollbackOutlined,
  SearchOutlined,
  SendOutlined,
  ShoppingCartOutlined,
} from '@ant-design/icons';
import { layNhanTrangThai, layNhanTrangThaiDonHang } from '@sieuthi/shared';
import {
  Button,
  Card,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import { Sparkles } from 'lucide-react';
import type { TomTatBoiCanhAi } from '@sieuthi/shared';
import type {
  DeXuatMuaHangQt,
  DonDatHangQt,
  NhaCungCapQt,
  PhieuNhanHangQt,
  PhieuTraHangQt,
} from '../../models/types';
import { dinhDangNgayGioVn, dinhDangNgayVn, dinhDangTienVnd } from '../../models/utils/dinhDang';
import { useAuthQuanTri } from '../../viewmodels/useAuthQuanTri';
import { useChuDeQuanTri } from '../../viewmodels/useChuDeQuanTri';
import { useDanhMucQueries, useMuaHangQueries } from '../../viewmodels/useQuanTriQueries';
import { DonDatHangModal, type DongDatHangForm } from '../components/DonDatHangModal';
import { ChipTrangThai, OAnhSanPham, ONguoiPhuTrach } from '../components/BentoTableCells';
import { ProductImage } from '../components/ProductImage';
import { NhanHangModal } from '../components/NhanHangModal';
import { NhapGiaNccModal } from '../components/NhapGiaNccModal';
import { TaoPhieuTraHangModal } from '../components/TaoPhieuTraHangModal';

const TRANG_THAI_NHAN_DUOC = new Set(['DA_GUI', 'THIEU', 'HONG', 'LOI']);
const TRANG_THAI_CAN_BO_SUNG = new Set(['THIEU', 'HONG', 'LOI']);

export const MuaHangPage: React.FC = () => {
  const { coQuyen } = useAuthQuanTri();
  const { laToi } = useChuDeQuanTri();
  const mauTabActive = laToi ? '#7ED957' : '#084824';
  const coMuaHang = coQuyen('mua_hang.ghi');
  const coNhanHang = coQuyen('nhan_hang.ghi');
  const coNhapGia = coQuyen('nhap_hang.nhap_gia');
  const coCongNo = coQuyen('bao_cao.tai_chinh');

  const [xemThungRacNcc, setXemThungRacNcc] = useState(false);
  const {
    nhaCungCap,
    deXuat,
    phanTichDeXuatAi,
    lichSu,
    donDatHang,
    phieuNhanHang,
    phieuTraHang,
    taoNcc,
    capNhatNcc,
    xoaMemNcc,
    khoiPhucNcc,
    xoaVinhVienNcc,
    ganHangHoaNcc,
    taoDonDatHang,
    capNhatDonDatHang,
    guiDonDatHang,
    huyDonDatHang,
    yeuCauBoSung,
    taoPhieuNhanHang,
    nhapGiaPhieuNhan,
    taoPhieuTraHang,
    xacNhanPhieuTraHang,
  } = useMuaHangQueries(xemThungRacNcc, {
    coQuyenMuaHang: coMuaHang,
    coQuyenCongNo: false,
    coQuyenNhanHang: coNhanHang,
  });
  const { hangHoa } = useDanhMucQueries();

  const [tuKhoa, setTuKhoa] = useState('');
  const [tabDangChon, setTabDangChon] = useState<string>('');
  const [locTrangThaiDon, setLocTrangThaiDon] = useState<string>('TAT_CA');
  const [locTrangThaiPhieuNhan, setLocTrangThaiPhieuNhan] = useState<string>('TAT_CA');
  const [phieuNhapGia, setPhieuNhapGia] = useState<PhieuNhanHangQt | null>(null);
  // Tùy chỉnh trực tiếp UOM & số lượng trên từng dòng Đề xuất trước khi tạo PO
  const [tuyChinhDeXuat, setTuyChinhDeXuat] = useState<
    Record<string, { uomId?: string; soLuongUom?: number }>
  >({});
  const [moTaNguonAi, setMoTaNguonAi] = useState<string | null>(null);
  const [tomTatBoiCanhAi, setTomTatBoiCanhAi] = useState<TomTatBoiCanhAi | null>(null);
  const [ghiChuBoiCanhAi, setGhiChuBoiCanhAi] = useState('');
  const [khuVucThoiTiet, setKhuVucThoiTiet] = useState('HA_NOI');

  // Modals NCC
  const [moNccModal, setMoNccModal] = useState(false);
  const [nccDangSua, setNccDangSua] = useState<NhaCungCapQt | null>(null);
  const [formNcc] = Form.useForm();

  // Modals Mua hàng (Đơn đặt hàng)
  const [moDonModal, setMoDonModal] = useState(false);
  const [donDangSua, setDonDangSua] = useState<DonDatHangQt | null>(null);
  const [dongKhoiTaoDon, setDongKhoiTaoDon] = useState<DongDatHangForm[] | undefined>(undefined);
  const [donChiTiet, setDonChiTiet] = useState<DonDatHangQt | null>(null);
  const [ketQuaGuiZalo, setKetQuaGuiZalo] = useState<{
    maDon: string;
    kenhGui: string;
    textTemplateZalo: string;
  } | null>(null);

  // Modals Nhận hàng, Bổ sung & Trả hàng
  const [moNhanModal, setMoNhanModal] = useState(false);
  const [donNhanMacDinh, setDonNhanMacDinh] = useState<DonDatHangQt | null>(null);
  const [donBoSung, setDonBoSung] = useState<DonDatHangQt | null>(null);
  const [ghiChuBoSung, setGhiChuBoSung] = useState('');
  const [moTaoPhieuTra, setMoTaoPhieuTra] = useState(false);
  const [phieuTraChiTiet, setPhieuTraChiTiet] = useState<PhieuTraHangQt | null>(null);

  // Modal gắn hàng hóa NCC (chỉ liên kết 2 chiều, không lưu giá cố định)
  const [nccGanHang, setNccGanHang] = useState<NhaCungCapQt | null>(null);
  const [dsHangNccIds, setDsHangNccIds] = useState<string[]>([]);
  const [hangNccThemId, setHangNccThemId] = useState<string | undefined>(undefined);

  const q = tuKhoa.trim().toLowerCase();

  const dsDon = useMemo(() => {
    const list = donDatHang.data || [];
    return list.filter((d) => {
      if (locTrangThaiDon !== 'TAT_CA' && d.trangThai !== locTrangThaiDon) return false;
      if (!q) return true;
      return (
        d.maDon.toLowerCase().includes(q) ||
        (d.ncc?.tenNcc || '').toLowerCase().includes(q)
      );
    });
  }, [donDatHang.data, locTrangThaiDon, q]);

  const soPhieuChoNhapGia = useMemo(
    () => (phieuNhanHang.data || []).filter((p) => p.trangThai === 'CHO_NHAP_GIA_NCC').length,
    [phieuNhanHang.data],
  );

  const dsPhieuNhan = useMemo(() => {
    const list = phieuNhanHang.data || [];
    return list.filter((p) => {
      if (locTrangThaiPhieuNhan !== 'TAT_CA' && p.trangThai !== locTrangThaiPhieuNhan) {
        return false;
      }
      if (!q) return true;
      return (
        p.maPhieu.toLowerCase().includes(q) ||
        (p.maDonDat || '').toLowerCase().includes(q) ||
        p.tenNcc.toLowerCase().includes(q)
      );
    });
  }, [phieuNhanHang.data, locTrangThaiPhieuNhan, q]);

  const dsPhieuTra = useMemo(() => {
    const list = phieuTraHang.data || [];
    if (!q) return list;
    return list.filter(
      (p) =>
        p.maPhieu.toLowerCase().includes(q) ||
        p.maPhieuNhan.toLowerCase().includes(q) ||
        p.tenNcc.toLowerCase().includes(q),
    );
  }, [phieuTraHang.data, q]);

  const dsDeXuat = useMemo(() => {
    const list = deXuat.data || [];
    if (!q) return list;
    return list.filter(
      (x) => x.maHang.toLowerCase().includes(q) || x.tenHang.toLowerCase().includes(q),
    );
  }, [deXuat.data, q]);

  const dsNcc = useMemo(() => {
    const list = nhaCungCap.data || [];
    if (!q) return list;
    return list.filter(
      (x) =>
        x.maNcc.toLowerCase().includes(q) ||
        x.tenNcc.toLowerCase().includes(q) ||
        (x.soDienThoai || '').includes(q),
    );
  }, [nhaCungCap.data, q]);

  const xuLyLuuNcc = async () => {
    const vals = await formNcc.validateFields();
    if (nccDangSua) {
      await capNhatNcc.mutateAsync({
        id: nccDangSua.id,
        body: {
          tenNcc: vals.tenNcc,
          soDienThoai: vals.soDienThoai,
          diaChi: vals.diaChi,
          dieuKhoanTt: vals.dieuKhoanTt,
        },
      });
    } else {
      await taoNcc.mutateAsync(vals);
    }
    formNcc.resetFields();
    setNccDangSua(null);
    setMoNccModal(false);
  };

  const xuLyLuuDonDat = async (payload: {
    id?: string;
    nccId: string;
    ghiChu?: string;
    guiNgay?: 'ZALO' | 'PDF';
    chiTietList: {
      hangHoaId: string;
      donViId?: string;
      slDat: number;
      slDeXuat?: number;
      daXemXet?: boolean;
    }[];
  }) => {
    let targetId = payload.id;
    if (targetId) {
      await capNhatDonDatHang.mutateAsync({
        id: targetId,
        body: {
          ghiChu: payload.ghiChu,
          chiTietList: payload.chiTietList,
        },
      });
    } else {
      const created = (await taoDonDatHang.mutateAsync({
        nccId: payload.nccId,
        ghiChu: payload.ghiChu,
        chiTietList: payload.chiTietList,
      })) as { id: string };
      targetId = created.id;
    }

    if (payload.guiNgay && targetId) {
      const res = await guiDonDatHang.mutateAsync({
        id: targetId,
        kenhGui: payload.guiNgay,
        xacNhanDaXemXet: true,
      });
      setKetQuaGuiZalo({
        maDon: res.maDon,
        kenhGui: res.kenhGui,
        textTemplateZalo: res.textTemplateZalo,
      });
    }
  };

  const moModalGanHangNcc = (ncc: NhaCungCapQt) => {
    setNccGanHang(ncc);
    setDsHangNccIds((ncc.hangHoaCungCap || []).map((h) => h.hangHoaId));
    setHangNccThemId(undefined);
  };

  const xuLyLuuHangNcc = async () => {
    if (!nccGanHang) return;
    await ganHangHoaNcc.mutateAsync({
      nccId: nccGanHang.id,
      hangHoaIds: dsHangNccIds,
    });
    setNccGanHang(null);
  };

  const tabItems = [
    {
      key: 'don-dat-hang',
      label: `Đơn đặt hàng (${dsDon.length})`,
      children: (
        <Table<DonDatHangQt>
            size="small"
            loading={donDatHang.isLoading}
            rowKey="id"
            dataSource={dsDon}
            pagination={{ pageSize: 10 }}
            columns={[
              { title: 'Mã đơn', dataIndex: 'maDon', width: 150 },
              {
                title: 'Ngày lập',
                dataIndex: 'ngayLap',
                width: 150,
                render: (v) => dinhDangNgayGioVn(v),
              },
              {
                title: 'Nhà cung cấp',
                render: (_, r) => r.ncc?.tenNcc || '—',
              },
              {
                title: 'Số sản phẩm',
                width: 105,
                align: 'center',
                render: (_, r) => r.chiTietList.length,
              },
              {
                title: 'Giá trị đã chốt',
                dataIndex: 'tongTien',
                align: 'right',
                render: (v) =>
                  Number(v ?? 0) > 0 ? (
                    <span className="so-tien">{dinhDangTienVnd(v)}</span>
                  ) : (
                    <Typography.Text type="secondary">Chờ báo giá</Typography.Text>
                  ),
              },
              {
                title: 'Kênh gửi',
                dataIndex: 'kenhGui',
                width: 90,
                render: (v) => v || '—',
              },
              {
                title: 'Trạng thái',
                dataIndex: 'trangThai',
                width: 135,
                render: (v) => <ChipTrangThai ma={v} dungBangDonHang />,
              },
              {
                title: 'Thao tác',
                width: 148,
                render: (_, r) => (
                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                    <Button
                      size="small"
                      block
                      icon={<EyeOutlined />}
                      onClick={() => setDonChiTiet(r)}
                    >
                      Chi tiết
                    </Button>
                    {coMuaHang && r.trangThai === 'NHAP' && (
                      <>
                        <Button
                          size="small"
                          block
                          icon={<EditOutlined />}
                          onClick={() => {
                            setDonDangSua(r);
                            setDongKhoiTaoDon(undefined);
                            setMoDonModal(true);
                          }}
                        >
                          Sửa
                        </Button>
                        <Button
                          size="small"
                          block
                          type="primary"
                          icon={<SendOutlined />}
                          onClick={async () => {
                            const res = await guiDonDatHang.mutateAsync({
                              id: r.id,
                              kenhGui: 'ZALO',
                              xacNhanDaXemXet: true,
                            });
                            setKetQuaGuiZalo({
                              maDon: res.maDon,
                              kenhGui: res.kenhGui,
                              textTemplateZalo: res.textTemplateZalo,
                            });
                          }}
                        >
                          Gửi NCC
                        </Button>
                        <Popconfirm
                          title="Hủy đơn đặt hàng này?"
                          onConfirm={() => huyDonDatHang.mutate(r.id)}
                        >
                          <Button size="small" block danger icon={<CloseCircleOutlined />}>
                            Hủy
                          </Button>
                        </Popconfirm>
                      </>
                    )}
                    {coNhanHang && TRANG_THAI_NHAN_DUOC.has(r.trangThai) && (() => {
                      const coTheNhan =
                        r.coTheNhanHang !== undefined
                          ? r.coTheNhanHang
                          : (r.phieuNhanHangs?.length ?? 0) === 0 || Boolean(r.choPhepNhanBoSung);
                      return (
                        <Tooltip
                          title={
                            coTheNhan
                              ? 'Nhận hàng & nhập kho FEFO'
                              : 'Đơn đã có phiếu nhận hàng. Bấm "Yêu cầu bổ sung" để nhận thêm.'
                          }
                        >
                          <Button
                            size="small"
                            block
                            type="primary"
                            icon={<InboxOutlined />}
                            disabled={!coTheNhan}
                            onClick={() => {
                              setDonNhanMacDinh(r);
                              setMoNhanModal(true);
                            }}
                          >
                            Nhận hàng
                          </Button>
                        </Tooltip>
                      );
                    })()}
                    {coNhanHang && TRANG_THAI_CAN_BO_SUNG.has(r.trangThai) && !r.choPhepNhanBoSung && (
                      <Button
                        size="small"
                        onClick={() => {
                          setDonBoSung(r);
                          setGhiChuBoSung('');
                        }}
                      >
                        Yêu cầu bổ sung
                      </Button>
                    )}
                  </Space>
                ),
              },
            ]}
          />
      ),
    },
    ...(coNhanHang
      ? [
          {
            key: 'phieu-nhan',
            label: (
              <Space size={5}>
                <span>Phiếu nhận hàng ({dsPhieuNhan.length})</span>
                {soPhieuChoNhapGia > 0 && (
                  <Tag color="gold" style={{ marginInlineEnd: 0, lineHeight: '18px' }}>
                    {soPhieuChoNhapGia} chờ giá
                  </Tag>
                )}
              </Space>
            ),
            children: (
              <Table<PhieuNhanHangQt>
                  size="small"
                  loading={phieuNhanHang.isLoading}
                  rowKey="id"
                  dataSource={dsPhieuNhan}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 1080 }}
                  columns={[
                    { title: 'Mã phiếu', dataIndex: 'maPhieu', width: 155 },
                    {
                      title: 'Ngày nhận',
                      dataIndex: 'ngayNhan',
                      width: 145,
                      render: (v) => dinhDangNgayGioVn(v),
                    },
                    {
                      title: 'Đơn đặt',
                      dataIndex: 'maDonDat',
                      width: 145,
                      render: (v) => v || 'Nhận trực tiếp',
                    },
                    { title: 'Nhà cung cấp', dataIndex: 'tenNcc' },
                    {
                      title: 'Người nhận',
                      dataIndex: 'nguoiNhan',
                      width: 165,
                      render: (v) => <ONguoiPhuTrach ten={v} />,
                    },
                    {
                      title: 'Kết quả kiểm',
                      dataIndex: 'ketQua',
                      width: 125,
                      render: (v) => <ChipTrangThai ma={v} dungBangDonHang />,
                    },
                    {
                      title: 'Trạng thái quy trình',
                      dataIndex: 'trangThai',
                      width: 175,
                      render: (v: string) => {
                        const maHienThi = v === 'HOAN_TAT' ? 'HOAN_TAT' : 'CHO_NHAP_GIA_NCC';
                        return <ChipTrangThai ma={maHienThi} />;
                      },
                    },
                    ...(coNhapGia || coCongNo
                      ? [
                          {
                            title: 'Tiền hàng đạt',
                            dataIndex: 'tongTienNhap',
                            align: 'right' as const,
                            width: 135,
                            render: (v: number, r: PhieuNhanHangQt) =>
                              r.trangThai === 'HOAN_TAT' ? (
                                <strong className="so-tien" style={{ color: 'var(--ds-accent)' }}>
                                  {dinhDangTienVnd(v)}
                                </strong>
                              ) : (
                                <Typography.Text type="secondary">Chưa chốt giá</Typography.Text>
                              ),
                          },
                        ]
                      : []),
                    {
                      title: 'Thao tác',
                      width: 140,
                      render: (_, r) => {
                        if (r.trangThai !== 'HOAN_TAT') {
                          return coNhapGia ? (
                            <Button
                              size="small"
                              block
                              type="primary"
                              icon={<DollarOutlined />}
                              onClick={() => setPhieuNhapGia(r)}
                            >
                              Nhập giá NCC
                            </Button>
                          ) : (
                            <Tag color="gold">Chờ Quản lý nhập giá</Tag>
                          );
                        }
                        return (
                          <Space direction="vertical" size={4} style={{ width: '100%' }}>
                            <Tag color="green" icon={<CheckOutlined />} style={{ margin: 0, textAlign: 'center' }}>
                              Đã chốt giá
                            </Tag>
                            {coNhapGia && (
                              <Button
                                size="small"
                                block
                                icon={<EditOutlined />}
                                onClick={() => setPhieuNhapGia(r)}
                              >
                                Sửa giá
                              </Button>
                            )}
                          </Space>
                        );
                      },
                    },
                  ]}
                />
            ),
          },
        ]
      : []),
    ...(coMuaHang
      ? [
          {
            key: 'phieu-tra',
            label: `Phiếu trả hàng NCC (${dsPhieuTra.length})`,
            children: (
              <Table<PhieuTraHangQt>
                  size="small"
                  loading={phieuTraHang.isLoading}
                  rowKey="id"
                  dataSource={dsPhieuTra}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Mã phiếu trả', dataIndex: 'maPhieu', width: 155 },
                    {
                      title: 'Ngày trả',
                      dataIndex: 'ngayTra',
                      width: 150,
                      render: (v) => dinhDangNgayGioVn(v),
                    },
                    { title: 'Phiếu nhận gốc', dataIndex: 'maPhieuNhan', width: 155 },
                    { title: 'Nhà cung cấp', dataIndex: 'tenNcc' },
                    {
                      title: 'Số sản phẩm',
                      width: 105,
                      align: 'center',
                      render: (_, r) => r.chiTietList?.length ?? 0,
                    },
                    { title: 'Lý do', dataIndex: 'lyDo', render: (v) => v || '—' },
                    {
                      title: 'Giảm công nợ',
                      dataIndex: 'tongTienGiamNo',
                      align: 'right',
                      width: 130,
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'trangThai',
                      width: 130,
                      render: (v) => <ChipTrangThai ma={v} />,
                    },
                    {
                      title: 'Thao tác',
                      width: 130,
                      render: (_, r) => (
                        <Space direction="vertical" size={4} style={{ width: '100%' }}>
                          <Button
                            size="small"
                            block
                            icon={<EyeOutlined />}
                            onClick={() => setPhieuTraChiTiet(r)}
                          >
                            Chi tiết
                          </Button>
                          {r.trangThai === 'CHO_DUYET' && (
                            <Button
                              size="small"
                              block
                              type="primary"
                              icon={<CheckOutlined />}
                              onClick={() => xacNhanPhieuTraHang.mutate(r.id)}
                            >
                              Xác nhận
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
            key: 'de-xuat',
            label: `Đề xuất đặt hàng (${dsDeXuat.length})`,
            children: (
              <div>
                {/* Thanh bối cảnh bên ngoài cho AI Agent (Thời tiết thực tế + Tin tức thị trường + Ghi chú tình huống) */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    padding: '10px 12px',
                    marginBottom: 12,
                    borderRadius: 12,
                    background: 'var(--ds-surface-subtle, #F8FAFC)',
                    border: '1px solid var(--ds-border, #E5E7EB)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <Select
                      size="small"
                      style={{ width: 145 }}
                      value={khuVucThoiTiet}
                      onChange={setKhuVucThoiTiet}
                      options={[
                        { value: 'HA_NOI', label: 'KV: Hà Nội' },
                        { value: 'TP_HCM', label: 'KV: TP.HCM' },
                        { value: 'DA_NANG', label: 'KV: Đà Nẵng' },
                        { value: 'HAI_PHONG', label: 'KV: Hải Phòng' },
                        { value: 'CAN_THO', label: 'KV: Cần Thơ' },
                      ]}
                    />
                    <Input
                      size="small"
                      allowClear
                      style={{ flex: 1, minWidth: 260 }}
                      placeholder="Nhập tình huống bên ngoài cho AI (vd: 'Mì Hảo Hảo bị phốt chất lượng', '3 ngày tới bão lớn', 'Cuối tuần lễ đông khách')..."
                      value={ghiChuBoiCanhAi}
                      onChange={(e) => setGhiChuBoiCanhAi(e.target.value)}
                    />
                    <Space size={4} wrap>
                      {[
                        'Bão / mưa lớn 3 ngày tới',
                        'Nắng nóng cao điểm',
                        'Cuối tuần / Lễ đông khách',
                      ].map((mau) => (
                        <Tag
                          key={mau}
                          style={{ cursor: 'pointer', marginInlineEnd: 0, fontSize: 11.5 }}
                          onClick={() =>
                            setGhiChuBoiCanhAi((prev) => {
                              const cur = prev.trim();
                              if (!cur) return mau;
                              if (cur.toLowerCase().includes(mau.toLowerCase())) return cur;
                              return `${cur}; ${mau}`;
                            })
                          }
                        >
                          + {mau}
                        </Tag>
                      ))}
                    </Space>
                  </div>

                  {tomTatBoiCanhAi && (
                    <div
                      style={{
                        fontSize: 12,
                        lineHeight: 1.5,
                        color: 'var(--ds-text-secondary)',
                        borderTop: '1px dashed var(--ds-border, #E5E7EB)',
                        paddingTop: 6,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 3,
                      }}
                    >
                      {tomTatBoiCanhAi.nhanDinhTongQuan && (
                        <div style={{ color: 'var(--ds-text-primary)', fontWeight: 600 }}>
                          Nhận định AI: {tomTatBoiCanhAi.nhanDinhTongQuan}
                        </div>
                      )}
                      {tomTatBoiCanhAi.thoiTiet && (
                        <div>
                          Thời tiết ({tomTatBoiCanhAi.khuVuc}): {tomTatBoiCanhAi.thoiTiet}
                          {tomTatBoiCanhAi.nguonThoiTiet ? (
                            <>
                              {' '}
                              <a
                                href={tomTatBoiCanhAi.nguonThoiTiet}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ color: '#0D6E4F', textDecoration: 'underline' }}
                              >
                                (Nguồn Open-Meteo ↗)
                              </a>
                            </>
                          ) : null}
                        </div>
                      )}
                      {tomTatBoiCanhAi.tinTucChiTiet && tomTatBoiCanhAi.tinTucChiTiet.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                          <div style={{ fontWeight: 500 }}>
                            Tin tức nhãn hàng &amp; ngành hàng đã quét trong 30 ngày gần nhất ({tomTatBoiCanhAi.tinTucChiTiet.length} bài — bấm để mở bài gốc):
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 3,
                              maxHeight: 155,
                              overflowY: 'auto',
                              paddingRight: 4,
                            }}
                          >
                            {tomTatBoiCanhAi.tinTucChiTiet.slice(0, 12).map((tin, idx) => {
                              const laTinNganh = tin.thuongHieu?.startsWith('Ngành:');
                              return (
                                <div
                                  key={`${tin.lienKet}-${idx}`}
                                  style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}
                                >
                                  {tin.thuongHieu ? (
                                    <Tag
                                      color={laTinNganh ? 'green' : 'orange'}
                                      style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '16px' }}
                                    >
                                      {tin.thuongHieu}
                                    </Tag>
                                  ) : null}
                                  <a
                                    href={tin.lienKet}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{ color: '#0D6E4F', textDecoration: 'underline' }}
                                  >
                                    {tin.tieuDe} ↗
                                  </a>
                                  {tin.ngayDang ? (
                                    <span style={{ fontSize: 11, opacity: 0.8 }}>
                                      ({dinhDangNgayVn(tin.ngayDang)})
                                    </span>
                                  ) : null}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : tomTatBoiCanhAi.tinTucNoiBat && tomTatBoiCanhAi.tinTucNoiBat.length > 0 ? (
                        <div>
                          Tin tức thị trường đã quét: {tomTatBoiCanhAi.tinTucNoiBat.slice(0, 3).join(' · ')}
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>

                <Table<DeXuatMuaHangQt>
                size="small"
                loading={deXuat.isLoading || phanTichDeXuatAi.isPending}
                rowKey="hangHoaId"
                dataSource={dsDeXuat}
                pagination={{ pageSize: 10 }}
                scroll={{ x: 980 }}
                columns={[
                  {
                    title: 'Sản phẩm',
                    dataIndex: 'tenHang',
                    width: 240,
                    render: (_, r) => {
                      const tagUuTien =
                        r.mucDoUuTien === 'KHAN_CAP'
                          ? { mau: 'red', nhan: 'Khẩn cấp' }
                          : r.mucDoUuTien === 'THEO_DOI'
                            ? { mau: 'blue', nhan: 'Theo dõi' }
                            : { mau: 'orange', nhan: 'Nên nhập' };
                      return (
                        <div>
                          <OAnhSanPham
                            ten={r.tenHang}
                            ma={r.maHang}
                            anhUrl={r.hinhAnh}
                            hinhAnhMacDinhNhom={r.hinhAnhMacDinhNhom}
                            maNhom={r.maNhom}
                            tenNhom={r.tenNhom}
                            phuDe={`${r.maHang} · ĐVT cơ sở: ${r.donViCoSo}`}
                          />
                          <div style={{ marginTop: 4 }}>
                            <Tag color={tagUuTien.mau} style={{ fontSize: 11, lineHeight: '18px' }}>
                              {tagUuTien.nhan}
                            </Tag>
                            {r.soLuongCanDate > 0 && (
                              <Tag color="volcano" style={{ fontSize: 11, lineHeight: '18px' }}>
                                {r.soLuongCanDate} cận hạn
                              </Tag>
                            )}
                            {r.soNgayDuTruHieuLuc != null &&
                              r.soNgayDuTruHieuLuc < r.soNgayDuTru &&
                              r.vongDoiHsdNgay != null && (
                                <Tag color="gold" style={{ fontSize: 11, lineHeight: '18px' }}>
                                  Hạn ngắn ~{r.vongDoiHsdNgay}N
                                </Tag>
                              )}
                          </div>
                        </div>
                      );
                    },
                  },
                  {
                    title: 'Tồn / Tối thiểu',
                    width: 145,
                    render: (_, r) => (
                      <div>
                        <div>
                          <strong
                            className="so-tien"
                            style={{ color: r.tonHienTai <= 0 ? '#DC2626' : undefined }}
                          >
                            {Number(r.tonHienTai).toLocaleString('vi-VN')}
                          </strong>
                          <Typography.Text type="secondary">
                            {' '}
                            / {Number(r.tonToiThieu).toLocaleString('vi-VN')} {r.donViCoSo}
                          </Typography.Text>
                        </div>
                        {r.soLuongRuiRoHetHan != null && r.soLuongRuiRoHetHan > 0 && (
                          <div style={{ fontSize: 11.5, color: '#DC2626', marginTop: 2 }}>
                            Bán kịp: {Number(r.tonKhaDungBanKip ?? 0).toLocaleString('vi-VN')} · Rủi ro HSD:{' '}
                            {Number(r.soLuongRuiRoHetHan).toLocaleString('vi-VN')}
                          </div>
                        )}
                        {r.dangDatChuaNhan > 0 && (
                          <Tag color="cyan" style={{ marginTop: 4, fontSize: 11 }}>
                            +{r.dangDatChuaNhan} đang về (PO)
                          </Tag>
                        )}
                      </div>
                    ),
                  },
                  {
                    title: 'Sức bán TB/ngày',
                    width: 145,
                    render: (_, r) => {
                      const ngayCon =
                        r.soNgayTonConLai !== null
                          ? r.soNgayTonConLai < 1
                            ? 'Còn < 1 ngày'
                            : `Còn ~${r.soNgayTonConLai} ngày`
                          : 'Chưa có bán 14N';
                      return (
                        <div>
                          <div style={{ fontWeight: 600 }}>
                            {Number(r.tocDoBanNgay).toLocaleString('vi-VN', {
                              maximumFractionDigits: 1,
                            })}{' '}
                            {r.donViCoSo}/ngày
                          </div>
                          <Typography.Text
                            type={
                              r.soNgayTonConLai !== null && r.soNgayTonConLai <= 2
                                ? 'danger'
                                : 'secondary'
                            }
                            style={{ fontSize: 11.5 }}
                          >
                            {ngayCon}
                            {r.xuHuongBan === 'TANG' ? ' · Đang tăng' : ''}
                          </Typography.Text>
                        </div>
                      );
                    },
                  },
                  {
                    title: 'Đề xuất nhập (Theo UOM)',
                    width: 225,
                    render: (_, r) => {
                      const tc = tuyChinhDeXuat[r.hangHoaId];
                      const uomIdChon = tc?.uomId ?? r.uomDeXuatId;
                      const uomObj =
                        r.danhSachUom.find((u) => u.id === uomIdChon) ??
                        r.danhSachUom[0];
                      const heSo = uomObj?.heSoQuyDoi ?? r.heSoQuyDoiUom ?? 1;
                      const tenUom = uomObj?.tenDv ?? r.uomDeXuat ?? r.donViCoSo;
                      const slUom = tc?.soLuongUom ?? r.soLuongUomDeXuat ?? 1;
                      const slCoSo = Number((slUom * heSo).toFixed(3));

                      return (
                        <div>
                          <Space size={6}>
                            <InputNumber
                              size="small"
                              min={0}
                              step={1}
                              precision={0}
                              style={{ width: 64 }}
                              value={slUom}
                              onChange={(val) => {
                                const soMoi = Math.max(0, Math.round(Number(val ?? 0)));
                                setTuyChinhDeXuat((prev) => ({
                                  ...prev,
                                  [r.hangHoaId]: { ...prev[r.hangHoaId], soLuongUom: soMoi },
                                }));
                              }}
                            />
                            {r.danhSachUom.length > 1 ? (
                              <Select
                                size="small"
                                style={{ width: 126 }}
                                value={uomIdChon}
                                onChange={(val) =>
                                  setTuyChinhDeXuat((prev) => ({
                                    ...prev,
                                    [r.hangHoaId]: { ...prev[r.hangHoaId], uomId: val },
                                  }))
                                }
                                options={r.danhSachUom.map((u) => ({
                                  value: u.id,
                                  label:
                                    u.heSoQuyDoi > 1
                                      ? `${u.tenDv} (${u.heSoQuyDoi})`
                                      : u.tenDv,
                                }))}
                              />
                            ) : (
                              <strong style={{ color: mauTabActive }}>{tenUom}</strong>
                            )}
                          </Space>
                          <div style={{ fontSize: 11.5, color: 'var(--ds-text-secondary)', marginTop: 3 }}>
                            = <strong className="so-tien">{slCoSo.toLocaleString('vi-VN')}</strong>{' '}
                            {r.donViCoSo}
                          </div>
                        </div>
                      );
                    },
                  },
                  {
                    title: 'Gợi ý từ AI Agent',
                    dataIndex: 'lyDoDeXuat',
                    render: (lyDo: string, r) => {
                      const tagHanhDong =
                        r.hanhDongDeXuat === 'TAM_NGUNG'
                          ? { mau: 'red', nhan: 'Tạm ngưng nhập' }
                          : r.hanhDongDeXuat === 'GIAM_NHAP'
                            ? { mau: 'orange', nhan: 'Giảm nhập' }
                            : r.hanhDongDeXuat === 'TANG_DU_TRU'
                              ? { mau: 'blue', nhan: 'Tăng dự trữ' }
                              : r.hanhDongDeXuat === 'GIU_NGUYEN'
                                ? { mau: 'default', nhan: 'Nhập chuẩn FEFO' }
                                : null;
                      return (
                        <Tooltip title={lyDo} placement="topLeft">
                          <div style={{ fontSize: 12, lineHeight: 1.45, maxWidth: 270 }}>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 3 }}>
                              {r.nguonDeXuat === 'AI_AGENT' && (
                                <Tag color="green" style={{ fontSize: 10.5, lineHeight: '16px', marginInlineEnd: 0 }}>
                                  AI Agent
                                </Tag>
                              )}
                              {tagHanhDong && (
                                <Tag color={tagHanhDong.mau} style={{ fontSize: 10.5, lineHeight: '16px', marginInlineEnd: 0 }}>
                                  {tagHanhDong.nhan}
                                </Tag>
                              )}
                            </div>
                            {r.yeuToBenNgoai && (
                              <div style={{ fontSize: 11, color: '#B45309', fontWeight: 500, marginBottom: 2 }}>
                                Yếu tố ngoài: {r.yeuToBenNgoai}
                              </div>
                            )}
                            <div
                              style={{
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                              }}
                            >
                              {lyDo || 'Đề xuất theo tốc độ bán & định mức tồn kho.'}
                            </div>
                          </div>
                        </Tooltip>
                      );
                    },
                  },
                  {
                    title: 'Thao tác',
                    width: 104,
                    render: (_, r) => {
                      const slChon = tuyChinhDeXuat[r.hangHoaId]?.soLuongUom ?? r.soLuongUomDeXuat;
                      return (
                        <Button
                          size="small"
                          type="primary"
                          ghost
                          disabled={slChon <= 0}
                          icon={<ShoppingCartOutlined />}
                          onClick={() => moTaoDonTuMotDeXuat(r)}
                        >
                          Tạo PO
                        </Button>
                      );
                    },
                  },
                ]}
              />
              </div>
            ),
          },
        ]
      : []),
    {
      key: 'ncc',
      label: `Nhà cung cấp (${dsNcc.length})`,
      children: (
        <Table<NhaCungCapQt>
            size="small"
            rowKey="id"
            loading={nhaCungCap.isLoading}
            dataSource={dsNcc}
            pagination={{ pageSize: 10 }}
            expandable={{
              expandedRowRender: (ncc) => {
                const dsSp = ncc.hangHoaCungCap || [];
                if (dsSp.length === 0) {
                  return (
                    <Typography.Text type="secondary">
                      Chưa gắn mặt hàng nào cho nhà cung cấp này. Nhấn &quot;Hàng cung ứng&quot; để gắn mặt hàng.
                    </Typography.Text>
                  );
                }
                return (
                  <Table
                    size="small"
                    rowKey="hangHoaId"
                    pagination={false}
                    dataSource={dsSp}
                    columns={[
                      { title: 'Mã hàng', dataIndex: 'maHang', width: 140 },
                      {
                        title: 'Tên mặt hàng',
                        dataIndex: 'tenHang',
                        render: (v: string, sp: { hinhAnh?: string | null; hinhAnhMacDinhNhom?: string | null; maNhom?: string | null; tenNhom?: string | null }) => (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <ProductImage
                              tenSanPham={v}
                              hinhAnh={sp.hinhAnh}
                              hinhAnhMacDinhNhom={sp.hinhAnhMacDinhNhom}
                              maNhom={sp.maNhom}
                              tenNhom={sp.tenNhom}
                              kichThuoc={32}
                              boGoc={8}
                            />
                            <span>{v}</span>
                          </div>
                        ),
                      },
                      { title: 'ĐVT cơ sở', dataIndex: 'donViCoSo', width: 120 },
                    ]}
                  />
                );
              },
            }}
            columns={[
              { title: 'Mã NCC', dataIndex: 'maNcc', width: 110 },
              { title: 'Tên NCC', dataIndex: 'tenNcc' },
              { title: 'SĐT', dataIndex: 'soDienThoai', width: 130, render: (v) => v || '—' },
              { title: 'Địa chỉ', dataIndex: 'diaChi', render: (v) => v || '—' },
              ...(xemThungRacNcc
                ? [
                    {
                      title: 'Đã xóa lúc',
                      dataIndex: 'daXoaLuc',
                      width: 145,
                      render: (v: string | null) => (v ? dinhDangNgayGioVn(v) : '—'),
                    },
                  ]
                : []),
              ...(coMuaHang || coCongNo
                ? [
                    {
                      title: 'Thao tác',
                      width: 158,
                      render: (_: unknown, r: NhaCungCapQt) =>
                        xemThungRacNcc ? (
                          <Space direction="vertical" size={4} style={{ width: '100%' }}>
                            <Button
                              size="small"
                              block
                              type="primary"
                              icon={<RollbackOutlined />}
                              onClick={() => khoiPhucNcc.mutate(r.id)}
                            >
                              Khôi phục
                            </Button>
                            <Popconfirm
                              title="Xóa vĩnh viễn nhà cung cấp này?"
                              description="Nhà cung cấp sẽ bị xóa khỏi danh mục quản lý và không thể khôi phục. Dữ liệu phiếu nhập/công nợ/báo cáo cũ vẫn được giữ nguyên."
                              okText="Xóa vĩnh viễn"
                              cancelText="Hủy"
                              okButtonProps={{ danger: true }}
                              onConfirm={() => xoaVinhVienNcc.mutate(r.id)}
                            >
                              <Button size="small" block danger icon={<DeleteOutlined />}>
                                Xóa vĩnh viễn
                              </Button>
                            </Popconfirm>
                          </Space>
                        ) : (
                          <Space direction="vertical" size={4} style={{ width: '100%' }}>
                            {coMuaHang && (
                              <Button
                                size="small"
                                block
                                icon={<AppstoreOutlined />}
                                onClick={() => moModalGanHangNcc(r)}
                              >
                                Hàng cung ứng ({r.hangHoaCungCap?.length ?? 0})
                              </Button>
                            )}
                            {coMuaHang && (
                              <Button
                                size="small"
                                block
                                icon={<EditOutlined />}
                                onClick={() => {
                                  setNccDangSua(r);
                                  formNcc.setFieldsValue(r);
                                  setMoNccModal(true);
                                }}
                              >
                                Sửa
                              </Button>
                            )}
                            {coMuaHang && (
                              <Popconfirm
                                title="Chuyển nhà cung cấp vào Thùng rác?"
                                onConfirm={() => xoaMemNcc.mutate(r.id)}
                              >
                                <Button size="small" block danger icon={<DeleteOutlined />}>
                                  Xóa
                                </Button>
                              </Popconfirm>
                            )}
                          </Space>
                        ),
                    },
                  ]
                : []),
            ]}
          />
      ),
    },
    ...(coMuaHang
      ? [
          {
            key: 'lich-su-nhap',
            label: `Lịch sử nhập hàng (${(lichSu.data || []).length})`,
            children: (
              <Table
                size="small"
                loading={lichSu.isLoading}
                rowKey={(r, i) => String(r.id || i)}
                dataSource={lichSu.data || []}
                pagination={{ pageSize: 10 }}
                columns={[
                  { title: 'Mã phiếu nhận', dataIndex: 'maPhieuNhan', width: 150 },
                  { title: 'Ngày nhận', dataIndex: 'ngayNhan', width: 160, render: (v) => dinhDangNgayGioVn(String(v || '')) },
                  {
                    title: 'Nhà cung cấp',
                    key: 'ncc',
                    render: (_, r) => {
                      const n = (r.ncc || {}) as Record<string, unknown>;
                      return String(n.tenNcc || n.ten_ncc || '—');
                    },
                  },
                  {
                    title: 'Hàng hóa',
                    key: 'hh',
                    render: (_, r) => {
                      const h = (r.hangHoa || {}) as Record<string, unknown>;
                      const ten = String(h.tenHang || h.ten_hang || '—');
                      const ma = String(h.maHang || h.ma_hang || '');
                      return (
                        <OAnhSanPham
                          ten={ten}
                          ma={ma}
                          anhUrl={
                            (h.hinhAnh ?? h.hinh_anh) != null
                              ? String(h.hinhAnh ?? h.hinh_anh)
                              : null
                          }
                          hinhAnhMacDinhNhom={
                            h.hinhAnhMacDinhNhom != null ? String(h.hinhAnhMacDinhNhom) : null
                          }
                          maNhom={h.maNhom != null ? String(h.maNhom) : null}
                          tenNhom={h.tenNhom != null ? String(h.tenNhom) : null}
                          phuDe={ma || undefined}
                        />
                      );
                    },
                  },
                  {
                    title: 'Đơn vị',
                    key: 'donVi',
                    width: 85,
                    render: (_, r) => {
                      const h = (r.hangHoa || {}) as Record<string, unknown>;
                      return String(h.donViCoSo || h.don_vi_co_so || '—');
                    },
                  },
                  {
                    title: 'SL nhập',
                    key: 'slThucNhan',
                    align: 'right',
                    render: (_, r) => Number(r.slThucNhan ?? r.soLuongNhap ?? 0),
                  },
                  {
                    title: 'Giá nhập',
                    dataIndex: 'giaNhap',
                    align: 'right',
                    render: (v) => <span className="so-tien">{dinhDangTienVnd(Number(v ?? 0))}</span>,
                  },
                ]}
              />
            ),
          },
        ]
      : []),
  ];

  // Sắp xếp đúng dòng chảy quy trình nhập hàng (6 tab chuẩn, bỏ tab Công nợ NCC thừa):
  // 1. Đề xuất đặt hàng -> 2. Đơn đặt hàng -> 3. Phiếu nhận hàng -> 4. Phiếu trả hàng NCC -> 5. Lịch sử nhập hàng -> 6. Nhà cung cấp
  const THU_TU_TAB: Record<string, number> = {
    'de-xuat': 1,
    'don-dat-hang': 2,
    'phieu-nhan': 3,
    'phieu-tra': 4,
    'lich-su-nhap': 5,
    ncc: 6,
  };
  const tabItemsSapXep = [...tabItems].sort(
    (a, b) => (THU_TU_TAB[a.key] ?? 99) - (THU_TU_TAB[b.key] ?? 99),
  );
  const keyTabHienTai =
    tabItemsSapXep.find((t) => t.key === tabDangChon)?.key ??
    tabItemsSapXep[0]?.key ??
    'de-xuat';
  const noiDungTabHienTai =
    tabItemsSapXep.find((t) => t.key === keyTabHienTai)?.children ?? null;

  const chuyenDeXuatSangDongForm = (x: DeXuatMuaHangQt, idx: number): DongDatHangForm => {
    const tc = tuyChinhDeXuat[x.hangHoaId];
    const uomIdChon = tc?.uomId ?? x.uomDeXuatId;
    const uomObj = x.danhSachUom.find((u) => u.id === uomIdChon);
    const heSoQuyDoi = uomObj?.heSoQuyDoi ?? x.heSoQuyDoiUom ?? 1;
    const slUom = tc?.soLuongUom ?? x.soLuongUomDeXuat ?? 1;
    const slCoSo = Number((slUom * heSoQuyDoi).toFixed(3));
    return {
      key: `${x.hangHoaId}-${idx}`,
      hangHoaId: x.hangHoaId,
      donViId: uomIdChon,
      heSoQuyDoi,
      maHang: x.maHang,
      tenHang: x.tenHang,
      donViCoSo: x.donViCoSo,
      slDeXuat: slCoSo,
      slDat: slUom,
      daXemXet: true,
    };
  };

  const moTaoDonTuMotDeXuat = (item: DeXuatMuaHangQt) => {
    setDonDangSua(null);
    setDongKhoiTaoDon([chuyenDeXuatSangDongForm(item, 0)]);
    setMoDonModal(true);
  };

  const moTaoDonTuDeXuat = () => {
    const dsCanDat = dsDeXuat.filter((x) => {
      const tc = tuyChinhDeXuat[x.hangHoaId];
      const slUom = tc?.soLuongUom ?? x.soLuongUomDeXuat;
      return slUom > 0;
    });
    if (dsCanDat.length === 0) {
      message.info('Không có sản phẩm nào có số lượng đề xuất > 0 để tạo đơn.');
      return;
    }
    setDonDangSua(null);
    setDongKhoiTaoDon(dsCanDat.map((x, idx) => chuyenDeXuatSangDongForm(x, idx)));
    setMoDonModal(true);
  };

  return (
    <div>
      <Card className="qt-bento-table-card" bordered={false}>
        {/* Thanh Underline Tab chuẩn hệ thống (giống Danh mục & Ca & Hóa đơn) — hiển thị trọn 6 tab trên 1 hàng */}
        <div
          role="tablist"
          aria-label="Quy trình mua hàng và nhập kho"
          style={{
            display: 'flex',
            flexWrap: 'nowrap',
            alignItems: 'center',
            gap: 4,
            overflowX: 'auto',
            borderBottom: '1px solid var(--ds-border, #E5E7EB)',
            marginBottom: 14,
            scrollbarWidth: 'none',
          }}
        >
          {tabItemsSapXep.map((item) => {
            const active = item.key === keyTabHienTai;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTabDangChon(item.key)}
                style={{
                  border: 'none',
                  borderBottom: active ? `2.5px solid ${mauTabActive}` : '2.5px solid transparent',
                  background: 'transparent',
                  cursor: 'pointer',
                  padding: '9px 11px',
                  marginBottom: -1,
                  fontSize: 13,
                  fontWeight: active ? 700 : 500,
                  lineHeight: 1.35,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  transition: 'color 150ms ease, border-color 150ms ease',
                  color: active ? mauTabActive : 'var(--ds-text-secondary, #64748B)',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* 1 thanh công cụ cố định chiều cao (chống nhảy giật mép trên bảng khi chuyển tab) */}
        <div
          className="qt-filter-bar"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'nowrap',
            gap: 10,
            minHeight: 42,
            marginBottom: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Tìm mã đơn, phiếu, hàng hóa, NCC..."
              style={{ width: 255, maxWidth: '100%', flexShrink: 0 }}
              value={tuKhoa}
              onChange={(e) => setTuKhoa(e.target.value)}
            />

            {keyTabHienTai === 'don-dat-hang' && (
              <Select
                style={{ width: 185 }}
                value={locTrangThaiDon}
                onChange={(v) => setLocTrangThaiDon(v)}
                options={[
                  { value: 'TAT_CA', label: 'Tất cả trạng thái' },
                  { value: 'NHAP', label: 'Bản nháp' },
                  { value: 'DA_GUI', label: 'Đã gửi NCC' },
                  { value: 'THIEU', label: 'Nhận thiếu' },
                  { value: 'HONG', label: 'Có hàng hỏng' },
                  { value: 'LOI', label: 'Có hàng lỗi' },
                  { value: 'DU', label: 'Nhận đủ' },
                  { value: 'DA_HUY', label: 'Đã hủy' },
                ]}
              />
            )}

            {keyTabHienTai === 'phieu-nhan' && (
              <Segmented
                value={locTrangThaiPhieuNhan}
                onChange={(v) => setLocTrangThaiPhieuNhan(String(v))}
                options={[
                  { label: `Tất cả (${(phieuNhanHang.data || []).length})`, value: 'TAT_CA' },
                  { label: `Chờ nhập giá (${soPhieuChoNhapGia})`, value: 'CHO_NHAP_GIA_NCC' },
                  { label: 'Hoàn tất', value: 'HOAN_TAT' },
                ]}
              />
            )}

            {keyTabHienTai === 'ncc' && (
              <Segmented
                value={xemThungRacNcc ? 'thung-rac' : 'dang-dung'}
                onChange={(val) => setXemThungRacNcc(val === 'thung-rac')}
                options={[
                  { label: 'Đang sử dụng', value: 'dang-dung' },
                  { label: 'Thùng rác', value: 'thung-rac' },
                ]}
              />
            )}

            {keyTabHienTai === 'de-xuat' && (
              <Typography.Text type="secondary" ellipsis style={{ fontSize: 12.5 }}>
                {moTaNguonAi || 'Đề xuất theo tốc độ bán 14 ngày, hàng đang về từ PO & quy đổi UOM nhập.'}
              </Typography.Text>
            )}

            {keyTabHienTai === 'phieu-tra' && (
              <Typography.Text type="secondary" ellipsis style={{ fontSize: 12.5 }}>
                Lập phiếu trả hàng từ phiếu nhận trước đó và trừ tồn kho lô tương ứng.
              </Typography.Text>
            )}
          </div>

          <Space size={8} style={{ flexShrink: 0 }}>
            {keyTabHienTai === 'de-xuat' && coMuaHang && (
              <>
                <Button
                  icon={<Sparkles size={14} style={{ verticalAlign: 'middle' }} />}
                  loading={phanTichDeXuatAi.isPending}
                  onClick={async () => {
                    const res = await phanTichDeXuatAi.mutateAsync({
                      soNgayDuTru: 7,
                      ghiChuQuanLy: ghiChuBoiCanhAi,
                      khuVuc: khuVucThoiTiet,
                      batTraCuuBenNgoai: true,
                    });
                    setMoTaNguonAi(res.moTaNguon);
                    setTomTatBoiCanhAi(res.tomTatBoiCanh ?? null);
                    setTuyChinhDeXuat({});
                  }}
                >
                  Phân tích đề xuất bằng AI
                </Button>
                <Button
                  type="primary"
                  icon={<ShoppingCartOutlined />}
                  disabled={dsDeXuat.length === 0}
                  onClick={moTaoDonTuDeXuat}
                >
                  Tạo đơn từ đề xuất
                </Button>
              </>
            )}

            {keyTabHienTai === 'don-dat-hang' && coMuaHang && (
              <Button
                type="primary"
                icon={<ShoppingCartOutlined />}
                onClick={() => {
                  setDonDangSua(null);
                  setDongKhoiTaoDon(undefined);
                  setMoDonModal(true);
                }}
              >
                + Mua hàng
              </Button>
            )}

            {(keyTabHienTai === 'phieu-nhan' || keyTabHienTai === 'lich-su-nhap') && coNhanHang && (
              <Button
                type={keyTabHienTai === 'phieu-nhan' ? 'primary' : 'default'}
                icon={<InboxOutlined />}
                onClick={() => {
                  setDonNhanMacDinh(null);
                  setMoNhanModal(true);
                }}
              >
                Nhận hàng
              </Button>
            )}

            {keyTabHienTai === 'phieu-tra' && coMuaHang && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => setMoTaoPhieuTra(true)}
                disabled={(phieuNhanHang.data || []).length === 0}
              >
                Tạo phiếu trả hàng
              </Button>
            )}

            {keyTabHienTai === 'ncc' && coMuaHang && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  setNccDangSua(null);
                  formNcc.resetFields();
                  setMoNccModal(true);
                }}
              >
                + Thêm NCC
              </Button>
            )}
          </Space>
        </div>

        <div>{noiDungTabHienTai}</div>
      </Card>

      <DonDatHangModal
        open={moDonModal}
        onCancel={() => {
          setMoDonModal(false);
          setDonDangSua(null);
          setDongKhoiTaoDon(undefined);
        }}
        donDangSua={donDangSua}
        dongKhoiTao={dongKhoiTaoDon}
        danhSachNcc={nhaCungCap.data || []}
        danhSachHangHoa={hangHoa.data || []}
        dangLuu={taoDonDatHang.isPending || capNhatDonDatHang.isPending || guiDonDatHang.isPending}
        onLuuNhanh={xuLyLuuDonDat}
      />

      <NhanHangModal
        open={moNhanModal}
        onCancel={() => {
          setMoNhanModal(false);
          setDonNhanMacDinh(null);
        }}
        donMacDinh={donNhanMacDinh}
        danhSachDon={donDatHang.data || []}
        danhSachNcc={nhaCungCap.data || []}
        danhSachHangHoa={hangHoa.data || []}
        dangGui={taoPhieuNhanHang.isPending}
        onXacNhan={async (payload, idemKey) => {
          await taoPhieuNhanHang.mutateAsync({ body: payload, idempotencyKey: idemKey });
        }}
      />

      {/* Modal Chi tiết Đơn đặt hàng */}
      <Modal
        title={`Chi tiết đơn đặt hàng: ${donChiTiet?.maDon || ''}`}
        open={Boolean(donChiTiet)}
        onCancel={() => setDonChiTiet(null)}
        footer={<Button onClick={() => setDonChiTiet(null)}>Đóng</Button>}
        width={820}
      >
        {donChiTiet && (
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Nhà cung cấp">{donChiTiet.ncc?.tenNcc || '—'}</Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Tag color={layNhanTrangThaiDonHang(donChiTiet.trangThai).mau}>
                  {layNhanTrangThaiDonHang(donChiTiet.trangThai).nhan}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Ngày lập">{dinhDangNgayGioVn(donChiTiet.ngayLap)}</Descriptions.Item>
              <Descriptions.Item label="Giá trị đã chốt">
                {donChiTiet.tongTien > 0 ? dinhDangTienVnd(donChiTiet.tongTien) : 'Chưa chốt giá NCC'}
              </Descriptions.Item>
              <Descriptions.Item label="Ghi chú" span={2}>{donChiTiet.ghiChu || '—'}</Descriptions.Item>
            </Descriptions>
            <Table
              size="small"
              rowKey="id"
              pagination={false}
              dataSource={donChiTiet.chiTietList}
              columns={[
                { title: 'Mã hàng', dataIndex: 'maHang', width: 110 },
                {
                  title: 'Tên hàng',
                  dataIndex: 'tenHang',
                  render: (v: string, ct: { hinhAnh?: string | null; hinhAnhMacDinhNhom?: string | null; maNhom?: string | null; tenNhom?: string | null }) => (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ProductImage
                        tenSanPham={v}
                        hinhAnh={ct.hinhAnh}
                        hinhAnhMacDinhNhom={ct.hinhAnhMacDinhNhom}
                        maNhom={ct.maNhom}
                        tenNhom={ct.tenNhom}
                        kichThuoc={32}
                        boGoc={8}
                      />
                      <span>{v}</span>
                    </div>
                  ),
                },
                { title: 'ĐV cơ sở', dataIndex: 'donViCoSo', width: 90 },
                { title: 'SL đặt', dataIndex: 'slDat', align: 'right' },
                { title: 'Đã nhận', dataIndex: 'slDaNhan', align: 'right' },
                { title: 'Còn lại', dataIndex: 'slConLai', align: 'right' },
              ]}
            />
          </Space>
        )}
      </Modal>

      {/* Modal Mẫu gửi Zalo/PDF */}
      <Modal
        title={`Đã gửi đơn ${ketQuaGuiZalo?.maDon || ''} (${ketQuaGuiZalo?.kenhGui || ''})`}
        open={Boolean(ketQuaGuiZalo)}
        onCancel={() => setKetQuaGuiZalo(null)}
        footer={[
          <Button
            key="copy"
            type="primary"
            onClick={() => {
              if (ketQuaGuiZalo?.textTemplateZalo) {
                void navigator.clipboard?.writeText(ketQuaGuiZalo.textTemplateZalo);
                message.success('Đã sao chép nội dung gửi nhà cung cấp');
              }
            }}
          >
            Sao chép nội dung
          </Button>,
          <Button key="close" onClick={() => setKetQuaGuiZalo(null)}>
            Đóng
          </Button>,
        ]}
      >
        <Input.TextArea rows={8} readOnly value={ketQuaGuiZalo?.textTemplateZalo || ''} />
      </Modal>

      {/* Modal Yêu cầu NCC giao bổ sung */}
      <Modal
        title={`Yêu cầu giao bổ sung: ${donBoSung?.maDon || ''}`}
        open={Boolean(donBoSung)}
        onCancel={() => setDonBoSung(null)}
        onOk={async () => {
          if (!donBoSung || !ghiChuBoSung.trim()) {
            message.warning('Vui lòng nhập nội dung yêu cầu bổ sung');
            return;
          }
          await yeuCauBoSung.mutateAsync({ id: donBoSung.id, ghiChu: ghiChuBoSung.trim() });
          setDonBoSung(null);
        }}
        confirmLoading={yeuCauBoSung.isPending}
      >
        <Input.TextArea
          rows={4}
          placeholder="Ví dụ: Giao bù 4 hộp còn thiếu và đổi 1 hộp bị móp..."
          value={ghiChuBoSung}
          onChange={(e) => setGhiChuBoSung(e.target.value)}
        />
      </Modal>

      {/* Modal Tạo phiếu trả hàng từ phiếu nhận hàng trước đó */}
      <TaoPhieuTraHangModal
        open={moTaoPhieuTra}
        danhSachPhieuNhan={phieuNhanHang.data || []}
        dangGui={taoPhieuTraHang.isPending}
        onCancel={() => setMoTaoPhieuTra(false)}
        onTao={async (payload) => {
          await taoPhieuTraHang.mutateAsync(payload);
        }}
      />

      {/* Modal Chi tiết phiếu trả hàng NCC */}
      <Modal
        title={`Chi tiết phiếu trả hàng: ${phieuTraChiTiet?.maPhieu || ''}`}
        open={Boolean(phieuTraChiTiet)}
        onCancel={() => setPhieuTraChiTiet(null)}
        footer={<Button onClick={() => setPhieuTraChiTiet(null)}>Đóng</Button>}
        width={780}
      >
        {phieuTraChiTiet && (
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Mã phiếu trả">{phieuTraChiTiet.maPhieu}</Descriptions.Item>
              <Descriptions.Item label="Phiếu nhận gốc">{phieuTraChiTiet.maPhieuNhan}</Descriptions.Item>
              <Descriptions.Item label="Nhà cung cấp">{phieuTraChiTiet.tenNcc}</Descriptions.Item>
              <Descriptions.Item label="Ngày trả">
                {dinhDangNgayGioVn(phieuTraChiTiet.ngayTra)}
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Tag color={layNhanTrangThai(phieuTraChiTiet.trangThai).mau}>
                  {layNhanTrangThai(phieuTraChiTiet.trangThai).nhan}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Tổng tiền giảm công nợ">
                <strong className="so-tien" style={{ color: '#0d9488' }}>
                  {dinhDangTienVnd(phieuTraChiTiet.tongTienGiamNo)}
                </strong>
              </Descriptions.Item>
              <Descriptions.Item label="Lý do trả" span={2}>
                {phieuTraChiTiet.lyDo || '—'}
              </Descriptions.Item>
            </Descriptions>
            <Table
              size="small"
              rowKey="id"
              pagination={false}
              dataSource={phieuTraChiTiet.chiTietList || []}
              columns={[
                { title: 'Mã hàng', dataIndex: 'maHang', width: 110 },
                {
                  title: 'Tên sản phẩm',
                  dataIndex: 'tenHang',
                  render: (v: string, ct: { hinhAnh?: string | null; hinhAnhMacDinhNhom?: string | null; maNhom?: string | null; tenNhom?: string | null }) => (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ProductImage
                        tenSanPham={v}
                        hinhAnh={ct.hinhAnh}
                        hinhAnhMacDinhNhom={ct.hinhAnhMacDinhNhom}
                        maNhom={ct.maNhom}
                        tenNhom={ct.tenNhom}
                        kichThuoc={32}
                        boGoc={8}
                      />
                      <span>{v}</span>
                    </div>
                  ),
                },
                { title: 'Mã lô', dataIndex: 'maLo', width: 120, render: (v) => v || '—' },
                {
                  title: 'SL trả',
                  dataIndex: 'soLuong',
                  align: 'right',
                  width: 85,
                  render: (v: number) => <strong className="so-tien">{v}</strong>,
                },
                {
                  title: 'Lý do',
                  dataIndex: 'lyDoTra',
                  width: 115,
                  render: (v: string) => {
                    const tt = layNhanTrangThai(v);
                    return <Tag color={tt.mau}>{tt.nhan}</Tag>;
                  },
                },
                {
                  title: 'Đơn giá vốn',
                  dataIndex: 'donGia',
                  align: 'right',
                  width: 125,
                  render: (v: number) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                },
              ]}
            />
          </Space>
        )}
      </Modal>

      {/* Modal Quản lý nhập giá NCC báo */}
      <NhapGiaNccModal
        open={Boolean(phieuNhapGia)}
        phieu={phieuNhapGia}
        dangLuu={nhapGiaPhieuNhan.isPending}
        onCancel={() => setPhieuNhapGia(null)}
        onLuuGia={async (payload) => {
          await nhapGiaPhieuNhan.mutateAsync(payload);
        }}
      />

      {/* Modal Gán hàng hóa cung ứng của NCC (không lưu giá nhập cố định) */}
      <Modal
        title={`Mặt hàng cung ứng của NCC: ${nccGanHang?.tenNcc || ''}`}
        open={Boolean(nccGanHang)}
        onCancel={() => setNccGanHang(null)}
        onOk={() => void xuLyLuuHangNcc()}
        okText="Lưu danh sách mặt hàng"
        confirmLoading={ganHangHoaNcc.isPending}
        width={680}
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Space wrap>
            <Select
              showSearch
              allowClear
              placeholder="Chọn mặt hàng để gắn cho NCC..."
              style={{ width: 440 }}
              value={hangNccThemId}
              onChange={(v) => setHangNccThemId(v)}
              filterOption={(input, opt) =>
                String(opt?.label || '').toLowerCase().includes(input.toLowerCase())
              }
              options={(hangHoa.data || [])
                .filter((h) => !dsHangNccIds.includes(h.id))
                .map((h) => ({
                  value: h.id,
                  label: `${h.maHang} — ${h.tenHang} (${h.donViCoSo})`,
                }))}
            />
            <Button
              icon={<PlusOutlined />}
              disabled={!hangNccThemId}
              onClick={() => {
                if (!hangNccThemId) return;
                setDsHangNccIds((prev) => [...prev, hangNccThemId]);
                setHangNccThemId(undefined);
              }}
            >
              Thêm mặt hàng
            </Button>
          </Space>
          <Table
            size="small"
            rowKey={(id) => id}
            pagination={false}
            dataSource={dsHangNccIds}
            locale={{ emptyText: 'Chưa gắn mặt hàng nào cho NCC này' }}
            columns={[
              {
                title: 'Mặt hàng',
                render: (_, id) => {
                  const hh = (hangHoa.data || []).find((h) => h.id === id);
                  return hh ? (
                    <Typography.Text strong>
                      {hh.maHang} — {hh.tenHang}
                    </Typography.Text>
                  ) : (
                    id
                  );
                },
              },
              {
                title: 'ĐVT cơ sở',
                width: 110,
                render: (_, id) =>
                  (hangHoa.data || []).find((h) => h.id === id)?.donViCoSo || '—',
              },
              {
                title: '',
                width: 55,
                render: (_, id) => (
                  <Button
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() =>
                      setDsHangNccIds((prev) => prev.filter((x) => x !== id))
                    }
                  />
                ),
              },
            ]}
          />
        </Space>
      </Modal>

      <Modal
        title={nccDangSua ? `Sửa nhà cung cấp: ${nccDangSua.tenNcc}` : 'Thêm nhà cung cấp'}
        open={moNccModal}
        onCancel={() => {
          setMoNccModal(false);
          setNccDangSua(null);
        }}
        onOk={() => void xuLyLuuNcc()}
        confirmLoading={taoNcc.isPending || capNhatNcc.isPending}
      >
        <Form form={formNcc} layout="vertical">
          <Form.Item name="tenNcc" label="Tên nhà cung cấp" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="soDienThoai" label="Số điện thoại">
            <Input />
          </Form.Item>
          <Form.Item name="diaChi" label="Địa chỉ">
            <Input />
          </Form.Item>
          <Form.Item name="dieuKhoanTt" label="Điều khoản thanh toán">
            <Input placeholder="Ví dụ: Công nợ 30 ngày" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
