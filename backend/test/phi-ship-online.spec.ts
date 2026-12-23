import { afterEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import {
  HinhThucNhanHangOnline,
  PhuongThucThanhToanOnline,
  TrangThaiDonHangOnline,
  TrangThaiThanhToanOnline,
} from '@prisma/client';
import {
  DinhViBanDoService,
  taoDanhSachTruyVanDiaChiVn,
} from '../src/common/services/dinh-vi-ban-do.service';
import { BanHangOnlineService } from '../src/modules/ban-hang-online/ban-hang-online.service';
import { layNgayHienTaiVn } from '@sieuthi/shared';

function taoMockCauHinh(override: Record<string, string> = {}) {
  const macDinh: Record<string, string> = {
    dia_chi_cua_hang: '128 Nguyễn Đình Chiểu, Quận 1, TP.HCM',
    vi_do_cua_hang: '10.7867',
    kinh_do_cua_hang: '106.6968',
    phi_ship_co_ban: '15000',
    km_co_ban: '2',
    don_gia_moi_km: '5000',
    ban_kinh_toi_da_km: '15',
    nguong_mien_phi_ship: '200000',
    'diem.so_tien_moi_diem': '10000',
    'qr.thoi_gian_hieu_luc_phut': '15',
    ...override,
  };
  return Object.entries(macDinh).map(([ten_tham_so, gia_tri]) => ({
    ten_tham_so,
    gia_tri,
  }));
}

function taoBanHangOnlineServiceMock(
  khoangCachKm: number | null,
  cauHinhOverride: Record<string, string> = {},
) {
  const createdOrders: any[] = [];
  const createdQrs: any[] = [];
  const createdIdempotency: any[] = [];

  const hangHoaMau = {
    id: '00000000-0000-4000-8000-000000000010',
    ma_hang: 'SP01',
    ten_hang: 'Sữa tươi 1L',
    hinh_anh: null,
    loai_hang: 'THUONG',
    don_vi_co_so: 'Hộp',
    trang_thai: 'DANG_BAN',
    hien_thi_online: true,
    da_xoa_luc: null,
    da_xoa_vinh_vien_luc: null,
    nhom_hang_id: 'nhom-1',
    nhom_hang: {
      id: 'nhom-1',
      ma_nhom: 'SUA',
      ten_nhom: 'Sữa',
      hinh_anh_mac_dinh: null,
      trang_thai: 'HOAT_DONG',
      da_xoa_luc: null,
    },
    don_vi_quy_dois: [
      {
        id: '00000000-0000-4000-8000-000000000020',
        ma_dv: 'HOP',
        ten_dv: 'Hộp',
        he_so_quy_doi: 1,
        la_co_so: true,
        gia_ban: BigInt(50000),
      },
    ],
    combo_root: null,
  };

  const prisma: any = {
    chiNhanh: {
      findUnique: vi.fn().mockResolvedValue({ id: 'cn-1', ma: 'CN01', ten: 'KeyMart' }),
      findFirst: vi.fn().mockResolvedValue({ id: 'cn-1', ma: 'CN01', ten: 'KeyMart' }),
    },
    cauHinh: {
      findMany: vi.fn().mockResolvedValue(taoMockCauHinh(cauHinhOverride)),
    },
    khoaChongTrung: {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockImplementation(async (args) => {
        createdIdempotency.push(args);
        return args.data;
      }),
      upsert: vi.fn().mockImplementation(async (args) => {
        createdIdempotency.push(args);
        return args.create;
      }),
    },
    loHang: {
      findMany: vi.fn().mockResolvedValue([
        {
          hang_hoa_id: hangHoaMau.id,
          so_luong_ton: 50,
          han_su_dung: new Date('2099-01-01'),
        },
      ]),
      groupBy: vi.fn().mockResolvedValue([
        {
          hang_hoa_id: hangHoaMau.id,
          _sum: { so_luong_ton: 50 },
        },
      ]),
    },
    chiTietDonHangOnline: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({}),
    },
    khuyenMai: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    combo: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    hangHoa: {
      findMany: vi.fn().mockResolvedValue([hangHoaMau]),
    },
    khachHang: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
    chuyenKhoanQR: {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockImplementation(async ({ data }) => {
        createdQrs.push(data);
        return { id: 'qr-1', ...data };
      }),
    },
    canhBao: {
      create: vi.fn().mockResolvedValue({}),
    },
    suKienOutbox: {
      create: vi.fn().mockResolvedValue({}),
    },
    donHangOnline: {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockImplementation(async ({ data }) => {
        const record = {
          id: 'don-1',
          ...data,
          tao_luc: new Date('2026-12-22T15:00:00.000Z'),
        };
        createdOrders.push(record);
        return record;
      }),
      findFirst: vi.fn().mockImplementation(async () => {
        const d = createdOrders[0];
        if (!d) return null;
        return {
          ...d,
          hoa_don: null,
          chuyen_khoan_qrs: createdQrs.map((q) => ({
            id: 'qr-1',
            ...q,
            thoi_gian_het_han: q.thoi_gian_het_han,
          })),
          chi_tiets: [],
        };
      }),
    },
    $queryRaw: vi.fn().mockResolvedValue([]),
    $transaction: vi.fn().mockImplementation(async (cb) => cb(prisma)),
  };

  const khoService: any = {};
  const dichVuThanhToan: any = {
    taoQRDong: vi.fn().mockImplementation(async (soTien: number, noiDung: string) => ({
      duongDanAnhQr: `https://qr.sepay.vn/img?amount=${soTien}&des=${noiDung}`,
    })),
  };
  const realtimeGateway: any = {
    phatSuKienDonOnline: vi.fn(),
    phatThongBaoQuanTri: vi.fn(),
  };

  const dinhViBanDo: any = {
    timToaDoTuDiaChi: vi.fn().mockImplementation(async () =>
      khoangCachKm === null
        ? null
        : { viDo: 10.82, kinhDo: 106.68, diaChiDayDu: 'Địa chỉ giả lập TP.HCM' },
    ),
    layDiaChiTuToaDo: vi.fn().mockResolvedValue('128 Nguyễn Đình Chiểu, Quận 1'),
    tinhQuangDuongKm: vi.fn().mockImplementation(async () => ({
      khoangCachKm: khoangCachKm ?? 0,
      nguon: 'OSRM',
    })),
  };

  const service = new BanHangOnlineService(
    prisma,
    khoService,
    dichVuThanhToan,
    realtimeGateway,
    dinhViBanDo,
  );

  return { service, prisma, createdOrders, createdQrs, dichVuThanhToan, dinhViBanDo };
}

describe('DinhViBanDoService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('trả khoảng cách đường bộ từ OSRM khi phản hồi hợp lệ', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ code: 'Ok', routes: [{ distance: 4320 }] }),
      }),
    );

    const svc = new DinhViBanDoService();
    const kq = await svc.tinhQuangDuongKm(
      { viDo: 10.7867, kinhDo: 106.6968 },
      { viDo: 10.81, kinhDo: 106.71 },
    );
    expect(kq).toEqual({ khoangCachKm: 4.32, nguon: 'OSRM' });
  });

  it('tự động fallback sang Haversine × 1.25 khi OSRM lỗi hoặc timeout', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ETIMEDOUT')));

    const svc = new DinhViBanDoService();
    const kq = await svc.tinhQuangDuongKm(
      { viDo: 10.7867, kinhDo: 106.6968 },
      { viDo: 10.7725, kinhDo: 106.698 },
    );
    expect(kq.nguon).toBe('HAVERSINE');
    expect(kq.khoangCachKm).toBeGreaterThan(1.5);
    expect(kq.khoangCachKm).toBeLessThan(3);
  });

  it('timToaDoTuDiaChi trả về tọa độ từ Nominatim và cache kết quả', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        { lat: '10.77254', lon: '106.69802', display_name: 'Chợ Bến Thành, Quận 1, TP.HCM' },
      ],
    });
    vi.stubGlobal('fetch', fetchMock);

    const svc = new DinhViBanDoService();
    const kq1 = await svc.timToaDoTuDiaChi('Chợ Bến Thành, Quận 1');
    const kq2 = await svc.timToaDoTuDiaChi('  chợ bến thành, quận 1  ');

    expect(kq1).toEqual({
      viDo: 10.77254,
      kinhDo: 106.69802,
      diaChiDayDu: 'Chợ Bến Thành, Quận 1, TP.HCM',
    });
    expect(kq2).toEqual(kq1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('timToaDoTuDiaChi trả null khi Nominatim không tìm thấy kết quả', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => [] }),
    );
    const svc = new DinhViBanDoService();
    expect(await svc.timToaDoTuDiaChi('Hẻm không tồn tại XYZ')).toBeNull();
  });
});

describe('BanHangOnlineService - Phí vận chuyển theo khoảng cách', () => {
  it('tinhPhiShipOnline trả 0đ cho NHAN_TAI_QUAY', async () => {
    const { service } = taoBanHangOnlineServiceMock(10);
    const kq = await service.tinhPhiShipOnline({
      tongTienHang: 100000,
      hinhThucNhan: HinhThucNhanHangOnline.NHAN_TAI_QUAY,
      diaChi: 'Địa chỉ rất xa',
    });
    expect(kq.phiShip).toBe(0);
    expect(kq.duocMienPhiShip).toBe(true);
    expect(kq.vuotBanKinh).toBe(false);
  });

  it('tinhPhiShipOnline tính đúng phụ phí theo km và vượt bán kính', async () => {
    const { service: svc5km } = taoBanHangOnlineServiceMock(5);
    const kq5 = await svc5km.tinhPhiShipOnline({
      viDo: 10.82,
      kinhDo: 106.68,
      tongTienHang: 120000,
    });
    // 15000 + (5 - 2) * 5000 = 30000
    expect(kq5.khoangCachKm).toBe(5);
    expect(kq5.phiShip).toBe(30000);
    expect(kq5.vuotBanKinh).toBe(false);
    expect(kq5.conThieuDeMienPhi).toBe(80000);

    const { service: svcXa } = taoBanHangOnlineServiceMock(18.5);
    const kqXa = await svcXa.tinhPhiShipOnline({
      viDo: 10.95,
      kinhDo: 106.8,
      tongTienHang: 500000,
    });
    expect(kqXa.vuotBanKinh).toBe(true);
    expect(kqXa.khoangCachKm).toBe(18.5);
  });

  it('tinhPhiShipOnline fallback mềm về phí cơ bản khi Nominatim không định vị được', async () => {
    const { service } = taoBanHangOnlineServiceMock(null);
    const kq = await service.tinhPhiShipOnline({
      diaChi: 'Hẻm nhỏ chưa có trên bản đồ',
      tongTienHang: 100000,
    });
    expect(kq.khoangCachKm).toBeNull();
    expect(kq.phiShip).toBe(15000);
    expect(kq.vuotBanKinh).toBe(false);
  });

  it('taoDonHangOnline tự tính lại phí ship + tổng tiền + QR SePay phía server', async () => {
    const { service, createdOrders, dichVuThanhToan } = taoBanHangOnlineServiceMock(6);
    const don = await service.taoDonHangOnline('idem-ship-1', {
      hoTenNguoiNhan: 'Nguyễn Văn A',
      soDienThoai: '0901234567',
      hinhThucNhan: HinhThucNhanHangOnline.GIAO_TAN_NOI,
      diaChiGiao: '123 Lê Lợi, Quận 1, TP.HCM',
      viDoGiao: 10.82,
      kinhDoGiao: 106.68,
      ngayMuonNhan: layNgayHienTaiVn(),
      phuongThucThanhToan: PhuongThucThanhToanOnline.SEPAY_QR,
      dong: [
        {
          hangHoaId: '00000000-0000-4000-8000-000000000010',
          donViId: '00000000-0000-4000-8000-000000000020',
          soLuong: 2, // 2 * 50000 = 100000
        },
      ],
    });

    // 6 km -> 15000 + (6 - 2) * 5000 = 35000 -> tong = 135000
    expect(Number(createdOrders[0].phi_giao_hang)).toBe(35000);
    expect(Number(createdOrders[0].tong_thanh_toan)).toBe(135000);
    expect(createdOrders[0].khoang_cach_km).toBe(6);
    expect(createdOrders[0].vi_do_giao).toBe(10.82);
    expect(createdOrders[0].kinh_do_giao).toBe(106.68);
    expect(dichVuThanhToan.taoQRDong).toHaveBeenCalledWith(135000, expect.any(String));
    expect(don.khoangCachKm).toBe(6);
    expect(don.phiGiaoHang).toBe(35000);
    expect(don.tongThanhToan).toBe(135000);
    expect(don.trangThai).toBe(TrangThaiDonHangOnline.CHO_XAC_NHAN);
    expect(don.trangThaiThanhToan).toBe(TrangThaiThanhToanOnline.CHO_THANH_TOAN);
  });

  it('taoDonHangOnline chặn HTTP 400 khi vượt bán kính giao hàng tối đa', async () => {
    const { service, createdOrders } = taoBanHangOnlineServiceMock(16.2);
    await expect(
      service.taoDonHangOnline('idem-ship-far', {
        hoTenNguoiNhan: 'Trần Thị B',
        soDienThoai: '0909876543',
        hinhThucNhan: HinhThucNhanHangOnline.GIAO_TAN_NOI,
        diaChiGiao: 'Rất xa cửa hàng',
        viDoGiao: 10.95,
        kinhDoGiao: 106.85,
        ngayMuonNhan: layNgayHienTaiVn(),
        phuongThucThanhToan: PhuongThucThanhToanOnline.COD,
        dong: [
          {
            hangHoaId: '00000000-0000-4000-8000-000000000010',
            donViId: '00000000-0000-4000-8000-000000000020',
            soLuong: 1,
          },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(createdOrders).toHaveLength(0);
  });

  it('taoDonHangOnline đặt phi_giao_hang = 0 khi chọn NHAN_TAI_QUAY', async () => {
    const { service, createdOrders } = taoBanHangOnlineServiceMock(25);
    const don = await service.taoDonHangOnline('idem-ship-pickup', {
      hoTenNguoiNhan: 'Lê Văn C',
      soDienThoai: '0912345678',
      hinhThucNhan: HinhThucNhanHangOnline.NHAN_TAI_QUAY,
      ngayMuonNhan: layNgayHienTaiVn(),
      phuongThucThanhToan: PhuongThucThanhToanOnline.COD,
      dong: [
        {
          hangHoaId: '00000000-0000-4000-8000-000000000010',
          donViId: '00000000-0000-4000-8000-000000000020',
          soLuong: 1,
        },
      ],
    });
    expect(Number(createdOrders[0].phi_giao_hang)).toBe(0);
    expect(Number(createdOrders[0].tong_thanh_toan)).toBe(50000);
    expect(don.khoangCachKm).toBeNull();
  });

  it('taoDanhSachTruyVanDiaChiVn rút gọn đúng địa chỉ chi tiết Việt Nam có số nhà, ngõ, thôn', () => {
    const danhSach = taoDanhSachTruyVanDiaChiVn(
      'Số 64, Ngõ 54 Tây Tựu, Thôn Thượng, Phường Tây Tựu , Hà Nội',
    );
    expect(danhSach[0]).toBe(
      'Số 64, Ngõ 54 Tây Tựu, Thôn Thượng, Phường Tây Tựu, Hà Nội',
    );
    expect(danhSach).toContain('Phường Tây Tựu, Hà Nội');
    expect(danhSach.length).toBeLessThanOrEqual(4);
  });

  it('timToaDoTuDiaChi tự động fallback sang cấp hành chính khi địa chỉ quá chi tiết không khớp trên Nominatim', async () => {
    const service = new DinhViBanDoService();
    const goiMang: string[] = [];

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      goiMang.push(decodeURIComponent(url));
      if (url.includes('Ph%C6%B0%E1%BB%9Dng%20T%C3%A2y%20T%E1%BB%B1u%2C%20H%C3%A0%20N%E1%BB%99i') && !url.includes('Ng%C3%B5') && !url.includes('Th%C3%B4n')) {
        return new Response(
          JSON.stringify([
            {
              lat: '21.0581234',
              lon: '105.7356789',
              display_name: 'Phường Tây Tựu, Bắc Từ Liêm, Hà Nội, Việt Nam',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    try {
      const kq = await service.timToaDoTuDiaChi(
        'Số 64, Ngõ 54 Tây Tựu, Thôn Thượng, Phường Tây Tựu , Hà Nội',
      );
      expect(kq).not.toBeNull();
      expect(kq!.viDo).toBeCloseTo(21.0581234, 5);
      expect(kq!.kinhDo).toBeCloseTo(105.7356789, 5);
      expect(kq!.laToaDoGanDung).toBe(true);
      expect(goiMang.length).toBeGreaterThanOrEqual(2);
    } finally {
      fetchMock.mockRestore();
    }
  });
});
