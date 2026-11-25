import React, { useEffect, useMemo, useState } from 'react';
import { layNhanTrangThai } from '@sieuthi/shared';
import { CheckCircle2, ClipboardList, Plus, Save, Search, X } from 'lucide-react';
import { useKiemKePosStore } from '../../viewmodels/useKiemKePosStore';

function formatNgayVn(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(d);
}

interface KiemKePosModalProps {
  mo: boolean;
  onDong: () => void;
}

export const KiemKePosModal: React.FC<KiemKePosModalProps> = ({ mo, onDong }) => {
  const {
    dsNhomHang,
    dsKeHoach,
    dsPhieu,
    phieuHienTai,
    dangTai,
    thongBao,
    loi,
    taiDuLieuBanDau,
    batDauPhienKiemKe,
    moPhieuCoSan,
    capNhatSoLuongDong,
    quetMaVachKiemKe,
    luuNhapPhieu,
    hoanTatHoacGuiDieuChinh,
    dongPhieuHienTai,
    xoaThongBao,
  } = useKiemKePosStore();

  const [keHoachChon, setKeHoachChon] = useState('');
  const [nhomChon, setNhomChon] = useState('');
  const [loaiKiemKe, setLoaiKiemKe] = useState<'CHI_TIET' | 'NHANH'>('CHI_TIET');
  const [khuVuc, setKhuVuc] = useState('');
  const [tuKhoa, setTuKhoa] = useState('');
  const [chiHienChenhLech, setChiHienChenhLech] = useState(false);
  const [lyDoDieuChinh, setLyDoDieuChinh] = useState('');

  useEffect(() => {
    if (mo) {
      void taiDuLieuBanDau();
    }
  }, [mo, taiDuLieuBanDau]);

  useEffect(() => {
    if (!loi && !thongBao) return;
    const t = setTimeout(() => xoaThongBao(), loi ? 4500 : 3500);
    return () => clearTimeout(t);
  }, [loi, thongBao, xoaThongBao]);

  const dsDongLoc = useMemo(() => {
    if (!phieuHienTai) return [];
    const q = tuKhoa.trim().toLowerCase();
    return phieuHienTai.dong.filter((d) => {
      if (chiHienChenhLech && d.chenhLech === 0) return false;
      if (!q) return true;
      return (
        d.maHang.toLowerCase().includes(q) ||
        d.tenHang.toLowerCase().includes(q) ||
        (d.maVach || '').toLowerCase().includes(q) ||
        (d.maLo || '').toLowerCase().includes(q)
      );
    });
  }, [phieuHienTai, tuKhoa, chiHienChenhLech]);

  const soDongLech = useMemo(
    () => (phieuHienTai ? phieuHienTai.dong.filter((d) => d.chenhLech !== 0).length : 0),
    [phieuHienTai],
  );

  if (!mo) return null;

  const xuLyEnterQuetMa = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const kq = quetMaVachKiemKe(tuKhoa);
    if (kq.timThay) {
      setTuKhoa('');
    }
  };

  return (
    <div className="pos-modal-backdrop" role="dialog" aria-modal="true" aria-label="Kiểm kê kho trên POS">
      <div className="pos-modal" style={{ width: 'min(1060px, 96vw)', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}>
        <div className="pos-modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ClipboardList size={18} />
            <span>
              {phieuHienTai
                ? `Kiểm kê kho: ${phieuHienTai.maPhieu} (${layNhanTrangThai(phieuHienTai.trangThai).nhan})`
                : 'Kiểm kê kho tại quầy POS'}
            </span>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onDong} aria-label="Đóng">
            <X size={16} />
          </button>
        </div>

        <div className="pos-modal-body" style={{ overflowY: 'auto', flex: 1 }}>
          {thongBao && (
            <div className="pos-alert pos-alert-success" style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between' }}>
              <span>{thongBao}</span>
              <button type="button" className="btn btn-ghost" onClick={xoaThongBao}>
                <X size={14} />
              </button>
            </div>
          )}
          {loi && (
            <div className="pos-alert pos-alert-danger" style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between' }}>
              <span>{loi}</span>
              <button type="button" className="btn btn-ghost" onClick={xoaThongBao}>
                <X size={14} />
              </button>
            </div>
          )}

          {!phieuHienTai ? (
            <div style={{ display: 'grid', gap: 16 }}>
              <div style={{ padding: 14, border: '1px solid #e2e8f0', borderRadius: 8, background: '#f8fafc' }}>
                <h4 style={{ margin: '0 0 10px' }}>Tạo phiên kiểm kê mới</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>Theo kế hoạch có sẵn (tùy chọn)</label>
                    <select
                      className="pos-input"
                      value={keHoachChon}
                      onChange={(e) => setKeHoachChon(e.target.value)}
                    >
                      <option value="">-- Tự mở phiên kiểm kê nhanh --</option>
                      {dsKeHoach.map((kh) => (
                        <option key={kh.id} value={kh.id}>
                          {kh.ma_kh} {kh.khu_vuc ? `- ${kh.khu_vuc}` : ''} ({layNhanTrangThai(kh.loai_kiem_ke).nhan})
                        </option>
                      ))}
                    </select>
                  </div>

                  {!keHoachChon && (
                    <>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>Nhóm hàng / Phạm vi</label>
                        <select
                          className="pos-input"
                          value={nhomChon}
                          onChange={(e) => setNhomChon(e.target.value)}
                        >
                          <option value="">Toàn bộ cửa hàng</option>
                          {dsNhomHang.map((n) => (
                            <option key={n.id} value={n.id}>
                              {n.ten_nhom}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>Chế độ đếm</label>
                        <select
                          className="pos-input"
                          value={loaiKiemKe}
                          onChange={(e) => setLoaiKiemKe(e.target.value as 'CHI_TIET' | 'NHANH')}
                        >
                          <option value="CHI_TIET">Chi tiết theo lô / hạn dùng (FEFO)</option>
                          <option value="NHANH">Kiểm kê nhanh theo mặt hàng</option>
                        </select>
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>Khu vực / Quầy kệ</label>
                        <input
                          className="pos-input"
                          placeholder="VD: Kệ đồ uống, Quầy lạnh..."
                          value={khuVuc}
                          onChange={(e) => setKhuVuc(e.target.value)}
                        />
                      </div>
                    </>
                  )}
                </div>

                <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={dangTai}
                    onClick={() =>
                      void batDauPhienKiemKe(
                        keHoachChon
                          ? { keHoachId: keHoachChon }
                          : {
                              nhomHangId: nhomChon || undefined,
                              loaiKiemKe,
                              khuVuc: khuVuc.trim() || undefined,
                            },
                      )
                    }
                  >
                    <Plus size={15} />
                    Bắt đầu kiểm kê
                  </button>
                </div>
              </div>

              <div>
                <h4 style={{ margin: '0 0 8px' }}>Phiếu kiểm kê gần đây ({dsPhieu.length})</h4>
                <div style={{ overflowX: 'auto' }}>
                  <table className="pos-table" style={{ width: '100%' }}>
                    <thead>
                      <tr>
                        <th>Mã phiếu</th>
                        <th>Thời điểm chốt</th>
                        <th>Trạng thái</th>
                        <th style={{ width: 120 }}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dsPhieu.length === 0 ? (
                        <tr>
                          <td colSpan={4} style={{ textAlign: 'center', color: '#64748b' }}>
                            Chưa có phiếu kiểm kê nào. Hãy tạo phiên kiểm kê mới ở trên.
                          </td>
                        </tr>
                      ) : (
                        dsPhieu.slice(0, 12).map((p) => (
                          <tr key={p.id}>
                            <td>{p.maPhieu}</td>
                            <td>{p.chotLuc ? formatNgayVn(p.chotLuc) : '—'}</td>
                            <td>{layNhanTrangThai(p.trangThai).nhan}</td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-ghost"
                                onClick={() => void moPhieuCoSan(p.id)}
                              >
                                Mở phiếu
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 320px' }}>
                  <Search size={16} />
                  <input
                    className="pos-input"
                    data-o-quet-ma="true"
                    placeholder="Quét mã vạch (Enter để +1) hoặc gõ tên / mã hàng / mã lô..."
                    value={tuKhoa}
                    onChange={(e) => setTuKhoa(e.target.value)}
                    onKeyDown={xuLyEnterQuetMa}
                    autoFocus
                  />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={chiHienChenhLech}
                    onChange={(e) => setChiHienChenhLech(e.target.checked)}
                  />
                  Chỉ hiện dòng lệch ({soDongLech})
                </label>
              </div>

              <div style={{ overflowX: 'auto', maxHeight: '46vh', border: '1px solid #e2e8f0', borderRadius: 6 }}>
                <table className="pos-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th>Mã hàng</th>
                      <th>Tên sản phẩm</th>
                      <th>Lô / HSD (FEFO)</th>
                      <th style={{ textAlign: 'right' }}>Tồn hệ thống</th>
                      <th style={{ textAlign: 'center', width: 170 }}>Số lượng thực tế</th>
                      <th style={{ textAlign: 'right' }}>Chênh lệch</th>
                      <th>Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dsDongLoc.map((d) => {
                      const mauLech =
                        d.chenhLech > 0 ? '#15803d' : d.chenhLech < 0 ? '#b91c1c' : '#475569';
                      const daHoanTat = phieuHienTai.trangThai === 'HOAN_TAT';
                      return (
                        <tr key={d.id}>
                          <td>{d.maHang}</td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{d.tenHang}</div>
                            {d.maVach && (
                              <div style={{ fontSize: 11, color: '#64748b' }}>MV: {d.maVach}</div>
                            )}
                          </td>
                          <td>
                            {d.maLo ? (
                              <span>
                                {d.maLo}
                                {d.hanSuDung ? ` (HSD: ${formatNgayVn(d.hanSuDung)})` : ''}
                              </span>
                            ) : (
                              'Tổng mặt hàng'
                            )}
                          </td>
                          <td style={{ textAlign: 'right' }} className="tabular-nums">
                            {d.slSoSach} {d.donViCoSo}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <button
                                type="button"
                                className="btn btn-ghost"
                                disabled={daHoanTat}
                                onClick={() =>
                                  capNhatSoLuongDong(d.id, Math.max(0, Number((d.slThucTe - 1).toFixed(3))))
                                }
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                disabled={daHoanTat}
                                className="pos-input"
                                style={{ width: 76, textAlign: 'right' }}
                                value={d.slThucTe}
                                onChange={(e) => capNhatSoLuongDong(d.id, Number(e.target.value))}
                              />
                              <button
                                type="button"
                                className="btn btn-ghost"
                                disabled={daHoanTat}
                                onClick={() =>
                                  capNhatSoLuongDong(d.id, Number((d.slThucTe + 1).toFixed(3)))
                                }
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: mauLech }} className="tabular-nums">
                            {d.chenhLech > 0 ? `+${d.chenhLech}` : d.chenhLech}
                          </td>
                          <td>
                            <input
                              className="pos-input"
                              disabled={daHoanTat}
                              placeholder="Ghi chú..."
                              value={d.ghiChu}
                              onChange={(e) =>
                                capNhatSoLuongDong(d.id, d.slThucTe, e.target.value)
                              }
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {soDongLech > 0 && phieuHienTai.trangThai !== 'HOAN_TAT' && (
                <div>
                  <label style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>
                    Lý do chênh lệch (bắt buộc khi gửi phiếu điều chỉnh sang Quản trị)
                  </label>
                  <input
                    className="pos-input"
                    placeholder="VD: Kiểm kê thực tế phát hiện hao hụt / nhầm vị trí kệ..."
                    value={lyDoDieuChinh}
                    onChange={(e) => setLyDoDieuChinh(e.target.value)}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="pos-modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            {phieuHienTai && (
              <button type="button" className="btn btn-ghost" onClick={dongPhieuHienTai}>
                ← Danh sách phiếu
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-ghost" onClick={onDong}>
              Đóng
            </button>
            {phieuHienTai && phieuHienTai.trangThai !== 'HOAN_TAT' && (
              <>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={dangTai}
                  onClick={() => void luuNhapPhieu()}
                >
                  <Save size={15} />
                  Lưu nháp & Đối soát
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={dangTai}
                  onClick={() => void hoanTatHoacGuiDieuChinh(lyDoDieuChinh)}
                >
                  <CheckCircle2 size={15} />
                  {soDongLech > 0
                    ? `Gửi duyệt điều chỉnh (${soDongLech} dòng)`
                    : 'Hoàn tất kiểm kê'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
