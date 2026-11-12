# TIEN-DO.md — Nhật Ký Tiến Độ Dự Án Hệ Thống Quản Lý Siêu Thị Mini

> Cập nhật lần cuối: 12/11/2026  
> Trạng thái hiện tại: Đang thực hiện **Giai đoạn 0: Khung dự án (Scaffolding & Database Schema)**.

---

## Bảng Theo Dõi Tiến Độ Từng Giai Đoạn

| Giai đoạn | Nội dung chính | Trạng thái | Bằng chứng / Ghi chú |
| :--- | :--- | :---: | :--- |
| **Bước 0** | Đọc tài liệu URD, SRS, 8 trang sơ đồ; Lập Implementation Plan; Lập `MAU-THUAN.md`, `GIA-DINH.md`, `CAU-HOI-MO.md` | ✅ Hoàn thành | Đã được Người dùng phê duyệt kế hoạch. |
| **Giai đoạn 0** | Khung dự án: Monorepo (`server`, `apps/pos`, `apps/quan-tri`, `packages/shared`), Docker/Local PostgreSQL 16 (không Redis), cấu hình `.env`, Prisma Schema 30+ bảng mục 5 SRS, migration, seed, CI, thuật toán tính tiền `@sieuthi/tinh-tien` (pass 17/17 tests, 100% logic) | ✅ Hoàn thành | Migration `init_full_schema` đã áp dụng, seed thành công (1 chi nhánh, 2 vai trò, 19 quyền, admin, 12 cấu hình, 3 voucher). |
| **Giai đoạn 1** | Nền tảng: `taiKhoan` (JWT, PIN argon2, nhật ký), `danhMuc` (hàng hóa, đơn vị quy đổi, lịch sử giá, Excel, tìm không dấu), `khuyenMai`/combo cơ bản, `cauHinh` | 🟡 Đang thực hiện | Chuẩn bị triển khai module `taiKhoan` và `danhMuc`. |
| **Giai đoạn 2** | Mua hàng & Kho: `muaHang` (đơn đặt, nhận hàng thiếu/lỗi, trả hàng, công nợ NCC), `kho` (FEFO khóa dòng, cảnh báo cận date, job quét hạn) | ⚪ Chưa bắt đầu | Chờ GĐ1 hoàn tất. |
| **Giai đoạn 3** | Bán hàng: `banHang`, `thanhToan` (SePay QR webhook/thủ công), `caVaCauHinh` (Blind close, đối soát), `@sieuthi/tinh-tien`, Dexie offline + sync, WebSocket | ⚪ Chưa bắt đầu | Chờ GĐ2 hoàn tất. |
| **Giai đoạn 4** | Kiểm soát: `kiemKe` cuốn chiếu, phiếu điều chỉnh, hủy hàng, soát hạn trên kệ QT-13, xử lý cận date, `baoCao` | ⚪ Chưa bắt đầu | Chờ GĐ3 hoàn tất. |
| **Giai đoạn 5** | Khách hàng thân thiết: `khachHang`, tích điểm thực trả (D05), đổi voucher, thu hồi điểm đổi trả, job đối chiếu điểm | ⚪ Chưa bắt đầu | Chờ GĐ4 hoàn tất. |
| **Hoàn thiện** | Sao lưu `pg_dump`, Cloudflare Tunnel docs, tài liệu OpenAPI Swagger, tài liệu vận hành | ⚪ Chưa bắt đầu | Chờ GĐ5 hoàn tất. |
