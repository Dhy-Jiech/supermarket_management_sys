# Sổ Tay Dòng Lệnh — Chạy Hệ Thống, Build & Kiểm Thử

> Tất cả lệnh bên dưới chạy tại thư mục gốc dự án: `e:\Project\supermarket_management_sys` (sử dụng `pnpm`).

---

## 1. Cài đặt & Khởi tạo Cơ sở dữ liệu (PostgreSQL + Prisma)

```powershell
# Cài đặt toàn bộ dependencies của monorepo
pnpm install

# Sinh Prisma Client
pnpm --filter backend prisma:generate

# Chạy migration (môi trường dev)
pnpm --filter backend prisma:migrate

# Áp dụng migration (môi trường production)
pnpm --filter backend prisma:deploy

# Nạp dữ liệu mẫu ban đầu (tài khoản, vai trò, quyền, cấu hình, voucher)
pnpm --filter backend prisma:seed

# Nạp dữ liệu vận hành mẫu đầy đủ cho toàn bộ báo cáo 4 tab & chức năng (15 SP, 6 nhóm, lô FEFO + cận/hết hạn, 4 NCC đa liên kết, 6 PO, 5 phiếu nhận, 2 phiếu trả, 4 ca, 19 hóa đơn phủ 14 ngày/7 thứ, đổi trả, 2 đợt kiểm kê & điều chỉnh, 2 phiếu hủy, 8 thông báo, nhật ký — chạy lặp không trùng)
pnpm --filter backend prisma:seed:demo

# Tự động điền ảnh hàng loạt từ Open Food Facts cho các sản phẩm đang hoạt động chưa có ảnh (kèm thống kê; SP không có trên OFF giữ null để tự hiện ảnh dự phòng theo Danh mục)
pnpm --filter backend run backfill:product-images

# (Tùy chọn) Vừa quét Open Food Facts vừa tải file ảnh về lưu nội bộ trong backend/uploads/products/
pnpm --filter backend run backfill:product-images -- --download
```

### Reset / Xóa sạch toàn bộ dữ liệu CSDL (Cẩn trọng: xóa vĩnh viễn dữ liệu hiện tại)

```powershell
# Cách 1: Reset sạch DB + chạy lại toàn bộ migration + nạp dữ liệu nền & dữ liệu demo đầy đủ
pnpm --filter backend exec prisma migrate reset --force; if ($?) { pnpm --filter backend prisma:seed }; if ($?) { pnpm --filter backend prisma:seed:demo }

# Cách 2: Reset sạch DB + chỉ nạp dữ liệu nền cơ bản (tài khoản admin, vai trò, quyền, cấu hình, voucher — không có sản phẩm/đơn mẫu)
pnpm --filter backend exec prisma migrate reset --force; if ($?) { pnpm --filter backend prisma:seed }
```

> **Lưu ý sau khi reset DB:** Đăng xuất & đăng nhập lại trên Cổng Quản trị (`:5174`) và POS (`:5173`). Trên POS, nếu muốn xóa sạch cache offline cũ, mở `F12 → Application → IndexedDB → xóa SieuthiPosDb` rồi tải lại trang (`F5`).

---

## 2. Chạy Hệ Thống (Backend + 2 Frontend)

Mở **3 cửa sổ terminal** riêng để chạy đồng thời 3 dịch vụ ở chế độ phát triển (dev):

```powershell
# Terminal 1 — Backend NestJS (http://localhost:3000, API: /api/v1, WebSocket: /ws)
pnpm --filter backend dev

# Terminal 2 — Frontend POS Bán hàng tại quầy (http://localhost:5173)
pnpm --filter pos dev

# Terminal 3 — Frontend Cổng Quản trị (http://localhost:5174)
pnpm --filter quan-tri dev

# Terminal 4 — Frontend Cổng website (http://localhost:5175)
pnpm --filter  web dev
```

### Terminal 4 (Tùy chọn) — Lắng nghe chuyển khoản QR SePay về Localhost

Dùng khi chạy local và muốn màn hình POS **tự động xác nhận thanh toán** ngay khi tiền vào tài khoản (cần `SEPAY_WEBHOOK_KEY` trong `backend/.env` khớp với API Key cấu hình trên SePay):

```powershell
# Cài đặt SePay CLI (chỉ cần chạy 1 lần, sau đó mở lại PowerShell mới)
powershell -c "irm https://get.sepay.vn/sepay-cli-install.ps1 | iex"

# Đăng nhập tài khoản SePay (chỉ cần chạy 1 lần)
sepay login

# Mở lắng nghe chuyển khoản THẬT (Production) đẩy về Backend local
sepay webhook listen --env production --forward http://localhost:3000/api/v1/webhook/sepay

# Hoặc mở lắng nghe môi trường giả lập Sandbox (khi test không mất tiền thật)
sepay webhook listen --forward http://localhost:3000/api/v1/webhook/sepay
```

### Chạy Backend ở chế độ Production (sau khi đã build)

```powershell
pnpm --filter backend build
pnpm --filter backend start:prod
```

### Xem trước bản build Frontend (`vite preview`)

```powershell
pnpm --filter pos preview
pnpm --filter quan-tri preview
```

### Thông tin truy cập & Tài khoản mặc định (sau khi seed)

| Thành phần | Địa chỉ | Ghi chú |
| :--- | :--- | :--- |
| **Backend API** | `http://localhost:3000/api/v1` | Swagger UI (nếu bật) & REST API |
| **Frontend POS** | `http://localhost:5173` | Proxy `/api` và `/ws` về `:3000` |
| **Frontend Quản trị** | `http://localhost:5174` | Proxy `/api` và `/ws` về `:3000` |
| **Tài khoản Quản lý** | `admin` / `Admin@12345` | Mã PIN duyệt nhanh: `123456` |

---

## 3. Build & Kiểm tra Kiểu Dữ Liệu (Typecheck / Lint)

> Lưu ý: Nếu có sửa code trong `packages/shared`, cần build `@sieuthi/shared` trước khi build `backend` hoặc các frontend.

### Build toàn bộ Monorepo

```powershell
pnpm -r run build
# hoặc
pnpm build
```

### Build từng Package riêng lẻ

```powershell
# 1. Thư viện dùng chung (@sieuthi/shared)
pnpm --filter @sieuthi/shared build

# 2. Backend (NestJS)
pnpm --filter backend build

# 3. Frontend POS (tsc && vite build)
pnpm --filter pos build

# 4. Frontend Quản trị (tsc && vite build)
pnpm --filter quan-tri build
```

### Kiểm tra TypeScript / Lint

```powershell
# Toàn bộ workspace
pnpm -r run lint

# Kiểm tra typecheck riêng từng frontend (không xuất dist)
pnpm --filter pos lint
pnpm --filter quan-tri lint
```

---

## 4. Kiểm Thử Tự Động (Automated Tests - Vitest)

### Chạy toàn bộ Test toàn hệ thống

```powershell
pnpm -r test
# hoặc
pnpm test
```

### Chạy Test từng Package

```powershell
# @sieuthi/shared (có báo cáo coverage)
pnpm --filter @sieuthi/shared test

# Backend (integration & unit tests)
pnpm --filter backend test
pnpm --filter backend test:cov      # Kèm coverage
pnpm --filter backend test:watch    # Chạy lại tự động khi sửa file

# Frontend POS
pnpm --filter pos test

# Frontend Quản trị
pnpm --filter quan-tri test
```

---

## 5. Lưu ý nhanh trên Windows PowerShell

- Trên PowerShell, dùng dấu `;` để nối nhiều lệnh trên một dòng (thay cho `&&` ở bash):
  ```powershell
  pnpm --filter @sieuthi/shared build; pnpm --filter backend build; pnpm --filter pos build; pnpm --filter quan-tri build
  ```
- Để kiểm tra cổng `3000`, `5173`, `5174` đang được tiến trình nào sử dụng:
  ```powershell
  Get-NetTCPConnection -LocalPort 3000,5173,5174 -ErrorAction SilentlyContinue | Format-Table LocalPort,State,OwningProcess
  ```

