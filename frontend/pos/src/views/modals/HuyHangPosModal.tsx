import React, { useEffect, useMemo, useState } from 'react';
import { layNhanTrangThai, tinhDoRongOInputSoLuong } from '@sieuthi/shared';
import { AlertTriangle, CheckCircle2, Plus, Search, Trash2, X } from 'lucide-react';
import { posApi } from '../../models/services/posApi';
import { useAuthCaStore } from '../../viewmodels/useAuthCaStore';

interface LoHangPosHuy {
  id: string;
  maLo: string;
  maHang: string;
  tenHang: string;
  donViCoSo: string;
  hanSuDung: string | null;
  slTon: number;
  trangThai: string;
}

interface DongHuyPos {
  loHangId: string;
  maLo: string;
  maHang: string;
  tenHang: string;
  donViCoSo: string;
  hanSuDung: string | null;
  trangThaiLo: string;
  slTon: number;
  soLuong: number;
  lyDoChiTiet: 'HET_HAN' | 'LOI';
}

interface PhieuHuyGanDayPos {
  id: string;
  maPhieu: string;
  thoiGian: string;
  lyDo: string;
  trangThai: string;
}

interface HuyHangPosModalProps {
  mo: boolean;
  laOffline: boolean;
  onDong: () => void;
}

function dinhDangNgayVn(iso?: string | null): string {
  if (!iso) return 'Không HSD';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

function dinhDangNgayGioVn(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function epSo(v: unknown, macDinh = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : macDinh;
}

export const HuyHangPosModal: React.FC<HuyHangPosModalProps> = ({
  mo,
  laOffline,
  onDong,
}) => {
  const coQuyenDuyetKho = useAuthCaStore((s) => s.coQuyen('kho.duyet'));

  const [dsLo, setDsLo] = useState<LoHangPosHuy[]>([]);
  const [dsPhieuGanDay, setDsPhieuGanDay] = useState<PhieuHuyGanDayPos[]>([]);
  const [dsDongHuy, setDsDongHuy] = useState<DongHuyPos[]>([]);
  const [tuKhoa, setTuKhoa] = useState('');
  const [lyDo, setLyDo] = useState('');
  const [dangTai, setDangTai] = useState(false);
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [thongBao, setThongBao] = useState<string | null>(null);

  const taiDuLieu = async () => {
    setDangTai(true);
    setLoi(null);
    try {
      const [rawLo, rawPhieu] = await Promise.all([
        posApi.layDanhSachLoHangConTon(),
        posApi.layDanhSachPhieuHuyHang(),
      ]);

      const loChuan: LoHangPosHuy[] = (rawLo || [])
        .map((r) => {
          const hh = (r.hang_hoa || r.hangHoa || {}) as Record<string, unknown>;
          return {
            id: String(r.id || ''),
            maLo: String(r.ma_lo || r.maLo || ''),
            maHang: String(hh.ma_hang || hh.maHang || ''),
            tenHang: String(hh.ten_hang || hh.tenHang || r.hang_hoa_id || ''),
            donViCoSo: String(hh.don_vi_co_so || hh.donViCoSo || 'Cái'),
            hanSuDung: r.han_su_dung != null ? String(r.han_su_dung) : null,
            slTon: epSo(r.so_luong_ton ?? r.slTon, 0),
            trangThai: String(r.trang_thai || r.trangThai || 'CON_HAN'),
          };
        })
        .filter((l) => l.slTon > 0);

      const phieuChuan: PhieuHuyGanDayPos[] = (rawPhieu || []).slice(0, 8).map((p) => ({
        id: String(p.id || ''),
        maPhieu: String(p.ma_phieu || p.maPhieu || ''),
        thoiGian: String(p.thoi_gian || p.tao_luc || ''),
        lyDo: String(p.ly_do || p.lyDo || ''),
        trangThai: String(p.trang_thai || p.trangThai || 'CHO_DUYET'),
      }));

      setDsLo(loChuan);
      setDsPhieuGanDay(phieuChuan);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể tải danh sách lô hàng');
    } finally {
      setDangTai(false);
    }
  };

  useEffect(() => {
    if (!mo) return;
    setLoi(null);
    setThongBao(null);
    if (!laOffline) {
      void taiDuLieu();
    }
  }, [mo, laOffline]);

  useEffect(() => {
    if (!loi && !thongBao) return;
    const t = setTimeout(() => {
      setLoi(null);
      setThongBao(null);
    }, loi ? 4500 : 3500);
    return () => clearTimeout(t);
  }, [loi, thongBao]);

  const dsLoHetHan = useMemo(
    () => dsLo.filter((l) => l.trangThai === 'HET_HAN'),
    [dsLo],
  );

  const dsLoGoiY = useMemo(() => {
    const q = tuKhoa.trim().toLowerCase();
    const daChon = new Set(dsDongHuy.map((d) => d.loHangId));
    return dsLo
      .filter((l) => !daChon.has(l.id))
      .filter((l) => {
        if (!q) return true;
        return (
          l.tenHang.toLowerCase().includes(q) ||
          l.maHang.toLowerCase().includes(q) ||
          l.maLo.toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [dsLo, dsDongHuy, tuKhoa]);

  const chuyenThanhDong = (lo: LoHangPosHuy): DongHuyPos => ({
    loHangId: lo.id,
    maLo: lo.maLo,
    maHang: lo.maHang,
    tenHang: lo.tenHang,
    donViCoSo: lo.donViCoSo,
    hanSuDung: lo.hanSuDung,
    trangThaiLo: lo.trangThai,
    slTon: lo.slTon,
    soLuong: lo.slTon,
    lyDoChiTiet: lo.trangThai === 'HET_HAN' ? 'HET_HAN' : 'LOI',
  });

  const themLoVaoDanhSach = (lo: LoHangPosHuy) => {
    setDsDongHuy((prev) => {
      if (prev.some((d) => d.loHangId === lo.id)) return prev;
      return [...prev, chuyenThanhDong(lo)];
    });
  };

  const gomTatCaLoHetHan = () => {
    if (dsLoHetHan.length === 0) return;
    setDsDongHuy((prev) => {
      const daCo = new Set(prev.map((d) => d.loHangId));
      const moi = dsLoHetHan.filter((l) => !daCo.has(l.id)).map(chuyenThanhDong);
      return [...prev, ...moi];
    });
    if (!lyDo.trim()) {
      setLyDo(`Hủy ${dsLoHetHan.length} lô hàng đã quá hạn sử dụng phát hiện tại quầy`);
    }
  };

  const guiPhieu = async (xacNhanNgay: boolean) => {
    if (laOffline) {
      setLoi('Không thể lập phiếu hủy hàng khi POS đang ngoại tuyến (Offline).');
      return;
    }
    if (dsDongHuy.length === 0) {
      setLoi('Vui lòng chọn ít nhất 1 lô hàng cần hủy.');
      return;
    }
    const dongSai = dsDongHuy.find(
      (d) => !Number.isFinite(d.soLuong) || d.soLuong <= 0 || d.soLuong > d.slTon,
    );
    if (dongSai) {
      setLoi(`Số lượng hủy của lô ${dongSai.maLo} phải lớn hơn 0 và không vượt tồn (${dongSai.slTon}).`);
      return;
    }

    setDangGui(true);
    setLoi(null);
    setThongBao(null);
    try {
      const idemKey =
        typeof globalThis.crypto?.randomUUID === 'function'
          ? globalThis.crypto.randomUUID()
          : `phh-pos-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

      const kq = await posApi.taoPhieuHuyHang(
        {
          lyDo:
            lyDo.trim() ||
            (dsDongHuy.every((d) => d.lyDoChiTiet === 'HET_HAN')
              ? 'Hủy hàng hết hạn sử dụng tại quầy POS'
              : 'Hủy hàng hỏng / lỗi phát hiện tại quầy POS'),
          dong: dsDongHuy.map((d) => ({
            loHangId: d.loHangId,
            soLuong: Number(d.soLuong),
            lyDoChiTiet: d.lyDoChiTiet,
          })),
        },
        idemKey,
      );

      const maPhieu = kq.ma_phieu || kq.maPhieu || kq.id;
      if (xacNhanNgay && coQuyenDuyetKho && kq.id) {
        await posApi.xacNhanPhieuHuyHang(kq.id);
        setThongBao(`Đã lập & xác nhận hủy phiếu ${maPhieu} (đã trừ tồn lô).`);
      } else {
        setThongBao(`Đã gửi phiếu hủy hàng ${maPhieu} sang Quản lý chờ duyệt.`);
      }

      setDsDongHuy([]);
      setLyDo('');
      await taiDuLieu();
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể lập phiếu hủy hàng');
    } finally {
      setDangGui(false);
    }
  };

  if (!mo) return null;

  return (
    <div
      className="pos-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Lập phiếu hủy hàng hết hạn và hàng lỗi"
    >
      <div className="pos-modal" style={{ maxWidth: 960, width: '95vw' }}>
        <div className="pos-modal-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, fontSize: 16 }}>
            <Trash2 size={18} color="#DC2626" />
            Lập phiếu hủy hàng hết hạn / hư hỏng (FR-KHO-07)
          </h2>
          <button type="button" className="btn-icon" onClick={onDong} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <div
          className="pos-modal-body"
          style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: '72vh', overflowY: 'auto' }}
        >
          {laOffline && (
            <div className="pos-alert-bar pos-alert-error" style={{ borderRadius: 10 }}>
              Chức năng lập phiếu hủy hàng yêu cầu kết nối mạng để đối chiếu tồn lô thực tế.
            </div>
          )}

          {loi && (
            <div className="pos-alert-bar pos-alert-error" style={{ borderRadius: 10 }} role="alert">
              <span>{loi}</span>
            </div>
          )}
          {thongBao && (
            <div className="pos-alert-bar pos-alert-ok" style={{ borderRadius: 10 }} role="status">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={15} /> {thongBao}
              </span>
            </div>
          )}

          {/* Thanh tìm lô + nút gom nhanh lô hết hạn */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: 260 }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--ds-text-secondary)',
                }}
              />
              <input
                type="text"
                className="pos-input"
                style={{ paddingLeft: 32, width: '100%' }}
                placeholder="Tìm tên hàng, mã hàng hoặc mã lô còn tồn để thêm..."
                value={tuKhoa}
                disabled={laOffline || dangTai}
                onChange={(e) => setTuKhoa(e.target.value)}
              />
            </div>

            {dsLoHetHan.length > 0 && (
              <button
                type="button"
                className="btn"
                style={{
                  borderColor: '#FCA5A5',
                  background: '#FEF2F2',
                  color: '#B91C1C',
                  fontWeight: 700,
                }}
                disabled={laOffline || dangTai}
                onClick={gomTatCaLoHetHan}
              >
                <AlertTriangle size={14} />
                <span>Gom nhanh lô hết hạn ({dsLoHetHan.length})</span>
              </button>
            )}
          </div>

          {/* Danh sách chọn nhanh lô còn tồn */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 6,
              padding: 10,
              borderRadius: 12,
              background: 'var(--ds-bg-canvas)',
              border: '1px solid var(--ds-border)',
            }}
          >
            {dangTai ? (
              <span style={{ fontSize: 12.5, color: 'var(--ds-text-secondary)' }}>
                Đang tải danh sách lô hàng còn tồn...
              </span>
            ) : dsLoGoiY.length === 0 ? (
              <span style={{ fontSize: 12.5, color: 'var(--ds-text-secondary)' }}>
                Không còn lô hàng phù hợp để thêm.
              </span>
            ) : (
              dsLoGoiY.map((lo) => {
                const hetHan = lo.trangThai === 'HET_HAN';
                return (
                  <button
                    key={lo.id}
                    type="button"
                    className="btn"
                    style={{
                      fontSize: 12,
                      padding: '5px 10px',
                      borderRadius: 10,
                      borderColor: hetHan ? '#FCA5A5' : 'var(--ds-border)',
                      background: hetHan ? '#FEF2F2' : 'var(--ds-bg-surface)',
                      color: hetHan ? '#B91C1C' : 'var(--ds-text-primary)',
                    }}
                    onClick={() => themLoVaoDanhSach(lo)}
                  >
                    <Plus size={13} />
                    <span>
                      <strong>{lo.tenHang}</strong> · Lô {lo.maLo} (Tồn {lo.slTon} {lo.donViCoSo} · HSD{' '}
                      {dinhDangNgayVn(lo.hanSuDung)})
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* Bảng các lô sẽ đưa vào phiếu hủy */}
          <div
            style={{
              border: '1px solid var(--ds-border)',
              borderRadius: 12,
              overflowX: 'auto',
            }}
          >
            <table className="pos-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>Sản phẩm &amp; Lô hàng</th>
                  <th style={{ textAlign: 'right', width: 95 }}>Tồn lô</th>
                  <th style={{ textAlign: 'center', minWidth: 120 }}>SL hủy</th>
                  <th style={{ width: 160 }}>Phân loại lý do</th>
                  <th style={{ width: 42 }} />
                </tr>
              </thead>
              <tbody>
                {dsDongHuy.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      style={{ textAlign: 'center', padding: 20, color: 'var(--ds-text-secondary)' }}
                    >
                      Chưa chọn lô hàng nào. Bấm vào các lô ở khung trên hoặc bấm &quot;Gom nhanh lô hết hạn&quot;.
                    </td>
                  </tr>
                ) : (
                  dsDongHuy.map((d) => (
                    <tr key={d.loHangId}>
                      <td>
                        <strong>{d.tenHang}</strong>
                        <div style={{ fontSize: 12, color: 'var(--ds-text-secondary)' }}>
                          {d.maHang} · Lô: <strong>{d.maLo}</strong> · HSD: {dinhDangNgayVn(d.hanSuDung)} ·{' '}
                          <span
                            style={{
                              fontWeight: 700,
                              color: d.trangThaiLo === 'HET_HAN' ? '#DC2626' : '#D97706',
                            }}
                          >
                            {layNhanTrangThai(d.trangThaiLo).nhan}
                          </span>
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }} className="tabular-nums">
                        {d.slTon} {d.donViCoSo}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="number"
                          min={0.001}
                          max={d.slTon}
                          step="any"
                          aria-label={`Số lượng hủy lô ${d.maLo}`}
                          className="pos-input pos-qty-auto"
                          style={{
                            width: tinhDoRongOInputSoLuong(d.soLuong, {
                              toiThieuCh: 6,
                              demThemCh: 2.6,
                            }),
                          }}
                          value={d.soLuong}
                          onChange={(e) => {
                            const val = Number(e.target.value || 0);
                            setDsDongHuy((prev) =>
                              prev.map((item) =>
                                item.loHangId === d.loHangId ? { ...item, soLuong: val } : item,
                              ),
                            );
                          }}
                        />
                      </td>
                      <td>
                        <select
                          className="pos-input"
                          style={{ width: '100%' }}
                          value={d.lyDoChiTiet}
                          onChange={(e) =>
                            setDsDongHuy((prev) =>
                              prev.map((item) =>
                                item.loHangId === d.loHangId
                                  ? { ...item, lyDoChiTiet: e.target.value as 'HET_HAN' | 'LOI' }
                                  : item,
                              ),
                            )
                          }
                        >
                          <option value="HET_HAN">Hết hạn sử dụng</option>
                          <option value="LOI">Hỏng / Lỗi bao bì</option>
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-icon"
                          aria-label={`Bỏ lô ${d.maLo}`}
                          onClick={() =>
                            setDsDongHuy((prev) => prev.filter((x) => x.loHangId !== d.loHangId))
                          }
                        >
                          <Trash2 size={14} color="#DC2626" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="pos-field" style={{ marginBottom: 0 }}>
            <label htmlFor="pos-huy-ly-do">Lý do lập phiếu hủy hàng</label>
            <input
              id="pos-huy-ly-do"
              type="text"
              className="pos-input"
              placeholder="Ví dụ: Phát hiện lô sữa quá hạn trên kệ lạnh khi rà soát đầu ca..."
              value={lyDo}
              onChange={(e) => setLyDo(e.target.value)}
            />
          </div>

          {/* Danh sách phiếu hủy gần đây */}
          {dsPhieuGanDay.length > 0 && (
            <div style={{ marginTop: 4 }}>
              <div
                style={{
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: 'var(--ds-text-secondary)',
                  marginBottom: 6,
                }}
              >
                Phiếu hủy hàng gần đây ({dsPhieuGanDay.length})
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                  gap: 8,
                }}
              >
                {dsPhieuGanDay.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      border: '1px solid var(--ds-border)',
                      background: 'var(--ds-bg-canvas)',
                      fontSize: 12,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <strong>{p.maPhieu}</strong>
                      <span
                        className={`pos-kk-badge ${
                          p.trangThai === 'HOAN_TAT'
                            ? 'is-ok'
                            : p.trangThai === 'DA_HUY'
                              ? 'is-danger'
                              : 'is-warn'
                        }`}
                      >
                        {layNhanTrangThai(p.trangThai).nhan}
                      </span>
                    </div>
                    <div
                      style={{
                        color: 'var(--ds-text-secondary)',
                        marginTop: 3,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                      title={p.lyDo}
                    >
                      {p.lyDo}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--ds-text-secondary)', marginTop: 2 }}>
                      {dinhDangNgayGioVn(p.thoiGian)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="pos-modal-footer">
          <button type="button" className="btn" onClick={onDong}>
            Đóng
          </button>
          <button
            type="button"
            className={coQuyenDuyetKho ? 'btn' : 'btn btn-primary'}
            disabled={laOffline || dangGui || dsDongHuy.length === 0}
            onClick={() => void guiPhieu(false)}
          >
            {dangGui ? 'Đang gửi...' : 'Gửi phiếu chờ duyệt'}
          </button>
          {coQuyenDuyetKho && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ background: '#DC2626', borderColor: '#DC2626' }}
              disabled={laOffline || dangGui || dsDongHuy.length === 0}
              onClick={() => void guiPhieu(true)}
            >
              {dangGui ? 'Đang xử lý...' : 'Lập & Xác nhận hủy ngay'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

