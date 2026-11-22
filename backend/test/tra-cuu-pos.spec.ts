import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { DanhMucController } from '../src/modules/danh-muc/danh-muc.controller';
import { QuyenGuard } from '../src/common/guards/quyen.guard';
import { LoaiHang, TrangThaiLo } from '@prisma/client';

const KHOA_NHAY_CAM = new Set([
  'giaNhap',
  'gia_nhap',
  'giaVon',
  'gia_von',
  'loiNhuan',
  'loi_nhuan',
  'donGiaNcc',
  'don_gia_ncc',
]);

function timKhoaNhayCam(obj: unknown, path = ''): string[] {
  if (!obj || typeof obj !== 'object') return [];
  if (Array.isArray(obj)) {
    return obj.flatMap((item, idx) => timKhoaNhayCam(item, `${path}[${idx}]`));
  }
  const ketQua: string[] = [];
  for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
    const curPath = path ? `${path}.${key}` : key;
    if (KHOA_NHAY_CAM.has(key)) {
      ketQua.push(curPath);
    }
    ketQua.push(...timKhoaNhayCam(val, curPath));
  }
  return ketQua;
}

describe('Tra cứu Hàng hóa & Tồn kho trên POS (Chỉ đọc, FEFO, Bảo mật)', () => {
  let prisma: PrismaService;
  let danhMucService: DanhMucService;

  let chiNhanhId: string;
  let nhomId: string;
  let hangConHangId: string;
  let hangSapHetId: string;
  let hangHetHangId: string;
  let maVachThung: string;
  let maHangConHang: string;
  const suffix = Date.now();

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    danhMucService = new DanhMucService(prisma);

    const cn = await prisma.chiNhanh.findFirst();
    chiNhanhId = cn!.id;

    const nhom = await danhMucService.taoNhom(chiNhanhId, 'admin', {
      maNhom: `NH_POS_TC_${suffix}`,
      tenNhom: `Sữa & Đồ uống TC ${suffix}`,
    });
    nhomId = nhom.id;

    // 1) Sản phẩm CÒN HÀNG (tonToiThieu = 5, 2 lô còn hạn: 10 + 18 = 28 Hộp = 2 Thùng + 4 Hộp, 1 lô đã hết hạn = 50 Hộp phải bị loại)
    maHangConHang = `TC_SUA_${suffix}`;
    maVachThung = `89399001${String(suffix).slice(-5)}`;
    const spCon = await danhMucService.taoHangHoa(chiNhanhId, 'admin', {
      maHang: maHangConHang,
      tenHang: `Sữa tươi tiệt trùng TC ${suffix}`,
      nhomHangId: nhomId,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Hộp',
      maVach: `89399002${String(suffix).slice(-5)}`,
      giaBanCoSo: 12000,
      tonToiThieu: 5,
      donViQuyDoiList: [
        {
          maDv: 'THUNG',
          tenDv: 'Thùng 12',
          heSoQuyDoi: 12,
          maVach: maVachThung,
          giaBan: 135000,
        },
      ],
    });
    hangConHangId = spCon.id;

    const ngayMai = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const thangSau = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const homQua = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

    await prisma.loHang.createMany({
      data: [
        {
          chi_nhanh_id: chiNhanhId,
          hang_hoa_id: hangConHangId,
          ma_lo: `LO_SAU_${suffix}`,
          han_su_dung: thangSau,
          so_luong_ton: 18,
          gia_von: BigInt(8500),
          trang_thai: TrangThaiLo.CON_HAN,
        },
        {
          chi_nhanh_id: chiNhanhId,
          hang_hoa_id: hangConHangId,
          ma_lo: `LO_GAN_${suffix}`,
          han_su_dung: ngayMai,
          so_luong_ton: 10,
          gia_von: BigInt(8200),
          trang_thai: TrangThaiLo.CAN_DATE_1,
        },
        {
          chi_nhanh_id: chiNhanhId,
          hang_hoa_id: hangConHangId,
          ma_lo: `LO_HETHAN_${suffix}`,
          han_su_dung: homQua,
          so_luong_ton: 50,
          gia_von: BigInt(8000),
          trang_thai: TrangThaiLo.CON_HAN,
        },
      ],
    });

    // 2) Sản phẩm SẮP HẾT (tonToiThieu = 10, tồn khả dụng = 4)
    const spSapHet = await danhMucService.taoHangHoa(chiNhanhId, 'admin', {
      maHang: `TC_TRA_${suffix}`,
      tenHang: `Trà xanh đóng chai TC ${suffix}`,
      nhomHangId: nhomId,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Chai',
      maVach: `89399003${String(suffix).slice(-5)}`,
      giaBanCoSo: 10000,
      tonToiThieu: 10,
    });
    hangSapHetId = spSapHet.id;

    await prisma.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: hangSapHetId,
        ma_lo: `LO_TRA_${suffix}`,
        han_su_dung: thangSau,
        so_luong_ton: 4,
        gia_von: BigInt(6500),
        trang_thai: TrangThaiLo.CON_HAN,
      },
    });

    // 3) Sản phẩm HẾT HÀNG (không có lô tồn > 0)
    const spHet = await danhMucService.taoHangHoa(chiNhanhId, 'admin', {
      maHang: `TC_BANH_${suffix}`,
      tenHang: `Bánh quy bơ TC ${suffix}`,
      nhomHangId: nhomId,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Gói',
      maVach: `89399004${String(suffix).slice(-5)}`,
      giaBanCoSo: 25000,
      tonToiThieu: 5,
    });
    hangHetHangId = spHet.id;
  });

  afterAll(async () => {
    const hangIds = [hangConHangId, hangSapHetId, hangHetHangId].filter(Boolean);
    if (hangIds.length > 0) {
      await prisma.loHang.deleteMany({
        where: { hang_hoa_id: { in: hangIds } },
      });
      await prisma.donViQuyDoi.deleteMany({
        where: { hang_hoa_id: { in: hangIds } },
      });
      await prisma.hangHoa.deleteMany({
        where: { id: { in: hangIds } },
      });
    }
    if (nhomId) {
      await prisma.nhomHang.deleteMany({ where: { id: nhomId } });
    }
    await prisma.$disconnect();
  });

  it('1. Lấy danh mục cho bộ lọc POS trả về nhóm hoạt động kèm đúng số sản phẩm', async () => {
    const ds = await danhMucService.layDanhMucChoPosTraCuu(chiNhanhId);
    const nhom = ds.find((n) => n.id === nhomId);
    expect(nhom).toBeDefined();
    expect(nhom!.soSanPham).toBe(3);
    expect(timKhoaNhayCam(ds)).toEqual([]);
  });

  it('2. Tra cứu lọc theo danh mục: phân loại chính xác Còn hàng / Sắp hết / Hết hàng và loại bỏ lô quá hạn', async () => {
    const res = await danhMucService.traCuuHangHoaPos(chiNhanhId, {
      danhMucId: nhomId,
    });

    expect(res.tongSo).toBe(3);
    expect(res.thongKe).toEqual({
      tatCa: 3,
      conHang: 1,
      sapHet: 1,
      hetHang: 1,
    });

    const spCon = res.danhSach.find((x) => x.id === hangConHangId)!;
    // Chỉ cộng 10 + 18 = 28 (bỏ qua lô 50 quá hạn)
    expect(spCon.tonKhaDung).toBe(28);
    expect(spCon.trangThaiTon).toBe('CON_HANG');
    expect(spCon.quyDoiTonHienThi).toContain('2 Thùng 12 + 4 Hộp');
    expect(spCon.hanSuDungGanNhat).not.toBeNull();

    const spSap = res.danhSach.find((x) => x.id === hangSapHetId)!;
    expect(spSap.tonKhaDung).toBe(4);
    expect(spSap.trangThaiTon).toBe('SAP_HET');

    const spHet = res.danhSach.find((x) => x.id === hangHetHangId)!;
    expect(spHet.tonKhaDung).toBe(0);
    expect(spHet.trangThaiTon).toBe('HET_HANG');

    // Bảo mật: tuyệt đối không lộ giaNhap / giaVon / loiNhuan
    expect(timKhoaNhayCam(res)).toEqual([]);
  });

  it('3. Tìm kiếm tiếng Việt không dấu, theo mã SKU và theo mã vạch đơn vị quy đổi (Thùng)', async () => {
    // a) Không dấu
    const resKhongDau = await danhMucService.traCuuHangHoaPos(chiNhanhId, {
      search: `sua tuoi tiet trung tc ${suffix}`,
    });
    expect(resKhongDau.danhSach.some((x) => x.id === hangConHangId)).toBe(true);

    // b) Mã SKU
    const resSku = await danhMucService.traCuuHangHoaPos(chiNhanhId, {
      search: maHangConHang,
    });
    expect(resSku.danhSach.length).toBe(1);
    expect(resSku.danhSach[0].id).toBe(hangConHangId);

    // c) Mã vạch đơn vị quy đổi (Thùng)
    const resMaVachThung = await danhMucService.traCuuHangHoaPos(chiNhanhId, {
      search: maVachThung,
    });
    expect(resMaVachThung.danhSach.length).toBe(1);
    expect(resMaVachThung.danhSach[0].id).toBe(hangConHangId);
  });

  it('4. Lọc theo trạng thái tồn SAP_HET chỉ trả về sản phẩm sắp hết', async () => {
    const res = await danhMucService.traCuuHangHoaPos(chiNhanhId, {
      danhMucId: nhomId,
      trangThaiTon: 'SAP_HET',
    });
    expect(res.danhSach.length).toBe(1);
    expect(res.danhSach[0].id).toBe(hangSapHetId);
    // Thống kê tổng quan vẫn giữ nguyên số lượng của tập danh mục đang lọc
    expect(res.thongKe.conHang).toBe(1);
    expect(res.thongKe.sapHet).toBe(1);
    expect(res.thongKe.hetHang).toBe(1);
  });

  it('5. Chi tiết sản phẩm POS trả về các lô khả dụng sắp theo FEFO và tuyệt đối không lộ giá vốn/giá nhập', async () => {
    const detail = await danhMucService.layChiTietTraCuuHangHoaPos(
      chiNhanhId,
      hangConHangId,
    );
    expect(detail.id).toBe(hangConHangId);
    expect(detail.donViList.length).toBe(2);
    expect(detail.loHangList).toBeDefined();
    // Chỉ có 2 lô còn hạn, sắp FEFO: LO_GAN trước LO_SAU
    expect(detail.loHangList!.length).toBe(2);
    expect(detail.loHangList![0].maLo).toBe(`LO_GAN_${suffix}`);
    expect(detail.loHangList![1].maLo).toBe(`LO_SAU_${suffix}`);

    expect(timKhoaNhayCam(detail)).toEqual([]);
  });

  it('6. Vai trò Nhân viên (NHAN_VIEN) không có quyền quản lý vẫn được phép gọi 3 endpoint tra cứu POS', async () => {
    const reflector = new Reflector();
    const guard = new QuyenGuard(reflector, prisma);

    const mockContext = (handler: (...args: any[]) => any) =>
      ({
        getHandler: () => handler,
        getClass: () => DanhMucController,
        switchToHttp: () => ({
          getRequest: () => ({
            nguoiDung: {
              id: 'nv-test',
              vaiTro: 'NHAN_VIEN',
              quyen: ['ban_hang.ghi'],
            },
            headers: {},
          }),
        }),
      }) as any;

    const proto = DanhMucController.prototype;
    expect(await guard.canActivate(mockContext(proto.layDanhMucChoPosTraCuu))).toBe(true);
    expect(await guard.canActivate(mockContext(proto.traCuuHangHoaPos))).toBe(true);
    expect(await guard.canActivate(mockContext(proto.layChiTietTraCuuHangHoaPos))).toBe(true);
  });
});

