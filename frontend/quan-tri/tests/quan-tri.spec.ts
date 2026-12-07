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
import { CAC_MUC_MENU, layMucMenuMacDinh } from '../src/views/KhungQuanTriView';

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

  it('9. Báo cáo Tài chính P&L: nhận đầy đủ bóc tách thất thoát quỹ ca, hao hụt kho & nhãn trạng thái xử lý ca', async () => {
    expect(layNhanTrangThai('CHUA_XU_LY').nhan).toBe('Chưa xử lý');
    expect(layNhanTrangThai('DA_TIM_DU').nhan).toBe('Đã tìm đủ');
    expect(layNhanTrangThai('DA_XAC_NHAN_CHENH_LECH').nhan).toBe('Đã xác nhận chênh lệch');

    vi.spyOn(httpClient, 'get').mockResolvedValueOnce({
      data: {
        tuNgay: '2026-11-01T00:00:00.000Z',
        denNgay: '2026-11-30T23:59:59.999Z',
        tongHop: {
          soHoaDon: 10,
          soPhieuDoiTra: 0,
          doanhThuGop: 1000000,
          tongChietKhauVaVoucher: 50000,
          tongHoanTra: 0,
          doanhThuThuan: 950000,
          giaVonHangBan: 650000,
          loiNhuanGop: 350000,
          loiNhuanTuBanHang: 300000,
          thatThoatQuyKetCa: 20000,
          thatThoatQuyDaXacNhan: 15000,
          thatThoatQuyChoXuLy: 5000,
          soCaThieuQuy: 2,
          tienThuaQuyDoiSoat: 3000,
          soCaThuaQuy: 1,
          chiPhiHuyHang: 10000,
          haoHutKiemKe: 5000,
          tongHaoHutKho: 15000,
          tongThatThoat: 35000,
          loiNhuanRong: 265000,
          bienLoiNhuanGopPhanTram: 35,
          bienLoiNhuanRongPhanTram: 27.89,
          chuThichCongThuc: 'P&L sau thất thoát',
        },
        xuHuongTheoNgay: [],
        danhSachKhoanThatThoat: [
          {
            id: 'ca-1',
            maChungTu: 'CA-001',
            loai: 'THIEU_QUY_CA',
            thoiGian: '2026-11-25T14:00:00.000Z',
            ngay: '2026-11-25',
            nhanSu: 'Thu ngân 01',
            soTien: 15000,
            tinhVaoThatThoat: true,
            trangThai: 'DA_XAC_NHAN_CHENH_LECH',
            lyDo: 'Thối nhầm tiền lẻ',
            dichDieuHuong: 'ca-hoa-don',
          },
        ],
      },
    });

    const kq = await quanTriApi.layBaoCaoTaiChinhLaiLo({
      tuNgay: '2026-11-01',
      denNgay: '2026-11-30',
    });
    expect(kq.tongHop.loiNhuanTuBanHang).toBe(300000);
    expect(kq.tongHop.tongThatThoat).toBe(35000);
    expect(kq.tongHop.loiNhuanRong).toBe(265000);
    expect(kq.danhSachKhoanThatThoat).toHaveLength(1);
    expect(kq.danhSachKhoanThatThoat[0].dichDieuHuong).toBe('ca-hoa-don');
  });

  it('10. Kiểm kê & Điều chỉnh lô FEFO trên Quản trị: chuẩn hóa Trước -> Sau từng lô, chống NaN Decimal và gọi API cân bằng kho', async () => {
    vi.spyOn(httpClient, 'get').mockResolvedValueOnce({
      data: [
        {
          id: 'pdc-fefo-1',
          ma_phieu: 'PDC-FEFO-001',
          phieu_kiem_ke: { id: 'pkk-1', ma_phieu: 'PKK-001' },
          ly_do: 'Khách lấy lô date mới (lệch lô FEFO)',
          gia_tri_truoc: 200000,
          gia_tri_sau: 194000,
          trang_thai: 'HOAN_TAT',
          tao_luc: '2026-11-26T10:00:00.000Z',
          chi_tiet_dieu_chinhs: [
            {
              id: 'ct-a',
              hang_hoa_id: 'hh-1',
              lo_hang_id: 'lo-a',
              maHang: 'SP01',
              tenHang: 'Sữa tươi 1L',
              donViCoSo: 'Hộp',
              maLo: 'LO-A-CU',
              hanSuDung: '2026-12-01T00:00:00.000Z',
              tonTruoc: { s: 1, e: 0, d: [0] },
              tonSau: { s: 1, e: 0, d: [3] },
              chenh_lech: { s: 1, e: 0, d: [3] },
              giaVon: 18000,
            },
            {
              id: 'ct-b',
              hang_hoa_id: 'hh-1',
              lo_hang_id: 'lo-b',
              maHang: 'SP01',
              tenHang: 'Sữa tươi 1L',
              donViCoSo: 'Hộp',
              maLo: 'LO-B-MOI',
              hanSuDung: '2027-02-01T00:00:00.000Z',
              tonTruoc: { s: 1, e: 1, d: [10] },
              tonSau: { s: 1, e: 0, d: [7] },
              chenh_lech: { s: -1, e: 0, d: [3] },
              giaVon: 20000,
            },
          ],
        },
      ],
    });

    const dsPdc = await quanTriApi.layPhieuDieuChinh();
    expect(dsPdc).toHaveLength(1);
    expect(dsPdc[0].maPhieuKiemKe).toBe('PKK-001');
    expect(dsPdc[0].chiTietList).toHaveLength(2);
    expect(dsPdc[0].chiTietList[0]).toMatchObject({
      maLo: 'LO-A-CU',
      tonTruoc: 0,
      tonSau: 3,
      chenhLech: 3,
    });
    expect(dsPdc[0].chiTietList[1]).toMatchObject({
      maLo: 'LO-B-MOI',
      tonTruoc: 10,
      tonSau: 7,
      chenhLech: -3,
    });

    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValueOnce({ data: { ok: true } });
    await quanTriApi.canBangKhoKiemKe('pkk-1', 'Duyệt cân bằng lô FEFO');
    expect(postSpy).toHaveBeenCalledWith('/phieu-kiem-ke/pkk-1/can-bang-kho', {
      lyDo: 'Duyệt cân bằng lô FEFO',
    });
  });

  it('11. Quản lý ảnh sản phẩm trên Quản trị: ánh xạ hinhAnh & hinhAnhMacDinh và gọi multipart upload /uploads/san-pham', async () => {
    vi.spyOn(httpClient, 'get').mockResolvedValueOnce({
      data: {
        danhSach: [
          {
            id: 'hh-img-1',
            ma_hang: 'SP-IMG-01',
            ten_hang: 'Sữa tươi Vinamilk 180ml',
            ma_vach: '8938501000010',
            hinh_anh: '/uploads/products/sp-1.webp',
            loai_hang: 'THUONG',
            don_vi_co_so: 'Hộp',
            nhom_hang_id: 'nh-1',
            nhom_hang: {
              id: 'nh-1',
              ma_nhom: 'NH-DOUONG',
              ten_nhom: 'Nước giải khát & Sữa',
              hinh_anh_mac_dinh: 'preset:DO_UONG_SUA',
              trang_thai: 'DANG_BAN',
            },
            don_vi_quy_dois: [
              { id: 'dv-1', ma_dv: 'HOP', ten_dv: 'Hộp', he_so_quy_doi: 1, gia_ban: 9000, la_co_so: true },
            ],
          },
        ],
      },
    });

    const dsHang = await quanTriApi.layHangHoa();
    expect(dsHang[0].hinhAnh).toBe('/uploads/products/sp-1.webp');
    expect(dsHang[0].maNhom).toBe('NH-DOUONG');
    expect(dsHang[0].hinhAnhMacDinhNhom).toBe('preset:DO_UONG_SUA');

    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValueOnce({
      data: {
        url: '/uploads/products/sp-new.png',
        tenFile: 'sp-new.png',
        kichThuoc: 1200,
        dinhDang: 'png',
      },
    });

    const fakeFile = new File([new Uint8Array([137, 80, 78, 71])], 'sp-new.png', {
      type: 'image/png',
    });
    const kqUpload = await quanTriApi.uploadAnhSanPham(fakeFile, 'san-pham');
    expect(kqUpload.url).toBe('/uploads/products/sp-new.png');
    expect(postSpy).toHaveBeenCalledWith(
      '/uploads/san-pham',
      expect.any(FormData),
      expect.objectContaining({
        params: { loai: 'san-pham' },
      }),
    );
  });

  it('12. Quản trị Đơn hàng Online & Cờ Hiển thị trên Website: định tuyến menu RBAC và gọi đúng API /don-hang-online', async () => {
    const kiemTraDonOnline = (q: string) => q === 'don_online.xu_ly';
    expect(layMucMenuMacDinh(kiemTraDonOnline)).toBe('don-hang-online');
    expect(layNhanTrangThai('CHO_XAC_NHAN').nhan).toBe('Chờ xác nhận');
    expect(layNhanTrangThai('DANG_CHUAN_BI').nhan).toBe('Đang chuẩn bị');

    vi.spyOn(httpClient, 'get').mockResolvedValueOnce({
      data: {
        danhSach: [
          {
            id: 'hh-web-1',
            ma_hang: 'HH-WEB-01',
            ten_hang: 'Gạo ST25 KeyMart 5kg',
            hien_thi_online: false,
            don_vi_quy_dois: [],
          },
        ],
      },
    });
    const ds = await quanTriApi.layHangHoa();
    expect(ds[0].hienThiOnline).toBe(false);

    const patchSpy = vi.spyOn(httpClient, 'patch').mockResolvedValueOnce({
      data: { id: 'dho-1', maDon: 'DHO-001', trangThai: 'HOAN_THANH' },
    });
    await quanTriApi.chuyenTrangThaiDonOnline('dho-1', { trangThaiMoi: 'HOAN_THANH' });
    expect(patchSpy).toHaveBeenCalledWith('/don-hang-online/dho-1/trang-thai', {
      trangThai: 'HOAN_THANH',
    });

    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValueOnce({
      data: { id: 'dho-1', maDon: 'DHO-001', trangThaiThanhToan: 'DA_THANH_TOAN' },
    });
    await quanTriApi.xacNhanThanhToanTayDonOnline('dho-1', {
      lyDo: 'Đã đối chiếu sao kê ngân hàng',
      maThamChieuNganHang: 'FT999',
    });
    expect(postSpy).toHaveBeenCalledWith('/don-hang-online/dho-1/xac-nhan-thanh-toan', {
      lyDo: 'Đã đối chiếu sao kê ngân hàng',
      maThamChieuNganHang: 'FT999',
    });
  });

  it('13. Trang Hướng dẫn & Thông tin hệ thống: mở cho mọi vai trò đăng nhập & gọi đúng API /suc-khoe, /ai/trang-thai', async () => {
    const mucHuongDan = CAC_MUC_MENU.find((m) => m.key === 'huong-dan-he-thong');
    expect(mucHuongDan).toBeDefined();
    expect(mucHuongDan?.quyen).toEqual([]);

    const getSpy = vi
      .spyOn(httpClient, 'get')
      .mockResolvedValueOnce({
        data: {
          trangThai: 'OK',
          csdl: { trangThai: 'OK' },
          phienBanApi: '1.0.0',
          soSuKienOutboxCho: 0,
        },
      })
      .mockResolvedValueOnce({
        data: { trangThai: 'SAN_SANG', sanSang: true },
      });

    const sk = await quanTriApi.kiemTraSucKhoeHeThong();
    expect(getSpy).toHaveBeenCalledWith('/suc-khoe');
    expect(sk.trangThai).toBe('OK');
    expect(sk.csdl).toBe('OK');

    const ai = await quanTriApi.layTrangThaiAiHeThong();
    expect(getSpy).toHaveBeenCalledWith('/ai/trang-thai');
    expect(ai.sanSang).toBe(true);
  });
});

