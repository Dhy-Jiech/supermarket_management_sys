import React, { useEffect, useRef, useState } from 'react';
import { WifiOff, X } from 'lucide-react';
import { danhMucPosRepo } from '../models/repositories/danhMucKhoRepository';
import type { PhuongThucThanhToan } from '../models/types';
import { useAuthCaStore } from '../viewmodels/useAuthCaStore';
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
import { KetCaModal, MoCaModal } from './modals/DangNhapVaCaModals';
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
  const { nguoiDung, mayId, caHienTai, canhBaoPhienBan, dangXuat } = useAuthCaStore();
  const {
    laOffline,
    tongSanPhamCache,
    danhSachChoDongBo,
    thongBaoDongBo,
    khoiDongDongBo,
    dongBoDanhMuc,
  } = useDongBoStore();
  const {
    danhSachDon,
    donDangChonId,
    dongDangChonId,
    thongBaoTrangThai,
    loiNghiepVu,
    khoiPhucDonLuuTam,
    taoDonLuuTamMoi,
    themHangTuKetQuaTraCuu,
    quetHoacNhapMaVach,
    capNhatSoLuongDong,
    docCanChoDong,
    doiDonViDong,
    xoaDong,
    chonDong,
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

  const [tabHienTai, setTabHienTai] = useState<'BAN_HANG' | 'TRA_CUU' | 'KHUYEN_MAI'>('BAN_HANG');
  const [moGiamGiaTay, setMoGiamGiaTay] = useState(false);
  const [moKetCa, setMoKetCa] = useState(false);
  const [moHangDoi, setMoHangDoi] = useState(false);
  const [moNhanHang, setMoNhanHang] = useState(false);
  const [moKiemKe, setMoKiemKe] = useState(false);
  const [moKiemThu, setMoKiemThu] = useState(false);
  const [moMayQuetDt, setMoMayQuetDt] = useState(false);
  const [phuongThucThanhToanMo, setPhuongThucThanhToanMo] =
    useState<PhuongThucThanhToan | null>(null);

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
    !caHienTai ||
    moGiamGiaTay ||
    moKetCa ||
    moHangDoi ||
    moNhanHang ||
    moKiemKe ||
    moKiemThu ||
    moMayQuetDt ||
    phuongThucThanhToanMo !== null;

  // Phím tắt Ctrl+K (Tra cứu kho) và Ctrl+M (Khuyến mãi) giữ nguyên giỏ hàng
  useEffect(() => {
    const xuLyPhimTatChuyenTab = (e: KeyboardEvent) => {
      if (dangMoModal) return;
      if (e.ctrlKey || e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === 'k') {
          e.preventDefault();
          setTabHienTai((prev) => (prev === 'TRA_CUU' ? 'BAN_HANG' : 'TRA_CUU'));
        } else if (key === 'm') {
          e.preventDefault();
          setTabHienTai((prev) => (prev === 'KHUYEN_MAI' ? 'BAN_HANG' : 'KHUYEN_MAI'));
        }
      }
    };
    window.addEventListener('keydown', xuLyPhimTatChuyenTab);
    return () => window.removeEventListener('keydown', xuLyPhimTatChuyenTab);
  }, [dangMoModal]);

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
        if (coHang) setPhuongThucThanhToanMo('TIEN_MAT');
      },
      onF6: () => {
        if (coHang) setPhuongThucThanhToanMo('CHUYEN_KHOAN');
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
        onMoKiemThu={() => setMoKiemThu(true)}
        onMoMayQuetDt={() => setMoMayQuetDt(true)}
        trangThaiMayQuetDt={trangThaiMayQuetDt}
        onMoCaHoacKetCa={() => setMoKetCa(true)}
        onDongBoDanhMuc={() => {
          void dongBoDanhMuc(true).then(() => {
            useGioHangStore.getState().lamMoiKhuyenMaiGioHang();
          });
        }}
        onDangXuat={dangXuat}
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

      {tabHienTai === 'TRA_CUU' ? (
        <TraCuuHangPosView
          laOffline={laOffline}
          soMatHangTrongGio={donHienTai?.dong.length ?? 0}
          onQuayLaiBanHang={() => setTabHienTai('BAN_HANG')}
        />
      ) : tabHienTai === 'KHUYEN_MAI' ? (
        <KhuyenMaiPosView
          laOffline={laOffline}
          soMatHangTrongGio={donHienTai?.dong.length ?? 0}
          tongTamTinhGioHang={ketQuaTinh.tongThanhTienGoc}
          onQuayLaiBanHang={() => setTabHienTai('BAN_HANG')}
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
            onMoThanhToan={(pt) => coHang && setPhuongThucThanhToanMo(pt)}
          />
        </main>
      )}

      <footer className="pos-hotkey-bar" aria-label="Phím tắt POS">
        <button
          type="button"
          className="pos-hotkey-chip"
          onClick={() =>
            setTabHienTai((prev) => (prev === 'TRA_CUU' ? 'BAN_HANG' : 'TRA_CUU'))
          }
        >
          <kbd>Ctrl+K</kbd> {tabHienTai === 'TRA_CUU' ? 'Về Bán hàng' : 'Tra cứu kho'}
        </button>
        <button
          type="button"
          className="pos-hotkey-chip"
          onClick={() =>
            setTabHienTai((prev) => (prev === 'KHUYEN_MAI' ? 'BAN_HANG' : 'KHUYEN_MAI'))
          }
        >
          <kbd>Ctrl+M</kbd> {tabHienTai === 'KHUYEN_MAI' ? 'Về Bán hàng' : 'Khuyến mãi'}
        </button>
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
          disabled={!coHang}
          onClick={() => coHang && setPhuongThucThanhToanMo('TIEN_MAT')}
        >
          <kbd>F5</kbd> Tiền mặt
        </button>
        <button
          type="button"
          className="pos-hotkey-chip"
          disabled={!coHang}
          onClick={() => coHang && setPhuongThucThanhToanMo('CHUYEN_KHOAN')}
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
        <button
          type="button"
          className="pos-hotkey-chip"
          onClick={() => setMoKiemThu(true)}
        >
          <kbd>F8</kbd> Camera AI
        </button>
      </footer>

      {!caHienTai && <MoCaModal mayId={mayId} />}
      {moKetCa && <KetCaModal onDong={() => setMoKetCa(false)} />}
      {moGiamGiaTay && <GiamGiaTayModal onDong={() => setMoGiamGiaTay(false)} />}
      {phuongThucThanhToanMo && (
        <ThanhToanModal
          phuongThucMacDinh={phuongThucThanhToanMo}
          onDong={() => setPhuongThucThanhToanMo(null)}
        />
      )}
      {moHangDoi && <HangDoiOfflineModal onDong={() => setMoHangDoi(false)} />}
      <NhanHangPosModal mo={moNhanHang} onDong={() => setMoNhanHang(false)} />
      <KiemKePosModal mo={moKiemKe} onDong={() => setMoKiemKe(false)} />
      <KiemThuPosModal mo={moKiemThu} onDong={() => setMoKiemThu(false)} />
      <MayQuetDienThoaiModal mo={moMayQuetDt} onDong={() => setMoMayQuetDt(false)} />
    </div>
  );
};
