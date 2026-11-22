import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Printer,
  QrCode,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { layNhanTrangThai } from '@sieuthi/shared';
import type { KetQuaQrPos, PhuongThucThanhToan } from '../../models/types';
import { posApi } from '../../models/services/posApi';
import { socketPosClient } from '../../models/services/socketClient';
import { dinhDangGioVn, dinhDangTienVnd, taoUuidV7 } from '../../models/utils/chuanHoa';
import { useAuthCaStore } from '../../viewmodels/useAuthCaStore';
import { useDongBoStore } from '../../viewmodels/useDongBoStore';
import { tinhToanKetQuaDon, useGioHangStore } from '../../viewmodels/useGioHangStore';

interface GiamGiaTayModalProps {
  onDong: () => void;
}

export const GiamGiaTayModal: React.FC<GiamGiaTayModalProps> = ({ onDong }) => {
  const { danhSachDon, donDangChonId, apDungGiamGiaTay } = useGioHangStore();
  const xinTokenDuyetPin = useAuthCaStore((s) => s.xinTokenDuyetPin);

  const donHienTai = danhSachDon.find((d) => d.id === donDangChonId) ?? danhSachDon[0];
  const chiTiet = tinhToanKetQuaDon(donHienTai);

  const [kieuGiam, setKieuGiam] = useState<'SO_TIEN' | 'PHAN_TRAM'>('SO_TIEN');
  const [giaTri, setGiaTri] = useState('');
  const [lyDo, setLyDo] = useState('');
  const [maPin, setMaPin] = useState('');
  const [loi, setLoi] = useState<string | null>(null);
  const [dangXuLy, setDangXuLy] = useState(false);

  const canDuyetPin = (() => {
    const val = Number(giaTri || 0);
    if (kieuGiam === 'PHAN_TRAM') return val > 5;
    const tong = chiTiet.tongThanhTienGoc;
    return tong > 0 && val / tong > 0.05;
  })();

  const xuLyApDung = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(giaTri);
    if (!Number.isFinite(val) || val <= 0) {
      setLoi('Vui lòng nhập mức giảm hợp lệ (> 0).');
      return;
    }
    if (!lyDo.trim()) {
      setLoi('Bắt buộc nhập lý do giảm giá tay.');
      return;
    }

    setLoi(null);
    setDangXuLy(true);
    try {
      let xToken: string | null = null;
      if (canDuyetPin) {
        if (!maPin.trim()) {
          setLoi('Mức giảm > 5% yêu cầu mã PIN quản lý (CQ-02).');
          setDangXuLy(false);
          return;
        }
        xToken = await xinTokenDuyetPin(maPin.trim());
      }

      apDungGiamGiaTay('HOA_DON', kieuGiam, Math.round(val), lyDo.trim(), xToken);
      onDong();
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể xác thực mã PIN');
    } finally {
      setDangXuLy(false);
    }
  };

  return (
    <div className="pos-modal-backdrop" role="dialog" aria-modal="true" aria-label="Giảm giá tay">
      <form onSubmit={xuLyApDung} className="pos-modal" style={{ maxWidth: 440 }}>
        <div className="pos-modal-header">
          <span style={{ fontWeight: 700 }}>Giảm giá tay hóa đơn (F4)</span>
          <button type="button" className="btn" onClick={onDong} aria-label="Đóng">
            <X size={15} />
          </button>
        </div>
        <div className="pos-modal-body">
          {loi && (
            <div
              className="pos-alert-bar pos-alert-error"
              style={{ borderRadius: 6, marginBottom: 12 }}
            >
              {loi}
            </div>
          )}

          <div className="pos-field">
            <label>Kiểu giảm</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className={`btn ${kieuGiam === 'SO_TIEN' ? 'btn-primary' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setKieuGiam('SO_TIEN')}
              >
                Số tiền (đ)
              </button>
              <button
                type="button"
                className={`btn ${kieuGiam === 'PHAN_TRAM' ? 'btn-primary' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setKieuGiam('PHAN_TRAM')}
              >
                Phần trăm (%)
              </button>
            </div>
          </div>

          <div className="pos-field">
            <label htmlFor="giam-tay-gia-tri">
              {kieuGiam === 'SO_TIEN' ? 'Số tiền giảm (đồng)' : 'Phần trăm giảm (%)'}
            </label>
            <input
              id="giam-tay-gia-tri"
              type="number"
              min={1}
              autoFocus
              className="pos-input tabular-nums"
              value={giaTri}
              onChange={(e) => setGiaTri(e.target.value)}
            />
          </div>

          <div className="pos-field">
            <label htmlFor="giam-tay-ly-do">Lý do giảm giá *</label>
            <input
              id="giam-tay-ly-do"
              type="text"
              className="pos-input"
              placeholder="Ví dụ: Hàng móp nhẹ, khách thân quen..."
              value={lyDo}
              onChange={(e) => setLyDo(e.target.value)}
            />
          </div>

          {canDuyetPin && (
            <div
              className="pos-field"
              style={{
                padding: 10,
                background: '#fef3c7',
                border: '1px solid #f59e0b',
                borderRadius: 6,
                marginBottom: 0,
              }}
            >
              <label htmlFor="giam-tay-pin" style={{ color: '#92400e' }}>
                PIN Quản lý xác nhận (&gt; 5% giá trị đơn — X-Token-Duyet) *
              </label>
              <input
                id="giam-tay-pin"
                type="password"
                className="pos-input"
                placeholder="Nhập PIN quản lý..."
                value={maPin}
                onChange={(e) => setMaPin(e.target.value)}
              />
            </div>
          )}
        </div>
        <div className="pos-modal-footer">
          <button type="button" className="btn" onClick={onDong}>
            Hủy
          </button>
          <button type="submit" className="btn btn-primary" disabled={dangXuLy}>
            {dangXuLy ? 'Đang kiểm tra...' : 'Áp dụng giảm giá'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface ThanhToanModalProps {
  phuongThucMacDinh: PhuongThucThanhToan;
  onDong: () => void;
}

export const ThanhToanModal: React.FC<ThanhToanModalProps> = ({
  phuongThucMacDinh,
  onDong,
}) => {
  const { nguoiDung, mayId, caHienTai } = useAuthCaStore();
  const { danhSachDon, donDangChonId, thanhToanHoaDon, dangThanhToan } = useGioHangStore();
  const laOffline = useDongBoStore((s) => s.laOffline);

  const donHienTai = danhSachDon.find((d) => d.id === donDangChonId) ?? danhSachDon[0];
  const tongPhaiTra = tinhToanKetQuaDon(donHienTai).soTienPhaiTra;
  const tenNhanVien = nguoiDung?.tenDangNhap || nguoiDung?.hoTen || 'POS';

  const [cheDo, setCheDo] = useState<'TIEN_MAT' | 'CHUYEN_KHOAN' | 'KET_HOP'>(
    phuongThucMacDinh,
  );
  const [tienKhachDua, setTienKhachDua] = useState(String(tongPhaiTra));
  const [tienMatKetHop, setTienMatKetHop] = useState('0');
  const [phienQr, setPhienQr] = useState<KetQuaQrPos | null>(null);
  const [lyDoQrThuCong, setLyDoQrThuCong] = useState('');
  const [loi, setLoi] = useState<string | null>(null);
  const [dangTaoQr, setDangTaoQr] = useState(false);

  const tienMatPhan =
    cheDo === 'TIEN_MAT'
      ? tongPhaiTra
      : cheDo === 'CHUYEN_KHOAN'
        ? 0
        : Math.max(0, Math.min(tongPhaiTra, Number(tienMatKetHop || 0)));
  const tienQrPhan = Math.max(0, tongPhaiTra - tienMatPhan);

  const tienKhachDuaSo = Number(tienKhachDua.replace(/[^0-9]/g, '') || 0);
  const tienThoiLai =
    cheDo === 'TIEN_MAT' ? Math.max(0, tienKhachDuaSo - tongPhaiTra) : 0;

  useEffect(() => {
    const huyLangNghe = socketPosClient.dangKyQrThanhCong((suKien) => {
      setPhienQr((hienTai) => {
        if (!hienTai || hienTai.id !== suKien.qrId) return hienTai;
        return { ...hienTai, trangThai: 'XAC_NHAN_TU_DONG', maGiaoDich: suKien.maGiaoDich };
      });
    });
    return huyLangNghe;
  }, []);

  const taoMaQr = async () => {
    if (tienQrPhan <= 0) return;
    if (laOffline) {
      setLoi('Đang mất mạng — vui lòng thu chuyển khoản thủ công và nhập lý do xác nhận (UR-TB-06).');
      return;
    }
    setLoi(null);
    setDangTaoQr(true);
    try {
      const kq = await posApi.taoQrThanhToan(
        tienQrPhan,
        mayId,
        donHienTai?.id || taoUuidV7(),
        taoUuidV7(),
      );
      setPhienQr(kq);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể tạo mã QR SePay');
    } finally {
      setDangTaoQr(false);
    }
  };

  const xacNhanQrThuCong = async () => {
    if (!lyDoQrThuCong.trim()) {
      setLoi('Vui lòng nhập lý do xác nhận chuyển khoản thủ công.');
      return;
    }
    if (phienQr && !laOffline) {
      try {
        const kq = await posApi.xacNhanTayQr(phienQr.id, lyDoQrThuCong.trim());
        setPhienQr(kq);
      } catch (err) {
        setLoi(err instanceof Error ? err.message : 'Không thể xác nhận QR thủ công');
      }
    } else {
      setPhienQr({
        id: `OFFLINE-QR-${Date.now()}`,
        maQR: '',
        noiDungCK: lyDoQrThuCong.trim(),
        soTien: tienQrPhan,
        trangThai: 'XAC_NHAN_TAY',
        thoiGianHetHan: new Date().toISOString(),
      });
    }
  };

  const qrDaXacNhan =
    phienQr?.trangThai === 'XAC_NHAN_TU_DONG' || phienQr?.trangThai === 'XAC_NHAN_TAY';

  const coTheHoanTat = () => {
    if (tongPhaiTra < 0 || !caHienTai || !donHienTai?.dong.length) return false;
    if (tongPhaiTra === 0) return true;
    if (cheDo === 'TIEN_MAT') return tienKhachDuaSo >= tongPhaiTra;
    if (cheDo === 'CHUYEN_KHOAN') return qrDaXacNhan;
    return tienMatPhan + tienQrPhan === tongPhaiTra && (tienQrPhan === 0 || qrDaXacNhan);
  };

  const xuLyHoanTat = async () => {
    if (!coTheHoanTat() || !caHienTai) return;
    const danhSachTt: Array<{
      phuongThuc: PhuongThucThanhToan;
      soTien: number;
      qrId?: string;
      tienKhachDua?: number;
    }> = [];

    if (tongPhaiTra === 0) {
      danhSachTt.push({
        phuongThuc: 'TIEN_MAT',
        soTien: 0,
        tienKhachDua: 0,
      });
    } else {
      if (tienMatPhan > 0) {
        danhSachTt.push({
          phuongThuc: 'TIEN_MAT',
          soTien: tienMatPhan,
          tienKhachDua: cheDo === 'TIEN_MAT' ? tienKhachDuaSo : tienMatPhan,
        });
      }
      if (tienQrPhan > 0) {
        danhSachTt.push({
          phuongThuc: 'CHUYEN_KHOAN',
          soTien: tienQrPhan,
          qrId: phienQr?.id,
        });
      }
    }

    const kq = await thanhToanHoaDon({
      caId: caHienTai.id,
      mayId,
      tenNhanVien,
      laOffline,
      thanhToan: danhSachTt,
    });
    if (kq.thanhCong) {
      onDong();
    } else if (kq.thongDiep) {
      setLoi(kq.thongDiep);
    }
  };

  const menhGiaNhanh = [tongPhaiTra, 100000, 200000, 500000];

  return (
    <div className="pos-modal-backdrop" role="dialog" aria-modal="true" aria-label="Thanh toán hóa đơn">
      <div className="pos-modal" style={{ maxWidth: 560 }}>
        <div className="pos-modal-header">
          <span style={{ fontWeight: 700 }}>Thanh toán hóa đơn</span>
          <button type="button" className="btn" onClick={onDong} aria-label="Đóng">
            <X size={15} />
          </button>
        </div>

        <div className="pos-modal-body">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              padding: '14px 16px',
              background: '#0b1628',
              color: '#f8fafc',
              borderRadius: 8,
              border: '1px solid #243652',
              marginBottom: 14,
            }}
          >
            <span style={{ fontWeight: 700, fontSize: 14, color: '#cbd5e1' }}>
              TỔNG CẦN THANH TOÁN
            </span>
            <span className="pos-total-amount" style={{ fontSize: 30 }}>
              {dinhDangTienVnd(tongPhaiTra)}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            <button
              type="button"
              className={`btn ${cheDo === 'TIEN_MAT' ? 'btn-primary' : ''}`}
              style={{ flex: 1, minHeight: 44 }}
              onClick={() => setCheDo('TIEN_MAT')}
            >
              <Banknote size={16} /> Tiền mặt
            </button>
            <button
              type="button"
              className={`btn ${cheDo === 'CHUYEN_KHOAN' ? 'btn-qr' : ''}`}
              style={{ flex: 1, minHeight: 44 }}
              onClick={() => setCheDo('CHUYEN_KHOAN')}
            >
              <QrCode size={16} /> QR SePay
            </button>
            <button
              type="button"
              className={`btn ${cheDo === 'KET_HOP' ? 'btn-primary' : ''}`}
              style={{ flex: 1, minHeight: 44 }}
              onClick={() => setCheDo('KET_HOP')}
            >
              Kết hợp (Split)
            </button>
          </div>

          {loi && (
            <div
              className="pos-alert-bar pos-alert-error"
              style={{ borderRadius: 6, marginBottom: 12 }}
            >
              {loi}
            </div>
          )}

          {cheDo === 'TIEN_MAT' && (
            <div>
              <div className="pos-field">
                <label htmlFor="tt-tien-khach-dua">Tiền khách đưa (đồng)</label>
                <input
                  id="tt-tien-khach-dua"
                  type="number"
                  autoFocus
                  min={0}
                  className="pos-input tabular-nums"
                  style={{
                    fontSize: 22,
                    fontWeight: 800,
                    height: 52,
                    textAlign: 'right',
                    paddingRight: 14,
                    color: '#0b1628',
                  }}
                  value={tienKhachDua}
                  onChange={(e) => setTienKhachDua(e.target.value)}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 14 }}>
                {menhGiaNhanh.map((mg) => (
                  <button
                    key={mg}
                    type="button"
                    className="btn so-tien"
                    style={{ minHeight: 44, fontWeight: 700 }}
                    onClick={() => setTienKhachDua(String(mg))}
                  >
                    {dinhDangTienVnd(mg)}
                  </button>
                ))}
              </div>
              <div
                className={`pos-change-banner ${
                  tienKhachDuaSo < tongPhaiTra ? 'pos-change-banner-warn' : ''
                }`}
              >
                <span style={{ fontSize: 15, color: tienKhachDuaSo < tongPhaiTra ? '#b91c1c' : '#0f766e' }}>
                  {tienKhachDuaSo < tongPhaiTra ? 'Còn thiếu' : 'Tiền thối lại cho khách'}
                </span>
                <span
                  className="so-tien"
                  style={{
                    color: tienKhachDuaSo < tongPhaiTra ? '#dc2626' : '#0d9488',
                    fontSize: 24,
                    fontWeight: 800,
                  }}
                >
                  {tienKhachDuaSo < tongPhaiTra
                    ? dinhDangTienVnd(tongPhaiTra - tienKhachDuaSo)
                    : dinhDangTienVnd(tienThoiLai)}
                </span>
              </div>
            </div>
          )}

          {cheDo === 'KET_HOP' && (
            <div className="pos-field">
              <label htmlFor="tt-ket-hop-tien-mat">Phần tiền mặt (đồng)</label>
              <input
                id="tt-ket-hop-tien-mat"
                type="number"
                min={0}
                max={tongPhaiTra}
                className="pos-input tabular-nums"
                value={tienMatKetHop}
                onChange={(e) => setTienMatKetHop(e.target.value)}
              />
              <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                Phần QR chuyển khoản còn lại:{' '}
                <strong className="so-tien">{dinhDangTienVnd(tienQrPhan)}</strong>
              </div>
            </div>
          )}

          {(cheDo === 'CHUYEN_KHOAN' || (cheDo === 'KET_HOP' && tienQrPhan > 0)) && (
            <div
              style={{
                padding: 12,
                border: '1px solid #cbd5e1',
                borderRadius: 8,
                background: '#f8fafc',
              }}
            >
              {!phienQr ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-qr"
                    onClick={() => void taoMaQr()}
                    disabled={dangTaoQr || laOffline}
                  >
                    <QrCode size={16} />{' '}
                    {dangTaoQr
                      ? 'Đang tạo mã QR...'
                      : `Tạo mã QR SePay (${dinhDangTienVnd(tienQrPhan)})`}
                  </button>
                  {laOffline && (
                    <div style={{ fontSize: 12, color: '#92400e' }}>
                      Đang mất kết nối mạng. Nếu khách đã chuyển khoản qua QR tĩnh tại quầy, nhập lý do để xác nhận tay:
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ textAlign: 'center' }}>
                  {phienQr.maQR && (
                    <img
                      src={phienQr.maQR}
                      alt="Mã QR SePay"
                      style={{
                        width: 190,
                        height: 190,
                        objectFit: 'contain',
                        background: '#ffffff',
                        border: '1px solid #cbd5e1',
                        borderRadius: 6,
                        marginBottom: 8,
                      }}
                    />
                  )}
                  <div style={{ fontSize: 12, color: '#475569', marginBottom: 6 }}>
                    Nội dung CK: <strong>{phienQr.noiDungCK}</strong>
                  </div>
                  {qrDaXacNhan ? (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        color: '#0d7a5f',
                        fontWeight: 700,
                      }}
                    >
                      <CheckCircle2 size={16} /> Đã xác nhận thanh toán QR ({layNhanTrangThai(phienQr.trangThai).nhan})
                    </div>
                  ) : (
                    <div style={{ fontSize: 12, color: '#1d4ed8', fontWeight: 600 }}>
                      Đang chờ webhook SePay tự động qua Socket.IO...
                    </div>
                  )}
                </div>
              )}

              {!qrDaXacNhan && (
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: 12, color: '#475569', marginBottom: 4 }}>
                    Hoặc xác nhận thủ công khi khách đã báo chuyển thành công (UR-TB-06):
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="text"
                      className="pos-input"
                      style={{ flex: 1, height: 34 }}
                      placeholder="Nhập lý do / mã tham chiếu ngân hàng..."
                      value={lyDoQrThuCong}
                      onChange={(e) => setLyDoQrThuCong(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn"
                      onClick={() => void xacNhanQrThuCong()}
                    >
                      Xác nhận tay
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="pos-modal-footer">
          <button type="button" className="btn" onClick={onDong}>
            Hủy
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!coTheHoanTat() || dangThanhToan}
            onClick={() => void xuLyHoanTat()}
          >
            <Printer size={15} />{' '}
            {dangThanhToan ? 'Đang lưu & in...' : 'Hoàn tất & In hóa đơn'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface HangDoiOfflineModalProps {
  onDong: () => void;
}

export const HangDoiOfflineModal: React.FC<HangDoiOfflineModalProps> = ({ onDong }) => {
  const {
    danhSachChoDongBo,
    dangDongBoHangDoi,
    dayHangDoiOffline,
    thuLaiMucLoi,
    xoaMucLoiKhoiHangDoi,
  } = useDongBoStore();

  return (
    <div className="pos-modal-backdrop" role="dialog" aria-modal="true" aria-label="Hàng đợi đồng bộ offline">
      <div className="pos-modal" style={{ maxWidth: 640 }}>
        <div className="pos-modal-header">
          <span style={{ fontWeight: 700 }}>
            Hàng đợi hóa đơn offline ({danhSachChoDongBo.length})
          </span>
          <button type="button" className="btn" onClick={onDong} aria-label="Đóng">
            <X size={15} />
          </button>
        </div>
        <div className="pos-modal-body">
          {danhSachChoDongBo.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#64748b' }}>
              Không có hóa đơn nào đang chờ đồng bộ.
            </div>
          ) : (
            <table className="pos-table">
              <thead>
                <tr>
                  <th>Mã tạm</th>
                  <th>Thời gian</th>
                  <th style={{ textAlign: 'right' }}>Tổng tiền</th>
                  <th>Trạng thái</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {danhSachChoDongBo.map((item) => (
                  <tr key={item.uuid}>
                    <td style={{ fontWeight: 600 }}>{item.maHdTam}</td>
                    <td>{dinhDangGioVn(item.taoLuc)}</td>
                    <td className="so-tien" style={{ textAlign: 'right' }}>
                      {dinhDangTienVnd(item.soTienPhaiTra)}
                    </td>
                    <td>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: item.trangThai === 'LOI' ? '#dc2626' : '#b45309',
                        }}
                      >
                        {layNhanTrangThai(item.trangThai).nhan}
                      </span>
                      {item.loiCuoi && (
                        <div style={{ fontSize: 11, color: '#dc2626' }}>
                          <AlertTriangle size={11} style={{ verticalAlign: 'middle' }} />{' '}
                          {item.loiCuoi}
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 4 }}>
                        {item.trangThai === 'LOI' && (
                          <button
                            type="button"
                            className="btn"
                            style={{ padding: '4px 8px', fontSize: 12 }}
                            onClick={() => void thuLaiMucLoi(item.uuid)}
                          >
                            Thử lại
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: '4px 8px', fontSize: 12, color: '#dc2626' }}
                          onClick={() => void xoaMucLoiKhoiHangDoi(item.uuid)}
                          title="Xóa khỏi hàng đợi"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="pos-modal-footer">
          <button type="button" className="btn" onClick={onDong}>
            Đóng
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={dangDongBoHangDoi || danhSachChoDongBo.length === 0}
            onClick={() => void dayHangDoiOffline()}
          >
            <RefreshCw size={14} /> {dangDongBoHangDoi ? 'Đang đẩy...' : 'Đồng bộ ngay'}
          </button>
        </div>
      </div>
    </div>
  );
};
