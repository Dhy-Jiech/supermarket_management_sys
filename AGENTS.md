# AGENTS.md — Quy tắc Kỹ thuật & Kiểm thử Dự án Hệ thống Quản lý Siêu thị Mini

## 1. Tài liệu tham chiếu & Nguồn sự thật (Single Source of Truth)
- Trước khi thiết kế bảng, viết API, xử lý logic nghiệp vụ hoặc giao diện, AI Agent **bắt buộc** đối chiếu với:
  - Đặc tả kỹ thuật: `docs/SRS.md` (căn cứ SRS v0.1 ngày 11/11/2026)[cite: 1].
  - Sơ đồ thiết kế 8 trang: `docs/so-do.drawio`[cite: 1].
- **Truy vết yêu cầu:** Mọi chức năng code ra phải bám sát mã chức năng `FR-xxx-nn` và yêu cầu người dùng `UR-xx-nn` tương ứng trong SRS[cite: 1].
- Nếu yêu cầu hiện tại mâu thuẫn với quy tắc trong `docs/SRS.md` hoặc đụng vào các điểm chưa chốt (`D10`–`D20`), phải cảnh báo và xác nhận lại trước khi code[cite: 1].

---

## 2. Tech Stack & Kiến trúc đã chốt (Không tự ý thay đổi)
- **Backend:** NestJS (Modular Monolith) kết hợp Phân tầng + Hexagonal nhẹ (`Controller → Service → Domain → Repository/Adapter`)[cite: 1].
- **Database:** PostgreSQL 16 + Prisma ORM[cite: 1].
  - **Cấm dùng Redis / BullMQ (D03):** Toàn bộ hàng đợi và tác vụ nền (cron jobs) bắt buộc chạy qua **`pg-boss`** trên PostgreSQL hiện có[cite: 1].
- **Realtime:** `@nestjs/websockets` (Socket.IO tại `/ws`) chỉ dùng để đẩy thông báo; dữ liệu chuẩn luôn lấy từ REST API `/api/v1`[cite: 1].
- **Frontend (Monorepo):**
  - `apps/pos`: React + Vite + TypeScript + Zustand + IndexedDB (**Dexie**) đóng gói bằng **Tauri** (cho Windows 10/11)[cite: 1].
  - `apps/quan-tri`: React + Vite + TypeScript + TanStack Query + **Ant Design** (`vi_VN`)[cite: 1].
  - `packages/shared`: Dùng chung kiểu dữ liệu (sinh từ OpenAPI) và gói tính tiền `@sieuthi/tinh-tien`[cite: 1].
- **Kiến trúc Frontend:** MVVM nhẹ (`View` chỉ hiển thị, không gọi trực tiếp `axios` hay `Dexie`; `ViewModel` là custom hook + Zustand store)[cite: 1].
- **Tích hợp ngoài & Triển khai (D02, D04):**
  - Thanh toán QR qua **SePay** (Port `DichVuThanhToan`): dùng Webhook `/webhook/sepay` khi chạy thật, chỉ dùng Polling API khi dev/test[cite: 1].
  - Truy cập từ xa qua **Cloudflare Tunnel + Cloudflare Access** (không dùng Tailscale/WireGuard)[cite: 1].

---

## 3. Quy ước Mã nguồn & Dữ liệu Bắt buộc (Strict Conventions)
1. **Danh pháp Việt không dấu (D09):**
   - Giữ nguyên tên tiếng Việt không dấu khớp với sơ đồ lớp[cite: 1]:
     - Model/Class: `PascalCase` (`HangHoa`, `HoaDon`, `LoHang`...)[cite: 1].
     - Bảng & cột CSDL: `snake_case` (`hang_hoa`, `hoa_don`, `chi_nhanh_id`...)[cite: 1].
     - Trường JSON DTO / biến TS: `camelCase` (`tenHang`, `soLuong`, `maVach`...)[cite: 1].
     - Đường dẫn API: `kebab-case` dưới tiền tố `/api/v1` (ví dụ: `/api/v1/hoa-don`)[cite: 1].
   - **Tuyệt đối không trộn lẫn tiếng Anh và tiếng Việt** trong tên biến/bảng[cite: 1].
2. **Kiểu dữ liệu tiền tệ, số lượng & thời gian:**
   - **Tiền:** Số nguyên đồng (`BIGINT` trong DB, `bigint`/`number` nguyên trong TS), **cấm dùng số thực (`float`/`double`)**[cite: 1]. Làm tròn nửa lên đến 1 đồng tại từng dòng hàng[cite: 1].
   - **Số lượng:** `NUMERIC(12,3)` trong DB (`Decimal` trong Prisma) để hỗ trợ hàng cân ký (`CAN_KY`)[cite: 1].
   - **Thời gian:** Lưu UTC (`timestamptz`), hiển thị múi giờ `Asia/Ho_Chi_Minh` (`dd/MM/yyyy`)[cite: 1].
   - **Khóa chính & Chống trùng:** UUID v7; mọi `POST` tạo chứng từ (`/hoa-don`, `/phieu-nhan-hang`, `/phieu-doi-tra`, `/phieu-huy-hang`, `/phieu-dieu-chinh`, `/thanh-toan/qr`) bắt buộc kiểm tra header `Idempotency-Key`[cite: 1].
3. **Quy tắc nghiệp vụ & CSDL bất biến:**
   - Mọi bảng nghiệp vụ phải có cột `chi_nhanh_id`, `tao_luc`, `cap_nhat_luc`, `tao_boi`, `phien_ban`[cite: 1].
   - **Không xóa vật lý (Hard Delete):** Chứng từ và dữ liệu lịch sử không được xóa; danh mục chỉ đổi `trang_thai`[cite: 1].
   - **Sổ cái chỉ ghi thêm (Append-only):** Các bảng `bien_dong_ton`, `nhat_ky_he_thong`, `lich_su_diem`, `cong_no_ncc` chỉ cho phép `INSERT` (tài khoản DB ứng dụng không có quyền `UPDATE`/`DELETE`)[cite: 1].
   - **Module Isolation:** Không import `Repository` của module khác; giao dịch liên module chạy đồng bộ trong cùng một Prisma `$transaction` và ghi sự kiện phụ vào bảng `su_kien_outbox`[cite: 1].
   - **Trừ kho FEFO:** Bắt buộc khóa dòng (`SELECT ... FOR UPDATE`) theo thứ tự `han_su_dung ASC NULLS LAST, ngay_nhap ASC`[cite: 1]. Cấm bán hàng dưới giá vốn (trừ khuyến mãi cận date có xác nhận của quản lý)[cite: 1].
   - **Phân quyền:** Không hardcode `if (role === 'QUAN_LY')`; bắt buộc kiểm tra theo mã quyền qua decorator `@Quyen('ma.quyen')` và hỗ trợ `X-Token-Duyet` (PIN băm `argon2`)[cite: 1].

---

## 4. Quy tắc Bắt buộc Sau Khi Viết Code: Kiểm thử & Đánh giá Chức năng
Mỗi khi hoàn thành việc viết mới hoặc chỉnh sửa một chức năng/module, AI Agent **không được dừng lại ở việc xuất code**, mà bắt buộc phải thực hiện và trình bày đầy đủ **4 bước Kiểm thử & Đánh giá Chức năng** dưới đây trước khi kết thúc lượt trả lời:

### Bước 1: Viết & Chạy Kiểm thử Tự động (Automated Tests)
- **Unit Test (Jest/Vitest):** Viết test cho logic miền, thuật toán tính tiền (`@sieuthi/tinh-tien` yêu cầu phủ 100% nhánh), trừ kho FEFO, tích/đổi điểm, chuyển đổi máy trạng thái[cite: 1].
- **Integration / E2E Test (Supertest + PostgreSQL):** Kiểm thử luồng API thật bao gồm:
  - **Happy Path:** Luồng chạy thành công đúng đặc tả[cite: 1].
  - **Edge Cases & Error Handling:** Kiểm tra đủ các mã lỗi HTTP quy định trong mục 8.1 (`400`, `401`, `403`, `404`, `409 TRUNG_MA/KHONG_DU_TON/CHUA_MO_CA`, `422 DUOI_GIA_VON/THIEU_LY_DO`)[cite: 1].
  - **Concurrency & Idempotency:** Test gửi trùng `Idempotency-Key` không tạo bản ghi lặp; test 2 yêu cầu trừ cùng 1 lô cuối cùng[cite: 1].
- Chạy lệnh test (`npm run test` / `npm run test:e2e`) và đảm bảo tất cả test case đều `PASS`[cite: 1].

### Bước 2: Cung cấp Kịch bản & Dữ liệu Kiểm thử Thủ công (Manual Verification Payload)
- Cung cấp sẵn mẫu HTTP Request (`cURL` hoặc JSON Body kèm các Header bắt buộc như `Authorization`, `Idempotency-Key`, `X-Token-Duyet`, `X-May-Id`) cho cả trường hợp thành công và trường hợp lỗi để lập trình viên test nhanh[cite: 1].

### Bước 3: Bảng Đánh giá Đối chiếu Tiêu chí Nghiệm thu (Checklist DoD - Mục 11.3)
Cuối mỗi lần code xong, bắt buộc in ra bảng tự đánh giá chức năng theo đúng 8 tiêu chí hoàn thành của SRS[cite: 1]:

| Tiêu chí đánh giá (SRS 11.3) | Trạng thái | Ghi chú / Bằng chứng kiểm tra |
| :--- | :---: | :--- |
| 1. Đúng quy tắc nghiệp vụ SRS (`FR-xxx`) & `UR-xx` | ✅/❌ | ... |
| 2. Đã viết & chạy pass Unit/Integration Test (nhánh chính + lỗi) | ✅/❌ | Số lượng test case pass, % coverage |
| 3. Đã cập nhật Prisma Migration & Seed (nếu đổi schema) | ✅/❌ | Tên file migration |
| 4. Đã cập nhật tài liệu OpenAPI (`@nestjs/swagger`) | ✅/❌ | ... |
| 5. Đã ghi `nhat_ky_he_thong` & `bien_dong_ton` (nếu có) | ✅/❌ | ... |
| 6. Đã gắn Guard phân quyền đúng mã `@Quyen(...)` | ✅/❌ | ... |
| 7. Bảo mật (không hardcode secret, validate DTO, không lộ hash) | ✅/❌ | ... |
| 8. Hiệu năng & Ràng buộc kỹ thuật (FEFO lock, BigInt, Idempotency) | ✅/❌ | ... |

### Bước 4: Đề xuất Rủi ro & Bước tiếp theo
- Chỉ ra ngắn gọn các điểm cần lưu ý khi ghép nối Frontend POS (offline Dexie) hoặc các module liên quan[cite: 1].

Đầu mỗi phiên: đọc docs/TIEN-DO.md, docs/GIA-DINH.md, docs/CAU-HOI-MO.md, docs/MAU-THUAN.md.
Cuối mỗi phiên hoặc trước khi dừng: cập nhật docs/TIEN-DO.md.