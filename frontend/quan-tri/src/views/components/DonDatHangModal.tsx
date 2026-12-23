import React, { useEffect, useMemo, useState } from 'react';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import {
  Button,
  Checkbox,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Typography,
  message,
} from 'antd';
import type { DonDatHangQt, HangHoaQt, NhaCungCapQt } from '../../models/types';
import { ProductImage } from './ProductImage';

export interface DongDatHangForm {
  key: string;
  hangHoaId: string;
  donViId?: string;
  heSoQuyDoi?: number;
  maHang: string;
  tenHang: string;
  donViCoSo: string;
  slDeXuat: number;
  slDat: number;
  daXemXet: boolean;
}

interface DonDatHangModalProps {
  open: boolean;
  onCancel: () => void;
  donDangSua?: DonDatHangQt | null;
  dongKhoiTao?: DongDatHangForm[];
  danhSachNcc: NhaCungCapQt[];
  danhSachHangHoa: HangHoaQt[];
  dangLuu: boolean;
  onLuuNhanh: (payload: {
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
  }) => Promise<void>;
}

export const DonDatHangModal: React.FC<DonDatHangModalProps> = ({
  open,
  onCancel,
  donDangSua,
  dongKhoiTao,
  danhSachNcc,
  danhSachHangHoa,
  dangLuu,
  onLuuNhanh,
}) => {
  const [nccId, setNccId] = useState<string | undefined>(undefined);
  const [ghiChu, setGhiChu] = useState<string>('');
  const [dongList, setDongList] = useState<DongDatHangForm[]>([]);
  const [hangThemId, setHangThemId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    setHangThemId(undefined);
    if (donDangSua) {
      setNccId(donDangSua.nccId);
      setGhiChu(donDangSua.ghiChu || '');
      setDongList(
        donDangSua.chiTietList.map((c, idx) => ({
          key: `${c.hangHoaId}-${idx}`,
          hangHoaId: c.hangHoaId,
          maHang: c.maHang,
          tenHang: c.tenHang,
          donViCoSo: c.donViCoSo,
          slDeXuat: c.slDeXuat,
          slDat: c.slDat,
          daXemXet: c.daXemXet,
        })),
      );
    } else {
      setNccId(undefined);
      setGhiChu('');
      setDongList(dongKhoiTao || []);
    }
  }, [open, donDangSua, dongKhoiTao]);

  const nccDangChon = useMemo(
    () => danhSachNcc.find((n) => n.id === nccId),
    [danhSachNcc, nccId],
  );

  // Chiều 1: Chọn NCC trước -> lọc danh sách mặt hàng thuộc NCC đó (liên kết 2 chiều, không lưu giá)
  const danhSachHangHoaLoc = useMemo(() => {
    if (!nccDangChon) {
      return danhSachHangHoa.map((h) => ({
        hangHoaId: h.id,
        maHang: h.maHang,
        tenHang: h.tenHang,
        donViCoSo: h.donViCoSo,
      }));
    }
    const lienKet = nccDangChon.hangHoaCungCap || [];
    return lienKet.map((h) => ({
      hangHoaId: h.hangHoaId,
      maHang: h.maHang,
      tenHang: h.tenHang,
      donViCoSo: h.donViCoSo,
    }));
  }, [nccDangChon, danhSachHangHoa]);

  // Chiều 2: Chọn Mặt hàng trước -> lọc NCC có cung ứng mặt hàng đó
  const hangHoaThamChieuId =
    hangThemId || (!nccId && dongList.length > 0 ? dongList[0].hangHoaId : undefined);
  const danhSachNccLoc = useMemo(() => {
    if (!hangHoaThamChieuId || donDangSua) {
      return danhSachNcc;
    }
    return danhSachNcc.filter((n) =>
      (n.hangHoaCungCap || []).some((h) => h.hangHoaId === hangHoaThamChieuId),
    );
  }, [danhSachNcc, hangHoaThamChieuId, donDangSua]);

  const themHang = () => {
    if (!hangThemId) return;
    const hh = danhSachHangHoa.find((h) => h.id === hangThemId);
    if (!hh) return;
    if (dongList.some((d) => d.hangHoaId === hh.id)) {
      message.info(`Mặt hàng "${hh.tenHang}" đã có trong đơn`);
      return;
    }
    const dvCoSo = hh.donViQuyDoi.find((d) => d.laCoSo) || hh.donViQuyDoi[0];
    setDongList((prev) => [
      ...prev,
      {
        key: `${hh.id}-${Date.now()}`,
        hangHoaId: hh.id,
        donViId: dvCoSo?.id,
        heSoQuyDoi: dvCoSo?.heSoQuyDoi ?? 1,
        maHang: hh.maHang,
        tenHang: hh.tenHang,
        donViCoSo: hh.donViCoSo,
        slDeXuat: 0,
        slDat: 10,
        daXemXet: true,
      },
    ]);
    setHangThemId(undefined);
  };

  const capNhatDong = (key: string, patch: Partial<DongDatHangForm>) => {
    setDongList((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  };

  const tongSoLuongCoSo = useMemo(
    () =>
      dongList.reduce(
        (sum, d) => sum + Number((d.slDat * (d.heSoQuyDoi ?? 1)).toFixed(3)),
        0,
      ),
    [dongList],
  );

  const guiForm = async (guiNgay?: 'ZALO' | 'PDF') => {
    if (!nccId) {
      message.warning('Vui lòng chọn nhà cung cấp');
      return;
    }
    if (dongList.length === 0) {
      message.warning('Vui lòng thêm ít nhất 1 mặt hàng cần mua');
      return;
    }
    if (guiNgay && dongList.some((d) => !d.daXemXet)) {
      message.warning(
        'Vui lòng xác nhận "Đã xem xét" tất cả dòng hàng trước khi gửi NCC (UR-MH-02)',
      );
      return;
    }
    await onLuuNhanh({
      id: donDangSua?.id,
      nccId,
      ghiChu: ghiChu.trim() || undefined,
      guiNgay,
      chiTietList: dongList.map((d) => ({
        hangHoaId: d.hangHoaId,
        donViId: d.donViId,
        slDat: d.slDat,
        slDeXuat: d.slDeXuat,
        daXemXet: d.daXemXet,
      })),
    });
    onCancel();
  };

  return (
    <Modal
      title={
        donDangSua
          ? `Sửa đơn đặt hàng: ${donDangSua.maDon}`
          : 'Tạo đơn đặt hàng nhà cung cấp'
      }
      open={open}
      onCancel={onCancel}
      width={860}
      destroyOnClose
      footer={
        <Space>
          <Button onClick={onCancel}>Đóng</Button>
          <Button loading={dangLuu} onClick={() => void guiForm(undefined)}>
            Lưu bản nháp
          </Button>
          <Button loading={dangLuu} onClick={() => void guiForm('PDF')}>
            Lưu &amp; Gửi PDF
          </Button>
          <Button type="primary" loading={dangLuu} onClick={() => void guiForm('ZALO')}>
            Lưu &amp; Gửi Zalo
          </Button>
        </Space>
      }
    >
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <Space wrap style={{ width: '100%' }}>
          <div>
            <Typography.Text strong>Nhà cung cấp: </Typography.Text>
            <Select
              showSearch
              allowClear={!donDangSua}
              placeholder={
                hangHoaThamChieuId
                  ? 'Chọn NCC cung ứng mặt hàng đã chọn...'
                  : 'Chọn NCC (hoặc chọn mặt hàng bên dưới trước)...'
              }
              style={{ width: 360 }}
              value={nccId}
              disabled={Boolean(donDangSua)}
              onChange={(v) => setNccId(v)}
              filterOption={(input, opt) =>
                String(opt?.label || '').toLowerCase().includes(input.toLowerCase())
              }
              notFoundContent="Không có NCC nào cung ứng mặt hàng này"
              options={danhSachNccLoc.map((n) => ({
                value: n.id,
                label: `${n.maNcc} — ${n.tenNcc}`,
              }))}
            />
          </div>
          <Input
            placeholder="Ghi chú đơn đặt hàng..."
            style={{ width: 290 }}
            value={ghiChu}
            onChange={(e) => setGhiChu(e.target.value)}
          />
        </Space>

        <Space wrap>
          <Select
            showSearch
            allowClear
            placeholder={
              nccDangChon
                ? `Chọn mặt hàng thuộc ${nccDangChon.tenNcc}...`
                : 'Chọn mặt hàng trước để lọc NCC tương ứng...'
            }
            style={{ width: 460 }}
            value={hangThemId}
            onChange={(v) => setHangThemId(v)}
            filterOption={(input, opt) =>
              String(opt?.label || '').toLowerCase().includes(input.toLowerCase())
            }
            notFoundContent={
              nccDangChon
                ? 'NCC này chưa được gắn mặt hàng nào (hãy gắn ở tab Nhà cung cấp)'
                : 'Không tìm thấy mặt hàng'
            }
            options={danhSachHangHoaLoc.map((h) => ({
              value: h.hangHoaId,
              label: `${h.maHang} — ${h.tenHang} (${h.donViCoSo})`,
            }))}
          />
          <Button icon={<PlusOutlined />} onClick={themHang} disabled={!hangThemId}>
            Thêm mặt hàng
          </Button>
        </Space>

        <Table<DongDatHangForm>
          size="small"
          rowKey="key"
          pagination={false}
          dataSource={dongList}
          columns={[
            {
              title: 'Hàng hóa',
              render: (_, r) => {
                const hh = danhSachHangHoa.find((h) => h.id === r.hangHoaId);
                return (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ProductImage
                      tenSanPham={r.tenHang}
                      hinhAnh={hh?.hinhAnh}
                      hinhAnhMacDinhNhom={hh?.hinhAnhMacDinhNhom}
                      maNhom={hh?.maNhom}
                      tenNhom={hh?.tenNhom}
                      kichThuoc={34}
                      boGoc={8}
                    />
                    <div>
                      <Typography.Text strong>{r.tenHang}</Typography.Text>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        {r.maHang} · ĐV cơ sở: {r.donViCoSo}
                      </div>
                    </div>
                  </div>
                );
              },
            },
            {
              title: 'ĐVT đặt',
              width: 170,
              render: (_, r) => {
                const hh = danhSachHangHoa.find((h) => h.id === r.hangHoaId);
                const dvs = hh?.donViQuyDoi || [];
                if (dvs.length === 0) return <span>{r.donViCoSo}</span>;
                const dvHienTai =
                  dvs.find((d) => d.id === r.donViId) || dvs.find((d) => d.laCoSo) || dvs[0];
                return (
                  <Select
                    size="small"
                    style={{ width: '100%' }}
                    value={dvHienTai?.id}
                    onChange={(newDvId) => {
                      const dvMoi = dvs.find((d) => d.id === newDvId);
                      if (!dvMoi) return;
                      capNhatDong(r.key, {
                        donViId: dvMoi.id,
                        heSoQuyDoi: dvMoi.heSoQuyDoi,
                      });
                    }}
                    options={dvs.map((d) => ({
                      value: d.id,
                      label: d.laCoSo ? d.tenDV : `${d.tenDV} (×${d.heSoQuyDoi})`,
                    }))}
                  />
                );
              },
            },
            {
              title: 'SL đề xuất',
              dataIndex: 'slDeXuat',
              width: 95,
              align: 'right',
              render: (v: number) => <span className="so-tien">{v}</span>,
            },
            {
              title: 'SL đặt',
              width: 150,
              render: (_, r) => {
                const heSo = r.heSoQuyDoi ?? 1;
                return (
                  <div>
                    <InputNumber
                      min={0.001}
                      step={1}
                      className="tabular-nums"
                      style={{ width: '100%', minWidth: 110 }}
                      value={r.slDat}
                      onChange={(v) => capNhatDong(r.key, { slDat: Number(v ?? 0) })}
                    />
                    {heSo !== 1 && (
                      <div style={{ fontSize: 11, color: 'var(--ds-accent-text)' }}>
                        = {Number((r.slDat * heSo).toFixed(3))} {r.donViCoSo}
                      </div>
                    )}
                  </div>
                );
              },
            },
            {
              title: 'Đã xem xét',
              width: 95,
              align: 'center',
              render: (_, r) => (
                <Checkbox
                  checked={r.daXemXet}
                  onChange={(e) => capNhatDong(r.key, { daXemXet: e.target.checked })}
                />
              ),
            },
            {
              title: '',
              width: 50,
              render: (_, r) => (
                <Button
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => setDongList((prev) => prev.filter((x) => x.key !== r.key))}
                />
              ),
            },
          ]}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography.Text type="secondary">
            Số dòng đặt: <strong>{dongList.length}</strong> mặt hàng
          </Typography.Text>
          <Typography.Text strong className="so-tien">
            Tổng SL đặt (quy đổi cơ sở): {tongSoLuongCoSo.toLocaleString('vi-VN')}
          </Typography.Text>
        </div>
      </Space>
    </Modal>
  );
};
