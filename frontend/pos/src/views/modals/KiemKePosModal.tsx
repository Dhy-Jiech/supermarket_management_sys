import React, { useEffect, useMemo, useRef, useState } from 'react';
import { layNhanTrangThai } from '@sieuthi/shared';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Barcode,
  Check,
  CheckCircle2,
  ClipboardList,
  Eye,
  Filter,
  Layers,
  Plus,
  Save,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { DongKiemKePos } from '../../models/types';
import { useAuthCaStore } from '../../viewmodels/useAuthCaStore';
import { useBarcodeScanner } from '../../viewmodels/useBarcodeScanner';
import { useKiemKePosStore } from '../../viewmodels/useKiemKePosStore';

function formatNgayVn(iso?: string | null): string {
  if (!iso) return 'Không HSD';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(d);
}

function formatNgayGioVn(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(d);
}

const GOI_Y_GHI_CHU_NHANH = [
  'Khách lấy lô date mới (lệch lô FEFO)',
  'Hư hỏng/Hao hụt',
  'Nhầm kiểm đếm',
];

function layNhanCanhBaoHanLo(d: DongKiemKePos): {
  nhan: string;
  lop: 'is-ok' | 'is-warn' | 'is-danger' | 'is-muted';
} | null {
  if (!d.hanSuDung) return null;
  if (d.trangThaiHanLo === 'HET_HAN' || (d.soNgayConLai != null && d.soNgayConLai < 0)) {
    return { nhan: 'Đã quá hạn', lop: 'is-danger' };
  }
  if (d.trangThaiHanLo === 'CAN_DATE_1') {
    return {
      nhan: d.soNgayConLai != null ? `Sát hạn (${d.soNgayConLai} ngày)` : 'Sát hạn',
      lop: 'is-danger',
    };
  }
  if (d.trangThaiHanLo === 'CAN_DATE_2') {
    return {
      nhan: d.soNgayConLai != null ? `Cận hạn (${d.soNgayConLai} ngày)` : 'Cận hạn',
      lop: 'is-warn',
    };
  }
  return { nhan: 'Còn hạn', lop: 'is-ok' };
}

interface KiemKePosModalProps {
  mo: boolean;
  onDong: () => void;
}

export const KiemKePosModal: React.FC<KiemKePosModalProps> = ({ mo, onDong }) => {
  const coQuyenDuyetKho = useAuthCaStore((s) => s.coQuyen('kho.duyet'));
  const {
    dsNhomHang,
    dsKeHoach,
    dsPhieu,
    phieuHienTai,
    daDemIds,
    hangHoaDangQuetId,
    dongVuaQuetId,
    ketQuaCanBangGanNhat,
    dangTai,
    thongBao,
    loi,
    datTrangThaiMoModal,
    taiDuLieuBanDau,
    batDauPhienKiemKe,
    moPhieuCoSan,
    capNhatSoLuongDong,
    danhDauDaKiemDong,
    xoaLocSanPhamQuet,
    quetMaVachKiemKe,
    luuNhapPhieu,
    hoanTatHoacGuiDieuChinh,
    dongPhieuHienTai,
    xoaThongBao,
  } = useKiemKePosStore();

  // State tạo phiên mới
  const [keHoachChon, setKeHoachChon] = useState('');
  const [nhomChonTao, setNhomChonTao] = useState('');
  const [loaiKiemKe, setLoaiKiemKe] = useState<'CHI_TIET' | 'NHANH'>('CHI_TIET');
  const [khuVuc, setKhuVuc] = useState('');

  // State bộ lọc trên bảng kiểm đếm
  const [tuKhoa, setTuKhoa] = useState('');
  const [locNhomId, setLocNhomId] = useState('');
  const [boLocTrangThaiDem, setBoLocTrangThaiDem] = useState<
    'TAT_CA' | 'CHUA_KIEM' | 'CO_CHENH_LECH'
  >('TAT_CA');
  const [hienLoHetTon, setHienLoHetTon] = useState(true);
  const [lyDoDieuChinh, setLyDoDieuChinh] = useState('');
  const [cheDoXacNhan, setCheDoXacNhan] = useState<
    null | 'HOAN_TAT' | 'DUYET_NGAY' | 'GUI_DUYET'
  >(null);

  const oTimKiemRef = useRef<HTMLInputElement>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    datTrangThaiMoModal(mo);
    if (mo) {
      void taiDuLieuBanDau();
    }
    return () => {
      datTrangThaiMoModal(false);
    };
  }, [mo, datTrangThaiMoModal, taiDuLieuBanDau]);

  // Tự động ẩn thông báo / cảnh báo sau 3.5–4.5 giây
  useEffect(() => {
    if (!loi && !thongBao) return;
    const t = setTimeout(() => xoaThongBao(), loi ? 4500 : 3500);
    return () => clearTimeout(t);
  }, [loi, thongBao, xoaThongBao]);

  // Tự cuộn và focus ô nhập số lượng của dòng vừa quét mã vạch
  useEffect(() => {
    if (!dongVuaQuetId) return;
    const el = inputRefs.current[dongVuaQuetId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (hangHoaDangQuetId) {
        el.focus();
        el.select();
      }
    }
  }, [dongVuaQuetId, hangHoaDangQuetId]);

  // Lắng nghe máy quét mã vạch USB HID trực tiếp khi đang đứng trong bảng kiểm kê
  useBarcodeScanner(
    (maVach) => {
      quetMaVachKiemKe(maVach);
    },
    { kichHoat: mo && Boolean(phieuHienTai) && cheDoXacNhan === null },
  );

  // Tính tổng chênh lệch ròng theo từng sản phẩm để nhận diện "Điều chỉnh lệch lô FEFO" (+3 lô cũ & -3 lô mới = 0 mất hàng)
  const tongHopTheoSanPham = useMemo(() => {
    const map = new Map<
      string,
      { tongSoSach: number; tongThucTe: number; chenhRong: number; soDongLechLo: number }
    >();
    if (!phieuHienTai) return map;
    for (const d of phieuHienTai.dong) {
      const cur = map.get(d.hangHoaId) || {
        tongSoSach: 0,
        tongThucTe: 0,
        chenhRong: 0,
        soDongLechLo: 0,
      };
      cur.tongSoSach = Number((cur.tongSoSach + d.slSoSach).toFixed(3));
      cur.tongThucTe = Number((cur.tongThucTe + d.slThucTe).toFixed(3));
      cur.chenhRong = Number((cur.tongThucTe - cur.tongSoSach).toFixed(3));
      if (d.chenhLech !== 0) cur.soDongLechLo += 1;
      map.set(d.hangHoaId, cur);
    }
    return map;
  }, [phieuHienTai]);

  const thongKeKpi = useMemo(() => {
    if (!phieuHienTai) {
      return {
        tongDong: 0,
        soSanPham: 0,
        daDem: 0,
        soDongThua: 0,
        soDongThieu: 0,
        soDongLech: 0,
        soSpChiLechFefo: 0,
      };
    }
    let daDem = 0;
    let soDongThua = 0;
    let soDongThieu = 0;
    for (const d of phieuHienTai.dong) {
      if (daDemIds[d.id] || d.chenhLech !== 0 || phieuHienTai.trangThai === 'HOAN_TAT') {
        daDem += 1;
      }
      if (d.chenhLech > 0) soDongThua += 1;
      else if (d.chenhLech < 0) soDongThieu += 1;
    }
    let soSpChiLechFefo = 0;
    for (const v of tongHopTheoSanPham.values()) {
      if (v.soDongLechLo > 0 && Math.abs(v.chenhRong) < 0.001) {
        soSpChiLechFefo += 1;
      }
    }
    return {
      tongDong: phieuHienTai.dong.length,
      soSanPham: tongHopTheoSanPham.size,
      daDem,
      soDongThua,
      soDongThieu,
      soDongLech: soDongThua + soDongThieu,
      soSpChiLechFefo,
    };
  }, [phieuHienTai, daDemIds, tongHopTheoSanPham]);

  const dsDongLoc = useMemo(() => {
    if (!phieuHienTai) return [];
    const q = tuKhoa.trim().toLowerCase();
    return phieuHienTai.dong.filter((d) => {
      // Ưu tiên lọc theo sản phẩm nhiều lô vừa quét mã vạch (Decision 1)
      if (hangHoaDangQuetId && d.hangHoaId !== hangHoaDangQuetId) return false;

      // Lọc ẩn lô có tồn hệ thống = 0 (Decision 2: dòng tồn 0 đã nhập thực tế > 0 luôn giữ hiển thị!)
      if (!hienLoHetTon && d.slSoSach <= 0 && d.slThucTe <= 0) return false;

      if (locNhomId && d.nhomHangId !== locNhomId) return false;

      const daKiem = Boolean(daDemIds[d.id] || d.chenhLech !== 0);
      if (boLocTrangThaiDem === 'CHUA_KIEM' && daKiem) return false;
      if (boLocTrangThaiDem === 'CO_CHENH_LECH' && d.chenhLech === 0) return false;

      if (!q) return true;
      return (
        d.maHang.toLowerCase().includes(q) ||
        d.tenHang.toLowerCase().includes(q) ||
        (d.maVach || '').toLowerCase().includes(q) ||
        (d.maLo || '').toLowerCase().includes(q) ||
        (d.danhSachMaVach || []).some((mv) => mv.toLowerCase().includes(q))
      );
    });
  }, [
    phieuHienTai,
    tuKhoa,
    hangHoaDangQuetId,
    hienLoHetTon,
    locNhomId,
    boLocTrangThaiDem,
    daDemIds,
  ]);

  const cacDongChenhLech = useMemo(
    () => (phieuHienTai ? phieuHienTai.dong.filter((d) => d.chenhLech !== 0) : []),
    [phieuHienTai],
  );

  if (!mo) return null;

  const xuLyEnterQuetMa = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const ma = tuKhoa.trim();
    if (!ma) return;
    const kq = quetMaVachKiemKe(ma);
    if (kq.timThay) {
      setTuKhoa('');
    }
  };

  const xacNhanThucThi = async () => {
    if (!cheDoXacNhan) return;
    const duyetNgay = cheDoXacNhan === 'DUYET_NGAY';
    const ok = await hoanTatHoacGuiDieuChinh(lyDoDieuChinh, duyetNgay);
    if (ok) {
      setCheDoXacNhan(null);
      setLyDoDieuChinh('');
    }
  };

  return (
    <div
      className="pos-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Kiểm kê tồn kho theo lô FEFO"
    >
      <div className="pos-kk-modal">
        {/* HEADER */}
        <header className="pos-kk-header">
          <div className="pos-kk-header-left">
            <span className="pos-kk-icon-box" aria-hidden="true">
              <ClipboardList size={20} />
            </span>
            <div>
              <h2 className="pos-kk-title">
                {phieuHienTai ? (
                  <>
                    <span>Phiếu kiểm kê {phieuHienTai.maPhieu}</span>
                    <span
                      className={`pos-kk-badge ${
                        phieuHienTai.trangThai === 'HOAN_TAT' ? 'is-ok' : 'is-warn'
                      }`}
                    >
                      {layNhanTrangThai(phieuHienTai.trangThai).nhan}
                    </span>
                    <span className="pos-kk-badge is-muted">
                      {phieuHienTai.loaiKiemKe === 'CHI_TIET'
                        ? 'Chi tiết từng lô FEFO'
                        : 'Kiểm kê nhanh'}
                    </span>
                  </>
                ) : (
                  'Kiểm kê kho & Cân bằng Lô hàng FEFO'
                )}
              </h2>
              <div className="pos-kk-sub">
                {phieuHienTai
                  ? `Chốt sổ sách lúc ${formatNgayGioVn(phieuHienTai.chotLuc)} · Cửa hàng vẫn bán hàng bình thường trong lúc kiểm đếm`
                  : 'Đối chiếu tồn thực tế trên kệ theo từng lô HSD, phục hồi ngay các lô cũ bị lệch FEFO'}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="pos-circle-btn"
            onClick={onDong}
            aria-label="Đóng cửa sổ kiểm kê"
          >
            <X size={18} />
          </button>
        </header>

        {/* BODY */}
        <div className="pos-kk-body">
          {thongBao && (
            <div
              className="pos-alert-bar pos-alert-ok"
              style={{ borderRadius: 12, margin: 0 }}
              role="status"
            >
              <span>{thongBao}</span>
              <button
                type="button"
                className="btn"
                style={{ padding: '2px 6px' }}
                onClick={xoaThongBao}
                aria-label="Đóng thông báo"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {loi && (
            <div
              className="pos-alert-bar pos-alert-error"
              style={{ borderRadius: 12, margin: 0 }}
              role="alert"
            >
              <span>{loi}</span>
              <button
                type="button"
                className="btn"
                style={{ padding: '2px 6px' }}
                onClick={xoaThongBao}
                aria-label="Đóng lỗi"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {!phieuHienTai ? (
            /* MÀN HÌNH KHỞI TẠO / MỞ PHIẾU KIỂM KÊ */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div
                style={{
                  background: 'var(--ds-bg-surface)',
                  border: '1px solid var(--ds-border)',
                  borderRadius: 20,
                  padding: 20,
                }}
              >
                <div
                  style={{
                    fontSize: 15,
                    fontWeight: 700,
                    color: 'var(--ds-text-primary)',
                    marginBottom: 14,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Layers size={17} color="#649C1C" />
                  Mở phiên kiểm kê kệ hàng mới
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                    gap: 12,
                  }}
                >
                  <div>
                    <label
                      htmlFor="kk-select-kehoach"
                      style={{
                        display: 'block',
                        fontSize: 12.5,
                        fontWeight: 600,
                        marginBottom: 6,
                        color: 'var(--ds-text-secondary)',
                      }}
                    >
                      Theo kế hoạch (tùy chọn)
                    </label>
                    <select
                      id="kk-select-kehoach"
                      className="pos-kk-select"
                      style={{ width: '100%' }}
                      value={keHoachChon}
                      onChange={(e) => setKeHoachChon(e.target.value)}
                    >
                      <option value="">-- Mở phiên kiểm kê trực tiếp tại quầy --</option>
                      {dsKeHoach.map((kh) => (
                        <option key={kh.id} value={kh.id}>
                          {kh.ma_kh} {kh.khu_vuc ? `· ${kh.khu_vuc}` : ''} (
                          {kh.loai_kiem_ke === 'CHI_TIET' ? 'Chi tiết lô' : 'Nhanh'})
                        </option>
                      ))}
                    </select>
                  </div>

                  {!keHoachChon && (
                    <>
                      <div>
                        <label
                          htmlFor="kk-select-nhom"
                          style={{
                            display: 'block',
                            fontSize: 12.5,
                            fontWeight: 600,
                            marginBottom: 6,
                            color: 'var(--ds-text-secondary)',
                          }}
                        >
                          Danh mục / Nhóm hàng
                        </label>
                        <select
                          id="kk-select-nhom"
                          className="pos-kk-select"
                          style={{ width: '100%' }}
                          value={nhomChonTao}
                          onChange={(e) => setNhomChonTao(e.target.value)}
                        >
                          <option value="">Tất cả danh mục đang bán</option>
                          {dsNhomHang.map((n) => (
                            <option key={n.id} value={n.id}>
                              {n.ten_nhom}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="kk-select-chedo"
                          style={{
                            display: 'block',
                            fontSize: 12.5,
                            fontWeight: 600,
                            marginBottom: 6,
                            color: 'var(--ds-text-secondary)',
                          }}
                        >
                          Chế độ kiểm đếm
                        </label>
                        <select
                          id="kk-select-chedo"
                          className="pos-kk-select"
                          style={{ width: '100%' }}
                          value={loaiKiemKe}
                          onChange={(e) =>
                            setLoaiKiemKe(e.target.value as 'CHI_TIET' | 'NHANH')
                          }
                        >
                          <option value="CHI_TIET">
                            Chi tiết từng Lô &amp; Hạn sử dụng (FEFO)
                          </option>
                          <option value="NHANH">Kiểm kê nhanh tổng mặt hàng</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="kk-input-khuvuc"
                          style={{
                            display: 'block',
                            fontSize: 12.5,
                            fontWeight: 600,
                            marginBottom: 6,
                            color: 'var(--ds-text-secondary)',
                          }}
                        >
                          Khu vực / Quầy kệ
                        </label>
                        <input
                          id="kk-input-khuvuc"
                          type="text"
                          className="pos-kk-search-input"
                          style={{ paddingLeft: 12 }}
                          placeholder="VD: Kệ sữa tươi, Tủ mát đồ uống..."
                          value={khuVuc}
                          onChange={(e) => setKhuVuc(e.target.value)}
                        />
                      </div>
                    </>
                  )}
                </div>

                <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="pos-kk-btn-primary"
                    disabled={dangTai}
                    onClick={() =>
                      void batDauPhienKiemKe(
                        keHoachChon
                          ? { keHoachId: keHoachChon }
                          : {
                              nhomHangId: nhomChonTao || undefined,
                              loaiKiemKe,
                              khuVuc: khuVuc.trim() || undefined,
                            },
                      )
                    }
                  >
                    <Plus size={16} />
                    <span>{dangTai ? 'Đang chốt sổ sách...' : 'Bắt đầu kiểm kê ngay'}</span>
                  </button>
                </div>
              </div>

              {/* DANH SÁCH PHIẾU KIỂM KÊ GẦN ĐÂY */}
              <div className="pos-kk-table-card">
                <div
                  style={{
                    padding: '14px 18px',
                    borderBottom: '1px solid var(--ds-border)',
                    fontWeight: 700,
                    fontSize: 14.5,
                    color: 'var(--ds-text-primary)',
                  }}
                >
                  Phiếu kiểm kê gần đây ({dsPhieu.length})
                </div>
                <div className="pos-kk-table-scroll">
                  <table className="pos-kk-table">
                    <thead>
                      <tr>
                        <th>Mã phiếu</th>
                        <th>Thời điểm chốt tồn sổ sách</th>
                        <th>Trạng thái</th>
                        <th style={{ textAlign: 'right' }}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dsPhieu.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            style={{
                              textAlign: 'center',
                              padding: 28,
                              color: 'var(--ds-text-secondary)',
                            }}
                          >
                            Chưa có phiếu kiểm kê nào. Hãy mở phiên kiểm kê mới ở khung trên.
                          </td>
                        </tr>
                      ) : (
                        dsPhieu.slice(0, 15).map((p) => (
                          <tr key={p.id}>
                            <td>
                              <strong>{p.maPhieu}</strong>
                            </td>
                            <td>{formatNgayGioVn(p.chotLuc)}</td>
                            <td>
                              <span
                                className={`pos-kk-badge ${
                                  p.trangThai === 'HOAN_TAT' ? 'is-ok' : 'is-warn'
                                }`}
                              >
                                {layNhanTrangThai(p.trangThai).nhan}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="pos-kk-btn-secondary"
                                style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                                onClick={() => void moPhieuCoSan(p.id)}
                              >
                                <Eye size={14} />
                                <span>Xem / Kiểm tiếp</span>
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
            /* MÀN HÌNH ĐỨNG KỆ KIỂM ĐẾM CHI TIẾT THEO LÔ FEFO */
            <>
              {/* 4 THẺ KPI NHỎ GỌN */}
              <div className="pos-kk-kpi-grid">
                <div className="pos-kk-kpi-card">
                  <span className="pos-kk-kpi-label">Tổng dòng lô cần kiểm</span>
                  <span className="pos-kk-kpi-val">{thongKeKpi.tongDong}</span>
                  <span className="pos-kk-kpi-hint">
                    Thuộc {thongKeKpi.soSanPham} mặt hàng
                  </span>
                </div>

                <div className="pos-kk-kpi-card is-accent">
                  <span className="pos-kk-kpi-label">Đã kiểm thực tế</span>
                  <span className="pos-kk-kpi-val">
                    {thongKeKpi.daDem} / {thongKeKpi.tongDong}
                  </span>
                  <span className="pos-kk-kpi-hint">
                    Còn {Math.max(0, thongKeKpi.tongDong - thongKeKpi.daDem)} dòng chưa xác nhận
                  </span>
                </div>

                <div className="pos-kk-kpi-card">
                  <span className="pos-kk-kpi-label">Dòng lệch Thừa / Thiếu</span>
                  <span className="pos-kk-kpi-val">
                    <span style={{ color: '#15803D' }}>+{thongKeKpi.soDongThua}</span>
                    {' / '}
                    <span style={{ color: '#DC2626' }}>-{thongKeKpi.soDongThieu}</span>
                  </span>
                  <span className="pos-kk-kpi-hint">
                    Tổng cộng {thongKeKpi.soDongLech} dòng lô thay đổi
                  </span>
                </div>

                <div className="pos-kk-kpi-card">
                  <span className="pos-kk-kpi-label">Lệch lô FEFO (Không mất hàng)</span>
                  <span className="pos-kk-kpi-val" style={{ color: '#084824' }}>
                    {thongKeKpi.soSpChiLechFefo} SP
                  </span>
                  <span className="pos-kk-kpi-hint">
                    Bù trừ lô cũ / lô mới tổng tồn không đổi
                  </span>
                </div>
              </div>

              {/* BANNER KẾT QUẢ CÂN BẰNG KHO TRƯỚC → SAU (NẾU VỪA DUYỆT XONG) */}
              {ketQuaCanBangGanNhat && ketQuaCanBangGanNhat.length > 0 && (
                <div
                  style={{
                    background: '#ECFDF3',
                    border: '1px solid #649C1C',
                    borderRadius: 16,
                    padding: '12px 16px',
                  }}
                >
                  <div
                    style={{
                      fontWeight: 700,
                      color: '#084824',
                      marginBottom: 8,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <ShieldCheck size={18} />
                    Đã cập nhật tồn kho thực tế cho {ketQuaCanBangGanNhat.length} lô hàng FEFO:
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {ketQuaCanBangGanNhat.map((b) => (
                      <span key={b.loHangId} className="pos-kk-badge is-fefo-swap">
                        {b.tenHang} ({b.maLo || 'Không lô'}): {b.tonTruoc} →{' '}
                        <strong>{b.tonSau}</strong> {b.donViCoSo} (
                        {b.chenhLech > 0 ? `+${b.chenhLech}` : b.chenhLech})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* THANH CÔNG CỤ TÌM KIẾM, QUÉT MÃ VẠCH & BỘ LỌC NHANH */}
              <div className="pos-kk-toolbar">
                <div className="pos-kk-search-wrap">
                  <Search size={16} className="pos-kk-search-icon" />
                  <input
                    ref={oTimKiemRef}
                    type="search"
                    aria-label="Tìm kiếm hoặc quét mã vạch sản phẩm kiểm kê"
                    data-o-quet-ma="true"
                    className="pos-kk-search-input"
                    placeholder="Quét mã vạch (USB / Điện thoại) hoặc tìm tên, SKU, mã lô..."
                    value={tuKhoa}
                    onChange={(e) => setTuKhoa(e.target.value)}
                    onKeyDown={xuLyEnterQuetMa}
                  />
                  {tuKhoa && (
                    <button
                      type="button"
                      onClick={() => setTuKhoa('')}
                      aria-label="Xóa từ khóa"
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        color: 'var(--ds-text-secondary)',
                      }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <select
                  aria-label="Lọc theo danh mục hàng hóa"
                  className="pos-kk-select"
                  value={locNhomId}
                  onChange={(e) => setLocNhomId(e.target.value)}
                >
                  <option value="">Tất cả danh mục</option>
                  {dsNhomHang.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.ten_nhom}
                    </option>
                  ))}
                </select>

                <div className="pos-kk-segmented" role="tablist" aria-label="Bộ lọc trạng thái dòng kiểm kê">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={boLocTrangThaiDem === 'TAT_CA'}
                    className={`pos-kk-seg-btn ${boLocTrangThaiDem === 'TAT_CA' ? 'is-active' : ''}`}
                    onClick={() => setBoLocTrangThaiDem('TAT_CA')}
                  >
                    Tất cả ({phieuHienTai.dong.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={boLocTrangThaiDem === 'CHUA_KIEM'}
                    className={`pos-kk-seg-btn ${boLocTrangThaiDem === 'CHUA_KIEM' ? 'is-active' : ''}`}
                    onClick={() => setBoLocTrangThaiDem('CHUA_KIEM')}
                  >
                    Chưa kiểm ({Math.max(0, thongKeKpi.tongDong - thongKeKpi.daDem)})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={boLocTrangThaiDem === 'CO_CHENH_LECH'}
                    className={`pos-kk-seg-btn ${boLocTrangThaiDem === 'CO_CHENH_LECH' ? 'is-active' : ''}`}
                    onClick={() => setBoLocTrangThaiDem('CO_CHENH_LECH')}
                  >
                    Có chênh lệch ({thongKeKpi.soDongLech})
                  </button>
                </div>

                <button
                  type="button"
                  className={`pos-kk-zero-toggle ${hienLoHetTon ? 'is-on' : ''}`}
                  onClick={() => setHienLoHetTon((v) => !v)}
                  title="Bật để thấy cả các lô cũ có tồn sổ sách = 0 nhưng thực tế còn hàng trên kệ do khách lấy lô date mới"
                >
                  <Filter size={14} />
                  <span>Hiện lô hết tồn (0): {hienLoHetTon ? 'Bật' : 'Tắt'}</span>
                </button>
              </div>

              {/* BANNER KHI ĐANG LỌC GOM NHIỀU LÔ CỦA SẢN PHẨM VỪA QUÉT */}
              {hangHoaDangQuetId && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: '#FEF3C7',
                    border: '1px solid #F59E0B',
                    color: '#92400E',
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <Barcode size={16} />
                    Đang lọc riêng các lô của sản phẩm vừa quét — vui lòng xem Hạn sử dụng (HSD) trên bao bì để nhập đúng từng lô.
                  </span>
                  <button
                    type="button"
                    className="pos-kk-btn-secondary"
                    style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                    onClick={xoaLocSanPhamQuet}
                  >
                    Hiện lại toàn bộ phiếu
                  </button>
                </div>
              )}

              {/* BẢNG KIỂM KÊ 6 CỘT RÕ RÀNG */}
              <div className="pos-kk-table-card">
                <div className="pos-kk-table-scroll">
                  <table className="pos-kk-table">
                    <thead>
                      <tr>
                        <th style={{ minWidth: 230 }}>1. Sản phẩm</th>
                        <th style={{ minWidth: 190 }}>2. Lô hàng &amp; HSD (FEFO)</th>
                        <th style={{ textAlign: 'right', width: 125 }}>3. Tồn hệ thống</th>
                        <th style={{ textAlign: 'center', width: 195 }}>4. Tồn thực tế</th>
                        <th style={{ textAlign: 'right', width: 155 }}>5. Chênh lệch</th>
                        <th style={{ minWidth: 260 }}>6. Lý do / Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dsDongLoc.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            style={{
                              textAlign: 'center',
                              padding: 32,
                              color: 'var(--ds-text-secondary)',
                            }}
                          >
                            Không có dòng lô hàng nào khớp với bộ lọc hiện tại.
                          </td>
                        </tr>
                      ) : (
                        dsDongLoc.map((d) => {
                          const daHoanTat = phieuHienTai.trangThai === 'HOAN_TAT';
                          const daDem = Boolean(
                            daDemIds[d.id] || d.chenhLech !== 0 || daHoanTat,
                          );
                          const canhBaoHan = layNhanCanhBaoHanLo(d);
                          const thongTinSp = tongHopTheoSanPham.get(d.hangHoaId);
                          const laBuTruFefo =
                            d.chenhLech !== 0 &&
                            Boolean(
                              thongTinSp &&
                                thongTinSp.soDongLechLo >= 2 &&
                                Math.abs(thongTinSp.chenhRong) < 0.001,
                            );

                          return (
                            <tr
                              key={d.id}
                              className={dongVuaQuetId === d.id ? 'pos-kk-row-scanned' : undefined}
                            >
                              {/* 1. SẢN PHẨM */}
                              <td>
                                <div style={{ fontWeight: 700, color: 'var(--ds-text-primary)' }}>
                                  {d.tenHang}
                                </div>
                                <div
                                  style={{
                                    marginTop: 3,
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    gap: 6,
                                    fontSize: 12,
                                    color: 'var(--ds-text-secondary)',
                                  }}
                                >
                                  <span>SKU: {d.maHang}</span>
                                  <span>· ĐVT: {d.donViCoSo}</span>
                                  {d.maVach && <span>· MV: {d.maVach}</span>}
                                </div>
                              </td>

                              {/* 2. LÔ HÀNG & HSD */}
                              <td>
                                {d.maLo ? (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                      <strong style={{ color: 'var(--ds-text-primary)' }}>
                                        {d.maLo}
                                      </strong>
                                      {d.slSoSach <= 0 && (
                                        <span className="pos-kk-badge is-muted">
                                          Tồn HT = 0
                                        </span>
                                      )}
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 12 }}>
                                      <span style={{ color: 'var(--ds-text-secondary)' }}>
                                        HSD: {formatNgayVn(d.hanSuDung)}
                                      </span>
                                      {canhBaoHan && (
                                        <span className={`pos-kk-badge ${canhBaoHan.lop}`}>
                                          {canhBaoHan.nhan}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="pos-kk-badge is-muted">Tổng mặt hàng</span>
                                )}
                              </td>

                              {/* 3. TỒN HỆ THỐNG */}
                              <td
                                style={{
                                  textAlign: 'right',
                                  fontWeight: 700,
                                  fontVariantNumeric: 'tabular-nums',
                                  color: 'var(--ds-text-primary)',
                                }}
                              >
                                {Number.isFinite(d.slSoSach) ? d.slSoSach : 0}{' '}
                                <span
                                  style={{
                                    fontWeight: 500,
                                    fontSize: 12,
                                    color: 'var(--ds-text-secondary)',
                                  }}
                                >
                                  {d.donViCoSo}
                                </span>
                              </td>

                              {/* 4. TỒN THỰC TẾ */}
                              <td style={{ textAlign: 'center' }}>
                                <div className="pos-kk-qty-box">
                                  <button
                                    type="button"
                                    className="pos-kk-step-btn"
                                    disabled={daHoanTat || d.slThucTe <= 0}
                                    aria-label={`Giảm tồn thực tế ${d.tenHang}`}
                                    onClick={() =>
                                      capNhatSoLuongDong(
                                        d.id,
                                        Math.max(0, Number((d.slThucTe - 1).toFixed(3))),
                                      )
                                    }
                                  >
                                    −
                                  </button>
                                  <input
                                    ref={(el) => {
                                      inputRefs.current[d.id] = el;
                                    }}
                                    type="number"
                                    min={0}
                                    step="any"
                                    disabled={daHoanTat}
                                    aria-label={`Số lượng thực tế ${d.tenHang} ${d.maLo || ''}`}
                                    className={`pos-kk-qty-input ${daDem ? 'is-counted' : ''}`}
                                    value={Number.isFinite(d.slThucTe) ? d.slThucTe : 0}
                                    onFocus={(e) => e.currentTarget.select()}
                                    onChange={(e) =>
                                      capNhatSoLuongDong(
                                        d.id,
                                        e.target.value === '' ? 0 : Number(e.target.value),
                                      )
                                    }
                                  />
                                  <button
                                    type="button"
                                    className="pos-kk-step-btn"
                                    disabled={daHoanTat}
                                    aria-label={`Tăng tồn thực tế ${d.tenHang}`}
                                    onClick={() =>
                                      capNhatSoLuongDong(
                                        d.id,
                                        Number((d.slThucTe + 1).toFixed(3)),
                                      )
                                    }
                                  >
                                    +
                                  </button>
                                  {!daHoanTat && !daDem && (
                                    <button
                                      type="button"
                                      className="pos-kk-step-btn"
                                      title="Xác nhận khớp số lượng hệ thống"
                                      aria-label={`Xác nhận khớp ${d.tenHang}`}
                                      onClick={() => danhDauDaKiemDong(d.id)}
                                    >
                                      <Check size={15} />
                                    </button>
                                  )}
                                </div>
                              </td>

                              {/* 5. CHÊNH LỆCH */}
                              <td style={{ textAlign: 'right' }}>
                                <div
                                  style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'flex-end',
                                    gap: 4,
                                  }}
                                >
                                  {d.chenhLech === 0 ? (
                                    <span className="pos-kk-badge is-ok">Khớp (0)</span>
                                  ) : d.chenhLech > 0 ? (
                                    <span className="pos-kk-badge is-warn">
                                      +{d.chenhLech} {d.donViCoSo}
                                    </span>
                                  ) : (
                                    <span className="pos-kk-badge is-danger">
                                      {d.chenhLech} {d.donViCoSo}
                                    </span>
                                  )}
                                  {laBuTruFefo && (
                                    <span className="pos-kk-badge is-fefo-swap">
                                      Lệch lô FEFO
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* 6. LÝ DO / GHI CHÚ + GỢI Ý NHANH */}
                              <td>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                  <input
                                    type="text"
                                    disabled={daHoanTat}
                                    aria-label={`Ghi chú dòng ${d.tenHang}`}
                                    className="pos-kk-search-input"
                                    style={{ height: 34, padding: '0 10px', fontSize: 12.5 }}
                                    placeholder="Nhập ghi chú dòng lô..."
                                    value={d.ghiChu}
                                    onChange={(e) =>
                                      capNhatSoLuongDong(d.id, d.slThucTe, e.target.value)
                                    }
                                  />
                                  {!daHoanTat && d.chenhLech !== 0 && (
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                      {GOI_Y_GHI_CHU_NHANH.map((mau) => (
                                        <button
                                          key={mau}
                                          type="button"
                                          className="pos-kk-reason-chip"
                                          onClick={() =>
                                            capNhatSoLuongDong(d.id, d.slThucTe, mau)
                                          }
                                        >
                                          {mau}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        {/* FOOTER */}
        <footer className="pos-kk-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {phieuHienTai && (
              <button
                type="button"
                className="pos-kk-btn-secondary"
                onClick={dongPhieuHienTai}
              >
                <ArrowLeft size={16} />
                <span>Danh sách phiếu</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="pos-kk-btn-secondary" onClick={onDong}>
              Đóng
            </button>

            {phieuHienTai && phieuHienTai.trangThai !== 'HOAN_TAT' && (
              <>
                <button
                  type="button"
                  className="pos-kk-btn-secondary"
                  disabled={dangTai}
                  onClick={() => void luuNhapPhieu()}
                >
                  <Save size={16} />
                  <span>Lưu nháp</span>
                </button>

                {cacDongChenhLech.length === 0 ? (
                  <button
                    type="button"
                    className="pos-kk-btn-primary"
                    disabled={dangTai}
                    onClick={() => setCheDoXacNhan('HOAN_TAT')}
                  >
                    <CheckCircle2 size={16} />
                    <span>Hoàn tất kiểm kê</span>
                  </button>
                ) : coQuyenDuyetKho ? (
                  <>
                    <button
                      type="button"
                      className="pos-kk-btn-secondary"
                      disabled={dangTai}
                      onClick={() => setCheDoXacNhan('GUI_DUYET')}
                    >
                      <Send size={15} />
                      <span>Chỉ gửi chờ duyệt</span>
                    </button>
                    <button
                      type="button"
                      className="pos-kk-btn-primary"
                      disabled={dangTai}
                      onClick={() => setCheDoXacNhan('DUYET_NGAY')}
                    >
                      <ShieldCheck size={16} />
                      <span>
                        Duyệt &amp; Cân bằng kho ngay ({cacDongChenhLech.length} lô)
                      </span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="pos-kk-btn-primary"
                    disabled={dangTai}
                    onClick={() => setCheDoXacNhan('GUI_DUYET')}
                  >
                    <Send size={16} />
                    <span>
                      Gửi Quản lý duyệt cân bằng ({cacDongChenhLech.length} lô)
                    </span>
                  </button>
                )}
              </>
            )}
          </div>
        </footer>
      </div>

      {/* HỘP THOẠI XÁC NHẬN ĐỐI CHIẾU TRƯỚC ĐIỀU CHỈNH → SAU ĐIỀU CHỈNH THEO TỪNG LÔ */}
      {cheDoXacNhan !== null && phieuHienTai && (
        <div
          className="pos-modal-backdrop"
          style={{ zIndex: 90 }}
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận cân bằng tồn kho theo lô"
        >
          <div
            className="pos-modal"
            style={{
              width: 'min(760px, 94vw)',
              maxHeight: '86vh',
              display: 'flex',
              flexDirection: 'column',
              borderRadius: 20,
            }}
          >
            <div className="pos-kk-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <AlertTriangle
                  size={20}
                  color={cacDongChenhLech.length > 0 ? '#D97706' : '#15803D'}
                />
                <strong style={{ fontSize: 16 }}>
                  {cheDoXacNhan === 'HOAN_TAT'
                    ? 'Xác nhận hoàn tất kiểm kê (Khớp 100% tồn hệ thống)'
                    : cheDoXacNhan === 'DUYET_NGAY'
                      ? 'Xác nhận Duyệt & Cân bằng tồn kho theo từng Lô FEFO'
                      : 'Xác nhận gửi Phiếu điều chỉnh sang cổng Quản trị'}
                </strong>
              </div>
              <button
                type="button"
                className="pos-circle-btn"
                onClick={() => setCheDoXacNhan(null)}
                aria-label="Đóng hộp thoại xác nhận"
              >
                <X size={16} />
              </button>
            </div>

            <div className="pos-kk-body" style={{ padding: '16px 20px' }}>
              {cacDongChenhLech.length === 0 ? (
                <div style={{ fontSize: 14, color: 'var(--ds-text-primary)' }}>
                  Toàn bộ {phieuHienTai.dong.length} dòng lô hàng đều khớp với sổ sách hệ thống.
                  Bạn có chắc chắn muốn chốt hoàn tất phiếu{' '}
                  <strong>{phieuHienTai.maPhieu}</strong>?
                </div>
              ) : (
                <>
                  <div style={{ fontSize: 13.5, color: 'var(--ds-text-secondary)' }}>
                    Bảng đối chiếu <strong>Trước điều chỉnh → Sau điều chỉnh</strong> của{' '}
                    <strong>{cacDongChenhLech.length} lô hàng</strong> có thay đổi:
                  </div>

                  <div className="pos-kk-table-card" style={{ minHeight: 140, maxHeight: 300 }}>
                    <div className="pos-kk-table-scroll">
                      <table className="pos-kk-table">
                        <thead>
                          <tr>
                            <th>Sản phẩm</th>
                            <th>Lô &amp; HSD</th>
                            <th style={{ textAlign: 'right' }}>Trước → Sau điều chỉnh</th>
                            <th style={{ textAlign: 'right' }}>Chênh lệch</th>
                          </tr>
                        </thead>
                        <tbody>
                          {cacDongChenhLech.map((d) => (
                            <tr key={d.id}>
                              <td>
                                <strong>{d.tenHang}</strong>
                                <div style={{ fontSize: 11.5, color: 'var(--ds-text-secondary)' }}>
                                  {d.maHang}
                                </div>
                              </td>
                              <td>
                                <strong>{d.maLo || 'Tổng mặt hàng'}</strong>
                                {d.hanSuDung && (
                                  <div style={{ fontSize: 11.5, color: 'var(--ds-text-secondary)' }}>
                                    HSD: {formatNgayVn(d.hanSuDung)}
                                  </div>
                                )}
                              </td>
                              <td
                                style={{
                                  textAlign: 'right',
                                  fontVariantNumeric: 'tabular-nums',
                                  fontWeight: 700,
                                }}
                              >
                                <span style={{ color: 'var(--ds-text-secondary)' }}>
                                  {d.slSoSach}
                                </span>{' '}
                                <ArrowRight
                                  size={13}
                                  style={{ verticalAlign: 'middle', margin: '0 4px' }}
                                />{' '}
                                <span style={{ color: '#084824' }}>
                                  {d.slThucTe} {d.donViCoSo}
                                </span>
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <span
                                  className={`pos-kk-badge ${
                                    d.chenhLech > 0 ? 'is-warn' : 'is-danger'
                                  }`}
                                >
                                  {d.chenhLech > 0 ? `+${d.chenhLech}` : d.chenhLech} {d.donViCoSo}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="kk-confirm-lydo"
                      style={{
                        display: 'block',
                        fontSize: 13,
                        fontWeight: 600,
                        marginBottom: 6,
                        color: 'var(--ds-text-primary)',
                      }}
                    >
                      Lý do điều chỉnh cân bằng kho *
                    </label>
                    <input
                      id="kk-confirm-lydo"
                      type="text"
                      className="pos-kk-search-input"
                      style={{ paddingLeft: 12 }}
                      placeholder="VD: Cân bằng lại tồn từng lô do khách lấy lô date mới trên kệ..."
                      value={lyDoDieuChinh}
                      onChange={(e) => setLyDoDieuChinh(e.target.value)}
                    />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      {GOI_Y_GHI_CHU_NHANH.map((mau) => (
                        <button
                          key={mau}
                          type="button"
                          className="pos-kk-reason-chip"
                          onClick={() => setLyDoDieuChinh(mau)}
                        >
                          + {mau}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="pos-kk-footer">
              <div />
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="pos-kk-btn-secondary"
                  disabled={dangTai}
                  onClick={() => setCheDoXacNhan(null)}
                >
                  Quay lại sửa tiếp
                </button>
                <button
                  type="button"
                  className="pos-kk-btn-primary"
                  disabled={dangTai}
                  onClick={() => void xacNhanThucThi()}
                >
                  <CheckCircle2 size={16} />
                  <span>
                    {dangTai
                      ? 'Đang xử lý...'
                      : cheDoXacNhan === 'DUYET_NGAY'
                        ? 'Xác nhận & Cập nhật tồn kho ngay'
                        : 'Xác nhận thực hiện'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
