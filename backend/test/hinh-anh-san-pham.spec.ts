import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as http from 'http';
import request from 'supertest';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { QuyenGuard } from '../src/common/guards/quyen.guard';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { DanhMucController } from '../src/modules/danh-muc/danh-muc.controller';
import { KhoService } from '../src/modules/kho/kho.service';
import { BanHangService } from '../src/modules/ban-hang/ban-hang.service';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';
import {
  layDuongDanThuMucUploads,
  taoMiddlewareStaticUploads,
} from '../src/common/utils/upload-anh.util';
import { chayBackfillAnhSanPham } from '../scripts/backfill-product-images';
import { LoaiHang } from '@prisma/client';

// Buffer PNG 1x1 hợp lệ chuẩn Magic Bytes (89 50 4E 47 0D 0A 1A 0A...)
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe('Quản lý Ảnh sản phẩm: Upload tĩnh /uploads, API Danh mục/POS, Lookup Preview & Backfill Open Food Facts', () => {
  let prisma: PrismaService;
  let danhMucService: DanhMucService;
  let danhMucController: DanhMucController;
  let banHangService: BanHangService;
  let quyenGuard: QuyenGuard;
  let staticServer: http.Server;

  let chiNhanhId: string;
  let tkQuanLyId: string;
  let tkNhanVienId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    const realtimeGateway = {
      phatThanhToanQrXacNhan: () => undefined,
      phatCaChoXacNhan: () => undefined,
      phatCanhBaoGiamTay: () => undefined,
      phatCanhBaoQuanLy: () => undefined,
    } as unknown as RealtimeGateway;

    danhMucService = new DanhMucService(prisma);
    danhMucController = new DanhMucController(danhMucService);
    banHangService = new BanHangService(prisma, new KhoService(prisma), realtimeGateway);
    quyenGuard = new QuyenGuard(new Reflector());

    const staticMw = taoMiddlewareStaticUploads();
    staticServer = http.createServer((req, res) => {
      if (req.url?.startsWith('/uploads/')) {
        return staticMw(req, res, () => {
          res.statusCode = 404;
          res.end('Not Found');
        });
      }
      res.statusCode = 404;
      res.end('Not Found');
    });
    await new Promise<void>((resolve) => staticServer.listen(0, resolve));

    const cnMau = await prisma.chiNhanh.findFirstOrThrow();
    const vtQuanLy = await prisma.vaiTro.findUniqueOrThrow({
      where: { ma: 'QUAN_LY' },
    });
    const vtNhanVien = await prisma.vaiTro.findUniqueOrThrow({
      where: { ma: 'NHAN_VIEN' },
    });
    const tkMau = await prisma.taiKhoan.findFirstOrThrow({
      where: { chi_nhanh_id: cnMau.id },
    });

    const ts = Date.now();
    const cnRieng = await prisma.chiNhanh.create({
      data: {
        ma: `CN-IMG-${ts.toString().slice(-6)}`,
        ten: `Chi nhánh test Ảnh SP ${ts}`,
        tao_boi: 'test',
      },
    });
    chiNhanhId = cnRieng.id;

    const tkQl = await prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_tk: `QL-IMG-${ts.toString().slice(-6)}`,
        ho_ten: 'Quản lý Ảnh KeyMart',
        ten_dang_nhap: `ql_img_${ts}`,
        mat_khau_bam: tkMau.mat_khau_bam,
        vai_tro_id: vtQuanLy.id,
      },
    });
    tkQuanLyId = tkQl.id;

    const tkNv = await prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_tk: `NV-IMG-${ts.toString().slice(-6)}`,
        ho_ten: 'Thu ngân Ảnh KeyMart',
        ten_dang_nhap: `nv_img_${ts}`,
        mat_khau_bam: tkMau.mat_khau_bam,
        vai_tro_id: vtNhanVien.id,
      },
    });
    tkNhanVienId = tkNv.id;
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    if (staticServer) {
      await new Promise<void>((resolve) => staticServer.close(() => resolve()));
    }
    await prisma.$disconnect();
  });

  it('1. API Upload POST /api/v1/uploads/san-pham: chặn 403 nhân viên, chặn sai định dạng & >5MB, lưu & phục vụ tĩnh /uploads/... thành công', async () => {
    // 1a. Kiểm tra phân quyền RBAC @Quyen('danh_muc.ghi') trên DanhMucController.uploadAnhSanPham
    const taoCtx = (id: string, vaiTro: string, quyen: string[]) =>
      ({
        getHandler: () => DanhMucController.prototype.uploadAnhSanPham,
        getClass: () => DanhMucController,
        switchToHttp: () => ({
          getRequest: () => ({
            user: { id, vaiTro, chiNhanhId, danhSachQuyen: quyen },
            nguoiDung: { id, vaiTro, chiNhanhId, quyen, danhSachQuyen: quyen },
            headers: {},
          }),
        }),
      }) as any;

    expect(() =>
      quyenGuard.canActivate(taoCtx(tkNhanVienId, 'NHAN_VIEN', ['ban_hang.tich_diem'])),
    ).toThrow(ForbiddenException);

    expect(
      quyenGuard.canActivate(taoCtx(tkQuanLyId, 'QUAN_LY', ['danh_muc.ghi'])),
    ).toBe(true);

    // 1b. Chặn file sai định dạng / giả mạo đuôi .jpg bằng nội dung HTML/script
    const fakeJpg = {
      buffer: Buffer.from('<html><script>alert(1)</script></html>', 'utf8'),
      originalname: 'malicious.jpg',
      mimetype: 'image/jpeg',
      size: 38,
    } as Express.Multer.File;
    expect(() => danhMucController.uploadAnhSanPham(fakeJpg)).toThrow(
      BadRequestException,
    );

    // 1c. Chặn file vượt quá 5MB
    const qua5Mb = {
      buffer: Buffer.alloc(5 * 1024 * 1024 + 1024, 0xff),
      originalname: 'huge.png',
      mimetype: 'image/png',
      size: 5 * 1024 * 1024 + 1024,
    } as Express.Multer.File;
    expect(() => danhMucController.uploadAnhSanPham(qua5Mb)).toThrow(
      BadRequestException,
    );

    // 1d. Upload ảnh PNG hợp lệ -> trả về URL tĩnh và truy cập HTTP GET /uploads/products/... đạt 200 OK
    const validPng = {
      buffer: TINY_PNG_BUFFER,
      originalname: 'sua-tuoi.png',
      mimetype: 'image/png',
      size: TINY_PNG_BUFFER.length,
    } as Express.Multer.File;

    const kqUpload = danhMucController.uploadAnhSanPham(validPng);
    expect(kqUpload.url).toMatch(/^\/uploads\/products\/sp-.+\.png$/);

    const staticRes = await request(staticServer).get(kqUpload.url);
    expect(staticRes.status).toBe(200);
    expect(staticRes.headers['content-type']).toContain('image/png');
    expect(staticRes.headers['x-content-type-options']).toBe('nosniff');

    // Kiểm tra bộ 7 SVG dự phòng nội bộ truy cập tĩnh được tại /uploads/fallbacks/... và chặn path traversal
    const fallbackRes = await request(staticServer).get(
      '/uploads/fallbacks/do-uong-sua.svg',
    );
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.headers['content-type']).toContain('image/svg+xml');

    const traversalRes = await request(staticServer).get(
      '/uploads/..%2Fpackage.json',
    );
    expect(traversalRes.status).toBe(403);

    const fullUploaded = path.join(
      layDuongDanThuMucUploads(),
      kqUpload.url.replace(/^\/uploads\//, ''),
    );
    if (fs.existsSync(fullUploaded)) fs.unlinkSync(fullUploaded);
  });

  it('2. Tạo/sửa/tìm kiếm Hàng hóa & POS Snapshot/Lookup trả đầy đủ hinhAnh, hinhAnhMacDinh và tự dọn file cũ khi gỡ ảnh', async () => {
    const kqUpload = danhMucController.uploadAnhSanPham({
      buffer: TINY_PNG_BUFFER,
      originalname: 'nuoc-cam.png',
      mimetype: 'image/png',
      size: TINY_PNG_BUFFER.length,
    } as Express.Multer.File);
    const uploadedUrl = kqUpload.url;
    const diskPath = path.join(
      layDuongDanThuMucUploads(),
      uploadedUrl.replace(/^\/uploads\//, ''),
    );
    expect(fs.existsSync(diskPath)).toBe(true);

    const nhom = await danhMucService.taoNhom(chiNhanhId, 'Quản lý', {
      tenNhom: 'Nước giải khát & Sữa test ảnh',
      hinhAnhMacDinh: 'preset:DO_UONG_SUA',
    });
    expect(nhom.hinh_anh_mac_dinh).toBe('preset:DO_UONG_SUA');

    // Chặn XSS javascript: trong hinhAnh khi tạo sản phẩm
    await expect(
      danhMucService.taoHangHoa(chiNhanhId, 'Quản lý', {
        tenHang: 'SP XSS',
        nhomHangId: nhom.id,
        loaiHang: LoaiHang.THUONG,
        donViCoSo: 'Chai',
        giaBan: 10000,
        hinhAnh: 'javascript:alert(1)',
      }),
    ).rejects.toThrow(BadRequestException);

    const maVachTest = `893909${Date.now().toString().slice(-7)}`;
    const sp = await danhMucService.taoHangHoa(chiNhanhId, 'Quản lý', {
      tenHang: 'Nước cam ép Twister 450ml',
      maVach: maVachTest,
      hinhAnh: uploadedUrl,
      nhomHangId: nhom.id,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Chai',
      giaBan: 12000,
    });
    expect(sp.hinh_anh).toBe(uploadedUrl);

    // Kiểm tra cả API danh sách mặc định VÀ tìm kiếm không dấu ($queryRaw) đều trả đủ hinhAnh & hinh_anh_mac_dinh
    const dsMacDinh: any = await danhMucService.layDanhSachHang(chiNhanhId);
    const spTrongDs = dsMacDinh.danhSach.find((x: any) => x.id === sp.id);
    expect(spTrongDs.hinhAnh).toBe(uploadedUrl);
    expect(spTrongDs.nhom_hang.hinh_anh_mac_dinh).toBe('preset:DO_UONG_SUA');

    const dsTimKiem: any = await danhMucService.layDanhSachHang(
      chiNhanhId,
      'nuoc cam ep twister',
    );
    const spTim = dsTimKiem.find((x: any) => x.id === sp.id);
    expect(spTim).toBeDefined();
    expect(spTim.hinhAnh).toBe(uploadedUrl);
    expect(spTim.nhom_hang.hinh_anh_mac_dinh).toBe('preset:DO_UONG_SUA');

    // Kiểm tra POS Snapshot & POS Lookup trả đủ hinhAnh & hinhAnhMacDinhNhom (không lộ giá vốn)
    const [banChupPos, kqTraCuuPos] = await Promise.all([
      banHangService.layDanhMucPos(chiNhanhId),
      danhMucService.traCuuHangHoaPos(chiNhanhId, { search: 'Twister' }),
    ]);
    const spPosSnap = banChupPos.hangHoa.find((x) => x.id === sp.id);
    expect(spPosSnap?.hinhAnh).toBe(uploadedUrl);
    expect(spPosSnap?.hinhAnhMacDinhNhom).toBe('preset:DO_UONG_SUA');

    const spPosLookup = kqTraCuuPos.danhSach.find((x) => x.id === sp.id);
    expect(spPosLookup?.hinhAnh).toBe(uploadedUrl);
    expect(spPosLookup?.hinhAnhMacDinhNhom).toBe('preset:DO_UONG_SUA');
    expect('giaVon' in (spPosLookup as any)).toBe(false);

    // Gỡ ảnh (hinhAnh: null) -> DB cập nhật null và file upload cũ trên ổ cứng tự động được dọn sạch
    const spSauXoaAnh = await danhMucService.capNhatHangHoa(sp.id, {
      hinhAnh: null,
    });
    expect(spSauXoaAnh.hinhAnh).toBeNull();
    expect(fs.existsSync(diskPath)).toBe(false);
  });

  it('3. Lookup Preview ưu tiên image_front_url & Script backfill:product-images điền ảnh hàng loạt chính xác', async () => {
    const nhom = await danhMucService.taoNhom(chiNhanhId, 'Quản lý', {
      tenNhom: 'Mì ăn liền & Đồ khô',
    });

    const maCoOff = `893456${Date.now().toString().slice(-7)}`;
    const maKhongCoOff = `893000${Date.now().toString().slice(-7)}`;

    const sp1 = await danhMucService.taoHangHoa(chiNhanhId, 'Quản lý', {
      tenHang: 'Mì ly Modern lẩu thái tôm',
      maVach: maCoOff,
      nhomHangId: nhom.id,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Ly',
      giaBan: 9000,
    });
    const sp2 = await danhMucService.taoHangHoa(chiNhanhId, 'Quản lý', {
      tenHang: 'Gạo thơm ST25 đóng túi nội bộ',
      maVach: maKhongCoOff,
      nhomHangId: nhom.id,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Túi',
      giaBan: 185000,
    });

    // Kiểm tra Lookup Preview trên 1 mã mới chưa có trong DB: ưu tiên image_front_url -> image_front_small_url -> image_url
    const maPreviewMoi = `893123${Date.now().toString().slice(-7)}`;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const urlStr = String(input);
      if (urlStr.includes(maPreviewMoi) || urlStr.includes(maCoOff)) {
        return new Response(
          JSON.stringify({
            status: 1,
            code: urlStr.includes(maPreviewMoi) ? maPreviewMoi : maCoOff,
            product: {
              product_name_vi: 'Mì Hảo Hảo Tôm Chua Cay',
              brands: 'Acecook',
              image_front_url: 'https://images.openfoodfacts.org/front-hd.jpg',
              image_front_small_url: 'https://images.openfoodfacts.org/front-small.jpg',
              image_url: 'https://images.openfoodfacts.org/default.jpg',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ status: 0, status_verbose: 'product not found' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const preview = await danhMucService.traCuuGoiYMaVach(chiNhanhId, maPreviewMoi);
    expect(preview.nguon).toBe('open_food_facts');
    expect(preview.goiY?.imageUrl).toBe('https://images.openfoodfacts.org/front-hd.jpg');
    expect(preview.goiY?.anhUrl).toBe('https://images.openfoodfacts.org/front-hd.jpg');

    const thongKe = await chayBackfillAnhSanPham({
      prismaClient: prisma,
      delayMs: 0,
      fetchFn: fetchSpy as unknown as typeof fetch,
      inLog: false,
    });

    expect(thongKe.tongSanPhamDaQuet).toBeGreaterThanOrEqual(2);
    expect(thongKe.soLayDuocTuOpenFoodFacts).toBeGreaterThanOrEqual(1);
    expect(thongKe.soDungAnhDuPhongDanhMuc).toBeGreaterThanOrEqual(1);

    const [sp1Sau, sp2Sau] = await Promise.all([
      prisma.hangHoa.findUniqueOrThrow({ where: { id: sp1.id } }),
      prisma.hangHoa.findUniqueOrThrow({ where: { id: sp2.id } }),
    ]);
    expect(sp1Sau.hinh_anh).toBe('https://images.openfoodfacts.org/front-hd.jpg');
    expect(sp2Sau.hinh_anh).toBeNull();

    fetchSpy.mockRestore();
  });
});
