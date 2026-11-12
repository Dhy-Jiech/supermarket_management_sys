# VAN-HANH.md — Hướng Dẫn Triển Khai, Sao Lưu & Vận Hành Hệ Thống Siêu Thị Mini

> Tài liệu này cụ thể hóa **Mục 4.3 (Tác vụ nền)**, **Mục 9 (NFR-12, NFR-13)** và **Mục 10 (Triển khai và vận hành)** của `docs/SRS.md`.

---

## 1. Thành Phần Chạy Trên Máy Chủ Cửa Hàng (Mục 10.1 SRS)

| Thành phần | Cách chạy trên Windows 10/11 | Cổng & Mạng |
| :--- | :--- | :--- |
| **PostgreSQL 16** | Windows Service (`postgresql-x64-16`), tự khởi động cùng máy | Chỉ nghe `127.0.0.1:5432` (không mở ra LAN/Internet) |
| **Backend NestJS** | Dịch vụ nền qua **PM2** hoặc **NSSM**, tự khởi động cùng máy | `127.0.0.1:3000` (hoặc IP LAN cố định nếu có nhiều máy quầy POS) |
| **Tác vụ nền (`pg-boss` & `VanHanhModule`)** | Chạy nội bộ trong tiến trình Backend (dùng chung PostgreSQL, **cấm dùng Redis/BullMQ** theo `D03`) | Không mở cổng riêng |
| **Ứng dụng POS (`apps/pos`)** | Ứng dụng **Tauri** cài trên máy quầy, mở toàn màn hình, lưu tạm offline bằng **Dexie (IndexedDB)** | Gọi `http://127.0.0.1:3000/api/v1` và `/ws` |
| **Cloudflare Tunnel (`cloudflared`)** | Windows Service (`cloudflared service install`) | Chỉ tạo kết nối đi ra (outbound), không mở cổng router |

---

## 2. Cấu Hình Biến Môi Trường & Phân Quyền Sổ Cái Bất Biến (Mục 5.2 & 10.2 SRS)

1. Sao chép tệp mẫu `backend/.env.mau` thành `backend/.env` và điền đầy đủ khóa bí mật thật (`DATABASE_URL`, `JWT_SECRET`, `SEPAY_WEBHOOK_KEY`, `THU_MUC_SAO_LUU`).
2. Áp dụng миграции và nạp dữ liệu khởi tạo:
   ```powershell
   pnpm --filter backend prisma:deploy
   pnpm --filter backend prisma:seed
   ```
3. Thực thi kịch bản khóa quyền `UPDATE / DELETE` trên 4 bảng sổ cái chỉ ghi thêm (`bien_dong_ton`, `nhat_ky_he_thong`, `lich_su_diem`, `cong_no_ncc` — `NFR-08`):
   ```powershell
   psql -h 127.0.0.1 -U postgres -d sieuthi_mini -f scripts/phan-quyen-append-only.sql
   ```

---

## 3. Kiểm Tra Sức Khỏe Hệ Thống & Điều Phối Tác Vụ Nền (Mục 4.3, 4.5, NFR-12)

- **Endpoint kiểm tra sức khỏe công khai (POS gọi mỗi 5 giây để phát hiện mất mạng):**
  - `GET /api/v1/suc-khoe`
  - Trả về trạng thái kết nối CSDL PostgreSQL (`OK` / `LOI_KET_NOI`), số lượng sự kiện `su_kien_outbox` chưa phát, dung lượng ổ đĩa trống (`diaTrongMb`), lần sao lưu gần nhất và `phienBanToiThieuPos`.
- **Các endpoint điều phối vận hành dành cho Quản lý (`@Quyen('tai_khoan.quan_ly')`):**
  - `GET /api/v1/van-hanh/lan-chay-job?tenJob=...`: Xem lịch sử chạy các job nền trong bảng `lan_chay_job`.
  - `POST /api/v1/van-hanh/chay-bu-hom-nay`: Kiểm tra và chạy bù `quet-han-su-dung` nếu máy chủ tắt qua đêm chưa chạy lúc `00:00`, đồng thời dọn QR hết hạn (`het-han-qr`), hoàn điểm giữ quá 30 phút (`hoan-diem-giu`) và đẩy sự kiện Outbox (`dong-bo-outbox`).
  - `POST /api/v1/van-hanh/dong-bo-outbox`: Phát các sự kiện tồn đọng trong `su_kien_outbox` qua WebSocket (`/ws`).
  - `POST /api/v1/van-hanh/sao-luu/ghi-nhan`: Ghi nhận kết quả chạy sao lưu; nếu `thanhCong = false`, hệ thống tự động tạo cảnh báo mức khẩn cấp (`muc_do = 3`) và đẩy realtime cho Quản lý.

---

## 4. Truy Cập Từ Xa Qua Cloudflare Tunnel + Cloudflare Access (Mục 10.3 SRS, D02)

1. Sử dụng tệp cấu hình mẫu tại `scripts/cloudflared-config.yml`.
2. Trên bảng điều khiển **Cloudflare Zero Trust → Access → Applications**:
   - Tạo ứng dụng Self-hosted cho tên miền `quanly.sieuthiminibinhan.vn` bảo vệ toàn bộ đường dẫn mặt định.
   - Tạo một chính sách **Bypass** riêng cho đường dẫn chính xác `/api/v1/webhook/sepay` để máy chủ SePay gửi Webhook xác nhận thanh toán QR (được bảo vệ bằng khóa `Authorization: Apikey <SEPAY_WEBHOOK_KEY>` so sánh hằng thời gian tại Backend).

---

## 5. Sao Lưu Tự Động & Khôi Phục Thử Hàng Tháng (Mục 10.4 SRS)

1. **Sao lưu hằng ngày lúc 02:00 sáng:**
   - Đăng ký Windows Task Scheduler chạy `scripts/sao-luu.ps1` lúc `02:00` mỗi ngày.
   - Kịch bản thực hiện `pg_dump -Fc`, sao chép sang ổ cứng gắn ngoài hoặc thư mục đồng bộ đám mây (`E:\SaoLuuNgoaiMayChu\sieuthi_mini`), giữ xoay vòng **14 bản ngày, 8 bản tuần, 6 bản tháng**.
2. **Thử nghiệm khôi phục định kỳ mỗi tháng:**
   - Chạy `scripts/khoi-phuc.ps1 -DuongDanTepDump "E:\SaoLuuNgoaiMayChu\sieuthi_mini\ngay\sieuthi_mini_YYYYMMDD.dump"` để kiểm tra tính toàn vẹn của bản sao lưu trên CSDL thử nghiệm `sieuthi_mini_khoiphuc_thu`.

