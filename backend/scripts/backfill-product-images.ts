/**
 * @file backfill-product-images.ts
 * @description Script tự động điền ảnh hàng loạt cho các sản phẩm đang hoạt động bị trống `hinh_anh`:
 * - Kiểm tra sản phẩm có mã vạch chuẩn (EAN-8, UPC-A, EAN-13, GTIN-14: 8–14 chữ số).
 * - Gọi Open Food Facts API v2 (kèm delay 250ms/request & timeout 3.5s) để lấy `image_front_url` -> `image_front_small_url` -> `image_url`.
 * - Mặc định lưu URL HTTPS trực tiếp vào `hang_hoa.hinh_anh`; hỗ trợ cờ `--download` để tải file về `uploads/products/`.
 * - Sản phẩm không có trên Open Food Facts giữ `hinh_anh = null` để UI hiển thị ảnh dự phòng SVG theo đúng Danh mục.
 *
 * Cách chạy:
 *   pnpm --filter backend run backfill:product-images
 *   pnpm --filter backend run backfill:product-images -- --download
 */

import { PrismaClient } from '@prisma/client';
import { xacDinhKhoaAnhDuPhongDanhMuc } from '@sieuthi/shared';
import {
  DUNG_LUONG_ANH_TOI_DA_BYTES,
  damBaoThuMucUploadsVaAnhDuPhong,
  kiemTraVaLuuFileAnh,
} from '../src/common/utils/upload-anh.util';

function tamNghi(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function laMaVachChuanQuocTe(maVach?: string | null): boolean {
  if (!maVach) return false;
  return /^\d{8,14}$/.test(maVach.trim());
}

export async function layUrlAnhOpenFoodFacts(
  maVach: string,
  fetchFn: typeof fetch = fetch,
  timeoutMs = 3500,
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
      maVach.trim(),
    )}.json?fields=code,status,status_verbose,product_name,image_front_url,image_front_small_url,image_url`;
    const res = await fetchFn(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'KeyMartSupermarket/1.0 (contact@keymart.vn)',
      },
    });
    if (!res.ok) return null;
    const json: any = await res.json();
    if (
      json &&
      (json.status === 1 || json.status_verbose === 'product found') &&
      json.product
    ) {
      const p = json.product;
      const anh = p.image_front_url || p.image_front_small_url || p.image_url;
      if (anh && typeof anh === 'string' && /^https?:\/\//i.test(anh.trim())) {
        return anh.trim();
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function taiAnhVeNoiBoNeuCan(
  imageUrl: string,
  fetchFn: typeof fetch = fetch,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetchFn(imageUrl, { signal: controller.signal });
    if (!res.ok) return imageUrl;
    const arrBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrBuf);
    if (buf.length === 0 || buf.length > DUNG_LUONG_ANH_TOI_DA_BYTES) {
      return imageUrl;
    }
    const saved = kiemTraVaLuuFileAnh(
      {
        buffer: buf,
        originalname: 'openfoodfacts.jpg',
        mimetype: res.headers.get('content-type') || 'image/jpeg',
        size: buf.length,
      },
      'products',
    );
    return saved.url;
  } catch {
    return imageUrl;
  } finally {
    clearTimeout(timer);
  }
}

export interface ThongKeBackfillAnh {
  tongSanPhamDaQuet: number;
  soLayDuocTuOpenFoodFacts: number;
  soDungAnhDuPhongDanhMuc: number;
  chiTietTheoDanhMucDuPhong: Record<string, number>;
}

export async function chayBackfillAnhSanPham(tuChon?: {
  prismaClient?: PrismaClient;
  taiAnhVeMay?: boolean;
  delayMs?: number;
  fetchFn?: typeof fetch;
  inLog?: boolean;
}): Promise<ThongKeBackfillAnh> {
  const prisma = tuChon?.prismaClient ?? new PrismaClient();
  const tuQuanLyKetNoi = !tuChon?.prismaClient;
  const taiAnhVeMay = Boolean(tuChon?.taiAnhVeMay);
  const delayMs = tuChon?.delayMs ?? 250;
  const fetchFn = tuChon?.fetchFn ?? fetch;
  const inLog = tuChon?.inLog ?? true;

  damBaoThuMucUploadsVaAnhDuPhong();

  try {
    const danhSachCanBoSung = await prisma.hangHoa.findMany({
      where: {
        da_xoa_luc: null,
        da_xoa_vinh_vien_luc: null,
        trang_thai: 'DANG_BAN',
        OR: [{ hinh_anh: null }, { hinh_anh: '' }],
      },
      include: {
        nhom_hang: { select: { ma_nhom: true, ten_nhom: true } },
        don_vi_quy_dois: {
          where: { da_xoa_vinh_vien_luc: null },
          select: { ma_vach: true, la_co_so: true },
          orderBy: { la_co_so: 'desc' },
        },
      },
      orderBy: { ma_hang: 'asc' },
    });

    let soLayDuocTuOpenFoodFacts = 0;
    let soDungAnhDuPhongDanhMuc = 0;
    const chiTietTheoDanhMucDuPhong: Record<string, number> = {};

    if (inLog) {
      console.log(
        `\n[KeyMart Image Backfill] Đang quét ${danhSachCanBoSung.length} sản phẩm chưa có ảnh (chế độ: ${
          taiAnhVeMay ? 'tải về /uploads/products/' : 'lưu URL Open Food Facts'
        })...`,
      );
    }

    for (let i = 0; i < danhSachCanBoSung.length; i++) {
      const sp = danhSachCanBoSung[i];
      const cacMaUngVien = Array.from(
        new Set(
          [sp.ma_vach, ...sp.don_vi_quy_dois.map((d) => d.ma_vach)]
            .map((m) => (m || '').trim())
            .filter(laMaVachChuanQuocTe),
        ),
      );

      let urlTimDuoc: string | null = null;
      for (const mv of cacMaUngVien) {
        urlTimDuoc = await layUrlAnhOpenFoodFacts(mv, fetchFn);
        if (delayMs > 0) {
          await tamNghi(delayMs);
        }
        if (urlTimDuoc) break;
      }

      if (urlTimDuoc) {
        const giaTriLuu = taiAnhVeMay
          ? await taiAnhVeNoiBoNeuCan(urlTimDuoc, fetchFn)
          : urlTimDuoc;

        await prisma.hangHoa.update({
          where: { id: sp.id },
          data: { hinh_anh: giaTriLuu },
        });
        soLayDuocTuOpenFoodFacts += 1;
        if (inLog) {
          console.log(
            `  [✓ OFF] ${sp.ma_hang} - ${sp.ten_hang} -> ${giaTriLuu}`,
          );
        }
      } else {
        soDungAnhDuPhongDanhMuc += 1;
        const khoaFallback = xacDinhKhoaAnhDuPhongDanhMuc({
          maNhom: sp.nhom_hang?.ma_nhom,
          tenNhom: sp.nhom_hang?.ten_nhom,
        });
        chiTietTheoDanhMucDuPhong[khoaFallback] =
          (chiTietTheoDanhMucDuPhong[khoaFallback] || 0) + 1;
        if (inLog) {
          console.log(
            `  [• Fallback:${khoaFallback}] ${sp.ma_hang} - ${sp.ten_hang} (giữ hinh_anh = null)`,
          );
        }
      }
    }

    const ketQua: ThongKeBackfillAnh = {
      tongSanPhamDaQuet: danhSachCanBoSung.length,
      soLayDuocTuOpenFoodFacts,
      soDungAnhDuPhongDanhMuc,
      chiTietTheoDanhMucDuPhong,
    };

    if (inLog) {
      console.log('\n============================================================');
      console.log(' THỐNG KÊ TỰ ĐỘNG ĐIỀN ẢNH SẢN PHẨM KEYMART');
      console.log('============================================================');
      console.log(` • Tổng số sản phẩm đã quét         : ${ketQua.tongSanPhamDaQuet}`);
      console.log(` • Lấy được ảnh thật Open Food Facts : ${ketQua.soLayDuocTuOpenFoodFacts}`);
      console.log(` • Dùng ảnh dự phòng theo Danh mục   : ${ketQua.soDungAnhDuPhongDanhMuc}`);
      console.log('============================================================\n');
    }

    return ketQua;
  } finally {
    if (tuQuanLyKetNoi) {
      await prisma.$disconnect();
    }
  }
}

const chayTrucTiep =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv.some((a) => a.includes('backfill-product-images'));

if (chayTrucTiep) {
  const taiAnhVeMay = process.argv.includes('--download');
  chayBackfillAnhSanPham({ taiAnhVeMay }).catch((err) => {
    console.error('Lỗi khi chạy backfill ảnh sản phẩm:', err);
    process.exit(1);
  });
}

