import React, { useEffect, useState } from 'react';
import logoIcon from '@sieuthi/shared/logo/logo1.png';
import logoChu from '@sieuthi/shared/logo/logo2.png';
import { layNhanTrangThai } from '@sieuthi/shared';
import { AlertTriangle, CheckCircle2, Lock, LogIn, Wallet, X } from 'lucide-react';
import { dinhDangTienVnd } from '../../models/utils/chuanHoa';
import { useAuthCaStore } from '../../viewmodels/useAuthCaStore';

export const DangNhapView: React.FC = () => {
  const { dangNhap, dangTai, loi, mayId, xoaLoi } = useAuthCaStore();
  const [tenDangNhap, setTenDangNhap] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [maMay, setMaMay] = useState(mayId || 'POS-01');

  useEffect(() => {
    if (!loi) return;
    const t = setTimeout(() => xoaLoi(), 4500);
    return () => clearTimeout(t);
  }, [loi, xoaLoi]);

  const xuLySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenDangNhap.trim() || !matKhau) return;
    await dangNhap(tenDangNhap.trim(), matKhau, maMay.trim() || 'POS-01');
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #0D3B2E 0%, #14533F 100%)',
        padding: 16,
      }}
    >
      <form
        onSubmit={xuLySubmit}
        className="pos-modal"
        style={{ maxWidth: 400 }}
        aria-label="Đăng nhập POS"
      >
        <div className="pos-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 10px',
                borderRadius: 10,
                background: '#ECFDF3',
                border: '1px solid #BBF7D0',
              }}
            >
              <img src={logoIcon} alt="KeyMart" style={{ width: 32, height: 32, objectFit: 'contain', transform: 'scale(1.18)' }} />
              <img src={logoChu} alt="KeyMart" style={{ height: 24, width: 'auto', objectFit: 'contain' }} />
            </div>
            <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>Đăng nhập quầy thu ngân</div>
          </div>
          <Lock size={18} color="var(--ds-accent)" />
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
            <label htmlFor="pos-login-user">Tên đăng nhập</label>
            <input
              id="pos-login-user"
              type="text"
              className="pos-input"
              autoFocus
              value={tenDangNhap}
              onChange={(e) => setTenDangNhap(e.target.value)}
              placeholder="Ví dụ: thungan01"
            />
          </div>
          <div className="pos-field">
            <label htmlFor="pos-login-pass">Mật khẩu</label>
            <input
              id="pos-login-pass"
              type="password"
              className="pos-input"
              value={matKhau}
              onChange={(e) => setMatKhau(e.target.value)}
              placeholder="Nhập mật khẩu..."
            />
          </div>
          <div className="pos-field" style={{ marginBottom: 0 }}>
            <label htmlFor="pos-login-may">Mã máy quầy (X-May-Id)</label>
            <input
              id="pos-login-may"
              type="text"
              className="pos-input"
              value={maMay}
              onChange={(e) => setMaMay(e.target.value)}
              placeholder="POS-01"
            />
          </div>
        </div>
        <div className="pos-modal-footer">
          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', height: 42 }}
            disabled={dangTai || !tenDangNhap.trim() || !matKhau}
          >
            <LogIn size={16} /> {dangTai ? 'Đang đăng nhập...' : 'Đăng nhập & Vào quầy'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface MoCaModalProps {
  mayId: string;
}

export const MoCaModal: React.FC<MoCaModalProps> = ({ mayId }) => {
  const { moCa, caChoXacNhan, dangTai, loi, dangXuat, xoaLoi } = useAuthCaStore();
  const [quyDauCa, setQuyDauCa] = useState('500000');

  useEffect(() => {
    if (!loi) return;
    const t = setTimeout(() => xoaLoi(), 4500);
    return () => clearTimeout(t);
  }, [loi, xoaLoi]);

  const xuLyMoCa = async (e: React.FormEvent) => {
    e.preventDefault();
    const soTien = Number(quyDauCa.replace(/[^0-9]/g, ''));
    if (!Number.isFinite(soTien) || soTien < 0) return;
    await moCa(soTien);
  };

  return (
    <div className="pos-modal-backdrop" role="dialog" aria-modal="true" aria-label="Mở ca làm việc">
      <form onSubmit={xuLyMoCa} className="pos-modal" style={{ maxWidth: 420 }}>
        <div className="pos-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
            <Wallet size={18} color="#0d7a5f" />
            Mở ca làm việc ({mayId})
          </div>
        </div>
        <div className="pos-modal-body">
          {caChoXacNhan && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: '#FEF3C7',
                border: '1px solid #F59E0B',
                color: '#92400E',
                fontSize: 12.5,
                marginBottom: 12,
                lineHeight: 1.45,
              }}
            >
              <strong>Ca {caChoXacNhan.maCa}</strong> đang chờ Quản lý xác nhận chênh lệch. Hãy mở ca mới bên dưới — các hóa đơn tiếp theo sẽ tự động lưu vào ca mới này.
            </div>
          )}
          <p style={{ marginTop: 0, fontSize: 13, color: '#475569' }}>
            Quầy chưa có ca đang mở. Vui lòng kiểm đếm quỹ tiền mặt đầu ca trước khi bán hàng (FR-CA-01).
          </p>
          {loi && (
            <div
              className="pos-alert-bar pos-alert-error"
              style={{ borderRadius: 6, marginBottom: 12 }}
            >
              {loi}
            </div>
          )}
          <div className="pos-field" style={{ marginBottom: 0 }}>
            <label htmlFor="pos-quy-dau-ca">Quỹ đầu ca (đồng)</label>
            <input
              id="pos-quy-dau-ca"
              type="number"
              min={0}
              step={1000}
              autoFocus
              className="pos-input tabular-nums"
              value={quyDauCa}
              onChange={(e) => setQuyDauCa(e.target.value)}
            />
          </div>
        </div>
        <div className="pos-modal-footer">
          <button type="button" className="btn" onClick={() => void dangXuat()}>
            Đăng xuất
          </button>
          <button type="submit" className="btn btn-primary" disabled={dangTai}>
            {dangTai ? 'Đang mở ca...' : 'Xác nhận mở ca'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface CanhBaoKetCaTruocDangXuatModalProps {
  maCa: string;
  thongDiep?: string;
  onDong: () => void;
  onKetCaNgay: () => void;
}

export const CanhBaoKetCaTruocDangXuatModal: React.FC<CanhBaoKetCaTruocDangXuatModalProps> = ({
  maCa,
  thongDiep,
  onDong,
  onKetCaNgay,
}) => {
  useEffect(() => {
    const xuLyEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDong();
    };
    window.addEventListener('keydown', xuLyEsc);
    return () => window.removeEventListener('keydown', xuLyEsc);
  }, [onDong]);

  return (
    <div
      className="pos-modal-backdrop"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="pos-warn-logout-title"
      aria-describedby="pos-warn-logout-desc"
    >
      <div className="pos-modal" style={{ maxWidth: 460 }}>
        <div className="pos-modal-header">
          <div
            id="pos-warn-logout-title"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontWeight: 700,
              color: '#B45309',
            }}
          >
            <AlertTriangle size={18} color="#D97706" />
            <span>Cần kết ca trước khi đăng xuất</span>
          </div>
          <button type="button" className="btn" onClick={onDong} aria-label="Đóng">
            <X size={15} />
          </button>
        </div>
        <div className="pos-modal-body">
          <p
            id="pos-warn-logout-desc"
            style={{
              margin: 0,
              fontSize: 14,
              lineHeight: 1.55,
              color: 'var(--ds-text-primary)',
            }}
          >
            {thongDiep ||
              `Bạn đang trong ca làm việc (${maCa}). Vui lòng thực hiện kết ca trước khi đăng xuất.`}
          </p>
          <div
            style={{
              marginTop: 12,
              padding: '10px 12px',
              borderRadius: 10,
              background: 'rgba(100, 156, 28, 0.08)',
              border: '1px solid rgba(100, 156, 28, 0.25)',
              fontSize: 12.5,
              color: 'var(--ds-text-secondary)',
              lineHeight: 1.45,
            }}
          >
            Sau khi hoàn tất kiểm đếm &amp; kết ca thành công, hệ thống sẽ tự động đăng xuất an toàn cho bạn.
          </div>
        </div>
        <div className="pos-modal-footer">
          <button type="button" className="btn" onClick={onDong}>
            Để sau
          </button>
          <button
            type="button"
            className="btn btn-primary"
            autoFocus
            onClick={onKetCaNgay}
          >
            <Wallet size={15} />
            <span>Kết ca ngay</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface KetCaModalProps {
  onDong: () => void;
  tuDongDangXuat?: boolean;
  onHoanTatKetCa?: () => void;
}

export const KetCaModal: React.FC<KetCaModalProps> = ({
  onDong,
  tuDongDangXuat = false,
  onHoanTatKetCa,
}) => {
  const { ketCa, giaiTrinhCa, ketQuaKetCa, dongKetQuaKetCa, dangTai, loi, xoaLoi } = useAuthCaStore();
  const [tienMatDem, setTienMatDem] = useState('');
  const [chuyenKhoanDem, setChuyenKhoanDem] = useState('');
  const [lyDoMap, setLyDoMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!loi) return;
    const t = setTimeout(() => xoaLoi(), 4500);
    return () => clearTimeout(t);
  }, [loi, xoaLoi]);

  const xuLyKetCa = async (e: React.FormEvent) => {
    e.preventDefault();
    const tienMat = Number(tienMatDem.replace(/[^0-9]/g, ''));
    if (!Number.isFinite(tienMat) || tienMat < 0) return;
    const ck = chuyenKhoanDem.trim()
      ? Number(chuyenKhoanDem.replace(/[^0-9]/g, ''))
      : undefined;
    await ketCa({ tienMat, chuyenKhoan: ck });
  };

  const dongVuotNguong =
    ketQuaKetCa?.dongDoiSoat.filter((d) => d.chenhLech !== 0 && !d.daXacNhan) ?? [];

  const xuLyGiaiTrinh = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = dongVuotNguong.map((d) => ({
      dongDoiSoatId: d.id,
      lyDo: (lyDoMap[d.id] || '').trim(),
    }));
    if (payload.some((x) => !x.lyDo)) return;
    const ok = await giaiTrinhCa(payload);
    if (ok) {
      dongKetQuaKetCa();
      if (onHoanTatKetCa) {
        onHoanTatKetCa();
      } else {
        onDong();
      }
    }
  };

  const xuLyDong = () => {
    const daKetCaThanhCong = Boolean(ketQuaKetCa && dongVuotNguong.length === 0);
    dongKetQuaKetCa();
    if (daKetCaThanhCong && onHoanTatKetCa) {
      onHoanTatKetCa();
    } else {
      onDong();
    }
  };

  return (
    <div className="pos-modal-backdrop" role="dialog" aria-modal="true" aria-label="Kết ca làm việc">
      <div className="pos-modal" style={{ maxWidth: 540 }}>
        <div className="pos-modal-header">
          <span style={{ fontWeight: 700 }}>Kết ca (Kiểm đếm mù — Blind Close)</span>
          <button type="button" className="btn" onClick={xuLyDong} aria-label="Đóng">
            <X size={15} />
          </button>
        </div>

        {!ketQuaKetCa ? (
          <form onSubmit={xuLyKetCa}>
            <div className="pos-modal-body">
              {tuDongDangXuat && (
                <div
                  style={{
                    padding: '9px 12px',
                    borderRadius: 10,
                    background: 'rgba(100, 156, 28, 0.1)',
                    border: '1px solid rgba(100, 156, 28, 0.3)',
                    color: 'var(--ds-accent-text)',
                    fontSize: 12.5,
                    fontWeight: 600,
                    marginBottom: 12,
                  }}
                >
                  Hệ thống sẽ tự động đăng xuất ngay sau khi bạn hoàn tất kết ca.
                </div>
              )}
              <p style={{ marginTop: 0, fontSize: 13, color: '#475569' }}>
                Nhập chính xác số tiền thực tế đếm được trong ngăn kéo (hệ thống ẩn số liệu sổ sách cho đến khi bạn xác nhận).
              </p>
              {loi && (
                <div
                  className="pos-alert-bar pos-alert-error"
                  style={{ borderRadius: 6, marginBottom: 12 }}
                >
                  {loi}
                </div>
              )}
              <div className="pos-field">
                <label htmlFor="ket-ca-tien-mat">Tiền mặt thực tế đếm được (đồng) *</label>
                <input
                  id="ket-ca-tien-mat"
                  type="number"
                  min={0}
                  required
                  autoFocus
                  className="pos-input tabular-nums"
                  value={tienMatDem}
                  onChange={(e) => setTienMatDem(e.target.value)}
                  placeholder="Ví dụ: 2500000"
                />
              </div>
              <div className="pos-field" style={{ marginBottom: 0 }}>
                <label htmlFor="ket-ca-ck">Chuyển khoản đối soát thêm (tùy chọn)</label>
                <input
                  id="ket-ca-ck"
                  type="number"
                  min={0}
                  className="pos-input tabular-nums"
                  value={chuyenKhoanDem}
                  onChange={(e) => setChuyenKhoanDem(e.target.value)}
                  placeholder="Để trống nếu dùng mặc định hệ thống"
                />
              </div>
            </div>
            <div className="pos-modal-footer">
              <button type="button" className="btn" onClick={xuLyDong}>
                Hủy
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={dangTai || tienMatDem.trim() === ''}
              >
                {dangTai ? 'Đang đối soát...' : 'Xác nhận kết ca'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={xuLyGiaiTrinh}>
            <div className="pos-modal-body">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 12,
                  color: dongVuotNguong.length > 0 ? '#b45309' : '#0d7a5f',
                  fontWeight: 700,
                }}
              >
                {dongVuotNguong.length > 0 ? (
                  <>
                    <AlertTriangle size={18} /> Có chênh lệch vượt ngưỡng — cần giải trình
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={18} /> Kết ca thành công — khớp sổ sách
                  </>
                )}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 8,
                  padding: 12,
                  borderRadius: 12,
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  marginBottom: 12,
                  fontSize: 12.5,
                }}
              >
                <div>
                  <span style={{ color: '#64748B' }}>Quỹ đầu ca:</span>{' '}
                  <strong className="tabular-nums">
                    {dinhDangTienVnd(ketQuaKetCa.quyDauCa ?? 0)}
                  </strong>
                </div>
                <div>
                  <span style={{ color: '#64748B' }}>Tổng doanh thu ca:</span>{' '}
                  <strong className="tabular-nums" style={{ color: '#0D3B2E' }}>
                    {dinhDangTienVnd(ketQuaKetCa.tongDoanhThuCa ?? 0)}
                  </strong>
                </div>
                <div>
                  <span style={{ color: '#64748B' }}>DT Tiền mặt:</span>{' '}
                  <strong className="tabular-nums">
                    {dinhDangTienVnd(ketQuaKetCa.doanhThuTienMat ?? 0)}
                  </strong>
                </div>
                <div>
                  <span style={{ color: '#64748B' }}>DT Chuyển khoản QR:</span>{' '}
                  <strong className="tabular-nums" style={{ color: '#15803D' }}>
                    {dinhDangTienVnd(ketQuaKetCa.doanhThuChuyenKhoan ?? 0)}
                  </strong>
                </div>
              </div>

              <table className="pos-table" style={{ marginBottom: 12 }}>
                <thead>
                  <tr>
                    <th>Phương thức</th>
                    <th style={{ textAlign: 'right' }}>Hệ thống</th>
                    <th style={{ textAlign: 'right' }}>Thực tế</th>
                    <th style={{ textAlign: 'right' }}>Chênh lệch</th>
                  </tr>
                </thead>
                <tbody>
                  {ketQuaKetCa.dongDoiSoat.map((d) => (
                    <tr key={d.id}>
                      <td>{layNhanTrangThai(d.phuongThuc).nhan}</td>
                      <td className="so-tien" style={{ textAlign: 'right' }}>
                        {dinhDangTienVnd(d.tienHeThong)}
                      </td>
                      <td className="so-tien" style={{ textAlign: 'right' }}>
                        {dinhDangTienVnd(d.tienThucTe)}
                      </td>
                      <td
                        className="so-tien"
                        style={{
                          textAlign: 'right',
                          color: d.vuotNguong ? '#dc2626' : '#0f172a',
                          fontWeight: 700,
                        }}
                      >
                        {dinhDangTienVnd(d.chenhLech)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {dongVuotNguong.map((d) => (
                <div key={d.id} className="pos-field">
                  <label htmlFor={`giai-trinh-${d.id}`}>
                    Lý do chênh lệch ({d.phuongThuc}) *
                  </label>
                  <input
                    id={`giai-trinh-${d.id}`}
                    type="text"
                    required
                    className="pos-input"
                    placeholder="Nhập lý do chi tiết..."
                    value={lyDoMap[d.id] ?? ''}
                    onChange={(e) =>
                      setLyDoMap((prev) => ({ ...prev, [d.id]: e.target.value }))
                    }
                  />
                </div>
              ))}
            </div>
            <div className="pos-modal-footer">
              {dongVuotNguong.length > 0 ? (
                <button type="submit" className="btn btn-primary" disabled={dangTai}>
                  {dangTai
                    ? 'Đang gửi...'
                    : tuDongDangXuat
                      ? 'Gửi giải trình & Đăng xuất'
                      : 'Gửi giải trình'}
                </button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={xuLyDong}>
                  {tuDongDangXuat ? 'Hoàn tất & Đăng xuất' : 'Hoàn tất'}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

