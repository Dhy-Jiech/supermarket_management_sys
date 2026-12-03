import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const desktopDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(desktopDir, '..', '..');

const posDist = path.join(repoRoot, 'frontend', 'pos', 'dist');
const quanTriDist = path.join(repoRoot, 'frontend', 'quan-tri', 'dist');
const resourcesDir = path.join(desktopDir, 'resources');
const targetPos = path.join(resourcesDir, 'pos');
const targetQuanTri = path.join(resourcesDir, 'quan-tri');
const buildDir = path.join(desktopDir, 'build');
const logoSource = path.join(repoRoot, 'packages', 'shared', 'src', 'logo', 'logo1.png');

function saoChepThuMuc(nguon, dich, ten) {
  if (!fs.existsSync(nguon)) {
    throw new Error(
      `Không tìm thấy thư mục build của ${ten} tại ${nguon}. Hãy chạy build frontend trước.`,
    );
  }
  fs.rmSync(dich, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dich), { recursive: true });
  fs.cpSync(nguon, dich, { recursive: true });
}

/**
 * Đóng gói PNG thành chuẩn Windows .ICO (PNG-in-ICO, hỗ trợ đầy đủ Windows 7/10/11 & electron-builder)
 * mà không cần cài thêm thư viện native bên ngoài.
 */
function taoFileIcoTuPng(pngBuffer) {
  // Đọc kích thước rộng/cao từ header IHDR của PNG (byte 16..23)
  const width = pngBuffer.readUInt32BE(16);
  const height = pngBuffer.readUInt32BE(20);
  const wByte = width >= 256 ? 0 : width;
  const hByte = height >= 256 ? 0 : height;

  // ICONDIR (6 bytes) + 1 ICONDIRENTRY (16 bytes) = 22 bytes header
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type = 1 (ICO)
  header.writeUInt16LE(1, 4); // Image count = 1

  header.writeUInt8(wByte, 6);
  header.writeUInt8(hByte, 7);
  header.writeUInt8(0, 8); // Color palette
  header.writeUInt8(0, 9); // Reserved
  header.writeUInt16LE(1, 10); // Color planes
  header.writeUInt16LE(32, 12); // Bits per pixel
  header.writeUInt32LE(pngBuffer.length, 14); // Image data size
  header.writeUInt32LE(22, 18); // Offset to image data

  return Buffer.concat([header, pngBuffer]);
}

// 1. Chỉ sao chép dist của POS và Quản trị (tuyệt đối không sao chép frontend/web)
saoChepThuMuc(posDist, targetPos, 'frontend/pos');
saoChepThuMuc(quanTriDist, targetQuanTri, 'frontend/quan-tri');

// 2. Sao chép màn hình cấu hình máy chủ vào dist/
const srcHtml = path.join(desktopDir, 'src', 'cau-hinh.html');
const distHtml = path.join(desktopDir, 'dist', 'cau-hinh.html');
fs.mkdirSync(path.dirname(distHtml), { recursive: true });
fs.copyFileSync(srcHtml, distHtml);

// 3. Tạo icon.png & icon.ico thương hiệu KeyMart
if (!fs.existsSync(logoSource)) {
  throw new Error(`Không tìm thấy logo KeyMart tại ${logoSource}`);
}
fs.mkdirSync(buildDir, { recursive: true });
const pngData = fs.readFileSync(logoSource);
fs.writeFileSync(path.join(buildDir, 'icon.png'), pngData);
fs.writeFileSync(path.join(buildDir, 'icon.ico'), taoFileIcoTuPng(pngData));

console.log('Đã chuẩn bị xong tài nguyên Desktop (POS + Quản trị + Icon KeyMart).');

