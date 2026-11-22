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
  SwapOutlined,
} from '@ant-design/icons';
import { layNhanTrangThai, layNhanTrangThaiDonHang } from '@sieuthi/shared';
import {
  Alert,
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
import { quanTriApi } from '../../models/services/quanTriApi';
import { dinhDangNgayGioVn, dinhDangTienVnd } from '../../models/utils/dinhDang';
import { useAuthQuanTri } from '../../viewmodels/useAuthQuanTri';
import { useDanhMucQueries, useMuaHangQueries } from '../../viewmodels/useQuanTriQueries';
import { DonDatHangModal, type DongDatHangForm } from '../components/DonDatHangModal';
import { NhanHangModal } from '../components/NhanHangModal';
import { NhapGiaNccModal } from '../components/NhapGiaNccModal';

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
    chotDoiSoatPhieuNhan,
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

  // Modals Nhận hàng, Bổ sung, Đối soát & Trả hàng
  const [moNhanModal, setMoNhanModal] = useState(false);
  const [donNhanMacDinh, setDonNhanMacDinh] = useState<DonDatHangQt | null>(null);
  const [donBoSung, setDonBoSung] = useState<DonDatHangQt | null>(null);
  const [ghiChuBoSung, setGhiChuBoSung] = useState('');
  const [doiSoatData, setDoiSoatData] = useState<Awaited<
    ReturnType<typeof quanTriApi.doiSoatPhieuNhan>
  > | null>(null);
  const [doiSoatEdits, setDoiSoatEdits] = useState<
    {
      chiTietId: string;
      hangHoaId: string;
      maHang: string;
      tenHang: string;
      maLo: string;
      hanSuDung: string;
      slDat: number;
      slTongGiao: number;
      slLoi: number;
      loaiLoi: 'HONG' | 'LOI';
      laSaiHang: boolean;
      deXuatTraHang: boolean;
    }[]
  >([]);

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

  const moDoiSoat = async (phieuId: string) => {
    try {
      const data = await quanTriApi.doiSoatPhieuNhan(phieuId);
      setDoiSoatData(data);
      setDoiSoatEdits(
        data.dongDoiSoat.map((d) => ({
          chiTietId: d.chiTietId,
          hangHoaId: d.hangHoaId,
          maHang: d.maHang,
          tenHang: d.tenHang,
          maLo: d.maLo || '',
          hanSuDung: d.hanSuDung ? d.hanSuDung.slice(0, 10) : '',
          slDat: d.slDat,
          slTongGiao: d.slTongGiao ?? d.slThucNhan + d.slLoi,
          slLoi: d.slLoi,
          loaiLoi: d.loaiLoi === 'HONG' ? 'HONG' : 'LOI',
          laSaiHang: d.laSaiHang,
          deXuatTraHang: d.deXuatTraHang,
        })),
      );
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Không thể đối soát phiếu nhận');
    }
  };

  const xuLyChotDoiSoat = async () => {
    if (!doiSoatData) return;
    for (const d of doiSoatEdits) {
      if (d.slLoi > d.slTongGiao) {
        message.error(`"${d.tenHang}": SL lỗi không được lớn hơn Tổng SL giao tới`);
        return;
      }
    }
    await chotDoiSoatPhieuNhan.mutateAsync({
      id: doiSoatData.phieuNhanId,
      body: {
        chiTietList: doiSoatEdits.map((d) => ({
          chiTietId: d.chiTietId,
          hangHoaId: d.hangHoaId,
          slThucNhan: d.slTongGiao,
          slLoi: d.slLoi,
          loaiLoi: d.slLoi > 0 ? d.loaiLoi : undefined,
          maLo: d.maLo.trim() || undefined,
          hanSuDung: d.hanSuDung.trim() || undefined,
        })),
      },
    });
    setDoiSoatData(null);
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

  const lapPhieuTraTuDoiSoat = async () => {
    if (!doiSoatData) return;
    const dongTra = doiSoatData.dongDoiSoat.filter((d) => d.deXuatTraHang);
    if (dongTra.length === 0) return;

    await taoPhieuTraHang.mutateAsync({
      phieuNhanId: doiSoatData.phieuNhanId,
      lyDo: `Trả hàng lỗi/sai hàng từ phiếu ${doiSoatData.maPhieu}`,
      xacNhanNgay: true,
      chiTietList: dongTra.map((d) => ({
        hangHoaId: d.hangHoaId,
        loHangId: d.laSaiHang ? undefined : d.loHangId || undefined,
        soLuong: d.laSaiHang ? d.slThucNhan : d.slLoi,
        lyDoTra: d.laSaiHang ? 'SAI_HANG' : 'LOI',
      })),
    });
    setDoiSoatData(null);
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
                title: 'Số dòng',
                width: 80,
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
                width: 130,
                render: (v) => {
                  const tt = layNhanTrangThaiDonHang(v);
                  return <Tag color={tt.mau}>{tt.nhan}</Tag>;
                },
              },
              {
                title: 'Thao tác',
                width: 340,
                render: (_, r) => (
                  <Space size={4} wrap>
                    <Button
                      size="small"
                      icon={<EyeOutlined />}
                      onClick={() => setDonChiTiet(r)}
                    >
                      Chi tiết
                    </Button>
                    {coMuaHang && r.trangThai === 'NHAP' && (
                      <>
                        <Button
                          size="small"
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
                          <Button size="small" danger icon={<CloseCircleOutlined />}>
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
                  <Tag color="cyan" style={{ marginInlineEnd: 0 }}>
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
                      { label: 'Chờ xác nhận thiếu/lỗi', value: 'CHO_DOI_SOAT' },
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
                    { title: 'Người nhận', dataIndex: 'nguoiNhan', width: 130 },
                    {
                      title: 'Kết quả kiểm',
                      dataIndex: 'ketQua',
                      width: 120,
                      render: (v) => {
                        const tt = layNhanTrangThaiDonHang(v);
                        return <Tag color={tt.mau}>{tt.nhan}</Tag>;
                      },
                    },
                    {
                      title: 'Trạng thái quy trình',
                      dataIndex: 'trangThai',
                      width: 170,
                      render: (v: string, r) => {
                        const tt = layNhanTrangThai(v || (r.daDoiSoat ? 'CHO_NHAP_GIA_NCC' : 'CHO_DOI_SOAT'));
                        return <Tag color={tt.mau}>{tt.nhan}</Tag>;
                      },
                    },
                    {
                      title: 'Tiền hàng đạt',
                      dataIndex: 'tongTienNhap',
                      align: 'right',
                      width: 135,
                      render: (v, r) =>
                        r.trangThai === 'HOAN_TAT' ? (
                          <strong className="so-tien" style={{ color: '#0d9488' }}>
                            {dinhDangTienVnd(v)}
                          </strong>
                        ) : (
                          <Typography.Text type="secondary">Chưa chốt giá</Typography.Text>
                        ),
                    },
                    {
                      title: 'Thao tác',
                      width: 210,
                      render: (_, r) => {
                        if (!r.daDoiSoat || r.trangThai === 'CHO_DOI_SOAT') {
                          return (
                            <Button
                              size="small"
                              type="primary"
                              icon={<SwapOutlined />}
                              onClick={() => void moDoiSoat(r.id)}
                            >
                              Xác nhận thiếu/lỗi
                            </Button>
                          );
                        }
                        if (r.trangThai === 'CHO_NHAP_GIA_NCC') {
                          return coNhapGia ? (
                            <Button
                              size="small"
                              type="primary"
                              icon={<DollarOutlined />}
                              onClick={() => setPhieuNhapGia(r)}
                            >
                              Nhập giá NCC
                            </Button>
                          ) : (
                            <Tag color="cyan">Chờ Quản lý nhập giá</Tag>
                          );
                        }
                        return (
                          <Space size={4}>
                            <Tag color="green" icon={<CheckOutlined />}>
                              Đã chốt giá
                            </Tag>
                            {coNhapGia && (
                              <Button
                                size="small"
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
                  { title: 'Lý do', dataIndex: 'lyDo', render: (v) => v || '—' },
                  {
                    title: 'Giảm công nợ',
                    dataIndex: 'tongTienGiamNo',
                    align: 'right',
                    render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                  },
                  {
                    title: 'Trạng thái',
                    dataIndex: 'trangThai',
                    width: 120,
                    render: (v) => {
                      const tt = layNhanTrangThai(v);
                      return <Tag color={tt.mau}>{tt.nhan}</Tag>;
                    },
                  },
                  {
                    title: 'Thao tác',
                    width: 140,
                    render: (_, r) =>
                      r.trangThai === 'CHO_DUYET' ? (
                        <Button
                          size="small"
                          type="primary"
                          icon={<CheckOutlined />}
                          onClick={() => xacNhanPhieuTraHang.mutate(r.id)}
                        >
                          Xác nhận
                        </Button>
                      ) : (
                        '—'
                      ),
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
                    { title: 'Mã hàng', dataIndex: 'maHang', width: 110 },
                    { title: 'Tên hàng', dataIndex: 'tenHang' },
                    { title: 'Đơn vị', dataIndex: 'donViCoSo', width: 80 },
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
                      width: 260,
                      render: (_: unknown, r: NhaCungCapQt) =>
                        xemThungRacNcc ? (
                          <Space size={4}>
                            <Button
                              size="small"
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
                              <Button size="small" danger icon={<DeleteOutlined />}>
                                Xóa vĩnh viễn
                              </Button>
                            </Popconfirm>
                          </Space>
                        ) : (
                          <Space size={4}>
                            {coMuaHang && (
                              <Button
                                size="small"
                                icon={<AppstoreOutlined />}
                                onClick={() => moModalGanHangNcc(r)}
                              >
                                Hàng cung ứng ({r.hangHoaCungCap?.length ?? 0})
                              </Button>
                            )}
                            {coMuaHang && (
                              <Button
                                size="small"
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
                            {coCongNo && (
                              <Button
                                size="small"
                                icon={<DollarOutlined />}
                                onClick={() => {
                                  setNccThanhToan({ id: r.id, tenNcc: r.tenNcc });
                                  formTraNo.setFieldsValue({ soTien: 100000 });
                                }}
                              >
                                Trả nợ
                              </Button>
                            )}
                            {coMuaHang && (
                              <Popconfirm
                                title="Chuyển nhà cung cấp vào Thùng rác?"
                                onConfirm={() => xoaMemNcc.mutate(r.id)}
                              >
                                <Button size="small" danger icon={<DeleteOutlined />}>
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
      <div className="qt-page-header">
        <Typography.Title level={4} className="qt-page-title">
          Mua hàng & Công nợ Nhà cung cấp
        </Typography.Title>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm mã đơn, phiếu, hàng hóa, NCC..."
            style={{ width: 260 }}
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
          />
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
              type="primary"
              style={{ background: '#059669' }}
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

      <Card>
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

      {/* Modal Xác nhận hàng thiếu & hàng lỗi (Đối soát phiếu nhận) */}
      <Modal
        title={`Xác nhận hàng thiếu & hàng lỗi — Phiếu ${doiSoatData?.maPhieu || ''}`}
        open={Boolean(doiSoatData)}
        onCancel={() => setDoiSoatData(null)}
        width={1040}
        footer={
          <Space>
            <Button onClick={() => setDoiSoatData(null)}>Đóng</Button>
            {doiSoatData && !doiSoatData.daDoiSoat && (
              <Button
                type="primary"
                icon={<CheckOutlined />}
                loading={chotDoiSoatPhieuNhan.isPending}
                onClick={() => void xuLyChotDoiSoat()}
              >
                Xác nhận hàng thiếu &amp; hàng lỗi
              </Button>
            )}
            {doiSoatData?.dongDoiSoat.some((d) => d.deXuatTraHang) && (
              <Button
                danger
                loading={taoPhieuTraHang.isPending}
                onClick={() => void lapPhieuTraTuDoiSoat()}
              >
                Lập &amp; Xác nhận phiếu trả hàng sai hàng
              </Button>
            )}
          </Space>
        }
      >
        {doiSoatData && (
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Alert
              type={doiSoatData.daDoiSoat ? 'success' : 'info'}
              showIcon
              message={
                doiSoatData.daDoiSoat
                  ? 'Phiếu này đã xác nhận xong hàng thiếu & hàng lỗi.'
                  : 'Kiểm tra và chốt lại Tổng SL giao tới, SL lỗi (trả NCC ngay, không tính công nợ), Mã lô và Hạn sử dụng. Sau khi xác nhận, phiếu chuyển sang trạng thái "Chờ nhập giá NCC" để Quản lý nhập giá thực tế.'
              }
            />
            <Table
              size="small"
              rowKey="chiTietId"
              pagination={false}
              scroll={{ x: 880 }}
              dataSource={doiSoatEdits}
              columns={[
                { title: 'Mã hàng', dataIndex: 'maHang', width: 95 },
                { title: 'Tên hàng', dataIndex: 'tenHang', width: 185 },
                { title: 'SL đặt', dataIndex: 'slDat', width: 70, align: 'right' },
                {
                  title: 'Tổng SL giao tới',
                  width: 115,
                  render: (_, r, idx) =>
                    doiSoatData.daDoiSoat || r.laSaiHang ? (
                      <span>{r.slTongGiao}</span>
                    ) : (
                      <InputNumber
                        min={0}
                        step={1}
                        size="small"
                        style={{ width: '100%' }}
                        value={r.slTongGiao}
                        onChange={(v) =>
                          setDoiSoatEdits((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, slTongGiao: Number(v ?? 0) } : item,
                            ),
                          )
                        }
                      />
                    ),
                },
                {
                  title: 'SL lỗi (trả ngay)',
                  width: 150,
                  render: (_, r, idx) =>
                    doiSoatData.daDoiSoat || r.laSaiHang ? (
                      <span>{r.slLoi}</span>
                    ) : (
                      <Space.Compact size="small" style={{ width: '100%' }}>
                        <InputNumber
                          min={0}
                          max={r.slTongGiao}
                          style={{ width: 65 }}
                          value={r.slLoi}
                          onChange={(v) =>
                            setDoiSoatEdits((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, slLoi: Number(v ?? 0) } : item,
                              ),
                            )
                          }
                        />
                        <Select
                          style={{ width: 75 }}
                          value={r.loaiLoi}
                          disabled={r.slLoi <= 0}
                          onChange={(v) =>
                            setDoiSoatEdits((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, loaiLoi: v } : item)),
                            )
                          }
                          options={[
                            { value: 'LOI', label: 'Lỗi' },
                            { value: 'HONG', label: 'Hỏng' },
                          ]}
                        />
                      </Space.Compact>
                    ),
                },
                {
                  title: 'SL đạt chuẩn',
                  width: 105,
                  align: 'right',
                  render: (_, r) => {
                    if (r.laSaiHang) return <Tag color="purple">0 (Sai hàng)</Tag>;
                    const dat = Math.max(0, Number((r.slTongGiao - r.slLoi).toFixed(3)));
                    return <Typography.Text type="success" strong>{dat}</Typography.Text>;
                  },
                },
                {
                  title: 'Mã lô',
                  width: 125,
                  render: (_, r, idx) =>
                    doiSoatData.daDoiSoat || r.laSaiHang ? (
                      <span>{r.maLo || '—'}</span>
                    ) : (
                      <Input
                        size="small"
                        value={r.maLo}
                        onChange={(e) =>
                          setDoiSoatEdits((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, maLo: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    ),
                },
                {
                  title: 'Hạn sử dụng',
                  width: 135,
                  render: (_, r, idx) =>
                    doiSoatData.daDoiSoat || r.laSaiHang ? (
                      <span>{r.hanSuDung || '—'}</span>
                    ) : (
                      <Input
                        size="small"
                        type="date"
                        value={r.hanSuDung}
                        onChange={(e) =>
                          setDoiSoatEdits((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, hanSuDung: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    ),
                },
              ]}
            />
          </Space>
        )}
      </Modal>

      {/* Modal Quản lý nhập giá NCC báo (chỉ mở cho phiếu đã xác nhận thiếu/lỗi) */}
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
          <Alert
            type="info"
            showIcon
            message="Liên kết Nhà cung cấp ↔ Hàng hóa chỉ xác định danh sách sản phẩm cung ứng (không lưu giá nhập cố định). Giá nhập thực tế do Quản lý nhập theo từng lần giao hàng sau khi xác nhận hàng thiếu/lỗi."
          />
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
          {!nccDangSua && (
            <Form.Item name="maNcc" label="Mã NCC" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
          )}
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
