import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { posDb } from '../src/models/db/posDexie';
import { taoNoiDungInK80 } from '../src/models/devices/thietBi';
import { danhMucPosRepo } from '../src/models/repositories/danhMucKhoRepository';
import { posApi } from '../src/models/services/posApi';
import type { BanChupDanhMucPos } from '../src/models/types';
import { boDauTiengViet } from '../src/models/utils/chuanHoa';
import { useAuthCaStore } from '../src/viewmodels/useAuthCaStore';
import { useDongBoStore } from '../src/viewmodels/useDongBoStore';
import { tinhToanKetQuaDon, useGioHangStore } from '../src/viewmodels/useGioHangStore';
import { useKiemKePosStore } from '../src/viewmodels/useKiemKePosStore';

const BAN_CHUP_MAU: BanChupDanhMucPos = {
  capNhatDen: '2026-11-13T00:00:00.000Z',
  hangHoa: [
    {
      id: 'hh-sua',
      maHang: 'SUA001',
      tenHang: 'Sữa tươi Vinamilk 1L',
      tenKhongDau: '',
      maVach: '8934673100112',
      loaiHang: 'THUONG',
      donViCoSo: 'Hộp',
      nhomHangId: 'nh-1',
      trangThai: 'DANG_BAN',
      daXoa: false,
      giaCombo: null,
      capNhatLuc: '2026-11-13T00:00:00.000Z',
    },
    {
      id: 'hh-tao',
      maHang: 'TAO001',
      tenHang: 'Táo Envy New Zealand',
      tenKhongDau: '',
      maVach: '8930000000222',
      loaiHang: 'CAN_KY',
      donViCoSo: 'kg',
      nhomHangId: 'nh-2',
      trangThai: 'DANG_BAN',
      daXoa: false,
      giaCombo: null,
      capNhatLuc: '2026-11-13T00:00:00.000Z',
    },
  ],
  donVi: [
    {
      id: 'dv-sua-hop',
      hangHoaId: 'hh-sua',
      maDV: 'HOP',
      tenDV: 'Hộp',
      heSoQuyDoi: 1,
      maVach: '8934673100112',
      giaBan: 32000,
      laCoSo: true,
      capNhatLuc: '2026-11-13T00:00:00.000Z',
    },
    {
      id: 'dv-sua-thung',
      hangHoaId: 'hh-sua',
      maDV: 'THUNG',
      tenDV: 'Thùng 12',
      heSoQuyDoi: 12,
      maVach: '8934673100999',
      giaBan: 360000,
      laCoSo: false,
      capNhatLuc: '2026-11-13T00:00:00.000Z',
    },
    {
      id: 'dv-tao-kg',
      hangHoaId: 'hh-tao',
      maDV: 'KG',
      tenDV: 'kg',
      heSoQuyDoi: 1,
      maVach: '8930000000222',
      giaBan: 95000,
      laCoSo: true,
      capNhatLuc: '2026-11-13T00:00:00.000Z',
    },
  ],
  khuyenMai: [
    {
      id: 'km-sua',
      maKm: 'KM10',
      tenKm: 'Giảm 10% Sữa',
      loai: 'GIAM_PHAN_TRAM',
      mucGiam: 10,
      mucGiamToiDa: null,
      ngayBd: '2026-01-01T00:00:00.000Z',
      ngayKt: '2027-01-01T00:00:00.000Z',
      apDungTheoLo: false,
      hangHoaId: 'hh-sua',
      loHangId: null,
      trangThai: 'HIEU_LUC',
      daXoa: false,
    },
  ],
  cauHinh: [
    { nhom: 'BAN_HANG', tenThamSo: 'giam_gia_khong_can_pin_toi_da_phan_tram', giaTri: '5', kieu: 'SO' },
  ],
  mucVoucher: [
    { id: 'mv-1', maMuc: 'VC20K', soDiemCan: 200, soTienGiam: 20000, kichHoat: true },
  ],
};

describe('POS Frontend MVVM, Dexie & Offline Queue', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await posDb.transaction(
      'rw',
      [
        posDb.sanPham,
        posDb.donVi,
        posDb.khuyenMai,
        posDb.cauHinh,
        posDb.mucVoucher,
        posDb.donLuuTam,
        posDb.hangDoiHoaDon,
        posDb.nhatKyPos,
        posDb.metaDongBo,
      ],
      async () => {
        await Promise.all([
          posDb.sanPham.clear(),
          posDb.donVi.clear(),
          posDb.khuyenMai.clear(),
          posDb.cauHinh.clear(),
          posDb.mucVoucher.clear(),
          posDb.donLuuTam.clear(),
          posDb.hangDoiHoaDon.clear(),
          posDb.nhatKyPos.clear(),
          posDb.metaDongBo.clear(),
        ]);
      },
    );

    await danhMucPosRepo.luuBanChup(BAN_CHUP_MAU);
    useGioHangStore.setState({
      danhSachDon: [
        {
          id: 'don-test-1',
          tenDon: 'Đơn #1',
          taoLuc: '2026-11-13T00:00:00.000Z',
          capNhatLuc: '2026-11-13T00:00:00.000Z',
          dong: [],
          khachHang: null,
          giuDiem: null,
          giamTayHoaDon: null,
          xTokenDuyet: null,
        },
      ],
      donDangChonId: 'don-test-1',
      dongDangChonId: null,
      billGanNhat: null,
      hoaDonIdGanNhat: null,
      thongBaoTrangThai: null,
      loiNghiepVu: null,
      dangThanhToan: false,
    });
  });

  it('1. Tra mã vạch RAM < 50ms (NFR-01) và tìm kiếm tiếng Việt không dấu chính xác', () => {
    expect(boDauTiengViet('Sữa tươi Vinamilk 1L')).toBe('sua tuoi vinamilk 1l');

    const t0 = performance.now();
    const kq = danhMucPosRepo.traCuuTheoMaVach('8934673100999');
    const elapsedMs = performance.now() - t0;

    expect(elapsedMs).toBeLessThan(50);
    expect(kq).not.toBeNull();
    expect(kq?.sanPham.id).toBe('hh-sua');
    expect(kq?.donVi.maDV).toBe('THUNG');
    expect(kq?.donVi.giaBan).toBe(360000);

    const timKiem = danhMucPosRepo.timKiemKhongDau('tao envy');
    expect(timKiem).toHaveLength(1);
    expect(timKiem[0].sanPham.loaiHang).toBe('CAN_KY');
  });

  it('2. Đa đơn lưu tạm (F3), tính tiền chuẩn @sieuthi/shared (số nguyên đồng) và khôi phục từ Dexie', async () => {
    const store = useGioHangStore.getState();

    // Quét 2 hộp sữa vào Đơn #1 (32.000đ x 2 = 64.000đ, KM 10% -> giảm 6.400đ -> còn 57.600đ)
    expect(store.quetHoacNhapMaVach('8934673100112').thanhCong).toBe(true);
    expect(store.quetHoacNhapMaVach('8934673100112').thanhCong).toBe(true);

    const don1 = useGioHangStore.getState().danhSachDon[0];
    const kq1 = tinhToanKetQuaDon(don1);
    expect(kq1.tongThanhTienGoc).toBe(64000);
    expect(kq1.tongGiamKhuyenMaiDong).toBe(6400);
    expect(kq1.soTienPhaiTra).toBe(57600);

    // Tạo Đơn #2 (F3) và quét hàng cân ký (1 kg táo = 95.000đ)
    useGioHangStore.getState().taoDonLuuTamMoi();
    expect(useGioHangStore.getState().danhSachDon).toHaveLength(2);
    expect(useGioHangStore.getState().quetHoacNhapMaVach('8930000000222').thanhCong).toBe(true);

    // Ghi trực tiếp vào Dexie và kiểm tra khôi phục sau reload
    await posDb.donLuuTam.bulkPut(useGioHangStore.getState().danhSachDon);
    useGioHangStore.setState({ danhSachDon: [], donDangChonId: '' });
    await useGioHangStore.getState().khoiPhucDonLuuTam();

    const sauKhoiPhuc = useGioHangStore.getState().danhSachDon;
    expect(sauKhoiPhuc).toHaveLength(2);
    expect(sauKhoiPhuc.some((d) => d.dong.some((x) => x.hangHoaId === 'hh-sua'))).toBe(true);
    expect(sauKhoiPhuc.some((d) => d.dong.some((x) => x.hangHoaId === 'hh-tao'))).toBe(true);
  });

  it('3. Khóa đổi điểm voucher khi offline (UR-KH-17) và đẩy hóa đơn vào hàng đợi hangDoiHoaDon', async () => {
    const store = useGioHangStore.getState();
    store.quetHoacNhapMaVach('8930000000222'); // 95.000đ

    // Khóa đổi điểm khi offline
    const doiDiemOk = await useGioHangStore.getState().chonVoucherGiuDiem('mv-1', true);
    expect(doiDiemOk).toBe(false);
    expect(useGioHangStore.getState().loiNghiepVu).toContain('đổi điểm voucher');

    // Thanh toán tiền mặt khi offline -> vào Dexie hangDoiHoaDon
    const ttKq = await useGioHangStore.getState().thanhToanHoaDon({
      caId: 'ca-1',
      mayId: 'POS-01',
      tenNhanVien: 'Thu ngan 1',
      laOffline: true,
      thanhToan: [{ phuongThuc: 'TIEN_MAT', soTien: 95000, tienKhachDua: 100000 }],
    });

    expect(ttKq.thanhCong).toBe(true);
    expect(ttKq.duLieuIn?.laOffline).toBe(true);
    expect(useGioHangStore.getState().billGanNhat).not.toBeNull();

    const hangDoi = await posDb.hangDoiHoaDon.toArray();
    expect(hangDoi).toHaveLength(1);
    expect(hangDoi[0].trangThai).toBe('CHO_GUI');
    expect(hangDoi[0].payload.laDongBoOffline).toBe(true);
    expect(hangDoi[0].soTienPhaiTra).toBe(95000);

    // Giả lập có mạng trở lại -> dayHangDoiOffline gọi posApi.chotHoaDon và xóa khỏi hàng đợi
    const chotSpy = vi.spyOn(posApi, 'chotHoaDon').mockResolvedValue({ id: 'hd-server-1' });
    const nhatKySpy = vi.spyOn(posApi, 'guiSuKienPos').mockResolvedValue({ soSuKienDaGhi: 0 });
    useDongBoStore.setState({ laOffline: false, dangDongBoHangDoi: false });

    await useDongBoStore.getState().dayHangDoiOffline();

    expect(chotSpy).toHaveBeenCalledTimes(1);
    expect(nhatKySpy).not.toHaveBeenCalled();
    expect(await posDb.hangDoiHoaDon.count()).toBe(0);
  });

  it('4. Mẫu in nhiệt K80 hiển thị đúng cờ BAN IN LAI (F7) và ghi chú offline', () => {
    const text = taoNoiDungInK80({
      maHd: 'HD-OFF-1234',
      thoiGian: '2026-11-13T03:00:00.000Z',
      banInLai: true,
      laOffline: true,
      tenNhanVien: 'Thu ngan A',
      tenKhachHang: 'Nguyen Van B',
      dongHang: [
        {
          tenHang: 'Táo Envy New Zealand',
          tenDonVi: 'kg',
          soLuong: 1.25,
          donGia: 95000,
          thanhTien: 118750,
        },
      ],
      tongTienHang: 118750,
      tienGiam: 0,
      tienGiamVoucher: 0,
      soTienPhaiTra: 118750,
      thanhToan: [{ phuongThuc: 'TIEN_MAT', soTien: 120000, tienKhachDua: 120000, tienThoiLai: 1250 }],
    });

    expect(text).toContain('*** BAN IN LAI ***');
    expect(text).toContain('Hoa don ban ngoai tuyen');
    expect(text).toContain('Diem se duoc cong khi ket noi lai');
    expect(text).toContain('118.750 đ');
  });

  it('5. Kiểm kê kho POS: quét mã vạch tự tăng số lượng thực tế và tính đúng chênh lệch', () => {
    useKiemKePosStore.setState({
      phieuHienTai: {
        id: 'pkk-1',
        maPhieu: 'PKK-TEST-01',
        trangThai: 'CHO_DUYET',
        loaiKiemKe: 'CHI_TIET',
        chotLuc: '2026-11-13T00:00:00.000Z',
        dong: [
          {
            id: 'ct-1',
            hangHoaId: 'hh-sua',
            maHang: 'SP001',
            tenHang: 'Sữa tươi Vinamilk 1L',
            maVach: '8934673001001',
            donViCoSo: 'Hộp',
            loHangId: 'lo-1',
            maLo: 'LO-01',
            hanSuDung: '2026-12-31T00:00:00.000Z',
            slSoSach: 10,
            slThucTe: 10,
            chenhLech: 0,
            ghiChu: '',
          },
        ],
      },
      daSuaIds: {},
    });

    const kq = useKiemKePosStore.getState().quetMaVachKiemKe('8934673001001');
    expect(kq.timThay).toBe(true);
    const dongCapNhat = useKiemKePosStore.getState().phieuHienTai!.dong[0];
    expect(dongCapNhat.slThucTe).toBe(11);
    expect(dongCapNhat.chenhLech).toBe(1);

    useKiemKePosStore.getState().capNhatSoLuongDong('ct-1', 8, 'Thiếu 2 hộp trên kệ');
    const dongSau = useKiemKePosStore.getState().phieuHienTai!.dong[0];
    expect(dongSau.slThucTe).toBe(8);
    expect(dongSau.chenhLech).toBe(-2);
    expect(dongSau.ghiChu).toBe('Thiếu 2 hộp trên kệ');
  });

  it('6. posApi.ketCa: gửi payload phẳng tienDem và tienChuyenKhoanThucTe lên backend', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ thanhCong: true, duLieu: { caId: 'ca-1' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await posApi.ketCa('ca-1', { tienMat: 2500000, chuyenKhoan: 500000 });

    expect(fetchSpy).toHaveBeenCalled();
    const callArgs = fetchSpy.mock.calls[0];
    const reqBody = JSON.parse(callArgs[1]?.body as string);
    expect(reqBody).toEqual({
      tienDem: 2500000,
      tienChuyenKhoanThucTe: 500000,
    });
  });

  it('7. Quét mã vạch khi online nhưng chưa có trong Dexie: gọi posApi.quetMaVach, thêm vào giỏ, cập nhật Dexie & RAM cache', async () => {
    const maMoi = '8934567890999';
    const mockHangMoi = {
      hangHoaId: 'hh-online-1',
      donViId: 'dv-online-1',
      maHang: 'SP-ONLINE-1',
      tenHang: 'Bánh que Pocky socola 40g',
      maVach: maMoi,
      nhomHangId: 'nh-1',
      tenNhom: 'Bánh kẹo',
      loaiHang: 'THUONG',
      donViCoSo: 'Hộp',
      tenDonVi: 'Hộp',
      heSoQuyDoi: 1,
      giaBan: 15000,
      laCoSo: true,
      tongTon: 50,
      nguonTraCuu: 'NOI_BO' as const,
    };

    const spyQuetApi = vi.spyOn(posApi, 'quetMaVach').mockResolvedValueOnce(mockHangMoi as any);

    // Đảm bảo ban đầu Dexie chưa có sản phẩm này
    expect(danhMucPosRepo.traCuuTheoMaVach(maMoi)).toBeNull();

    // Gọi quét mã khi online
    useDongBoStore.setState({ laOffline: false });
    const res = await useGioHangStore.getState().quetHoacNhapMaVach(maMoi, false);

    expect(spyQuetApi).toHaveBeenCalledWith(maMoi);
    expect(res.thanhCong).toBe(true);

    // Kiểm tra dòng hàng đã được thêm vào giỏ
    const donHienTai = useGioHangStore.getState().danhSachDon.find(
      (d) => d.id === useGioHangStore.getState().donDangChonId,
    )!;
    const dongVuaThem = donHienTai.dong.find((x) => x.hangHoaId === 'hh-online-1');
    expect(dongVuaThem).toBeDefined();
    expect(dongVuaThem!.tenHang).toBe('Bánh que Pocky socola 40g');
    expect(dongVuaThem!.donGia).toBe(15000);

    // Kiểm tra đã được lưu vào Dexie và nạp vào RAM cache
    const spDexie = await posDb.sanPham.get('hh-online-1');
    expect(spDexie).toBeDefined();
    expect(spDexie!.maVach).toBe(maMoi);

    const kqRam = danhMucPosRepo.traCuuTheoMaVach(maMoi);
    expect(kqRam).toBeDefined();
    expect(kqRam!.sanPham.id).toBe('hh-online-1');
  });

  it('8. Quét mã vạch khi offline và không có trong Dexie: báo lỗi ngoại tuyến rõ ràng', async () => {
    const maChuaCo = '8939999999999';
    useDongBoStore.setState({ laOffline: true });

    const res = await useGioHangStore.getState().quetHoacNhapMaVach(maChuaCo, true);

    expect(res.thanhCong).toBe(false);
    expect(res.thongDiep).toContain('ngoại tuyến');
    expect(useGioHangStore.getState().loiNghiepVu).toContain('ngoại tuyến');
  });

  it('9. Quét mã vạch khi online nhưng không tìm thấy ở backend: báo lỗi không tìm thấy rõ ràng', async () => {
    const maKhongCo = '8938888888888';
    useDongBoStore.setState({ laOffline: false });
    vi.spyOn(posApi, 'quetMaVach').mockRejectedValueOnce({
      status: 404,
      maLoi: 'KHONG_TIM_THAY',
      thongDiep: `Không tìm thấy sản phẩm có mã vạch '${maKhongCo}'`,
    });

    const res = await useGioHangStore.getState().quetHoacNhapMaVach(maKhongCo, false);

    expect(res.thanhCong).toBe(false);
    expect(res.thongDiep).toContain(maKhongCo);
    expect(useGioHangStore.getState().loiNghiepVu).toContain(maKhongCo);
  });

  it('10. Chặn thêm vào giỏ hàng khi sản phẩm hoặc danh mục đã Ngừng bán (cả cache Dexie lẫn online fallback)', async () => {
    // a) Sản phẩm ngừng bán trong Dexie RAM cache
    await posDb.sanPham.put({
      id: 'hh-ngung-1',
      maHang: 'NGUNG001',
      tenHang: 'Nước ngọt ngừng kinh doanh',
      tenKhongDau: 'nuoc ngot ngung kinh doanh',
      maVach: '8937777000111',
      loaiHang: 'THUONG',
      donViCoSo: 'Lon',
      nhomHangId: 'nh-1',
      tenNhom: 'Nước giải khát',
      trangThai: 'NGUNG_BAN',
      trangThaiSanPham: 'NGUNG_BAN',
      trangThaiNhom: 'DANG_BAN',
      daXoa: true,
      daXoaMem: false,
      giaCombo: null,
      capNhatLuc: '2026-11-14T00:00:00.000Z',
    });
    await posDb.donVi.put({
      id: 'dv-ngung-1',
      hangHoaId: 'hh-ngung-1',
      maDV: 'LON',
      tenDV: 'Lon',
      heSoQuyDoi: 1,
      maVach: '8937777000111',
      giaBan: 12000,
      laCoSo: true,
      capNhatLuc: '2026-11-14T00:00:00.000Z',
    });
    await danhMucPosRepo.napChiMucRam();

    // Quét mã vạch sản phẩm ngừng bán -> bị chặn, không thêm vào giỏ
    const kqQuet = await useGioHangStore.getState().quetHoacNhapMaVach('8937777000111', false);
    expect(kqQuet.thanhCong).toBe(false);
    expect(kqQuet.daChanNgungBan).toBe(true);
    expect(useGioHangStore.getState().loiNghiepVu).toContain('đã ngừng bán');
    const don1 = useGioHangStore.getState().danhSachDon[0];
    expect(don1.dong.some((d) => d.hangHoaId === 'hh-ngung-1')).toBe(false);

    // Tìm kiếm thủ công vẫn thấy sản phẩm để cảnh báo, nhưng bấm chọn không cho vào giỏ
    const dsTim = danhMucPosRepo.timKiemKhongDau('ngung kinh doanh');
    expect(dsTim.length).toBe(1);
    useGioHangStore.getState().themHangTuKetQuaTraCuu(dsTim[0], 1);
    expect(useGioHangStore.getState().danhSachDon[0].dong.some((d) => d.hangHoaId === 'hh-ngung-1')).toBe(false);

    // b) Online fallback trả về sản phẩm thuộc danh mục ngừng bán -> chặn và không ghi đè thành DANG_BAN
    vi.spyOn(posApi, 'quetMaVach').mockResolvedValueOnce({
      hangHoaId: 'hh-nhom-ngung',
      donViId: 'dv-nhom-ngung',
      maHang: 'SPNHOM01',
      tenHang: 'Bánh quy bơ Pháp',
      maVach: '8937777000222',
      nhomHangId: 'nh-ngung',
      tenNhom: 'Bánh nhập khẩu',
      loaiHang: 'THUONG',
      donViCoSo: 'Hộp',
      tenDonVi: 'Hộp',
      heSoQuyDoi: 1,
      giaBan: 85000,
      laCoSo: true,
      tongTon: 10,
      trangThai: 'NGUNG_BAN',
      trangThaiSanPham: 'DANG_BAN',
      trangThaiNhom: 'NGUNG_BAN',
      choPhepBan: false,
      lyDoNgungBan: 'Danh mục "Bánh nhập khẩu" của sản phẩm "Bánh quy bơ Pháp" đã ngừng bán',
      nguonTraCuu: 'NOI_BO',
    });

    const kqOnline = await useGioHangStore.getState().quetHoacNhapMaVach('8937777000222', false);
    expect(kqOnline.thanhCong).toBe(false);
    expect(kqOnline.daChanNgungBan).toBe(true);
    expect(useGioHangStore.getState().loiNghiepVu).toContain('Danh mục "Bánh nhập khẩu"');
    expect(useGioHangStore.getState().danhSachDon[0].dong.some((d) => d.hangHoaId === 'hh-nhom-ngung')).toBe(false);
  });

  it('10. Khuyến mãi POS thời gian thực: tự động khớp KM Toàn cửa hàng & KM Theo Nhóm hàng, chọn mức tốt nhất và cập nhật khi đổi số lượng', async () => {
    const homNay = new Date();
    homNay.setHours(0, 0, 0, 0);

    // Thêm 1 KM Toàn cửa hàng (giảm 5%) và 1 KM Theo Nhóm hàng nh-1 (giảm 15%) với ngayKt = 00:00:00 hôm nay
    await posDb.khuyenMai.bulkPut([
      {
        id: 'km-toan-ch',
        maKm: 'KM_ALL_5',
        tenKm: 'Giảm 5% Toàn cửa hàng',
        loai: 'GIAM_PHAN_TRAM',
        mucGiam: 5,
        mucGiamToiDa: null,
        ngayBd: homNay.toISOString(),
        ngayKt: homNay.toISOString(),
        apDungTheoLo: false,
        nhomHangId: null,
        hangHoaId: null,
        loHangId: null,
        trangThai: 'HIEU_LUC',
        daXoa: false,
      },
      {
        id: 'km-nhom-sua',
        maKm: 'KM_SUA_15',
        tenKm: 'Giảm 15% Nhóm Sữa',
        loai: 'GIAM_PHAN_TRAM',
        mucGiam: 15,
        mucGiamToiDa: null,
        ngayBd: homNay.toISOString(),
        ngayKt: homNay.toISOString(),
        apDungTheoLo: false,
        nhomHangId: 'nh-1',
        hangHoaId: null,
        loHangId: null,
        trangThai: 'HIEU_LUC',
        daXoa: false,
      },
    ]);
    await danhMucPosRepo.napChiMucRam();

    // Quét sản phẩm hh-sua (thuộc nhóm nh-1, giá 32.000đ, đã có thêm km-sua giảm 10% theo SP)
    // Hệ thống phải tự chọn KM_SUA_15 (15% > 10% > 5%) -> giảm 4.800đ/hộp
    useGioHangStore.getState().taoDonLuuTamMoi();
    const kqQuet = await useGioHangStore.getState().quetHoacNhapMaVach('8934673100112', true);
    expect(kqQuet.thanhCong).toBe(true);

    const don = useGioHangStore
      .getState()
      .danhSachDon.find((d) => d.id === useGioHangStore.getState().donDangChonId)!;
    const kqTinh1 = tinhToanKetQuaDon(don);
    expect(kqTinh1.tongThanhTienGoc).toBe(32000);
    expect(kqTinh1.tongGiamKhuyenMaiDong).toBe(4800);
    expect(kqTinh1.soTienPhaiTra).toBe(27200);
    expect(kqTinh1.dongHangList[0].khuyenMaiDuocChon?.id).toBe('km-nhom-sua');
    expect(kqTinh1.dongHangList[0].khuyenMaiDuocChon?.tenKm).toBe('Giảm 15% Nhóm Sữa');

    // Khi tăng số lượng lên 3 hộp -> tự động tính lại KM thời gian thực: 96.000đ - 14.400đ = 81.600đ
    useGioHangStore.getState().capNhatSoLuongDong(don.dong[0].dongId, 3);
    const donSau = useGioHangStore
      .getState()
      .danhSachDon.find((d) => d.id === useGioHangStore.getState().donDangChonId)!;
    const kqTinh3 = tinhToanKetQuaDon(donSau);
    expect(kqTinh3.tongThanhTienGoc).toBe(96000);
    expect(kqTinh3.tongGiamKhuyenMaiDong).toBe(14400);
    expect(kqTinh3.soTienPhaiTra).toBe(81600);
  });

  it('13. Tra cứu hàng hóa POS: thêm sản phẩm vào giỏ giữ nguyên giỏ hàng đang mở và chặn hàng hết tồn/ngừng bán', async () => {
    const { useTraCuuHangStore, coTheThemVaoGioTuTraCuu } = await import(
      '../src/viewmodels/useTraCuuHangStore'
    );

    // Tạo giỏ hàng đã có sẵn 1 sản phẩm trước khi mở màn hình tra cứu
    useGioHangStore.getState().taoDonLuuTamMoi();
    await useGioHangStore.getState().quetHoacNhapMaVach('8934673100112', true);
    const donTruoc = useGioHangStore
      .getState()
      .danhSachDon.find((d) => d.id === useGioHangStore.getState().donDangChonId)!;
    expect(donTruoc.dong.length).toBe(1);

    // Thêm sản phẩm mới từ màn hình Tra cứu -> phải giữ nguyên sản phẩm cũ trong giỏ
    const spConHang = {
      id: 'hh-tc-con',
      maHang: 'TC01',
      tenHang: 'Nước khoáng Lavie 500ml',
      nhomHangId: 'nh-1',
      tenNhom: 'Đồ uống',
      loaiHang: 'THUONG',
      donViCoSo: 'Chai',
      maVachChinh: '8935001711111',
      trangThai: 'DANG_BAN',
      trangThaiNhom: 'DANG_BAN',
      tonToiThieu: 5,
      tonKhaDung: 24,
      quyDoiTonHienThi: '24 Chai',
      trangThaiTon: 'CON_HANG' as const,
      hanSuDungGanNhat: '2027-01-01T00:00:00.000Z',
      donViList: [
        {
          id: 'dv-tc-1',
          maDv: 'CHAI',
          tenDv: 'Chai',
          heSoQuyDoi: 1,
          maVach: '8935001711111',
          giaBan: 6000,
          laCoSo: true,
        },
      ],
    };

    expect(coTheThemVaoGioTuTraCuu(spConHang)).toBe(true);
    const kqThem = useTraCuuHangStore.getState().themVaoGioTuTraCuu(spConHang);
    expect(kqThem.thanhCong).toBe(true);
    expect(useTraCuuHangStore.getState().thongBaoThemNhanh).toContain('Nước khoáng Lavie');

    const donSau = useGioHangStore
      .getState()
      .danhSachDon.find((d) => d.id === useGioHangStore.getState().donDangChonId)!;
    expect(donSau.dong.length).toBe(2);
    expect(donSau.dong.some((d) => d.hangHoaId === 'hh-tc-con')).toBe(true);

    // Chặn thêm nếu hết tồn hoặc ngừng bán
    const spHetHang = { ...spConHang, id: 'hh-tc-het', tonKhaDung: 0, trangThaiTon: 'HET_HANG' as const };
    const spNgungBan = { ...spConHang, id: 'hh-tc-ngung', trangThai: 'NGUNG_BAN' };
    expect(coTheThemVaoGioTuTraCuu(spHetHang)).toBe(false);
    expect(coTheThemVaoGioTuTraCuu(spNgungBan)).toBe(false);
    expect(useTraCuuHangStore.getState().themVaoGioTuTraCuu(spHetHang).thanhCong).toBe(false);
    expect(useTraCuuHangStore.getState().themVaoGioTuTraCuu(spNgungBan).thanhCong).toBe(false);
  });

  it('14. Khuyến mãi nâng cấp trên POS: Giảm theo đơn bằng % có điều kiện tối thiểu & Hạ giá theo %', async () => {
    const homNay = new Date();
    const ngayKt = new Date(Date.now() + 86400_000);

    await posDb.khuyenMai.clear();
    await posDb.khuyenMai.bulkPut([
      {
        id: 'km-don-pt-10',
        maKm: 'KM_DON_10',
        tenKm: 'Giảm 10% đơn từ 100k',
        loai: 'GIAM_THEO_HOA_DON',
        donViGiam: 'PHAN_TRAM',
        mucGiam: 10,
        mucGiamToiDa: 50000,
        loaiDieuKien: 'DON_TOI_THIEU',
        giaTriDonToiThieu: 100000,
        ngayBd: homNay.toISOString(),
        ngayKt: ngayKt.toISOString(),
        apDungTheoLo: false,
        nhomHangId: null,
        hangHoaId: null,
        loHangId: null,
        trangThai: 'HIEU_LUC',
        daXoa: false,
      },
      {
        id: 'km-hg-pt-20',
        maKm: 'KM_HG_20',
        tenKm: 'Hạ giá 20% sữa tươi',
        loai: 'HA_GIA',
        donViGiam: 'PHAN_TRAM',
        mucGiam: 20,
        mucGiamToiDa: null,
        loaiDieuKien: 'TAT_CA',
        giaTriDonToiThieu: 0,
        ngayBd: homNay.toISOString(),
        ngayKt: ngayKt.toISOString(),
        apDungTheoLo: false,
        nhomHangId: null,
        hangHoaId: 'hh-sua',
        loHangId: null,
        trangThai: 'HIEU_LUC',
        daXoa: false,
      },
    ]);
    await danhMucPosRepo.napChiMucRam();

    // 1 hộp sữa 32.000đ -> Hạ giá 20% = -6.400đ, nhưng đơn 32.000đ < 100.000đ nên KM đơn chưa áp dụng
    useGioHangStore.getState().taoDonLuuTamMoi();
    await useGioHangStore.getState().quetHoacNhapMaVach('8934673100112', true);
    const don1 = useGioHangStore
      .getState()
      .danhSachDon.find((d) => d.id === useGioHangStore.getState().donDangChonId)!;
    const kq1 = tinhToanKetQuaDon(don1);
    expect(kq1.tongGiamKhuyenMaiDong).toBe(6400);
    expect(kq1.tongGiamHoaDon).toBe(0);
    const goiY = danhMucPosRepo.layGoiYKhuyenMaiHoaDonChuaDat(kq1.tongThanhTienGoc);
    expect(goiY).not.toBeNull();
    expect(goiY!.conThieu).toBe(68000);

    // Tăng lên 4 hộp = 128.000đ >= 100.000đ -> Hạ giá 20% = -25.600đ, còn 102.400đ -> KM đơn 10% = -10.240đ
    useGioHangStore.getState().capNhatSoLuongDong(don1.dong[0].dongId, 4);
    const don4 = useGioHangStore
      .getState()
      .danhSachDon.find((d) => d.id === useGioHangStore.getState().donDangChonId)!;
    const kq4 = tinhToanKetQuaDon(don4);
    expect(kq4.tongThanhTienGoc).toBe(128000);
    expect(kq4.tongGiamKhuyenMaiDong).toBe(25600);
    expect(kq4.tongGiamHoaDon).toBe(10240);
    expect(kq4.khuyenMaiHoaDonDuocChon?.tenKm).toBe('Giảm 10% đơn từ 100k');
  });

  it('15. Chặn 3 lớp trên POS: Hết hàng, gộp nhiều ĐVT (Hộp + Thùng 12) không vượt tồn kho & Pre-check trước thanh toán', async () => {
    // 1. Trường hợp sản phẩm hết hàng (tonKhaDung = 0) -> chặn quét mã & chặn thêm vào giỏ
    await danhMucPosRepo.capNhatTonKhaDungTam({ 'hh-sua': 0 });
    useGioHangStore.getState().taoDonLuuTamMoi();

    const kqHetHang = await useGioHangStore
      .getState()
      .quetHoacNhapMaVach('8934673100112', true);
    expect(kqHetHang.thanhCong).toBe(false);
    expect(kqHetHang.thongDiep).toContain('đã hết hàng');
    expect(useGioHangStore.getState().loiNghiepVu).toContain('đã hết hàng');

    // 2. Trường hợp gộp nhiều ĐVT của cùng 1 sản phẩm: Tồn kho còn đúng 14 Hộp
    // Thêm 1 Thùng 12 (= 12 Hộp) + 2 Hộp lẻ (= 14 Hộp) -> Hợp lệ
    await danhMucPosRepo.capNhatTonKhaDungTam({ 'hh-sua': 14 });
    const kqThung = await useGioHangStore
      .getState()
      .quetHoacNhapMaVach('8934673100999', true);
    expect(kqThung.thanhCong).toBe(true);

    const kqHop1 = await useGioHangStore
      .getState()
      .quetHoacNhapMaVach('8934673100112', true);
    const kqHop2 = await useGioHangStore
      .getState()
      .quetHoacNhapMaVach('8934673100112', true);
    expect(kqHop1.thanhCong).toBe(true);
    expect(kqHop2.thanhCong).toBe(true);

    // Quét thêm 1 Hộp thứ 3 (12 + 3 = 15 > 14) -> Chặn ngay!
    const kqVuotQuet = await useGioHangStore
      .getState()
      .quetHoacNhapMaVach('8934673100112', true);
    expect(kqVuotQuet.thanhCong).toBe(false);
    expect(kqVuotQuet.thongDiep).toContain('Không đủ tồn kho');

    const donHienTai = useGioHangStore
      .getState()
      .danhSachDon.find((d) => d.id === useGioHangStore.getState().donDangChonId)!;
    const dongHop = donHienTai.dong.find((d) => d.donViId === 'dv-sua-hop')!;
    expect(dongHop.soLuong).toBe(2);

    // Bấm [+] tăng từ 2 Hộp lên 3 Hộp -> Chặn!
    useGioHangStore.getState().capNhatSoLuongDong(dongHop.dongId, 3);
    const donSauTang = useGioHangStore
      .getState()
      .danhSachDon.find((d) => d.id === useGioHangStore.getState().donDangChonId)!;
    expect(donSauTang.dong.find((d) => d.dongId === dongHop.dongId)!.soLuong).toBe(2);
    expect(useGioHangStore.getState().loiNghiepVu).toContain('tối đa còn 14');

    // Đổi dòng 2 Hộp sang đơn vị Thùng 12 (12 + 2*12 = 36 > 14) -> Chặn!
    useGioHangStore.getState().doiDonViDong(dongHop.dongId, 'dv-sua-thung');
    const donSauDoiDv = useGioHangStore
      .getState()
      .danhSachDon.find((d) => d.id === useGioHangStore.getState().donDangChonId)!;
    expect(donSauDoiDv.dong.find((d) => d.dongId === dongHop.dongId)!.donViId).toBe('dv-sua-hop');

    // 3. Lớp 2 Pre-check: Nếu tồn kho thực tế vừa tụt xuống còn 10 Hộp (nhỏ hơn 14 Hộp trong giỏ) -> Chặn mở thanh toán!
    await danhMucPosRepo.capNhatTonKhaDungTam({ 'hh-sua': 10 });
    const choPhepMo = await useGioHangStore.getState().kiemTraTruocMoThanhToan({
      caId: 'ca-test-01',
      mayId: 'POS-01',
      laOffline: true,
      phuongThuc: 'TIEN_MAT',
    });
    expect(choPhepMo).toBe(false);
    expect(useGioHangStore.getState().loiNghiepVu).toContain('tối đa còn 10');

    // Chặn mở QR SePay khi đang Offline
    await danhMucPosRepo.capNhatTonKhaDungTam({ 'hh-sua': 20 });
    const choPhepQrOffline = await useGioHangStore.getState().kiemTraTruocMoThanhToan({
      caId: 'ca-test-01',
      mayId: 'POS-01',
      laOffline: true,
      phuongThuc: 'CHUYEN_KHOAN',
    });
    expect(choPhepQrOffline).toBe(false);
  });

  it('16. Kiểm kê POS theo Lô FEFO: ép kiểu an toàn chống NaN (kể cả Decimal {s,e,d}) và quét mã vạch phân biệt 1 lô vs nhiều lô', async () => {
    const {
      epSoKiemKeAnToan,
      chuanHoaPhieuKiemKePos,
      useKiemKePosStore,
    } = await import('../src/viewmodels/useKiemKePosStore');

    // 1. Không bao giờ trả về NaN với mọi định dạng Decimal / string / null / undefined
    expect(epSoKiemKeAnToan({ s: 1, e: 1, d: [10] })).toBe(10);
    expect(epSoKiemKeAnToan({ s: 1, e: 0, d: [3, 5000000] })).toBe(3.5);
    expect(epSoKiemKeAnToan('24.5')).toBe(24.5);
    expect(epSoKiemKeAnToan(undefined, 0)).toBe(0);
    expect(epSoKiemKeAnToan(null, 0)).toBe(0);
    expect(Number.isNaN(epSoKiemKeAnToan({ foo: 'bar' }))).toBe(false);

    // 2. Chuẩn hóa phiếu kiểm kê gồm SP 1 lô (Bánh mì) và SP 2 lô FEFO (Sữa tươi: Lô A tồn 0, Lô B tồn 10)
    const phieuChuan = chuanHoaPhieuKiemKePos({
      id: 'pkk-01',
      ma_phieu: 'PKK-FEFO-01',
      trang_thai: 'CHO_DUYET',
      ke_hoach: { loai_kiem_ke: 'CHI_TIET', khu_vuc: 'Quầy mát' },
      chi_tiet_kiem_kes: [
        {
          id: 'dong-1lo',
          hang_hoa_id: 'hh-banh',
          lo_hang_id: 'lo-banh-1',
          sl_so_sach: { s: 1, e: 0, d: [5] },
          sl_thuc_te: { s: 1, e: 0, d: [5] },
          hang_hoa: {
            id: 'hh-banh',
            ma_hang: 'BM01',
            ten_hang: 'Bánh mì tươi',
            ma_vach: '8931111222233',
            don_vi_co_so: 'Gói',
          },
          lo_hang: { id: 'lo-banh-1', ma_lo: 'LO-BM-01', han_su_dung: '2026-12-10T00:00:00.000Z' },
        },
        {
          id: 'dong-sua-lo-a',
          hang_hoa_id: 'hh-sua',
          lo_hang_id: 'lo-sua-a',
          sl_so_sach: { s: 1, e: 0, d: [0] },
          sl_thuc_te: { s: 1, e: 0, d: [0] },
          hang_hoa: {
            id: 'hh-sua',
            ma_hang: 'SUA01',
            ten_hang: 'Sữa tươi Vinamilk 1L',
            ma_vach: '8934673100112',
            don_vi_co_so: 'Hộp',
            don_vi_quy_dois: [{ ma_vach: '8934673100999', ten_dv: 'Thùng 12' }],
          },
          lo_hang: { id: 'lo-sua-a', ma_lo: 'LO-SUA-CU', han_su_dung: '2026-12-01T00:00:00.000Z' },
        },
        {
          id: 'dong-sua-lo-b',
          hang_hoa_id: 'hh-sua',
          lo_hang_id: 'lo-sua-b',
          sl_so_sach: { s: 1, e: 1, d: [10] },
          sl_thuc_te: { s: 1, e: 1, d: [10] },
          hang_hoa: {
            id: 'hh-sua',
            ma_hang: 'SUA01',
            ten_hang: 'Sữa tươi Vinamilk 1L',
            ma_vach: '8934673100112',
            don_vi_co_so: 'Hộp',
          },
          lo_hang: { id: 'lo-sua-b', ma_lo: 'LO-SUA-MOI', han_su_dung: '2027-02-15T00:00:00.000Z' },
        },
      ],
    });

    expect(phieuChuan.dong[0].slSoSach).toBe(5);
    expect(phieuChuan.dong[1].slSoSach).toBe(0);
    expect(phieuChuan.dong[2].slSoSach).toBe(10);
    expect(phieuChuan.dong.every((d) => !Number.isNaN(d.slSoSach) && !Number.isNaN(d.chenhLech))).toBe(true);

    useKiemKePosStore.setState({
      phieuHienTai: phieuChuan,
      daSuaIds: {},
      daDemIds: {},
      hangHoaDangQuetId: null,
      dongVuaQuetId: null,
    });

    // Quét sản phẩm chỉ có 1 lô -> tự động +1 (5 -> 6)
    const kq1Lo = useKiemKePosStore.getState().quetMaVachKiemKe('8931111222233');
    expect(kq1Lo.timThay).toBe(true);
    expect(kq1Lo.soLoKhop).toBe(1);
    expect(
      useKiemKePosStore.getState().phieuHienTai!.dong.find((d) => d.id === 'dong-1lo')!.slThucTe,
    ).toBe(6);

    // Quét sản phẩm có >= 2 lô (kể cả quét mã vạch Thùng quy đổi) -> KHÔNG tự cộng bừa vào 1 lô mà gom lọc sản phẩm & focus lô FEFO gần hạn nhất!
    const kqNhieuLo = useKiemKePosStore.getState().quetMaVachKiemKe('8934673100999');
    expect(kqNhieuLo.timThay).toBe(true);
    expect(kqNhieuLo.soLoKhop).toBe(2);
    expect(useKiemKePosStore.getState().hangHoaDangQuetId).toBe('hh-sua');
    expect(useKiemKePosStore.getState().dongVuaQuetId).toBe('dong-sua-lo-a');
    expect(
      useKiemKePosStore.getState().phieuHienTai!.dong.find((d) => d.id === 'dong-sua-lo-a')!.slThucTe,
    ).toBe(0);
  });

  it('chặn đăng xuất POS khi đang có ca mở (DANG_MO) và cho phép đăng xuất sau khi đóng ca', async () => {
    const dangXuatApiSpy = vi
      .spyOn(posApi, 'dangXuat')
      .mockResolvedValue({ thongDiep: 'Đăng xuất thành công' });

    useAuthCaStore.setState({
      nguoiDung: {
        id: 'tk-1',
        tenDangNhap: 'thungan01',
        hoTen: 'Thu ngân 01',
        vaiTroMa: 'NHAN_VIEN',
        quyen: ['ban_hang.ghi'],
      },
      mayId: 'POS-01',
      caHienTai: {
        id: 'ca-dang-mo-1',
        maCa: 'CA-20261127-01',
        mayId: 'POS-01',
        quyDauCa: 500000,
        trangThai: 'DANG_MO',
        thoiGianMo: '2026-11-27T01:00:00.000Z',
      },
    });

    // Đang có ca mở -> chặn đăng xuất, giữ nguyên phiên và trả đúng thông điệp có mã ca
    const kqBiChan = await useAuthCaStore.getState().dangXuat();
    expect(kqBiChan.thanhCong).toBe(false);
    expect(kqBiChan.maLoi).toBe('DANG_MO_CA');
    expect(kqBiChan.thongDiep).toContain('CA-20261127-01');
    expect(useAuthCaStore.getState().nguoiDung).not.toBeNull();
    expect(dangXuatApiSpy).not.toHaveBeenCalled();

    // Sau khi hoàn tất kết ca (caHienTai = null) -> gọi API đăng xuất và xóa phiên
    useAuthCaStore.setState({ caHienTai: null });
    const kqThanhCong = await useAuthCaStore.getState().dangXuat();
    expect(kqThanhCong.thanhCong).toBe(true);
    expect(dangXuatApiSpy).toHaveBeenCalledTimes(1);
    expect(useAuthCaStore.getState().nguoiDung).toBeNull();
  });

  it('luồng kiểm kê POS thống nhất luôn gửi loaiKiemKe = CHI_TIET khi tạo phiên mới', async () => {
    const taoPhieuSpy = vi.spyOn(posApi, 'taoPhieuKiemKe').mockResolvedValue({
      id: 'pkk-unified-1',
      ma_phieu: 'PKK-UNIFIED-01',
      trang_thai: 'CHO_DUYET',
      ke_hoach: { loai_kiem_ke: 'CHI_TIET' },
      chi_tiet_kiem_kes: [],
    });

    await useKiemKePosStore.getState().batDauPhienKiemKe({
      khuVuc: 'Kệ đồ uống',
    });

    expect(taoPhieuSpy).toHaveBeenCalledWith({
      khuVuc: 'Kệ đồ uống',
      loaiKiemKe: 'CHI_TIET',
    });
  });

  it('phân quyền POS đọc đúng danhSachQuyen từ backend cho Thu ngân và Kiểm kho', async () => {
    const { chuanHoaNguoiDungPos, coQuyenPos } = await import(
      '../src/viewmodels/useAuthCaStore'
    );

    // Payload thực tế backend /auth/dang-nhap trả về danhSachQuyen (không có field quyen)
    const thuNganRaw = {
      id: 'tk-thu-ngan',
      tenDangNhap: 'duccoma123',
      hoTen: 'Đặng Triều Thu',
      vaiTro: 'Thu ngân',
      vaiTroMa: 'THU_NGAN',
      danhSachQuyen: ['ban_hang.ban', 'ban_hang.tich_diem', 'gia.giam_tay'],
    };
    const thuNganChuan = chuanHoaNguoiDungPos(thuNganRaw);
    expect(thuNganChuan?.quyen).toEqual(['ban_hang.ban', 'ban_hang.tich_diem', 'gia.giam_tay']);
    expect(coQuyenPos(thuNganRaw, 'ban_hang.ban')).toBe(true);
    expect(coQuyenPos(thuNganRaw, 'kiem_ke.thuc_hien')).toBe(false);
    expect(coQuyenPos(thuNganRaw, 'nhan_hang.ghi')).toBe(false);

    const kiemKhoRaw = {
      id: 'tk-kiem-kho',
      tenDangNhap: 'kiemkho01',
      hoTen: 'Trần Kiểm Kho',
      vaiTro: 'Kiểm kho',
      vaiTroMa: 'KIEM_KHO',
      danhSachQuyen: ['kiem_ke.thuc_hien', 'kho.xem', 'nhan_hang.ghi', 'don_online.xu_ly'],
    };
    const kiemKhoChuan = chuanHoaNguoiDungPos(kiemKhoRaw);
    expect(kiemKhoChuan?.quyen).toEqual([
      'kiem_ke.thuc_hien',
      'kho.xem',
      'nhan_hang.ghi',
      'don_online.xu_ly',
    ]);
    expect(coQuyenPos(kiemKhoRaw, 'ban_hang.ban')).toBe(false);
    expect(coQuyenPos(kiemKhoRaw, 'kiem_ke.thuc_hien')).toBe(true);
    expect(coQuyenPos(kiemKhoRaw, 'nhan_hang.ghi')).toBe(true);
  });

  it('tách lô nhận hàng trên POS chia thông minh theo SL đặt & chặn trùng mã lô', async () => {
    const { useNhanHangPosStore } = await import('../src/viewmodels/useNhanHangPosStore');

    // Khởi tạo 1 dòng đặt 200 cái
    useNhanHangPosStore.setState({
      donId: 'don-1',
      nccId: 'ncc-1',
      dongList: [
        {
          key: 'hh-1-0',
          hangHoaId: 'hh-1',
          maHang: 'SP-01',
          tenHang: 'Sữa tươi 180ml',
          donViCoSo: 'Hộp',
          batBuocLo: true,
          batBuocHanDung: true,
          slConLai: 200,
          slThucNhan: 200,
          slLoi: 0,
          loaiLoi: 'LOI',
          maLo: 'LO-261204-1',
          hanSuDung: '2028-04-01',
          laHangNgoaiDon: false,
        },
      ],
      loi: null,
    });

    // Trường hợp 1: Đang để đủ 200 -> bấm Tách lô tự chia đôi 100 / 100, sinh mã lô mới & để trống HSD mới
    useNhanHangPosStore.getState().tachLoDong('hh-1-0');
    const ds1 = useNhanHangPosStore.getState().dongList;
    expect(ds1.length).toBe(2);
    expect(ds1[0].slThucNhan).toBe(100);
    expect(ds1[1].slThucNhan).toBe(100);
    expect(ds1[1].maLo).not.toBe(ds1[0].maLo);
    expect(ds1[1].hanSuDung).toBe('');

    // Trường hợp 2: Sửa dòng 1 xuống 120, xóa dòng 2 rồi tách lại -> dòng mới tự điền phần còn lại 80
    useNhanHangPosStore.getState().xoaDong(ds1[1].key);
    useNhanHangPosStore.getState().capNhatDong('hh-1-0', { slThucNhan: 120 });
    useNhanHangPosStore.getState().tachLoDong('hh-1-0');
    const ds2 = useNhanHangPosStore.getState().dongList;
    expect(ds2.length).toBe(2);
    expect(ds2[0].slThucNhan).toBe(120);
    expect(ds2[1].slThucNhan).toBe(80);

    // Chặn trùng mã lô khi gửi phiếu
    useNhanHangPosStore.getState().capNhatDong(ds2[1].key, {
      maLo: ds2[0].maLo,
      hanSuDung: '2028-04-02',
    });
    const ok = await useNhanHangPosStore.getState().guiPhieuNhanHang();
    expect(ok).toBe(false);
    expect(useNhanHangPosStore.getState().loi).toContain('trùng mã lô');
  });
});
