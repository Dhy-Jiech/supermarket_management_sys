import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import * as fs from 'fs';
import * as path from 'path';
import * as jwt from 'jsonwebtoken';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { BanHangService } from '../src/modules/ban-hang/ban-hang.service';
import {
  ganStaticUploads,
  layDuongDanThuMucUploads,
} from '../src/common/utils/upload-anh.util';
import { chayBackfillAnhSanPham } from '../scripts/backfill-product-images';
import { LoaiHang } from '@prisma/client';

// Tạo buffer PNG 1x1 hợp lệ chuẩn Magic Bytes (89 50 4E 47 0D 0A 1A 0A...)
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe('Quản lý Ảnh sản phẩm: Upload tĩnh /uploads, API Danh mục/POS, Lookup Preview & Backfill Open Food Facts', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let danhMucService: DanhMucService;
  let banHangService: BanHangService;

  let chiNhanhId: string;
  let quanLyToken: string;
  let nhanVienToken: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    ganStaticUploads(app.getHttpAdapter().getInstance());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: false,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    danhMucService = app.get(DanhMucService);
    banHangService = app.get(BanHangService);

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

    const secret = process.env.JWT_SECRET || 'secret-mac-dinh-phat-trien-32-ky-tu!!';
    quanLyToken = jwt.sign(
      {
        sub: tkQl.id,
        tenDangNhap: tkQl.ten_dang_nhap,
        hoTen: tkQl.ho_ten,
        vaiTro: 'QUAN_LY',
        chiNhanhId,
      },
      secret,
      { expiresIn: '15m' },
    );

    nhanVienToken = jwt.sign(
      {
        sub: tkNv.id,
        tenDangNhap: tkNv.ten_dang_nhap,
        hoTen: tkNv.ho_ten,
        vaiTro: 'NHAN_VIEN',
        chiNhanhId,
      },
      secret,
      { expiresIn: '15m' },
    );
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    if (app) {
      await app.close();
    }
  });

  it('1. API Upload POST /api/v1/uploads/san-pham: chặn 403 nhân viên, chặn sai định dạng & >5MB, lưu & phục vụ tĩnh /uploads/... thành công', async () => {
    // 1a. Nhân viên thu ngân không có quyền danh_muc.ghi -> bị chặn 403
    const res403 = await request(app.getHttpServer())
      .post('/api/v1/uploads/san-pham')
      .set('Authorization', `Bearer ${nhanVienToken}`)
      .attach('file', TINY_PNG_BUFFER, {
        filename: 'sp.png',
        contentType: 'image/png',
      });
    expect(res403.status).toBe(403);

    // 1b. Chặn file sai định dạng (.svg / .exe giả đuôi .jpg)
    const fakeJpg = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
    const resSaiDinhDang = await request(app.getHttpServer())
      .post('/api/v1/uploads/san-pham')
      .set('Authorization', `Bearer ${quanLyToken}`)
      .attach('file', fakeJpg, {
        filename: 'malicious.jpg',
        contentType: 'image/jpeg',
      });
    expect(resSaiDinhDang.status).toBe(400);
    expect(resSaiDinhDang.body?.loi?.maLoi).toBe('DINH_DANG_ANH_KHONG_HOP_LE');

    // 1c. Chặn file vượt quá 5MB
    const qua5Mb = Buffer.alloc(5 * 1024 * 1024 + 1024, 0xff);
    const resQuaLon = await request(app.getHttpServer())
      .post('/api/v1/uploads/san-pham')
      .set('Authorization', `Bearer ${quanLyToken}`)
      .attach('file', qua5Mb, {
        filename: 'huge.png',
        contentType: 'image/png',
      });
    expect(resQuaLon.status).toBe(400);
    expect(resQuaLon.body?.loi?.maLoi).toBe('FILE_QUA_LON');

    // 1d. Upload ảnh PNG hợp lệ -> trả về URL tĩnh và truy cập GET /uploads/products/... đạt 200 OK
    const resOk = await request(app.getHttpServer())
      .post('/api/v1/uploads/san-pham')
      .set('Authorization', `Bearer ${quanLyToken}`)
      .attach('file', TINY_PNG_BUFFER, {
        filename: 'sua-tuoi.png',
        contentType: 'image/png',
      });
    expect(resOk.status).toBe(201);
    const urlAnh: string = resOk.body?.duLieu?.url;
    expect(urlAnh).toMatch(/^\/uploads\/products\/sp-.+\.png$/);

    const staticRes = await request(app.getHttpServer()).get(urlAnh);
    expect(staticRes.status).toBe(200);
    expect(staticRes.headers['x-content-type-options']).toBe('nosniff');

    // Kiểm tra bộ SVG dự phòng nội bộ cũng truy cập tĩnh được tại /uploads/fallbacks/...
    const fallbackRes = await request(app.getHttpServer()).get(
      '/uploads/fallbacks/do-uong-sua.svg',
    );
    expect(fallbackRes.status).toBe(200);

    // Dọn file test vừa tạo nếu chưa gắn sản phẩm
    const fullUploaded = path.join(
      layDuongDanThuMucUploads(),
      urlAnh.replace(/^\/uploads\//, ''),
    );
    if (fs.existsSync(fullUploaded)) fs.unlinkSync(fullUploaded);
  });

  it('2. Tạo/sửa/tìm kiếm Hàng hóa & POS Snapshot/Lookup trả đầy đủ hinhAnh, hinhAnhMacDinh và tự dọn file cũ khi gỡ ảnh', async () => {
    // Upload 1 ảnh thật để gắn vào sản phẩm rồi kiểm tra tự dọn file khi xóa ảnh
    const uploadRes = await request(app.getHttpServer())
      .post('/api/v1/uploads/san-pham')
      .set('Authorization', `Bearer ${quanLyToken}`)
      .attach('file', TINY_PNG_BUFFER, {
        filename: 'nuoc-cam.png',
        contentType: 'image/png',
      });
    const uploadedUrl: string = uploadRes.body.duLieu.url;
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
    ).rejects.toThrow();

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

    const maCoOff = '8934563138165';
    const maKhongCoOff = '8930000999991';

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

    // Kiểm tra Lookup Preview trên 1 mã mới chưa có trong DB: ưu tiên image_front_url hơn image_front_small_url
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const urlStr = String(input);
      if (urlStr.includes('8931234567890') || urlStr.includes(maCoOff)) {
        return new Response(
          JSON.stringify({
            status: 1,
            code: urlStr.includes('8931234567890') ? '8931234567890' : maCoOff,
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

    const preview = await danhMucService.traCuuGoiYMaVach(chiNhanhId, '8931234567890');
    expect(preview.nguon).toBe('open_food_facts');
    expect(preview.goiY?.imageUrl).toBe('https://images.openfoodfacts.org/front-hd.jpg');
    expect(preview.goiY?.anhUrl).toBe('https://images.openfoodfacts.org/front-hd.jpg');

    // Chạy hàm backfill (dùng mock fetch để kiểm thử nhanh & tất định)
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

