import type {
  DeXuatDatHangItem,
  DonViDeXuatOption,
  MucDoUuTienDeXuat,
} from '@sieuthi/shared';

export interface LoHangDeXuatInput {
  soLuongTon: number;
  hanSuDung: Date | string | null;
  ngayNhap?: Date | string | null;
  trangThai: string;
}

export interface DauVaoTinhDeXuatSanPham {
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
  donViCoSo: string;
  tonHienTai: number;
  tonToiThieu: number;
  dangDatChuaNhan: number;
  soLuongCanDate: number;
  tongBan14Ngay: number;
  tongBan7Ngay: number;
  thoiGianGiaoNgay: number;
  donGiaUocTinh: number;
  soNgayDuTru?: number;
  danhSachUom: DonViDeXuatOption[];
  /** Danh sách lô hàng chi tiết để mô phỏng tiêu thụ FEFO, loại lô quá hạn thực tế và giới hạn theo vòng đời HSD */
  loHangList?: LoHangDeXuatInput[];
  /** Mốc thời gian tham chiếu (mặc định: hiện tại, tính theo ngày UTC+7) */
  ngayThamChieu?: Date;
}

const MS_MOT_NGAY = 24 * 60 * 60 * 1000;
const OFFSET_VN_MS = 7 * 60 * 60 * 1000;

/** Chuyển Date/string về số ngày lịch theo múi giờ Việt Nam (UTC+7) */
function layChiSoNgayVn(d: Date | string): number | null {
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  return Math.floor((dt.getTime() + OFFSET_VN_MS) / MS_MOT_NGAY);
}

function dinhDangYmdVn(d: Date | string): string | null {
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  const vn = new Date(dt.getTime() + OFFSET_VN_MS);
  const y = vn.getUTCFullYear();
  const m = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const day = String(vn.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function chonUomNhapMacDinh(
  danhSachUom: DonViDeXuatOption[],
  donViCoSo: string,
  sucTieuThuToiDaTheoHsd?: number | null,
): DonViDeXuatOption {
  const hopLe = danhSachUom.filter((u) => Number(u.heSoQuyDoi) > 0);
  if (hopLe.length === 0) {
    return {
      id: '',
      tenDv: donViCoSo,
      heSoQuyDoi: 1,
      laCoSo: true,
      giaNhap: 0,
    };
  }
  // Ưu tiên UOM nhập lớn nhất (Thùng/Két/Lốc có heSoQuyDoi > 1); nếu không có thì dùng ĐVT cơ sở
  const sapXep = [...hopLe].sort((a, b) => b.heSoQuyDoi - a.heSoQuyDoi);

  // Với hàng hạn ngắn: nếu 1 đơn vị UOM lớn vượt quá sức bán cả vòng đời HSD, hạ xuống UOM lớn nhất bán kịp
  if (
    sucTieuThuToiDaTheoHsd !== undefined &&
    sucTieuThuToiDaTheoHsd !== null &&
    sucTieuThuToiDaTheoHsd > 0
  ) {
    const uomVuaSuc = sapXep.find((u) => u.heSoQuyDoi <= sucTieuThuToiDaTheoHsd);
    if (uomVuaSuc) return uomVuaSuc;
    // Nếu ngay cả UOM lớn thứ 2 vẫn vượt sức bán, dùng ĐVT cơ sở (heSoQuyDoi nhỏ nhất)
    return sapXep[sapXep.length - 1];
  }

  return sapXep[0];
}

function dinhDangSoVn(val: number, maxFrac = 1): string {
  return Number(val.toFixed(maxFrac)).toLocaleString('vi-VN');
}

interface KetQuaPhanTichLoFefo {
  tonHopLe: number;
  tonKhaDungBanKip: number;
  soLuongRuiRoHetHan: number;
  soLuongCanDateThucTe: number;
  hsdGanNhat: string | null;
  soNgayConLaiHsdGanNhat: number | null;
  vongDoiHsdNgay: number | null;
}

/**
 * Mô phỏng tiêu thụ FEFO từng lô theo tốc độ bán:
 * 1) Loại bỏ hoàn toàn lô có trangThai === 'HET_HAN' hoặc hanSuDung < hôm nay (UTC+7).
 * 2) Sắp xếp FEFO: hanSuDung ASC NULLS LAST, ngayNhap ASC.
 * 3) Với mỗi lô hết hạn trong chu kỳ tongNgayCanPhu, tính lượng bán kịp (banKip) và lượng rủi ro hết hạn (ruiRo).
 * 4) Ước tính vòng đời HSD (vongDoiHsdNgay) từ chênh lệch hanSuDung - ngayNhap của các lô có hạn.
 */
export function phanTichLoHangFefo(params: {
  loHangList: LoHangDeXuatInput[];
  tocDoBanNgay: number;
  tongNgayCanPhu: number;
  ngayThamChieu?: Date;
}): KetQuaPhanTichLoFefo {
  const homNayVn = layChiSoNgayVn(params.ngayThamChieu ?? new Date()) ?? 0;

  interface LoDaChuanHoa {
    soLuongTon: number;
    soNgayConLai: number | null;
    hsdYmd: string | null;
    ngayNhapIdx: number;
    vongDoiNgay: number | null;
    laCanDate: boolean;
  }

  const loHopLe: LoDaChuanHoa[] = [];
  for (const l of params.loHangList) {
    const sl = Math.max(0, Number(l.soLuongTon || 0));
    if (sl <= 0) continue;
    if (l.trangThai === 'HET_HAN') continue;

    let soNgayConLai: number | null = null;
    let hsdYmd: string | null = null;
    if (l.hanSuDung != null) {
      const hsdIdx = layChiSoNgayVn(l.hanSuDung);
      if (hsdIdx !== null) {
        soNgayConLai = hsdIdx - homNayVn;
        // Lọc trực tiếp lô đã quá hạn theo lịch UTC+7 dù job quét hạn chưa kịp đổi trạng thái
        if (soNgayConLai < 0) continue;
        hsdYmd = dinhDangYmdVn(l.hanSuDung);
      }
    }

    const ngayNhapIdx = l.ngayNhap != null ? (layChiSoNgayVn(l.ngayNhap) ?? homNayVn) : homNayVn;
    let vongDoiNgay: number | null = null;
    if (l.hanSuDung != null && l.ngayNhap != null) {
      const hsdIdx = layChiSoNgayVn(l.hanSuDung);
      const nhapIdx = layChiSoNgayVn(l.ngayNhap);
      if (hsdIdx !== null && nhapIdx !== null && hsdIdx > nhapIdx) {
        vongDoiNgay = hsdIdx - nhapIdx;
      }
    }

    const laCanDate = l.trangThai === 'CAN_DATE_1' || l.trangThai === 'CAN_DATE_2';
    loHopLe.push({
      soLuongTon: sl,
      soNgayConLai,
      hsdYmd,
      ngayNhapIdx,
      vongDoiNgay,
      laCanDate,
    });
  }

  // Sắp xếp FEFO: hạn sử dụng tăng dần (không HSD xếp sau cùng), cùng hạn thì nhập trước xuất trước
  loHopLe.sort((a, b) => {
    if (a.soNgayConLai === null && b.soNgayConLai === null) {
      return a.ngayNhapIdx - b.ngayNhapIdx;
    }
    if (a.soNgayConLai === null) return 1;
    if (b.soNgayConLai === null) return -1;
    if (a.soNgayConLai !== b.soNgayConLai) return a.soNgayConLai - b.soNgayConLai;
    return a.ngayNhapIdx - b.ngayNhapIdx;
  });

  let tonHopLe = 0;
  let tonKhaDungBanKip = 0;
  let soLuongRuiRoHetHan = 0;
  let soLuongCanDateThucTe = 0;
  let hsdGanNhat: string | null = null;
  let soNgayConLaiHsdGanNhat: number | null = null;
  const danhSachVongDoi: number[] = [];

  let ngayDaTieuThu = 0;
  const v = Math.max(0, params.tocDoBanNgay);
  const horizon = Math.max(1, params.tongNgayCanPhu);

  for (const lo of loHopLe) {
    tonHopLe += lo.soLuongTon;
    if (lo.laCanDate) soLuongCanDateThucTe += lo.soLuongTon;
    if (lo.vongDoiNgay !== null) danhSachVongDoi.push(lo.vongDoiNgay);

    if (
      lo.soNgayConLai !== null &&
      (soNgayConLaiHsdGanNhat === null || lo.soNgayConLai < soNgayConLaiHsdGanNhat)
    ) {
      soNgayConLaiHsdGanNhat = lo.soNgayConLai;
      hsdGanNhat = lo.hsdYmd;
    }

    if (lo.soNgayConLai === null || lo.soNgayConLai >= horizon) {
      // Lô không có HSD hoặc HSD vượt qua chu kỳ dự trữ -> toàn bộ bán được trong chu kỳ
      tonKhaDungBanKip += lo.soLuongTon;
      if (v > 0) {
        ngayDaTieuThu += lo.soLuongTon / v;
      }
    } else {
      // Lô hết hạn ngay trong chu kỳ dự trữ -> chỉ tính phần bán kịp trước khi hết hạn
      // Nếu soNgayConLai === 0 (hết hạn cuối hôm nay), cho phép cửa sổ bán nốt 1 ngày hôm nay
      const cuaSoBanConLai = Math.max(0, Math.max(1, lo.soNgayConLai) - ngayDaTieuThu);
      const banKip = v > 0 ? Math.min(lo.soLuongTon, v * cuaSoBanConLai) : 0;
      const ruiRo = Math.max(0, lo.soLuongTon - banKip);

      tonKhaDungBanKip += banKip;
      soLuongRuiRoHetHan += ruiRo;
      if (v > 0 && banKip > 0) {
        ngayDaTieuThu += banKip / v;
      }
    }
  }

  const vongDoiHsdNgay =
    danhSachVongDoi.length > 0 ? Math.max(...danhSachVongDoi) : null;

  return {
    tonHopLe: Number(tonHopLe.toFixed(3)),
    tonKhaDungBanKip: Number(tonKhaDungBanKip.toFixed(3)),
    soLuongRuiRoHetHan: Number(soLuongRuiRoHetHan.toFixed(3)),
    soLuongCanDateThucTe: Number(soLuongCanDateThucTe.toFixed(3)),
    hsdGanNhat,
    soNgayConLaiHsdGanNhat,
    vongDoiHsdNgay,
  };
}

export function sinhLyDoDeXuatMau(params: {
  tocDoBanNgay: number;
  tocDoBan7Ngay: number;
  tonHienTai: number;
  tonKhaDungBanKip: number;
  soLuongRuiRoHetHan: number;
  tonToiThieu: number;
  dangDatChuaNhan: number;
  soLuongCanDate: number;
  soNgayTonConLai: number | null;
  soNgayDuTru: number;
  soNgayDuTruHieuLuc: number;
  vongDoiHsdNgay: number | null;
  donViCoSo: string;
  uomDeXuat: string;
  heSoQuyDoiUom: number;
  soLuongUomDeXuat: number;
  soLuongCoSoTuongUng: number;
}): string {
  const {
    tocDoBanNgay,
    tocDoBan7Ngay,
    tonHienTai,
    tonKhaDungBanKip,
    soLuongRuiRoHetHan,
    tonToiThieu,
    dangDatChuaNhan,
    soLuongCanDate,
    soNgayTonConLai,
    soNgayDuTru,
    soNgayDuTruHieuLuc,
    vongDoiHsdNgay,
    donViCoSo,
    uomDeXuat,
    heSoQuyDoiUom,
    soLuongUomDeXuat,
    soLuongCoSoTuongUng,
  } = params;

  const phanUom =
    heSoQuyDoiUom > 1
      ? `${soLuongUomDeXuat} ${uomDeXuat} (${soLuongCoSoTuongUng} ${donViCoSo})`
      : `${soLuongUomDeXuat} ${donViCoSo}`;

  const cau: string[] = [];

  if (tocDoBanNgay > 0) {
    const ngayCon =
      soNgayTonConLai !== null && soNgayTonConLai < 1
        ? 'dưới 1 ngày'
        : `~${dinhDangSoVn(soNgayTonConLai ?? 0, 1)} ngày`;
    const ghiChuTang =
      tocDoBan7Ngay > tocDoBanNgay * 1.15
        ? ` (đang tăng lên ${dinhDangSoVn(tocDoBan7Ngay, 1)}/ngày)`
        : '';
    const ghiChuTonThuc =
      soLuongRuiRoHetHan > 0
        ? `tồn bán kịp ${dinhDangSoVn(tonKhaDungBanKip, 1)}/${dinhDangSoVn(tonHienTai, 1)} ${donViCoSo}`
        : `tồn ${dinhDangSoVn(tonHienTai, 2)} ${donViCoSo}`;
    cau.push(
      `Bán TB ${dinhDangSoVn(tocDoBanNgay, 1)} ${donViCoSo}/ngày${ghiChuTang}, ${ghiChuTonThuc} chỉ đủ ${ngayCon}.`,
    );
    const ngayDuSauNhap = Math.max(
      1,
      Math.round((tonKhaDungBanKip + dangDatChuaNhan + soLuongCoSoTuongUng) / tocDoBanNgay),
    );
    cau.push(`Đề xuất nhập ${phanUom} đủ bán ~${Math.max(soNgayDuTruHieuLuc, ngayDuSauNhap)} ngày.`);
  } else {
    cau.push(
      `Tồn khả dụng ${dinhDangSoVn(tonKhaDungBanKip, 2)} ${donViCoSo} đã chạm/dưới định mức tối thiểu (${dinhDangSoVn(tonToiThieu, 2)} ${donViCoSo}).`,
    );
    cau.push(`Đề xuất nhập ${phanUom} theo quy cách nhập hàng.`);
  }

  if (soLuongRuiRoHetHan > 0) {
    cau.push(
      `Có ~${dinhDangSoVn(soLuongRuiRoHetHan, 1)} ${donViCoSo} nguy cơ hết hạn không kịp bán cần xả FEFO và nhập bù.`,
    );
  } else if (soLuongCanDate > 0) {
    cau.push(`Lưu ý: đang có ${dinhDangSoVn(soLuongCanDate, 2)} ${donViCoSo} cận hạn cần ưu tiên xả.`);
  }

  if (vongDoiHsdNgay !== null && soNgayDuTruHieuLuc < soNgayDuTru) {
    cau.push(
      `Hàng hạn ngắn (~${vongDoiHsdNgay} ngày) nên giới hạn dự trữ còn ${soNgayDuTruHieuLuc} ngày để tránh hủy.`,
    );
  }

  if (dangDatChuaNhan > 0) {
    cau.push(`Đã trừ ${dinhDangSoVn(dangDatChuaNhan, 2)} ${donViCoSo} đang chờ về từ PO.`);
  }

  return cau.join(' ');
}

/**
 * Deterministic Engine tính đề xuất nhập hàng theo:
 * - Tốc độ bán (14 ngày & xu hướng 7 ngày)
 * - Mô phỏng tiêu thụ FEFO từng lô (loại lô quá hạn UTC+7, trừ lượng rủi ro hết hạn không kịp bán)
 * - Giới hạn chu kỳ dự trữ & UOM nhập cho hàng hạn ngắn (shelf-life cap)
 * - Hàng đang chờ về từ PO (chống đặt trùng)
 * - Quy tròn lên theo UOM nhập chuẩn
 */
export function tinhDeXuatNhapChoSanPham(
  input: DauVaoTinhDeXuatSanPham,
): DeXuatDatHangItem | null {
  const soNgayDuTru = Math.max(1, Math.round(input.soNgayDuTru ?? 7));
  const tonToiThieu = Math.max(0, Number(input.tonToiThieu || 0));
  const dangDatChuaNhan = Math.max(0, Number(input.dangDatChuaNhan || 0));
  const thoiGianGiaoNgay = Math.max(0, Number(input.thoiGianGiaoNgay || 0));

  const tocDoBanNgay = Number((Math.max(0, input.tongBan14Ngay) / 14).toFixed(3));
  const tocDoBan7Ngay = Number((Math.max(0, input.tongBan7Ngay) / 7).toFixed(3));

  const xuHuongBan: 'TANG' | 'GIAM' | 'ON_DINH' =
    tocDoBanNgay > 0 && tocDoBan7Ngay > tocDoBanNgay * 1.15
      ? 'TANG'
      : tocDoBanNgay > 0 && tocDoBan7Ngay < tocDoBanNgay * 0.85
        ? 'GIAM'
        : 'ON_DINH';

  // Bước 1: Ước tính vòng đời HSD (nếu có dữ liệu lô) để giới hạn chu kỳ dự trữ cho hàng hạn ngắn
  let vongDoiHsdNgay: number | null = null;
  if (input.loHangList && input.loHangList.length > 0) {
    const phanTichSoBo = phanTichLoHangFefo({
      loHangList: input.loHangList,
      tocDoBanNgay,
      tongNgayCanPhu: soNgayDuTru + thoiGianGiaoNgay,
      ngayThamChieu: input.ngayThamChieu,
    });
    vongDoiHsdNgay = phanTichSoBo.vongDoiHsdNgay;
  }

  // Nếu là hàng hạn ngắn (vongDoiHsdNgay < soNgayDuTru), giới hạn dự trữ còn 80% vòng đời HSD (tối thiểu 1 ngày)
  const soNgayDuTruHieuLuc =
    vongDoiHsdNgay !== null && vongDoiHsdNgay > 0 && vongDoiHsdNgay < soNgayDuTru
      ? Math.min(soNgayDuTru, Math.max(1, Math.floor(vongDoiHsdNgay * 0.8)))
      : soNgayDuTru;

  const tongNgayCanPhu = soNgayDuTruHieuLuc + thoiGianGiaoNgay;

  // Bước 2: Phân tích FEFO từng lô trên đúng chu kỳ tongNgayCanPhu
  let tonHienTai = Math.max(0, Number(input.tonHienTai || 0));
  let tonKhaDungBanKip = tonHienTai;
  let soLuongRuiRoHetHan = 0;
  let soLuongCanDate = Math.max(0, Number(input.soLuongCanDate || 0));
  let hsdGanNhat: string | null = null;
  let soNgayConLaiHsdGanNhat: number | null = null;

  if (input.loHangList && input.loHangList.length > 0) {
    const fefo = phanTichLoHangFefo({
      loHangList: input.loHangList,
      tocDoBanNgay,
      tongNgayCanPhu,
      ngayThamChieu: input.ngayThamChieu,
    });
    tonHienTai = fefo.tonHopLe;
    tonKhaDungBanKip = fefo.tonKhaDungBanKip;
    soLuongRuiRoHetHan = fefo.soLuongRuiRoHetHan;
    soLuongCanDate = fefo.soLuongCanDateThucTe;
    hsdGanNhat = fefo.hsdGanNhat;
    soNgayConLaiHsdGanNhat = fefo.soNgayConLaiHsdGanNhat;
    vongDoiHsdNgay = fefo.vongDoiHsdNgay;
  }

  // Số ngày tồn còn lại tính trên lượng tồn thực sự bán kịp trước HSD
  const soNgayTonConLai =
    tocDoBanNgay > 0 ? Number((tonKhaDungBanKip / tocDoBanNgay).toFixed(1)) : null;

  // Bước 3: Tính nhu cầu cơ sở = max(tonToiThieu, ceil(tocDoBanNgay * tongNgayCanPhu)) - tonKhaDungBanKip - dangDatChuaNhan
  const nhuCauMucTieu = Math.max(
    tonToiThieu,
    Math.ceil(tocDoBanNgay * tongNgayCanPhu),
  );
  const nhuCauCoSo = Math.max(0, nhuCauMucTieu - tonKhaDungBanKip - dangDatChuaNhan);

  if (nhuCauCoSo <= 0) {
    return null;
  }

  // Bước 4: Chọn UOM nhập chuẩn (với hàng hạn ngắn, tránh chọn Thùng lớn vượt quá sức bán cả vòng đời HSD)
  const sucTieuThuToiDaTheoHsd =
    vongDoiHsdNgay !== null && soNgayDuTruHieuLuc < soNgayDuTru && tocDoBanNgay > 0
      ? Math.max(1, Math.floor(tocDoBanNgay * vongDoiHsdNgay))
      : null;

  const uomMacDinh = chonUomNhapMacDinh(
    input.danhSachUom,
    input.donViCoSo,
    sucTieuThuToiDaTheoHsd,
  );
  const heSoQuyDoiUom = Math.max(1, Number(uomMacDinh.heSoQuyDoi || 1));
  const soLuongUomDeXuat = Math.max(1, Math.ceil(nhuCauCoSo / heSoQuyDoiUom));
  const soLuongCoSoTuongUng = Number((soLuongUomDeXuat * heSoQuyDoiUom).toFixed(3));

  // Bước 5: Phân loại mức độ ưu tiên
  let mucDoUuTien: MucDoUuTienDeXuat = 'NEN_NHAP';
  if (
    tonKhaDungBanKip <= 0 ||
    (soNgayTonConLai !== null && soNgayTonConLai <= 2) ||
    (tonToiThieu > 0 && tonKhaDungBanKip < tonToiThieu * 0.5)
  ) {
    mucDoUuTien = 'KHAN_CAP';
  } else if (soLuongCanDate > 0 && tonKhaDungBanKip > tonToiThieu && soLuongRuiRoHetHan <= 0) {
    mucDoUuTien = 'THEO_DOI';
  }

  const lyDoDeXuat = sinhLyDoDeXuatMau({
    tocDoBanNgay,
    tocDoBan7Ngay,
    tonHienTai,
    tonKhaDungBanKip,
    soLuongRuiRoHetHan,
    tonToiThieu,
    dangDatChuaNhan,
    soLuongCanDate,
    soNgayTonConLai,
    soNgayDuTru,
    soNgayDuTruHieuLuc,
    vongDoiHsdNgay,
    donViCoSo: input.donViCoSo,
    uomDeXuat: uomMacDinh.tenDv,
    heSoQuyDoiUom,
    soLuongUomDeXuat,
    soLuongCoSoTuongUng,
  });

  return {
    hangHoaId: input.hangHoaId,
    maHang: input.maHang,
    tenHang: input.tenHang,
    hinhAnh: input.hinhAnh ?? null,
    hinhAnhMacDinhNhom: input.hinhAnhMacDinhNhom ?? null,
    maNhom: input.maNhom ?? null,
    tenNhom: input.tenNhom ?? null,
    donViCoSo: input.donViCoSo,
    tonHienTai,
    tonKhaDungBanKip,
    soLuongRuiRoHetHan,
    hsdGanNhat,
    soNgayConLaiHsdGanNhat,
    vongDoiHsdNgay,
    soNgayDuTruHieuLuc,
    tonToiThieu,
    dangDatChuaNhan,
    soLuongCanDate,
    tocDoBanNgay,
    tocDoBan7Ngay,
    xuHuongBan,
    soNgayTonConLai,
    soNgayDuTru,
    slDeXuat: soLuongCoSoTuongUng,
    tieuThuTrungBinhNgay: tocDoBanNgay,
    thoiGianGiaoNgay: Number(thoiGianGiaoNgay.toFixed(2)),
    donGiaUocTinh: Number(input.donGiaUocTinh || 0),
    uomDeXuatId: uomMacDinh.id || undefined,
    uomDeXuat: uomMacDinh.tenDv,
    heSoQuyDoiUom,
    soLuongUomDeXuat,
    soLuongCoSoTuongUng,
    danhSachUom: input.danhSachUom,
    mucDoUuTien,
    lyDoDeXuat,
    nguonDeXuat: 'CONG_THUC_NOI_BO',
  };
}
