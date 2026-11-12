# TIEN-DO.md — Nhật Ký Tiến Độ Dự Án Hệ Thống Quản Lý Siêu Thị Mini

> Cập nhật lần cuối: 13/11/2026  
> Trạng thái hiện tại: Đã hoàn thành **Giai đoạn 3: Bán hàng POS, Thanh toán SePay QR, Ca làm việc (Blind Close) & Đổi trả**; sẵn sàng bước sang **Giai đoạn 4: Kiểm soát (Kiểm kê cuốn chiếu, Điều chỉnh tồn, Hủy hàng, Soát hạn kệ QT-13 & Báo cáo)**.

---

## Bảng Theo Dõi Tiến Độ Từng Giai Đoạn

| Giai đoạn | Nội dung chính | Trạng thái | Bằng chứng / Ghi chú |
| :--- | :--- | :---: | :--- |
| **Bước 0** | Đọc tài liệu URD, SRS, 8 trang sơ đồ; Lập Implementation Plan; Lập `MAU-THUAN.md`, `GIA-DINH.md`, `CAU-HOI-MO.md` | ✅ Hoàn thành | Đã được Người dùng phê duyệt & chốt toàn bộ D10–D20, CQ-01–CQ-05. |
| **Giai đoạn 0** | Khung dự án: Monorepo (`backend`, `frontend/pos`, `frontend/quan-tri`, `packages/shared`), Local PostgreSQL 16 (không Redis), cấu hình `.env`, Prisma Schema 30+ bảng mục 5 SRS, migration, seed, CI, thuật toán tính tiền `@sieuthi/tinh-tien` (pass 17/17 tests, 100% logic) | ✅ Hoàn thành | Migration `init_full_schema` đã áp dụng, seed thành công (1 chi nhánh, 2 vai trò, 19 quyền, admin, 14 cấu hình, 3 voucher). |
| **Giai đoạn 1** | Nền tảng: `taiKhoan` (JWT access 15m/refresh 7d, PIN argon2, X-Token-Duyet 2m, lockout 15m D08, nhật ký), `cauHinh` (14 tham số), `danhMuc` (nhóm, hàng hóa lấy `ton.nguong_an_toan_mac_dinh` CQ-03, đơn vị quy đổi, lịch sử giá, tìm unaccent, Excel 2 bước), `khuyenMai`/combo cơ bản | ✅ Hoàn thành | Đã hoàn thành 4 module, cấu hình guard `@Quyen()`, filter chuẩn 8.1, Swagger OpenAPI, pass 16/16 tests trong `test/giai-doan-1.spec.ts`. |
| **Giai đoạn 2** | Mua hàng & Kho: `muaHang` (NCC, đề xuất D10, đơn đặt D12, nhận hàng thiếu/lỗi/sai hàng D13, kiểm tra `422 THIEU_LO_HAN`, `Idempotency-Key`, trả hàng 2 bước, công nợ NCC), `kho` (gắn `muc_canh_bao_1/2` tại lô theo D11, FEFO khóa dòng `SELECT ... FOR UPDATE`, cảnh báo cận date/tồn thấp/giá nhập, xử lý cận date D14, theo dõi thu hồi vốn, job quét hạn chống trùng) | ✅ Hoàn thành | Migration `20261112191836_gd2_lo_hang_muc_canh_bao`, hoàn tất `MuaHangModule` & `KhoModule`, pass 13/13 tests trong `test/giai-doan-2.spec.ts` (tổng 29/29 tests backend + 17/17 tests shared). |
| **Giai đoạn 3** | Bán hàng: `banHang` (snapshot POS `FR-DM-08`, chốt hóa đơn chia phương thức, trừ kho FEFO khóa dòng, chống bán dưới giá vốn, giảm giá tay báo Quản lý `CQ-02`, đồng bộ offline sau kết ca `D19`, in lại bill, đổi trả & thu hồi điểm sàn 0 `D17`), `thanhToan` (SePay QR động, webhook khớp tự động hằng thời gian, chống trùng `ma_giao_dich`, xác nhận tay bắt buộc lý do), `caLamViec` (mở ca, Blind Close, giải trình chênh lệch xét ngưỡng theo phương thức `CQ-01`, biên bản kết ca), `realtime` (`@nestjs/websockets` `/ws`) | ✅ Hoàn thành | Migration `20261112200114_gd3_loai_canh_bao`, hoàn tất `RealtimeModule`, `ThanhToanModule`, `CaLamViecModule`, `BanHangModule`; pass 13/13 tests trong `test/giai-doan-3.spec.ts` (tổng 59/59 tests toàn hệ thống). |
| **Giai đoạn 4** | Kiểm soát: `kiemKe` cuốn chiếu, phiếu điều chỉnh, hủy hàng, soát hạn trên kệ QT-13, xử lý cận date, `baoCao` | 🟡 Đang chuẩn bị | Chờ bắt đầu triển khai GĐ4. |
| **Giai đoạn 5** | Khách hàng thân thiết: `khachHang`, tích điểm thực trả (D05), đổi voucher, thu hồi điểm đổi trả, job đối chiếu điểm | ⚪ Chưa bắt đầu | Chờ GĐ4 hoàn tất. |
| **Hoàn thiện** | Sao lưu `pg_dump`, Cloudflare Tunnel docs, tài liệu OpenAPI Swagger, tài liệu vận hành | ⚪ Chưa bắt đầu | Chờ GĐ5 hoàn tất. |
