import { beforeEach, describe, expect, it } from 'vitest';
import type { SanPhamStorefront } from '@sieuthi/shared';
import { dinhDangTienVnd, taoUuidV7 } from '../src/models/dinhDang';
import {
  tinhSoLuongToiDaChoDonVi,
  useGioHangWebStore,
} from '../src/viewmodels/useGioHangWebStore';

const sanPhamMau: SanPhamStorefront = {
  id: 'sp-sua-1',
  maHang: 'SUA-001',
  tenHang: 'Sữa tươi tiệt trùng Vinamilk 180ml',
  nhomHangId: 'nhom-1',
  maNhom: 'DOUONG',
  tenNhom: 'Nước giải khát & Sữa',
  hinhAnh: null,
  hinhAnhMacDinhNhom: null,
  loaiHang: 'THUONG',
  donViCoSo: 'Hộp',
  tonKhaDungCoSo: 10,
  trangThaiTon: 'CON_HANG',
  hanSuDungGanNhat: '2027-06-01T00:00:00.000Z',
  soNgayConHanGanNhat: 180,
  coKhuyenMai: false,
  nhanKhuyenMai: null,
  giaHienThiThapNhat: 8000,
  donViList: [
    {
      id: 'dv-hop',
      maDv: 'HOP',
      tenDv: 'Hộp',
      heSoQuyDoi: 1,
      laCoSo: true,
      giaBanGoc: 8000,
      giaSauKhuyenMai: 8000,
      tienGiamMoiDonVi: 0,
      phanTramGiam: 0,
      tenKhuyenMai: null,
      khuyenMaiId: null,
      loaiDieuKienKhuyenMai: null,
      giaTriDonToiThieuKhuyenMai: 0,
      soLuongKhaDungQuyDoi: 10,
      conHang: true,
    },
    {
      id: 'dv-loc',
      maDv: 'LOC4',
      tenDv: 'Lốc 4',
      heSoQuyDoi: 4,
      laCoSo: false,
      giaBanGoc: 31000,
      giaSauKhuyenMai: 31000,
      tienGiamMoiDonVi: 0,
      phanTramGiam: 0,
      tenKhuyenMai: null,
      khuyenMaiId: null,
      loaiDieuKienKhuyenMai: null,
      giaTriDonToiThieuKhuyenMai: 0,
      soLuongKhaDungQuyDoi: 2,
      conHang: true,
    },
  ],
};

describe('KeyMart Storefront Web — Giỏ hàng đa UOM & Định dạng', () => {
  beforeEach(() => {
    useGioHangWebStore.getState().xoaSachGioHang();
  });

  it('định dạng tiền nguyên đồng VND và sinh UUID v7 hợp lệ', () => {
    expect(dinhDangTienVnd(26000)).toBe('26.000 đ');
    expect(dinhDangTienVnd(0)).toBe('0 đ');
    const idKey = taoUuidV7();
    expect(idKey).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('chặn khách thêm vượt tổng tồn cơ sở khi kết hợp nhiều đơn vị tính (Lốc + Hộp)', () => {
    const store = useGioHangWebStore.getState();
    const dvHop = sanPhamMau.donViList[0];
    const dvLoc = sanPhamMau.donViList[1];

    // Tồn kho = 10 hộp. Thêm 2 Lốc (2 * 4 = 8 hộp) -> thành công
    const kq1 = store.themVaoGio(sanPhamMau, dvLoc, 2);
    expect(kq1.thanhCong).toBe(true);

    // Lượng Hộp tối đa còn thêm được chỉ là 10 - 8 = 2 Hộp
    const toiDaHopConLai = tinhSoLuongToiDaChoDonVi({
      danhSachGio: useGioHangWebStore.getState().dongGioHang,
      hangHoaId: sanPhamMau.id,
      donViId: dvHop.id,
      heSoQuyDoi: dvHop.heSoQuyDoi,
      tonKhaDungCoSo: sanPhamMau.tonKhaDungCoSo,
      loaiHang: sanPhamMau.loaiHang,
    });
    expect(toiDaHopConLai).toBe(2);

    // Cố thêm 5 Hộp -> tự động giới hạn tối đa ở 2 Hộp (tổng = 8 + 2 = 10 Hộp)
    const kq2 = useGioHangWebStore.getState().themVaoGio(sanPhamMau, dvHop, 5);
    expect(kq2.thanhCong).toBe(true);
    const dongHop = useGioHangWebStore
      .getState()
      .dongGioHang.find((d) => d.donViId === 'dv-hop');
    expect(dongHop?.soLuong).toBe(2);

    // Đã chạm trần 10/10 hộp -> thêm tiếp 1 Hộp hoặc 1 Lốc đều bị chặn
    const kq3 = useGioHangWebStore.getState().themVaoGio(sanPhamMau, dvHop, 1);
    expect(kq3.thanhCong).toBe(false);
    const kq4 = useGioHangWebStore.getState().themVaoGio(sanPhamMau, dvLoc, 1);
    expect(kq4.thanhCong).toBe(false);
  });
});

