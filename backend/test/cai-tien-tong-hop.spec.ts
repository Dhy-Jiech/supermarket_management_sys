import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  KieuKiemKe,
  LoaiCanhBao,
  LoaiHang,
  LoaiKhuyenMai,
  MucDoNghiemTrong,
  NhomThongBao,
} from '@prisma/client';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { MuaHangService } from '../src/modules/mua-hang/mua-hang.service';
import { KhuyenMaiService } from '../src/modules/khuyen-mai/khuyen-mai.service';
import { KhachHangService } from '../src/modules/khach-hang/khach-hang.service';

describe('Tác vụ 1 & 3: Tự động sinh mã định danh & Dọn dẹp Thông báo / Cảnh báo', () => {
  let prisma: PrismaService;
  let danhMucService: DanhMucService;
  let khoService: KhoService;
  let muaHangService: MuaHangService;
  let khuyenMaiService: KhuyenMaiService;
  let khachHangService: KhachHangService;

  let chiNhanhId: string;
  const createdIds: {
    nhomIds: string[];
    hangIds: string[];
    nccIds: string[];
    kmIds: string[];
    vcIds: string[];
    cbIds: string[];
  } = {
    nhomIds: [],
    hangIds: [],
    nccIds: [],
    kmIds: [],
    vcIds: [],
    cbIds: [],
  };

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    danhMucService = new DanhMucService(prisma);
    khoService = new KhoService(prisma);
    muaHangService = new MuaHangService(prisma, khoService);
    khuyenMaiService = new KhuyenMaiService(prisma);
    khachHangService = new KhachHangService(prisma);

    const cn = await prisma.chiNhanh.findFirstOrThrow();
    chiNhanhId = cn.id;
  });

  afterAll(async () => {
    if (createdIds.cbIds.length > 0) {
      await prisma.canhBao.deleteMany({ where: { id: { in: createdIds.cbIds } } });
    }
    if (createdIds.vcIds.length > 0) {
      await prisma.mucVoucher.deleteMany({ where: { id: { in: createdIds.vcIds } } });
    }
    if (createdIds.kmIds.length > 0) {
      await prisma.khuyenMai.deleteMany({ where: { id: { in: createdIds.kmIds } } });
    }
    if (createdIds.nccIds.length > 0) {
      await prisma.nhaCungCap.deleteMany({ where: { id: { in: createdIds.nccIds } } });
    }
    if (createdIds.hangIds.length > 0) {
      await prisma.donViQuyDoi.deleteMany({
        where: { hang_hoa_id: { in: createdIds.hangIds } },
      });
      await prisma.hangHoa.deleteMany({ where: { id: { in: createdIds.hangIds } } });
    }
    if (createdIds.nhomIds.length > 0) {
      await prisma.nhomHang.deleteMany({ where: { id: { in: createdIds.nhomIds } } });
    }
    await prisma.$disconnect();
  });

  it('Tự động sinh mã DM-, SP-, NCC-, KM-, VC- khi không truyền mã và giữ nguyên mã vạch NSX', async () => {
    const ts = Date.now();
    const barcodeNsx = `893888${String(ts).slice(-7)}`;

    const nhom1 = await danhMucService.taoNhom(chiNhanhId, 'Admin', {
      tenNhom: `Nhóm AutoCode 1 ${ts}`,
      batBuocLo: true,
      batBuocHanDung: false,
      kieuKiemKe: KieuKiemKe.CHI_TIET,
    });
    createdIds.nhomIds.push(nhom1.id);
    expect(nhom1.ma_nhom).toMatch(/^DM-\d{4,}$/);

    // Xóa mềm nhóm 1 vào thùng rác, tạo nhóm 2 không truyền mã -> mã mới không được trùng nhóm 1
    await danhMucService.xoaMemNhom(chiNhanhId, nhom1.id);
    const nhom2 = await danhMucService.taoNhom(chiNhanhId, 'Admin', {
      maNhom: '   ',
      tenNhom: `Nhóm AutoCode 2 ${ts}`,
      batBuocLo: true,
      batBuocHanDung: false,
      kieuKiemKe: KieuKiemKe.CHI_TIET,
    });
    createdIds.nhomIds.push(nhom2.id);
    expect(nhom2.ma_nhom).toMatch(/^DM-\d{4,}$/);
    expect(nhom2.ma_nhom).not.toBe(nhom1.ma_nhom);

    const hang = await danhMucService.taoHangHoa(chiNhanhId, 'Admin', {
      tenHang: `Sản phẩm AutoCode ${ts}`,
      nhomHangId: nhom2.id,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Chai',
      giaBan: 15000,
      maVach: barcodeNsx,
    });
    createdIds.hangIds.push(hang.id);
    expect(hang.ma_hang).toMatch(/^SP-\d{4,}$/);
    expect(hang.ma_vach).toBe(barcodeNsx);

    const ncc = await muaHangService.taoNcc(chiNhanhId, 'Admin', {
      tenNcc: `NCC AutoCode ${ts}`,
    });
    createdIds.nccIds.push(ncc.id);
    expect(ncc.ma_ncc).toMatch(/^NCC-\d{4,}$/);

    const km = await khuyenMaiService.taoKhuyenMai(chiNhanhId, 'Admin', {
      tenKm: `KM AutoCode ${ts}`,
      loai: LoaiKhuyenMai.GIAM_PHAN_TRAM,
      mucGiam: 10,
      ngayBd: new Date().toISOString(),
      ngayKt: new Date(Date.now() + 7 * 86400_000).toISOString(),
    });
    createdIds.kmIds.push(km.id);
    expect(km.ma_km).toMatch(/^KM-\d{4,}$/);

    const vc = await khachHangService.taoMucVoucher(chiNhanhId, 'Admin', {
      soDiemCan: 123,
      soTienGiam: 10000,
    });
    createdIds.vcIds.push(vc.id);
    expect(vc.ma_muc).toMatch(/^VC-\d{4,}$/);
  });

  it('Xóa 1 thông báo, xóa hàng loạt đã đọc, và tự động dọn dẹp thông báo cũ > 15–30 ngày', async () => {
    const ngayCu40 = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
    const ngayMoi = new Date();

    const cbCu = await prisma.canhBao.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        loai: LoaiCanhBao.TON_THAP,
        nhom_thong_bao: NhomThongBao.HE_THONG,
        muc_do: 1,
        muc_do_nghiem_trong: MucDoNghiemTrong.THONG_TIN,
        tieu_de: 'Thông báo cũ 40 ngày',
        noi_dung: 'Test auto cleanup',
        da_xem: false,
        tao_luc: ngayCu40,
      },
    });
    const cbDaDoc = await prisma.canhBao.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        loai: LoaiCanhBao.TON_THAP,
        nhom_thong_bao: NhomThongBao.HE_THONG,
        muc_do: 1,
        muc_do_nghiem_trong: MucDoNghiemTrong.THONG_TIN,
        tieu_de: 'Thông báo mới đã đọc',
        noi_dung: 'Test bulk delete read',
        da_xem: true,
        tao_luc: ngayMoi,
      },
    });
    const cbChuaDoc = await prisma.canhBao.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        loai: LoaiCanhBao.TON_THAP,
        nhom_thong_bao: NhomThongBao.HE_THONG,
        muc_do: 2,
        muc_do_nghiem_trong: MucDoNghiemTrong.CANH_BAO,
        tieu_de: 'Thông báo mới chưa đọc',
        noi_dung: 'Test single delete',
        da_xem: false,
        tao_luc: ngayMoi,
      },
    });
    createdIds.cbIds.push(cbCu.id, cbDaDoc.id, cbChuaDoc.id);

    // 1. Tự động dọn dẹp với ngưỡng 30 ngày -> xóa cbCu, giữ nguyên cbDaDoc và cbChuaDoc
    const kqDonDep = await khoService.donDepCanhBaoCu(chiNhanhId, 30);
    expect(kqDonDep.soNgayLuu).toBe(30);
    expect(kqDonDep.daXoa).toBeGreaterThanOrEqual(1);
    expect(await prisma.canhBao.findUnique({ where: { id: cbCu.id } })).toBeNull();
    expect(await prisma.canhBao.findUnique({ where: { id: cbDaDoc.id } })).not.toBeNull();
    expect(await prisma.canhBao.findUnique({ where: { id: cbChuaDoc.id } })).not.toBeNull();

    // 2. Xóa hàng loạt chỉ thông báo đã đọc nhóm HE_THONG -> xóa cbDaDoc, giữ cbChuaDoc
    const kqXoaDaDoc = await khoService.xoaHangLoatCanhBao(chiNhanhId, true, 'HE_THONG');
    expect(kqXoaDaDoc.daXoa).toBeGreaterThanOrEqual(1);
    expect(await prisma.canhBao.findUnique({ where: { id: cbDaDoc.id } })).toBeNull();
    expect(await prisma.canhBao.findUnique({ where: { id: cbChuaDoc.id } })).not.toBeNull();

    // 3. Xóa từng thông báo (cbChuaDoc) -> thành công; xóa lại -> 404 NotFoundException
    const kqXoaDon = await khoService.xoaCanhBao(chiNhanhId, cbChuaDoc.id);
    expect(kqXoaDon.daXoa).toBe(1);
    expect(await prisma.canhBao.findUnique({ where: { id: cbChuaDoc.id } })).toBeNull();
    await expect(khoService.xoaCanhBao(chiNhanhId, cbChuaDoc.id)).rejects.toThrow();
  });
});

