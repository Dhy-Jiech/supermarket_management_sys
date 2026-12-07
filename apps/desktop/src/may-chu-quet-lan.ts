import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { layHoacTaoChungChiLan } from './chung-chi-lan';

export interface MayChuQuetLan {
  port: number;
  ipLan: string;
  urlPos: string;
  urlQuanTri: string;
  dong: () => void;
}

const MIME_MAP: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

export function layIpLanMayHienTai(): string {
  const ifaces = os.networkInterfaces();
  const dsIp: string[] = [];
  for (const entries of Object.values(ifaces)) {
    for (const item of entries || []) {
      if (item.family === 'IPv4' && !item.internal && item.address) {
        dsIp.push(item.address);
      }
    }
  }
  // Ưu tiên dải mạng Wi-Fi/LAN phổ biến (192.168.x.x -> 10.x.x.x -> 172.16-31.x.x)
  const uuTien =
    dsIp.find((ip) => ip.startsWith('192.168.')) ||
    dsIp.find((ip) => ip.startsWith('10.')) ||
    dsIp.find((ip) => /^172\.(1[6-9]|2\d|3[01])\./.test(ip)) ||
    dsIp[0];
  return uuTien || '127.0.0.1';
}

function phucVuFileTinh(
  res: http.ServerResponse,
  thuMucGoc: string,
  subPath: string,
) {
  const rel = subPath.replace(/^\/+/, '');
  let targetFile = path.resolve(thuMucGoc, rel || 'index.html');
  if (!targetFile.startsWith(thuMucGoc)) {
    targetFile = path.join(thuMucGoc, 'index.html');
  }
  if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
    targetFile = path.join(thuMucGoc, 'index.html');
  }
  if (!fs.existsSync(targetFile)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Không tìm thấy tài nguyên máy quét');
    return;
  }
  const ext = path.extname(targetFile).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_MAP[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
  });
  fs.createReadStream(targetFile).pipe(res);
}

function proxyHttpSangBackend(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  diaChiMayChu: string,
) {
  let target: URL;
  try {
    target = new URL(diaChiMayChu);
  } catch {
    res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Địa chỉ máy chủ Backend không hợp lệ');
    return;
  }

  const client = target.protocol === 'https:' ? https : http;
  const proxyReq = client.request(
    {
      hostname: target.hostname,
      port: target.port || (target.protocol === 'https:' ? 443 : 80),
      path: req.url || '/',
      method: req.method || 'GET',
      headers: {
        ...req.headers,
        host: target.host,
      },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res);
    },
  );

  proxyReq.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Không kết nối được tới máy chủ Backend');
    }
  });

  req.pipe(proxyReq);
}

/**
 * Khởi chạy máy chủ HTTPS LAN gọn nhẹ ngay bên trong Electron Desktop (tự ký X.509 giống @vitejs/plugin-basic-ssl)
 * để trình duyệt điện thoại cho phép mở Camera quét mã vạch (getUserMedia yêu cầu HTTPS trên IP LAN).
 * Ưu tiên tận dụng cổng 5174 khi Vite dev không chạy, sau đó dự phòng 5179 hoặc cổng ngẫu nhiên.
 */
export async function khoiDongMayChuQuetLan(options: {
  thuMucPos: string;
  thuMucQuanTri: string;
  layDiaChiMayChu: () => string;
  thuMucDuLieuNguoiDung?: string;
  danhSachCongUuTien?: number[];
}): Promise<MayChuQuetLan> {
  const {
    thuMucPos,
    thuMucQuanTri,
    layDiaChiMayChu,
    thuMucDuLieuNguoiDung,
    danhSachCongUuTien = [5174, 5179, 0],
  } = options;

  const ipLan = layIpLanMayHienTai();
  const { keyPem, certPem } = layHoacTaoChungChiLan(ipLan, thuMucDuLieuNguoiDung);

  const server = https.createServer({ key: keyPem, cert: certPem }, (req, res) => {
    const rawUrl = req.url || '/';
    const pathname = rawUrl.split('?')[0] || '/';

    // 1. Proxy /socket.io, /api, /uploads sang Backend đang cấu hình
    if (
      pathname.startsWith('/socket.io') ||
      pathname.startsWith('/api/') ||
      pathname.startsWith('/uploads/')
    ) {
      proxyHttpSangBackend(req, res, layDiaChiMayChu());
      return;
    }

    // 2. Trang máy quét & tài nguyên của Cổng Quản Trị (/quan-tri/...)
    if (pathname === '/quan-tri' || pathname.startsWith('/quan-tri/')) {
      const sub = pathname.slice('/quan-tri'.length) || '/';
      phucVuFileTinh(res, thuMucQuanTri, sub);
      return;
    }

    // 3. Trang máy quét & tài nguyên của POS (/mobile-scanner, /assets/...)
    phucVuFileTinh(res, thuMucPos, pathname);
  });

  // Hỗ trợ WebSocket upgrade cho Socket.IO /scanner khi điện thoại kết nối qua máy chủ LAN này
  server.on('upgrade', (req, socket, head) => {
    let target: URL;
    try {
      target = new URL(layDiaChiMayChu());
    } catch {
      socket.destroy();
      return;
    }

    const backendPort = Number(target.port || (target.protocol === 'https:' ? 443 : 80));
    const upstream = net.connect(backendPort, target.hostname, () => {
      const headerLines: string[] = [
        `${req.method || 'GET'} ${req.url || '/'} HTTP/1.1`,
      ];
      for (let i = 0; i < req.rawHeaders.length; i += 2) {
        const key = req.rawHeaders[i];
        const val = req.rawHeaders[i + 1];
        if (key.toLowerCase() === 'host') {
          headerLines.push(`Host: ${target.host}`);
        } else {
          headerLines.push(`${key}: ${val}`);
        }
      }
      upstream.write(`${headerLines.join('\r\n')}\r\n\r\n`);
      if (head.length > 0) upstream.write(head);
      upstream.pipe(socket);
      socket.pipe(upstream);
    });

    upstream.on('error', () => socket.destroy());
    socket.on('error', () => upstream.destroy());
  });

  const langNghe = (cong: number): Promise<number> =>
    new Promise((resolve, reject) => {
      const onErr = (err: NodeJS.ErrnoException) => {
        server.off('listening', onOk);
        reject(err);
      };
      const onOk = () => {
        server.off('error', onErr);
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : cong;
        resolve(port);
      };
      server.once('error', onErr);
      server.once('listening', onOk);
      server.listen(cong, '0.0.0.0');
    });

  let port = 0;
  let daMoDuoc = false;
  for (const cong of danhSachCongUuTien) {
    try {
      port = await langNghe(cong);
      daMoDuoc = true;
      break;
    } catch {
      // Thử cổng tiếp theo nếu cổng này đang được Vite dev hoặc tiến trình khác sử dụng
    }
  }
  if (!daMoDuoc) {
    port = await langNghe(0);
  }

  const urlPos = `https://${ipLan}:${port}`;
  const urlQuanTri = `https://${ipLan}:${port}/quan-tri`;

  return {
    port,
    ipLan,
    urlPos,
    urlQuanTri,
    dong: () => {
      server.close();
    },
  };
}

