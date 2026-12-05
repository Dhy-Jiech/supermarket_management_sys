import React, { useEffect, useMemo, useState } from 'react';
import { SearchOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Input,
  InputNumber,
  Modal,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { tinhDoRongOInputSoLuong } from '@sieuthi/shared';
import { quanTriApi } from '../../models/services/quanTriApi';
import type { LoHangQt } from '../../models/types';
import { dinhDangNgayVn, dinhDangSoLuong } from '../../models/utils/dinhDang';
import { ProductImage } from './ProductImage';
import { ChipTrangThai } from './BentoTableCells';

interface DieuChinhLoKiemKeModalProps {
  open: boolean;
  onCancel: () => void;
  coQuyenDuyetKho: boolean;
  dangGui: boolean;
  onSubmit: (payload: {
    lyDo: string;
    dong: Array<{ hangHoaId: string; loHangId: string; slThucTe: number }>;
    duyetNgay?: boolean;
  }) => Promise<void>;
}

const LY_DO_MAU = [
  'Khách lấy lệch lô FEFO trên kệ',
  'Kiểm kê thực tế theo từng lô',
  'Điều chỉnh hao hụt / thất thoát',
];

export const DieuChinhLoKiemKeModal: React.FC<DieuChinhLoKiemKeModalProps> = ({
  open,
  onCancel,
  coQuyenDuyetKho,
  dangGui,
  onSubmit,
}) => {
  const [tuKhoa, setTuKhoa] = useState('');
  const [hienLoTonBangKhong, setHienLoTonBangKhong] = useState(false);
  const [chiHienDaSua, setChiHienDaSua] = useState(false);
  const [slThucTeMap, setSlThucTeMap] = useState<Record<string, number>>({});
  const [lyDo, setLyDo] = useState('');

  const loHangQuery = useQuery({
    queryKey: ['kiem-ke', 'lo-dieu-chinh', hienLoTonBangKhong],
    queryFn: () => quanTriApi.layLoHang(!hienLoTonBangKhong),
    enabled: open,
  });

  useEffect(() => {
    if (!open) {
      setTuKhoa('');
      setHienLoTonBangKhong(false);
      setChiHienDaSua(false);
      setSlThucTeMap({});
      setLyDo('');
    }
  }, [open]);

  const dsLoGoc = loHangQuery.data || [];

  const dsLoDaSua = useMemo(() => {
    const res: Array<{ lo: LoHangQt; slThucTe: number; chenhLech: number }> = [];
    for (const lo of dsLoGoc) {
      if (slThucTeMap[lo.id] === undefined) continue;
      const slMoi = Number(slThucTeMap[lo.id]);
      if (!Number.isFinite(slMoi) || slMoi < 0) continue;
      const diff = Number((slMoi - lo.slTon).toFixed(3));
      if (Math.abs(diff) >= 0.001) {
        res.push({ lo, slThucTe: slMoi, chenhLech: diff });
      }
    }
    return res;
  }, [dsLoGoc, slThucTeMap]);

  // Phát hiện sản phẩm lệch lô FEFO (cùng SP vừa có lô + vừa có lô -)
  const tapHangLechLoFefo = useMemo(() => {
    const map = new Map<string, { duong: boolean; am: boolean }>();
    for (const item of dsLoDaSua) {
      const cur = map.get(item.lo.hangHoaId) || { duong: false, am: false };
      if (item.chenhLech > 0) cur.duong = true;
      if (item.chenhLech < 0) cur.am = true;
      map.set(item.lo.hangHoaId, cur);
    }
    const set = new Set<string>();
    for (const [hhId, v] of map) {
      if (v.duong && v.am) set.add(hhId);
    }
    return set;
  }, [dsLoDaSua]);

  const dsLoHienThi = useMemo(() => {
    const q = tuKhoa.trim().toLowerCase();
    return dsLoGoc.filter((lo) => {
      if (chiHienDaSua) {
        const slMoi = slThucTeMap[lo.id];
        if (slMoi === undefined || Math.abs(slMoi - lo.slTon) < 0.001) return false;
      }
      if (!q) return true;
      return (
        lo.tenHang.toLowerCase().includes(q) ||
        lo.maHang.toLowerCase().includes(q) ||
        lo.maLo.toLowerCase().includes(q)
      );
    });
  }, [dsLoGoc, tuKhoa, chiHienDaSua, slThucTeMap]);

  const xuLyGui = async (duyetNgay: boolean) => {
    if (dsLoDaSua.length === 0) {
      message.warning('Vui lòng nhập số lượng thực tế khác tồn hệ thống cho ít nhất 1 lô hàng');
      return;
    }
    if (!lyDo.trim()) {
      message.warning('Vui lòng nhập lý do điều chỉnh tồn kho');
      return;
    }
    await onSubmit({
      lyDo: lyDo.trim(),
      dong: dsLoDaSua.map((item) => ({
        hangHoaId: item.lo.hangHoaId,
        loHangId: item.lo.id,
        slThucTe: item.slThucTe,
      })),
      duyetNgay,
    });
    onCancel();
  };

  return (
    <Modal
      title="Kiểm kê & Điều chỉnh số lượng tồn theo từng Lô FEFO"
      open={open}
      onCancel={onCancel}
      width={1060}
      destroyOnClose
      footer={
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
            Đã thay đổi <strong className="so-tien">{dsLoDaSua.length}</strong> lô hàng
            {tapHangLechLoFefo.size > 0 && (
              <Tag color="gold" style={{ marginLeft: 8 }}>
                Phát hiện {tapHangLechLoFefo.size} SP lệch lô FEFO (đổi chéo giữa các lô)
              </Tag>
            )}
          </Typography.Text>
          <Space>
            <Button onClick={onCancel}>Đóng</Button>
            <Button
              loading={dangGui}
              disabled={dsLoDaSua.length === 0}
              onClick={() => void xuLyGui(false)}
            >
              Gửi phiếu chờ duyệt
            </Button>
            {coQuyenDuyetKho && (
              <Button
                type="primary"
                loading={dangGui}
                disabled={dsLoDaSua.length === 0}
                onClick={() => void xuLyGui(true)}
              >
                Lưu &amp; Cân bằng kho ngay
              </Button>
            )}
          </Space>
        </div>
      }
    >
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <Alert
          type="info"
          showIcon
          message="Cân bằng tồn thực tế theo từng Lô hàng (FEFO)"
          description="Bật 'Hiện cả lô tồn = 0' khi khách lấy nhầm lô mới hơn khiến lô cũ bị FEFO trừ về 0 — bạn có thể chỉnh tăng lại lô cũ (+X) và giảm lô mới (-X) trong cùng 1 phiếu."
        />

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm theo tên sản phẩm, mã hàng hoặc mã lô..."
            style={{ width: 340 }}
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
          />
          <Space size={16} wrap>
            <Space size={6}>
              <Switch
                size="small"
                checked={hienLoTonBangKhong}
                onChange={setHienLoTonBangKhong}
              />
              <Typography.Text style={{ fontSize: 13 }}>Hiện cả lô tồn = 0</Typography.Text>
            </Space>
            <Space size={6}>
              <Switch size="small" checked={chiHienDaSua} onChange={setChiHienDaSua} />
              <Typography.Text style={{ fontSize: 13 }}>
                Chỉ hiện lô đã sửa ({dsLoDaSua.length})
              </Typography.Text>
            </Space>
          </Space>
        </div>

        <Table<LoHangQt>
          size="small"
          rowKey="id"
          loading={loHangQuery.isLoading}
          dataSource={dsLoHienThi}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          scroll={{ x: 860, y: 340 }}
          columns={[
            {
              title: 'Sản phẩm & Lô',
              key: 'sp',
              width: 280,
              render: (_, lo) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ProductImage
                    tenSanPham={lo.tenHang}
                    hinhAnh={lo.hinhAnh}
                    hinhAnhMacDinhNhom={lo.hinhAnhMacDinhNhom}
                    maNhom={lo.maNhom}
                    tenNhom={lo.tenNhom}
                    kichThuoc={34}
                    boGoc={8}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>
                      {lo.tenHang}
                      {tapHangLechLoFefo.has(lo.hangHoaId) && (
                        <Tag color="gold" style={{ marginLeft: 6, fontSize: 11 }}>
                          Lệch lô FEFO
                        </Tag>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                      Lô <strong>{lo.maLo}</strong> · {lo.maHang} · {lo.donViCoSo}
                    </div>
                  </div>
                </div>
              ),
            },
            {
              title: 'Hạn sử dụng',
              dataIndex: 'hanSuDung',
              width: 115,
              render: (v) => (v ? dinhDangNgayVn(v) : 'Không HSD'),
            },
            {
              title: 'Trạng thái',
              dataIndex: 'trangThai',
              width: 115,
              render: (v) => <ChipTrangThai ma={v} />,
            },
            {
              title: 'Tồn hệ thống',
              dataIndex: 'slTon',
              width: 115,
              align: 'right',
              render: (v, lo) => (
                <span className="so-tien">
                  <strong>{dinhDangSoLuong(v)}</strong> {lo.donViCoSo}
                </span>
              ),
            },
            {
              title: 'SL thực tế đếm',
              key: 'slThucTe',
              width: 145,
              render: (_, lo) => {
                const val = slThucTeMap[lo.id] !== undefined ? slThucTeMap[lo.id] : lo.slTon;
                return (
                  <InputNumber
                    min={0}
                    step={1}
                    className="tabular-nums"
                    style={{
                      width: '100%',
                      minWidth: tinhDoRongOInputSoLuong(val, {
                        toiThieuCh: 7,
                        demThemCh: 3.2,
                      }),
                    }}
                    value={val}
                    onChange={(v) => {
                      const num = Number(v ?? 0);
                      setSlThucTeMap((prev) => ({ ...prev, [lo.id]: num }));
                    }}
                  />
                );
              },
            },
            {
              title: 'Chênh lệch',
              key: 'chenhLech',
              width: 110,
              align: 'right',
              render: (_, lo) => {
                const val = slThucTeMap[lo.id] !== undefined ? slThucTeMap[lo.id] : lo.slTon;
                const diff = Number((val - lo.slTon).toFixed(3));
                if (Math.abs(diff) < 0.001) {
                  return <Typography.Text type="secondary">0</Typography.Text>;
                }
                return (
                  <strong
                    className="so-tien"
                    style={{ color: diff > 0 ? '#15803D' : '#DC2626' }}
                  >
                    {diff > 0 ? `+${dinhDangSoLuong(diff)}` : dinhDangSoLuong(diff)}
                  </strong>
                );
              },
            },
          ]}
        />

        <div>
          <div style={{ marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Typography.Text strong>Lý do điều chỉnh (bắt buộc):</Typography.Text>
            {LY_DO_MAU.map((mau) => (
              <Tag
                key={mau}
                style={{ cursor: 'pointer' }}
                onClick={() => setLyDo(mau)}
              >
                + {mau}
              </Tag>
            ))}
          </div>
          <Input.TextArea
            rows={2}
            placeholder="Nhập lý do điều chỉnh số lượng thực tế theo lô..."
            value={lyDo}
            onChange={(e) => setLyDo(e.target.value)}
          />
        </div>
      </Space>
    </Modal>
  );
};

