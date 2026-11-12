# MAU-THUAN.md — Bảng Theo Dõi & Giải Quyết Mâu Thuẫn Giữa Sơ Đồ Thiết Kế & SRS

> **Nguyên tắc cốt lõi:** Khi có mâu thuẫn giữa Sơ đồ thiết kế (`docs/so-do.drawio`) và Đặc tả kỹ thuật (`docs/SRS.md`), **SRS là Nguồn Sự Thật tối cao (SRS thắng)**. Mọi khác biệt phải được ghi nhận tại tài liệu này.

---

## 1. Mâu thuẫn về Kiểu Dữ liệu & Quy ước CSDL

| Hạng mục | Sơ đồ (`docs/so-do.drawio`) | Đặc tả SRS (`docs/SRS.md`) | Quyết định áp dụng | Lý do kỹ thuật |
| :--- | :--- | :--- | :--- | :--- |
| **Tiền tệ** | Sơ đồ lớp ghi `double` (VD: `giaBan: double`, `tongTien: double`) | Mục 1.4, 5.1: Bắt buộc số nguyên đồng `BIGINT` (TS `bigint`/`number` nguyên). Cấm dùng `float`/`double`. | **Theo SRS (`BIGINT`)** | Tránh triệt để sai số làm tròn dấu phẩy động trong giao dịch tài chính, tính tiền thối và doanh thu. |
| **Số lượng** | Sơ đồ lớp ghi `double` (`soLuong: double`) | Mục 1.4, 5.1: `NUMERIC(12,3)` (Prisma `Decimal`) | **Theo SRS (`NUMERIC(12,3)`)** | Hỗ trợ hàng cân ký (`CAN_KY`) với độ chính xác 3 chữ số thập phân (gram). |
| **Kế thừa Thực thể** | Sơ đồ lớp vẽ quan hệ kế thừa OOP: `TaiKhoan` ➔ `NhanVien`, `QuanLy`; `ThanhToan` ➔ `TienMat`, `ChuyenKhoanQR`; `HangHoa` ➔ `Combo`; `CanhBao` ➔ `CanhBaoCanDate`... | Mục 5.1, 5.3: Bảng CSDL quan hệ chuẩn hóa phẳng: `tai_khoan` (1 bảng + `vai_tro_id`), `thanh_toan` (bảng chung + chi tiết `tien_mat`, `chuyen_khoan_qr`), `canh_bao` (cột `loai`), `combo` (bảng riêng trỏ `hang_hoa_id`). | **Theo SRS** | Tối ưu truy vấn SQL quan hệ trong PostgreSQL, tránh JOIN đa tầng không cần thiết và khớp với Prisma ORM. |
| **Phân bổ Lô (FEFO)** | Sơ đồ lớp liên kết `ChiTietHoaDon` trực tiếp tới 1 `LoHang` | Mục 5.3 (bảng `phan_bo_lo`), FR-KHO-02: Bổ sung bảng trung gian `phan_bo_lo` giữa `ChiTietHoaDon` và `LoHang`. | **Theo SRS** | Khi xuất kho theo FEFO, 1 dòng hàng bán có thể lấy số lượng từ 2 hoặc nhiều lô khác nhau (khi lô cũ không đủ số lượng). Cần `phan_bo_lo` để tính giá vốn và xử lý đổi trả chính xác. |
| **Sổ cái Biến động tồn** | Sơ đồ lớp không có bảng sổ cái, chỉ cập nhật trực tiếp `soLuongTon` trên `LoHang` | Mục 4.1, 5.3 (bảng `bien_dong_ton`), NFR-08: Bắt buộc bảng `bien_dong_ton` Append-only (chỉ INSERT). | **Theo SRS** | Đảm bảo tính bất biến, minh bạch và khả năng kiểm toán tồn kho mọi thời điểm (UR-NF-08). |
| **Thực thể Bổ sung** | Sơ đồ lớp chưa có: `lich_lam_viec`, `danh_sach_soat_han`, `dong_soat_han`, `su_kien_outbox`, `khoa_chong_trung`, `lan_chay_job`, `giao_dich_ngan_hang` | Mục 4.2, 4.3, 5.3: Bổ sung đầy đủ các bảng phục vụ outbox, chống trùng, soát hạn (QT-13), đối soát ngân hàng. | **Theo SRS** | Cần thiết để đáp ứng các quy trình nghiệp vụ QT-13 và yêu cầu phi chức năng (Idempotency, Outbox pattern). |

---

## 2. Mâu thuẫn về Kiến trúc, Hạ tầng & Triển khai

| Hạng mục | Sơ đồ (`docs/so-do.drawio`) | Đặc tả SRS (`docs/SRS.md`) | Quyết định áp dụng | Lý do kỹ thuật |
| :--- | :--- | :--- | :--- | :--- |
| **Hệ quản trị CSDL** | Sơ đồ triển khai ghi: "PostgreSQL hoặc SQLite (đề xuất)" | Mục 2.5, 3.1: Chốt PostgreSQL 16. | **Theo SRS (PostgreSQL 16)** | Cần cơ chế khóa dòng `SELECT ... FOR UPDATE`, extension `unaccent`, `pg_trgm`, giao dịch ACID và xử lý đồng thời cho nhiều quầy. |
=> chốt theo SRS ✅ và bổ sung Cần cơ chế khóa dòng `SELECT ... FOR UPDATE`, extension `unaccent`, `pg_trgm`, giao dịch ACID và xử lý đồng thời cho nhiều quầy. |
| **Hàng đợi & Tác vụ nền (Redis vs pg-boss)** | Sơ đồ thành phần và mục 10.6 SRS có nhắc Redis trong docker-compose | Mục 2.5 (D03), mục 3.1, 4.3 và quy tắc AGENTS.md: Bỏ hoàn toàn Redis/BullMQ. Dùng `pg-boss` trên PostgreSQL. | **Theo SRS (pg-boss trên Postgres, CẤM Redis)** | Đơn giản hóa vận hành máy chủ tại quầy (Windows 10/11 không có Redis chính thức, tránh cài WSL/Docker phức tạp cho khách hàng). |
=> chốt theo SRS ✅
| **Cơ chế xác nhận QR SePay** | Sơ đồ triển khai ghi: "chỉ bật webhook khi test qua tunnel; khi chạy thật nên hỏi API theo chu kỳ" | Mục 2.5 (D04), mục 8.2: Chạy thật dùng Webhook SePay qua Cloudflare Tunnel; Polling API chỉ dùng để test hoặc dự phòng. | **Theo SRS (Webhook qua Tunnel)** | Webhook xử lý realtime tức thì (< 3s), không gây nghẽn kết nối và không phụ thuộc vào chu kỳ quét lặp. |
=> chốt theo SRS ✅
| **Số lượng máy quầy (POS)** | Sơ đồ triển khai chỉ vẽ 1 máy quầy kiêm máy chủ | Mục 2.5 (D01), NFR-02: Thiết kế hỗ trợ 1 đến 3 quầy song song (máy phụ kết nối LAN + offline Dexie). | **Theo SRS (1 đến 3 quầy)** | Đáp ứng đúng yêu cầu hiệu năng URD UR-NF-02 trong giờ cao điểm. |
=> chốt theo SRS ✅
| **AI Service** | Sơ đồ thành phần & triển khai vẽ service Python/FastAPI với 5 model ML, YOLO, Anomaly Detection | Mục 1.2, 8.5: Mô hình học máy ngoài phạm vi; backend chỉ cung cấp Port + Adapter giả lập (mock), không deploy AI service. | **Theo SRS (Port + Mock Adapter)** | URD không yêu cầu huấn luyện/triển khai ML model. Tránh phình to phạm vi dự án; giữ kiến trúc tinh gọn. |
=> chốt theo SRS ✅

---

## 3. Mâu thuẫn về Phân quyền & Mã nguồn

| Hạng mục | Sơ đồ (`docs/so-do.drawio`) | Đặc tả SRS (`docs/SRS.md`) | Quyết định áp dụng | Lý do kỹ thuật |
| :--- | :--- | :--- | :--- | :--- |
| **Kiểm tra quyền hạn** | Sơ đồ tuần tự thể hiện vai trò cố định `QUAN_LY`, `NHAN_VIEN` | Mục 2.2, FR-TK-11: Phân quyền theo mã quyền trong CSDL (`vai_tro_quyen`), decorator `@Quyen('ma.quyen')`. Không hardcode role. | **Theo SRS (`@Quyen(...)`)** | Cho phép gộp vai trò chủ và quản lý (UR-NF-10) và tùy biến quyền linh hoạt mà không cần sửa code. |
=> chốt theo SRS ✅
| **Ngôn ngữ danh pháp mã nguồn** | Một số tên trong sơ đồ viết tiếng Anh hoặc pha trộn (VD: `login()`, `payment`, `bill`) | Mục 1.4, D09: Giữ nguyên tiếng Việt không dấu theo sơ đồ lớp (`HangHoa`, `HoaDon`, `LoHang`...), không trộn lẫn tiếng Anh. | **Theo SRS (Tiếng Việt không dấu chuẩn)** | Đồng bộ nhất quán toàn bộ codebase, DTO, Entity và khớp với ngôn ngữ nghiệp vụ của tài liệu. |
=> chốt theo SRS ✅

