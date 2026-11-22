import { beforeEach, describe, expect, it, vi } from 'vitest';
import { layNhanTrangThai } from '@sieuthi/shared';
import { httpClient, layBaseUrlApi } from '../src/models/services/apiClient';
import { quanTriApi } from '../src/models/services/quanTriApi';
import {
  coQuyen,
  dinhDangNgayVn,
  dinhDangSoLuong,
  dinhDangTienVnd,
} from '../src/models/utils/dinhDang';
import { layMucMenuMacDinh } from '../src/views/KhungQuanTriView';

describe('Frontend Quản trị — Helpers, Phân quyền & API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Định dạng tiền tệ số nguyên đồng, số lượng 3 thập phân và ngày giờ Việt Nam', () => {
    expect(dinhDangTienVnd(1250000)).toBe('1.250.000 đ');
    expect(dinhDangTienVnd(0)).toBe('0 đ');
    expect(dinhDangSoLuong(1.25)).toBe('1,25');
    expect(dinhDangNgayVn('2026-11-13T00:00:00.000Z')).toBe('13/11/2026');
    expect(layBaseUrlApi()).toBe('/api/v1');
  });

  it('2. Kiểm tra phân quyền RBAC theo mã quyền (@Quyen) và vai trò QUAN_LY', () => {
    expect(coQuyen(null, 'kho.xem')).toBe(false);

    const thuKho = {
      id: 'tk-1',
      maTk: 'TK01',
      hoTen: 'Nhân viên kho',
      tenDangNhap: 'thukho',
      vaiTroMa: 'THU_KHO',
      chiNhanhId: 'cn-1',
      quyen: ['kho.xem', 'mua_hang.xem'],
    };
    expect(coQuyen(thuKho, 'kho.xem')).toBe(true);
    expect(coQuyen(thuKho, 'tai_khoan.xem')).toBe(false);

    const quanLy = { ...thuKho, vaiTroMa: 'QUAN_LY', quyen: [] };
    expect(coQuyen(quanLy, 'cau_hinh.xem')).toBe(true);
  });

  it('3. Gọi đúng endpoint backend khi cập nhật mức cảnh báo lô hàng (D11) và duyệt điều chỉnh (CQ-05)', async () => {
    const patchSpy = vi.spyOn(httpClient, 'patch').mockResolvedValue({ data: { ok: true } });
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValue({ data: { ok: true } });

    await quanTriApi.capNhatMucCanhBaoLo('lo-123', 30, 7);
    expect(patchSpy).toHaveBeenCalledWith('/lo-hang/lo-123/muc-canh-bao', {
      mucCanhBao1: 30,
      mucCanhBao2: 7,
    });

    await quanTriApi.duyetPhieuDieuChinh('pdc-1', true);
    expect(postSpy).toHaveBeenCalledWith('/phieu-dieu-chinh/pdc-1/duyet', {});

    await quanTriApi.duyetPhieuDieuChinh('pdc-2', false, 'Sai số liệu');
    expect(postSpy).toHaveBeenCalledWith('/phieu-dieu-chinh/pdc-2/khong-duyet', {
      lyDoTuChoi: 'Sai số liệu',
    });
  });

  it('4. Chuẩn hóa dữ liệu snake_case từ /tai-khoan, đổi mật khẩu cá nhân và hiển thị nhãn tiếng Việt có dấu', async () => {
    expect(layNhanTrangThai('HOAT_DONG').nhan).toBe('Đang hoạt động');
    expect(layNhanTrangThai('CHO_DUYET').nhan).toBe('Chờ duyệt');
    expect(layNhanTrangThai('QUAN_LY').nhan).toBe('Quản lý');

    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValue({
      data: [
        {
          id: 'tk-80',
          ma_tk: 'NV080',
          ho_ten: 'Nguyễn Thị Lan',
          ten_dang_nhap: 'thungan80',
          so_dien_thoai: '0909123456',
          trang_thai: 'HOAT_DONG',
          tao_luc: '2026-11-12T10:00:00.000Z',
          vai_tro: { id: 'vt-2', ma: 'THU_NGAN', ten: 'Thu ngân' },
        },
      ],
    });
    const ds = await quanTriApi.layTaiKhoan();
    expect(getSpy).toHaveBeenCalledWith('/tai-khoan');
    expect(ds[0]).toMatchObject({
      id: 'tk-80',
      maTk: 'NV080',
      hoTen: 'Nguyễn Thị Lan',
      tenDangNhap: 'thungan80',
      soDienThoai: '0909123456',
      vaiTroMa: 'THU_NGAN',
      vaiTroTen: 'Thu ngân',
      trangThai: 'HOAT_DONG',
    });

    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValue({ data: { ok: true } });
    await quanTriApi.doiMatKhauCaNhan('123456', '654321');
    expect(postSpy).toHaveBeenCalledWith('/auth/doi-mat-khau', {
      matKhauHienTai: '123456',
      matKhauMoi: '654321',
    });
  });

  it('5. RBAC: Kiểm tra phân quyền menu với các mã quyền chuẩn từ seed.ts', () => {
    const nvBanHangKho = {
      id: 'nv-1',
      maTk: 'NV01',
      hoTen: 'Nhân viên bán hàng kho',
      tenDangNhap: 'nvbanhang',
      vaiTroMa: 'NHAN_VIEN',
      chiNhanhId: 'cn-1',
      quyen: [
        'bao_cao.ban_hang_kho',
        'danh_muc.ghi',
        'kho.duyet',
        'kiem_ke.thuc_hien',
        'ca.xac_nhan_chenh_lech',
        'khach_hang.quan_ly',
      ],
    };

    expect(coQuyen(nvBanHangKho, 'bao_cao.ban_hang_kho')).toBe(true);
    expect(coQuyen(nvBanHangKho, 'danh_muc.ghi')).toBe(true);
    expect(coQuyen(nvBanHangKho, 'kho.duyet')).toBe(true);
    expect(coQuyen(nvBanHangKho, 'kiem_ke.thuc_hien')).toBe(true);
    expect(coQuyen(nvBanHangKho, 'ca.xac_nhan_chenh_lech')).toBe(true);
    expect(coQuyen(nvBanHangKho, 'khach_hang.quan_ly')).toBe(true);
    expect(coQuyen(nvBanHangKho, 'tai_khoan.quan_ly')).toBe(false);
  });

  it('6. KhungQuanTriView: layMucMenuMacDinh chọn đúng tab đầu tiên được phép theo quyền, tránh 403 Forbidden khi mount', () => {
    // Trường hợp 1: Quản lý hoặc user có quyền báo cáo -> mặc định 'tong-quan'
    const kiemTraQuanLy = (_q: string) => true;
    expect(layMucMenuMacDinh(kiemTraQuanLy)).toBe('tong-quan');

    // Trường hợp 2: Nhân viên kho chỉ có quyền 'kho.duyet' -> mặc định 'kho-can-date'
    const kiemTraKho = (q: string) => q === 'kho.duyet';
    expect(layMucMenuMacDinh(kiemTraKho)).toBe('kho-can-date');

    // Trường hợp 3: Nhân viên danh mục chỉ có quyền 'danh_muc.ghi' -> mặc định 'danh-muc'
    const kiemTraDanhMuc = (q: string) => q === 'danh_muc.ghi';
    expect(layMucMenuMacDinh(kiemTraDanhMuc)).toBe('danh-muc');

    // Trường hợp 4: Thu ngân chỉ có 'ca.xac_nhan_chenh_lech' -> mặc định 'ca-hoa-don'
    const kiemTraCa = (q: string) => q === 'ca.xac_nhan_chenh_lech';
    expect(layMucMenuMacDinh(kiemTraCa)).toBe('ca-hoa-don');

    // Trường hợp 5: Không có quyền nào -> fallback về 'tong-quan'
    const kiemTraKhongQuyen = (_q: string) => false;
    expect(layMucMenuMacDinh(kiemTraKhongQuyen)).toBe('tong-quan');
  });

  it('7. Báo cáo trực quan: gọi đúng 5 endpoint phân tích & truyền tham số lọc thời gian', async () => {
    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValue({ data: {} });

    await quanTriApi.layBaoCaoBanHangHieuSuat({
      tuNgay: '2026-11-01',
      denNgay: '2026-11-30',
      top: 10,
      tieuChiTop: 'doanhThu',
    });
    expect(getSpy).toHaveBeenCalledWith('/bao-cao/ban-hang-hieu-suat', {
      params: {
        tuNgay: '2026-11-01',
        denNgay: '2026-11-30',
        top: 10,
        tieuChiTop: 'doanhThu',
      },
    });

    await quanTriApi.layBaoCaoNhapHangNcc({
      tuNgay: '2026-11-01',
      denNgay: '2026-11-30',
      soNgayGiaoChuan: 5,
    });
    expect(getSpy).toHaveBeenCalledWith('/bao-cao/nhap-hang-ncc', {
      params: {
        tuNgay: '2026-11-01',
        denNgay: '2026-11-30',
        soNgayGiaoChuan: 5,
      },
    });

    await quanTriApi.layBaoCaoBienDongGiaNhap({
      hangHoaId: 'hh-1',
      donViId: 'dv-1',
    });
    expect(getSpy).toHaveBeenCalledWith('/bao-cao/bien-dong-gia-nhap', {
      params: {
        hangHoaId: 'hh-1',
        donViId: 'dv-1',
      },
    });

    await quanTriApi.layBaoCaoTonKhoKiemKe({
      tuNgay: '2026-11-01',
      denNgay: '2026-11-30',
    });
    expect(getSpy).toHaveBeenCalledWith('/bao-cao/ton-kho-kiem-ke', {
      params: {
        tuNgay: '2026-11-01',
        denNgay: '2026-11-30',
      },
    });

    await quanTriApi.layBaoCaoTaiChinhLaiLo({
      tuNgay: '2026-11-01',
      denNgay: '2026-11-30',
    });
    expect(getSpy).toHaveBeenCalledWith('/bao-cao/tai-chinh-lai-lo', {
      params: {
        tuNgay: '2026-11-01',
        denNgay: '2026-11-30',
      },
    });
  });

  it('8. Quy trình nhập hàng mới: nhãn CHO_NHAP_GIA_NCC, gắn NCC chỉ gửi hangHoaIds và gọi đúng API nhập giá NCC', async () => {
    expect(layNhanTrangThai('CHO_DOI_SOAT').nhan).toBe('Chờ xác nhận thiếu/lỗi');
    expect(layNhanTrangThai('CHO_NHAP_GIA_NCC').nhan).toBe('Chờ nhập giá NCC');

    const putSpy = vi.spyOn(httpClient, 'put').mockResolvedValue({ data: { ok: true } });
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValue({ data: { ok: true } });

    await quanTriApi.ganHangHoaChoNcc('ncc-1', ['hh-1', 'hh-2']);
    expect(putSpy).toHaveBeenCalledWith('/nha-cung-cap/ncc-1/hang-hoa', {
      hangHoaIds: ['hh-1', 'hh-2'],
    });

    await quanTriApi.nhapGiaPhieuNhan('pn-1', {
      chiTietList: [{ chiTietId: 'ct-1', donGia: 20000 }],
      choPhepCapNhatLai: false,
    });
    expect(postSpy).toHaveBeenCalledWith('/phieu-nhan-hang/pn-1/nhap-gia', {
      chiTietList: [{ chiTietId: 'ct-1', donGia: 20000 }],
      choPhepCapNhatLai: false,
    });
  });
});

