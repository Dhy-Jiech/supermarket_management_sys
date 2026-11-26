import React, { useEffect, useRef } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Eye,
  Loader2,
  Package,
  RefreshCw,
  Search,
  ShoppingCart,
  WifiOff,
  X,
} from 'lucide-react';
import type { SanPhamPosTraCuu, TrangThaiTonPos } from '@sieuthi/shared';
import {
  coTheThemVaoGioTuTraCuu,
  useTraCuuHangStore,
} from '../../viewmodels/useTraCuuHangStore';
import { ProductImagePos } from './ProductImagePos';

interface TraCuuHangPosViewProps {
  laOffline: boolean;
  soMatHangTrongGio: number;
  onQuayLaiBanHang: () => void;
}

function dinhDangTien(soTien: number): string {
  return `${Math.round(soTien).toLocaleString('vi-VN')} đ`;
}

function dinhDangNgayVn(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Không HSD';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function layNhanTrangThaiTon(trangThai: SanPhamPosTraCuu['trangThaiTon']) {
  if (trangThai === 'CON_HANG') {
    return { nhan: 'Còn hàng', lop: 'pos-stock-badge pos-stock-con' };
  }
  if (trangThai === 'SAP_HET') {
    return { nhan: 'Sắp hết', lop: 'pos-stock-badge pos-stock-sap-het' };
  }
  return { nhan: 'Hết hàng', lop: 'pos-stock-badge pos-stock-het' };
}

export const TraCuuHangPosView: React.FC<TraCuuHangPosViewProps> = ({
  laOffline,
  soMatHangTrongGio,
  onQuayLaiBanHang,
}) => {
  const {
    danhMucList,
    ketQua,
    tuKhoa,
    danhMucId,
    trangThaiTon,
    trang,
    dangTai,
    loi,
    chiTietDangXem,
    dangTaiChiTiet,
    thongBaoThemNhanh,
    napDanhMuc,
    taiDanhSach,
    datTuKhoa,
    datDanhMuc,
    datTrangThaiTon,
    datTrang,
    moChiTiet,
    dongChiTiet,
    xoaThongBaoThemNhanh,
    themVaoGioTuTraCuu,
  } = useTraCuuHangStore();

  const oTimRef = useRef<HTMLInputElement>(null);
  const daKhoiTaoRef = useRef(false);

  // Tự động focus ô tìm kiếm & nạp dữ liệu lần đầu khi mở tab
  useEffect(() => {
    oTimRef.current?.focus();
    if (!laOffline) {
      void napDanhMuc();
      void taiDanhSach();
    }
    daKhoiTaoRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [laOffline]);

  // Debounce tìm kiếm 280ms khi người dùng gõ từ khóa
  useEffect(() => {
    if (!daKhoiTaoRef.current || laOffline) return;
    const timer = setTimeout(() => {
      void taiDanhSach({ tuKhoa, trang: 1 });
    }, 280);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tuKhoa]);

  const xuLyNhanPhimTim = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !laOffline) {
      e.preventDefault();
      void taiDanhSach({ tuKhoa, trang: 1 });
    } else if (e.key === 'Escape') {
      if (chiTietDangXem) {
        dongChiTiet();
      } else if (tuKhoa) {
        datTuKhoa('');
      }
    }
  };

  const cacBoLocTrangThai: Array<{
    giaTri: TrangThaiTonPos;
    nhan: string;
    soLuong: number;
  }> = [
      { giaTri: 'TAT_CA', nhan: 'Tất cả', soLuong: ketQua.thongKe.tatCa },
      { giaTri: 'CON_HANG', nhan: 'Còn hàng', soLuong: ketQua.thongKe.conHang },
      { giaTri: 'SAP_HET', nhan: 'Sắp hết', soLuong: ketQua.thongKe.sapHet },
      { giaTri: 'HET_HANG', nhan: 'Hết hàng', soLuong: ketQua.thongKe.hetHang },
    ];

  return (
    <main className="pos-lookup-shell" aria-label="Tra cứu danh mục hàng hóa và tồn kho">
      {/* Thanh tiêu đề & nút quay lại bán hàng giữ nguyên giỏ */}
      <div className="pos-lookup-header">
        <div className="pos-lookup-title-group">
          <div className="pos-lookup-title-icon" aria-hidden="true">
            <Package size={20} />
          </div>
          <div>
            <h1 className="pos-lookup-title">Tra cứu Hàng hóa &amp; Tồn kho</h1>

          </div>
        </div>

        <div className="pos-lookup-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              if (!laOffline) {
                void napDanhMuc();
                void taiDanhSach();
              }
            }}
            disabled={laOffline || dangTai}
          >
            <RefreshCw size={15} className={dangTai ? 'spin-animate' : undefined} />
            Làm mới tồn
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={onQuayLaiBanHang}
          >
            <ArrowLeft size={16} />
            Quay lại Bán hàng
            {soMatHangTrongGio > 0 && (
              <span className="pos-cart-count-pill tabular-nums">{soMatHangTrongGio}</span>
            )}
          </button>
        </div>
      </div>

      {/* Thông báo khi Offline */}
      {laOffline && (
        <div className="pos-lookup-offline-box" role="alert">
          <WifiOff size={20} />
          <div>
            <strong>Cần kết nối mạng để xem tồn kho thời gian thực</strong>
            <div>
              Máy POS đang ở chế độ Ngoại tuyến (Offline). Vui lòng kiểm tra kết nối máy chủ hoặc
              quay lại tab <strong>Bán hàng</strong> để tiếp tục quét mã từ kho cache nội bộ.
            </div>
          </div>
        </div>
      )}

      {/* Toast phản hồi nhanh khi thêm vào giỏ mà vẫn giữ ở màn hình tra cứu */}
      {thongBaoThemNhanh && (
        <div className="pos-alert-bar pos-alert-ok pos-lookup-toast" role="status">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={16} />
            {thongBaoThemNhanh}
          </span>
          <button
            type="button"
            className="btn"
            style={{ padding: '2px 8px' }}
            onClick={xoaThongBaoThemNhanh}
            aria-label="Đóng thông báo"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Thanh tìm kiếm & bộ lọc */}
      <section className="pos-lookup-toolbar" aria-label="Bộ lọc tìm kiếm hàng hóa">
        <div className="pos-lookup-search-row">
          <div className="pos-lookup-search-wrap">
            <Search size={18} className="pos-lookup-search-icon" aria-hidden="true" />
            <input
              ref={oTimRef}
              type="text"
              className="pos-lookup-search-input"
              value={tuKhoa}
              onChange={(e) => datTuKhoa(e.target.value)}
              onKeyDown={xuLyNhanPhimTim}
              placeholder="Quét mã vạch hoặc nhập tên sản phẩm (không dấu), mã SKU..."
              aria-label="Tìm kiếm hàng hóa theo tên, mã SKU hoặc mã vạch"
              disabled={laOffline}
            />
            {tuKhoa && (
              <button
                type="button"
                className="pos-lookup-clear-btn"
                onClick={() => {
                  datTuKhoa('');
                  oTimRef.current?.focus();
                }}
                aria-label="Xóa từ khóa tìm kiếm"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <select
            className="pos-lookup-select"
            value={danhMucId}
            onChange={(e) => void datDanhMuc(e.target.value)}
            aria-label="Lọc theo nhóm hàng"
            disabled={laOffline}
          >
            <option value="">Tất cả danh mục ({danhMucList.length})</option>
            {danhMucList.map((nhom) => (
              <option key={nhom.id} value={nhom.id}>
                {nhom.tenNhom} ({nhom.soSanPham})
              </option>
            ))}
          </select>
        </div>

        <div className="pos-lookup-filter-row">
          <div className="pos-chip-group" role="group" aria-label="Lọc theo trạng thái tồn kho">
            {cacBoLocTrangThai.map((item) => {
              const dangChon = trangThaiTon === item.giaTri;
              return (
                <button
                  key={item.giaTri}
                  type="button"
                  className={`pos-chip-filter ${dangChon ? 'active' : ''}`}
                  onClick={() => void datTrangThaiTon(item.giaTri)}
                  disabled={laOffline}
                >
                  <span>{item.nhan}</span>
                  <span className="pos-chip-count tabular-nums">{item.soLuong}</span>
                </button>
              );
            })}
          </div>

          <div className="pos-lookup-summary tabular-nums">
            Hiển thị <strong>{ketQua.danhSach.length}</strong> /{' '}
            <strong>{ketQua.tongSo}</strong> sản phẩm
          </div>
        </div>
      </section>

      {/* Bảng kết quả */}
      <section className="pos-lookup-table-card">
        {loi && !laOffline && (
          <div className="pos-lookup-state-box pos-lookup-error-box" role="alert">
            <AlertCircle size={20} />
            <span>{loi}</span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void taiDanhSach()}
            >
              Thử lại
            </button>
          </div>
        )}

        {!loi && !laOffline && dangTai && ketQua.danhSach.length === 0 && (
          <div className="pos-lookup-state-box">
            <Loader2 size={22} className="spin-animate" />
            <span>Đang tải danh sách hàng hóa &amp; tồn kho...</span>
          </div>
        )}

        {!loi && !laOffline && !dangTai && ketQua.danhSach.length === 0 && (
          <div className="pos-lookup-state-box">
            <Package size={24} />
            <div>
              <strong>Không tìm thấy sản phẩm phù hợp</strong>
              <div style={{ color: 'var(--text-muted)', marginTop: 4 }}>
                Thử đổi từ khóa không dấu, quét lại mã vạch hoặc bỏ bộ lọc danh mục/trạng thái tồn.
              </div>
            </div>
          </div>
        )}

        {!laOffline && ketQua.danhSach.length > 0 && (
          <div className="pos-lookup-table-wrap">
            <table className="pos-lookup-table">
              <thead>
                <tr>
                  <th style={{ width: '29%' }}>Sản phẩm &amp; Danh mục</th>
                  <th style={{ width: '14%' }}>Mã SKU / Mã vạch</th>
                  <th style={{ width: '18%' }}>Đơn vị tính &amp; Giá bán</th>
                  <th style={{ width: '15%', textAlign: 'right' }}>Tồn khả dụng</th>
                  <th style={{ width: '12%' }}>HSD gần nhất</th>
                  <th style={{ width: '12%', textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {ketQua.danhSach.map((sp) => {
                  const badge = layNhanTrangThaiTon(sp.trangThaiTon);
                  const duocThem = coTheThemVaoGioTuTraCuu(sp);
                  const ngungBan =
                    sp.trangThai !== 'DANG_BAN' || sp.trangThaiNhom === 'NGUNG_BAN';

                  return (
                    <tr
                      key={sp.id}
                      className="pos-lookup-row"
                      onClick={() => void moChiTiet(sp)}
                    >
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <ProductImagePos
                            tenSanPham={sp.tenHang}
                            hinhAnh={sp.hinhAnh}
                            hinhAnhMacDinhNhom={sp.hinhAnhMacDinhNhom}
                            maNhom={sp.maNhom}
                            tenNhom={sp.tenNhom}
                            kichThuoc={44}
                            boGoc={10}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div className="pos-lookup-prod-name">
                              {sp.tenHang}
                              {ngungBan && (
                                <span className="pos-stock-badge pos-stock-stopped">Ngừng bán</span>
                              )}
                            </div>
                            <div className="pos-lookup-prod-cat">{sp.tenNhom}</div>
                          </div>
                        </div>
                      </td>

                      <td className="tabular-nums">
                        <div className="pos-lookup-sku">{sp.maHang}</div>
                        <div className="pos-lookup-barcode">
                          {sp.maVachChinh || 'Chưa có mã vạch'}
                        </div>
                      </td>

                      <td className="tabular-nums">
                        <div className="pos-lookup-uom-list">
                          {sp.donViList.slice(0, 3).map((dv) => (
                            <div key={dv.id} className="pos-lookup-uom-line">
                              <span className="pos-lookup-uom-name">
                                {dv.tenDv}
                                {dv.heSoQuyDoi > 1 ? ` (×${dv.heSoQuyDoi})` : ''}
                              </span>
                              <strong className="pos-lookup-uom-price">
                                {dinhDangTien(dv.giaBan)}
                              </strong>
                            </div>
                          ))}
                          {sp.donViList.length > 3 && (
                            <div className="pos-lookup-uom-more">
                              +{sp.donViList.length - 3} đơn vị khác...
                            </div>
                          )}
                        </div>
                      </td>

                      <td style={{ textAlign: 'right' }} className="tabular-nums">
                        <div className="pos-lookup-stock-qty">
                          {sp.quyDoiTonHienThi}
                        </div>
                        <div>
                          <span className={badge.lop}>{badge.nhan}</span>
                        </div>
                      </td>

                      <td className="tabular-nums">
                        <span className="pos-lookup-hsd">
                          <CalendarClock size={13} />
                          {dinhDangNgayVn(sp.hanSuDungGanNhat)}
                        </span>
                      </td>

                      <td
                        style={{ textAlign: 'right' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="pos-lookup-row-actions">
                          <button
                            type="button"
                            className="btn btn-secondary pos-lookup-btn-detail"
                            onClick={() => void moChiTiet(sp)}
                            title="Xem chi tiết các đơn vị tính và lô FEFO"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary pos-lookup-btn-add"
                            disabled={!duocThem}
                            onClick={() => themVaoGioTuTraCuu(sp)}
                            title={
                              duocThem
                                ? 'Thêm nhanh 1 đơn vị cơ sở vào giỏ hàng hiện tại'
                                : ngungBan
                                  ? 'Sản phẩm đang ngừng bán'
                                  : 'Hết tồn kho khả dụng'
                            }
                          >
                            <ShoppingCart size={14} />
                            Thêm
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Phân trang */}
        {!laOffline && ketQua.tongTrang > 1 && (
          <div className="pos-lookup-pagination">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={trang <= 1 || dangTai}
              onClick={() => void datTrang(trang - 1)}
            >
              Trang trước
            </button>
            <span className="tabular-nums" style={{ fontWeight: 600 }}>
              Trang {trang} / {ketQua.tongTrang}
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={trang >= ketQua.tongTrang || dangTai}
              onClick={() => void datTrang(trang + 1)}
            >
              Trang sau
            </button>
          </div>
        )}
      </section>

      {/* Modal Chi tiết sản phẩm (Chỉ đọc: UOM + Lô FEFO, không có giá nhập/vốn) */}
      {chiTietDangXem && (
        <div
          className="pos-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pos-lookup-detail-title"
          onClick={dongChiTiet}
        >
          <div
            className="pos-modal"
            style={{ width: 'min(680px, 94vw)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pos-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <ProductImagePos
                  tenSanPham={chiTietDangXem.tenHang}
                  hinhAnh={chiTietDangXem.hinhAnh}
                  hinhAnhMacDinhNhom={chiTietDangXem.hinhAnhMacDinhNhom}
                  maNhom={chiTietDangXem.maNhom}
                  tenNhom={chiTietDangXem.tenNhom}
                  kichThuoc={72}
                  boGoc={14}
                />
                <div>
                  <h2 id="pos-lookup-detail-title" style={{ margin: 0, fontSize: 17 }}>
                    {chiTietDangXem.tenHang}
                  </h2>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                    Mã SKU: <strong>{chiTietDangXem.maHang}</strong> · Nhóm:{' '}
                    <strong>{chiTietDangXem.tenNhom}</strong>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '6px 10px' }}
                onClick={dongChiTiet}
                aria-label="Đóng chi tiết sản phẩm"
              >
                <X size={16} />
              </button>
            </div>

            <div className="pos-modal-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
              <div className="pos-lookup-detail-stats">
                <div className="pos-lookup-stat-card">
                  <span className="pos-lookup-stat-label">Tồn khả dụng</span>
                  <strong className="pos-lookup-stat-value tabular-nums">
                    {chiTietDangXem.quyDoiTonHienThi}
                  </strong>
                  <span className={layNhanTrangThaiTon(chiTietDangXem.trangThaiTon).lop}>
                    {layNhanTrangThaiTon(chiTietDangXem.trangThaiTon).nhan}
                  </span>
                </div>
                <div className="pos-lookup-stat-card">
                  <span className="pos-lookup-stat-label">HSD lô gần nhất (FEFO)</span>
                  <strong className="pos-lookup-stat-value tabular-nums">
                    {dinhDangNgayVn(chiTietDangXem.hanSuDungGanNhat)}
                  </strong>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Ngưỡng cảnh báo: {chiTietDangXem.tonToiThieu} {chiTietDangXem.donViCoSo}
                  </span>
                </div>
              </div>

              <h3 className="pos-lookup-section-heading">Bảng giá theo Đơn vị tính (UOM)</h3>
              <table className="pos-lookup-subtable">
                <thead>
                  <tr>
                    <th>Đơn vị</th>
                    <th>Quy đổi</th>
                    <th>Mã vạch</th>
                    <th style={{ textAlign: 'right' }}>Giá bán</th>
                    <th style={{ textAlign: 'right' }}>Thêm giỏ</th>
                  </tr>
                </thead>
                <tbody>
                  {chiTietDangXem.donViList.map((dv) => {
                    const duocThem = coTheThemVaoGioTuTraCuu(chiTietDangXem);
                    return (
                      <tr key={dv.id}>
                        <td>
                          <strong>{dv.tenDv}</strong>
                          {dv.laCoSo && (
                            <span className="pos-lookup-uom-base-tag">Cơ sở</span>
                          )}
                        </td>
                        <td className="tabular-nums">
                          1 {dv.tenDv} = {dv.heSoQuyDoi} {chiTietDangXem.donViCoSo}
                        </td>
                        <td className="tabular-nums">{dv.maVach || '—'}</td>
                        <td
                          className="tabular-nums"
                          style={{ textAlign: 'right', fontWeight: 700, color: 'var(--accent-primary)' }}
                        >
                          {dinhDangTien(dv.giaBan)}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ padding: '5px 10px', minHeight: 32, fontSize: 12.5 }}
                            disabled={!duocThem}
                            onClick={() => themVaoGioTuTraCuu(chiTietDangXem, dv)}
                          >
                            <ShoppingCart size={13} />
                            Thêm {dv.tenDv}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <h3 className="pos-lookup-section-heading" style={{ marginTop: 18 }}>
                Các lô hàng còn tồn khả dụng (Thứ tự FEFO)
              </h3>
              {dangTaiChiTiet ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 0' }}>
                  <Loader2 size={16} className="spin-animate" />
                  <span>Đang tải danh sách lô hàng...</span>
                </div>
              ) : !chiTietDangXem.loHangList || chiTietDangXem.loHangList.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', padding: '8px 0' }}>
                  Hiện không có lô hàng khả dụng (còn tồn &amp; chưa hết hạn).
                </div>
              ) : (
                <table className="pos-lookup-subtable">
                  <thead>
                    <tr>
                      <th>Mã lô</th>
                      <th>Hạn sử dụng</th>
                      <th style={{ textAlign: 'right' }}>
                        Số lượng tồn ({chiTietDangXem.donViCoSo})
                      </th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chiTietDangXem.loHangList.map((lo) => (
                      <tr key={lo.id}>
                        <td className="tabular-nums">
                          <strong>{lo.maLo}</strong>
                        </td>
                        <td className="tabular-nums">{dinhDangNgayVn(lo.hanSuDung)}</td>
                        <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 600 }}>
                          {lo.soLuongTon.toLocaleString('vi-VN')}
                        </td>
                        <td>
                          <span
                            className={
                              lo.trangThai === 'CAN_DATE_1' || lo.trangThai === 'CAN_DATE_2'
                                ? 'pos-stock-badge pos-stock-sap-het'
                                : 'pos-stock-badge pos-stock-con'
                            }
                          >
                            {lo.trangThai === 'CAN_DATE_1' || lo.trangThai === 'CAN_DATE_2'
                              ? 'Cận date'
                              : 'Còn hạn'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="pos-modal-footer">
              <button type="button" className="btn btn-secondary" onClick={dongChiTiet}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

