import React, { useEffect, useMemo, useState } from 'react';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { layNhanTrangThaiDonHang, tinhDoRongOInputSoLuong } from '@sieuthi/shared';
import {
  Alert,
  Button,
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
import type { DonDatHangQt, HangHoaQt, NhaCungCapQt } from '../../models/types';

export interface DongNhanHangForm {
  key: string;
  hangHoaId: string;
  donViId?: string;
  heSoQuyDoi?: number;
  maHang: string;
  tenHang: string;
  donViCoSo: string;
  batBuocLo: boolean;
  batBuocHanDung: boolean;
  slConLai: number;
  slThucNhan: number;
  slLoi: number;
  loaiLoi: 'HONG' | 'LOI';
  maLo: string;
  hanSuDung: string;
  mucCanhBao1: number;
  mucCanhBao2: number;
  laHangNgoaiDon?: boolean;
}

interface NhanHangModalProps {
  open: boolean;
  onCancel: () => void;
  donMacDinh?: DonDatHangQt | null;
  danhSachDon: DonDatHangQt[];
  danhSachNcc: NhaCungCapQt[];
  danhSachHangHoa: HangHoaQt[];
  dangGui: boolean;
  onXacNhan: (
    payload: {
      donDatHangId?: string;
      nccId: string;
      chiTietList: {
        hangHoaId: string;
        donViId?: string;
        slDat?: number;
        slThucNhan: number;
        slLoi?: number;
        loaiLoi?: 'HONG' | 'LOI';
        maLo?: string;
        hanSuDung?: string;
        mucCanhBao1?: number;
        mucCanhBao2?: number;
      }[];
    },
    idempotencyKey: string,
  ) => Promise<void>;
}

const TRANG_THAI_CHO_NHAN = new Set(['DA_GUI', 'THIEU', 'HONG', 'LOI']);

export const NhanHangModal: React.FC<NhanHangModalProps> = ({
  open,
  onCancel,
  donMacDinh,
  danhSachDon,
  danhSachNcc,
  danhSachHangHoa,
  dangGui,
  onXacNhan,
}) => {
  const [donId, setDonId] = useState<string | undefined>(undefined);
  const [nccId, setNccId] = useState<string | undefined>(undefined);
  const [dongList, setDongList] = useState<DongNhanHangForm[]>([]);
  const [hangThemId, setHangThemId] = useState<string | undefined>(undefined);
  const [idemKey, setIdemKey] = useState<string>('');

  const donChoNhan = useMemo(
    () =>
      danhSachDon.filter(
        (d) =>
          TRANG_THAI_CHO_NHAN.has(d.trangThai) &&
          (d.coTheNhanHang !== undefined
            ? d.coTheNhanHang
            : (d.phieuNhanHangs?.length ?? 0) === 0 || Boolean(d.choPhepNhanBoSung)),
      ),
    [danhSachDon],
  );

  const donDangChon = useMemo(
    () =>
      donChoNhan.find((d) => d.id === donId) ||
      (donMacDinh?.id === donId ? donMacDinh : undefined),
    [donChoNhan, donId, donMacDinh],
  );

  const napDongTuDon = (don: DonDatHangQt) => {
    setNccId(don.nccId);
    const dongConLai = don.chiTietList
      .filter((c) => c.slConLai > 0)
      .map((c, idx) => {
        const hh = danhSachHangHoa.find((h) => h.id === c.hangHoaId);
        const dvCoSo = hh?.donViQuyDoi.find((d) => d.laCoSo) || hh?.donViQuyDoi[0];
        return {
          key: `${c.hangHoaId}-${idx}`,
          hangHoaId: c.hangHoaId,
          donViId: dvCoSo?.id,
          heSoQuyDoi: dvCoSo?.heSoQuyDoi ?? 1,
          maHang: c.maHang,
          tenHang: c.tenHang,
          donViCoSo: c.donViCoSo,
          batBuocLo: c.batBuocLo,
          batBuocHanDung: c.batBuocHanDung,
          slConLai: c.slConLai,
          slThucNhan: c.slConLai,
          slLoi: 0,
          loaiLoi: 'LOI' as const,
          maLo: `LO-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${idx + 1}`,
          hanSuDung: '',
          mucCanhBao1: 7,
          mucCanhBao2: 30,
          laHangNgoaiDon: false,
        };
      });
    setDongList(dongConLai);
  };

  useEffect(() => {
    if (!open) return;
    setIdemKey(`PNH-QT-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    setHangThemId(undefined);
    if (donMacDinh) {
      setDonId(donMacDinh.id);
      napDongTuDon(donMacDinh);
    } else if (donChoNhan.length > 0) {
      setDonId(donChoNhan[0].id);
      napDongTuDon(donChoNhan[0]);
    } else {
      setDonId(undefined);
      setNccId(danhSachNcc[0]?.id);
      setDongList([]);
    }
  }, [open, donMacDinh]);

  const xuLyChonDon = (idMoi?: string) => {
    setDonId(idMoi);
    if (!idMoi) {
      setDongList([]);
      return;
    }
    const found = donChoNhan.find((d) => d.id === idMoi);
    if (found) napDongTuDon(found);
  };

  const capNhatDong = (key: string, patch: Partial<DongNhanHangForm>) => {
    setDongList((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  };

  const themHang = () => {
    if (!hangThemId) return;
    const hh = danhSachHangHoa.find((h) => h.id === hangThemId);
    if (!hh) return;
    const daCoTrongDon = donDangChon?.chiTietList.some((c) => c.hangHoaId === hh.id) ?? false;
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
        batBuocLo: false,
        batBuocHanDung: false,
        slConLai: 0,
        slThucNhan: 1,
        slLoi: 0,
        loaiLoi: 'LOI',
        maLo: `LO-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${prev.length + 1}`,
        hanSuDung: '',
        mucCanhBao1: 7,
        mucCanhBao2: 30,
        laHangNgoaiDon: Boolean(donDangChon && !daCoTrongDon),
      },
    ]);
    setHangThemId(undefined);
  };

  const duKien = useMemo(() => {
    let coThieu = false;
    let coHong = false;
    let coLoi = false;
    let coSaiHang = false;
    let tongDatChuanCoSo = 0;

    const conLaiMap = new Map<string, number>();
    if (donDangChon) {
      for (const c of donDangChon.chiTietList) {
        conLaiMap.set(c.hangHoaId, c.slConLai);
      }
    }

    for (const d of dongList) {
      if (d.laHangNgoaiDon) {
        coSaiHang = true;
        continue;
      }
      const heSo = d.heSoQuyDoi ?? 1;
      const slNhapKho = Math.max(0, Number((d.slThucNhan - d.slLoi).toFixed(3)));
      const slNhapKhoCoSo = Number((slNhapKho * heSo).toFixed(3));
      tongDatChuanCoSo += slNhapKhoCoSo;
      const slThieu =
        d.slConLai > 0 ? Math.max(0, Number((d.slConLai - slNhapKhoCoSo).toFixed(3))) : 0;
      if (slThieu > 0) coThieu = true;
      if (d.slLoi > 0) {
        if (d.loaiLoi === 'HONG') coHong = true;
        else coLoi = true;
      }
      if (conLaiMap.has(d.hangHoaId)) {
        conLaiMap.set(
          d.hangHoaId,
          Math.max(0, (conLaiMap.get(d.hangHoaId) || 0) - slNhapKhoCoSo),
        );
      }
    }

    const conThieuDon = donDangChon
      ? Array.from(conLaiMap.values()).some((v) => v > 0)
      : false;
    let trangThaiDonMoi = 'DU';
    if (conThieuDon || coThieu) trangThaiDonMoi = 'THIEU';
    else if (coHong) trangThaiDonMoi = 'HONG';
    else if (coLoi) trangThaiDonMoi = 'LOI';

    let ketQuaPhieu = 'DU';
    if (coSaiHang && !coThieu && !coHong && !coLoi) ketQuaPhieu = 'SAI_HANG';
    else if (coThieu && (coHong || coLoi)) ketQuaPhieu = 'THIEU_VA_LOI';
    else if (coThieu) ketQuaPhieu = 'THIEU';
    else if (coHong || coLoi) ketQuaPhieu = 'LOI';

    return { tongDatChuanCoSo, trangThaiDonMoi, ketQuaPhieu, coSaiHang };
  }, [dongList, donDangChon]);

  const xuLySubmit = async () => {
    if (!nccId) {
      message.warning('Vui lòng chọn nhà cung cấp');
      return;
    }
    if (dongList.length === 0) {
      message.warning('Vui lòng có ít nhất 1 dòng hàng hóa nhận');
      return;
    }
    for (const d of dongList) {
      if (d.slLoi > d.slThucNhan) {
        message.error(`"${d.tenHang}": SL lỗi không được lớn hơn SL thực nhận`);
        return;
      }
      const slNhapKho = Math.max(0, d.slThucNhan - d.slLoi);
      if (!d.laHangNgoaiDon && slNhapKho > 0) {
        if (d.batBuocLo && !d.maLo.trim()) {
          message.error(`"${d.tenHang}" thuộc nhóm bắt buộc nhập Mã lô`);
          return;
        }
        if (d.batBuocHanDung && !d.hanSuDung.trim()) {
          message.error(`"${d.tenHang}" thuộc nhóm bắt buộc nhập Hạn sử dụng`);
          return;
        }
      }
    }

    await onXacNhan(
      {
        donDatHangId: donId,
        nccId,
        chiTietList: dongList.map((d) => {
          const heSo = d.heSoQuyDoi ?? 1;
          return {
            hangHoaId: d.hangHoaId,
            donViId: d.donViId,
            slDat: d.slConLai > 0 ? Number((d.slConLai / heSo).toFixed(3)) : undefined,
            slThucNhan: d.slThucNhan,
            slLoi: d.slLoi > 0 ? d.slLoi : undefined,
            loaiLoi: d.slLoi > 0 ? d.loaiLoi : undefined,
            maLo: d.maLo.trim() || undefined,
            hanSuDung: d.hanSuDung.trim() || undefined,
            mucCanhBao1: d.mucCanhBao1,
            mucCanhBao2: d.mucCanhBao2,
          };
        }),
      },
      idemKey,
    );
    onCancel();
  };

  const nhanTrangThaiDon = layNhanTrangThaiDonHang(duKien.trangThaiDonMoi);
  const nhanKetQuaPhieu = layNhanTrangThaiDonHang(duKien.ketQuaPhieu);

  return (
    <Modal
      title="Nhận hàng & Kiểm đếm số lượng (FR-MH-04)"
      open={open}
      onCancel={onCancel}
      onOk={() => void xuLySubmit()}
      okText="Lưu phiếu nhận hàng"
      confirmLoading={dangGui}
      width={1060}
      destroyOnClose
    >
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <Alert
          type="info"
          showIcon
          message="Bước kiểm đếm nhận hàng chỉ ghi nhận số lượng thực nhận, hàng thiếu, hàng lỗi và lô/HSD. Công nợ chưa phát sinh cho đến khi xác nhận xong hàng thiếu/lỗi và Quản lý nhập giá NCC báo."
        />

        <Space wrap style={{ width: '100%' }}>
          <div>
            <Typography.Text strong>Đơn đặt hàng: </Typography.Text>
            <Select
              allowClear
              placeholder="Nhận trực tiếp (không theo đơn)"
              style={{ width: 320 }}
              value={donId}
              onChange={(v) => xuLyChonDon(v)}
              options={donChoNhan.map((d) => ({
                value: d.id,
                label: `${d.maDon} — ${d.ncc?.tenNcc || ''} (${layNhanTrangThaiDonHang(d.trangThai).nhan})`,
              }))}
            />
          </div>
          <div>
            <Typography.Text strong>Nhà cung cấp: </Typography.Text>
            <Select
              style={{ width: 260 }}
              value={nccId}
              disabled={Boolean(donId)}
              onChange={(v) => setNccId(v)}
              options={danhSachNcc.map((n) => ({
                value: n.id,
                label: `${n.maNcc} — ${n.tenNcc}`,
              }))}
            />
          </div>
        </Space>

        <Space wrap>
          <Select
            showSearch
            allowClear
            placeholder="Thêm hàng hóa (hoặc hàng giao sai ngoài đơn)..."
            style={{ width: 380 }}
            value={hangThemId}
            onChange={(v) => setHangThemId(v)}
            filterOption={(input, opt) =>
              String(opt?.label || '').toLowerCase().includes(input.toLowerCase())
            }
            options={danhSachHangHoa.map((h) => ({
              value: h.id,
              label: `${h.maHang} — ${h.tenHang} (${h.donViCoSo})`,
            }))}
          />
          <Button icon={<PlusOutlined />} onClick={themHang} disabled={!hangThemId}>
            Thêm dòng nhận
          </Button>
        </Space>

        {duKien.coSaiHang && (
          <Alert
            type="warning"
            showIcon
            message="Có mặt hàng ngoài đơn đặt hàng (SAI_HANG): hệ thống sẽ KHÔNG cộng tồn kho và KHÔNG tính vào công nợ."
          />
        )}
        {dongList.some((d) => d.slLoi > 0) && (
          <Alert
            type="warning"
            showIcon
            message="Hàng lỗi/hỏng được trả lại NCC ngay — KHÔNG nhập kho và KHÔNG tính vào công nợ khi Quản lý nhập giá."
          />
        )}

        <Table<DongNhanHangForm>
          size="small"
          rowKey="key"
          pagination={false}
          dataSource={dongList}
          scroll={{ x: 920 }}
          columns={[
            {
              title: 'Hàng hóa',
              width: 215,
              render: (_, r) => (
                <div>
                  <Typography.Text strong>{r.tenHang}</Typography.Text>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    {r.maHang} · {r.donViCoSo}
                    {r.laHangNgoaiDon && (
                      <Tag color="purple" style={{ marginLeft: 6 }}>
                        Ngoài đơn (Sai hàng)
                      </Tag>
                    )}
                    {r.batBuocLo && (
                      <Tag color="green" style={{ marginLeft: 4 }}>
                        Bắt buộc lô
                      </Tag>
                    )}
                    {r.batBuocHanDung && (
                      <Tag color="orange" style={{ marginLeft: 4 }}>
                        Bắt buộc HSD
                      </Tag>
                    )}
                  </div>
                </div>
              ),
            },
            {
              title: 'ĐVT nhận',
              width: 145,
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
              title: 'Còn đặt',
              dataIndex: 'slConLai',
              width: 75,
              align: 'right',
            },
            {
              title: 'Tổng SL giao tới',
              width: 135,
              render: (_, r) => {
                const heSo = r.heSoQuyDoi ?? 1;
                return (
                  <div>
                    <InputNumber
                      min={0}
                      step={1}
                      className="tabular-nums"
                      style={{
                        width: '100%',
                        minWidth: tinhDoRongOInputSoLuong(r.slThucNhan, {
                          toiThieuCh: 7,
                          demThemCh: 3.5,
                        }),
                      }}
                      value={r.slThucNhan}
                      onChange={(v) => capNhatDong(r.key, { slThucNhan: Number(v ?? 0) })}
                    />
                    {heSo !== 1 && (
                      <div style={{ fontSize: 11, color: 'var(--ds-accent-text)' }}>
                        = {Number((r.slThucNhan * heSo).toFixed(3))} {r.donViCoSo}
                      </div>
                    )}
                  </div>
                );
              },
            },
            {
              title: 'SL lỗi (trả ngay)',
              width: 185,
              render: (_, r) => (
                <Space.Compact style={{ width: '100%' }}>
                  <InputNumber
                    min={0}
                    max={r.slThucNhan}
                    className="tabular-nums"
                    style={{
                      width: tinhDoRongOInputSoLuong(r.slLoi, {
                        toiThieuCh: 7,
                        demThemCh: 3.5,
                      }),
                      minWidth: 78,
                    }}
                    value={r.slLoi}
                    onChange={(v) => capNhatDong(r.key, { slLoi: Number(v ?? 0) })}
                  />
                  <Select
                    style={{ width: 85, flexShrink: 0 }}
                    value={r.loaiLoi}
                    disabled={r.slLoi <= 0}
                    onChange={(v) => capNhatDong(r.key, { loaiLoi: v })}
                    options={[
                      { value: 'LOI', label: 'Lỗi' },
                      { value: 'HONG', label: 'Hỏng' },
                    ]}
                  />
                </Space.Compact>
              ),
            },
            {
              title: 'SL đạt chuẩn nhập kho',
              width: 125,
              align: 'right',
              render: (_, r) => {
                if (r.laHangNgoaiDon) return <Tag color="purple">0 (Sai hàng)</Tag>;
                const heSo = r.heSoQuyDoi ?? 1;
                const dat = Math.max(0, Number((r.slThucNhan - r.slLoi).toFixed(3)));
                const datCoSo = Number((dat * heSo).toFixed(3));
                const thieu =
                  r.slConLai > 0 ? Math.max(0, Number((r.slConLai - datCoSo).toFixed(3))) : 0;
                return (
                  <div>
                    <Typography.Text type="success" strong className="so-tien">
                      {datCoSo} {r.donViCoSo}
                    </Typography.Text>
                    {thieu > 0 && (
                      <div style={{ fontSize: 12, color: '#d97706' }}>Thiếu: {thieu}</div>
                    )}
                  </div>
                );
              },
            },
            {
              title: 'Mã lô',
              width: 125,
              render: (_, r) => (
                <Input
                  placeholder={r.batBuocLo ? 'Bắt buộc' : 'Mã lô'}
                  status={
                    r.batBuocLo && !r.maLo.trim() && !r.laHangNgoaiDon ? 'error' : undefined
                  }
                  value={r.maLo}
                  disabled={r.laHangNgoaiDon}
                  onChange={(e) => capNhatDong(r.key, { maLo: e.target.value })}
                />
              ),
            },
            {
              title: 'Hạn sử dụng',
              width: 145,
              render: (_, r) => (
                <Input
                  type="date"
                  style={{ width: '100%' }}
                  status={
                    r.batBuocHanDung && !r.hanSuDung && !r.laHangNgoaiDon ? 'error' : undefined
                  }
                  disabled={r.laHangNgoaiDon}
                  value={r.hanSuDung ? dinhDangIso(r.hanSuDung) : ''}
                  onChange={(e) => capNhatDong(r.key, { hanSuDung: e.target.value })}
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

        <Descriptions bordered size="small" column={3}>
          <Descriptions.Item label="Kết quả kiểm hàng dự kiến">
            <Tag color={nhanKetQuaPhieu.mau}>{nhanKetQuaPhieu.nhan}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Trạng thái đơn sau nhận">
            {donDangChon ? (
              <Tag color={nhanTrangThaiDon.mau}>{nhanTrangThaiDon.nhan}</Tag>
            ) : (
              'Nhận trực tiếp'
            )}
          </Descriptions.Item>
          <Descriptions.Item label="Tổng SL đạt chuẩn nhập kho">
            <strong className="so-tien">
              {duKien.tongDatChuanCoSo.toLocaleString('vi-VN')}
            </strong>
          </Descriptions.Item>
        </Descriptions>
      </Space>
    </Modal>
  );
};

function dinhDangIso(s: string) {
  return s.slice(0, 10);
}
