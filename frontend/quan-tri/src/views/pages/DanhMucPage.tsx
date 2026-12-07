import React, { useMemo, useRef, useState } from 'react';
import {
  BarcodeOutlined,
  DeleteOutlined,
  DisconnectOutlined,
  EditOutlined,
  GlobalOutlined,
  LinkOutlined,
  MobileOutlined,
  PlusOutlined,
  RollbackOutlined,
  ScanOutlined,
  SearchOutlined,
  StopOutlined,
  SwapOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import {
  DANH_SACH_ANH_DU_PHONG_DANH_MUC,
  layNhanTrangThai,
  type GoiYSanPhamTuMaVach,
  type SanPhamNoiBoTomTat,
} from '@sieuthi/shared';
import {
  Alert,
  Button,
  Card,
  Divider,
  Form,
  Input,
  type InputRef,
  InputNumber,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Switch,
  Tabs,
  Table,
  Tag,
  Upload,
  message,
} from 'antd';
import type { DonViQuyDoiQt, HangHoaQt, NhomHangQt } from '../../models/types';
import { dinhDangNgayGioVn, dinhDangTienVnd } from '../../models/utils/dinhDang';
import { quanTriApi } from '../../models/services/quanTriApi';
import { useDanhMucQueries } from '../../viewmodels/useQuanTriQueries';
import { useMayQuetDanhMuc } from '../../viewmodels/useMayQuetDanhMuc';
import { ChipTrangThai, OAnhSanPham } from '../components/BentoTableCells';
import { ProductImage } from '../components/ProductImage';
import {
  MayQuetDanhMucModal,
  type KetQuaXuLyQuetDanhMuc,
} from '../components/MayQuetDanhMucModal';

export const DanhMucPage: React.FC = () => {
  const [tuKhoa, setTuKhoa] = useState('');
  const [locNhom, setLocNhom] = useState<string | undefined>(undefined);
  const [locTrangThai, setLocTrangThai] = useState<string | undefined>(undefined);
  const [xemThungRac, setXemThungRac] = useState(false);

  const {
    nhomHang,
    hangHoa,
    taoNhomHang,
    capNhatNhomHang,
    xoaMemNhomHang,
    khoiPhucNhomHang,
    xoaVinhVienNhomHang,
    doiGia,
    taoHangHoa,
    capNhatHangHoa,
    capNhatDonViQuyDoi,
    xoaMemHangHoa,
    khoiPhucHangHoa,
    xoaVinhVienHangHoa,
  } = useDanhMucQueries(tuKhoa, xemThungRac);

  const [moHangModal, setMoHangModal] = useState(false);
  const [hangDangSua, setHangDangSua] = useState<HangHoaQt | null>(null);
  const [moNhomModal, setMoNhomModal] = useState(false);
  const [nhomDangSua, setNhomDangSua] = useState<NhomHangQt | null>(null);
  const [donViDoiGia, setDonViDoiGia] = useState<{ donVi: DonViQuyDoiQt; tenHang: string } | null>(
    null,
  );
  const [donViQuyDoiForm, setDonViQuyDoiForm] = useState<
    {
      key: string;
      id?: string;
      tenDv: string;
      heSoQuyDoi: number;
      giaBan: number;
      giaNhap: number;
      maVach: string;
    }[]
  >([]);
  const [hangQuyDoiModal, setHangQuyDoiModal] = useState<HangHoaQt | null>(null);
  const [dsQuyDoiRieng, setDsQuyDoiRieng] = useState<
    {
      key: string;
      id?: string;
      tenDv: string;
      heSoQuyDoi: number;
      giaBan: number;
      giaNhap: number;
      maVach: string;
    }[]
  >([]);

  const [formHang] = Form.useForm();
  const [formNhom] = Form.useForm();
  const [formGia] = Form.useForm();
  const inputTenHangRef = useRef<InputRef>(null);
  const [dangQuetMa, setDangQuetMa] = useState(false);
  const [moModalQuetMa, setMoModalQuetMa] = useState(false);
  const [goiYOpenFoodFacts, setGoiYOpenFoodFacts] = useState<GoiYSanPhamTuMaVach | null>(null);
  const [canhBaoTrungMa, setCanhBaoTrungMa] = useState<SanPhamNoiBoTomTat | null>(null);
  const [cheDoNhapAnh, setCheDoNhapAnh] = useState<'UPLOAD' | 'URL'>('UPLOAD');
  const [dangTaiAnhLen, setDangTaiAnhLen] = useState(false);
  const [dangTaiAnhNhom, setDangTaiAnhNhom] = useState(false);

  const hinhAnhXemTruoc = Form.useWatch('hinhAnh', formHang) as string | null | undefined;
  const nhomIdDangChonForm = Form.useWatch('nhomHangId', formHang) as string | undefined;
  const tenHangForm = Form.useWatch('tenHang', formHang) as string | undefined;
  const hinhAnhNhomForm = Form.useWatch('hinhAnhMacDinh', formNhom) as string | null | undefined;
  const tenNhomForm = Form.useWatch('tenNhom', formNhom) as string | undefined;

  const nhomDangChonObj = useMemo(
    () => (nhomHang.data || []).find((n) => n.id === nhomIdDangChonForm) ?? null,
    [nhomHang.data, nhomIdDangChonForm],
  );

  const kiemTraFileAnhTruocUpload = (file: File): boolean => {
    const hopLeMime = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(
      file.type.toLowerCase(),
    );
    const hopLeExt = /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!hopLeMime && !hopLeExt) {
      message.error('Chỉ chấp nhận định dạng ảnh JPG, JPEG, PNG hoặc WEBP.');
      return false;
    }
    if (file.size > 5 * 1024 * 1024) {
      message.error('Dung lượng ảnh tối đa là 5MB.');
      return false;
    }
    return true;
  };

  const xuLyUploadFileAnhSanPham = async (file: File) => {
    if (!kiemTraFileAnhTruocUpload(file)) return;
    setDangTaiAnhLen(true);
    try {
      const kq = await quanTriApi.uploadAnhSanPham(file, 'san-pham');
      formHang.setFieldValue('hinhAnh', kq.url);
      message.success('Đã tải ảnh sản phẩm lên thành công');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Tải ảnh lên thất bại');
    } finally {
      setDangTaiAnhLen(false);
    }
  };

  const xuLyUploadFileAnhNhom = async (file: File) => {
    if (!kiemTraFileAnhTruocUpload(file)) return;
    setDangTaiAnhNhom(true);
    try {
      const kq = await quanTriApi.uploadAnhSanPham(file, 'danh-muc');
      formNhom.setFieldValue('hinhAnhMacDinh', kq.url);
      message.success('Đã tải ảnh đại diện danh mục lên');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Tải ảnh danh mục thất bại');
    } finally {
      setDangTaiAnhNhom(false);
    }
  };

  const moFormSuaTuSanPhamNoiBo = (sp: SanPhamNoiBoTomTat) => {
    const timTrongDs = (hangHoa.data || []).find((h) => h.id === sp.hangHoaId);
    setCanhBaoTrungMa(null);
    setGoiYOpenFoodFacts(null);
    setMoModalQuetMa(false);
    if (timTrongDs) {
      setHangDangSua(timTrongDs);
      formHang.setFieldsValue({
        tenHang: timTrongDs.tenHang,
        nhomHangId: timTrongDs.nhomHangId,
        maVach: timTrongDs.maVach,
        hinhAnh: timTrongDs.hinhAnh ?? null,
        hienThiOnline: timTrongDs.hienThiOnline !== false,
        loaiHang: timTrongDs.loaiHang,
        donViCoSo: timTrongDs.donViCoSo,
        tonToiThieu: timTrongDs.tonToiThieu,
      });
      setDonViQuyDoiForm(
        timTrongDs.donViQuyDoi
          .filter((d) => !d.laCoSo)
          .map((d) => ({
            key: d.id,
            id: d.id,
            tenDv: d.tenDV,
            heSoQuyDoi: d.heSoQuyDoi,
            giaBan: d.giaBan,
            giaNhap: d.giaNhap ?? 0,
            maVach: d.maVach || '',
          })),
      );
      setMoHangModal(true);
    } else {
      setTuKhoa(sp.maHang || sp.maVach);
      message.info(`Đã lọc danh sách tới sản phẩm "${sp.tenHang}"`);
    }
  };

  const xuLyQuetMaVachForm = async (
    maVachValue?: string,
    tuModalQuet = false,
  ): Promise<KetQuaXuLyQuetDanhMuc> => {
    const mv = (maVachValue ?? formHang.getFieldValue('maVach'))?.toString().trim();
    if (!mv) {
      return { thanhCong: false, thongDiep: 'Mã vạch trống.' };
    }
    setDangQuetMa(true);
    setCanhBaoTrungMa(null);
    try {
      const res = await quanTriApi.traCuuGoiYMaVach(mv);

      // Trường hợp 1: Mã vạch đã tồn tại trong DB cửa hàng -> Cảnh báo tránh tạo trùng
      if (res.nguon === 'local' && res.sanPhamNoiBo) {
        const sp = res.sanPhamNoiBo;
        setCanhBaoTrungMa(sp);
        setGoiYOpenFoodFacts(null);
        const thongDiep = `Mã vạch này đã thuộc sản phẩm "${sp.tenHang}" (${sp.maHang}).`;
        message.warning(thongDiep);
        return {
          thanhCong: false,
          tenSanPham: sp.tenHang,
          thongDiep,
        };
      }

      // Chuẩn bị giá trị form trước khi mở modal để tuyệt đối không bị resetFields xóa mất maVach
      const dangMoSan = moHangModal && !hangDangSua;
      if (!dangMoSan) {
        setHangDangSua(null);
        setDonViQuyDoiForm([]);
        formHang.resetFields();
        setMoHangModal(true);
      }

      // Trường hợp 2: Chưa có trong DB, tìm thấy trên Open Food Facts -> Điền sẵn gợi ý & ảnh (không tự lưu)
      if (res.nguon === 'open_food_facts' && res.goiY) {
        const g = res.goiY;
        const anhTuOff = g.imageUrl || g.anhUrl;
        setGoiYOpenFoodFacts(g);
        if (anhTuOff) {
          setCheDoNhapAnh('URL');
        }
        const giaTriMoi = {
          maVach: mv,
          tenHang: g.tenHang || (dangMoSan ? formHang.getFieldValue('tenHang') : undefined),
          nhomHangId: g.nhomHangId || (dangMoSan ? formHang.getFieldValue('nhomHangId') : undefined),
          donViCoSo: g.donViCoSo || (dangMoSan ? formHang.getFieldValue('donViCoSo') : undefined) || 'Cái',
          loaiHang: (dangMoSan ? formHang.getFieldValue('loaiHang') : undefined) || 'THUONG',
          hinhAnh: anhTuOff || (dangMoSan ? formHang.getFieldValue('hinhAnh') : undefined) || null,
        };
        formHang.setFieldsValue(giaTriMoi);
        // Đảm bảo sau khi Modal mount hoàn chỉnh vẫn giữ đúng mã vạch & gợi ý
        setTimeout(() => formHang.setFieldsValue(giaTriMoi), 40);
        if (tuModalQuet) {
          setMoModalQuetMa(false);
        }
        const thongDiep =
          'Đã tự động lấy thông tin từ Open Food Facts — vui lòng chọn danh mục và nhập giá bán.';
        message.success(thongDiep);
        return {
          thanhCong: true,
          tenSanPham: g.tenHang,
          thongDiep,
        };
      }

      // Trường hợp 3: Không có trên cả DB lẫn Open Food Facts -> Vẫn điền sẵn chính xác Mã vạch
      setGoiYOpenFoodFacts(null);
      formHang.setFieldsValue({ maVach: mv });
      setTimeout(() => formHang.setFieldsValue({ maVach: mv }), 40);
      if (tuModalQuet) {
        setMoModalQuetMa(false);
      }
      const thongDiep = 'Chưa có dữ liệu tự động cho mã này, vui lòng nhập tên và giá bán.';
      message.info(thongDiep);
      setTimeout(() => {
        inputTenHangRef.current?.focus();
      }, 120);
      return {
        thanhCong: true,
        thongDiep,
      };
    } catch {
      setGoiYOpenFoodFacts(null);
      if (!moHangModal || hangDangSua) {
        setHangDangSua(null);
        setDonViQuyDoiForm([]);
        formHang.resetFields();
        setMoHangModal(true);
      }
      formHang.setFieldsValue({ maVach: mv });
      setTimeout(() => formHang.setFieldsValue({ maVach: mv }), 40);
      const thongDiep = 'Chưa có dữ liệu tự động cho mã này, vui lòng nhập tên và giá bán.';
      message.info(thongDiep);
      setTimeout(() => {
        inputTenHangRef.current?.focus();
      }, 120);
      return { thanhCong: true, thongDiep };
    } finally {
      setDangQuetMa(false);
    }
  };

  // Nâng vòng đời WebSocket máy quét điện thoại lên mức trang Danh mục -> giữ kết nối liên tục
  const phienMayQuet = useMayQuetDanhMuc((ma) => xuLyQuetMaVachForm(ma, true));

  const dsHangLoc = useMemo(() => {
    return (hangHoa.data || []).filter((h) => {
      if (locNhom && h.nhomHangId !== locNhom) return false;
      if (locTrangThai && h.trangThai !== locTrangThai) return false;
      return true;
    });
  }, [hangHoa.data, locNhom, locTrangThai]);

  const dsNhomLoc = useMemo(() => {
    const q = tuKhoa.trim().toLowerCase();
    return (nhomHang.data || []).filter((n) => {
      if (locTrangThai && (n.trangThai || 'DANG_BAN') !== locTrangThai) return false;
      if (!q) return true;
      return n.maNhom.toLowerCase().includes(q) || n.tenNhom.toLowerCase().includes(q);
    });
  }, [nhomHang.data, tuKhoa, locTrangThai]);

  const xuLyLuuHang = async () => {
    const vals = await formHang.validateFields();
    const dsQuyDoiHopLe = donViQuyDoiForm
      .filter((d) => d.tenDv.trim() && d.heSoQuyDoi > 0)
      .map((d) => ({
        id: d.id,
        tenDv: d.tenDv.trim(),
        heSoQuyDoi: Number(d.heSoQuyDoi),
        giaBan: Number(d.giaBan ?? 0),
        giaNhap: Number(d.giaNhap ?? 0),
        maVach: d.maVach.trim() || undefined,
      }));
    const hinhAnhPayload =
      vals.hinhAnh && String(vals.hinhAnh).trim() ? String(vals.hinhAnh).trim() : null;
    if (hangDangSua) {
      await capNhatHangHoa.mutateAsync({
        id: hangDangSua.id,
        body: {
          tenHang: vals.tenHang,
          maVach: vals.maVach || undefined,
          hinhAnh: hinhAnhPayload,
          hienThiOnline: vals.hienThiOnline !== false,
          nhomHangId: vals.nhomHangId,
          loaiHang: vals.loaiHang,
          donViCoSo: vals.donViCoSo,
          tonToiThieu: Number(vals.tonToiThieu ?? 0),
          donViQuyDoiList: dsQuyDoiHopLe,
        },
      });
    } else {
      await taoHangHoa.mutateAsync({
        tenHang: vals.tenHang,
        maVach: vals.maVach || undefined,
        hinhAnh: hinhAnhPayload,
        hienThiOnline: vals.hienThiOnline !== false,
        nhomHangId: vals.nhomHangId,
        loaiHang: vals.loaiHang || 'THUONG',
        donViCoSo: vals.donViCoSo || 'Cái',
        giaBan: Number(vals.giaBanCoSo),
        giaBanCoSo: Number(vals.giaBanCoSo),
        tonToiThieu: Number(vals.tonToiThieu ?? 5),
        donViQuyDoiList: dsQuyDoiHopLe,
      });
    }
    formHang.resetFields();
    setHangDangSua(null);
    setDonViQuyDoiForm([]);
    setMoHangModal(false);
  };

  const moModalQuyDoiRieng = (r: HangHoaQt) => {
    setHangQuyDoiModal(r);
    setDsQuyDoiRieng(
      r.donViQuyDoi
        .filter((d) => !d.laCoSo)
        .map((d) => ({
          key: d.id,
          id: d.id,
          tenDv: d.tenDV,
          heSoQuyDoi: d.heSoQuyDoi,
          giaBan: d.giaBan,
          giaNhap: d.giaNhap ?? 0,
          maVach: d.maVach || '',
        })),
    );
  };

  const xuLyLuuQuyDoiRieng = async () => {
    if (!hangQuyDoiModal) return;
    for (const d of dsQuyDoiRieng) {
      if (!d.tenDv.trim()) {
        message.warning('Vui lòng nhập đầy đủ Tên đơn vị quy đổi');
        return;
      }
      if (d.heSoQuyDoi <= 0) {
        message.warning(`Hệ số quy đổi của "${d.tenDv}" phải lớn hơn 0`);
        return;
      }
    }
    await capNhatDonViQuyDoi.mutateAsync({
      hangHoaId: hangQuyDoiModal.id,
      danhSach: dsQuyDoiRieng.map((d) => ({
        id: d.id,
        tenDv: d.tenDv.trim(),
        heSoQuyDoi: Number(d.heSoQuyDoi),
        giaBan: Number(d.giaBan ?? 0),
        giaNhap: Number(d.giaNhap ?? 0),
        maVach: d.maVach.trim() || undefined,
      })),
    });
    setHangQuyDoiModal(null);
  };

  const xuLyLuuNhom = async () => {
    const vals = await formNhom.validateFields();
    const hinhAnhMacDinh =
      vals.hinhAnhMacDinh && String(vals.hinhAnhMacDinh).trim()
        ? String(vals.hinhAnhMacDinh).trim()
        : null;
    if (nhomDangSua) {
      await capNhatNhomHang.mutateAsync({
        id: nhomDangSua.id,
        tenNhom: vals.tenNhom,
        moTa: vals.moTa,
        hinhAnhMacDinh,
        mucCanhBao1: Number(vals.mucCanhBao1 ?? 30),
        mucCanhBao2: Number(vals.mucCanhBao2 ?? 7),
      });
    } else {
      await taoNhomHang.mutateAsync({
        tenNhom: vals.tenNhom,
        moTa: vals.moTa,
        hinhAnhMacDinh,
        mucCanhBao1: Number(vals.mucCanhBao1 ?? 30),
        mucCanhBao2: Number(vals.mucCanhBao2 ?? 7),
      });
    }
    formNhom.resetFields();
    setNhomDangSua(null);
    setMoNhomModal(false);
  };

  const xuLyDoiGia = async () => {
    if (!donViDoiGia) return;
    const vals = await formGia.validateFields();
    await doiGia.mutateAsync({
      donViId: donViDoiGia.donVi.id,
      giaMoi: Number(vals.giaMoi),
      lyDo: vals.lyDo,
    });
    formGia.resetFields();
    setDonViDoiGia(null);
  };

  return (
    <div>
      <Card className="qt-bento-table-card" bordered={false}>
        <div className="qt-filter-bar">
          <Space wrap>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Tìm mã, tên, mã vạch..."
              style={{ width: 240 }}
              value={tuKhoa}
              onChange={(e) => setTuKhoa(e.target.value)}
            />
            <Select
              allowClear
              placeholder="Lọc nhóm hàng"
              style={{ width: 180 }}
              value={locNhom}
              onChange={setLocNhom}
              options={(nhomHang.data || []).map((n) => ({ value: n.id, label: n.tenNhom }))}
            />
            <Select
              allowClear
              placeholder="Trạng thái"
              style={{ width: 150 }}
              value={locTrangThai}
              onChange={setLocTrangThai}
              options={[
                { value: 'DANG_BAN', label: layNhanTrangThai('DANG_BAN').nhan },
                { value: 'NGUNG_BAN', label: layNhanTrangThai('NGUNG_BAN').nhan },
              ]}
            />
            {(tuKhoa || locNhom || locTrangThai) && (
              <Button
                onClick={() => {
                  setTuKhoa('');
                  setLocNhom(undefined);
                  setLocTrangThai(undefined);
                }}
              >
                Xóa lọc
              </Button>
            )}
          </Space>
          <Segmented
            value={xemThungRac ? 'thung-rac' : 'dang-dung'}
            onChange={(val) => setXemThungRac(val === 'thung-rac')}
            options={[
              { label: 'Đang sử dụng', value: 'dang-dung' },
              { label: 'Thùng rác', value: 'thung-rac' },
            ]}
          />
        </div>
        <Tabs
          items={[
            {
              key: 'hang-hoa',
              label: `Hàng hóa (${dsHangLoc.length})`,
              children: (
                <div>
                  <div
                    style={{
                      marginBottom: 12,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 260 }}>
                      {canhBaoTrungMa && (
                        <Alert
                          type="warning"
                          showIcon
                          closable
                          onClose={() => setCanhBaoTrungMa(null)}
                          message={`Mã vạch ${canhBaoTrungMa.maVach} đã thuộc sản phẩm "${canhBaoTrungMa.tenHang}" (${canhBaoTrungMa.maHang})`}
                          action={
                            <Button
                              size="small"
                              type="primary"
                              style={{ background: '#0D3B2E', borderColor: '#0D3B2E' }}
                              onClick={() => moFormSuaTuSanPhamNoiBo(canhBaoTrungMa)}
                            >
                              Mở xem / sửa
                            </Button>
                          }
                        />
                      )}
                    </div>
                    <Space wrap>
                      {phienMayQuet.trangThaiDt === 'connected' && (
                        <Space size={6}>
                          <Tag
                            color="green"
                            icon={<MobileOutlined />}
                            style={{
                              marginInlineEnd: 0,
                              padding: '4px 10px',
                              borderRadius: 999,
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                            onClick={() => setMoModalQuetMa(true)}
                          >
                            Máy quét ĐT: Đã kết nối
                            {phienMayQuet.tenThietBi ? ` (${phienMayQuet.tenThietBi})` : ''}
                          </Tag>
                          <Button
                            size="small"
                            danger
                            icon={<DisconnectOutlined />}
                            onClick={phienMayQuet.ngatKetNoi}
                          >
                            Ngắt kết nối
                          </Button>
                        </Space>
                      )}
                      <Button
                        icon={<ScanOutlined />}
                        onClick={() => setMoModalQuetMa(true)}
                        style={{
                          borderColor: '#0D3B2E',
                          color: '#0D3B2E',
                          background: '#ECFDF3',
                          fontWeight: 600,
                        }}
                      >
                        Quét mã vạch
                      </Button>
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={() => {
                          setHangDangSua(null);
                          setDonViQuyDoiForm([]);
                          setGoiYOpenFoodFacts(null);
                          setCanhBaoTrungMa(null);
                          formHang.resetFields();
                          setMoHangModal(true);
                        }}
                      >
                        Thêm hàng hóa
                      </Button>
                    </Space>
                  </div>
                  <Table<HangHoaQt>
                    rowKey="id"
                    loading={hangHoa.isLoading}
                    dataSource={dsHangLoc}
                    pagination={{ pageSize: 10 }}
                    scroll={{ x: 980 }}
                    columns={[
                      {
                        title: 'Sản phẩm',
                        dataIndex: 'tenHang',
                        width: 310,
                        render: (_, r) => (
                          <OAnhSanPham
                            ten={r.tenHang}
                            ma={r.maHang}
                            anhUrl={r.hinhAnh}
                            maNhom={r.maNhom}
                            tenNhom={r.tenNhom}
                            hinhAnhMacDinhNhom={r.hinhAnhMacDinhNhom}
                            phuDe={`${r.maHang}${r.tenNhom ? ` · ${r.tenNhom}` : ''}${r.maVach ? ` · ${r.maVach}` : ''}`}
                          />
                        ),
                      },
                      {
                        title: 'Loại',
                        dataIndex: 'loaiHang',
                        width: 125,
                        render: (v) => <ChipTrangThai ma={v} bienThe="neutral" />,
                      },
                      {
                        title: 'Đơn vị & Giá bán',
                        key: 'donVi',
                        render: (_, r) => (
                          <Space direction="vertical" size={2}>
                            {r.donViQuyDoi.map((dv) => (
                              <Space key={dv.id} size={6}>
                                <span className="so-tien">
                                  {dv.tenDV} (×{dv.heSoQuyDoi}):{' '}
                                  <strong>{dinhDangTienVnd(dv.giaBan)}</strong>
                                </span>
                                <Button
                                  size="small"
                                  type="link"
                                  icon={<EditOutlined />}
                                  onClick={() => {
                                    setDonViDoiGia({ donVi: dv, tenHang: r.tenHang });
                                    formGia.setFieldsValue({ giaMoi: dv.giaBan, lyDo: '' });
                                  }}
                                >
                                  Đổi giá
                                </Button>
                              </Space>
                            ))}
                          </Space>
                        ),
                      },
                      {
                        title: xemThungRac ? 'Đã xóa lúc' : 'Trạng thái',
                        dataIndex: xemThungRac ? 'daXoaLuc' : 'trangThai',
                        width: 155,
                        render: (v: string, r) => {
                          if (xemThungRac) return v ? dinhDangNgayGioVn(v) : '—';
                          return (
                            <Space direction="vertical" size={4}>
                              <ChipTrangThai ma={v} />
                              <Tag
                                color={r.hienThiOnline !== false ? 'green' : 'default'}
                                icon={<GlobalOutlined />}
                                style={{ margin: 0, fontSize: 11, borderRadius: 999 }}
                              >
                                {r.hienThiOnline !== false ? 'Hiển thị Web' : 'Ẩn trên Web'}
                              </Tag>
                              {r.trangThaiNhom === 'NGUNG_BAN' && (
                                <ChipTrangThai ma="NGUNG_BAN" nhanTuyChinh="Nhóm ngừng bán" bienThe="danger" />
                              )}
                            </Space>
                          );
                        },
                      },
                      {
                        title: 'Thao tác',
                        width: 195,
                        render: (_, r) =>
                          xemThungRac ? (
                            <Space size={4} wrap>
                              <Button
                                size="small"
                                type="primary"
                                icon={<RollbackOutlined />}
                                onClick={() => khoiPhucHangHoa.mutate(r.id)}
                              >
                                Khôi phục
                              </Button>
                              <Popconfirm
                                title="Xóa vĩnh viễn hàng hóa này?"
                                description="Mục này sẽ bị xóa khỏi danh mục quản lý và không thể khôi phục. Dữ liệu lịch sử hóa đơn/báo cáo cũ vẫn được giữ nguyên."
                                okText="Xóa vĩnh viễn"
                                cancelText="Hủy"
                                okButtonProps={{ danger: true }}
                                onConfirm={() => xoaVinhVienHangHoa.mutate(r.id)}
                              >
                                <Button size="small" danger icon={<DeleteOutlined />}>
                                  Xóa vĩnh viễn
                                </Button>
                              </Popconfirm>
                            </Space>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                              <Space size={4}>
                                <Button
                                  size="small"
                                  icon={<EditOutlined />}
                                  onClick={() => {
                                    setHangDangSua(r);
                                    setCheDoNhapAnh(
                                      r.hinhAnh && !r.hinhAnh.startsWith('/uploads/')
                                        ? 'URL'
                                        : 'UPLOAD',
                                    );
                                      formHang.setFieldsValue({
                                        maHang: r.maHang,
                                        tenHang: r.tenHang,
                                        maVach: r.maVach,
                                        hinhAnh: r.hinhAnh ?? null,
                                        hienThiOnline: r.hienThiOnline !== false,
                                        nhomHangId: r.nhomHangId,
                                        loaiHang: r.loaiHang,
                                        donViCoSo: r.donViCoSo,
                                        tonToiThieu: r.tonToiThieu,
                                      });
                                    setDonViQuyDoiForm(
                                      r.donViQuyDoi
                                        .filter((d) => !d.laCoSo)
                                        .map((d) => ({
                                          key: d.id,
                                          id: d.id,
                                          tenDv: d.tenDV,
                                          heSoQuyDoi: d.heSoQuyDoi,
                                          giaBan: d.giaBan,
                                          giaNhap: d.giaNhap ?? 0,
                                          maVach: d.maVach || '',
                                        })),
                                    );
                                    setMoHangModal(true);
                                  }}
                                >
                                  Sửa
                                </Button>
                                <Button
                                  size="small"
                                  icon={<SwapOutlined />}
                                  onClick={() => moModalQuyDoiRieng(r)}
                                >
                                  Quy đổi ĐVT
                                </Button>
                              </Space>
                              <Space size={4}>
                                <Popconfirm
                                  title={
                                    r.trangThai === 'DANG_BAN'
                                      ? 'Chuyển hàng này sang Ngừng bán?'
                                      : 'Mở bán lại hàng này?'
                                  }
                                  onConfirm={() =>
                                    capNhatHangHoa.mutate({
                                      id: r.id,
                                      body: {
                                        trangThai: r.trangThai === 'DANG_BAN' ? 'NGUNG_BAN' : 'DANG_BAN',
                                      },
                                    })
                                  }
                                >
                                  <Button
                                    size="small"
                                    danger={r.trangThai === 'DANG_BAN'}
                                    icon={<StopOutlined />}
                                  >
                                    {r.trangThai === 'DANG_BAN' ? 'Ngừng' : 'Mở bán'}
                                  </Button>
                                </Popconfirm>
                                <Popconfirm
                                  title="Chuyển hàng hóa vào Thùng rác?"
                                  description="Có thể khôi phục trong mục Thùng rác."
                                  onConfirm={() => xoaMemHangHoa.mutate(r.id)}
                                >
                                  <Button size="small" danger icon={<DeleteOutlined />}>
                                    Xóa
                                  </Button>
                                </Popconfirm>
                              </Space>
                            </div>
                          ),
                      },
                    ]}
                  />
                </div>
              ),
            },
            {
              key: 'nhom-hang',
              label: `Nhóm hàng (${dsNhomLoc.length})`,
              children: (
                <div>
                  <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end' }}>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => {
                        setNhomDangSua(null);
                        formNhom.resetFields();
                        setMoNhomModal(true);
                      }}
                    >
                      Thêm nhóm hàng
                    </Button>
                  </div>
                  <Table<NhomHangQt>
                    size="small"
                    rowKey="id"
                    loading={nhomHang.isLoading}
                    dataSource={dsNhomLoc}
                    pagination={{ pageSize: 10 }}
                    columns={[
                      { title: 'Mã nhóm', dataIndex: 'maNhom', width: 120 },
                      {
                        title: 'Tên nhóm hàng & Ảnh đại diện',
                        dataIndex: 'tenNhom',
                        render: (_, r) => (
                          <Space size={10}>
                            <ProductImage
                              tenSanPham={r.tenNhom}
                              hinhAnhMacDinhNhom={r.hinhAnhMacDinh}
                              maNhom={r.maNhom}
                              tenNhom={r.tenNhom}
                              kichThuoc={40}
                              boGoc={10}
                            />
                            <div>
                              <div style={{ fontWeight: 600 }}>{r.tenNhom}</div>
                              {r.moTa && (
                                <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                                  {r.moTa}
                                </div>
                              )}
                            </div>
                          </Space>
                        ),
                      },
                      { title: 'Số mặt hàng', dataIndex: 'soHangHoa', align: 'right', width: 120 },
                      {
                        title: 'Cảnh báo hạn mặc định (ngày)',
                        key: 'cb',
                        width: 210,
                        render: (_, r) => `Mức 1: ${r.mucCanhBao1} | Mức 2: ${r.mucCanhBao2}`,
                      },
                      {
                        title: xemThungRac ? 'Đã xóa lúc' : 'Trạng thái',
                        dataIndex: xemThungRac ? 'daXoaLuc' : 'trangThai',
                        width: 135,
                        render: (v: string) => {
                          if (xemThungRac) return v ? dinhDangNgayGioVn(v) : '—';
                          const t = layNhanTrangThai(v || 'DANG_BAN');
                          return <Tag color={t.mau}>{t.nhan}</Tag>;
                        },
                      },
                      {
                        title: 'Thao tác',
                        width: 136,
                        render: (_, r) =>
                          xemThungRac ? (
                            <Space direction="vertical" size={4} style={{ width: '100%' }}>
                              <Button
                                size="small"
                                block
                                type="primary"
                                icon={<RollbackOutlined />}
                                onClick={() => khoiPhucNhomHang.mutate(r.id)}
                              >
                                Khôi phục
                              </Button>
                              <Popconfirm
                                title="Xóa vĩnh viễn nhóm hàng này?"
                                description="Nhóm hàng sẽ bị xóa khỏi danh mục quản lý và không thể khôi phục. Dữ liệu lịch sử hóa đơn/báo cáo cũ vẫn được giữ nguyên."
                                okText="Xóa vĩnh viễn"
                                cancelText="Hủy"
                                okButtonProps={{ danger: true }}
                                onConfirm={() => xoaVinhVienNhomHang.mutate(r.id)}
                              >
                                <Button size="small" block danger icon={<DeleteOutlined />}>
                                  Xóa vĩnh viễn
                                </Button>
                              </Popconfirm>
                            </Space>
                          ) : (
                            <Space direction="vertical" size={4} style={{ width: '100%' }}>
                              <Button
                                size="small"
                                block
                                icon={<EditOutlined />}
                                onClick={() => {
                                  setNhomDangSua(r);
                                  formNhom.setFieldsValue(r);
                                  setMoNhomModal(true);
                                }}
                              >
                                Sửa
                              </Button>
                              <Popconfirm
                                title={
                                  (r.trangThai || 'DANG_BAN') === 'DANG_BAN'
                                    ? `Ngừng bán danh mục "${r.tenNhom}"?`
                                    : `Mở bán lại danh mục "${r.tenNhom}"?`
                                }
                                description={
                                  (r.trangThai || 'DANG_BAN') === 'DANG_BAN'
                                    ? `Toàn bộ ${r.soHangHoa} sản phẩm thuộc danh mục này sẽ tự động bị chặn bán trên máy POS.`
                                    : 'Các sản phẩm đang bán trong danh mục này sẽ được phép bán trở lại trên POS.'
                                }
                                onConfirm={() =>
                                  capNhatNhomHang.mutate({
                                    id: r.id,
                                    trangThai:
                                      (r.trangThai || 'DANG_BAN') === 'DANG_BAN'
                                        ? 'NGUNG_BAN'
                                        : 'DANG_BAN',
                                  })
                                }
                              >
                                <Button
                                  size="small"
                                  block
                                  danger={(r.trangThai || 'DANG_BAN') === 'DANG_BAN'}
                                  icon={<StopOutlined />}
                                >
                                  {(r.trangThai || 'DANG_BAN') === 'DANG_BAN' ? 'Ngừng' : 'Mở bán'}
                                </Button>
                              </Popconfirm>
                              <Popconfirm
                                title="Chuyển nhóm hàng vào Thùng rác?"
                                onConfirm={() => xoaMemNhomHang.mutate(r.id)}
                              >
                                <Button size="small" block danger icon={<DeleteOutlined />}>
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
          ]}
        />
      </Card>

      <MayQuetDanhMucModal
        open={moModalQuetMa}
        onClose={() => setMoModalQuetMa(false)}
        dangTraCuu={dangQuetMa}
        phienMayQuet={phienMayQuet}
        onQuetThanhCong={(ma) => xuLyQuetMaVachForm(ma, true)}
      />

      <Modal
        title={hangDangSua ? `Cập nhật hàng hóa: ${hangDangSua.tenHang}` : 'Thêm hàng hóa mới'}
        open={moHangModal}
        width={820}
        style={{ maxWidth: 'calc(100vw - 32px)' }}
        onCancel={() => {
          setMoHangModal(false);
          setHangDangSua(null);
          setGoiYOpenFoodFacts(null);
          setCanhBaoTrungMa(null);
        }}
        onOk={() => void xuLyLuuHang()}
        confirmLoading={taoHangHoa.isPending || capNhatHangHoa.isPending}
      >
        {canhBaoTrungMa && !hangDangSua && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message={`Mã vạch này đã thuộc sản phẩm "${canhBaoTrungMa.tenHang}"`}
            description={`Mã hàng: ${canhBaoTrungMa.maHang} · Giá bán: ${dinhDangTienVnd(canhBaoTrungMa.giaBan)}`}
            action={
              <Button
                size="small"
                type="primary"
                style={{ background: '#0D3B2E', borderColor: '#0D3B2E' }}
                onClick={() => moFormSuaTuSanPhamNoiBo(canhBaoTrungMa)}
              >
                Mở xem / sửa
              </Button>
            }
          />
        )}
        {goiYOpenFoodFacts && !hangDangSua && (
          <div
            style={{
              marginBottom: 14,
              padding: 12,
              borderRadius: 12,
              border: '1px solid #BBF7D0',
              background: '#ECFDF3',
              display: 'flex',
              gap: 12,
              alignItems: 'center',
            }}
          >
            {(goiYOpenFoodFacts.imageUrl || goiYOpenFoodFacts.anhUrl) && (
              <ProductImage
                tenSanPham={goiYOpenFoodFacts.tenHang}
                hinhAnh={goiYOpenFoodFacts.imageUrl || goiYOpenFoodFacts.anhUrl}
                kichThuoc={56}
                boGoc={10}
              />
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#0D3B2E' }}>
                Gợi ý từ Open Food Facts (chưa lưu vào kho)
              </div>
              {goiYOpenFoodFacts.thuongHieu && (
                <div style={{ fontSize: 12, color: '#15803D' }}>
                  Thương hiệu: <strong>{goiYOpenFoodFacts.thuongHieu}</strong>
                </div>
              )}
              {goiYOpenFoodFacts.moTa && (
                <div style={{ fontSize: 12, color: '#334155', marginTop: 2 }}>
                  {goiYOpenFoodFacts.moTa}
                </div>
              )}
            </div>
          </div>
        )}
        <Form form={formHang} layout="vertical">
          <Form.Item name="tenHang" label="Tên hàng hóa" rules={[{ required: true }]}>
            <Input ref={inputTenHangRef} placeholder="Nước suối Aquafina 500ml" />
          </Form.Item>
          <Form.Item name="nhomHangId" label="Nhóm hàng" rules={[{ required: true }]}>
            <Select
              options={(nhomHang.data || []).map((n) => ({ value: n.id, label: n.tenNhom }))}
              placeholder="Chọn nhóm hàng"
            />
          </Form.Item>
          <Form.Item
            label="Mã vạch (Quét USB, điện thoại, camera hoặc nhấn Enter để tự điền)"
            extra="Nhấn Enter sau khi quét hoặc bấm Quét mã để tự động lấy thông tin gợi ý"
          >
            <Space.Compact style={{ width: '100%' }}>
              <Form.Item name="maVach" noStyle>
                <Input
                  placeholder="893... (nhấn Enter để tra cứu)"
                  prefix={<BarcodeOutlined />}
                  onPressEnter={(e) => {
                    e.preventDefault();
                    void xuLyQuetMaVachForm((e.target as HTMLInputElement).value, false);
                  }}
                  disabled={dangQuetMa}
                />
              </Form.Item>
              <Button
                icon={<ScanOutlined />}
                loading={dangQuetMa}
                onClick={() => setMoModalQuetMa(true)}
                style={{
                  borderColor: '#0D3B2E',
                  color: '#0D3B2E',
                  background: '#ECFDF3',
                  fontWeight: 600,
                }}
              >
                Quét mã
              </Button>
            </Space.Compact>
          </Form.Item>
          <Form.Item
            label="Ảnh sản phẩm (Tự động từ mã vạch / Tải ảnh từ máy / Dán link URL)"
            style={{ marginBottom: 14 }}
          >
            <Form.Item name="hinhAnh" noStyle>
              <Input type="hidden" />
            </Form.Item>
            <div
              style={{
                padding: 12,
                borderRadius: 14,
                border: '1px solid var(--ds-border)',
                background: 'var(--ds-bg-subtle)',
                display: 'flex',
                gap: 14,
                alignItems: 'flex-start',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <ProductImage
                  tenSanPham={tenHangForm || 'Xem trước sản phẩm'}
                  hinhAnh={hinhAnhXemTruoc}
                  hinhAnhMacDinhNhom={nhomDangChonObj?.hinhAnhMacDinh}
                  maNhom={nhomDangChonObj?.maNhom}
                  tenNhom={nhomDangChonObj?.tenNhom}
                  kichThuoc={84}
                  boGoc={14}
                />
                <Tag
                  color={hinhAnhXemTruoc ? 'green' : 'default'}
                  style={{ margin: 0, fontSize: 11, borderRadius: 999 }}
                >
                  {hinhAnhXemTruoc ? 'Ảnh riêng SP' : 'Ảnh dự phòng DM'}
                </Tag>
              </div>

              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <Segmented
                    size="small"
                    value={cheDoNhapAnh}
                    onChange={(v) => setCheDoNhapAnh(v as 'UPLOAD' | 'URL')}
                    options={[
                      {
                        value: 'UPLOAD',
                        label: (
                          <span>
                            <UploadOutlined /> Tải ảnh từ máy
                          </span>
                        ),
                      },
                      {
                        value: 'URL',
                        label: (
                          <span>
                            <LinkOutlined /> Dán link URL
                          </span>
                        ),
                      },
                    ]}
                  />
                  {hinhAnhXemTruoc && (
                    <Button
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => formHang.setFieldValue('hinhAnh', null)}
                    >
                      Xóa ảnh
                    </Button>
                  )}
                </div>

                {cheDoNhapAnh === 'UPLOAD' ? (
                  <Upload.Dragger
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    showUploadList={false}
                    disabled={dangTaiAnhLen}
                    beforeUpload={(file) => {
                      void xuLyUploadFileAnhSanPham(file);
                      return false;
                    }}
                    style={{ padding: '6px 10px', borderRadius: 12 }}
                  >
                    <div style={{ fontSize: 12.5, fontWeight: 600, color: '#0D3B2E' }}>
                      {dangTaiAnhLen
                        ? 'Đang tải ảnh lên máy chủ...'
                        : 'Kéo thả hoặc bấm để chọn file ảnh (JPG, PNG, WEBP ≤ 5MB)'}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--ds-text-secondary)', marginTop: 2 }}>
                      Để trống sẽ tự động dùng bộ ảnh minh họa sạch đẹp theo Nhóm hàng
                    </div>
                  </Upload.Dragger>
                ) : (
                  <Input
                    allowClear
                    prefix={<LinkOutlined />}
                    placeholder="https://images.openfoodfacts.org/... hoặc /uploads/products/..."
                    value={hinhAnhXemTruoc || ''}
                    onChange={(e) =>
                      formHang.setFieldValue('hinhAnh', e.target.value || null)
                    }
                  />
                )}
              </div>
            </div>
          </Form.Item>

          <Form.Item name="loaiHang" label="Loại hàng" initialValue="THUONG">
            <Select
              options={[
                { value: 'THUONG', label: layNhanTrangThai('THUONG').nhan },
                { value: 'CAN_KY', label: layNhanTrangThai('CAN_KY').nhan },
                { value: 'COMBO', label: layNhanTrangThai('COMBO').nhan },
              ]}
            />
          </Form.Item>
          <Form.Item name="donViCoSo" label="Đơn vị cơ sở" initialValue="Cái" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="tonToiThieu" label="Tồn tối thiểu cảnh báo" initialValue={5}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="hienThiOnline"
            label="Hiển thị trên Website bán hàng (KeyMart Online)"
            valuePropName="checked"
            initialValue={true}
            extra="Bật để khách hàng nhìn thấy và đặt mua mặt hàng này trên Website KeyMart"
          >
            <Switch checkedChildren="Hiển thị trên Web" unCheckedChildren="Ẩn khỏi Web" />
          </Form.Item>
          {!hangDangSua && (
            <Form.Item name="giaBanCoSo" label="Giá bán cơ sở (đồng)" rules={[{ required: true }]}>
              <InputNumber min={0} step={500} style={{ width: '100%' }} />
            </Form.Item>
          )}
        </Form>

        <Divider orientation="left" style={{ margin: '12px 0' }}>
          Đơn vị quy đổi khác (VD: 1 Cọc = 6 Chai)
        </Divider>
        <Space direction="vertical" size={8} style={{ width: '100%' }}>
          <Button
            icon={<PlusOutlined />}
            onClick={() =>
              setDonViQuyDoiForm((prev) => [
                ...prev,
                {
                  key: `qd-${Date.now()}-${prev.length}`,
                  tenDv: '',
                  heSoQuyDoi: 6,
                  giaBan: 0,
                  giaNhap: 0,
                  maVach: '',
                },
              ])
            }
          >
            Thêm đơn vị quy đổi
          </Button>
          {donViQuyDoiForm.length > 0 && (
            <Table
              size="small"
              rowKey="key"
              pagination={false}
              scroll={{ x: 680 }}
              dataSource={donViQuyDoiForm}
              columns={[
                {
                  title: 'Tên ĐVT',
                  width: 110,
                  render: (_, r, idx) => (
                    <Input
                      size="small"
                      placeholder="Cọc / Thùng"
                      value={r.tenDv}
                      onChange={(e) =>
                        setDonViQuyDoiForm((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, tenDv: e.target.value } : x)),
                        )
                      }
                    />
                  ),
                },
                {
                  title: 'Hệ số QĐ',
                  width: 90,
                  render: (_, r, idx) => (
                    <InputNumber
                      size="small"
                      min={0.001}
                      step={1}
                      style={{ width: '100%' }}
                      value={r.heSoQuyDoi}
                      onChange={(v) =>
                        setDonViQuyDoiForm((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, heSoQuyDoi: Number(v ?? 1) } : x,
                          ),
                        )
                      }
                    />
                  ),
                },
                {
                  title: 'Giá bán (đ)',
                  width: 120,
                  render: (_, r, idx) => (
                    <InputNumber
                      size="small"
                      min={0}
                      step={1000}
                      style={{ width: '100%' }}
                      value={r.giaBan}
                      onChange={(v) =>
                        setDonViQuyDoiForm((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, giaBan: Number(v ?? 0) } : x)),
                        )
                      }
                    />
                  ),
                },
                {
                  title: 'Giá nhập (đ)',
                  width: 120,
                  render: (_, r, idx) => (
                    <InputNumber
                      size="small"
                      min={0}
                      step={1000}
                      style={{ width: '100%' }}
                      value={r.giaNhap}
                      onChange={(v) =>
                        setDonViQuyDoiForm((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, giaNhap: Number(v ?? 0) } : x)),
                        )
                      }
                    />
                  ),
                },
                {
                  title: 'Mã vạch (tùy chọn)',
                  width: 130,
                  render: (_, r, idx) => (
                    <Input
                      size="small"
                      placeholder="Tự sinh nếu trống"
                      value={r.maVach}
                      onChange={(e) =>
                        setDonViQuyDoiForm((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, maVach: e.target.value } : x)),
                        )
                      }
                    />
                  ),
                },
                {
                  title: '',
                  width: 45,
                  render: (_, r) => (
                    <Button
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() =>
                        setDonViQuyDoiForm((prev) => prev.filter((x) => x.key !== r.key))
                      }
                    />
                  ),
                },
              ]}
            />
          )}
        </Space>
      </Modal>

      <Modal
        title={`Đơn vị quy đổi: ${hangQuyDoiModal?.tenHang || ''} (Đơn vị gốc: ${hangQuyDoiModal?.donViCoSo || ''})`}
        open={Boolean(hangQuyDoiModal)}
        onCancel={() => setHangQuyDoiModal(null)}
        onOk={() => void xuLyLuuQuyDoiRieng()}
        okText="Lưu đơn vị quy đổi"
        confirmLoading={capNhatDonViQuyDoi.isPending}
        width={840}
        style={{ maxWidth: 'calc(100vw - 32px)' }}
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Button
            type="dashed"
            icon={<PlusOutlined />}
            onClick={() =>
              setDsQuyDoiRieng((prev) => [
                ...prev,
                {
                  key: `qd-r-${Date.now()}-${prev.length}`,
                  tenDv: '',
                  heSoQuyDoi: 6,
                  giaBan: 0,
                  giaNhap: 0,
                  maVach: '',
                },
              ])
            }
          >
            Thêm đơn vị quy đổi
          </Button>
          <Table
            size="small"
            rowKey="key"
            pagination={false}
            scroll={{ x: 720 }}
            dataSource={dsQuyDoiRieng}
            columns={[
              {
                title: 'Tên đơn vị',
                width: 120,
                render: (_, r, idx) => (
                  <Input
                    placeholder="Cọc / Lốc / Thùng"
                    value={r.tenDv}
                    onChange={(e) =>
                      setDsQuyDoiRieng((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, tenDv: e.target.value } : x)),
                      )
                    }
                  />
                ),
              },
              {
                title: `Hệ số (1 ĐVT = ? ${hangQuyDoiModal?.donViCoSo || 'cơ sở'})`,
                width: 130,
                render: (_, r, idx) => (
                  <InputNumber
                    min={0.001}
                    step={1}
                    style={{ width: '100%' }}
                    value={r.heSoQuyDoi}
                    onChange={(v) =>
                      setDsQuyDoiRieng((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, heSoQuyDoi: Number(v ?? 1) } : x,
                        ),
                      )
                    }
                  />
                ),
              },
              {
                title: 'Giá bán (đ)',
                width: 135,
                render: (_, r, idx) => (
                  <InputNumber
                    min={0}
                    step={1000}
                    style={{ width: '100%' }}
                    value={r.giaBan}
                    onChange={(v) =>
                      setDsQuyDoiRieng((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, giaBan: Number(v ?? 0) } : x)),
                      )
                    }
                  />
                ),
              },
              {
                title: 'Giá nhập (đ)',
                width: 135,
                render: (_, r, idx) => (
                  <InputNumber
                    min={0}
                    step={1000}
                    style={{ width: '100%' }}
                    value={r.giaNhap}
                    onChange={(v) =>
                      setDsQuyDoiRieng((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, giaNhap: Number(v ?? 0) } : x)),
                      )
                    }
                  />
                ),
              },
              {
                title: 'Mã vạch (tùy chọn)',
                width: 140,
                render: (_, r, idx) => (
                  <Input
                    placeholder="Tự sinh nếu trống"
                    value={r.maVach}
                    onChange={(e) =>
                      setDsQuyDoiRieng((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, maVach: e.target.value } : x)),
                      )
                    }
                  />
                ),
              },
              {
                title: '',
                width: 45,
                render: (_, r) => (
                  <Button
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() =>
                      setDsQuyDoiRieng((prev) => prev.filter((x) => x.key !== r.key))
                    }
                  />
                ),
              },
            ]}
          />
        </Space>
      </Modal>

      <Modal
        title={nhomDangSua ? `Sửa nhóm hàng: ${nhomDangSua.tenNhom}` : 'Thêm nhóm hàng mới'}
        open={moNhomModal}
        onCancel={() => {
          setMoNhomModal(false);
          setNhomDangSua(null);
        }}
        onOk={() => void xuLyLuuNhom()}
        confirmLoading={taoNhomHang.isPending || capNhatNhomHang.isPending}
      >
        <Form form={formNhom} layout="vertical">
          <Form.Item name="tenNhom" label="Tên nhóm hàng" rules={[{ required: true }]}>
            <Input placeholder="Đồ uống giải khát" />
          </Form.Item>
          <Form.Item name="moTa" label="Mô tả">
            <Input />
          </Form.Item>
          <Form.Item
            label="Ảnh đại diện mặc định cho Nhóm hàng (tùy chọn)"
            extra="Dùng làm ảnh dự phòng cho mọi sản phẩm chưa có ảnh riêng trong nhóm này"
          >
            <Space direction="vertical" size={8} style={{ width: '100%' }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <ProductImage
                  tenSanPham={tenNhomForm || nhomDangSua?.tenNhom || 'Nhóm hàng'}
                  hinhAnhMacDinhNhom={hinhAnhNhomForm}
                  maNhom={nhomDangSua?.maNhom}
                  tenNhom={tenNhomForm || nhomDangSua?.tenNhom}
                  kichThuoc={56}
                  boGoc={12}
                />
                <div style={{ flex: 1 }}>
                  <Form.Item name="hinhAnhMacDinh" noStyle>
                    <Select
                      allowClear
                      placeholder="Tự động nhận diện theo tên nhóm hàng (Khuyên dùng)"
                      options={[
                        ...DANH_SACH_ANH_DU_PHONG_DANH_MUC.map((item) => ({
                          value: `preset:${item.khoa}`,
                          label: `Minh họa KeyMart: ${item.tenHienThi}`,
                        })),
                        ...(hinhAnhNhomForm && !hinhAnhNhomForm.startsWith('preset:')
                          ? [
                              {
                                value: hinhAnhNhomForm,
                                label: `Ảnh tùy chỉnh: ${hinhAnhNhomForm}`,
                              },
                            ]
                          : []),
                      ]}
                    />
                  </Form.Item>
                  <Space size={8} style={{ marginTop: 6 }}>
                    <Upload
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      showUploadList={false}
                      beforeUpload={(file) => {
                        void xuLyUploadFileAnhNhom(file);
                        return false;
                      }}
                    >
                      <Button size="small" icon={<UploadOutlined />} loading={dangTaiAnhNhom}>
                        Tải ảnh riêng
                      </Button>
                    </Upload>
                    {hinhAnhNhomForm && (
                      <Button
                        size="small"
                        danger
                        onClick={() => formNhom.setFieldValue('hinhAnhMacDinh', null)}
                      >
                        Đặt lại tự động
                      </Button>
                    )}
                  </Space>
                </div>
              </div>
            </Space>
          </Form.Item>
          <Form.Item name="mucCanhBao1" label="Cảnh báo cận hạn mức 1 (ngày)" initialValue={30}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="mucCanhBao2" label="Cảnh báo cận hạn mức 2 (ngày)" initialValue={7}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Đổi giá: ${donViDoiGia?.tenHang || ''} (${donViDoiGia?.donVi.tenDV || ''})`}
        open={Boolean(donViDoiGia)}
        onCancel={() => setDonViDoiGia(null)}
        onOk={() => void xuLyDoiGia()}
        confirmLoading={doiGia.isPending}
      >
        <Form form={formGia} layout="vertical">
          <Form.Item name="giaMoi" label="Giá bán mới (đồng)" rules={[{ required: true }]}>
            <InputNumber min={0} step={500} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="lyDo" label="Lý do đổi giá" rules={[{ required: true }]}>
            <Input placeholder="Ví dụ: Cập nhật giá nhập mới từ NCC" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
