import React, { useEffect, useMemo, useState } from 'react';
import { layNhanTrangThaiDonHang, tinhDoRongOInputSoLuong } from '@sieuthi/shared';
import { Inbox, Plus, Trash2, X } from 'lucide-react';
import { useNhanHangPosStore } from '../../viewmodels/useNhanHangPosStore';

interface NhanHangPosModalProps {
  mo: boolean;
  onDong: () => void;
}

export const NhanHangPosModal: React.FC<NhanHangPosModalProps> = ({ mo, onDong }) => {
  const {
    danhSachDon,
    danhSachNcc,
    donId,
    nccId,
    dongList,
    dangTai,
    dangGui,
    thongBao,
    loi,
    napDuLieuBanDau,
    chonDon,
    chonNcc,
    quetHoacThemHang,
    capNhatDong,
    xoaDong,
    guiPhieuNhanHang,
    xoaThongBao,
  } = useNhanHangPosStore();

  const [maQuet, setMaQuet] = useState('');

  useEffect(() => {
    if (mo) {
      void napDuLieuBanDau();
    }
  }, [mo, napDuLieuBanDau]);

  useEffect(() => {
    if (!loi && !thongBao) return;
    const t = setTimeout(() => xoaThongBao(), loi ? 4500 : 3500);
    return () => clearTimeout(t);
  }, [loi, thongBao, xoaThongBao]);

  const duKien = useMemo(() => {
    let coThieu = false;
    let coLoi = false;
    let coHong = false;
    let tongDatChuan = 0;
    for (const d of dongList) {
      if (d.laHangNgoaiDon) continue;
      const dat = Math.max(0, d.slThucNhan - d.slLoi);
      tongDatChuan += dat;
      const thieu = d.slConLai > 0 ? Math.max(0, d.slConLai - dat) : 0;
      if (thieu > 0) coThieu = true;
      if (d.slLoi > 0) {
        if (d.loaiLoi === 'HONG') coHong = true;
        else coLoi = true;
      }
    }
    const trangThai = coThieu ? 'THIEU' : coHong ? 'HONG' : coLoi ? 'LOI' : 'DU';
    return { tongDatChuan, trangThai };
  }, [dongList]);

  if (!mo) return null;

  return (
    <div className="pos-modal-backdrop" role="dialog" aria-modal="true" aria-label="Nhận hàng tại quầy">
      <div className="pos-modal" style={{ maxWidth: 960, width: '95vw' }}>
        <div className="pos-modal-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Inbox size={18} />
            Nhận hàng & Nhập kho FEFO (FR-MH-04)
          </h2>
          <button type="button" className="btn-icon" onClick={onDong} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <div className="pos-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <label style={{ flex: 1, minWidth: 240 }}>
              <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Đơn đặt hàng</div>
              <select
                className="pos-input"
                value={donId}
                onChange={(e) => chonDon(e.target.value)}
                disabled={dangTai}
              >
                <option value="">-- Nhận trực tiếp (không theo đơn) --</option>
                {danhSachDon.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.maDon} — {d.tenNcc} ({layNhanTrangThaiDonHang(d.trangThai).nhan})
                  </option>
                ))}
              </select>
            </label>

            <label style={{ flex: 1, minWidth: 220 }}>
              <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Nhà cung cấp</div>
              <select
                className="pos-input"
                value={nccId}
                disabled={Boolean(donId)}
                onChange={(e) => chonNcc(e.target.value)}
              >
                {danhSachNcc.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.maNcc} — {n.tenNcc}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void quetHoacThemHang(maQuet).then(() => setMaQuet(''));
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input
              type="text"
              className="pos-input"
              placeholder="Quét mã vạch hoặc nhập tên/mã hàng để thêm dòng nhận..."
              value={maQuet}
              onChange={(e) => setMaQuet(e.target.value)}
              style={{ flex: 1 }}
            />
            <button type="submit" className="btn btn-secondary">
              <Plus size={14} /> Thêm hàng
            </button>
          </form>

          {loi && <div className="pos-alert pos-alert-danger">{loi}</div>}
          {thongBao && <div className="pos-alert pos-alert-success">{thongBao}</div>}

          <div style={{ maxHeight: 340, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
            <table className="pos-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>Hàng hóa</th>
                  <th style={{ textAlign: 'right' }}>Còn đặt</th>
                  <th style={{ width: 95 }}>Tổng SL giao tới</th>
                  <th style={{ width: 135 }}>SL lỗi (trả ngay)</th>
                  <th style={{ textAlign: 'right' }}>SL đạt chuẩn nhập kho</th>
                  <th style={{ width: 115 }}>Mã lô</th>
                  <th style={{ width: 130 }}>Hạn sử dụng</th>
                  <th style={{ width: 40 }} />
                </tr>
              </thead>
              <tbody>
                {dongList.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 20, color: '#64748b' }}>
                      {dangTai ? 'Đang tải danh sách đơn...' : 'Chưa có dòng hàng nào. Chọn đơn hoặc quét mã hàng.'}
                    </td>
                  </tr>
                ) : (
                  dongList.map((d) => {
                    const dat = d.laHangNgoaiDon ? 0 : Math.max(0, d.slThucNhan - d.slLoi);
                    return (
                      <tr key={d.key}>
                        <td>
                          <strong>{d.tenHang}</strong>
                          <div style={{ fontSize: 11, color: '#64748b' }}>
                            {d.maHang} · {d.donViCoSo}
                            {d.laHangNgoaiDon && ' · Ngoài đơn (Sai hàng)'}
                          </div>
                        </td>
                        <td style={{ textAlign: 'right' }}>{d.slConLai}</td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            className="pos-input pos-qty-auto"
                            style={{
                              width: tinhDoRongOInputSoLuong(d.slThucNhan, {
                                toiThieuCh: 6,
                                demThemCh: 2.6,
                              }),
                            }}
                            value={d.slThucNhan}
                            onChange={(e) =>
                              capNhatDong(d.key, { slThucNhan: Number(e.target.value || 0) })
                            }
                          />
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                            <input
                              type="number"
                              min={0}
                              max={d.slThucNhan}
                              step="any"
                              className="pos-input pos-qty-auto"
                              style={{
                                width: tinhDoRongOInputSoLuong(d.slLoi, {
                                  toiThieuCh: 5.2,
                                  demThemCh: 2.6,
                                }),
                              }}
                              value={d.slLoi}
                              onChange={(e) =>
                                capNhatDong(d.key, { slLoi: Number(e.target.value || 0) })
                              }
                            />
                            <select
                              className="pos-input"
                              style={{ width: 66 }}
                              value={d.loaiLoi}
                              disabled={d.slLoi <= 0}
                              onChange={(e) =>
                                capNhatDong(d.key, { loaiLoi: e.target.value as 'HONG' | 'LOI' })
                              }
                            >
                              <option value="LOI">Lỗi</option>
                              <option value="HONG">Hỏng</option>
                            </select>
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: '#059669' }}>{dat}</td>
                        <td>
                          <input
                            type="text"
                            className="pos-input"
                            style={{ width: 108 }}
                            value={d.maLo}
                            disabled={d.laHangNgoaiDon}
                            onChange={(e) => capNhatDong(d.key, { maLo: e.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            type="date"
                            className="pos-input"
                            style={{ width: 126 }}
                            value={d.hanSuDung}
                            disabled={d.laHangNgoaiDon}
                            onChange={(e) => capNhatDong(d.key, { hanSuDung: e.target.value })}
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn-icon"
                            onClick={() => xoaDong(d.key)}
                            aria-label="Xóa dòng"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
            <span>
              Trạng thái đơn dự kiến:{' '}
              <strong>{donId ? layNhanTrangThaiDonHang(duKien.trangThai).nhan : 'Nhận trực tiếp'}</strong>
            </span>
            <span style={{ color: '#475569' }}>
              Tổng SL đạt chuẩn nhập kho:{' '}
              <strong className="so-tien">{duKien.tongDatChuan.toLocaleString('vi-VN')}</strong> · Giá nhập sẽ do Quản lý nhập sau khi xác nhận thiếu/lỗi
            </span>
          </div>
        </div>

        <div className="pos-modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onDong}>
            Đóng
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={dangGui || dongList.length === 0}
            onClick={() => void guiPhieuNhanHang()}
          >
            {dangGui ? 'Đang lưu...' : 'Xác nhận nhận hàng'}
          </button>
        </div>
      </div>
    </div>
  );
};

