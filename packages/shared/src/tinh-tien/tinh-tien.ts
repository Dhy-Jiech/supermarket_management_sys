/**
 * @file tinh-tien.ts
 * @description Bộ quy tắc tính tiền, làm tròn và phân bổ chiết khấu
 * Căn cứ: docs/SRS.md mục 6.8 (Quy tắc tính tiền và làm tròn) & D15, D16
 *
 * QUY ƯỚC BẮT BUỘC:
 * - Tiền tệ: Số nguyên đồng (BigInt hoặc number nguyên an toàn), cấm dùng float/double.
 * - Làm tròn nửa lên đến 1 đồng tại từng dòng hàng.
 */

export interface KhuyenMaiApDung {
  id: string;
  loai: 'GIAM_PHAN_TRAM' | 'GIAM_SO_TIEN' | 'HA_GIA';
  mucGiam: number; // Tỷ lệ % (1-100) hoặc số tiền VND
  mucGiamToiDa?: number; // Trần giảm tối đa VND
  apDungTheoLo?: boolean;
  loHangId?: string;
}

export interface GiamGiaTayInput {
  dongId?: string;
  loai: 'PHAN_TRAM' | 'SO_TIEN';
  giaTri: number;
  lyDo: string;
}

export interface DongHangInput {
  dongId: string;
  hangHoaId: string;
  tenHang: string;
  donViId: string;
  soLuong: number; // Hỗ trợ thập phân cho hàng cân ký
  giaBan: number; // Đơn giá niêm yết (nguyên VND)
  giaVonBinhQuan?: number; // Giá vốn để kiểm tra không bán dưới giá vốn
  khuyenMaiList?: KhuyenMaiApDung[];
  giamTay?: GiamGiaTayInput;
  choPhepDuoiGiaVon?: boolean; // Cờ quản lý duyệt xả hàng cận date (D14)
}

export interface DongHangKetQua {
  dongId: string;
  hangHoaId: string;
  soLuong: number;
  donGia: number;
  thanhTienGoc: number;
  tienGiamKhuyenMai: number;
  khuyenMaiDuocChon?: KhuyenMaiApDung;
  tienGiamTay: number;
  thanhTienSauGiamDong: number;
  tienPhanBoHoaDon: number; // Giảm theo HĐ + Giảm tay HĐ phân bổ xuống
  tienPhanBoVoucher: number; // Voucher phân bổ xuống
  thanhTienThucTe: number; // Thành tiền cuối cùng sau mọi phân bổ
  giaBanHieuDung: number; // Đơn giá thực tế bình quân sau giảm dòng
}

export interface VoucherInput {
  mucVoucherId: string;
  soTienGiam: number;
}

export interface TinhTienHoaDonInput {
  dongHangList: DongHangInput[];
  khuyenMaiHoaDon?: {
    mucGiamPhanTram?: number;
    mucGiamSoTien?: number;
    mucGiamToiDa?: number;
  };
  giamTayHoaDon?: GiamGiaTayInput;
  voucher?: VoucherInput;
}

export interface TinhTienHoaDonKetQua {
  dongHangList: DongHangKetQua[];
  tongThanhTienGoc: number;
  tongGiamKhuyenMaiDong: number;
  tongGiamTayDong: number;
  tongGiamHoaDon: number;
  tongGiamTayHoaDon: number;
  tienGiamVoucher: number;
  tongTienGiam: number;
  soTienPhaiTra: number;
}

/**
 * Hàm làm tròn nửa lên đến 1 đồng
 * Ví dụ: 10.5 -> 11, 10.4 -> 10, -10.5 -> -10
 */
export function lamTronNuaLen(so: number): number {
  return Math.round(so);
}

/**
 * Tính toán số tiền giảm khuyến mãi dòng tốt nhất cho khách
 */
export function tinhKhuyenMaiDongTotNhat(
  thanhTienGoc: number,
  giaBan: number,
  soLuong: number,
  kmList?: KhuyenMaiApDung[]
): { tienGiam: number; kmChon?: KhuyenMaiApDung } {
  if (!kmList || kmList.length === 0) {
    return { tienGiam: 0 };
  }

  let tienGiamMax = 0;
  let kmDuocChon: KhuyenMaiApDung | undefined = undefined;

  for (const km of kmList) {
    let giam = 0;
    if (km.loai === 'GIAM_PHAN_TRAM') {
      giam = lamTronNuaLen((thanhTienGoc * km.mucGiam) / 100);
    } else if (km.loai === 'GIAM_SO_TIEN') {
      giam = lamTronNuaLen(km.mucGiam * soLuong);
    } else if (km.loai === 'HA_GIA') {
      const giaSauHa = km.mucGiam;
      if (giaSauHa < giaBan) {
        giam = lamTronNuaLen((giaBan - giaSauHa) * soLuong);
      }
    }

    if (km.mucGiamToiDa && km.mucGiamToiDa > 0) {
      giam = Math.min(giam, km.mucGiamToiDa);
    }

    // Không giảm quá thành tiền gốc
    giam = Math.min(giam, thanhTienGoc);

    if (giam > tienGiamMax) {
      tienGiamMax = giam;
      kmDuocChon = km;
    }
  }

  return { tienGiam: tienGiamMax, kmChon: kmDuocChon };
}

/**
 * Tính toán toàn bộ hóa đơn bán hàng theo đúng thứ tự ưu tiên SRS mục 6.8
 */
export function tinhTienHoaDon(input: TinhTienHoaDonInput): TinhTienHoaDonKetQua {
  if (!input.dongHangList || input.dongHangList.length === 0) {
    throw new Error('DU_LIEU_KHONG_HOP_LE: Danh sách dòng hàng không được rỗng');
  }

  let tongThanhTienGoc = 0;
  let tongGiamKhuyenMaiDong = 0;
  let tongGiamTayDong = 0;

  const dongKetQuaTam: DongHangKetQua[] = [];

  // Bước 1 & 2 & Giảm tay dòng: Xử lý từng dòng hàng
  for (const dong of input.dongHangList) {
    if (dong.soLuong <= 0) {
      throw new Error(`DU_LIEU_KHONG_HOP_LE: Số lượng dòng ${dong.dongId} phải lớn hơn 0`);
    }
    if (dong.giaBan < 0) {
      throw new Error(`DU_LIEU_KHONG_HOP_LE: Giá bán dòng ${dong.dongId} không được âm`);
    }

    // Bước 1: Giá dòng & thành tiền gốc
    const thanhTienGoc = lamTronNuaLen(dong.soLuong * dong.giaBan);
    tongThanhTienGoc += thanhTienGoc;

    // Bước 2: Khuyến mãi dòng tốt nhất
    const { tienGiam: tienGiamKM, kmChon } = tinhKhuyenMaiDongTotNhat(
      thanhTienGoc,
      dong.giaBan,
      dong.soLuong,
      dong.khuyenMaiList
    );
    tongGiamKhuyenMaiDong += tienGiamKM;

    // Giảm giá tay tại dòng
    let tienGiamTay = 0;
    if (dong.giamTay) {
      if (dong.giamTay.loai === 'PHAN_TRAM') {
        const conLaiSauKM = thanhTienGoc - tienGiamKM;
        tienGiamTay = lamTronNuaLen((conLaiSauKM * dong.giamTay.giaTri) / 100);
      } else {
        tienGiamTay = lamTronNuaLen(dong.giamTay.giaTri);
      }
      // Không giảm vượt phần còn lại
      tienGiamTay = Math.min(tienGiamTay, thanhTienGoc - tienGiamKM);
    }
    tongGiamTayDong += tienGiamTay;

    const thanhTienSauGiamDong = thanhTienGoc - tienGiamKM - tienGiamTay;
    const giaBanHieuDung = dong.soLuong > 0 ? thanhTienSauGiamDong / dong.soLuong : 0;

    // Bước 7: Kiểm tra không bán dưới giá vốn (nếu có giá vốn và không được miễn trừ)
    if (
      dong.giaVonBinhQuan !== undefined &&
      dong.giaVonBinhQuan > 0 &&
      !dong.choPhepDuoiGiaVon
    ) {
      if (giaBanHieuDung < dong.giaVonBinhQuan) {
        throw new Error(
          `DUOI_GIA_VON: Dòng sản phẩm ${dong.tenHang} có giá bán sau giảm (${lamTronNuaLen(
            giaBanHieuDung
          )}đ) thấp hơn giá vốn (${lamTronNuaLen(dong.giaVonBinhQuan)}đ)`
        );
      }
    }

    dongKetQuaTam.push({
      dongId: dong.dongId,
      hangHoaId: dong.hangHoaId,
      soLuong: dong.soLuong,
      donGia: dong.giaBan,
      thanhTienGoc,
      tienGiamKhuyenMai: tienGiamKM,
      khuyenMaiDuocChon: kmChon,
      tienGiamTay,
      thanhTienSauGiamDong,
      tienPhanBoHoaDon: 0,
      tienPhanBoVoucher: 0,
      thanhTienThucTe: thanhTienSauGiamDong,
      giaBanHieuDung
    });
  }

  // Bước 4: Giảm theo hóa đơn
  const tongSauGiamDong = tongThanhTienGoc - tongGiamKhuyenMaiDong - tongGiamTayDong;
  let tongGiamHoaDon = 0;

  if (input.khuyenMaiHoaDon && tongSauGiamDong > 0) {
    if (input.khuyenMaiHoaDon.mucGiamPhanTram) {
      tongGiamHoaDon = lamTronNuaLen(
        (tongSauGiamDong * input.khuyenMaiHoaDon.mucGiamPhanTram) / 100
      );
    } else if (input.khuyenMaiHoaDon.mucGiamSoTien) {
      tongGiamHoaDon = input.khuyenMaiHoaDon.mucGiamSoTien;
    }

    if (
      input.khuyenMaiHoaDon.mucGiamToiDa &&
      input.khuyenMaiHoaDon.mucGiamToiDa > 0
    ) {
      tongGiamHoaDon = Math.min(tongGiamHoaDon, input.khuyenMaiHoaDon.mucGiamToiDa);
    }

    tongGiamHoaDon = Math.min(tongGiamHoaDon, tongSauGiamDong);
  }

  // Giảm giá tay theo hóa đơn
  let tongGiamTayHoaDon = 0;
  const conLaiSauGiamHD = tongSauGiamDong - tongGiamHoaDon;
  if (input.giamTayHoaDon && conLaiSauGiamHD > 0) {
    if (input.giamTayHoaDon.loai === 'PHAN_TRAM') {
      tongGiamTayHoaDon = lamTronNuaLen((conLaiSauGiamHD * input.giamTayHoaDon.giaTri) / 100);
    } else {
      tongGiamTayHoaDon = input.giamTayHoaDon.giaTri;
    }
    tongGiamTayHoaDon = Math.min(tongGiamTayHoaDon, conLaiSauGiamHD);
  }

  // Bước 5: Voucher đổi điểm (áp dụng cuối cùng, không quá số tiền còn phải trả)
  const tongSauGiamTayHD = conLaiSauGiamHD - tongGiamTayHoaDon;
  let tienGiamVoucher = 0;
  if (input.voucher && tongSauGiamTayHD > 0) {
    tienGiamVoucher = Math.min(input.voucher.soTienGiam, tongSauGiamTayHD);
  }

  // Bước 6: Số tiền thực tế phải trả
  const tongTienGiam =
    tongGiamKhuyenMaiDong +
    tongGiamTayDong +
    tongGiamHoaDon +
    tongGiamTayHoaDon +
    tienGiamVoucher;

  const soTienPhaiTra = Math.max(0, tongThanhTienGoc - tongTienGiam);

  // Bước 8: Phân bổ giảm giá hóa đơn & voucher xuống từng dòng hàng (phục vụ đổi trả)
  const tongGiamPhanBo = tongGiamHoaDon + tongGiamTayHoaDon;
  if (tongSauGiamDong > 0) {
    phanBoGiamGiaXuongDong(dongKetQuaTam, tongGiamPhanBo, tienGiamVoucher, tongSauGiamDong);
  }

  return {
    dongHangList: dongKetQuaTam,
    tongThanhTienGoc,
    tongGiamKhuyenMaiDong,
    tongGiamTayDong,
    tongGiamHoaDon,
    tongGiamTayHoaDon,
    tienGiamVoucher,
    tongTienGiam,
    soTienPhaiTra
  };
}

/**
 * Phân bổ giảm giá hóa đơn và voucher xuống từng dòng tỷ lệ theo thanhTienSauGiamDong
 * Phần dư làm tròn được cộng dồn vào dòng có giá trị lớn nhất.
 */
function phanBoGiamGiaXuongDong(
  danhSachDong: DongHangKetQua[],
  tongGiamHD: number,
  tongVoucher: number,
  tongSauGiamDong: number
): void {
  let daPhanBoHD = 0;
  let daPhanBoVoucher = 0;

  // Tìm dòng có thành tiền lớn nhất để bù sai số làm tròn
  let indexMax = 0;
  let maxThanhTien = -1;

  for (let i = 0; i < danhSachDong.length; i++) {
    const dong = danhSachDong[i];
    if (dong.thanhTienSauGiamDong > maxThanhTien) {
      maxThanhTien = dong.thanhTienSauGiamDong;
      indexMax = i;
    }

    const tyLe = dong.thanhTienSauGiamDong / tongSauGiamDong;
    const giamHD = lamTronNuaLen(tongGiamHD * tyLe);
    const voucher = lamTronNuaLen(tongVoucher * tyLe);

    dong.tienPhanBoHoaDon = giamHD;
    dong.tienPhanBoVoucher = voucher;
    daPhanBoHD += giamHD;
    daPhanBoVoucher += voucher;
  }

  // Điều chỉnh phần dư làm tròn vào dòng lớn nhất
  const chenhLechHD = tongGiamHD - daPhanBoHD;
  const chenhLechVoucher = tongVoucher - daPhanBoVoucher;

  if (danhSachDong[indexMax]) {
    danhSachDong[indexMax].tienPhanBoHoaDon += chenhLechHD;
    danhSachDong[indexMax].tienPhanBoVoucher += chenhLechVoucher;
  }

  // Cập nhật thành tiền thực tế từng dòng
  for (const dong of danhSachDong) {
    dong.thanhTienThucTe = Math.max(
      0,
      dong.thanhTienSauGiamDong - dong.tienPhanBoHoaDon - dong.tienPhanBoVoucher
    );
  }
}
