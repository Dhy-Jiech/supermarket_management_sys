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
  Tabs,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import type {
  CongNoNccQt,
  DonDatHangQt,
  NhaCungCapQt,
  PhieuNhanHangQt,
  PhieuTraHangQt,
} from '../../models/types';
import { dinhDangNgayGioVn, dinhDangTienVnd } from '../../models/utils/dinhDang';
import { useAuthQuanTri } from '../../viewmodels/useAuthQuanTri';
import { useDanhMucQueries, useMuaHangQueries } from '../../viewmodels/useQuanTriQueries';
import { DonDatHangModal, type DongDatHangForm } from '../components/DonDatHangModal';
import { ChipTrangThai, OAnhSanPham, ONguoiPhuTrach } from '../components/BentoTableCells';
import { NhanHangModal } from '../components/NhanHangModal';
import { NhapGiaNccModal } from '../components/NhapGiaNccModal';
import { TaoPhieuTraHangModal } from '../components/TaoPhieuTraHangModal';

const TRANG_THAI_NHAN_DUOC = new Set(['DA_GUI', 'THIEU', 'HONG', 'LOI']);
const TRANG_THAI_CAN_BO_SUNG = new Set(['THIEU', 'HONG', 'LOI']);

export const MuaHangPage: React.FC = () => {
  const { coQuyen } = useAuthQuanTri();
  const coMuaHang = coQuyen('mua_hang.ghi');
  const coNhanHang = coQuyen('nhan_hang.ghi');
  const coNhapGia = coQuyen('nhap_hang.nhap_gia');
  const coCongNo = coQuyen('bao_cao.tai_chinh');

  const [xemThungRacNcc, setXemThungRacNcc] = useState(false);
  const {
    nhaCungCap,
    deXuat,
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
    nhapGiaPhieuNhan,
    taoPhieuTraHang,
    xacNhanPhieuTraHang,
  } = useMuaHangQueries(xemThungRacNcc, {
    coQuyenMuaHang: coMuaHang,
    coQuyenCongNo: coCongNo,
    coQuyenNhanHang: coNhanHang,
  });
  const { hangHoa } = useDanhMucQueries();

  const [tuKhoa, setTuKhoa] = useState('');
  const [locTrangThaiDon, setLocTrangThaiDon] = useState<string>('TAT_CA');
  const [locTrangThaiPhieuNhan, setLocTrangThaiPhieuNhan] = useState<string>('TAT_CA');
  const [phieuNhapGia, setPhieuNhapGia] = useState<PhieuNhanHangQt | null>(null);

  // Modals NCC & Công nợ
  const [moNccModal, setMoNccModal] = useState(false);
  const [nccDangSua, setNccDangSua] = useState<NhaCungCapQt | null>(null);
  const [nccThanhToan, setNccThanhToan] = useState<{ id: string; tenNcc: string } | null>(null);
  const [formNcc] = Form.useForm();
  const [formTraNo] = Form.useForm();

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

  const dsCongNo = useMemo(() => {
    const list = congNo.data?.danhSach || [];
    if (!q) return list;
    return list.filter(
      (x) => x.maNcc.toLowerCase().includes(q) || x.tenNcc.toLowerCase().includes(q),
    );
  }, [congNo.data, q]);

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

  const xuLyThanhToanNo = async () => {
    if (!nccThanhToan) return;
    const vals = await formTraNo.validateFields();
    await thanhToanNo.mutateAsync({
      nhaCungCapId: nccThanhToan.id,
      soTien: Number(vals.soTien),
      ghiChu: vals.ghiChu,
    });
    formTraNo.resetFields();
    setNccThanhToan(null);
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
        <div>
          <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <Select
              style={{ width: 220 }}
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
          </div>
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
        </div>
      ),
    },
    ...(coNhanHang
      ? [
          {
            key: 'phieu-nhan',
            label: (
              <Space size={6}>
                <span>Phiếu nhận hàng ({dsPhieuNhan.length})</span>
                {soPhieuChoNhapGia > 0 && (
                  <Tag color="gold" style={{ marginInlineEnd: 0 }}>
                    {soPhieuChoNhapGia} chờ nhập giá
                  </Tag>
                )}
              </Space>
            ),
            children: (
              <div>
                <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <Segmented
                    value={locTrangThaiPhieuNhan}
                    onChange={(v) => setLocTrangThaiPhieuNhan(String(v))}
                    options={[
                      { label: `Tất cả (${(phieuNhanHang.data || []).length})`, value: 'TAT_CA' },
                      {
                        label: `Chờ nhập giá NCC (${soPhieuChoNhapGia})`,
                        value: 'CHO_NHAP_GIA_NCC',
                      },
                      { label: 'Hoàn tất', value: 'HOAN_TAT' },
                    ]}
                  />
                </div>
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
                    {
                      title: 'Tiền hàng đạt',
                      dataIndex: 'tongTienNhap',
                      align: 'right',
                      width: 135,
                      render: (v, r) =>
                        r.trangThai === 'HOAN_TAT' ? (
                          <strong className="so-tien" style={{ color: 'var(--ds-accent)' }}>
                            {dinhDangTienVnd(v)}
                          </strong>
                        ) : (
                          <Typography.Text type="secondary">Chưa chốt giá</Typography.Text>
                        ),
                    },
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
              </div>
            ),
          },
          {
            key: 'phieu-tra',
            label: `Phiếu trả hàng NCC (${dsPhieuTra.length})`,
            children: (
              <div>
                <div
                  style={{
                    marginBottom: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                    Chọn phiếu nhận hàng trước đó để lập phiếu trả hàng và trừ tồn kho lô tương ứng.
                  </Typography.Text>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => setMoTaoPhieuTra(true)}
                    disabled={(phieuNhanHang.data || []).length === 0}
                  >
                    Tạo phiếu trả hàng
                  </Button>
                </div>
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
              </div>
            ),
          },
        ]
      : []),
    ...(coMuaHang
      ? [
          {
            key: 'de-xuat',
            label: `Đề xuất đặt hàng (${dsDeXuat.length})`,
            children: (
              <div>
                {dsDeXuat.length > 0 && (
                  <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end' }}>
                    <Button
                      type="primary"
                      icon={<ShoppingCartOutlined />}
                      onClick={() => {
                        setDonDangSua(null);
                        setDongKhoiTaoDon(
                          dsDeXuat.map((x, idx) => ({
                            key: `${x.hangHoaId}-${idx}`,
                            hangHoaId: x.hangHoaId,
                            maHang: x.maHang,
                            tenHang: x.tenHang,
                            donViCoSo: x.donViCoSo,
                            slDeXuat: x.slDeXuat,
                            slDat: x.slDeXuat > 0 ? x.slDeXuat : 10,
                            daXemXet: true,
                          })),
                        );
                        setMoDonModal(true);
                      }}
                    >
                      Tạo đơn mua từ tất cả đề xuất
                    </Button>
                  </div>
                )}
                <Table
                  size="small"
                  loading={deXuat.isLoading}
                  rowKey="hangHoaId"
                  dataSource={dsDeXuat}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    {
                      title: 'Sản phẩm',
                      dataIndex: 'tenHang',
                      render: (_, r) => (
                        <OAnhSanPham
                          ten={r.tenHang}
                          ma={r.maHang}
                          phuDe={`${r.maHang} · ĐVT: ${r.donViCoSo}`}
                        />
                      ),
                    },
                    { title: 'Tồn hiện tại', dataIndex: 'tonHienTai', align: 'right' },
                    { title: 'Tồn tối thiểu', dataIndex: 'tonToiThieu', align: 'right' },
                    {
                      title: 'Đề xuất nhập',
                      dataIndex: 'slDeXuat',
                      align: 'right',
                      render: (v) => <strong>{Number(v ?? 0)}</strong>,
                    },
                    {
                      title: 'Đơn giá ước tính',
                      dataIndex: 'donGiaUocTinh',
                      align: 'right',
                      render: (v) => <span className="so-tien">{dinhDangTienVnd(Number(v ?? 0))}</span>,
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
        <div>
          <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end' }}>
            <Segmented
              value={xemThungRacNcc ? 'thung-rac' : 'dang-dung'}
              onChange={(val) => setXemThungRacNcc(val === 'thung-rac')}
              options={[
                { label: 'Đang sử dụng', value: 'dang-dung' },
                { label: 'Thùng rác', value: 'thung-rac' },
              ]}
            />
          </div>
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
                      { title: 'Tên mặt hàng', dataIndex: 'tenHang' },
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
        </div>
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
                      return String(h.tenHang || h.ten_hang || '—');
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
    ...(coCongNo
      ? [
          {
            key: 'cong-no',
            label: `Tổng hợp công nợ (${dinhDangTienVnd(congNo.data?.tongDuNo ?? 0)})`,
            children: (
              <Table<CongNoNccQt>
                size="small"
                loading={congNo.isLoading}
                rowKey="nccId"
                dataSource={dsCongNo}
                pagination={{ pageSize: 10 }}
                columns={[
                  { title: 'Mã NCC', dataIndex: 'maNcc', width: 110 },
                  { title: 'Nhà cung cấp', dataIndex: 'tenNcc' },
                  {
                    title: 'Tổng phát sinh nợ',
                    dataIndex: 'tongGhiNo',
                    align: 'right',
                    render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                  },
                  {
                    title: 'Đã thanh toán',
                    dataIndex: 'tongGhiGiam',
                    align: 'right',
                    render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                  },
                  {
                    title: 'Dư nợ hiện tại',
                    dataIndex: 'duNoHienTai',
                    align: 'right',
                    render: (v) => (
                      <strong className="so-tien">{dinhDangTienVnd(v)}</strong>
                    ),
                  },
                  {
                    title: 'Thao tác',
                    width: 120,
                    render: (_, r) => (
                      <Button
                        size="small"
                        type="primary"
                        disabled={r.duNoHienTai <= 0}
                        onClick={() => {
                          setNccThanhToan({ id: r.nccId, tenNcc: r.tenNcc });
                          formTraNo.setFieldsValue({ soTien: r.duNoHienTai });
                        }}
                      >
                        Thanh toán
                      </Button>
                    ),
                  },
                ]}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <div>
      <Card className="qt-bento-table-card" bordered={false}>
        <div className="qt-filter-bar">
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm mã đơn, phiếu, hàng hóa, NCC..."
            style={{ width: 280 }}
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
          />
          <Space wrap>
            {coMuaHang && (
              <Button
                type="primary"
                icon={<ShoppingCartOutlined />}
                onClick={() => {
                  setDonDangSua(null);
                  setDongKhoiTaoDon(undefined);
                  setMoDonModal(true);
                }}
              >
                Mua hàng
              </Button>
            )}
            {coNhanHang && (
              <Button
                icon={<InboxOutlined />}
                onClick={() => {
                  setDonNhanMacDinh(null);
                  setMoNhanModal(true);
                }}
              >
                Nhận hàng
              </Button>
            )}
          {coMuaHang && (
            <Button
              icon={<PlusOutlined />}
              onClick={() => {
                setNccDangSua(null);
                formNcc.resetFields();
                setMoNccModal(true);
              }}
            >
              Thêm NCC
            </Button>
          )}
        </Space>
      </div>

        <Tabs items={tabItems} />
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
                { title: 'Tên hàng', dataIndex: 'tenHang' },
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
                { title: 'Tên sản phẩm', dataIndex: 'tenHang' },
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

      <Modal
        title={`Thanh toán công nợ: ${nccThanhToan?.tenNcc || ''}`}
        open={Boolean(nccThanhToan)}
        onCancel={() => setNccThanhToan(null)}
        onOk={() => void xuLyThanhToanNo()}
        confirmLoading={thanhToanNo.isPending}
      >
        <Form form={formTraNo} layout="vertical">
          <Form.Item name="soTien" label="Số tiền thanh toán (đồng)" rules={[{ required: true }]}>
            <InputNumber min={1} step={10000} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="ghiChu" label="Ghi chú">
            <Input placeholder="Chuyển khoản / Tiền mặt..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
