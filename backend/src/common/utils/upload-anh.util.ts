import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import {
  DANH_SACH_ANH_DU_PHONG_DANH_MUC,
  laUrlAnhAnToan,
  layNoiDungSvgAnhDuPhong,
} from '@sieuthi/shared';
import type { PrismaService } from '../prisma/prisma.service';

export const DUNG_LUONG_ANH_TOI_DA_BYTES = 5 * 1024 * 1024; // 5MB

export type DinhDangAnhChoPhep = 'jpg' | 'jpeg' | 'png' | 'webp';

/**
 * Xác định thư mục gốc `backend/uploads` ổn định dù chạy từ thư mục gốc monorepo hay từ `backend/`.
 */
export function layDuongDanThuMucUploads(): string {
  const cwd = process.cwd();
  if (path.basename(cwd).toLowerCase() === 'backend') {
    return path.resolve(cwd, 'uploads');
  }
  const backendSub = path.resolve(cwd, 'backend');
  if (fs.existsSync(path.resolve(backendSub, 'package.json'))) {
    return path.resolve(backendSub, 'uploads');
  }
  return path.resolve(cwd, 'uploads');
}

/**
 * Tự động khởi tạo cấu trúc thư mục `uploads/products`, `uploads/categories`, `uploads/fallbacks`
 * và ghi sẵn bộ 7 file SVG minh họa danh mục chuẩn KeyMart (phục vụ cả truy cập HTTP tĩnh).
 */
export function damBaoThuMucUploadsVaAnhDuPhong(): string {
  const root = layDuongDanThuMucUploads();
  const dirProducts = path.join(root, 'products');
  const dirCategories = path.join(root, 'categories');
  const dirFallbacks = path.join(root, 'fallbacks');

  fs.mkdirSync(dirProducts, { recursive: true });
  fs.mkdirSync(dirCategories, { recursive: true });
  fs.mkdirSync(dirFallbacks, { recursive: true });

  for (const item of DANH_SACH_ANH_DU_PHONG_DANH_MUC) {
    const { tenFileSvg, noiDungSvg } = layNoiDungSvgAnhDuPhong(item.khoa);
    const fullPath = path.join(dirFallbacks, tenFileSvg);
    if (!fs.existsSync(fullPath)) {
      fs.writeFileSync(fullPath, noiDungSvg, 'utf8');
    }
  }

  return root;
}

const MIME_TINH_THEO_DUOI: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml; charset=utf-8',
};

export function taoMiddlewareStaticUploads() {
  const root = path.resolve(damBaoThuMucUploadsVaAnhDuPhong());
  return (req: any, res: any, next: () => void) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return next();
    }
    const rawUrl = decodeURIComponent(
      String(req.path || req.url || '').split('?')[0],
    );
    const stripped = rawUrl.startsWith('/uploads/')
      ? rawUrl.slice('/uploads/'.length)
      : rawUrl.replace(/^\/+/, '');
    if (
      !stripped ||
      stripped.includes('..') ||
      stripped.includes('\\') ||
      stripped.split('/').some((seg) => seg.startsWith('.'))
    ) {
      res.statusCode = 403;
      return res.end('Forbidden');
    }

    const ext = path.extname(stripped).toLowerCase();
    const mime = MIME_TINH_THEO_DUOI[ext];
    if (!mime) {
      return next();
    }

    const fullPath = path.resolve(root, stripped);
    if (!fullPath.startsWith(root + path.sep)) {
      res.statusCode = 403;
      return res.end('Forbidden');
    }

    fs.stat(fullPath, (err, stat) => {
      if (err || !stat.isFile()) {
        return next();
      }
      res.setHeader('Content-Type', mime);
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (req.method === 'HEAD') {
        res.statusCode = 200;
        return res.end();
      }
      res.statusCode = 200;
      const stream = fs.createReadStream(fullPath);
      stream.on('error', () => next());
      stream.pipe(res);
    });
  };
}

/**
 * Gắn middleware phục vụ file tĩnh `/uploads/...` an toàn (không phụ thuộc package ngoài,
 * chặn tuyệt đối path traversal `..` & dotfiles, gắn `X-Content-Type-Options: nosniff`).
 */
export function ganStaticUploads(expressApp: { use: (...args: any[]) => any }): void {
  expressApp.use('/uploads', taoMiddlewareStaticUploads());
}

/**
 * Nhận diện định dạng ảnh thực sự qua Magic Bytes (chống giả mạo đuôi file .exe/.html đổi thành .jpg).
 */
export function nhanDienMagicBytesAnh(buffer: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (!buffer || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
}

const DUOI_CHO_PHEP = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const MIME_CHO_PHEP = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export interface KetQuaLuuAnhUpload {
  url: string;
  tenFile: string;
  kichThuoc: number;
  dinhDang: 'jpg' | 'png' | 'webp';
}

export function kiemTraVaLuuFileAnh(
  file: {
    buffer?: Buffer;
    originalname?: string;
    mimetype?: string;
    size?: number;
  } | null | undefined,
  loaiThuMuc: 'products' | 'categories' = 'products',
): KetQuaLuuAnhUpload {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new BadRequestException({
      maLoi: 'FILE_RONG',
      thongDiep: 'Vui lòng chọn file ảnh sản phẩm cần tải lên',
    });
  }

  const kichThuoc = file.size ?? file.buffer.length;
  if (kichThuoc > DUNG_LUONG_ANH_TOI_DA_BYTES || file.buffer.length > DUNG_LUONG_ANH_TOI_DA_BYTES) {
    throw new BadRequestException({
      maLoi: 'FILE_QUA_LON',
      thongDiep: 'Dung lượng ảnh vượt quá giới hạn tối đa 5MB',
    });
  }

  const extRaw = path.extname(file.originalname || '').toLowerCase();
  const mimeRaw = (file.mimetype || '').toLowerCase().trim();

  if (extRaw && !DUOI_CHO_PHEP.has(extRaw)) {
    throw new BadRequestException({
      maLoi: 'DINH_DANG_ANH_KHONG_HOP_LE',
      thongDiep: 'Chỉ chấp nhận định dạng ảnh jpg, jpeg, png hoặc webp',
    });
  }

  if (mimeRaw && !MIME_CHO_PHEP.has(mimeRaw)) {
    throw new BadRequestException({
      maLoi: 'DINH_DANG_ANH_KHONG_HOP_LE',
      thongDiep: 'Chỉ chấp nhận định dạng ảnh jpg, jpeg, png hoặc webp',
    });
  }

  const dinhDangThuc = nhanDienMagicBytesAnh(file.buffer);
  if (!dinhDangThuc) {
    throw new BadRequestException({
      maLoi: 'DINH_DANG_ANH_KHONG_HOP_LE',
      thongDiep: 'Nội dung file không phải ảnh jpg, jpeg, png hoặc webp hợp lệ',
    });
  }

  const root = damBaoThuMucUploadsVaAnhDuPhong();
  const prefix = loaiThuMuc === 'categories' ? 'dm' : 'sp';
  const tenFile = `${prefix}-${Date.now()}-${randomUUID().slice(0, 8)}.${dinhDangThuc}`;
  const duongDanVatLy = path.join(root, loaiThuMuc, tenFile);

  fs.writeFileSync(duongDanVatLy, file.buffer);

  return {
    url: `/uploads/${loaiThuMuc}/${tenFile}`,
    tenFile,
    kichThuoc: file.buffer.length,
    dinhDang: dinhDangThuc,
  };
}

/**
 * Chuẩn hóa trường URL ảnh trong DTO tạo/cập nhật:
 * - `undefined`: không thay đổi
 * - `null` hoặc `""`: xóa ảnh (về `null`)
 * - Chuỗi hợp lệ: kiểm tra chống XSS (`javascript:`, path traversal `..`) rồi trả về chuỗi đã trim
 */
export function chuanHoaTruongUrlAnh(
  giaTri: string | null | undefined,
): string | null | undefined {
  if (giaTri === undefined) return undefined;
  if (giaTri === null) return null;
  const trimmed = String(giaTri).trim();
  if (!trimmed) return null;

  if (!laUrlAnhAnToan(trimmed)) {
    throw new BadRequestException({
      maLoi: 'DUONG_DAN_ANH_KHONG_HOP_LE',
      thongDiep:
        'Đường dẫn ảnh không hợp lệ (chỉ chấp nhận URL http/https, /uploads/... hoặc preset danh mục)',
    });
  }
  return trimmed;
}

/**
 * Dọn file ảnh upload nội bộ (`/uploads/products/...` hoặc `/uploads/categories/...`)
 * khi Quản lý xóa hoặc thay ảnh mới và không còn bản ghi nào khác tham chiếu tới.
 */
export async function donFileAnhNoiBoKhongConDung(
  prisma: PrismaService,
  urlCu?: string | null,
): Promise<void> {
  if (!urlCu) return;
  const trimmed = urlCu.trim();
  if (
    !trimmed.startsWith('/uploads/products/') &&
    !trimmed.startsWith('/uploads/categories/')
  ) {
    return;
  }
  if (trimmed.includes('..') || trimmed.includes('\\')) return;

  const [demHang, demNhom] = await Promise.all([
    prisma.hangHoa.count({ where: { hinh_anh: trimmed } }),
    prisma.nhomHang.count({ where: { hinh_anh_mac_dinh: trimmed } }),
  ]);
  if (demHang > 0 || demNhom > 0) return;

  const root = layDuongDanThuMucUploads();
  const rel = trimmed.replace(/^\/uploads\//, '');
  const fullPath = path.resolve(root, rel);
  if (!fullPath.startsWith(path.resolve(root))) return;

  try {
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch {
    // Không làm gián đoạn giao dịch nghiệp vụ nếu file đã bị xóa trước đó
  }
}

