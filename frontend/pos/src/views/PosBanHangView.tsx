import React, { useEffect, useRef, useState } from 'react';
import { WifiOff, X } from 'lucide-react';
import { danhMucPosRepo } from '../models/repositories/danhMucKhoRepository';
import type { PhuongThucThanhToan } from '../models/types';
import { useAuthCaStore } from '../viewmodels/useAuthCaStore';
import { useDongBoStore } from '../viewmodels/useDongBoStore';
import { tinhToanKetQuaDon, useGioHangStore } from '../viewmodels/useGioHangStore';
import { useMayQuetHid, usePhimTatPos } from '../viewmodels/usePhimTatPos';
import { BangDieuKhienPos } from './components/BangDieuKhienPos';
import { DanhSachHangPos } from './components/DanhSachHangPos';
import { ThanhTrenPos } from './components/ThanhTrenPos';
import { KetCaModal, MoCaModal } from './modals/DangNhapVaCaModals';
import { KiemKePosModal } from './modals/KiemKePosModal';
import { KiemThuPosModal } from './modals/KiemThuPosModal';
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

  const oTimRef = useRef<HTMLInputElement>(null);
  const sdtInputRef = useRef<HTMLInputElement>(null);

  const [moGiamGiaTay, setMoGiamGiaTay] = useState(false);
  const [moKetCa, setMoKetCa] = useState(false);
  const [moHangDoi, setMoHangDoi] = useState(false);
  const [moNhanHang, setMoNhanHang] = useState(false);
  const [moKiemKe, setMoKiemKe] = useState(false);
  const [moKiemThu, setMoKiemThu] = useState(false);
  const [phuongThucThanhToanMo, setPhuongThucThanhToanMo] =
    useState<PhuongThucThanhToan | null>(null);

  useEffect(() => {
    void khoiPhucDonLuuTam();
    const dungDongBo = khoiDongDongBo();
    return dungDongBo;
  }, [khoiPhucDonLuuTam, khoiDongDongBo]);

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
    phuongThucThanhToanMo !== null;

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
    },
    !dangMoModal,
  );

  useMayQuetHid((maVach) => {
    quetHoacNhapMaVach(maVach);
  }, !dangMoModal);

  if (!nguoiDung) return null;

  return (
    <div className="pos-shell">
      <ThanhTrenPos
        nguoiDung={nguoiDung}
        mayId={mayId}
        caHienTai={caHienTai}
        laOffline={laOffline}
        tongSanPhamCache={tongSanPhamCache}
        danhSachChoDongBo={danhSachChoDongBo}
        onMoHangDoi={() => setMoHangDoi(true)}
        onMoNhanHang={() => setMoNhanHang(true)}
        onMoKiemKe={() => setMoKiemKe(true)}
        onMoKiemThu={() => setMoKiemThu(true)}
        onMoCaHoacKetCa={() => setMoKetCa(true)}
        onDongBoDanhMuc={() => void dongBoDanhMuc()}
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

      <main className="pos-workspace">
        <DanhSachHangPos
          oTimRef={oTimRef}
          dongList={donHienTai?.dong ?? []}
          ketQuaTinh={ketQuaTinh}
          dongDangChonId={dongDangChonId}
          timKiemHang={(tuKhoa) => danhMucPosRepo.timKiemKhongDau(tuKhoa)}
          layDonViCuaHang={(hangHoaId) => danhMucPosRepo.layDonViCuaHang(hangHoaId)}
          onQuetHoacNhapMa={(ma) => quetHoacNhapMaVach(ma)}
          onChonTuTimKiem={(kq) => themHangTuKetQuaTraCuu(kq)}
          onChonDong={chonDong}
          onCapNhatSoLuong={(dongId, sl) => capNhatSoLuongDong(dongId, sl)}
          onDocCan={(dongId) => void docCanChoDong(dongId)}
          onDoiDonVi={(dongId, dvId) => doiDonViDong(dongId, dvId)}
          onXoaDong={(dongId) => void xoaDong(dongId, tenNhanVien, mayId, laOffline)}
        />

        <BangDieuKhienPos
          sdtInputRef={sdtInputRef}
          onMoGiamGiaTay={() => coHang && setMoGiamGiaTay(true)}
          onMoThanhToan={(pt) => coHang && setPhuongThucThanhToanMo(pt)}
        />
      </main>

      <footer className="pos-hotkey-bar" aria-label="Phím tắt POS">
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
    </div>
  );
};
