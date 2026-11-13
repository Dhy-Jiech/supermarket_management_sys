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
import { dinhDangTienVnd } from '../../models/utils/dinhDang';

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
  donGiaDuKien: number;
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
      donGiaDuKien: number;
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
          donGiaDuKien: c.donGiaDuKien,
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

  // Map giá NCC theo hangHoaId khi đã chọn NCC
  const giaTheoNccMap = useMemo(() => {
    const map = new Map<string, number>();
    if (nccDangChon?.hangHoaCungCap) {
      for (const h of nccDangChon.hangHoaCungCap) {
        map.set(h.hangHoaId, h.donGiaNcc);
      }
    }
    return map;
  }, [nccDangChon]);

  // Chiều 1: Chọn NCC trước -> lọc danh sách mặt hàng thuộc NCC đó (kèm giá NCC)
  const danhSachHangHoaLoc = useMemo(() => {
    if (!nccDangChon) {
      return danhSachHangHoa.map((h) => ({
        hangHoaId: h.id,
        maHang: h.maHang,
        tenHang: h.tenHang,
        donViCoSo: h.donViCoSo,
        donGiaNcc: null as number | null,
      }));
    }
    const lienKet = nccDangChon.hangHoaCungCap || [];
    return lienKet.map((h) => ({
      hangHoaId: h.hangHoaId,
      maHang: h.maHang,
      tenHang: h.tenHang,
      donViCoSo: h.donViCoSo,
      donGiaNcc: h.donGiaNcc,
    }));
  }, [nccDangChon, danhSachHangHoa]);

  // Chiều 2: Chọn Mặt hàng trước (qua hangThemId hoặc các dòng đã thêm) -> lọc NCC có bán mặt hàng đó kèm giá
  const hangHoaThamChieuId = hangThemId || (!nccId && dongList.length > 0 ? dongList[0].hangHoaId : undefined);
  const danhSachNccLoc = useMemo(() => {
    if (!hangHoaThamChieuId || donDangSua) {
      return danhSachNcc.map((n) => ({ ncc: n, donGiaNcc: null as number | null }));
    }
    const ketQua: { ncc: NhaCungCapQt; donGiaNcc: number | null }[] = [];
    for (const n of danhSachNcc) {
      const match = (n.hangHoaCungCap || []).find((h) => h.hangHoaId === hangHoaThamChieuId);
      if (match) {
        ketQua.push({ ncc: n, donGiaNcc: match.donGiaNcc });
      }
    }
    return ketQua;
  }, [danhSachNcc, hangHoaThamChieuId, donDangSua]);

  const xuLyChonNcc = (newNccId: string | undefined) => {
    setNccId(newNccId);
    if (!newNccId) return;
    const ncc = danhSachNcc.find((n) => n.id === newNccId);
    if (!ncc?.hangHoaCungCap) return;
    const map = new Map(ncc.hangHoaCungCap.map((h) => [h.hangHoaId, h.donGiaNcc]));
    // Tự động điền đơn giá NCC cho các dòng đã có trong bảng
    setDongList((prev) =>
      prev.map((d) => {
        const gia = map.get(d.hangHoaId);
        return gia != null ? { ...d, donGiaDuKien: gia } : d;
      }),
    );
  };

  const themHang = () => {
    if (!hangThemId) return;
    const hh = danhSachHangHoa.find((h) => h.id === hangThemId);
    if (!hh) return;
    if (dongList.some((d) => d.hangHoaId === hh.id)) {
      message.info(`Mặt hàng "${hh.tenHang}" đã có trong đơn`);
      return;
    }
    const giaNcc = giaTheoNccMap.get(hh.id);
    const giaCoSo =
      giaNcc ??
      hh.donViQuyDoi.find((d) => d.laCoSo)?.giaBan ??
      hh.donViQuyDoi[0]?.giaBan ??
      10000;
    setDongList((prev) => [
      ...prev,
      {
        key: `${hh.id}-${Date.now()}`,
        hangHoaId: hh.id,
        maHang: hh.maHang,
        tenHang: hh.tenHang,
        donViCoSo: hh.donViCoSo,
        slDeXuat: 0,
        slDat: 10,
        donGiaDuKien: giaCoSo,
        daXemXet: true,
      },
    ]);
    setHangThemId(undefined);
  };

  const capNhatDong = (key: string, patch: Partial<DongDatHangForm>) => {
    setDongList((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  };

  const tongTien = useMemo(
    () => dongList.reduce((sum, d) => sum + Math.round(d.slDat * d.donGiaDuKien), 0),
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
      message.warning('Vui lòng xác nhận "Đã xem xét" tất cả dòng hàng trước khi gửi NCC (UR-MH-02)');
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
        donGiaDuKien: d.donGiaDuKien,
        slDeXuat: d.slDeXuat,
        daXemXet: d.daXemXet,
      })),
    });
    onCancel();
  };

  return (
    <Modal
      title={donDangSua ? `Sửa đơn đặt hàng: ${donDangSua.maDon}` : 'Mua hàng — Tạo đơn đặt hàng NCC (FR-MH-03)'}
      open={open}
      onCancel={onCancel}
      width={920}
      destroyOnClose
      footer={
        <Space>
          <Button onClick={onCancel}>Đóng</Button>
          <Button loading={dangLuu} onClick={() => void guiForm(undefined)}>
            Lưu bản nháp
          </Button>
          <Button loading={dangLuu} onClick={() => void guiForm('PDF')}>
            Lưu & Gửi PDF
          </Button>
          <Button type="primary" loading={dangLuu} onClick={() => void guiForm('ZALO')}>
            Lưu & Gửi Zalo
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
                  ? 'Chọn NCC có bán mặt hàng đã chọn...'
                  : 'Chọn NCC (hoặc chọn mặt hàng bên dưới trước)...'
              }
              style={{ width: 380 }}
              value={nccId}
              disabled={Boolean(donDangSua)}
              onChange={(v) => xuLyChonNcc(v)}
              filterOption={(input, opt) =>
                String(opt?.label || '').toLowerCase().includes(input.toLowerCase())
              }
              notFoundContent="Không có NCC nào cung cấp mặt hàng này"
              options={danhSachNccLoc.map(({ ncc: n, donGiaNcc }) => ({
                value: n.id,
                label:
                  donGiaNcc != null
                    ? `${n.maNcc} — ${n.tenNcc} (Giá NCC: ${dinhDangTienVnd(donGiaNcc)})`
                    : `${n.maNcc} — ${n.tenNcc}`,
              }))}
            />
          </div>
          <Input
            placeholder="Ghi chú đơn đặt hàng..."
            style={{ width: 300 }}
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
              label:
                h.donGiaNcc != null
                  ? `${h.maHang} — ${h.tenHang} (${h.donViCoSo}) · Giá NCC: ${dinhDangTienVnd(h.donGiaNcc)}`
                  : `${h.maHang} — ${h.tenHang} (${h.donViCoSo})`,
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
              render: (_, r) => (
                <div>
                  <Typography.Text strong>{r.tenHang}</Typography.Text>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    {r.maHang} · {r.donViCoSo}
                  </div>
                </div>
              ),
            },
            {
              title: 'Đơn vị tính',
              width: 130,
              render: (_, r) => {
                const hh = danhSachHangHoa.find((h) => h.id === r.hangHoaId);
                const dvs = hh?.donViQuyDoi || [];
                if (dvs.length <= 1) return <span>{r.donViCoSo}</span>;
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
                      const giaNccCoSo = giaTheoNccMap.get(r.hangHoaId);
                      const giaMoi =
                        dvMoi.giaNhap && dvMoi.giaNhap > 0
                          ? dvMoi.giaNhap
                          : giaNccCoSo != null
                          ? Math.round(giaNccCoSo * dvMoi.heSoQuyDoi)
                          : dvMoi.giaBan;
                      capNhatDong(r.key, {
                        donViId: dvMoi.id,
                        heSoQuyDoi: dvMoi.heSoQuyDoi,
                        donGiaDuKien: giaMoi,
                      });
                    }}
                    options={dvs.map((d) => ({
                      value: d.id,
                      label: `${d.tenDV} (x${d.heSoQuyDoi})`,
                    }))}
                  />
                );
              },
            },
            {
              title: 'SL đề xuất',
              dataIndex: 'slDeXuat',
              width: 80,
              align: 'right',
            },
            {
              title: 'SL đặt',
              width: 115,
              render: (_, r) => {
                const heSo = r.heSoQuyDoi ?? 1;
                return (
                  <div>
                    <InputNumber
                      min={0.001}
                      step={1}
                      style={{ width: '100%' }}
                      value={r.slDat}
                      onChange={(v) => capNhatDong(r.key, { slDat: Number(v ?? 1) })}
                    />
                    {heSo !== 1 && (
                      <div style={{ fontSize: 11, color: '#0284c7' }}>
                        = {Number((r.slDat * heSo).toFixed(3))} {r.donViCoSo}
                      </div>
                    )}
                  </div>
                );
              },
            },
            {
              title: 'Đơn giá dự kiến (đ)',
              width: 140,
              render: (_, r) => (
                <InputNumber
                  min={0}
                  step={1000}
                  style={{ width: '100%' }}
                  value={r.donGiaDuKien}
                  onChange={(v) => capNhatDong(r.key, { donGiaDuKien: Number(v ?? 0) })}
                />
              ),
            },
            {
              title: 'Thành tiền',
              width: 120,
              align: 'right',
              render: (_, r) => (
                <span className="so-tien">{dinhDangTienVnd(Math.round(r.slDat * r.donGiaDuKien))}</span>
              ),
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
              width: 45,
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

        <div style={{ textAlign: 'right' }}>
          <Typography.Text strong style={{ fontSize: 15 }}>
            Tổng giá trị dự kiến: <span className="so-tien">{dinhDangTienVnd(tongTien)}</span>
          </Typography.Text>
        </div>
      </Space>
    </Modal>
  );
};
