import React, { useEffect, useMemo, useState } from 'react';
import { DollarOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { layNhanTrangThai, layNhanTrangThaiDonHang } from '@sieuthi/shared';
import {
  Alert,
  Button,
  Descriptions,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { PhieuNhanHangQt } from '../../models/types';
import { dinhDangNgayGioVn, dinhDangTienVnd } from '../../models/utils/dinhDang';

interface DongNhapGiaForm {
  chiTietId: string;
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  donViCoSo: string;
  donViQuyDoi: {
    id: string;
    maDV: string;
    tenDV: string;
    heSoQuyDoi: number;
    laCoSo: boolean;
  }[];
  donViId?: string;
  heSoQuyDoi: number;
  slDat: number;
  slThieu: number;
  slLoi: number;
  slDatChuanCoSo: number;
  laSaiHang: boolean;
  donGia: number | null;
  thanhTien: number | null;
  nguonNhap: 'DON_GIA' | 'THANH_TIEN';
}

interface NhapGiaNccModalProps {
  open: boolean;
  phieu: PhieuNhanHangQt | null;
  dangLuu: boolean;
  onCancel: () => void;
  onLuuGia: (payload: {
    id: string;
    body: {
      chiTietList: {
        chiTietId: string;
        donViId?: string;
        donGia?: number;
        thanhTien?: number;
      }[];
      choPhepCapNhatLai?: boolean;
      ghiChu?: string;
    };
  }) => Promise<void>;
}

export const NhapGiaNccModal: React.FC<NhapGiaNccModalProps> = ({
  open,
  phieu,
  dangLuu,
  onCancel,
  onLuuGia,
}) => {
  const [dongList, setDongList] = useState<DongNhapGiaForm[]>([]);
  const [ghiChu, setGhiChu] = useState('');

  const laSuaLai = phieu?.trangThai === 'HOAN_TAT';

  useEffect(() => {
    if (!open || !phieu) return;
    setGhiChu('');
    setDongList(
      phieu.chiTietList.map((ct) => {
        const dsDv = ct.donViQuyDoi || [];
        const dvCoSo = dsDv.find((d) => d.laCoSo) || dsDv[0];
        const slDatChuan = ct.laSaiHang ? 0 : ct.slThucNhan;
        const coGiaCu = ct.giaNhap > 0;
        return {
          chiTietId: ct.id,
          hangHoaId: ct.hangHoaId,
          maHang: ct.maHang,
          tenHang: ct.tenHang,
          donViCoSo: ct.donViCoSo,
          donViQuyDoi: dsDv,
          donViId: dvCoSo?.id,
          heSoQuyDoi: dvCoSo?.heSoQuyDoi ?? 1,
          slDat: ct.slDat,
          slThieu: ct.slThieu,
          slLoi: ct.slLoi,
          slDatChuanCoSo: slDatChuan,
          laSaiHang: ct.laSaiHang,
          donGia: coGiaCu ? ct.giaNhap : null,
          thanhTien: coGiaCu ? Math.round(slDatChuan * ct.giaNhap) : null,
          nguonNhap: 'DON_GIA',
        };
      }),
    );
  }, [open, phieu]);

  const capNhatDonVi = (chiTietId: string, donViId: string) => {
    setDongList((prev) =>
      prev.map((d) => {
        if (d.chiTietId !== chiTietId) return d;
        const dv = d.donViQuyDoi.find((x) => x.id === donViId);
        const heSoMoi = dv?.heSoQuyDoi || 1;
        const slTheoDvtMoi = heSoMoi > 0 ? d.slDatChuanCoSo / heSoMoi : d.slDatChuanCoSo;
        if (d.thanhTien !== null && slTheoDvtMoi > 0) {
          return {
            ...d,
            donViId,
            heSoQuyDoi: heSoMoi,
            donGia: Math.round(d.thanhTien / slTheoDvtMoi),
          };
        }
        return { ...d, donViId, heSoQuyDoi: heSoMoi };
      }),
    );
  };

  const capNhatDonGia = (chiTietId: string, donGiaMoi: number | null) => {
    setDongList((prev) =>
      prev.map((d) => {
        if (d.chiTietId !== chiTietId) return d;
        if (donGiaMoi === null || donGiaMoi === undefined) {
          return { ...d, donGia: null, thanhTien: null, nguonNhap: 'DON_GIA' };
        }
        const slTheoDvt = d.heSoQuyDoi > 0 ? d.slDatChuanCoSo / d.heSoQuyDoi : d.slDatChuanCoSo;
        return {
          ...d,
          donGia: donGiaMoi,
          thanhTien: Math.round(slTheoDvt * donGiaMoi),
          nguonNhap: 'DON_GIA',
        };
      }),
    );
  };

  const capNhatThanhTien = (chiTietId: string, thanhTienMoi: number | null) => {
    setDongList((prev) =>
      prev.map((d) => {
        if (d.chiTietId !== chiTietId) return d;
        if (thanhTienMoi === null || thanhTienMoi === undefined) {
          return { ...d, donGia: null, thanhTien: null, nguonNhap: 'THANH_TIEN' };
        }
        const slTheoDvt = d.heSoQuyDoi > 0 ? d.slDatChuanCoSo / d.heSoQuyDoi : d.slDatChuanCoSo;
        const donGiaQuyDoi = slTheoDvt > 0 ? Math.round(thanhTienMoi / slTheoDvt) : 0;
        return {
          ...d,
          donGia: donGiaQuyDoi,
          thanhTien: Math.round(thanhTienMoi),
          nguonNhap: 'THANH_TIEN',
        };
      }),
    );
  };

  const tongTienPhaiTra = useMemo(
    () =>
      dongList.reduce(
        (sum, d) =>
          d.laSaiHang || d.slDatChuanCoSo <= 0 ? sum : sum + Math.round(d.thanhTien ?? 0),
        0,
      ),
    [dongList],
  );

  const xuLyXacNhan = async () => {
    if (!phieu) return;
    const dongCanNhap = dongList.filter((d) => !d.laSaiHang && d.slDatChuanCoSo > 0);
    for (const d of dongCanNhap) {
      if (d.donGia === null && d.thanhTien === null) {
        message.error(`Vui lòng nhập đơn giá hoặc thành tiền cho "${d.tenHang}"`);
        return;
      }
      if ((d.donGia ?? 0) < 0 || (d.thanhTien ?? 0) < 0) {
        message.error(`Giá nhập của "${d.tenHang}" không được âm`);
        return;
      }
    }

    await onLuuGia({
      id: phieu.id,
      body: {
        choPhepCapNhatLai: laSuaLai,
        ghiChu: ghiChu.trim() || undefined,
        chiTietList: dongCanNhap.map((d) =>
          d.nguonNhap === 'THANH_TIEN'
            ? {
                chiTietId: d.chiTietId,
                donViId: d.donViId,
                thanhTien: Math.round(d.thanhTien ?? 0),
              }
            : {
                chiTietId: d.chiTietId,
                donViId: d.donViId,
                donGia: Math.round(d.donGia ?? 0),
              },
        ),
      },
    });
    onCancel();
  };

  if (!phieu) return null;

  const nhanTrangThai = layNhanTrangThai(phieu.trangThai);
  const nhanKetQua = layNhanTrangThaiDonHang(phieu.ketQua);

  return (
    <Modal
      title={
        <Space>
          <DollarOutlined style={{ color: '#0d9488' }} />
          <span>
            {laSuaLai
              ? `Cập nhật lại giá NCC — Phiếu ${phieu.maPhieu}`
              : `Nhập giá nhà cung cấp báo — Phiếu ${phieu.maPhieu}`}
          </span>
        </Space>
      }
      open={open}
      onCancel={onCancel}
      width={1120}
      destroyOnClose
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
          <div>
            <Typography.Text type="secondary">
              Tổng tiền hàng đạt chuẩn phải trả NCC:{' '}
            </Typography.Text>
            <Typography.Text
              strong
              className="so-tien"
              style={{ fontSize: 18, color: '#0d9488' }}
            >
              {dinhDangTienVnd(tongTienPhaiTra)}
            </Typography.Text>
          </div>
          <Space>
            <Button onClick={onCancel}>Đóng</Button>
            <Popconfirm
              title={laSuaLai ? 'Xác nhận cập nhật lại giá nhập NCC?' : 'Xác nhận chốt giá nhập & công nợ NCC?'}
              description={`Tổng tiền công nợ cho hàng đạt chuẩn: ${dinhDangTienVnd(tongTienPhaiTra)}. Hệ thống sẽ cập nhật giá vốn các lô FEFO và ghi nhận sổ công nợ NCC.`}
              okText="Đồng ý chốt giá"
              cancelText="Hủy"
              onConfirm={() => void xuLyXacNhan()}
            >
              <Button type="primary" icon={<DollarOutlined />} loading={dangLuu}>
                {laSuaLai ? 'Lưu & Cập nhật lại giá' : 'Lưu & Xác nhận giá nhập'}
              </Button>
            </Popconfirm>
          </Space>
        </div>
      }
    >
      <Space direction="vertical" size={14} style={{ width: '100%' }}>
        <Alert
          type={laSuaLai ? 'warning' : 'info'}
          showIcon
          icon={<InfoCircleOutlined />}
          message={
            laSuaLai
              ? 'Phiếu đã chốt giá trước đó. Khi lưu lại, hệ thống sẽ cập nhật giá vốn lô và tự động ghi bút toán điều chỉnh chênh lệch công nợ (append-only).'
              : 'Chỉ tính tiền & công nợ dựa trên SỐ LƯỢNG HÀNG ĐẠT đã xác nhận (loại trừ hoàn toàn hàng thiếu, hàng lỗi và hàng sai). Bạn có thể gõ Đơn giá hoặc gõ thẳng Thành tiền dòng.'
          }
        />

        <Descriptions bordered size="small" column={4}>
          <Descriptions.Item label="Mã phiếu">{phieu.maPhieu}</Descriptions.Item>
          <Descriptions.Item label="Nhà cung cấp">{phieu.tenNcc}</Descriptions.Item>
          <Descriptions.Item label="Ngày nhận">
            {dinhDangNgayGioVn(phieu.ngayNhan)}
          </Descriptions.Item>
          <Descriptions.Item label="Trạng thái">
            <Space size={4}>
              <Tag color={nhanTrangThai.mau}>{nhanTrangThai.nhan}</Tag>
              <Tag color={nhanKetQua.mau}>{nhanKetQua.nhan}</Tag>
            </Space>
          </Descriptions.Item>
        </Descriptions>

        <Table<DongNhapGiaForm>
          size="small"
          rowKey="chiTietId"
          pagination={false}
          dataSource={dongList}
          scroll={{ x: 980 }}
          columns={[
            {
              title: 'Sản phẩm',
              width: 220,
              render: (_, r) => (
                <div>
                  <Typography.Text strong>{r.tenHang}</Typography.Text>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    {r.maHang} · ĐV cơ sở: {r.donViCoSo}
                    {r.laSaiHang && (
                      <Tag color="purple" style={{ marginLeft: 6 }}>
                        Sai hàng (không tính tiền)
                      </Tag>
                    )}
                  </div>
                </div>
              ),
            },
            {
              title: 'SL đặt',
              dataIndex: 'slDat',
              align: 'right',
              width: 75,
              render: (v: number) => <span className="so-tien">{v}</span>,
            },
            {
              title: 'Thiếu / Lỗi',
              align: 'right',
              width: 100,
              render: (_, r) => (
                <span className="so-tien" style={{ color: r.slThieu + r.slLoi > 0 ? '#dc2626' : '#64748b' }}>
                  {r.slThieu} / {r.slLoi}
                </span>
              ),
            },
            {
              title: 'SL hàng đạt tính tiền',
              align: 'right',
              width: 135,
              render: (_, r) => (
                <div>
                  <Typography.Text
                    strong
                    className="so-tien"
                    style={{ color: r.slDatChuanCoSo > 0 ? '#0d9488' : '#94a3b8', fontSize: 14 }}
                  >
                    {r.slDatChuanCoSo} {r.donViCoSo}
                  </Typography.Text>
                  {r.heSoQuyDoi > 1 && r.slDatChuanCoSo > 0 && (
                    <div style={{ fontSize: 11, color: '#64748b' }} className="so-tien">
                      = {Number((r.slDatChuanCoSo / r.heSoQuyDoi).toFixed(3))} ĐVT chọn
                    </div>
                  )}
                </div>
              ),
            },
            {
              title: 'ĐVT báo giá',
              width: 135,
              render: (_, r) =>
                r.donViQuyDoi.length > 1 ? (
                  <Select
                    size="small"
                    style={{ width: '100%' }}
                    disabled={r.laSaiHang || r.slDatChuanCoSo <= 0}
                    value={r.donViId}
                    onChange={(val) => capNhatDonVi(r.chiTietId, val)}
                    options={r.donViQuyDoi.map((dv) => ({
                      value: dv.id,
                      label: dv.laCoSo ? dv.tenDV : `${dv.tenDV} (×${dv.heSoQuyDoi})`,
                    }))}
                  />
                ) : (
                  <span>{r.donViCoSo}</span>
                ),
            },
            {
              title: 'Đơn giá NCC báo (đ)',
              width: 165,
              render: (_, r) => (
                <div>
                  <InputNumber
                    min={0}
                    step={500}
                    style={{ width: '100%' }}
                    disabled={r.laSaiHang || r.slDatChuanCoSo <= 0}
                    placeholder="Nhập đơn giá..."
                    value={r.donGia}
                    formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                    parser={(v) => Number((v || '').replace(/\./g, ''))}
                    onChange={(v) => capNhatDonGia(r.chiTietId, v === null ? null : Number(v))}
                  />
                  {r.heSoQuyDoi > 1 && (r.donGia ?? 0) > 0 && (
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }} className="so-tien">
                      Giá vốn: {dinhDangTienVnd(Math.round((r.donGia ?? 0) / r.heSoQuyDoi))}/{r.donViCoSo}
                    </div>
                  )}
                </div>
              ),
            },
            {
              title: 'Thành tiền dòng (đ)',
              width: 170,
              render: (_, r) => (
                <InputNumber
                  min={0}
                  step={1000}
                  style={{ width: '100%' }}
                  disabled={r.laSaiHang || r.slDatChuanCoSo <= 0}
                  placeholder="Hoặc gõ tổng tiền..."
                  value={r.thanhTien}
                  formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                  parser={(v) => Number((v || '').replace(/\./g, ''))}
                  onChange={(v) => capNhatThanhTien(r.chiTietId, v === null ? null : Number(v))}
                />
              ),
            },
          ]}
        />

        <Input
          placeholder="Ghi chú báo giá NCC (ví dụ: Theo hóa đơn VAT số ..., báo giá qua Zalo ngày ...)"
          value={ghiChu}
          onChange={(e) => setGhiChu(e.target.value)}
        />
      </Space>
    </Modal>
  );
};

