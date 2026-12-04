import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  chuanHoaDiaChiMayChu,
  docCauHinhDesktop,
  luuCauHinhDesktop,
  DIA_CHI_MAY_CHU_MAC_DINH,
} from '../dist/cau-hinh.js';
import { khoiDongMayChuQuetLan } from '../dist/may-chu-quet-lan.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const desktopDir = path.resolve(__dirname, '..');

test('1. Chuẩn hóa địa chỉ máy chủ Backend linh hoạt (LAN, VPS, mặc định)', () => {
  assert.equal(chuanHoaDiaChiMayChu(''), DIA_CHI_MAY_CHU_MAC_DINH);
  assert.equal(chuanHoaDiaChiMayChu('http://192.168.1.50:3000/'), 'http://192.168.1.50:3000');
  assert.equal(chuanHoaDiaChiMayChu('https://api.keymart.vn///'), 'https://api.keymart.vn');
  assert.equal(chuanHoaDiaChiMayChu('192.168.1.20:3000'), 'http://192.168.1.20:3000');
  assert.equal(chuanHoaDiaChiMayChu('ftp://invalid.local'), DIA_CHI_MAY_CHU_MAC_DINH);
});

test('2. Lưu & đọc config.json ngoài không cần build lại .exe', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'keymart-desktop-test-'));
  const oldEnv = process.env.KEYMART_API_URL;
  delete process.env.KEYMART_API_URL;
  try {
    assert.equal(docCauHinhDesktop(tmpDir).diaChiMayChu, DIA_CHI_MAY_CHU_MAC_DINH);
    const saved = luuCauHinhDesktop(tmpDir, { diaChiMayChu: 'http://192.168.1.99:3000/' });
    assert.equal(saved.diaChiMayChu, 'http://192.168.1.99:3000');
    assert.equal(docCauHinhDesktop(tmpDir).diaChiMayChu, 'http://192.168.1.99:3000');
  } finally {
    if (oldEnv !== undefined) process.env.KEYMART_API_URL = oldEnv;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('3. Cô lập phạm vi đóng gói: chỉ chứa POS & Quản trị, tuyệt đối không chứa frontend/web', () => {
  const resDir = path.join(desktopDir, 'resources');
  assert.equal(fs.existsSync(path.join(resDir, 'pos', 'index.html')), true);
  assert.equal(fs.existsSync(path.join(resDir, 'quan-tri', 'index.html')), true);
  assert.equal(fs.existsSync(path.join(resDir, 'web')), false);
  assert.equal(fs.existsSync(path.join(desktopDir, 'build', 'icon.ico')), true);
});

function goiHttpsBoQuaTuKy(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { rejectUnauthorized: false }, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
  });
}

test('4. Máy chủ HTTPS LAN tích hợp (ưu tiên cổng 5174) phục vụ /mobile-scanner cho cả POS và Quản trị', async () => {
  const resDir = path.join(desktopDir, 'resources');
  const srv = await khoiDongMayChuQuetLan({
    thuMucPos: path.join(resDir, 'pos'),
    thuMucQuanTri: path.join(resDir, 'quan-tri'),
    layDiaChiMayChu: () => 'http://127.0.0.1:3000',
    danhSachCongUuTien: [0],
  });
  try {
    assert.match(srv.urlPos, /^https:\/\/\d+\.\d+\.\d+\.\d+:\d+$/);
    assert.match(srv.urlQuanTri, /^https:\/\/\d+\.\d+\.\d+\.\d+:\d+\/quan-tri$/);

    const resPos = await goiHttpsBoQuaTuKy(
      `https://127.0.0.1:${srv.port}/mobile-scanner?session=ABC&token=123`,
    );
    assert.equal(resPos.status, 200);
    assert.match(resPos.body, /<html/i);

    const resQt = await goiHttpsBoQuaTuKy(
      `https://127.0.0.1:${srv.port}/quan-tri/mobile-scanner?session=ABC&token=123`,
    );
    assert.equal(resQt.status, 200);
    assert.match(resQt.body, /<html/i);
  } finally {
    srv.dong();
  }
});

