import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { posDb } from '../src/models/db/posDexie';
import { taoNoiDungInK80 } from '../src/models/devices/thietBi';
import { danhMucPosRepo } from '../src/models/repositories/danhMucKhoRepository';
import { posApi } from '../src/models/services/posApi';
import type { BanChupDanhMucPos } from '../src/models/types';
import { boDauTiengViet } from '../src/models/utils/chuanHoa';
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
    expect(useGioHangStore.getState().loiNghiepVu).toContain('UR-KH-17');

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
});
