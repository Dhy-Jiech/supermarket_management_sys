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

# Nạp dữ liệu vận hành mẫu đầy đủ (15 sản phẩm, 6 nhóm, tồn kho FEFO, 4 NCC, 5 khách hàng, 3 KM, 1 PO — chạy lặp không trùng)
pnpm --filter backend prisma:seed:demo
```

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

