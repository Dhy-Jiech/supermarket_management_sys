import { describe, expect, it, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { TrangThaiDanhGia, TrangThaiDonHangOnline } from '@prisma/client';
import {
  cheSoDienThoai,
  DanhGiaSanPhamService,
  THONG_DIEP_CHUA_MUA_DANH_GIA,
  THONG_DIEP_DA_DANH_GIA,
} from '../src/modules/ban-hang-online/danh-gia-san-pham.service';

const CHI_NHANH_ID = '00000000-0000-4000-8000-000000000001';
const HANG_HOA_ID = '00000000-0000-4000-8000-000000000010';
const HANG_HOA_KHAC_ID = '00000000-0000-4000-8000-000000000011';
const KHACH_HANG_ID = '00000000-0000-4000-8000-000000000020';
const TAI_KHOAN_ADMIN_ID = '00000000-0000-4000-8000-000000000099';
const DON_HOAN_THANH_1 = '00000000-0000-4000-8000-000000000101';
const DON_HOAN_THANH_2 = '00000000-0000-4000-8000-000000000102';
const DON_CHUA_HOAN_THANH = '00000000-0000-4000-8000-000000000103';

interface DonMock {
  id: string;
  chi_nhanh_id: string;
  ma_don: string;
  so_dien_thoai: string;
  ho_ten_nguoi_nhan: string;
  khach_hang_id: string | null;
  trang_thai: TrangThaiDonHangOnline;
  hoan_thanh_luc: Date | null;
  chi_tiets: { hang_hoa_id: string }[];
  khach_hang: { id: string; ho_ten: string; so_dien_thoai: string } | null;
}

function taoPrismaMock(cacDonBanDau: DonMock[]) {
  const dsDon = new Map(cacDonBanDau.map((d) => [d.id, d]));
  const dsDanhGia: any[] = [];
  let seq = 1;

  const prisma = {
    chiNhanh: {
      findFirst: vi.fn(async () => ({ id: CHI_NHANH_ID, ma: 'CN01', ten: 'KeyMart CN1' })),
      findUnique: vi.fn(async () => ({ id: CHI_NHANH_ID, ma: 'CN01', ten: 'KeyMart CN1' })),
    },
    hangHoa: {
      findFirst: vi.fn(async ({ where }: any) => {
        if (where.id === HANG_HOA_ID || where.id === HANG_HOA_KHAC_ID) {
          return {
            id: where.id,
            ma_hang: 'SP01',
            ten_hang: 'Sữa tươi Vinamilk 1L',
            hinh_anh: '/uploads/products/sua.jpg',
            nhom_hang: { ma_nhom: 'SUA', ten_nhom: 'Sữa', hinh_anh_mac_dinh: null },
          };
        }
        return null;
      }),
    },
    donHangOnline: {
      findFirst: vi.fn(async ({ where }: any) => {
        const don = dsDon.get(where.id);
        if (!don || don.chi_nhanh_id !== where.chi_nhanh_id) return null;
        return don;
      }),
      findMany: vi.fn(async ({ where }: any) => {
        return [...dsDon.values()].filter((d) => {
          if (d.chi_nhanh_id !== where.chi_nhanh_id) return false;
          if (where.trang_thai && d.trang_thai !== where.trang_thai) return false;
          if (where.so_dien_thoai && d.so_dien_thoai !== where.so_dien_thoai) return false;
          if (where.chi_tiets?.some?.hang_hoa_id) {
            if (!d.chi_tiets.some((ct) => ct.hang_hoa_id === where.chi_tiets.some.hang_hoa_id)) {
              return false;
            }
          }
          if (where.danh_gia_san_phams?.none?.hang_hoa_id) {
            const hhId = where.danh_gia_san_phams.none.hang_hoa_id;
            const daCo = dsDanhGia.some(
              (dg) => dg.don_hang_online_id === d.id && dg.hang_hoa_id === hhId,
            );
            if (daCo) return false;
          }
          return true;
        });
      }),
    },
    danhGiaSanPham: {
      findUnique: vi.fn(async ({ where }: any) => {
        const key = where.don_hang_online_id_hang_hoa_id;
        return (
          dsDanhGia.find(
            (dg) =>
              dg.don_hang_online_id === key.don_hang_online_id &&
              dg.hang_hoa_id === key.hang_hoa_id,
          ) ?? null
        );
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        return (
          dsDanhGia.find(
            (dg) => dg.id === where.id && dg.chi_nhanh_id === where.chi_nhanh_id,
          ) ?? null
        );
      }),
      create: vi.fn(async ({ data }: any) => {
        const don = dsDon.get(data.don_hang_online_id)!;
        const moi = {
          id: `00000000-0000-4000-8000-00000000090${seq++}`,
          ...data,
          phan_hoi_cua_hang: null,
          phan_hoi_luc: null,
          nguoi_phan_hoi_id: null,
          tao_luc: new Date('2026-12-23T01:00:00Z'),
          cap_nhat_luc: new Date('2026-12-23T01:00:00Z'),
          phien_ban: 1,
          don_hang_online: {
            ma_don: don.ma_don,
            ho_ten_nguoi_nhan: don.ho_ten_nguoi_nhan,
            so_dien_thoai: don.so_dien_thoai,
          },
          khach_hang: don.khach_hang,
          hang_hoa: {
            ma_hang: 'SP01',
            ten_hang: 'Sữa tươi Vinamilk 1L',
            hinh_anh: '/uploads/products/sua.jpg',
            nhom_hang: { ma_nhom: 'SUA', ten_nhom: 'Sữa', hinh_anh_mac_dinh: null },
          },
          nguoi_phan_hoi: null,
        };
        dsDanhGia.push(moi);
        return moi;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const dg = dsDanhGia.find((x) => x.id === where.id);
        if (!dg) throw new Error('Not found');
        if (data.trang_thai) dg.trang_thai = data.trang_thai;
        if (data.phan_hoi_cua_hang !== undefined) {
          dg.phan_hoi_cua_hang = data.phan_hoi_cua_hang;
          dg.phan_hoi_luc = data.phan_hoi_luc;
          dg.nguoi_phan_hoi_id = data.nguoi_phan_hoi_id;
          dg.nguoi_phan_hoi = { ho_ten: 'Quản lý KeyMart' };
        }
        dg.phien_ban += 1;
        return dg;
      }),
      groupBy: vi.fn(async ({ where }: any) => {
        const filtered = dsDanhGia.filter(
          (dg) =>
            dg.chi_nhanh_id === where.chi_nhanh_id &&
            dg.hang_hoa_id === where.hang_hoa_id &&
            dg.trang_thai === where.trang_thai,
        );
        const dem = new Map<number, number>();
        for (const r of filtered) {
          dem.set(r.so_sao, (dem.get(r.so_sao) ?? 0) + 1);
        }
        return [...dem.entries()].map(([so_sao, count]) => ({
          so_sao,
          _count: { _all: count },
        }));
      }),
      count: vi.fn(async ({ where }: any) => {
        return dsDanhGia.filter((dg) => {
          if (where.chi_nhanh_id && dg.chi_nhanh_id !== where.chi_nhanh_id) return false;
          if (where.hang_hoa_id && dg.hang_hoa_id !== where.hang_hoa_id) return false;
          if (where.trang_thai && dg.trang_thai !== where.trang_thai) return false;
          if (where.so_sao && dg.so_sao !== where.so_sao) return false;
          if (where.phan_hoi_cua_hang === null && dg.phan_hoi_cua_hang !== null) return false;
          return true;
        }).length;
      }),
      findMany: vi.fn(async ({ where }: any) => {
        return dsDanhGia.filter((dg) => {
          if (where.chi_nhanh_id && dg.chi_nhanh_id !== where.chi_nhanh_id) return false;
          if (where.hang_hoa_id && dg.hang_hoa_id !== where.hang_hoa_id) return false;
          if (where.trang_thai && dg.trang_thai !== where.trang_thai) return false;
          if (where.so_sao && dg.so_sao !== where.so_sao) return false;
          return true;
        });
      }),
      aggregate: vi.fn(async ({ where }: any) => {
        const filtered = dsDanhGia.filter(
          (dg) =>
            dg.chi_nhanh_id === where.chi_nhanh_id &&
            dg.trang_thai === where.trang_thai,
        );
        if (filtered.length === 0) return { _avg: { so_sao: null } };
        const sum = filtered.reduce((acc, x) => acc + x.so_sao, 0);
        return { _avg: { so_sao: sum / filtered.length } };
      }),
    },
  };

  return { prisma, dsDanhGia };
}

function taoDonMau(): DonMock[] {
  return [
    {
      id: DON_HOAN_THANH_1,
      chi_nhanh_id: CHI_NHANH_ID,
      ma_don: 'DHO-001',
      so_dien_thoai: '0987654123',
      ho_ten_nguoi_nhan: 'Nguyễn Văn A',
      khach_hang_id: KHACH_HANG_ID,
      trang_thai: TrangThaiDonHangOnline.HOAN_THANH,
      hoan_thanh_luc: new Date('2026-12-22T10:00:00Z'),
      chi_tiets: [{ hang_hoa_id: HANG_HOA_ID }],
      khach_hang: { id: KHACH_HANG_ID, ho_ten: 'Nguyễn Văn A', so_dien_thoai: '0987654123' },
    },
    {
      id: DON_HOAN_THANH_2,
      chi_nhanh_id: CHI_NHANH_ID,
      ma_don: 'DHO-002',
      so_dien_thoai: '0912345678',
      ho_ten_nguoi_nhan: 'Trần Thị B',
      khach_hang_id: KHACH_HANG_ID,
      trang_thai: TrangThaiDonHangOnline.HOAN_THANH,
      hoan_thanh_luc: new Date('2026-12-22T12:00:00Z'),
      chi_tiets: [{ hang_hoa_id: HANG_HOA_ID }],
      khach_hang: { id: KHACH_HANG_ID, ho_ten: 'Trần Thị B', so_dien_thoai: '0912345678' },
    },
    {
      id: DON_CHUA_HOAN_THANH,
      chi_nhanh_id: CHI_NHANH_ID,
      ma_don: 'DHO-003',
      so_dien_thoai: '0987654123',
      ho_ten_nguoi_nhan: 'Nguyễn Văn A',
      khach_hang_id: KHACH_HANG_ID,
      trang_thai: TrangThaiDonHangOnline.DANG_GIAO,
      hoan_thanh_luc: null,
      chi_tiets: [{ hang_hoa_id: HANG_HOA_ID }],
      khach_hang: { id: KHACH_HANG_ID, ho_ten: 'Nguyễn Văn A', so_dien_thoai: '0987654123' },
    },
  ];
}

describe('DanhGiaSanPhamService - Đánh giá sản phẩm Online (chỉ khách đã mua & HOAN_THANH)', () => {
  it('ẩn một phần số điện thoại đúng định dạng bảo mật', () => {
    expect(cheSoDienThoai('0987654123')).toBe('098***123');
    expect(cheSoDienThoai('091234')).toBe('0***4');
  });

  it('Trường hợp 1: chưa mua hàng (sai SĐT hoặc sản phẩm không có trong đơn) bị chặn 403 Forbidden', async () => {
    const { prisma } = taoPrismaMock(taoDonMau());
    const service = new DanhGiaSanPhamService(prisma as any);

    // Sai số điện thoại
    await expect(
      service.taoDanhGiaSanPham({
        donHangOnlineId: DON_HOAN_THANH_1,
        hangHoaId: HANG_HOA_ID,
        soDienThoai: '0900000000',
        soSao: 5,
        noiDung: 'Cố tình đánh giá hộ đơn người khác',
      }),
    ).rejects.toMatchObject({
      status: 403,
      response: expect.objectContaining({ thongDiep: THONG_DIEP_CHUA_MUA_DANH_GIA }),
    });
    expect(ForbiddenException).toBeDefined();

    // Sản phẩm không có trong đơn hàng
    await expect(
      service.taoDanhGiaSanPham({
        donHangOnlineId: DON_HOAN_THANH_1,
        hangHoaId: HANG_HOA_KHAC_ID,
        soDienThoai: '0987654123',
        soSao: 5,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('Trường hợp 2: đơn chưa ở trạng thái HOAN_THANH (VD: DANG_GIAO) bị chặn 403 Forbidden', async () => {
    const { prisma } = taoPrismaMock(taoDonMau());
    const service = new DanhGiaSanPhamService(prisma as any);

    await expect(
      service.taoDanhGiaSanPham({
        donHangOnlineId: DON_CHUA_HOAN_THANH,
        hangHoaId: HANG_HOA_ID,
        soDienThoai: '0987654123',
        soSao: 4,
        noiDung: 'Hàng đang giao chưa nhận nhưng đánh giá trước',
      }),
    ).rejects.toMatchObject({
      status: 403,
      response: expect.objectContaining({ thongDiep: THONG_DIEP_CHUA_MUA_DANH_GIA }),
    });
  });

  it('Trường hợp 3: đơn HOAN_THANH gửi đánh giá thành công, che SĐT và tính đúng điểm trung bình & phân bổ sao', async () => {
    const { prisma } = taoPrismaMock(taoDonMau());
    const service = new DanhGiaSanPhamService(prisma as any);

    // Kiểm tra đủ điều kiện trước khi gửi
    const dkTruoc = await service.kiemTraDuDieuKienDanhGia(HANG_HOA_ID, '0987654123');
    expect(dkTruoc.duDieuKien).toBe(true);
    expect(dkTruoc.danhSachDon).toHaveLength(1);
    expect(dkTruoc.danhSachDon[0].maDon).toBe('DHO-001');

    // Khách 1 gửi 5 sao kèm nhận xét
    const dg1 = await service.taoDanhGiaSanPham({
      donHangOnlineId: DON_HOAN_THANH_1,
      hangHoaId: HANG_HOA_ID,
      soDienThoai: '+84 987 654 123',
      soSao: 5,
      noiDung: 'Sữa rất tươi, hạn sử dụng dài, giao hàng nhanh!',
    });
    expect(dg1.soDienThoaiAn).toBe('098***123');
    expect(dg1.daMuaHang).toBe(true);

    // Khách 2 gửi 4 sao (chỉ chọn sao, không nhập nội dung)
    const dg2 = await service.taoDanhGiaSanPham({
      donHangOnlineId: DON_HOAN_THANH_2,
      hangHoaId: HANG_HOA_ID,
      soDienThoai: '0912345678',
      soSao: 4,
    });
    expect(dg2.noiDung).toBeNull();

    // Kiểm tra điểm trung bình (5+4)/2 = 4.5 và phân bổ sao
    const tongHop = await service.layDanhGiaSanPhamStorefront(HANG_HOA_ID, {});
    expect(tongHop.tongLuot).toBe(2);
    expect(tongHop.diemTrungBinh).toBe(4.5);
    expect(tongHop.phanBoSao).toEqual({ 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 });

    // Sau khi đánh giá thì đơn DHO-001 không còn nằm trong danh sách đủ điều kiện nữa
    const dkSau = await service.kiemTraDuDieuKienDanhGia(HANG_HOA_ID, '0987654123');
    expect(dkSau.duDieuKien).toBe(false);
  });

  it('Trường hợp 4: gửi đánh giá lần 2 cho cùng (don_hang_online_id, hang_hoa_id) bị chặn 409 Conflict', async () => {
    const { prisma } = taoPrismaMock(taoDonMau());
    const service = new DanhGiaSanPhamService(prisma as any);

    await service.taoDanhGiaSanPham({
      donHangOnlineId: DON_HOAN_THANH_1,
      hangHoaId: HANG_HOA_ID,
      soDienThoai: '0987654123',
      soSao: 5,
      noiDung: 'Sản phẩm rất tốt, đáng mua!',
    });

    await expect(
      service.taoDanhGiaSanPham({
        donHangOnlineId: DON_HOAN_THANH_1,
        hangHoaId: HANG_HOA_ID,
        soDienThoai: '0987654123',
        soSao: 3,
        noiDung: 'Gửi đánh giá lần thứ 2 cho cùng đơn',
      }),
    ).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ thongDiep: THONG_DIEP_DA_DANH_GIA }),
    });
    expect(ConflictException).toBeDefined();
  });

  it('kiểm tra nội dung ngắn hơn 5 ký tự (khi có nhập) trả 400 BadRequest', async () => {
    const { prisma } = taoPrismaMock(taoDonMau());
    const service = new DanhGiaSanPhamService(prisma as any);

    await expect(
      service.taoDanhGiaSanPham({
        donHangOnlineId: DON_HOAN_THANH_1,
        hangHoaId: HANG_HOA_ID,
        soDienThoai: '0987654123',
        soSao: 5,
        noiDung: 'Tốt',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('Quản lý ẩn (DA_AN) đánh giá thì tự động loại khỏi điểm TB và phản hồi được lưu đúng', async () => {
    const { prisma } = taoPrismaMock(taoDonMau());
    const service = new DanhGiaSanPhamService(prisma as any);

    const dg1 = await service.taoDanhGiaSanPham({
      donHangOnlineId: DON_HOAN_THANH_1,
      hangHoaId: HANG_HOA_ID,
      soDienThoai: '0987654123',
      soSao: 5,
      noiDung: 'Sản phẩm chất lượng tốt!',
    });
    const dg2 = await service.taoDanhGiaSanPham({
      donHangOnlineId: DON_HOAN_THANH_2,
      hangHoaId: HANG_HOA_ID,
      soDienThoai: '0912345678',
      soSao: 1,
      noiDung: 'Bình luận spam cần quản lý ẩn',
    });

    // Trước khi ẩn: (5+1)/2 = 3.0
    let tongHop = await service.layDanhGiaSanPhamStorefront(HANG_HOA_ID, {});
    expect(tongHop.diemTrungBinh).toBe(3);

    // Quản lý ẩn dg2 và trả lời dg1
    await service.capNhatTrangThaiDanhGia(CHI_NHANH_ID, dg2.id, TrangThaiDanhGia.DA_AN);
    const daTraLoi = await service.phanHoiDanhGia(
      CHI_NHANH_ID,
      TAI_KHOAN_ADMIN_ID,
      dg1.id,
      'KeyMart cảm ơn bạn đã ủng hộ!',
    );
    expect(daTraLoi.phanHoiCuaHang).toBe('KeyMart cảm ơn bạn đã ủng hộ!');

    // Sau khi ẩn: chỉ còn dg1 (5 sao)
    tongHop = await service.layDanhGiaSanPhamStorefront(HANG_HOA_ID, {});
    expect(tongHop.tongLuot).toBe(1);
    expect(tongHop.diemTrungBinh).toBe(5);
    expect(tongHop.items[0].phanHoiCuaHang).toBe('KeyMart cảm ơn bạn đã ủng hộ!');

    const qtList = await service.layDanhSachDanhGiaQuanTri(CHI_NHANH_ID, {});
    expect(qtList.thongKe.tongDanhGia).toBe(2);
    expect(qtList.thongKe.daAn).toBe(1);
    expect(qtList.thongKe.chuaPhanHoi).toBe(1);
    expect(qtList.thongKe.diemTrungBinh).toBe(5);
  });
});

