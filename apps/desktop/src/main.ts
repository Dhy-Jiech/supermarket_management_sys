import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  net,
  protocol,
  screen,
  session,
  shell,
  type MenuItemConstructorOptions,
} from 'electron';
import {
  chuanHoaDiaChiMayChu,
  docCauHinhDesktop,
  layDuongDanFileCauHinh,
  luuCauHinhDesktop,
} from './cau-hinh';
import {
  khoiDongMayChuQuetLan,
  type MayChuQuetLan,
} from './may-chu-quet-lan';

// Đăng ký custom protocol keymart:// với secure context trước khi app sẵn sàng
// Giúp Dexie (IndexedDB), localStorage, Camera (getUserMedia) và Web Audio hoạt động ổn định 100%
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'keymart',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

const QUYEN_TU_DONG_CAP = new Set([
  'media',
  'mediaKeySystem',
  'clipboard-read',
  'clipboard-sanitized-write',
  'notifications',
  'fullscreen',
]);

let cuaSoPos: BrowserWindow | null = null;
let cuaSoQuanTri: BrowserWindow | null = null;
let cuaSoCauHinh: BrowserWindow | null = null;
let mayChuQuetLan: MayChuQuetLan | null = null;
let diaChiMayChuHienTai = 'http://localhost:3000';

function layThuMucGocApp(): string {
  return path.resolve(__dirname, '..');
}

function layDuongDanIcon(): string {
  return path.join(layThuMucGocApp(), 'build', 'icon.png');
}

function layThuMucTaiNguyen(loai: 'pos' | 'quan-tri'): string {
  return path.join(layThuMucGocApp(), 'resources', loai);
}

function capNhatCauHinhTuDia() {
  const cauHinh = docCauHinhDesktop(
    app.getPath('userData'),
    process.env.PORTABLE_EXECUTABLE_DIR,
  );
  diaChiMayChuHienTai = cauHinh.diaChiMayChu;
}

function dangKyGiaoThucKeymart() {
  protocol.handle('keymart', async (request) => {
    const url = new URL(request.url);
    const host = url.hostname;
    const pathname = decodeURIComponent(url.pathname || '/');

    // 1. Proxy minh bạch toàn bộ ảnh sản phẩm /uploads/... sang máy chủ Backend
    if (pathname.startsWith('/uploads/')) {
      const targetUrl = `${diaChiMayChuHienTai}${pathname}${url.search}`;
      try {
        return await net.fetch(targetUrl, { method: request.method });
      } catch {
        return new Response('Không tải được ảnh từ máy chủ', { status: 502 });
      }
    }

    // 2. Cửa sổ Cài đặt máy chủ Backend
    if (host === 'cau-hinh') {
      const fileCauHinhHtml = path.join(__dirname, 'cau-hinh.html');
      return net.fetch(pathToFileURL(fileCauHinhHtml).toString());
    }

    // 3. Phục vụ bản build tĩnh của frontend/pos hoặc frontend/quan-tri (tuyệt đối không đóng gói web)
    if (host !== 'pos' && host !== 'quan-tri') {
      return new Response('Không tìm thấy phân hệ yêu cầu', { status: 404 });
    }

    const thuMucGoc = layThuMucTaiNguyen(host);
    const relativePath = pathname.replace(/^\/+/, '');
    let targetFile = path.resolve(thuMucGoc, relativePath || 'index.html');

    // Chống path traversal
    if (!targetFile.startsWith(thuMucGoc)) {
      targetFile = path.join(thuMucGoc, 'index.html');
    }

    // SPA fallback: mọi route reload/refresh không có file vật lý đều trả index.html
    if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
      targetFile = path.join(thuMucGoc, 'index.html');
    }

    return net.fetch(pathToFileURL(targetFile).toString());
  });
}

function cauHinhQuyenPhanCung() {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(QUYEN_TU_DONG_CAP.has(permission));
  });
  ses.setPermissionCheckHandler((_webContents, permission) => {
    return QUYEN_TU_DONG_CAP.has(permission);
  });
}

function taoCuaSoUngDung(
  loai: 'pos' | 'quan-tri',
  viTri?: { x: number; y: number; width: number; height: number },
): BrowserWindow {
  const hienCo = loai === 'pos' ? cuaSoPos : cuaSoQuanTri;
  if (hienCo && !hienCo.isDestroyed()) {
    if (hienCo.isMinimized()) hienCo.restore();
    hienCo.focus();
    return hienCo;
  }

  const tieuDe =
    loai === 'pos'
      ? 'KeyMart — POS Bán hàng tại quầy'
      : 'KeyMart — Cổng Quản Trị Siêu Thị';

  const win = new BrowserWindow({
    title: tieuDe,
    width: viTri?.width ?? 1280,
    height: viTri?.height ?? 800,
    x: viTri?.x,
    y: viTri?.y,
    minWidth: 1024,
    minHeight: 660,
    icon: layDuongDanIcon(),
    backgroundColor: '#F6F7F8',
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
    },
  });

  // Mở các liên kết ngoài (http/https) bằng trình duyệt mặc định của Windows
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      void shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  void win.loadURL(`keymart://${loai}/`);

  win.on('closed', () => {
    if (loai === 'pos') cuaSoPos = null;
    else cuaSoQuanTri = null;
  });

  if (loai === 'pos') cuaSoPos = win;
  else cuaSoQuanTri = win;

  return win;
}

function moSongSongHaiCuaSo() {
  const { workArea } = screen.getPrimaryDisplay();
  const rong = workArea.width;
  const cao = workArea.height;

  // Nếu màn hình đủ rộng (>= 1600px), xếp 2 cửa sổ cạnh nhau; ngược lại xếp lệch tầng gọn gàng
  if (rong >= 1600) {
    const nuaRong = Math.floor(rong / 2);
    taoCuaSoUngDung('quan-tri', {
      x: workArea.x + nuaRong,
      y: workArea.y,
      width: rong - nuaRong,
      height: cao,
    });
    taoCuaSoUngDung('pos', {
      x: workArea.x,
      y: workArea.y,
      width: nuaRong,
      height: cao,
    });
  } else {
    const w = Math.min(1280, rong - 40);
    const h = Math.min(820, cao - 40);
    taoCuaSoUngDung('quan-tri', {
      x: workArea.x + 36,
      y: workArea.y + 28,
      width: w,
      height: h,
    });
    taoCuaSoUngDung('pos', {
      x: workArea.x + 12,
      y: workArea.y + 8,
      width: w,
      height: h,
    });
  }
}

function moCuaSoCauHinh() {
  if (cuaSoCauHinh && !cuaSoCauHinh.isDestroyed()) {
    cuaSoCauHinh.focus();
    return;
  }

  cuaSoCauHinh = new BrowserWindow({
    title: 'KeyMart — Cấu hình máy chủ Backend',
    width: 560,
    height: 410,
    resizable: false,
    minimizable: false,
    maximizable: false,
    icon: layDuongDanIcon(),
    backgroundColor: '#F6F7F8',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  void cuaSoCauHinh.loadURL('keymart://cau-hinh/');
  cuaSoCauHinh.on('closed', () => {
    cuaSoCauHinh = null;
  });
}

function taiLaiTatCaCuaSoChinh() {
  if (cuaSoPos && !cuaSoPos.isDestroyed()) {
    cuaSoPos.webContents.reloadIgnoringCache();
  }
  if (cuaSoQuanTri && !cuaSoQuanTri.isDestroyed()) {
    cuaSoQuanTri.webContents.reloadIgnoringCache();
  }
}

function inCuaSoHienTai(win?: BrowserWindow | null): Promise<{ ok: boolean; error?: string }> {
  const target = win || BrowserWindow.getFocusedWindow();
  if (!target || target.isDestroyed()) {
    return Promise.resolve({ ok: false, error: 'Không có cửa sổ đang hoạt động' });
  }
  return new Promise((resolve) => {
    target.webContents.print({ silent: false, printBackground: true }, (success, failureReason) => {
      if (success) resolve({ ok: true });
      else resolve({ ok: false, error: failureReason || 'Đã hủy in' });
    });
  });
}

function thietLapMenuTiengViet() {
  const template: MenuItemConstructorOptions[] = [
    {
      label: 'Màn hình',
      submenu: [
        {
          label: 'Mở / Chuyển sang POS Bán hàng',
          accelerator: 'CmdOrCtrl+Shift+1',
          click: () => taoCuaSoUngDung('pos'),
        },
        {
          label: 'Mở / Chuyển sang Cổng Quản Trị',
          accelerator: 'CmdOrCtrl+Shift+2',
          click: () => taoCuaSoUngDung('quan-tri'),
        },
        {
          label: 'Mở song song cả 2 cửa sổ (POS & Quản trị)',
          accelerator: 'CmdOrCtrl+Shift+B',
          click: () => moSongSongHaiCuaSo(),
        },
        { type: 'separator' },
        {
          label: 'Cấu hình máy chủ Backend...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => moCuaSoCauHinh(),
        },
        { type: 'separator' },
        {
          label: 'In hóa đơn / Trang hiện tại...',
          accelerator: 'CmdOrCtrl+P',
          click: () => {
            void inCuaSoHienTai();
          },
        },
        { type: 'separator' },
        {
          label: 'Thoát KeyMart',
          accelerator: 'Alt+F4',
          role: 'quit',
        },
      ],
    },
    {
      label: 'Chỉnh sửa',
      submenu: [
        { label: 'Hoàn tác', role: 'undo' },
        { label: 'Làm lại', role: 'redo' },
        { type: 'separator' },
        { label: 'Cắt', role: 'cut' },
        { label: 'Sao chép', role: 'copy' },
        { label: 'Dán', role: 'paste' },
        { label: 'Chọn tất cả', role: 'selectAll' },
      ],
    },
    {
      label: 'Hiển thị',
      submenu: [
        {
          label: 'Tải lại màn hình',
          accelerator: 'CmdOrCtrl+R',
          click: (_item, win) => {
            if (win && win instanceof BrowserWindow) win.webContents.reload();
          },
        },
        {
          label: 'Tải lại bỏ qua bộ nhớ đệm',
          accelerator: 'CmdOrCtrl+Shift+R',
          click: (_item, win) => {
            if (win && win instanceof BrowserWindow) win.webContents.reloadIgnoringCache();
          },
        },
        { type: 'separator' },
        { label: 'Thu phóng mặc định', role: 'resetZoom' },
        { label: 'Phóng to', role: 'zoomIn' },
        { label: 'Thu nhỏ', role: 'zoomOut' },
        { type: 'separator' },
        { label: 'Toàn màn hình', role: 'togglefullscreen' },
        {
          label: 'Công cụ kiểm tra (DevTools)',
          accelerator: 'CmdOrCtrl+Shift+I',
          role: 'toggleDevTools',
        },
      ],
    },
    {
      label: 'Trợ giúp',
      submenu: [
        {
          label: 'Giới thiệu KeyMart POS & Quản Trị',
          click: () => {
            void dialog.showMessageBox({
              type: 'info',
              title: 'Giới thiệu KeyMart',
              message: 'KeyMart POS & Quản Trị — Ứng dụng Desktop Windows',
              detail: [
                `Phiên bản: ${app.getVersion()}`,
                `Máy chủ Backend: ${diaChiMayChuHienTai}`,
                `Tệp cấu hình: ${layDuongDanFileCauHinh(app.getPath('userData'))}`,
                '',
                'Phím tắt nhanh:',
                '• Ctrl+Shift+1: Mở / Chuyển sang POS Bán hàng',
                '• Ctrl+Shift+2: Mở / Chuyển sang Cổng Quản Trị',
                '• Ctrl+Shift+S: Cấu hình địa chỉ máy chủ Backend',
                '• Ctrl+P: In hóa đơn / trang hiện tại',
              ].join('\n'),
              buttons: ['Đóng'],
            });
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function dangKyIpc() {
  ipcMain.on('keymart:lay-dia-chi-may-chu', (event) => {
    event.returnValue = diaChiMayChuHienTai;
  });

  ipcMain.on('keymart:lay-dia-chi-may-quet', (event, loai: 'pos' | 'quan-tri') => {
    if (!mayChuQuetLan) {
      event.returnValue = diaChiMayChuHienTai;
      return;
    }
    event.returnValue =
      loai === 'quan-tri' ? mayChuQuetLan.urlQuanTri : mayChuQuetLan.urlPos;
  });

  ipcMain.handle('keymart:lay-thong-tin-cau-hinh', () => ({
    diaChiMayChu: diaChiMayChuHienTai,
    duongDanFileCauHinh: layDuongDanFileCauHinh(app.getPath('userData')),
  }));

  ipcMain.handle('keymart:luu-cau-hinh-may-chu', (_event, rawUrl: string) => {
    try {
      const daLuu = luuCauHinhDesktop(app.getPath('userData'), {
        diaChiMayChu: rawUrl,
      });
      diaChiMayChuHienTai = daLuu.diaChiMayChu;
      taiLaiTatCaCuaSoChinh();
      return { ok: true, diaChiMayChu: diaChiMayChuHienTai };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể lưu cấu hình máy chủ',
      };
    }
  });

  ipcMain.handle('keymart:kiem-tra-ket-noi', async (_event, rawUrl: string) => {
    const base = chuanHoaDiaChiMayChu(rawUrl);
    try {
      const res = await net.fetch(`${base}/api/v1/suc-khoe`, {
        method: 'GET',
      });
      if (!res.ok) {
        return {
          ok: false,
          thongDiep: `Máy chủ phản hồi mã lỗi HTTP ${res.status}`,
        };
      }
      const json = (await res.json().catch(() => ({}))) as {
        duLieu?: { phienBanApi?: string };
        phienBanApi?: string;
      };
      const phienBan = json?.duLieu?.phienBanApi || json?.phienBanApi || '1.0.0';
      return {
        ok: true,
        thongDiep: `Kết nối thành công tới ${base} (API v${phienBan})`,
        phienBanApi: phienBan,
      };
    } catch {
      return {
        ok: false,
        thongDiep: `Không thể kết nối tới ${base}. Hãy kiểm tra dịch vụ Backend đang chạy.`,
      };
    }
  });

  ipcMain.on('keymart:mo-man-hinh', (_event, loai: 'pos' | 'quan-tri') => {
    taoCuaSoUngDung(loai);
  });

  ipcMain.on('keymart:mo-cau-hinh', () => {
    moCuaSoCauHinh();
  });

  ipcMain.handle('keymart:in-trang', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    return inCuaSoHienTai(win);
  });
}

const khoaDonBan = app.requestSingleInstanceLock();
if (!khoaDonBan) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (cuaSoPos && !cuaSoPos.isDestroyed()) {
      if (cuaSoPos.isMinimized()) cuaSoPos.restore();
      cuaSoPos.focus();
    } else if (cuaSoQuanTri && !cuaSoQuanTri.isDestroyed()) {
      if (cuaSoQuanTri.isMinimized()) cuaSoQuanTri.restore();
      cuaSoQuanTri.focus();
    } else {
      moSongSongHaiCuaSo();
    }
  });

  void app.whenReady().then(async () => {
    capNhatCauHinhTuDia();
    cauHinhQuyenPhanCung();
    dangKyGiaoThucKeymart();
    try {
      mayChuQuetLan = await khoiDongMayChuQuetLan({
        thuMucPos: layThuMucTaiNguyen('pos'),
        thuMucQuanTri: layThuMucTaiNguyen('quan-tri'),
        layDiaChiMayChu: () => diaChiMayChuHienTai,
        thuMucDuLieuNguoiDung: app.getPath('userData'),
      });
    } catch {
      mayChuQuetLan = null;
    }
    dangKyIpc();
    thietLapMenuTiengViet();
    moSongSongHaiCuaSo();
  });

  app.on('before-quit', () => {
    mayChuQuetLan?.dong();
    mayChuQuetLan = null;
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

