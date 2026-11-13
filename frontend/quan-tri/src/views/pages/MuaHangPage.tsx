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

const TRANG_THAI_NHAN_DUOC = new Set(['DA_GUI', 'THIEU', 'HONG', 'LOI']);
const TRANG_THAI_CAN_BO_SUNG = new Set(['THIEU', 'HONG', 'LOI']);

export const MuaHangPage: React.FC = () => {
  const { coQuyen } = useAuthQuanTri();
  const coMuaHang = coQuyen('mua_hang.ghi');
  const coNhanHang = coQuyen('nhan_hang.ghi');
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
      giaNhap: number;
      laSaiHang: boolean;
      deXuatTraHang: boolean;
    }[]
  >([]);

  // Modal gắn hàng hóa & giá NCC
  const [nccGanHang, setNccGanHang] = useState<NhaCungCapQt | null>(null);
  const [dsHangNcc, setDsHangNcc] = useState<{ hangHoaId: string; donGiaNcc: number }[]>([]);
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

  const dsPhieuNhan = useMemo(() => {
    const list = phieuNhanHang.data || [];
    if (!q) return list;
    return list.filter(
      (p) =>
        p.maPhieu.toLowerCase().includes(q) ||
        (p.maDonDat || '').toLowerCase().includes(q) ||
        p.tenNcc.toLowerCase().includes(q),
    );
  }, [phieuNhanHang.data, q]);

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
      slDat: number;
      donGiaDuKien: number;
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
          giaNhap: d.giaNhap,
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
          giaNhap: d.giaNhap,
          maLo: d.maLo.trim() || undefined,
          hanSuDung: d.hanSuDung.trim() || undefined,
        })),
      },
    });
    setDoiSoatData(null);
  };

  const moModalGanHangNcc = (ncc: NhaCungCapQt) => {
    setNccGanHang(ncc);
    setDsHangNcc(
      (ncc.hangHoaCungCap || []).map((h) => ({
        hangHoaId: h.hangHoaId,
        donGiaNcc: h.donGiaNcc,
      })),
    );
    setHangNccThemId(undefined);
  };

  const xuLyLuuHangNcc = async () => {
    if (!nccGanHang) return;
    await ganHangHoaNcc.mutateAsync({
      nccId: nccGanHang.id,
      danhSach: dsHangNcc,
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
                title: 'Tổng dự kiến',
                dataIndex: 'tongTien',
                align: 'right',
                render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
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
            label: `Phiếu nhận hàng (${dsPhieuNhan.length})`,
            children: (
              <Table<PhieuNhanHangQt>
                size="small"
                loading={phieuNhanHang.isLoading}
                rowKey="id"
                dataSource={dsPhieuNhan}
                pagination={{ pageSize: 10 }}
                columns={[
                  { title: 'Mã phiếu', dataIndex: 'maPhieu', width: 155 },
                  {
                    title: 'Ngày nhận',
                    dataIndex: 'ngayNhan',
                    width: 150,
                    render: (v) => dinhDangNgayGioVn(v),
                  },
                  {
                    title: 'Đơn đặt',
                    dataIndex: 'maDonDat',
                    width: 150,
                    render: (v) => v || 'Nhận trực tiếp',
                  },
                  { title: 'Nhà cung cấp', dataIndex: 'tenNcc' },
                  { title: 'Người nhận', dataIndex: 'nguoiNhan', width: 140 },
                  {
                    title: 'Tiền nhập kho',
                    dataIndex: 'tongTienNhap',
                    align: 'right',
                    render: (v) => <span className="so-tien">{dinhDangTienVnd(v)}</span>,
                  },
                  {
                    title: 'Kết quả',
                    dataIndex: 'ketQua',
                    width: 130,
                    render: (v) => {
                      const tt = layNhanTrangThaiDonHang(v);
                      return <Tag color={tt.mau}>{tt.nhan}</Tag>;
                    },
                  },
                  {
                    title: 'Đối soát',
                    width: 115,
                    render: (_, r) =>
                      r.daDoiSoat ? (
                        <Tag color="green">Đã đối soát</Tag>
                      ) : (
                        <Tag color="gold">Chờ đối soát</Tag>
                      ),
                  },
                  {
                    title: 'Thao tác',
                    width: 130,
                    render: (_, r) =>
                      r.daDoiSoat ? (
                        <Button size="small" disabled icon={<CheckOutlined />}>
                          Đã đối soát
                        </Button>
                      ) : (
                        <Button
                          size="small"
                          type="primary"
                          icon={<SwapOutlined />}
                          onClick={() => void moDoiSoat(r.id)}
                        >
                          Đối soát
                        </Button>
                      ),
                  },
                ]}
              />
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
                            donGiaDuKien: x.donGiaUocTinh,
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
                                Hàng & Giá ({r.hangHoaCungCap?.length ?? 0})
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
              <Descriptions.Item label="Tổng dự kiến">{dinhDangTienVnd(donChiTiet.tongTien)}</Descriptions.Item>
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
                { title: 'SL đặt', dataIndex: 'slDat', align: 'right' },
                { title: 'Đã nhận', dataIndex: 'slDaNhan', align: 'right' },
                { title: 'Còn lại', dataIndex: 'slConLai', align: 'right' },
                {
                  title: 'Đơn giá dự kiến',
                  dataIndex: 'donGiaDuKien',
                  align: 'right',
                  render: (v) => dinhDangTienVnd(v),
                },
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

      {/* Modal Đối soát phiếu nhận */}
      <Modal
        title={`Đối soát phiếu nhận: ${doiSoatData?.maPhieu || ''}`}
        open={Boolean(doiSoatData)}
        onCancel={() => setDoiSoatData(null)}
        width={1120}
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
                Chốt đối soát & Đồng bộ kho/công nợ
              </Button>
            )}
            {doiSoatData?.dongDoiSoat.some((d) => d.deXuatTraHang) && (
              <Button
                danger
                loading={taoPhieuTraHang.isPending}
                onClick={() => void lapPhieuTraTuDoiSoat()}
              >
                Lập & Xác nhận phiếu trả hàng sai hàng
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
                  ? 'Phiếu này đã chốt đối soát — không thể chỉnh sửa hoặc đối soát lại.'
                  : 'Bạn có thể sửa Tổng SL giao tới, SL lỗi (trả lại ngay), Mã lô, Hạn sử dụng hoặc Giá nhập trước khi bấm Chốt đối soát. Hệ thống sẽ tự động đồng bộ tồn kho FEFO và công nợ NCC.'
              }
            />
            <Table
              size="small"
              rowKey="chiTietId"
              pagination={false}
              scroll={{ x: 1020 }}
              dataSource={doiSoatEdits}
              columns={[
                { title: 'Mã hàng', dataIndex: 'maHang', width: 95 },
                { title: 'Tên hàng', dataIndex: 'tenHang', width: 170 },
                { title: 'SL đặt', dataIndex: 'slDat', width: 65, align: 'right' },
                {
                  title: 'Tổng SL giao tới',
                  width: 110,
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
                  width: 145,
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
                  width: 90,
                  align: 'right',
                  render: (_, r) => {
                    if (r.laSaiHang) return <Tag color="purple">0 (Sai hàng)</Tag>;
                    const dat = Math.max(0, Number((r.slTongGiao - r.slLoi).toFixed(3)));
                    return <Typography.Text type="success" strong>{dat}</Typography.Text>;
                  },
                },
                {
                  title: 'Giá nhập (đ)',
                  width: 115,
                  render: (_, r, idx) =>
                    doiSoatData.daDoiSoat || r.laSaiHang ? (
                      <span className="so-tien">{dinhDangTienVnd(r.giaNhap)}</span>
                    ) : (
                      <InputNumber
                        min={0}
                        step={1000}
                        size="small"
                        style={{ width: '100%' }}
                        value={r.giaNhap}
                        onChange={(v) =>
                          setDoiSoatEdits((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, giaNhap: Number(v ?? 0) } : item,
                            ),
                          )
                        }
                      />
                    ),
                },
                {
                  title: 'Mã lô',
                  width: 120,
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
                  width: 130,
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
                {
                  title: 'Thành tiền',
                  width: 110,
                  align: 'right',
                  render: (_, r) => {
                    if (r.laSaiHang) return '0 đ';
                    const dat = Math.max(0, Number((r.slTongGiao - r.slLoi).toFixed(3)));
                    return (
                      <span className="so-tien">{dinhDangTienVnd(Math.round(dat * r.giaNhap))}</span>
                    );
                  },
                },
              ]}
            />
          </Space>
        )}
      </Modal>

      {/* Modal Gán hàng hóa & Giá NCC */}
      <Modal
        title={`Gán mặt hàng & Giá nhập NCC: ${nccGanHang?.tenNcc || ''}`}
        open={Boolean(nccGanHang)}
        onCancel={() => setNccGanHang(null)}
        onOk={() => void xuLyLuuHangNcc()}
        okText="Lưu danh sách mặt hàng"
        confirmLoading={ganHangHoaNcc.isPending}
        width={760}
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Space wrap>
            <Select
              showSearch
              allowClear
              placeholder="Chọn mặt hàng để gắn cho NCC..."
              style={{ width: 420 }}
              value={hangNccThemId}
              onChange={(v) => setHangNccThemId(v)}
              filterOption={(input, opt) =>
                String(opt?.label || '').toLowerCase().includes(input.toLowerCase())
              }
              options={(hangHoa.data || [])
                .filter((h) => !dsHangNcc.some((x) => x.hangHoaId === h.id))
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
                const hh = (hangHoa.data || []).find((h) => h.id === hangNccThemId);
                const giaMacDinh =
                  hh?.donViQuyDoi.find((d) => d.laCoSo)?.giaBan ??
                  hh?.donViQuyDoi[0]?.giaBan ??
                  0;
                setDsHangNcc((prev) => [
                  ...prev,
                  { hangHoaId: hangNccThemId, donGiaNcc: giaMacDinh },
                ]);
                setHangNccThemId(undefined);
              }}
            >
              Thêm mặt hàng
            </Button>
          </Space>
          <Table
            size="small"
            rowKey="hangHoaId"
            pagination={false}
            dataSource={dsHangNcc}
            columns={[
              {
                title: 'Mặt hàng',
                render: (_, r) => {
                  const hh = (hangHoa.data || []).find((h) => h.id === r.hangHoaId);
                  return hh ? `${hh.maHang} — ${hh.tenHang} (${hh.donViCoSo})` : r.hangHoaId;
                },
              },
              {
                title: 'Giá bán của NCC (đ)',
                width: 180,
                render: (_, r, idx) => (
                  <InputNumber
                    min={0}
                    step={1000}
                    style={{ width: '100%' }}
                    value={r.donGiaNcc}
                    onChange={(v) =>
                      setDsHangNcc((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, donGiaNcc: Number(v ?? 0) } : item,
                        ),
                      )
                    }
                  />
                ),
              },
              {
                title: '',
                width: 55,
                render: (_, r) => (
                  <Button
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() =>
                      setDsHangNcc((prev) => prev.filter((x) => x.hangHoaId !== r.hangHoaId))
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
