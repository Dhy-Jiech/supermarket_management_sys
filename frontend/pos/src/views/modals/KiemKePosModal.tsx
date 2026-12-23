import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { layNhanTrangThai } from '@sieuthi/shared';
import {
  ArrowLeft,
  Barcode,
  CheckCircle2,
  ClipboardList,
  Clock,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { posApi } from '../../models/services/posApi';
import { useAuthCaStore } from '../../viewmodels/useAuthCaStore';
import { useBarcodeScanner } from '../../viewmodels/useBarcodeScanner';

interface DongKiemKeGiaoCaPos {
  id: string;
  hangHoaId: string;
  loHangId: string | null;
  maHang: string;
  tenHang: string;
  donViCoSo: string;
  maLo: string | null;
  hanSuDung: string | null;
  soLuongBanTrongCa: number;
  thoiDiemDem: string | null;
  daDem: boolean;
  tonLyThuyetTaiThoiDiem: number | null;
  tonHeThong: number;
  slThucTe: number;
  chenhLech: number;
  ghiChu: string;
  danhSachMaVach: string[];
}

interface PhieuKiemKeGiaoCaPos {
  id: string;
  maPhieu: string;
  loaiPhieu: string;
  maCa: string | null;
  mocKetCa: string | null;
  trangThai: string;
  tongSoDong: number;
  soDongDaDem: number;
  soDongChenhLech: number;
  dong: DongKiemKeGiaoCaPos[];
}

function dinhDangGioNgan(iso?: string | null): string {
  if (!iso) return 'Chưa đếm';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    hour12: false,
  }).format(d);
}

function dinhDangNgayNgan(iso?: string | null): string {
  if (!iso) return 'Không HSD';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

function chuanHoaPhieu(raw: Record<string, unknown>): PhieuKiemKeGiaoCaPos {
  const chiTiets = Array.isArray(raw.chi_tiet_kiem_kes)
    ? (raw.chi_tiet_kiem_kes as Array<Record<string, unknown>>)
    : [];
  const dong: DongKiemKeGiaoCaPos[] = chiTiets.map((ct) => {
    const hh = (ct.hang_hoa || {}) as Record<string, unknown>;
    const lo = (ct.lo_hang || {}) as Record<string, unknown>;
    const daDem = Boolean(ct.daDem ?? ct.thoi_gian_dem);
    const tonHeThong = Number(ct.tonHeThong ?? ct.sl_so_sach ?? ct.ton_chot ?? 0);
    const slThucTe = daDem ? Number(ct.slThucTe ?? ct.sl_thuc_te ?? 0) : tonHeThong;
    const chenhLech = daDem ? Number((slThucTe - tonHeThong).toFixed(3)) : 0;
    return {
      id: String(ct.id || ''),
      hangHoaId: String(ct.hang_hoa_id || hh.id || ''),
      loHangId: ct.lo_hang_id != null ? String(ct.lo_hang_id) : null,
      maHang: String(hh.ma_hang || ''),
      tenHang: String(hh.ten_hang || ''),
      donViCoSo: String(hh.don_vi_co_so || 'Cái'),
      maLo: lo.ma_lo ? String(lo.ma_lo) : null,
      hanSuDung: lo.han_su_dung ? String(lo.han_su_dung) : null,
      soLuongBanTrongCa: Number(ct.soLuongBanTrongCa ?? ct.so_luong_ban_trong_ca ?? 0),
      thoiDiemDem: ct.thoiDiemDem
        ? String(ct.thoiDiemDem)
        : ct.thoi_gian_dem
          ? String(ct.thoi_gian_dem)
          : null,
      daDem,
      tonLyThuyetTaiThoiDiem: daDem
        ? Number(ct.tonLyThuyetTaiThoiDiem ?? ct.sl_so_sach ?? tonHeThong)
        : null,
      tonHeThong,
      slThucTe,
      chenhLech,
      ghiChu: ct.ghi_chu ? String(ct.ghi_chu) : '',
      danhSachMaVach: Array.isArray(ct.danhSachMaVach)
        ? (ct.danhSachMaVach as string[])
        : [],
    };
  });

  const soDongDaDem = Number(
    raw.soDongDaDem ?? dong.filter((d) => d.daDem).length,
  );
  const soDongChenhLech = Number(
    raw.soDongChenhLech ??
      dong.filter((d) => d.daDem && Math.abs(d.chenhLech) >= 0.001).length,
  );

  return {
    id: String(raw.id || ''),
    maPhieu: String(raw.ma_phieu || raw.maPhieu || ''),
    loaiPhieu: String(raw.loaiPhieu || raw.loai_phieu || 'DOT_XUAT'),
    maCa: raw.maCa ? String(raw.maCa) : null,
    mocKetCa: raw.mocKetCa
      ? String(raw.mocKetCa)
      : raw.moc_ket_ca
        ? String(raw.moc_ket_ca)
        : raw.chot_luc
          ? String(raw.chot_luc)
          : null,
    trangThai: String(raw.trang_thai || raw.trangThai || 'CHO_KIEM_DEM'),
    tongSoDong: Number(raw.tongSoDong ?? dong.length),
    soDongDaDem,
    soDongChenhLech,
    dong,
  };
}

interface LoDieuChinhPos {
  id: string;
  maLo: string;
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  donViCoSo: string;
  hanSuDung: string | null;
  slTon: number;
  trangThai: string;
}

const LY_DO_DIEU_CHINH_MAU = [
  'Khách lấy lệch lô FEFO trên kệ',
  'Kiểm kê thực tế theo từng lô',
  'Điều chỉnh hao hụt / thất thoát',
];

interface KiemKePosModalProps {
  mo: boolean;
  onDong: () => void;
}

export const KiemKePosModal: React.FC<KiemKePosModalProps> = ({ mo, onDong }) => {
  const coQuyenDuyetKho = useAuthCaStore((s) => s.coQuyen('kho.duyet'));
  const [dsPhieu, setDsPhieu] = useState<PhieuKiemKeGiaoCaPos[]>([]);
  const [phieuHienTai, setPhieuHienTai] = useState<PhieuKiemKeGiaoCaPos | null>(null);
  const [locLoai, setLocLoai] = useState<'GIAO_CA' | 'TAT_CA' | 'DIEU_CHINH_LO'>('GIAO_CA');
  const [tuKhoa, setTuKhoa] = useState('');
  const [nhapSlMap, setNhapSlMap] = useState<Record<string, string>>({});
  const [nhapGhiChuMap, setNhapGhiChuMap] = useState<Record<string, string>>({});
  const [dongNoiBatId, setDongNoiBatId] = useState<string | null>(null);
  const [dangTai, setDangTai] = useState(false);
  const [dangLuuDongId, setDangLuuDongId] = useState<string | null>(null);
  const [thongBao, setThongBao] = useState<string | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const oTimRef = useRef<HTMLInputElement>(null);

  // State cho chế độ Kiểm kê & Điều chỉnh tồn thực tế theo từng Lô FEFO
  const [dsLoDieuChinh, setDsLoDieuChinh] = useState<LoDieuChinhPos[]>([]);
  const [tuKhoaLo, setTuKhoaLo] = useState('');
  const [hienLoTonZero, setHienLoTonZero] = useState(false);
  const [slLoThucTeMap, setSlLoThucTeMap] = useState<Record<string, string>>({});
  const [lyDoDieuChinhLo, setLyDoDieuChinhLo] = useState('');
  const [dangTaiLo, setDangTaiLo] = useState(false);

  const taiDanhSachLo = useCallback(async (chiConTon: boolean, tuKhoaTim?: string) => {
    setDangTaiLo(true);
    setLoi(null);
    try {
      const raw = await posApi.layLoHangPos({
        chiConTon,
        tuKhoa: tuKhoaTim,
      });
      const chuan: LoDieuChinhPos[] = raw.map((r) => {
        const hh = (r.hang_hoa || r.hangHoa || {}) as Record<string, unknown>;
        return {
          id: String(r.id || ''),
          maLo: String(r.ma_lo || r.maLo || ''),
          hangHoaId: String(r.hang_hoa_id || r.hangHoaId || hh.id || ''),
          maHang: String(hh.ma_hang || hh.maHang || ''),
          tenHang: String(hh.ten_hang || hh.tenHang || ''),
          donViCoSo: String(hh.don_vi_co_so || hh.donViCoSo || 'Cái'),
          hanSuDung: r.han_su_dung != null ? String(r.han_su_dung) : null,
          slTon: Number(r.so_luong_ton ?? r.slTon ?? 0),
          trangThai: String(r.trang_thai || r.trangThai || 'CON_HAN'),
        };
      });
      setDsLoDieuChinh(chuan);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể tải danh sách lô hàng');
    } finally {
      setDangTaiLo(false);
    }
  }, []);

  const taiDanhSach = useCallback(async () => {
    setDangTai(true);
    setLoi(null);
    try {
      const rawList = await posApi.layPhieuKiemKe();
      setDsPhieu(rawList.map(chuanHoaPhieu));
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể tải danh sách lệnh kiểm kê');
    } finally {
      setDangTai(false);
    }
  }, []);

  const moPhieu = useCallback(async (id: string) => {
    setDangTai(true);
    setLoi(null);
    try {
      const raw = await posApi.layChiTietPhieuKiemKe(id);
      const chuan = chuanHoaPhieu(raw);
      setPhieuHienTai(chuan);
      const slMap: Record<string, string> = {};
      const gcMap: Record<string, string> = {};
      for (const d of chuan.dong) {
        slMap[d.id] = String(d.daDem ? d.slThucTe : d.tonHeThong);
        gcMap[d.id] = d.ghiChu || '';
      }
      setNhapSlMap(slMap);
      setNhapGhiChuMap(gcMap);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể mở chi tiết lệnh kiểm kê');
    } finally {
      setDangTai(false);
    }
  }, []);

  useEffect(() => {
    if (mo) {
      setPhieuHienTai(null);
      setThongBao(null);
      setLoi(null);
      setSlLoThucTeMap({});
      setLyDoDieuChinhLo('');
      void taiDanhSach();
    }
  }, [mo, taiDanhSach]);

  useEffect(() => {
    if (mo && !phieuHienTai && locLoai === 'DIEU_CHINH_LO') {
      void taiDanhSachLo(!hienLoTonZero, tuKhoaLo);
    }
  }, [mo, phieuHienTai, locLoai, hienLoTonZero, tuKhoaLo, taiDanhSachLo]);

  useBarcodeScanner(
    useCallback(
      (ma: string) => {
        if (!mo) return;
        if (!phieuHienTai && locLoai === 'DIEU_CHINH_LO') {
          setTuKhoaLo(ma.trim());
          setThongBao(`Đang tìm lô hàng cho mã: ${ma.trim()}`);
          return;
        }
        if (!phieuHienTai) return;
        const q = ma.trim().toLowerCase();
        const khop = phieuHienTai.dong.find(
          (d) =>
            d.maHang.toLowerCase() === q ||
            d.danhSachMaVach.some((mv) => mv.toLowerCase() === q),
        );
        if (khop) {
          setDongNoiBatId(khop.id);
          setTuKhoa(ma.trim());
          setThongBao(`Đã quét mã: ${khop.tenHang} (Lô ${khop.maLo || '—'})`);
        } else {
          setLoi(`Mã "${ma}" không nằm trong lệnh kiểm kê này.`);
        }
      },
      [mo, phieuHienTai, locLoai],
    ),
    { kichHoat: mo && (Boolean(phieuHienTai) || locLoai === 'DIEU_CHINH_LO') },
  );

  const dsLoDaSua = useMemo(() => {
    const res: Array<{ lo: LoDieuChinhPos; slThucTe: number; chenhLech: number }> = [];
    for (const lo of dsLoDieuChinh) {
      if (slLoThucTeMap[lo.id] === undefined) continue;
      const sl = Number(slLoThucTeMap[lo.id]);
      if (!Number.isFinite(sl) || sl < 0) continue;
      const diff = Number((sl - lo.slTon).toFixed(3));
      if (Math.abs(diff) >= 0.001) {
        res.push({ lo, slThucTe: sl, chenhLech: diff });
      }
    }
    return res;
  }, [dsLoDieuChinh, slLoThucTeMap]);

  const tapHangLechLoFefo = useMemo(() => {
    const map = new Map<string, { d: boolean; a: boolean }>();
    for (const it of dsLoDaSua) {
      const cur = map.get(it.lo.hangHoaId) || { d: false, a: false };
      if (it.chenhLech > 0) cur.d = true;
      if (it.chenhLech < 0) cur.a = true;
      map.set(it.lo.hangHoaId, cur);
    }
    const s = new Set<string>();
    for (const [k, v] of map) {
      if (v.d && v.a) s.add(k);
    }
    return s;
  }, [dsLoDaSua]);

  const xuLyGuiDieuChinhLo = async (duyetNgay: boolean) => {
    if (dsLoDaSua.length === 0) {
      setLoi('Vui lòng sửa số lượng thực tế ít nhất 1 lô hàng trước khi lưu.');
      return;
    }
    if (!lyDoDieuChinhLo.trim()) {
      setLoi('Vui lòng nhập lý do điều chỉnh tồn theo lô.');
      return;
    }
    setDangTaiLo(true);
    setLoi(null);
    setThongBao(null);
    try {
      const idemKey = `PDC-POS-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const phieu = await posApi.taoPhieuDieuChinh(
        {
          lyDo: lyDoDieuChinhLo.trim(),
          dong: dsLoDaSua.map((it) => ({
            hangHoaId: it.lo.hangHoaId,
            loHangId: it.lo.id,
            slThucTe: it.slThucTe,
            chenhLech: it.chenhLech,
          })),
        },
        idemKey,
      );
      if (duyetNgay && phieu?.id) {
        await posApi.duyetPhieuDieuChinhPos(String(phieu.id));
        setThongBao('Đã lập & cân bằng tồn kho theo từng lô FEFO thành công!');
      } else {
        setThongBao('Đã gửi phiếu điều chỉnh tồn theo lô (Chờ Quản lý duyệt).');
      }
      setSlLoThucTeMap({});
      setLyDoDieuChinhLo('');
      await taiDanhSachLo(!hienLoTonZero, tuKhoaLo);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể lưu phiếu điều chỉnh tồn theo lô');
    } finally {
      setDangTaiLo(false);
    }
  };

  const dsPhieuLoc = useMemo(() => {
    return dsPhieu.filter((p) => locLoai === 'TAT_CA' || p.loaiPhieu === 'GIAO_CA');
  }, [dsPhieu, locLoai]);

  const dsDongLoc = useMemo(() => {
    if (!phieuHienTai) return [];
    const q = tuKhoa.trim().toLowerCase();
    if (!q) return phieuHienTai.dong;
    return phieuHienTai.dong.filter(
      (d) =>
        d.maHang.toLowerCase().includes(q) ||
        d.tenHang.toLowerCase().includes(q) ||
        (d.maLo || '').toLowerCase().includes(q) ||
        d.danhSachMaVach.some((mv) => mv.toLowerCase().includes(q)),
    );
  }, [phieuHienTai, tuKhoa]);

  if (!mo) return null;

  const luuDemDong = async (dong: DongKiemKeGiaoCaPos) => {
    if (!phieuHienTai) return;
    const sl = Number(nhapSlMap[dong.id] ?? 0);
    if (!Number.isFinite(sl) || sl < 0) {
      setLoi('Số lượng thực tế phải >= 0');
      return;
    }
    setDangLuuDongId(dong.id);
    setLoi(null);
    setThongBao(null);
    try {
      await posApi.ghiNhanDemDongKiemKe(phieuHienTai.id, dong.id, {
        slThucTe: sl,
        ghiChu: nhapGhiChuMap[dong.id] || '',
      });
      setDongNoiBatId(dong.id);
      setThongBao(`Đã lưu đếm ${dong.tenHang} & tính tồn lý thuyết từ Thẻ kho.`);
      await moPhieu(phieuHienTai.id);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể lưu dòng kiểm đếm');
    } finally {
      setDangLuuDongId(null);
    }
  };

  const xuLyGuiDuyet = async () => {
    if (!phieuHienTai) return;
    setDangTai(true);
    setLoi(null);
    try {
      await posApi.guiDuyetPhieuKiemKe(phieuHienTai.id);
      setThongBao('Đã hoàn tất kiểm đếm & gửi duyệt thành công!');
      await moPhieu(phieuHienTai.id);
      await taiDanhSach();
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể gửi duyệt');
    } finally {
      setDangTai(false);
    }
  };

  const xuLyDuyetCanBang = async () => {
    if (!phieuHienTai) return;
    setDangTai(true);
    setLoi(null);
    try {
      await posApi.canBangKhoKiemKe(
        phieuHienTai.id,
        {
          lyDo: `Quản lý duyệt cân bằng kho sau kiểm kê (${phieuHienTai.maPhieu})`,
        },
        `CB-${phieuHienTai.id}-${Date.now()}`,
      );
      setThongBao('Đã duyệt & ghi bút toán điều chỉnh Thẻ kho thành công!');
      await moPhieu(phieuHienTai.id);
      await taiDanhSach();
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể duyệt cân bằng kho');
    } finally {
      setDangTai(false);
    }
  };

  const xuLyTaoDotXuat = async () => {
    setDangTai(true);
    setLoi(null);
    try {
      const moi = await posApi.taoPhieuKiemKe({});
      const idMoi = String(moi.id || '');
      setLocLoai('TAT_CA');
      await taiDanhSach();
      if (idMoi) await moPhieu(idMoi);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể tạo kiểm kê đột xuất');
    } finally {
      setDangTai(false);
    }
  };

  const coTheSua =
    phieuHienTai &&
    phieuHienTai.trangThai !== 'HOAN_TAT' &&
    phieuHienTai.trangThai !== 'DA_HUY';

  return (
    <div className="pos-modal-backdrop" role="dialog" aria-modal="true" aria-label="Kiểm kê giao ca">
      <div className="pos-modal" style={{ maxWidth: 1080, width: '96vw', maxHeight: '90vh' }}>
        <div className="pos-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {phieuHienTai && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setPhieuHienTai(null);
                  void taiDanhSach();
                }}
              >
                <ArrowLeft size={15} />
              </button>
            )}
            <ClipboardList size={18} color="#084824" />
            <strong>
              {phieuHienTai
                ? `Kiểm kê ${phieuHienTai.maPhieu}${phieuHienTai.maCa ? ` · Ca ${phieuHienTai.maCa}` : ''}`
                : 'Lệnh kiểm kê hàng đã bán sau giao ca'}
            </strong>
          </div>
          <button type="button" className="btn" onClick={onDong} aria-label="Đóng">
            <X size={16} />
          </button>
        </div>

        <div className="pos-modal-body" style={{ overflowY: 'auto', maxHeight: '72vh' }}>
          {thongBao && (
            <div className="pos-alert-bar pos-alert-success" style={{ marginBottom: 10 }}>
              {thongBao}
            </div>
          )}
          {loi && (
            <div className="pos-alert-bar pos-alert-error" style={{ marginBottom: 10 }}>
              {loi}
            </div>
          )}

          {!phieuHienTai ? (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn ${locLoai === 'GIAO_CA' ? 'btn-primary' : ''}`}
                    onClick={() => setLocLoai('GIAO_CA')}
                  >
                    Lệnh kiểm kê giao ca
                  </button>
                  <button
                    type="button"
                    className={`btn ${locLoai === 'TAT_CA' ? 'btn-primary' : ''}`}
                    onClick={() => setLocLoai('TAT_CA')}
                  >
                    Tất cả phiếu
                  </button>
                  <button
                    type="button"
                    className={`btn ${locLoai === 'DIEU_CHINH_LO' ? 'btn-primary' : ''}`}
                    onClick={() => setLocLoai('DIEU_CHINH_LO')}
                  >
                    Điều chỉnh tồn theo lô
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {locLoai === 'DIEU_CHINH_LO' ? (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => void taiDanhSachLo(!hienLoTonZero, tuKhoaLo)}
                      disabled={dangTaiLo}
                    >
                      <RefreshCw size={14} /> Làm mới lô
                    </button>
                  ) : (
                    <>
                      <button type="button" className="btn" onClick={() => void taiDanhSach()} disabled={dangTai}>
                        <RefreshCw size={14} /> Làm mới
                      </button>
                      <button type="button" className="btn" onClick={() => void xuLyTaoDotXuat()} disabled={dangTai}>
                        <Plus size={14} /> Tạo kiểm kê đột xuất
                      </button>
                    </>
                  )}
                </div>
              </div>

              {locLoai === 'DIEU_CHINH_LO' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ position: 'relative', flex: 1, minWidth: 260 }}>
                      <Search
                        size={14}
                        style={{
                          position: 'absolute',
                          left: 10,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: '#64748B',
                        }}
                      />
                      <input
                        type="text"
                        className="pos-input"
                        style={{ width: '100%', paddingLeft: 32 }}
                        placeholder="Quét mã vạch hoặc tìm tên sản phẩm, mã hàng, mã lô..."
                        value={tuKhoaLo}
                        onChange={(e) => setTuKhoaLo(e.target.value)}
                      />
                    </div>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 13,
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={hienLoTonZero}
                        onChange={(e) => setHienLoTonZero(e.target.checked)}
                      />
                      <span>Hiện cả lô tồn = 0 (khôi phục lô bị FEFO trừ nhầm)</span>
                    </label>
                  </div>

                  <div style={{ overflowX: 'auto', maxHeight: '38vh', overflowY: 'auto' }}>
                    <table className="pos-table" style={{ width: '100%', fontSize: 13 }}>
                      <thead>
                        <tr>
                          <th>Sản phẩm &amp; Lô</th>
                          <th>Hạn sử dụng</th>
                          <th style={{ textAlign: 'right' }}>Tồn hệ thống</th>
                          <th style={{ width: 130 }}>SL thực tế</th>
                          <th style={{ textAlign: 'right' }}>Chênh lệch</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dangTaiLo ? (
                          <tr>
                            <td colSpan={5} style={{ textAlign: 'center', padding: 20, color: '#64748B' }}>
                              Đang tải danh sách lô hàng...
                            </td>
                          </tr>
                        ) : dsLoDieuChinh.length === 0 ? (
                          <tr>
                            <td colSpan={5} style={{ textAlign: 'center', padding: 20, color: '#64748B' }}>
                              Không tìm thấy lô hàng nào khớp bộ lọc.
                            </td>
                          </tr>
                        ) : (
                          dsLoDieuChinh.slice(0, 80).map((lo) => {
                            const valStr =
                              slLoThucTeMap[lo.id] !== undefined
                                ? slLoThucTeMap[lo.id]
                                : String(lo.slTon);
                            const valNum = Number(valStr);
                            const diff = Number.isFinite(valNum)
                              ? Number((valNum - lo.slTon).toFixed(3))
                              : 0;
                            return (
                              <tr key={lo.id}>
                                <td>
                                  <strong>{lo.tenHang}</strong>
                                  {tapHangLechLoFefo.has(lo.hangHoaId) && (
                                    <span
                                      style={{
                                        marginLeft: 6,
                                        padding: '1px 6px',
                                        borderRadius: 6,
                                        fontSize: 11,
                                        background: '#FEF3C7',
                                        color: '#92400E',
                                        fontWeight: 600,
                                      }}
                                    >
                                      Lệch lô FEFO
                                    </span>
                                  )}
                                  <div style={{ fontSize: 11.5, color: '#64748B' }}>
                                    Lô <strong>{lo.maLo}</strong> · {lo.maHang} · {lo.donViCoSo}
                                  </div>
                                </td>
                                <td>{dinhDangNgayNgan(lo.hanSuDung)}</td>
                                <td style={{ textAlign: 'right' }} className="so-tien">
                                  <strong>{lo.slTon}</strong> {lo.donViCoSo}
                                </td>
                                <td>
                                  <input
                                    type="number"
                                    min={0}
                                    step="any"
                                    className="pos-input"
                                    style={{ width: 110 }}
                                    value={valStr}
                                    onChange={(e) =>
                                      setSlLoThucTeMap((prev) => ({
                                        ...prev,
                                        [lo.id]: e.target.value,
                                      }))
                                    }
                                  />
                                </td>
                                <td style={{ textAlign: 'right' }} className="so-tien">
                                  {Math.abs(diff) < 0.001 ? (
                                    <span style={{ color: '#94A3B8' }}>0</span>
                                  ) : (
                                    <strong style={{ color: diff > 0 ? '#15803D' : '#DC2626' }}>
                                      {diff > 0 ? `+${diff}` : diff}
                                    </strong>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 12.5 }}>
                      <strong>Lý do điều chỉnh:</strong>
                      {LY_DO_DIEU_CHINH_MAU.map((mau) => (
                        <button
                          key={mau}
                          type="button"
                          className="btn"
                          style={{ padding: '2px 8px', fontSize: 11.5 }}
                          onClick={() => setLyDoDieuChinhLo(mau)}
                        >
                          + {mau}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      className="pos-input"
                      placeholder="Nhập lý do điều chỉnh số lượng thực tế theo lô..."
                      value={lyDoDieuChinhLo}
                      onChange={(e) => setLyDoDieuChinhLo(e.target.value)}
                    />
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                        marginTop: 4,
                      }}
                    >
                      <span style={{ fontSize: 12.5, color: '#475569' }}>
                        Đã sửa <strong>{dsLoDaSua.length}</strong> lô hàng
                        {tapHangLechLoFefo.size > 0 && ` · ${tapHangLechLoFefo.size} SP lệch lô FEFO`}
                      </span>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn"
                          disabled={dangTaiLo || dsLoDaSua.length === 0}
                          onClick={() => void xuLyGuiDieuChinhLo(false)}
                        >
                          <Send size={14} /> Gửi phiếu chờ duyệt
                        </button>
                        {coQuyenDuyetKho && (
                          <button
                            type="button"
                            className="btn btn-primary"
                            disabled={dangTaiLo || dsLoDaSua.length === 0}
                            onClick={() => void xuLyGuiDieuChinhLo(true)}
                          >
                            <ShieldCheck size={14} /> Lưu &amp; Cân bằng kho ngay
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                <table className="pos-table" style={{ width: '100%', fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th>Mã lệnh</th>
                      <th>Ca &amp; Mốc kết ca</th>
                      <th>Tiến độ</th>
                      <th>Lệch</th>
                      <th>Trạng thái</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {dsPhieuLoc.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: 24, color: '#64748B' }}>
                          Chưa có lệnh kiểm kê nào. Lệnh sẽ tự động sinh ngay khi Thu ngân bấm Kết ca.
                        </td>
                      </tr>
                    ) : (
                      dsPhieuLoc.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <strong>{p.maPhieu}</strong>
                            <div style={{ fontSize: 11, color: '#64748B' }}>
                              {layNhanTrangThai(p.loaiPhieu).nhan}
                            </div>
                          </td>
                          <td>
                            <div>{p.maCa ? `Ca ${p.maCa}` : 'Đột xuất'}</div>
                            <div style={{ fontSize: 11.5, color: '#64748B' }}>
                              <Clock size={11} /> {dinhDangGioNgan(p.mocKetCa)}
                            </div>
                          </td>
                          <td>
                            <strong>
                              {p.soDongDaDem} / {p.tongSoDong}
                            </strong>{' '}
                            dòng
                          </td>
                          <td>
                            {p.soDongChenhLech > 0 ? (
                              <span style={{ color: '#DC2626', fontWeight: 700 }}>
                                {p.soDongChenhLech} lệch
                              </span>
                            ) : (
                              <span style={{ color: '#16A34A', fontWeight: 600 }}>Khớp</span>
                            )}
                          </td>
                          <td>{layNhanTrangThai(p.trangThai).nhan}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ padding: '4px 10px', fontSize: 12 }}
                              onClick={() => void moPhieu(p.id)}
                            >
                              {p.trangThai === 'HOAN_TAT' ? 'Xem' : 'Kiểm đếm'}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                </div>
              )}
            </>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                  marginBottom: 12,
                }}
              >
                <div style={{ fontSize: 13 }}>
                  Mốc kết ca: <strong>{dinhDangGioNgan(phieuHienTai.mocKetCa)}</strong> · Đã đếm:{' '}
                  <strong>
                    {phieuHienTai.soDongDaDem}/{phieuHienTai.tongSoDong}
                  </strong>{' '}
                  · Lệch:{' '}
                  <strong style={{ color: phieuHienTai.soDongChenhLech > 0 ? '#DC2626' : '#16A34A' }}>
                    {phieuHienTai.soDongChenhLech}
                  </strong>
                </div>

                <div style={{ position: 'relative', width: 290 }}>
                  <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: '#64748B' }} />
                  <input
                    ref={oTimRef}
                    type="text"
                    className="pos-input"
                    style={{ paddingLeft: 32, width: '100%' }}
                    placeholder="Quét mã vạch hoặc tìm tên SP..."
                    value={tuKhoa}
                    onChange={(e) => setTuKhoa(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table className="pos-table" style={{ width: '100%', fontSize: 12.5 }}>
                  <thead>
                    <tr>
                      <th>Sản phẩm &amp; Lô FEFO</th>
                      <th style={{ textAlign: 'right' }}>Bán trong ca</th>
                      <th>Thời điểm đếm (T)</th>
                      <th style={{ textAlign: 'right' }}>Lý thuyết tại T</th>
                      <th>Thực tế đếm</th>
                      <th style={{ textAlign: 'right' }}>Chênh lệch</th>
                      <th>Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dsDongLoc.map((d) => (
                      <tr
                        key={d.id}
                        style={{
                          background:
                            d.id === dongNoiBatId
                              ? 'rgba(100,156,28,0.12)'
                              : d.daDem && d.chenhLech < 0
                                ? 'rgba(220,38,38,0.06)'
                                : undefined,
                        }}
                      >
                        <td>
                          <strong>{d.tenHang}</strong>
                          <div style={{ fontSize: 11, color: '#64748B' }}>
                            <Barcode size={11} /> {d.maHang} · Lô {d.maLo || '—'} · HSD:{' '}
                            {dinhDangNgayNgan(d.hanSuDung)}
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>
                          {d.soLuongBanTrongCa} {d.donViCoSo}
                        </td>
                        <td>{d.daDem ? dinhDangGioNgan(d.thoiDiemDem) : 'Chưa đếm'}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>
                          {d.daDem ? `${d.tonLyThuyetTaiThoiDiem ?? d.tonHeThong} ${d.donViCoSo}` : '—'}
                        </td>
                        <td>
                          {coTheSua ? (
                            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                className="pos-input"
                                style={{ width: 72, padding: '4px 6px' }}
                                value={nhapSlMap[d.id] ?? ''}
                                onChange={(e) =>
                                  setNhapSlMap((prev) => ({ ...prev, [d.id]: e.target.value }))
                                }
                              />
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ padding: '4px 8px', fontSize: 12 }}
                                disabled={dangLuuDongId === d.id}
                                onClick={() => void luuDemDong(d)}
                              >
                                <Save size={13} /> Lưu
                              </button>
                            </div>
                          ) : (
                            <strong>
                              {d.slThucTe} {d.donViCoSo}
                            </strong>
                          )}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 800 }}>
                          {!d.daDem ? (
                            '—'
                          ) : Math.abs(d.chenhLech) < 0.001 ? (
                            <span style={{ color: '#16A34A' }}>0</span>
                          ) : (
                            <span style={{ color: d.chenhLech < 0 ? '#DC2626' : '#2563EB' }}>
                              {d.chenhLech > 0 ? `+${d.chenhLech}` : d.chenhLech}
                            </span>
                          )}
                        </td>
                        <td>
                          {coTheSua ? (
                            <input
                              type="text"
                              className="pos-input"
                              style={{ width: 130, padding: '4px 6px' }}
                              placeholder="Ghi chú..."
                              value={nhapGhiChuMap[d.id] ?? ''}
                              onChange={(e) =>
                                setNhapGhiChuMap((prev) => ({ ...prev, [d.id]: e.target.value }))
                              }
                            />
                          ) : (
                            d.ghiChu || '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {phieuHienTai && coTheSua && (
          <div className="pos-modal-footer" style={{ justifyContent: 'space-between' }}>
            <div style={{ fontSize: 12, color: '#64748B' }}>
              <CheckCircle2 size={14} style={{ verticalAlign: 'middle' }} /> Lưu từng dòng để chốt
              đúng thời điểm đếm T từ Thẻ kho.
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={
                  dangTai ||
                  phieuHienTai.tongSoDong === 0 ||
                  phieuHienTai.soDongDaDem < phieuHienTai.tongSoDong
                }
                onClick={() => void xuLyGuiDuyet()}
              >
                <Send size={14} /> Hoàn tất kiểm đếm (Gửi duyệt)
              </button>
              {coQuyenDuyetKho && (
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ background: '#649C1C', borderColor: '#649C1C' }}
                  disabled={dangTai}
                  onClick={() => void xuLyDuyetCanBang()}
                >
                  <ShieldCheck size={14} /> Duyệt &amp; Cân bằng kho
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
