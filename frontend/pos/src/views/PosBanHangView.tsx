import React, { useEffect, useRef, useState } from 'react';
import { WifiOff, X } from 'lucide-react';
import { danhMucPosRepo } from '../models/repositories/danhMucKhoRepository';
import type { PhuongThucThanhToan } from '../models/types';
import { coQuyenPos, useAuthCaStore } from '../viewmodels/useAuthCaStore';
import { useDongBoStore } from '../viewmodels/useDongBoStore';
import { tinhToanKetQuaDon, useGioHangStore } from '../viewmodels/useGioHangStore';
import { useBarcodeScanner } from '../viewmodels/useBarcodeScanner';
import { useKiemThuStore } from '../viewmodels/useKiemThuStore';
import { useMayQuetKhongDayStore } from '../viewmodels/useMayQuetKhongDay';
import { usePhimTatPos } from '../viewmodels/usePhimTatPos';
import { BangDieuKhienPos } from './components/BangDieuKhienPos';
import { DanhSachHangPos } from './components/DanhSachHangPos';
import { KhuyenMaiPosView } from './components/KhuyenMaiPosView';
import { ThanhTrenPos } from './components/ThanhTrenPos';
import { TraCuuHangPosView } from './components/TraCuuHangPosView';
import {
  CanhBaoKetCaTruocDangXuatModal,
  KetCaModal,
  MoCaModal,
} from './modals/DangNhapVaCaModals';
import { HuongDanNhanhPosModal } from './modals/HuongDanNhanhPosModal';
import { HuyHangPosModal } from './modals/HuyHangPosModal';
import { KiemKePosModal } from './modals/KiemKePosModal';
import { KiemThuPosModal } from './modals/KiemThuPosModal';
import { MayQuetDienThoaiModal } from './modals/MayQuetDienThoaiModal';
import { NhanHangPosModal } from './modals/NhanHangPosModal';
import {
  GiamGiaTayModal,
  HangDoiOfflineModal,
  ThanhToanModal,
} from './modals/NghiepVuBanHangModals';

export const PosBanHangView: React.FC = () => {
  const { nguoiDung, mayId, caHienTai, caChoXacNhan, canhBaoPhienBan, dangXuat } = useAuthCaStore();
  const {
    laOffline,
    tongSanPhamCache,
    danhSachChoDongBo,
    thongBaoDongBo,
    khoiDongDongBo,
    dongBoDanhMuc,
    xoaThongBaoDongBo,
  } = useDongBoStore();
  const {
    danhSachDon,
    donDangChonId,
    dongDangChonId,
    thongBaoTrangThai,
    loiNghiepVu,
    thoiDiemThongBao,
    khoiPhucDonLuuTam,
    taoDonLuuTamMoi,
    themHangTuKetQuaTraCuu,
    quetHoacNhapMaVach,
    capNhatSoLuongDong,
    docCanChoDong,
    doiDonViDong,
    xoaDong,
    chonDong,
    kiemTraTruocMoThanhToan,
    inLaiBillGanNhat,
    xoaThongBao,
  } = useGioHangStore();

  const trangThaiDichVuAi = useKiemThuStore((s) => s.trangThaiDichVuAi);
  const trangThaiAi = useKiemThuStore((s) => s.trangThaiAi);
  const trangThaiMayQuetDt = useMayQuetKhongDayStore((s) => s.trangThai);
  const xuLyMaVachHopNhat = useMayQuetKhongDayStore((s) => s.xuLyMaVachHopNhat);
  const ngatKetNoiMayQuetDt = useMayQuetKhongDayStore((s) => s.ngatKetNoiPhien);
  const oTimRef = useRef<HTMLInputElement>(null);
  const sdtInputRef = useRef<HTMLInputElement>(null);

  const coQuyenBanHang = coQuyenPos(nguoiDung, 'ban_hang.ban');
  const coQuyenNhanHang = coQuyenPos(nguoiDung, 'nhan_hang.ghi');
  const coQuyenKiemKe = coQuyenPos(nguoiDung, 'kiem_ke.thuc_hien');

  const [tabHienTai, setTabHienTai] = useState<'BAN_HANG' | 'TRA_CUU' | 'KHUYEN_MAI'>(
    coQuyenBanHang ? 'BAN_HANG' : 'TRA_CUU',
  );

  useEffect(() => {
    if (!coQuyenBanHang && tabHienTai === 'BAN_HANG') {
      setTabHienTai('TRA_CUU');
    }
  }, [coQuyenBanHang, tabHienTai]);
  const [moGiamGiaTay, setMoGiamGiaTay] = useState(false);
  const [moKetCa, setMoKetCa] = useState(false);
  const [moCanhBaoKetCaDangXuat, setMoCanhBaoKetCaDangXuat] = useState(false);
  const [thongDiepChanDangXuat, setThongDiepChanDangXuat] = useState<string | undefined>(undefined);
  const [tuDongDangXuatSauKetCa, setTuDongDangXuatSauKetCa] = useState(false);
  const [moHangDoi, setMoHangDoi] = useState(false);
  const [moNhanHang, setMoNhanHang] = useState(false);
  const [moKiemKe, setMoKiemKe] = useState(false);
  const [moHuyHang, setMoHuyHang] = useState(false);
  const [moKiemThu, setMoKiemThu] = useState(false);
  const [moMayQuetDt, setMoMayQuetDt] = useState(false);
  const [moHuongDan, setMoHuongDan] = useState(false);
  const [phuongThucThanhToanMo, setPhuongThucThanhToanMo] =
    useState<PhuongThucThanhToan | null>(null);
  const [dangKiemTraTruocThanhToan, setDangKiemTraTruocThanhToan] = useState(false);
  const [anCanhBaoCaCho, setAnCanhBaoCaCho] = useState(false);

  // Tác vụ 2: Tự động ẩn toàn bộ thông báo / cảnh báo trên màn hình POS sau 3–5 giây
  useEffect(() => {
    if (!loiNghiepVu && !thongBaoTrangThai) return;
    const thoiLuongMs = loiNghiepVu ? 4500 : 3200;
    const t = setTimeout(() => {
      xoaThongBao();
    }, thoiLuongMs);
    return () => clearTimeout(t);
  }, [loiNghiepVu, thongBaoTrangThai, thoiDiemThongBao, xoaThongBao]);

  useEffect(() => {
    if (!thongBaoDongBo) return;
    const t = setTimeout(() => {
      xoaThongBaoDongBo();
    }, 3500);
    return () => clearTimeout(t);
  }, [thongBaoDongBo, xoaThongBaoDongBo]);

  useEffect(() => {
    if (!caChoXacNhan?.id) {
      setAnCanhBaoCaCho(false);
      return;
    }
    setAnCanhBaoCaCho(false);
    const t = setTimeout(() => {
      setAnCanhBaoCaCho(true);
    }, 4800);
    return () => clearTimeout(t);
  }, [caChoXacNhan?.id, caHienTai?.id]);

  const moThanhToanCoKiemTra = async (phuongThuc: PhuongThucThanhToan) => {
    if (dangKiemTraTruocThanhToan) return;
    setDangKiemTraTruocThanhToan(true);
    try {
      const hopLe = await kiemTraTruocMoThanhToan({
        caId: caHienTai?.id ?? null,
        mayId,
        laOffline,
        phuongThuc,
      });
      if (hopLe) {
        setPhuongThucThanhToanMo(phuongThuc);
      }
    } finally {
      setDangKiemTraTruocThanhToan(false);
    }
  };

  useEffect(() => {
    void khoiPhucDonLuuTam();
    // Pre-fetch trạng thái dịch vụ AI đã được backend preload/warmup ở chế độ nền (non-blocking)
    void useKiemThuStore.getState().kiemTraTrangThaiAi();
    const dungDongBo = khoiDongDongBo();
    return () => {
      dungDongBo();
      ngatKetNoiMayQuetDt();
    };
  }, [khoiPhucDonLuuTam, khoiDongDongBo, ngatKetNoiMayQuetDt]);

  const tenNhanVien = nguoiDung?.tenDangNhap || nguoiDung?.hoTen || 'POS';
  const donHienTai = danhSachDon.find((d) => d.id === donDangChonId) ?? danhSachDon[0];
  const ketQuaTinh = tinhToanKetQuaDon(donHienTai);
  const coHang = Boolean(donHienTai && donHienTai.dong.length > 0);
  const dangMoModal =
    (coQuyenBanHang && !caHienTai) ||
    moGiamGiaTay ||
    moKetCa ||
    moCanhBaoKetCaDangXuat ||
    moHangDoi ||
    moNhanHang ||
    moKiemKe ||
    moHuyHang ||
    moKiemThu ||
    moMayQuetDt ||
    phuongThucThanhToanMo !== null;

  const xuLyBamDangXuat = async () => {
    if (caHienTai && caHienTai.trangThai === 'DANG_MO') {
      const maCa = caHienTai.maCa || caHienTai.id.slice(0, 8);
      setThongDiepChanDangXuat(
        `Bạn đang trong ca làm việc (${maCa}). Vui lòng thực hiện kết ca trước khi đăng xuất.`,
      );
      setMoCanhBaoKetCaDangXuat(true);
      return;
    }
    const kq = await dangXuat();
    if (!kq.thanhCong && kq.maLoi === 'DANG_MO_CA') {
      setThongDiepChanDangXuat(kq.thongDiep);
      setMoCanhBaoKetCaDangXuat(true);
    }
  };

  // Phím tắt Ctrl+K (Tra cứu kho) và Ctrl+M (Khuyến mãi) giữ nguyên giỏ hàng
  useEffect(() => {
    const xuLyPhimTatChuyenTab = (e: KeyboardEvent) => {
      if (dangMoModal) return;
      if (e.ctrlKey || e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === 'k') {
          e.preventDefault();
          setTabHienTai((prev) =>
            prev === 'TRA_CUU' ? (coQuyenBanHang ? 'BAN_HANG' : 'TRA_CUU') : 'TRA_CUU',
          );
        } else if (key === 'm') {
          e.preventDefault();
          setTabHienTai((prev) =>
            prev === 'KHUYEN_MAI' ? (coQuyenBanHang ? 'BAN_HANG' : 'TRA_CUU') : 'KHUYEN_MAI',
          );
        }
      }
    };
    window.addEventListener('keydown', xuLyPhimTatChuyenTab);
    return () => window.removeEventListener('keydown', xuLyPhimTatChuyenTab);
  }, [dangMoModal, coQuyenBanHang]);

  const dangOTabBanHang = tabHienTai === 'BAN_HANG';

  usePhimTatPos(
    {
      onF1: () => {
        oTimRef.current?.focus();
        oTimRef.current?.select();
      },
      onF2: () => {
        sdtInputRef.current?.focus();
        sdtInputRef.current?.select();
      },
      onF3: () => {
        taoDonLuuTamMoi();
      },
      onF4: () => {
        if (coHang) setMoGiamGiaTay(true);
      },
      onF5: () => {
        if (coHang) void moThanhToanCoKiemTra('TIEN_MAT');
      },
      onF6: () => {
        if (coHang) void moThanhToanCoKiemTra('CHUYEN_KHOAN');
      },
      onF7: () => {
        void inLaiBillGanNhat(tenNhanVien, mayId, laOffline);
      },
      onF8: () => {
        setMoKiemThu(true);
      },
    },
    !dangMoModal && dangOTabBanHang,
  );

  useBarcodeScanner(
    (maVach) => {
      void xuLyMaVachHopNhat(maVach, { nguon: 'HID' });
    },
    { kichHoat: !dangMoModal && dangOTabBanHang },
  );

  if (!nguoiDung) return null;

  return (
    <div className="pos-shell">
      <ThanhTrenPos
        nguoiDung={nguoiDung}
        mayId={mayId}
        caHienTai={caHienTai}
        laOffline={laOffline}
        trangThaiDichVuAi={trangThaiDichVuAi}
        trangThaiAi={trangThaiAi}
        tongSanPhamCache={tongSanPhamCache}
        danhSachChoDongBo={danhSachChoDongBo}
        tabHienTai={tabHienTai}
        onChuyenTab={setTabHienTai}
        onMoHangDoi={() => setMoHangDoi(true)}
        onMoNhanHang={() => setMoNhanHang(true)}
        onMoKiemKe={() => setMoKiemKe(true)}
        onMoHuyHang={() => setMoHuyHang(true)}
        onMoKiemThu={() => setMoKiemThu(true)}
        onMoMayQuetDt={() => setMoMayQuetDt(true)}
        onMoHuongDan={() => setMoHuongDan(true)}
        trangThaiMayQuetDt={trangThaiMayQuetDt}
        onMoCaHoacKetCa={() => {
          setTuDongDangXuatSauKetCa(false);
          setMoKetCa(true);
        }}
        onDongBoDanhMuc={() => {
          void dongBoDanhMuc(true).then(() => {
            useGioHangStore.getState().lamMoiKhuyenMaiGioHang();
          });
        }}
        onDangXuat={() => void xuLyBamDangXuat()}
      />

      {laOffline && (
        <div className="pos-offline-banner" role="status">
          <span>
            <WifiOff size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            CHẾ ĐỘ NGOẠI TUYẾN (OFFLINE) — Hóa đơn sẽ lưu vào hàng đợi và tự đẩy khi có mạng. Khóa đổi điểm voucher.
          </span>
          {thongBaoDongBo && <span>{thongBaoDongBo}</span>}
        </div>
      )}

      {caChoXacNhan && caHienTai && !anCanhBaoCaCho && (
        <div
          role="status"
          style={{
            background: '#FEF3C7',
            borderBottom: '1px solid #F59E0B',
            color: '#92400E',
            padding: '8px 16px',
            fontSize: 13,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <span>
            ⚠️ Ca {caChoXacNhan.maCa} đang chờ Quản lý xác nhận chênh lệch. Các hóa đơn thanh toán tiếp theo sẽ được tự động lưu vào ca mới {caHienTai.maCa || caHienTai.id.slice(0, 8)}.
          </span>
          <button
            type="button"
            className="btn"
            style={{ padding: '2px 6px' }}
            onClick={() => setAnCanhBaoCaCho(true)}
            aria-label="Đóng cảnh báo ca"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {canhBaoPhienBan && (
        <div className="pos-alert-bar pos-alert-error" role="alert">
          <span>{canhBaoPhienBan}</span>
        </div>
      )}

      {(loiNghiepVu || thongBaoTrangThai) && (
        <div
          className={`pos-alert-bar ${loiNghiepVu ? 'pos-alert-error' : 'pos-alert-ok'}`}
          role="status"
        >
          <span>{loiNghiepVu || thongBaoTrangThai}</span>
          <button
            type="button"
            className="btn"
            style={{ padding: '2px 6px' }}
            onClick={xoaThongBao}
            aria-label="Đóng thông báo"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {tabHienTai === 'KHUYEN_MAI' ? (
        <KhuyenMaiPosView
          laOffline={laOffline}
          soMatHangTrongGio={coQuyenBanHang ? (donHienTai?.dong.length ?? 0) : 0}
          tongTamTinhGioHang={coQuyenBanHang ? ketQuaTinh.tongThanhTienGoc : 0}
          onQuayLaiBanHang={() => setTabHienTai(coQuyenBanHang ? 'BAN_HANG' : 'TRA_CUU')}
        />
      ) : tabHienTai === 'TRA_CUU' || !coQuyenBanHang ? (
        <TraCuuHangPosView
          laOffline={laOffline}
          soMatHangTrongGio={coQuyenBanHang ? (donHienTai?.dong.length ?? 0) : 0}
          onQuayLaiBanHang={() => {
            if (coQuyenBanHang) setTabHienTai('BAN_HANG');
          }}
        />
      ) : (
        <main className="pos-workspace">
          <DanhSachHangPos
            oTimRef={oTimRef}
            dongList={donHienTai?.dong ?? []}
            tongSanPhamCache={tongSanPhamCache}
            onQuetHoacNhapMa={(ma) => quetHoacNhapMaVach(ma)}
            onChonSanPham={(kq) => themHangTuKetQuaTraCuu(kq)}
          />

          <BangDieuKhienPos
            sdtInputRef={sdtInputRef}
            dongDangChonId={dongDangChonId}
            layDonViCuaHang={(hangHoaId) => danhMucPosRepo.layDonViCuaHang(hangHoaId)}
            onChonDong={chonDong}
            onCapNhatSoLuong={(dongId, sl) => capNhatSoLuongDong(dongId, sl)}
            onDocCan={(dongId) => void docCanChoDong(dongId)}
            onDoiDonVi={(dongId, dvId) => doiDonViDong(dongId, dvId)}
            onXoaDong={(dongId) => void xoaDong(dongId, tenNhanVien, mayId, laOffline)}
            onMoGiamGiaTay={() => coHang && setMoGiamGiaTay(true)}
            onMoThanhToan={(pt) => coHang && void moThanhToanCoKiemTra(pt)}
          />
        </main>
      )}

      <footer className="pos-hotkey-bar" aria-label="Phím tắt POS">
        {coQuyenBanHang && (
          <button
            type="button"
            className="pos-hotkey-chip"
            onClick={() =>
              setTabHienTai((prev) => (prev === 'TRA_CUU' ? 'BAN_HANG' : 'TRA_CUU'))
            }
          >
            <kbd>Ctrl+K</kbd> {tabHienTai === 'TRA_CUU' ? 'Về Bán hàng' : 'Tra cứu kho'}
          </button>
        )}
        <button
          type="button"
          className="pos-hotkey-chip"
          onClick={() =>
            setTabHienTai((prev) =>
              prev === 'KHUYEN_MAI' ? (coQuyenBanHang ? 'BAN_HANG' : 'TRA_CUU') : 'KHUYEN_MAI',
            )
          }
        >
          <kbd>Ctrl+M</kbd> {tabHienTai === 'KHUYEN_MAI' ? (coQuyenBanHang ? 'Về Bán hàng' : 'Tra cứu kho') : 'Khuyến mãi'}
        </button>
        {!coQuyenBanHang && coQuyenKiemKe && (
          <button
            type="button"
            className="pos-hotkey-chip"
            disabled={laOffline}
            onClick={() => setMoKiemKe(true)}
          >
            Kiểm kê tồn kho
          </button>
        )}
        {coQuyenBanHang && (
          <>
            <button type="button" className="pos-hotkey-chip" onClick={() => oTimRef.current?.focus()}>
              <kbd>F1</kbd> Tìm / Quét mã
            </button>
            <button
              type="button"
              className="pos-hotkey-chip"
              onClick={() => sdtInputRef.current?.focus()}
            >
              <kbd>F2</kbd> Khách hàng
            </button>
            <button type="button" className="pos-hotkey-chip" onClick={taoDonLuuTamMoi}>
              <kbd>F3</kbd> Đơn mới
            </button>
            <button
              type="button"
              className="pos-hotkey-chip"
              disabled={!coHang}
              onClick={() => coHang && setMoGiamGiaTay(true)}
            >
              <kbd>F4</kbd> Giảm giá
            </button>
            <button
              type="button"
              className="pos-hotkey-chip"
              disabled={!coHang || dangKiemTraTruocThanhToan}
              onClick={() => coHang && void moThanhToanCoKiemTra('TIEN_MAT')}
            >
              <kbd>F5</kbd> Tiền mặt
            </button>
            <button
              type="button"
              className="pos-hotkey-chip"
              disabled={!coHang || dangKiemTraTruocThanhToan}
              onClick={() => coHang && void moThanhToanCoKiemTra('CHUYEN_KHOAN')}
            >
              <kbd>F6</kbd> QR SePay
            </button>
            <button
              type="button"
              className="pos-hotkey-chip"
              onClick={() => void inLaiBillGanNhat(tenNhanVien, mayId, laOffline)}
            >
              <kbd>F7</kbd> In lại bill
            </button>
          </>
        )}
        <button
          type="button"
          className="pos-hotkey-chip"
          onClick={() => setMoKiemThu(true)}
        >
          <kbd>F8</kbd> Camera AI
        </button>
      </footer>

      {coQuyenBanHang && !caHienTai && !tuDongDangXuatSauKetCa && <MoCaModal mayId={mayId} />}
      {moCanhBaoKetCaDangXuat && (
        <CanhBaoKetCaTruocDangXuatModal
          maCa={caHienTai?.maCa || caHienTai?.id?.slice(0, 8) || 'Hiện tại'}
          thongDiep={thongDiepChanDangXuat}
          onDong={() => setMoCanhBaoKetCaDangXuat(false)}
          onKetCaNgay={() => {
            setMoCanhBaoKetCaDangXuat(false);
            setTuDongDangXuatSauKetCa(true);
            setMoKetCa(true);
          }}
        />
      )}
      {moKetCa && (
        <KetCaModal
          tuDongDangXuat={tuDongDangXuatSauKetCa}
          onDong={() => {
            setMoKetCa(false);
            setTuDongDangXuatSauKetCa(false);
          }}
          onHoanTatKetCa={() => {
            setMoKetCa(false);
            if (tuDongDangXuatSauKetCa) {
              setTuDongDangXuatSauKetCa(false);
              void dangXuat();
            }
          }}
        />
      )}
      {moGiamGiaTay && <GiamGiaTayModal onDong={() => setMoGiamGiaTay(false)} />}
      {phuongThucThanhToanMo && (
        <ThanhToanModal
          phuongThucMacDinh={phuongThucThanhToanMo}
          onDong={() => setPhuongThucThanhToanMo(null)}
        />
      )}
      {moHangDoi && <HangDoiOfflineModal onDong={() => setMoHangDoi(false)} />}
      {coQuyenNhanHang && <NhanHangPosModal mo={moNhanHang} onDong={() => setMoNhanHang(false)} />}
      {coQuyenKiemKe && <KiemKePosModal mo={moKiemKe} onDong={() => setMoKiemKe(false)} />}
      {coQuyenKiemKe && (
        <HuyHangPosModal mo={moHuyHang} laOffline={laOffline} onDong={() => setMoHuyHang(false)} />
      )}
      <KiemThuPosModal mo={moKiemThu} onDong={() => setMoKiemThu(false)} />
      <MayQuetDienThoaiModal mo={moMayQuetDt} onDong={() => setMoMayQuetDt(false)} />
      <HuongDanNhanhPosModal mo={moHuongDan} onDong={() => setMoHuongDan(false)} />
    </div>
  );
};
