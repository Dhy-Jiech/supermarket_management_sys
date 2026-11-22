import { useEffect, useState, type RefObject } from 'react';
import { Barcode, Scale, Trash2, ShoppingBag } from 'lucide-react';
import type { TinhTienHoaDonKetQua } from '@sieuthi/shared';
import type { DonViPos, DongGioHang } from '../../models/types';
import type { KetQuaTraMaVach } from '../../models/repositories/danhMucKhoRepository';
import { dinhDangTienVnd } from '../../models/utils/chuanHoa';

interface DanhSachHangPosProps {
  oTimRef: RefObject<HTMLInputElement>;
  dongList: DongGioHang[];
  ketQuaTinh: TinhTienHoaDonKetQua;
  dongDangChonId: string | null;
  timKiemHang: (tuKhoa: string) => KetQuaTraMaVach[];
  layDonViCuaHang: (hangHoaId: string) => DonViPos[];
  onQuetHoacNhapMa: (maVach: string) => {
    thanhCong: boolean;
    daChanNgungBan?: boolean;
    thongDiep?: string;
  };
  onChonTuTimKiem: (kq: KetQuaTraMaVach) => void;
  onChonDong: (dongId: string) => void;
  onCapNhatSoLuong: (dongId: string, soLuong: number) => void;
  onDocCan: (dongId: string) => void;
  onDoiDonVi: (dongId: string, donViId: string) => void;
  onXoaDong: (dongId: string) => void;
}

export function DanhSachHangPos({
  oTimRef,
  dongList,
  ketQuaTinh,
  dongDangChonId,
  timKiemHang,
  layDonViCuaHang,
  onQuetHoacNhapMa,
  onChonTuTimKiem,
  onChonDong,
  onCapNhatSoLuong,
  onDocCan,
  onDoiDonVi,
  onXoaDong,
}: DanhSachHangPosProps) {
  const [tuKhoa, setTuKhoa] = useState('');
  const [goiY, setGoiY] = useState<KetQuaTraMaVach[]>([]);
  const [viTriChon, setViTriChon] = useState(0);

  useEffect(() => {
    const q = tuKhoa.trim();
    if (!q) {
      setGoiY([]);
      return;
    }
    const ds = timKiemHang(q);
    setGoiY(ds);
    setViTriChon(0);
  }, [tuKhoa, timKiemHang]);

  const xuLyEnter = () => {
    const q = tuKhoa.trim();
    if (!q) return;

    const kqMa = onQuetHoacNhapMa(q);
    if (kqMa.thanhCong || kqMa.daChanNgungBan) {
      setTuKhoa('');
      setGoiY([]);
      return;
    }

    if (goiY.length > 0) {
      const muc = goiY[viTriChon] || goiY[0];
      onChonTuTimKiem(muc);
      setTuKhoa('');
      setGoiY([]);
    }
  };

  return (
    <section className="pos-panel" aria-label="Danh sách hàng hóa trong đơn">
      <div className="pos-search-wrap">
        <div className="pos-search-row">
          <div className="pos-search-input-box">
            <input
              ref={oTimRef}
              data-o-quet-ma="true"
              type="text"
              className="pos-search-input"
              placeholder="Quét mã vạch hoặc gõ tên hàng không dấu để tìm nhanh..."
              aria-label="Quét mã vạch hoặc tìm tên hàng hóa"
              value={tuKhoa}
              onChange={(e) => setTuKhoa(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && goiY.length > 0) {
                  e.preventDefault();
                  setViTriChon((prev) => (prev + 1) % goiY.length);
                } else if (e.key === 'ArrowUp' && goiY.length > 0) {
                  e.preventDefault();
                  setViTriChon((prev) => (prev - 1 + goiY.length) % goiY.length);
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  xuLyEnter();
                } else if (e.key === 'Escape') {
                  setGoiY([]);
                }
              }}
            />
            <kbd className="pos-search-kbd">F1</kbd>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            style={{ height: 48, padding: '0 18px', fontSize: 15 }}
            onClick={xuLyEnter}
            aria-label="Thêm hàng từ mã"
          >
            <Barcode size={19} />
            Thêm
          </button>
        </div>

        {goiY.length > 0 && (
          <div className="pos-search-dropdown" role="listbox" aria-label="Gợi ý sản phẩm">
            {goiY.map((item, idx) => (
              <button
                key={`${item.sanPham.id}-${item.donVi.id}`}
                type="button"
                role="option"
                aria-selected={idx === viTriChon}
                data-active={idx === viTriChon}
                className="pos-search-item"
                onClick={() => {
                  onChonTuTimKiem(item);
                  setTuKhoa('');
                  setGoiY([]);
                  oTimRef.current?.focus();
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span>{item.sanPham.tenHang}</span>
                    {(item.sanPham.trangThai !== 'DANG_BAN' ||
                      item.sanPham.daXoa ||
                      item.sanPham.trangThaiNhom === 'NGUNG_BAN') && (
                      <span
                        style={{
                          fontSize: 11,
                          padding: '1px 6px',
                          borderRadius: 4,
                          background: '#fee2e2',
                          color: '#dc2626',
                          fontWeight: 600,
                        }}
                      >
                        {item.sanPham.trangThaiNhom === 'NGUNG_BAN'
                          ? 'Danh mục ngừng bán'
                          : 'Ngừng bán'}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    {item.sanPham.maHang} · ĐVT: {item.donVi.tenDV}
                    {item.sanPham.loaiHang === 'CAN_KY' ? ' · Hàng cân ký' : ''}
                  </div>
                </div>
                <strong className="so-tien">{dinhDangTienVnd(item.donVi.giaBan)}</strong>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="pos-table-wrap">
        {dongList.length === 0 ? (
          <div
            role="status"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              color: '#64748b',
              padding: 24,
              textAlign: 'center',
            }}
          >
            <ShoppingBag size={42} strokeWidth={1.5} />
            <h3 style={{ margin: '12px 0 4px', color: '#0f172a' }}>
              Đơn hàng chưa có sản phẩm
            </h3>
            <p style={{ margin: 0, fontSize: 13 }}>
              Quét mã vạch bằng đầu đọc hoặc nhấn <strong>F1</strong> để tìm tên sản phẩm.
            </p>
          </div>
        ) : (
          <table className="pos-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Mặt hàng</th>
                <th>ĐVT</th>
                <th>Số lượng</th>
                <th style={{ textAlign: 'right' }}>Đơn giá</th>
                <th style={{ textAlign: 'right' }}>Giảm</th>
                <th style={{ textAlign: 'right' }}>Thành tiền</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {dongList.map((dong, index) => {
                const dongTinh = ketQuaTinh.dongHangList[index];
                const dsDonVi = layDonViCuaHang(dong.hangHoaId);
                const giamDong =
                  (dongTinh?.tienGiamKhuyenMai || 0) + (dongTinh?.tienGiamTay || 0);

                return (
                  <tr
                    key={dong.dongId}
                    data-selected={dong.dongId === dongDangChonId}
                    onClick={() => onChonDong(dong.dongId)}
                  >
                    <td className="tabular-nums">{index + 1}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{dong.tenHang}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        {dong.maHang}
                        {dong.giamTay ? ` · Giảm tay: ${dong.giamTay.lyDo}` : ''}
                      </div>
                      {dongTinh?.khuyenMaiDuocChon && dongTinh.tienGiamKhuyenMai > 0 && (
                        <div
                          style={{
                            marginTop: 2,
                            display: 'inline-block',
                            fontSize: 11,
                            padding: '1px 6px',
                            borderRadius: 4,
                            background: '#dcfce7',
                            color: '#15803d',
                            fontWeight: 600,
                          }}
                        >
                          KM: {dongTinh.khuyenMaiDuocChon.tenKm || dongTinh.khuyenMaiDuocChon.maKm || 'Khuyến mãi'}{' '}
                          (
                          {dongTinh.khuyenMaiDuocChon.loai === 'GIAM_PHAN_TRAM' ||
                          dongTinh.khuyenMaiDuocChon.donViGiam === 'PHAN_TRAM'
                            ? `-${dongTinh.khuyenMaiDuocChon.mucGiam}%`
                            : `-${dinhDangTienVnd(dongTinh.tienGiamKhuyenMai)}`}
                          )
                        </div>
                      )}
                    </td>
                    <td>
                      {dsDonVi.length > 1 ? (
                        <select
                          aria-label={`Đơn vị của ${dong.tenHang}`}
                          value={dong.donViId}
                          onChange={(e) => onDoiDonVi(dong.dongId, e.target.value)}
                          className="pos-input"
                          style={{ height: 40, padding: '0 8px', fontSize: 13.5 }}
                        >
                          {dsDonVi.map((dv) => (
                            <option key={dv.id} value={dv.id}>
                              {dv.tenDV}
                            </option>
                          ))}
                        </select>
                      ) : (
                        dong.tenDonVi
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="pos-qty-box">
                          <button
                            type="button"
                            className="pos-qty-btn"
                            aria-label={`Giảm số lượng ${dong.tenHang}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              const buoc = dong.loaiHang === 'CAN_KY' ? 0.1 : 1;
                              const moi = Number((dong.soLuong - buoc).toFixed(3));
                              if (moi > 0) onCapNhatSoLuong(dong.dongId, moi);
                            }}
                          >
                            −
                          </button>
                          <input
                            type="number"
                            step={dong.loaiHang === 'CAN_KY' ? '0.001' : '1'}
                            min="0.001"
                            aria-label={`Số lượng ${dong.tenHang}`}
                            className="pos-qty-input"
                            value={dong.soLuong}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              if (Number.isFinite(val) && val > 0) {
                                onCapNhatSoLuong(dong.dongId, val);
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="pos-qty-btn"
                            aria-label={`Tăng số lượng ${dong.tenHang}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              const buoc = dong.loaiHang === 'CAN_KY' ? 0.1 : 1;
                              onCapNhatSoLuong(
                                dong.dongId,
                                Number((dong.soLuong + buoc).toFixed(3)),
                              );
                            }}
                          >
                            +
                          </button>
                        </div>

                        {dong.loaiHang === 'CAN_KY' && (
                          <button
                            type="button"
                            className="btn btn-icon"
                            title="Lấy khối lượng từ cân điện tử"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDocCan(dong.dongId);
                            }}
                          >
                            <Scale size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }} className="so-tien">
                      {dinhDangTienVnd(dong.donGia)}
                    </td>
                    <td style={{ textAlign: 'right', color: '#dc2626', fontWeight: 600 }} className="so-tien">
                      {giamDong > 0 ? `-${dinhDangTienVnd(giamDong)}` : '—'}
                    </td>
                    <td
                      style={{ textAlign: 'right', fontWeight: 700, fontSize: 15, color: '#0b1628' }}
                      className="so-tien"
                    >
                      {giamDong > 0 && dongTinh?.thanhTienGoc ? (
                        <div>
                          <div
                            style={{
                              fontSize: 11.5,
                              color: '#94a3b8',
                              textDecoration: 'line-through',
                              fontWeight: 400,
                            }}
                          >
                            {dinhDangTienVnd(dongTinh.thanhTienGoc)}
                          </div>
                          <div>
                            {dinhDangTienVnd(
                              dongTinh?.thanhTienSauGiamDong ??
                                Math.round(dong.soLuong * dong.donGia),
                            )}
                          </div>
                        </div>
                      ) : (
                        dinhDangTienVnd(
                          dongTinh?.thanhTienSauGiamDong ??
                            Math.round(dong.soLuong * dong.donGia),
                        )
                      )}
                    </td>
                    <td style={{ textAlign: 'right', paddingLeft: 14 }}>
                      <button
                        type="button"
                        className="btn btn-icon"
                        style={{ color: '#dc2626', borderColor: '#fecaca' }}
                        aria-label={`Xóa ${dong.tenHang}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onXoaDong(dong.dongId);
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
