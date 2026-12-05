import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Checkbox,
  Descriptions,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { PhieuNhanHangQt } from '../../models/types';
import { dinhDangNgayGioVn, dinhDangTienVnd } from '../../models/utils/dinhDang';
import { ProductImage } from './ProductImage';

interface TaoPhieuTraHangModalProps {
  open: boolean;
  danhSachPhieuNhan: PhieuNhanHangQt[];
  dangGui: boolean;
  onCancel: () => void;
  onTao: (payload: {
    phieuNhanId: string;
    lyDo?: string;
    xacNhanNgay?: boolean;
    chiTietList: {
      hangHoaId: string;
      loHangId?: string;
      soLuong: number;
      lyDoTra: 'THIEU' | 'LOI' | 'SAI_HANG';
      donGia?: number;
    }[];
  }) => Promise<void>;
}

interface DongChonTra {
  chiTietId: string;
  hangHoaId: string;
  loHangId: string | null;
  maHang: string;
  tenHang: string;
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
  donViCoSo: string;
  maLo: string | null;
  slDaNhan: number;
  slDaTra: number;
  tonLoHienTai: number | null;
  slConCoTheTra: number;
  giaNhap: number;
  daChon: boolean;
  soLuongTra: number;
  lyDoTra: 'LOI' | 'THIEU' | 'SAI_HANG';
}

export const TaoPhieuTraHangModal: React.FC<TaoPhieuTraHangModalProps> = ({
  open,
  danhSachPhieuNhan,
  dangGui,
  onCancel,
  onTao,
}) => {
  const [phieuNhanId, setPhieuNhanId] = useState<string | undefined>(undefined);
  const [lyDoChung, setLyDoChung] = useState('');
  const [dongList, setDongList] = useState<DongChonTra[]>([]);

  const phieuDangChon = useMemo(
    () => danhSachPhieuNhan.find((p) => p.id === phieuNhanId) || null,
    [danhSachPhieuNhan, phieuNhanId],
  );

  useEffect(() => {
    if (!open) {
      setPhieuNhanId(undefined);
      setLyDoChung('');
      setDongList([]);
    }
  }, [open]);

  const xuLyChonPhieuNhan = (id: string) => {
    setPhieuNhanId(id);
    const p = danhSachPhieuNhan.find((x) => x.id === id);
    if (!p) {
      setDongList([]);
      return;
    }
    setDongList(
      p.chiTietList
        .filter((c) => !c.laSaiHang && c.slThucNhan > 0)
        .map((c) => {
          const slCon =
            c.slConCoTheTra !== undefined
              ? c.slConCoTheTra
              : Math.max(0, c.slThucNhan - (c.slDaTra ?? 0));
          return {
            chiTietId: c.id,
            hangHoaId: c.hangHoaId,
            loHangId: c.loHangId,
            maHang: c.maHang,
            tenHang: c.tenHang,
            hinhAnh: c.hinhAnh ?? null,
            hinhAnhMacDinhNhom: c.hinhAnhMacDinhNhom ?? null,
            maNhom: c.maNhom ?? null,
            tenNhom: c.tenNhom ?? null,
            donViCoSo: c.donViCoSo,
            maLo: c.maLo,
            slDaNhan: c.slThucNhan,
            slDaTra: c.slDaTra ?? 0,
            tonLoHienTai: c.tonLoHienTai ?? null,
            slConCoTheTra: slCon,
            giaNhap: c.giaNhap,
            daChon: false,
            soLuongTra: slCon > 0 ? Math.min(1, slCon) : 0,
            lyDoTra: 'LOI',
          };
        }),
    );
  };

  const dongDaChon = useMemo(() => dongList.filter((d) => d.daChon), [dongList]);

  const xuLyLuu = async () => {
    if (!phieuNhanId) {
      message.warning('Vui lòng chọn Phiếu nhận hàng gốc');
      return;
    }
    if (dongDaChon.length === 0) {
      message.warning('Vui lòng tích chọn ít nhất 1 mặt hàng cần trả');
      return;
    }
    for (const d of dongDaChon) {
      if (!Number.isFinite(d.soLuongTra) || d.soLuongTra <= 0) {
        message.error(`Số lượng trả của "${d.tenHang}" phải lớn hơn 0`);
        return;
      }
      if (d.soLuongTra > d.slConCoTheTra) {
        message.error(
          `Số lượng trả của "${d.tenHang}" (${d.soLuongTra}) vượt quá tối đa có thể trả (${d.slConCoTheTra})`,
        );
        return;
      }
    }

    await onTao({
      phieuNhanId,
      lyDo: lyDoChung.trim() || 'Trả hàng nhà cung cấp',
      xacNhanNgay: true,
      chiTietList: dongDaChon.map((d) => ({
        hangHoaId: d.hangHoaId,
        loHangId: d.loHangId || undefined,
        soLuong: Number(d.soLuongTra),
        lyDoTra: d.lyDoTra,
        donGia: d.giaNhap > 0 ? d.giaNhap : undefined,
      })),
    });
    onCancel();
  };

  return (
    <Modal
      title="Tạo phiếu trả hàng nhà cung cấp"
      open={open}
      onCancel={onCancel}
      onOk={() => void xuLyLuu()}
      okText={`Tạo phiếu trả hàng (${dongDaChon.length} SP)`}
      cancelText="Hủy"
      confirmLoading={dangGui}
      width={960}
      destroyOnClose
    >
      <Space direction="vertical" size={14} style={{ width: '100%' }}>
        <div>
          <Typography.Text strong style={{ display: 'block', marginBottom: 6 }}>
            1. Chọn Phiếu nhận hàng trước đó <span style={{ color: '#dc2626' }}>*</span>
          </Typography.Text>
          <Select
            showSearch
            style={{ width: '100%' }}
            placeholder="Tìm theo mã phiếu nhận, tên nhà cung cấp, ngày nhận..."
            value={phieuNhanId}
            onChange={xuLyChonPhieuNhan}
            optionFilterProp="label"
            options={danhSachPhieuNhan.map((p) => ({
              value: p.id,
              label: `${p.maPhieu} — ${p.tenNcc} (${dinhDangNgayGioVn(p.ngayNhan)})`,
            }))}
          />
        </div>

        {phieuDangChon && (
          <Descriptions bordered size="small" column={3}>
            <Descriptions.Item label="Mã phiếu nhận">{phieuDangChon.maPhieu}</Descriptions.Item>
            <Descriptions.Item label="Nhà cung cấp">{phieuDangChon.tenNcc}</Descriptions.Item>
            <Descriptions.Item label="Ngày nhận">
              {dinhDangNgayGioVn(phieuDangChon.ngayNhan)}
            </Descriptions.Item>
          </Descriptions>
        )}

        {phieuDangChon && (
          <div>
            <Typography.Text strong style={{ display: 'block', marginBottom: 6 }}>
              2. Tích chọn các mặt hàng cần trả &amp; nhập số lượng trả
            </Typography.Text>
            {dongList.length === 0 ? (
              <Alert
                type="warning"
                showIcon
                message="Phiếu nhận hàng này không có mặt hàng đạt chuẩn đã nhập kho để trả."
              />
            ) : (
              <Table<DongChonTra>
                size="small"
                rowKey="chiTietId"
                pagination={false}
                scroll={{ x: 840 }}
                dataSource={dongList}
                columns={[
                  {
                    title: 'Chọn',
                    width: 56,
                    align: 'center',
                    render: (_, r, idx) => (
                      <Checkbox
                        checked={r.daChon}
                        disabled={r.slConCoTheTra <= 0}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setDongList((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    daChon: checked,
                                    soLuongTra:
                                      checked && item.soLuongTra <= 0
                                        ? Math.min(1, item.slConCoTheTra)
                                        : item.soLuongTra,
                                  }
                                : item,
                            ),
                          );
                        }}
                      />
                    ),
                  },
                  {
                    title: 'Sản phẩm',
                    render: (_, r) => (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <ProductImage
                          tenSanPham={r.tenHang}
                          hinhAnh={r.hinhAnh}
                          hinhAnhMacDinhNhom={r.hinhAnhMacDinhNhom}
                          maNhom={r.maNhom}
                          tenNhom={r.tenNhom}
                          kichThuoc={34}
                          boGoc={8}
                        />
                        <div>
                          <div style={{ fontWeight: 600 }}>{r.tenHang}</div>
                          <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                            {r.maHang} · ĐVT: {r.donViCoSo}
                            {r.maLo ? ` · Lô: ${r.maLo}` : ''}
                          </Typography.Text>
                        </div>
                      </div>
                    ),
                  },
                  {
                    title: 'Đã nhận',
                    dataIndex: 'slDaNhan',
                    width: 82,
                    align: 'right',
                    render: (v: number) => <span className="so-tien">{v}</span>,
                  },
                  {
                    title: 'Đã trả',
                    dataIndex: 'slDaTra',
                    width: 72,
                    align: 'right',
                    render: (v: number) => <span className="so-tien">{v}</span>,
                  },
                  {
                    title: 'Có thể trả',
                    dataIndex: 'slConCoTheTra',
                    width: 92,
                    align: 'right',
                    render: (v: number) => (
                      <Tag color={v > 0 ? 'cyan' : 'default'} className="so-tien">
                        {v}
                      </Tag>
                    ),
                  },
                  {
                    title: 'Số lượng trả',
                    width: 140,
                    render: (_, r, idx) => (
                      <InputNumber
                        size="small"
                        min={0.001}
                        max={r.slConCoTheTra > 0 ? r.slConCoTheTra : 1}
                        step={1}
                        className="tabular-nums"
                        style={{ width: '100%', minWidth: 105 }}
                        disabled={!r.daChon || r.slConCoTheTra <= 0}
                        value={r.soLuongTra}
                        onChange={(v) =>
                          setDongList((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, soLuongTra: Number(v ?? 0) } : item,
                            ),
                          )
                        }
                      />
                    ),
                  },
                  {
                    title: 'Lý do dòng',
                    width: 125,
                    render: (_, r, idx) => (
                      <Select
                        size="small"
                        style={{ width: '100%' }}
                        disabled={!r.daChon}
                        value={r.lyDoTra}
                        onChange={(v) =>
                          setDongList((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, lyDoTra: v } : item)),
                          )
                        }
                        options={[
                          { value: 'LOI', label: 'Hàng lỗi/hỏng' },
                          { value: 'SAI_HANG', label: 'Sai hàng' },
                          { value: 'THIEU', label: 'Giao thiếu' },
                        ]}
                      />
                    ),
                  },
                  {
                    title: 'Giá trị ước tính',
                    width: 115,
                    align: 'right',
                    render: (_, r) => (
                      <span className="so-tien">
                        {r.daChon && r.giaNhap > 0
                          ? dinhDangTienVnd(Math.round(r.soLuongTra * r.giaNhap))
                          : '—'}
                      </span>
                    ),
                  },
                ]}
              />
            )}
          </div>
        )}

        <div>
          <Typography.Text strong style={{ display: 'block', marginBottom: 6 }}>
            3. Lý do trả hàng / Ghi chú
          </Typography.Text>
          <Input.TextArea
            rows={2}
            placeholder="Ví dụ: Hàng bị móp méo, lỗi bao bì phát hiện sau khi nhập kho..."
            value={lyDoChung}
            onChange={(e) => setLyDoChung(e.target.value)}
          />
        </div>
      </Space>
    </Modal>
  );
};

