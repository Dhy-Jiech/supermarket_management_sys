# Tài liệu đặc tả yêu cầu phần mềm (SRS) – Hệ thống quản lý siêu thị mini

Phiên bản 0.1 (bản nháp cho nhóm lập trình) · ngày 11/11/2026 · căn cứ: URD v0.8 và bộ sơ đồ drawio 8 trang (use case, hoạt động, lớp, gói, tuần tự, trạng thái, thành phần, triển khai)

## 1. Giới thiệu

### 1.1 Mục đích

SRS này chuyển các yêu cầu nghiệp vụ trong URD thành đặc tả để lập trình: kiến trúc, mô hình dữ liệu, API, quy tắc xử lý, sự kiện, tác vụ nền, đồng bộ offline, yêu cầu phi chức năng và tiêu chí nghiệm thu. Mỗi mục kỹ thuật ghi mã yêu cầu URD (UR-xx-nn) để truy vết. Tài liệu không thêm tính năng ngoài URD; phần nào là bổ sung kỹ thuật hoặc chưa chốt thì được đánh dấu rõ (“bổ sung kỹ thuật”, “cần chốt Dxx”).

### 1.2 Phạm vi

- **Trong phạm vi:** năm giai đoạn của URD mục 6.1: (1) nền tảng dữ liệu, tài khoản, phân quyền, danh mục; (2) mua hàng, nhận hàng, tồn kho theo lô và hạn; (3) bán hàng tại quầy, thiết bị, thanh toán QR, đổi trả, ca; (4) kiểm kê, soát hạn trên kệ, điều chỉnh, hủy hàng, xử lý hàng cận date, báo cáo; (5) khách hàng thân thiết.

- **Ngoài phạm vi:** khuyến mãi nâng cao, đa chi nhánh, kênh online, hóa đơn điện tử (URD mục 6.2 và 8). Dữ liệu vẫn có trường chi nhánh và API có phiên bản để mở rộng sau (UR-NF-12, UR-NF-13).

- **AI service** (chatbot, phân tích, nhận diện hàng lỗi) có trong sơ đồ thành phần nhưng không có yêu cầu trong URD. SRS chỉ mô tả giao diện tích hợp ở mục 8.5; mô hình học máy không thuộc tài liệu này.

### 1.3 Tài liệu tham chiếu

| Tài liệu | Dùng để |
|----|----|
| URD v0.8 (docx) | Nguồn yêu cầu, mã UR-xx-nn, quy trình QT-01 đến QT-13 |
| quản_lý_siêu_thị_mini.drawio, trang “sơ đồ lớp” | Thực thể, thuộc tính, phương thức, quan hệ, kiểu liệt kê |
| Trang “sơ đồ hoạt động”, “sơ đồ tuần tự” | Trình tự xử lý, nhánh điều kiện |
| Trang “sơ đồ trạng thái” | Vòng đời của tài khoản, ca, đơn đặt hàng, phiếu điều chỉnh, hóa đơn, lô hàng |
| Trang “Sơ đồ gói”, “Sơ đồ Thành phần”, “Sơ đồ Triển khai” | Kiến trúc module, port/adapter, môi trường chạy |

### 1.4 Quy ước

- **Mã yêu cầu SRS:** FR-xxx-nn (chức năng, xxx là mã module), NFR-nn (phi chức năng), D-nn (điểm cần chốt). Mỗi FR ghi UR tương ứng.

- **Danh pháp trong mã:** giữ tên Việt không dấu theo sơ đồ lớp (HangHoa, HoaDon, LoHang…) cho model, bảng (snake_case: hang_hoa, hoa_don), DTO và đường dẫn API (kebab-case: /hoa-don). Lý do: khớp với URD, sơ đồ và cách nhóm gọi tên. Nếu nhóm muốn tên tiếng Anh thì đổi toàn bộ một lần ở đầu dự án, không trộn hai kiểu.

- **Tiền:** số nguyên đồng (VND, BIGINT), không dùng số thực. **Số lượng:** NUMERIC(12,3) vì có hàng cân ký. Sơ đồ lớp ghi double, khi lập trình phải đổi theo quy ước này.

- **Thời gian:** lưu UTC (timestamptz), hiển thị múi giờ Asia/Ho_Chi_Minh.

- **Từ viết tắt:** POS (máy bán hàng tại quầy), FEFO (lô hết hạn sớm nhất trừ trước), SKU, RBAC (phân quyền theo vai trò), DTO, UUID.

### 1.5 Đối tượng đọc

Lập trình viên backend, frontend, người kiểm thử, người triển khai. Phần nghiệp vụ chi tiết xem URD; SRS chỉ nhắc lại khi cần để lập trình đúng.

## 2. Mô tả tổng quan

### 2.1 Bối cảnh và ranh giới hệ thống

Hệ thống phục vụ một siêu thị mini một cửa hàng: bán hàng tại quầy, quản lý hàng hóa, kho theo lô và hạn, mua hàng và công nợ nhà cung cấp, ca làm việc, khách hàng thân thiết, báo cáo.

Hệ thống ngoài mà phần mềm giao tiếp:

| Hệ thống ngoài | Vai trò | Hướng và giao thức |
|----|----|----|
| SePay (qua port DichVuThanhToan) | Tạo mã VietQR động, báo biến động số dư, API tra giao dịch | HTTPS, header Authorization: Apikey |
| Ngân hàng | Tài khoản nhận tiền, liên kết với SePay | Gián tiếp qua SePay |
| Dịch vụ thông báo (DichVuThongBao) | SMS, Email, Push | HTTPS, chỉ cần Internet |
| Thiết bị quầy (thietBi) | Máy quét mã vạch, máy in K80, két tiền, cân điện tử, màn hình phụ, camera | Ứng dụng desktop nối trực tiếp (mục 4.6) |
| AI service (tùy chọn) | Chatbot, phân tích, nhận diện hàng lỗi | REST nội bộ, AI không ghi vào CSDL vận hành |

### 2.2 Người dùng và phân quyền

Hai vai trò theo URD: **QUAN_LY** (quản lý/chủ cửa hàng) và **NHAN_VIEN**. Cửa hàng nhỏ có thể gộp vai trò chủ và quản lý (UR-NF-10), nên phân quyền cài theo **mã quyền gán cho vai trò trong dữ liệu**, không viết cứng if (role === 'QUAN_LY') trong mã. Guard của NestJS đọc mã quyền của người dùng đã đăng nhập.

Bảng quyền mặc định (từ URD mục 4.6, UR-PQ-02). “Duyệt” nghĩa là thao tác cần người có quyền QUAN_LY, tại chỗ có thể xác nhận bằng PIN (UR-PQ-03).

| Mã quyền | Thao tác | QUAN_LY | NHAN_VIEN |
|----|----|----|----|
| danh_muc.ghi | Tạo, sửa danh mục, nhóm hàng, loại hàng | Có | Chỉ tra cứu |
| gia.sua | Sửa giá bán, xem lịch sử đổi giá | Có | Không |
| gia.giam_tay | Giảm giá tay | Đến trần giảm giá | Hạn mức thấp, vượt thì xin duyệt |
| mua_hang.ghi | Lập, sửa, gửi đơn đặt hàng | Có | Không |
| nhan_hang.ghi | Tạo phiếu nhận hàng, đối soát | Có | Có |
| can_date.xu_ly | Xử lý hàng cận date (hạ giá, combo) | Có | Không |
| kiem_ke.ke_hoach | Lên kế hoạch kiểm kê | Có | Không |
| kiem_ke.thuc_hien | Kiểm kê, lập phiếu điều chỉnh, soát hạn | Có | Có |
| kho.duyet | Duyệt điều chỉnh, xác nhận hủy hàng | Có | Lập phiếu, đề xuất hủy |
| hoa_don.huy_doi_tra_duyet | Hủy hóa đơn, duyệt đổi trả | Có | Không, xin duyệt |
| ca.xac_nhan_chenh_lech | Xác nhận chênh lệch ca | Có | Không (giải trình) |
| tai_khoan.quan_ly | Tạo tài khoản, đặt lại mật khẩu, khóa tài khoản | Có | Không |
| ca.lap_lich | Lập ca làm việc | Có | Không |
| bao_cao.ban_hang_kho | Báo cáo bán hàng và kho | Có | Không |
| bao_cao.tai_chinh | Báo cáo tài chính | Có | Không |
| cau_hinh.diem_voucher | Tỷ lệ tích điểm, hạn dùng điểm, mức voucher | Có | Không |
| khach_hang.quan_ly | Xem danh sách, hồ sơ, lịch sử mua và điểm; sửa thông tin | Có | Không |
| khach_hang.dieu_chinh_diem | Điều chỉnh điểm thủ công, gộp hồ sơ khách | Có | Không, xin duyệt |
| ban_hang.tich_diem | Đăng ký khách, tích điểm, đổi điểm tại quầy | Có | Có |

Mọi chức năng đều yêu cầu đăng nhập (UR-PQ-06). Mã quyền và hạn mức nằm trong bảng vai_tro_quyen và cau_hinh (mục 5.2).

### 2.3 Môi trường vận hành và triển khai

- **Máy chủ** là máy tính tại cửa hàng (theo sơ đồ triển khai: một máy quầy kiêm máy chủ). Backend chạy nền như một dịch vụ hệ điều hành, tự khởi động cùng máy; CSDL và thư mục ảnh nằm trên máy này. Không thuê máy chủ ngoài.

- **Máy bán hàng (POS):** ứng dụng desktop Tauri. Trên máy chủ, ứng dụng gọi backend qua localhost. Nếu có thêm quầy (URD yêu cầu 3 quầy chạy song song, UR-NF-02) thì các máy đó nối backend qua mạng LAN và dùng chế độ offline khi mất kết nối (mục 4.5).

- Máy quản lý ở mạng khác truy cập hệ thống qua Cloudflare Tunnel kết hợp Cloudflare Access. Backend vẫn chỉ nghe localhost (hoặc giao diện LAN), tunnel chuyển tiếp vào cổng đó; không mở cổng router. Mọi truy cập từ xa dùng HTTPS và đăng nhập như bình thường. Xem mục 10.

- **Mất Internet:** bán tiền mặt, kho, kiểm kê vẫn chạy; thanh toán QR phải xác nhận tay (UR-TB-06); chatbot và thông báo tạm ngưng (theo sơ đồ triển khai).

- **Sao lưu:** dữ liệu chỉ nằm trên một máy nên bắt buộc sao lưu định kỳ ra nơi khác (mục 10.4).

### 2.4 Giả định và ràng buộc

- Một cửa hàng, một CSDL, nhưng mọi bảng nghiệp vụ có cột chi_nhanh_id (UR-NF-12).

- Quét mã vạch chỉ nhận ra loại sản phẩm, không nhận ra lô. Khi bán, hệ thống trừ lô theo FEFO nên tồn theo lô là số sổ sách, được hiệu chỉnh bằng soát hạn và kiểm kê (UR-TK-03, QT-13).

- Tồn kho chỉ thay đổi qua chứng từ (phiếu nhận, hóa đơn, phiếu đổi trả, phiếu điều chỉnh, phiếu hủy, phiếu trả) có người lập, và người duyệt khi cần (UR-NF-08).

- Hóa đơn đã thanh toán chỉ đảo ngược bằng phiếu đổi trả hoặc hủy có duyệt (UR-NF-11).

### 2.5 Các quyết định kỹ thuật đã chốt trước khi lập trình

| Mã | Nội dung | Quyết định đã chốt |
|----|----|----|
| D01 | Số quầy: URD yêu cầu 3 quầy song song (UR-NF-02), sơ đồ triển khai chỉ có 1 máy quầy kiêm máy chủ | Thiết kế cho 1 đến 3 quầy; máy ngoài máy chủ dùng LAN và hàng đợi offline |
| D02 | Máy quản lý từ xa: Tailscale hay Cloudflare Tunnel | Dùng Cloudflare Tunnel kết hợp Cloudflare Access cho máy quản lý truy cập từ xa; không sử dụng Tailscale/WireGuard trong phương án triển khai đã chốt (mục 10.3). |
| D03 | Redis trên máy cửa hàng (nếu là Windows, Redis không có bản chính thức) | Dùng pg-boss làm hàng đợi và xử lý tác vụ nền trên PostgreSQL; không triển khai Redis/BullMQ (mục 3.1, 4.3). |
| D04 | Xác nhận QR: webhook qua tunnel hay hỏi API giao dịch SePay | Khi chạy thật, SePay gửi webhook đến backend qua Cloudflare Tunnel để xác nhận QR. Hỏi API giao dịch theo chu kỳ chỉ dùng để kiểm thử hoặc trong trường hợp đã có tunnel công khai (mục 8.2). |
| D05 | Thứ tự tích điểm và đổi điểm, số tiền dùng để tính điểm (URD mục 7.2) | Xét đủ điểm theo số dư trước hóa đơn; tích điểm sau khi thanh toán xong, tính trên số tiền khách thực trả (mục 6.9) |
| D06 | Tỷ lệ quy đổi tiền sang điểm, hạn dùng điểm, mức voucher | Chưa có số liệu; mẫu: 10.000đ = 1 điểm, voucher 100/200/300 điểm giảm 20.000/30.000/50.000đ, hạn điểm không đặt |
| D07 | Chu kỳ soát hạn cho mức cảnh báo 1 và 2 | Cấu hình được; mẫu: mức 1 mỗi ngày, mức 2 ba ngày một lần |
| D08 | Mở khóa tài khoản: URD chỉ có “khóa” | Bổ sung kỹ thuật chức năng mở khóa cho quản lý |
| D09 | Tên mã nguồn: Việt không dấu theo sơ đồ hay tiếng Anh | Việt không dấu theo sơ đồ (mục 1.4) |

## 3. Đánh giá kiến trúc và công nghệ đã chọn

### 3.1 Nhận xét từng lựa chọn

| Lựa chọn | Đánh giá | Điều kiện và lưu ý khi lập trình |
|----|----|----|
| NestJS | Phù hợp: module, guard, interceptor khớp với phân quyền, nhật ký thao tác và mô hình module của sơ đồ gói | Một module Nest cho mỗi module trong sơ đồ gói; không để module gọi thẳng repository của module khác, chỉ gọi service hoặc nhận sự kiện |
| PostgreSQL | Phù hợp, nên chọn thay vì SQLite khi có từ hai máy bán hàng: khóa dòng (SELECT … FOR UPDATE), giao dịch, unaccent để tìm không dấu (UR-BH-02), JSONB | Sơ đồ triển khai ghi “PostgreSQL hoặc SQLite”: SRS chốt PostgreSQL. Cài như dịch vụ, bật sao lưu pg_dump hằng ngày |
| Prisma | Phù hợp: kiểu chặt, migration tự sinh | Trừ kho FEFO và cộng điểm cần khóa dòng nên dùng \$queryRaw hoặc \$transaction với mức cô lập phù hợp; tiền dùng BigInt, số lượng dùng Decimal. TypeORM là phương án thay thế, không bắt buộc |
| WebSocket | Phù hợp để đẩy sự kiện từ backend xuống POS và máy quản lý | Biến động số dư không đi thẳng từ ngân hàng về POS: SePay (webhook khi chạy thật; hỏi API theo chu kỳ chỉ dùng để kiểm thử hoặc khi đã có tunnel công khai) → backend xác nhận → WebSocket báo POS. Có thể dùng @nestjs/websockets với Socket.IO để có sẵn tự nối lại |
| pg-boss | Phù hợp: hàng đợi và tác vụ nền chạy trên PostgreSQL hiện có, không cần cài thêm Redis. | Dùng pg-boss thống nhất cho các tác vụ nền (D03). Job phải có cơ chế chạy bù khi khởi động và xử lý idempotent. |
| React + Vite + TypeScript | Phù hợp cho SPA POS và dashboard | Tách hai ứng dụng trong cùng kho mã (pos, quan-tri) dùng chung gói shared; build POS gọn để quét mã dưới 0,3 giây |
| Zustand | Phù hợp cho giỏ hàng và nhiều đơn lưu tạm (UR-BH-03) | Dùng cho trạng thái cục bộ POS. Dữ liệu từ server của dashboard nên dùng TanStack Query, không nhét vào Zustand |
| Ant Design | Phù hợp cho dashboard: bảng, form, biểu đồ | Màn hình POS nên hạn chế component nặng, ưu tiên tốc độ render; cài ngôn ngữ vi_VN |
| Tauri | Phù hợp để nối thiết bị và đóng gói gọn | Cần một phần Rust cho cổng USB/COM; giữ phần Rust mỏng (các lệnh gửi và nhận byte thô), logic tạo lệnh máy in ESC/POS và đọc cân viết bằng TypeScript. Nếu nhóm không có người biết Rust, cân nhắc trước khi chọn |
| IndexedDB (Dexie) | Phù hợp cho cache danh mục và hàng đợi đồng bộ | Trong Tauri dữ liệu nằm trong hồ sơ WebView, có thể mất khi cài lại; hàng đợi chưa đồng bộ phải có nút xuất tệp dự phòng và cảnh báo khi còn đơn chưa gửi |

### 3.2 Kiến trúc backend: phân tầng kết hợp Hexagonal và hướng sự kiện

**Kết luận: hợp lý**, với điều kiện giữ ở mức *modular monolith* như sơ đồ gói và không làm quá tay.

- **Phân tầng và Hexagonal không mâu thuẫn.** Hexagonal quy định hướng phụ thuộc: nghiệp vụ ở trong, tích hợp ngoài ở rìa. Trong mỗi module dùng bốn lớp: *Controller → Service (use case) → Domain (thực thể, quy tắc) → Repository và Adapter*. Phụ thuộc chỉ đi vào trong; domain không import Prisma, NestJS hay thư viện HTTP.

- **Chỉ tạo port ở nơi có lợi.** Bắt buộc có port cho dịch vụ ngoài: DichVuThanhToan, DichVuThongBao, DichVuChatAI, DichVuPhanTichAI, DichVuQuetHangLoi (đúng sơ đồ gói). Với repository, chỉ tách interface ở các module có logic phức tạp cần kiểm thử không cần CSDL (banHang, kho, khachHang). Module đơn giản (nhà cung cấp, nhóm hàng) để service gọi repository cụ thể, tránh viết lớp thừa.

- **Hướng sự kiện nên giới hạn.** Dùng sự kiện trong tiến trình (EventEmitter của Nest) cộng hàng đợi cho việc chậm hoặc việc ngoài (in, thông báo, báo cáo, AI). Không dùng message broker, không event sourcing, không CQRS đầy đủ.

- **Quy tắc quan trọng:** giao dịch cốt lõi chạy **đồng bộ trong một transaction**: lưu hóa đơn, trừ kho FEFO, ghi thanh toán, tích điểm, ghi sổ điểm. Sự kiện chỉ dành cho phản ứng phụ (in, thông báo, cập nhật báo cáo, kiểm tra tồn thấp). Lý do: URD yêu cầu điểm đã phát trừ điểm đã dùng luôn khớp số dư (cổng nghiệm thu giai đoạn 5); làm bất đồng bộ dễ lệch.

- **Outbox đơn giản** để không mất sự kiện khi máy sập: ghi bản ghi vào bảng su_kien_outbox trong cùng transaction, worker đọc và phát (mục 4.2).

- **Rủi ro cần tránh:** quá nhiều lớp cho các màn hình chỉ thêm, sửa, xóa. Cho phép Service gọi thẳng Repository cho CRUD đơn giản.

### 3.3 Kiến trúc frontend: MVVM

**Kết luận: hợp lý ở mức “MVVM nhẹ” trên React**, nếu thống nhất cách ánh xạ:

| Thành phần MVVM | Trong dự án React |
|----|----|
| View | Component TSX chỉ hiển thị và gửi sự kiện; không gọi API, không chứa quy tắc nghiệp vụ |
| ViewModel | Custom hook cho mỗi màn hình, kèm Zustand store (POS): trạng thái màn hình, lệnh, phím tắt F1 đến F7, kiểm tra dữ liệu nhập |
| Model | Kiểu miền, repository gọi API và Dexie, bộ đồng bộ offline |

- React không có ràng buộc dữ liệu hai chiều như WPF nên MVVM ở đây là quy ước tách lớp, không phải tính năng của thư viện. Lợi ích chính: kiểm thử ViewModel (giỏ hàng, nhiều đơn lưu tạm, tính tiền thối, hàng đợi offline) mà không cần giao diện.

- Giá trị lớn nhất ở **màn hình POS**. Với dashboard (bảng, form, báo cáo) dùng TanStack Query làm lớp Model/Repository và hook làm ViewModel; không cần store riêng cho từng màn hình.

- Rủi ro: viết thừa lớp cho màn hình đơn giản. Chuẩn tối thiểu: mỗi màn hình một View và một hook ViewModel; component không import trực tiếp axios hay Dexie.

### 3.4 Các điểm kỹ thuật bắt buộc bổ sung

1.  **Tiền kiểu số nguyên**, số lượng NUMERIC(12,3); làm tròn dòng hàng đến 1 đồng bằng quy tắc thống nhất (mục 6.8).

2.  **Mã định danh do máy tạo (UUID)** cho hóa đơn và dòng kiểm kê, kèm khóa chống trùng, để POS offline tạo hóa đơn không đụng mã và đồng bộ lại không tạo hóa đơn trùng (UR-NF-05).

3.  **Trừ kho FEFO có khóa dòng** để hai quầy không bán cùng một lô vượt tồn.

4.  **Nhật ký thao tác chỉ ghi thêm:** tài khoản CSDL của ứng dụng không có quyền UPDATE/DELETE bảng này (UR-NF-09).

5.  **PIN duyệt tại chỗ** lưu dạng băm (argon2), khóa tạm sau nhiều lần sai (UR-PQ-03).

6.  **Job lặp phải chạy bù** khi ứng dụng khởi động lại sau khi tắt máy, và chạy lặp lại không gây trùng (idempotent).

7.  **API có phiên bản** /api/v1 và tài liệu OpenAPI để mở rộng kênh online sau này (UR-NF-13).

8.  **Cập nhật ứng dụng POS** bằng trình cập nhật của Tauri và đối chiếu phiên bản API khi khởi động, tránh POS cũ gọi backend mới sai hợp đồng.

## 4. Kiến trúc chi tiết

### 4.1 Backend: module, lớp và quy tắc gọi

Backend là một ứng dụng NestJS (modular monolith). Mỗi module trong sơ đồ gói là một module Nest. Cấu trúc thư mục đề xuất:

server/\
prisma/ schema.prisma, migrations/, seed.ts\
src/\
main.ts, app.module.ts\
common/ guard (xac-thuc, quyen), interceptor (nhat-ky, chong-trung), filter (loi), pipe, decorator @Quyen()\
config/ đọc và kiểm tra biến môi trường (.env)\
ports/ interface DichVuThanhToan, DichVuThongBao, DichVuChatAI, DichVuPhanTichAI, DichVuQuetHangLoi\
adapters/ thanh-toan (SePay), thong-bao, chat-ai, phan-tich-ai, quet-hang-loi\
modules/\
tai-khoan/ danh-muc/ khuyen-mai/ mua-hang/ kho/ kiem-ke/\
ban-hang/ thanh-toan/ ca-va-cau-hinh/ khach-hang/ bao-cao/\
(mỗi module) controller.ts · dto/ · service.ts · domain/ · repository.ts · events/\
jobs/ quet-han-su-dung, canh-bao-ton-thap, doi-soat-sepay, nhac-lich-kiem-ke, sao-luu\
realtime/ gateway WebSocket

Bảng module (theo sơ đồ gói và thành phần):

| Module | Thực thể sở hữu | Nhiệm vụ | Gọi sang module khác |
|----|----|----|----|
| taiKhoan | TaiKhoan, NhanVien, QuanLy, NhatKyHeThong, vai trò, quyền | Đăng nhập, JWT, PIN duyệt, nhật ký, lịch làm việc | Không |
| danhMuc | HangHoa, NhomHang, DonViQuyDoi, LichSuDoiGia | Danh mục, giá, nhập từ Excel, tìm kiếm | taiKhoan (nhật ký) |
| khuyenMai | KhuyenMai, Combo, ChiTietCombo | Khuyến mãi cơ bản, combo, trần giảm giá | danhMuc |
| muaHang | DonDatHang, PhieuNhanHang, PhieuTraHang, NhaCungCap, CongNoNCC | Đặt, nhận, trả hàng, công nợ | kho (tạo lô, cộng tồn), danhMuc |
| kho | LoHang, CanhBao, PhieuHuyHang, soát hạn, sổ biến động tồn | Tồn theo lô, FEFO, cảnh báo, hủy hàng, soát hạn (QT-13) | kiemKe (phiếu điều chỉnh), khuyenMai |
| kiemKe | KeHoachKiemKe, PhieuKiemKe, PhieuDieuChinh | Kiểm kê, điều chỉnh tồn | kho |
| banHang | HoaDon, ChiTietHoaDon, PhieuDoiTra | Giỏ hàng phía server, thanh toán, đổi trả | danhMuc, khuyenMai, kho, thanhToan, khachHang, caVaCauHinh |
| thanhToan | ThanhToan, TienMat, ChuyenKhoanQR | QR, xác nhận thanh toán | port DichVuThanhToan |
| caVaCauHinh | CaLamViec, DongDoiSoat, BienBanKetCa, CauHinhHeThong | Ca, đối soát, cấu hình | thanhToan, banHang (đọc) |
| khachHang | KhachHang, LichSuDiem, MucVoucher | Hồ sơ, điểm, voucher | caVaCauHinh (cấu hình điểm) |
| baoCao | BaoCao, đối soát, hao hụt | Báo cáo chỉ đọc, xuất Excel và PDF, API cho chatbot | Đọc dữ liệu, không ghi |
| ketQuaPhanTich | Kết quả AI | Lưu và hiển thị kết quả AI (tùy chọn) | port AI |

Ghi chú: sơ đồ gói chưa có module soát hạn; SRS đặt soát hạn (QT-13) trong module kho vì thao tác trên lô, và gọi kiemKe để lập phiếu điều chỉnh. Nguồn: bổ sung kỹ thuật.

**Quy tắc gọi giữa các module**

1.  Module chỉ gọi *service* của module khác (qua interface được export), không import repository hay model của module khác.

2.  Không gọi vòng tròn. Nếu cần hai chiều thì một chiều dùng sự kiện.

3.  Trừ kho, cộng tồn, ghi biến động tồn chỉ thực hiện trong kho.service. Các module khác không ghi trực tiếp vào bảng lo_hang hay bien_dong_ton.

4.  Giao dịch nhiều module (ví dụ thanh toán hóa đơn) được điều phối bởi service của module khởi tạo (banHang) và chạy trong một transaction; các service khác nhận đối tượng transaction (tx) làm tham số.

5.  Controller chỉ định tuyến, kiểm tra dữ liệu vào (DTO, class-validator) và quyền (@Quyen('mã.quyền')). Quy tắc nghiệp vụ nằm trong service và domain.

### 4.2 Sự kiện và outbox

Sự kiện trong sơ đồ gói: BanHangXong, TichDiem, NhapKho, CanDate, TonThap. SRS bổ sung các sự kiện còn lại để đủ cho các quy trình.

| Sự kiện | Phát bởi | Nội dung chính | Người nghe và việc làm |
|----|----|----|----|
| BanHangXong | banHang, sau khi commit hóa đơn | hoaDonId, caId, khachHangId, tongTien | In hóa đơn và mở két (gửi lệnh in xuống máy POS), baoCao làm mới số liệu, kho kiểm tra tồn thấp |
| TichDiem | khachHang, khi ghi sổ điểm | khachHangId, soDiem, soDuSau, hoaDonId | Thông báo màn hình thu ngân (cập nhật số điểm hiển thị) |
| NhapKho | kho, khi cộng tồn từ phiếu nhận | loHangId, hangHoaId, soLuong | muaHang ghi công nợ (UR-MH-08), kho xóa cảnh báo tồn thấp nếu đã đủ |
| CanDate | job quét hạn | loHangId, mucDo (1 hoặc 2), soNgayConLai | thongBao gửi quản lý (WebSocket, SMS, Email, Push), kho cân nhắc lập danh sách soát hạn |
| TonThap | kho hoặc job | hangHoaId, tonHienTai, slDeXuatMua | thongBao gửi quản lý, muaHang lưu đề xuất mua |
| ThanhToanQRXacNhan | thanhToan | chuyenKhoanQrId, soTien, maGiaoDich, tuDong | Realtime báo POS đang chờ (mục 4.4) |
| HoaDonDaHuy, DoiTraHoanTat | banHang | hoaDonId hoặc phieuDoiTraId | khachHang điều chỉnh điểm (UR-KH-08, UR-KH-15), baoCao |
| CaDaKet | caVaCauHinh | caId, coChenhLechVuotNguong | Thông báo quản lý nếu ca chờ xác nhận |
| DieuChinhDuocDuyet, HuyHangXacNhan | kiemKe, kho | phieuId | baoCao (hao hụt, chi phí) |
| DanhSachSoatHanDaLap | kho, job | danhSachId, soDong | Thông báo nhân viên (QT-13, UR-TK-19) |

**Outbox (bổ sung kỹ thuật).** Khi nghiệp vụ cần phát sự kiện, service ghi một dòng vào su_kien_outbox **trong cùng transaction** với dữ liệu nghiệp vụ. Một worker đọc các dòng chưa phát, phát cho người nghe, đánh dấu da_phat_luc. Người nghe phải xử lý lặp lại được (idempotent) vì có thể nhận sự kiện hai lần sau khi máy khởi động lại. Cách này thay cho việc phát sự kiện trực tiếp trong bộ nhớ, dễ mất khi mất điện.

### 4.3 Tác vụ nền

| Job | Lịch | Việc làm | Ghi chú | UR |
|----|----|----|----|----|
| quet-han-su-dung | 00:00 mỗi ngày (múi giờ Asia/Ho_Chi_Minh), chạy bù khi khởi động nếu hôm nay chưa chạy | Cập nhật trạng thái từng lô theo han_su_dung và muc_canh_bao_1/2 của nhóm hàng; lô quá hạn chuyển HET_HAN và khóa; tạo canh_bao mức 1 hoặc 2 (chỉ tạo khi lô vào mức mới); lập danh sách soát hạn trong ngày | Phải chạy lặp không tạo cảnh báo trùng (khóa duy nhất theo lo_hang_id + mức) | UR-TK-04, UR-TK-05, UR-TK-17 |
| canh-bao-ton-thap | Sau sự kiện BanHangXong và mỗi giờ | Tồn tổng của hàng ≤ ton_toi_thieu thì tạo cảnh báo và đề xuất số lượng mua | Công thức đề xuất chưa có trong URD, cần chốt (mục 12.2) | UR-MH-01 |
| nhac-lich-kiem-ke | 06:00 mỗi ngày | Nhóm hàng đến chu_ky_kiem_ke thì nhắc quản lý |  | UR-TK-13 |
| doi-soat-sepay | Chỉ chạy khi kiểm thử hoặc khi có cấu hình sử dụng hỏi API theo chu kỳ | Hỏi API giao dịch SePay, khớp theo nội dung chuyển khoản và số tiền; không phải cơ chế mặc định khi chạy thật | Chống trùng theo mã giao dịch (mục 8.2) | UR-TB-05 |
| het-han-qr | Mỗi phút | Yêu cầu QR quá thoi_gian_het_han chuyển HET_HAN |  | UR-TB-05 |
| diem-het-han | 01:00 mỗi ngày, chỉ chạy khi có cấu hình hạn dùng điểm | Ghi dòng THU_HOI_DIEM cho điểm quá hạn | Hạn dùng điểm chưa chốt (D06) | UR-NF-14 |
| dong-bo-outbox | Liên tục (1 giây) | Phát sự kiện chưa phát |  | mục 4.2 |
| xuat-du-lieu-phan-tich | Mỗi đêm (tùy chọn) | Xuất bản dữ liệu chỉ đọc cho AI | Chỉ khi dùng AI | sơ đồ thành phần |
| sao-luu | 02:00 mỗi ngày | pg_dump và sao chép thư mục ảnh ra nơi khác | Mục 10.4 | sơ đồ triển khai |

Cách chạy: dùng pg-boss làm hàng đợi và bộ điều phối tác vụ nền, tận dụng PostgreSQL hiện có; không triển khai Redis/BullMQ. Các job được đăng ký và quản lý tập trung qua lớp mỏng LichChay để hạn chế phụ thuộc thư viện. Mỗi job ghi bản ghi lan_chay_job (tên, thời điểm, kết quả) để biết hôm nay đã chạy chưa và phục vụ chạy bù.

### 4.4 Realtime (WebSocket)

- Một gateway Socket.IO tại /ws. Xác thực bằng JWT khi bắt tay. Phòng: may:{maMay}, vai-tro:QUAN_LY, vai-tro:NHAN_VIEN, chi-nhanh:{id}.

- WebSocket chỉ dùng để **đẩy thông báo**; không phải nguồn sự thật. Khi client nối lại hoặc nghi ngờ mất tin, họ gọi REST để lấy trạng thái (ví dụ GET /thanh-toan/qr/:id).

| Sự kiện WebSocket | Phòng nhận | Nội dung | Nguồn |
|----|----|----|----|
| thanh-toan.qr.xac-nhan | may:{maMay} của máy tạo QR | qrId, soTien, maGiaoDich, tuDong | ThanhToanQRXacNhan |
| canh-bao.can-date | vai-tro:QUAN_LY | canhBaoId, mucDo, loHangId, soNgayConLai | CanDate |
| canh-bao.ton-thap | vai-tro:QUAN_LY | canhBaoId, hangHoaId, slDeXuatMua | TonThap |
| soat-han.danh-sach-san-sang | vai-tro:NHAN_VIEN | danhSachId, soDong | DanhSachSoatHanDaLap |
| ca.cho-xac-nhan | vai-tro:QUAN_LY | caId, tongChenhLech | CaDaKet |
| diem.cap-nhat | may:{maMay} | khachHangId, diemHienCo | TichDiem |
| he-thong.phien-ban | Mọi client khi nối | phienBanApi, phienBanToiThieuPos | bắt tay (mục 3.4 điểm 8) |

### 4.5 Frontend: cấu trúc, MVVM và offline

client/\
apps/pos/ ứng dụng Tauri cho máy bán hàng (ui.banHang, thiết bị)\
apps/quan-tri/ dashboard quản lý, chạy trên trình duyệt hoặc Tauri (ui.kho, ui.muaHang, ui.quanTri)\
packages/shared/ apiClient, kiểu dùng chung (sinh từ OpenAPI), auth guard, WebSocket client\
trong mỗi app: views/ (View) · viewmodels/ (hook + store) · models/ (kiểu, repository, dexie)

**Dexie (IndexedDB) trên POS**

| Bảng cục bộ | Nội dung | Đồng bộ |
|----|----|----|
| sanPham, donVi | Danh mục và giá (chỉ mục theo maVach và tenKhongDau) | Kéo từ server theo capNhatSau khi khởi động và mỗi 60 giây |
| khuyenMai, cauHinh | Khuyến mãi đang hiệu lực, trần giảm giá, ngưỡng | Kéo từ server |
| donLuuTam | Các đơn lưu tạm (từ 5 đơn trở lên, UR-BH-03) và giỏ hàng đang lập | Chỉ cục bộ; ghi lại sau mỗi thay đổi (trễ 300 ms) để khôi phục khi mất điện (UR-NF-05) |
| hangDoiHoaDon | Hóa đơn đã thanh toán chờ gửi: uuid, payload, trangThai (CHO_GUI, DANG_GUI, DA_GUI, LOI), soLanThu | Đẩy lên server theo thứ tự tạo |
| kiemKeNhap | Dòng đếm kiểm kê lưu tạm (UR-NF-07) | Đẩy khi có mạng |
| nhatKyPos | Sự kiện POS cần ghi nhật ký (xóa món, in lại bill) | Đẩy cùng hàng đợi |

**Quy tắc offline** (UR-NF-04, UR-NF-07, UR-KH-17):

1.  POS đoạn kết nối bằng kiểm tra GET /suc-khoe mỗi 5 giây; sau 3 lần lỗi liên tiếp coi là offline và hiện biểu ngữ.

2.  **Được làm offline:** bán hàng thanh toán tiền mặt, thanh toán QR kèm xác nhận tay có lý do (UR-TB-06), đăng ký và gắn khách (ghi tạm), kiểm kê, soát hạn (nhập số lượng).

3.  **Không được làm offline:** đổi điểm (UR-KH-17), đổi trả và hủy hóa đơn (cần hóa đơn gốc và duyệt; bổ sung kỹ thuật), QR tự động, thay đổi danh mục và giá.

4.  Điểm của hóa đơn offline được tính và ghi sổ khi đồng bộ (UR-KH-17); hóa đơn in offline không in tổng điểm mới mà chỉ in “điểm sẽ được cộng khi kết nối lại”.

5.  Đồng bộ đẩy: gửi từng hóa đơn theo thứ tự tạo kèm Idempotency-Key = uuid hóa đơn. Server đã nhận thì trả lại kết quả cũ, không tạo hóa đơn trùng. Chỉ xóa bản ghi cục bộ sau khi nhận xác nhận. Lỗi nghiệp vụ (4xx) chuyển LOI và hiện cho quản lý xử lý; lỗi mạng thì thử lại với khoảng cách tăng dần.

6.  **Xung đột:** hóa đơn đã bán không bao giờ bị server từ chối vì giá hoặc tồn thay đổi. Hóa đơn giữ giá lúc bán. Nếu tồn lô không đủ, server vẫn ghi nhận, cho tồn âm tạm thời kèm cảnh báo TON_AM cho quản lý xử lý bằng điều chỉnh (QT-07).

7.  POS chạy trên chính máy chủ vẫn dùng cùng mã offline; trường hợp “mất kết nối” xảy ra khi dịch vụ backend tạm dừng.

**Hiệu năng quét mã (UR-NF-01, UR-NF-03):** nạp toàn bộ sanPham vào một Map theo maVach khi khởi động (20.000 SKU khoảng vài MB) nên tra cứu không cần gọi mạng; tìm không mã vạch dùng tenKhongDau đã chuẩn hóa khi lưu cache (UR-BH-02).

### 4.6 Thiết bị trong ứng dụng Tauri

| Thiết bị | Cách nối | Cách xử lý | UR |
|----|----|----|----|
| Máy quét có dây | USB kiểu bàn phím (HID) | Hook useMayQuet bắt chuỗi ký tự gõ rất nhanh (khoảng cách phím dưới 30 ms) kết thúc bằng Enter; không cần Rust | UR-TB-01, UR-BH-01 |
| Máy quét không dây kiểm kê | Bluetooth hoặc USB dongle | Cùng cơ chế; chế độ lưu cục bộ khi không có mạng | UR-TB-01, UR-TK-06 |
| Máy in K80 | USB, LAN (cổng 9100), COM | Tạo lệnh ESC/POS bằng TypeScript; Rust chỉ có lệnh ghi_byte_thuan gửi byte ra cổng. In chạy qua hàng đợi in nên lỗi in không làm treo thanh toán; có nút in lại | UR-TB-02, UR-NF-06, UR-BH-06 |
| Két tiền | Nối qua máy in (RJ11) | Lệnh mở két ESC/POS gửi cùng lệnh in | UR-TB-02 |
| Cân điện tử | COM hoặc USB serial | Lệnh Rust doc_can đọc dòng dữ liệu; chỉ nhận giá trị khi 3 lần đọc liên tiếp giống nhau | UR-TB-04, UR-BH-09 |
| Màn hình phụ cho khách | Thêm một cửa sổ Tauri | Cửa sổ thứ hai nhận trạng thái giỏ hàng qua sự kiện của Tauri | UR-TB-03 |
| Camera | Webcam | getUserMedia chụp ảnh hàng lỗi, tải lên backend (dùng cho AI, tùy chọn) | sơ đồ thành phần |

Mọi thiết bị đi qua interface TypeScript (IMayIn, ICan, IKetTien, IMayQuet) để có bản giả lập (mock) khi phát triển và kiểm thử mà không cần phần cứng.

## 5. Mô hình dữ liệu

### 5.1 Nguyên tắc chung

- **Khóa chính:** id kiểu UUID (v7, sắp theo thời gian). Với chứng từ có thể tạo offline (hóa đơn, dòng kiểm kê, dòng soát hạn) id do máy POS sinh. Mã đọc được cho người dùng (ma_hd, ma_phieu…) là cột riêng, duy nhất, dạng HD-{mã máy}-{yyMMdd}-{số thứ tự} để hai máy không đụng mã.

- **Cột chung mọi bảng nghiệp vụ:** chi_nhanh_id (UR-NF-12), tao_luc, cap_nhat_luc, tao_boi, phien_ban (số nguyên, khóa lạc quan khi sửa).

- **Không xóa vật lý** chứng từ và dữ liệu lịch sử. Danh mục dùng cột trang_thai thay vì xóa.

- **Tiền** BIGINT (đồng), **số lượng** NUMERIC(12,3), **tồn kho lưu theo đơn vị cơ sở** (UR-TK-01).

- **Chuyển đổi từ sơ đồ lớp:** quan hệ kế thừa (NhanVien, QuanLy kế thừa TaiKhoan; TienMat, ChuyenKhoanQR kế thừa ThanhToan; Combo kế thừa HangHoa; CanhBao) được cài như sau: TaiKhoan dùng một bảng và vai trò là dữ liệu; CanhBao một bảng có cột loai; ThanhToan bảng chung cộng hai bảng chi tiết; Combo bảng riêng trỏ hang_hoa_id.

- **Ngày giờ tạo khi đồng bộ:** với hóa đơn offline, thoi_gian là giờ POS lúc bán (không phải giờ server nhận), tao_luc là giờ server nhận.

### 5.2 Kiểu liệt kê

| Kiểu | Giá trị | Nguồn |
|----|----|----|
| LoaiHang | THUONG, CAN_KY, COMBO, DICH_VU | Sơ đồ lớp |
| PhuongThucTT | TIEN_MAT, CHUYEN_KHOAN (URD UR-CA-03 còn nêu thẻ, ví; mở rộng kiểu này khi cần) | Sơ đồ lớp |
| TrangThaiCa | DANG_MO, CHO_XAC_NHAN, DA_KET | Sơ đồ lớp, sơ đồ trạng thái |
| LoaiKhuyenMai | GIAM_PHAN_TRAM, GIAM_SO_TIEN, HA_GIA, COMBO, GIAM_THEO_HOA_DON | Sơ đồ lớp |
| HinhThucDoiTra | HOAN_TIEN, DOI_HANG | Sơ đồ lớp |
| KieuKiemKe | NHANH, CHI_TIET | Sơ đồ lớp |
| KetQuaNhanHang | DU, THIEU, LOI, THIEU_VA_LOI, SAI_HANG | Sơ đồ lớp |
| TrangThaiPhieu | NHAP, CHO_DUYET, DA_DUYET, KHONG_DUYET, HOAN_TAT, DA_HUY (URD chỉ dùng CHO_DUYET, DA_DUYET, KHONG_DUYET, HOAN_TAT cho phiếu điều chỉnh) | Sơ đồ lớp, sơ đồ trạng thái |
| TrangThaiDonHang | DA_GUI, DU, THIEU, HONG, LOI | Sơ đồ lớp, sơ đồ trạng thái |
| LoaiBienDongDiem | TICH_DIEM, DOI_DIEM, HOAN_DIEM, THU_HOI_DIEM, DIEU_CHINH | Sơ đồ lớp |
| TrangThaiLo | CON_HAN, CAN_DATE_2, CAN_DATE_1, HET_HAN | Sơ đồ trạng thái (bổ sung kỹ thuật đặt tên enum) |
| TrangThaiHoaDon | DA_THANH_TOAN, DA_HUY (“Đang lập” và “Lưu tạm” chỉ tồn tại ở POS) | Sơ đồ trạng thái |
| TrangThaiTaiKhoan | HOAT_DONG, BI_KHOA | Sơ đồ trạng thái |
| TrangThaiQR | CHO_THANH_TOAN, XAC_NHAN_TU_DONG, XAC_NHAN_TAY, HET_HAN, DA_HUY | Bổ sung kỹ thuật từ thoiGianHetHan, tuDong, huyQR() |

### 5.3 Bảng theo module

Kiểu: id và cột chung ở mục 5.1 có trong mọi bảng, không nhắc lại. FK là khóa ngoại.

**Nền tảng (taiKhoan, caVaCauHinh)**

| Bảng | Cột chính | Ràng buộc và chỉ mục |
|----|----|----|
| chi_nhanh | ma, ten | Seed một dòng |
| vai_tro, quyen, vai_tro_quyen | vai_tro(ma ∈ QUAN_LY, NHAN_VIEN; ten), quyen(ma, mo_ta), vai_tro_quyen(vai_tro_id, quyen_ma) | Khóa chính kép của vai_tro_quyen. Seed theo bảng quyền mục 2.2 |
| tai_khoan | ma_tk, ho_ten, ten_dang_nhap, mat_khau_bam, ma_pin_bam, vai_tro_id FK, trang_thai (TrangThaiTaiKhoan), so_dien_thoai, ngay_vao_lam, so_lan_sai, khoa_den | ten_dang_nhap duy nhất. Mật khẩu và PIN lưu băm argon2, không bao giờ trả ra API |
| phien_lam_moi | tai_khoan_id FK, bam_token, het_han, thu_hoi | Refresh token lưu dạng băm |
| nhat_ky_he_thong | id (bigserial), thoi_gian, tai_khoan_id, hanh_dong, doi_tuong, doi_tuong_id, gia_tri_truoc (jsonb), gia_tri_sau (jsonb), ly_do, may_id | Chỉ ghi thêm, tài khoản ứng dụng không có UPDATE/DELETE. Chỉ mục (doi_tuong, doi_tuong_id), (thoi_gian) |
| lich_lam_viec | tai_khoan_id FK, ngay, gio_bat_dau, gio_ket_thuc, ghi_chu | Bổ sung kỹ thuật cho UR-PQ-05 (sơ đồ lớp chưa có) |
| cau_hinh | nhom (CA, GIAM_GIA, TON, DIEM, CAN_DATE), ten_tham_so, gia_tri, kieu, mo_ta | Duy nhất (chi_nhanh_id, ten_tham_so). Danh sách khóa mục 5.4 |
| ca_lam_viec | ma_ca, nhan_vien_id FK, may_id, thoi_gian_mo, thoi_gian_ket, quy_dau_ca, tien_mat_dem_duoc, trang_thai | Mỗi nhân viên một ca DANG_MO trên mỗi máy (chỉ mục duy nhất có điều kiện) |
| dong_doi_soat | ca_id FK, phuong_thuc, so_tien_he_thong, so_tien_thuc_te, chenh_lech, ly_do_giai_trinh, da_xac_nhan, nguoi_xac_nhan FK | Mỗi chênh lệch là một dòng riêng (UR-CA-04). Duy nhất (ca_id, phuong_thuc) |
| bien_ban_ket_ca | ca_id FK duy nhất, ma_bb, thoi_gian_lap, tong_doanh_thu, tong_chenh_lech, ghi_chu | Lập kể cả khi không chênh lệch (UR-CA-06) |
| su_kien_outbox, khoa_chong_trung, lan_chay_job | Xem mục 4.2, 3.4, 4.3 | khoa_chong_trung duy nhất (khoa, pham_vi), lưu kết quả phản hồi |

**Danh mục (danhMuc, khuyenMai)**

| Bảng | Cột chính | Ràng buộc và chỉ mục |
|----|----|----|
| nhom_hang | ma_nhom, ten_nhom, mo_ta, bat_buoc_lo, bat_buoc_han_dung, kieu_kiem_ke, muc_canh_bao_1, muc_canh_bao_2 (số ngày), chu_ky_kiem_ke (số ngày) | muc_canh_bao_2 lớn hơn muc_canh_bao_1 (mức 1 sát hạn hơn); kiểm tra khi lưu |
| hang_hoa | ma_hang, ten_hang, ten_khong_dau, ma_vach, loai_hang, don_vi_co_so, ton_toi_thieu, nhom_hang_id FK, trang_thai | ma_hang duy nhất. Chỉ mục trigram trên ten_khong_dau (extension pg_trgm) |
| don_vi_quy_doi | hang_hoa_id FK, ma_dv, ten_dv, he_so_quy_doi, ma_vach, gia_ban, la_co_so | ma_vach duy nhất toàn bảng (UR-DM-01, UR-DM-02). Mỗi hàng có đúng một dòng la_co_so với hệ số 1. hang_hoa.ma_vach chỉ là bản sao mã vạch đơn vị cơ sở để tiện hiển thị |
| lich_su_doi_gia | don_vi_id FK, gia_cu, gia_moi, thoi_gian, nguoi_doi FK, ly_do | Ghi mỗi lần đổi giá (UR-DM-10) |
| combo, chi_tiet_combo | combo(hang_hoa_id FK, gia_combo, ngay_bat_dau, ngay_ket_thuc), chi_tiet_combo(combo_id, hang_hoa_id, so_luong) | Hàng thuộc loại COMBO; bán thì trừ từng thành phần (UR-DM-04) |
| khuyen_mai | ma_km, ten_km, loai, muc_giam, muc_giam_toi_da, ngay_bd, ngay_kt, ap_dung_theo_lo, hang_hoa_id FK null, lo_hang_id FK null, trang_thai | muc_giam_toi_da để không bán dưới giá vốn (UR-BH-08) |
| anh_hang | hang_hoa_id, duong_dan | Tùy chọn |

**Mua hàng (muaHang)**

| Bảng | Cột chính | Ràng buộc và chỉ mục |
|----|----|----|
| nha_cung_cap | ma_ncc, ten_ncc, so_dien_thoai, dia_chi, dieu_khoan_tt | ma_ncc duy nhất |
| ncc_hang_hoa | ncc_id, hang_hoa_id | Hàng mà nhà cung cấp cung cấp (UR-MH-11) |
| don_dat_hang | ma_don, ngay_lap, nguoi_lap FK, ncc_id FK, tong_tien, trang_thai (TrangThaiDonHang), kenh_gui (ZALO, PDF), gui_luc | Chỉ gửi được sau khi đã xem xét số lượng (UR-MH-02) |
| chi_tiet_don_dat | don_id FK, hang_hoa_id FK, sl_de_xuat, sl_dat, don_gia_du_kien |  |
| phieu_nhan_hang | ma_phieu, don_dat_hang_id FK null, ncc_id FK, ngay_nhan, nguoi_nhan FK, ket_qua | Nhiều phiếu cho một đơn (UR-MH-04) |
| chi_tiet_phieu_nhan | phieu_id FK, hang_hoa_id FK, lo_hang_id FK, sl_dat, sl_thuc_nhan, sl_thieu, sl_loi, han_su_dung, gia_nhap | sl_thieu = sl_dat trừ sl_thuc_nhan cộng sl_loi theo quy tắc mục 6.3 |
| phieu_tra_hang, chi_tiet_phieu_tra | phieu_tra(ma_phieu, phieu_nhan_id FK, ngay_tra, ly_do, trang_thai), chi_tiet(phieu_id, hang_hoa_id, lo_hang_id, so_luong, ly_do_tra ∈ THIEU, LOI, SAI_HANG) |  |
| cong_no_ncc | ncc_id FK, phieu_nhan_id FK null, phieu_tra_id FK null, loai (GHI_NO, GHI_GIAM), so_tien, ngay_ghi | Sổ chỉ ghi thêm; số dư là tổng (UR-MH-08) |

**Kho, kiểm kê, soát hạn (kho, kiemKe)**

| Bảng | Cột chính | Ràng buộc và chỉ mục |
|----|----|----|
| lo_hang | hang_hoa_id FK, ma_lo, so_luong_ton (đơn vị cơ sở), han_su_dung (date, null với nhóm không theo hạn), gia_von, ngay_nhap, trang_thai (TrangThaiLo), chi_tiet_nhan_id FK null | Chỉ mục FEFO: (hang_hoa_id, han_su_dung, ngay_nhap) khi so_luong_ton \> 0 và trang_thai \<\> HET_HAN. Hàng của nhóm không yêu cầu lô có một lô mặc định KHONG_LO để mọi tồn đều theo lô (bổ sung kỹ thuật) |
| bien_dong_ton | id (bigserial), thoi_gian, lo_hang_id FK, hang_hoa_id FK, loai (NHAP, BAN, DOI_TRA, DIEU_CHINH, HUY, TRA_NCC), so_luong (có dấu), ton_sau, chung_tu_loai, chung_tu_id | Sổ cái tồn, chỉ ghi thêm (bổ sung kỹ thuật, để thỏa UR-NF-08 và đối soát kiểm kê). lo_hang.so_luong_ton luôn bằng tổng so_luong của lô |
| canh_bao | loai (CAN_DATE, TON_THAP, GIA_NHAP, HET_HAN, TON_AM), thoi_gian, muc_do, noi_dung, da_xem, hang_hoa_id, lo_hang_id, so_ngay_con_lai, ton_hien_tai, ton_toi_thieu, sl_de_xuat_mua | Duy nhất có điều kiện (lo_hang_id, muc_do) cho CAN_DATE |
| phieu_huy_hang, chi_tiet_huy_hang | phieu(ma_phieu, thoi_gian, ly_do, nguoi_lap, nguoi_xac_nhan, chi_phi_hao_hut, trang_thai), chi_tiet(phieu_id, lo_hang_id, so_luong, ly_do_chi_tiet ∈ LOI, HET_HAN) |  |
| ke_hoach_kiem_ke | ma_kh, ngay_bat_dau, ngay_ket_thuc, loai_kiem_ke, nhom_hang_id FK null, khu_vuc, nguoi_lap FK | UR-TK-10 |
| ke_hoach_nguoi_thuc_hien | ke_hoach_id, tai_khoan_id | Người thực hiện |
| phieu_kiem_ke | ma_phieu, ke_hoach_id FK, thoi_gian_bat_dau, chot_luc, nguoi_kiem FK, trang_thai |  |
| chi_tiet_kiem_ke | id uuid, phieu_id FK, hang_hoa_id FK, lo_hang_id FK null, ton_chot, thoi_gian_dem, sl_so_sach, sl_thuc_te, chenh_lech, ghi_chu | ton_chot chụp tại lúc bắt đầu; sl_so_sach tính theo mục 6.5 |
| phieu_dieu_chinh, chi_tiet_dieu_chinh | phieu(ma_phieu, phieu_kiem_ke_id FK null, dong_soat_han_id FK null, ly_do, gia_tri_truoc, gia_tri_sau, nguoi_lap, nguoi_duyet, trang_thai), chi_tiet(phieu_id, hang_hoa_id, lo_hang_id, chenh_lech) | chi_tiet_dieu_chinh bổ sung kỹ thuật để điều chỉnh theo từng lô |
| danh_sach_soat_han | ngay, trang_thai (CHO_SOAT, DANG_SOAT, HOAN_TAT) | Duy nhất theo ngày. Bổ sung cho QT-13 |
| dong_soat_han | id uuid, danh_sach_id FK, hang_hoa_id FK, lo_hang_id FK, han_su_dung, muc (1, 2, QUA_HAN), sl_so_sach, sl_thuc_te_da_go null, da_soat, nguoi_soat FK null, soat_luc null, phieu_huy_id FK null, phieu_dieu_chinh_id FK null | UR-TK-17 đến UR-TK-22 |

**Bán hàng, thanh toán (banHang, thanhToan)**

| Bảng | Cột chính | Ràng buộc và chỉ mục |
|----|----|----|
| hoa_don | id (uuid POS sinh), ma_hd, thoi_gian, nguoi_ban FK, ca_id FK, may_id, khach_hang_id FK null, tong_tien, tien_giam, tien_giam_voucher, muc_voucher_id FK null, diem_dung, diem_tich, trang_thai, so_lan_in, huy_boi FK null, huy_ly_do null | ma_hd duy nhất. Khóa chống trùng là id do POS sinh. Chỉ mục (ca_id), (thoi_gian), (khach_hang_id) |
| chi_tiet_hoa_don | hoa_don_id FK, hang_hoa_id FK, don_vi_id FK, so_luong, don_gia, thanh_tien, khuyen_mai_id FK null | don_gia là giá chốt lúc bán |
| phan_bo_lo | chi_tiet_id FK, lo_hang_id FK, so_luong, gia_von | Một dòng có thể lấy từ nhiều lô theo FEFO. Bổ sung kỹ thuật (sơ đồ lớp chỉ nối một lô); cần cho lợi nhuận gộp và đổi trả |
| thanh_toan | hoa_don_id FK, phuong_thuc, so_tien, thoi_gian, trang_thai | Nhiều dòng cho một hóa đơn khi chia phương thức (UR-BH-07). Tổng so_tien bằng tiền phải trả |
| tien_mat | thanh_toan_id, tien_khach_dua, tien_thoi_lai |  |
| chuyen_khoan_qr | ma_qr, noi_dung_ck, so_tien, trang_thai_qr, thoi_gian_het_han, ma_giao_dich (sepay) null, tu_dong, ly_do_xac_nhan_tay, nguoi_xac_nhan FK, may_id, thanh_toan_id FK null | Ghi trước khi hóa đơn chốt vì cần QR để khách trả tiền. ma_giao_dich duy nhất để chống xử lý trùng. noi_dung_ck duy nhất |
| phieu_doi_tra | ma_phieu, thoi_gian, hoa_don_goc_id FK, hinh_thuc, ly_do, nguoi_lap FK, nguoi_duyet FK, tong_tien_hoan |  |
| chi_tiet_doi_tra | phieu_id FK, chi_tiet_hoa_don_id FK, so_luong, tinh_trang_hang, thanh_tien | Tổng so_luong đã trả của một dòng không vượt so_luong đã bán |

**Khách hàng (khachHang)**

| Bảng | Cột chính | Ràng buộc và chỉ mục |
|----|----|----|
| khach_hang | ma_kh, so_dien_thoai, ho_ten null, ngay_sinh null, ngay_dang_ky, diem_hien_co, tong_tien_da_mua | so_dien_thoai duy nhất trong chi nhánh, chuẩn hóa về dạng số (UR-KH-01). diem_hien_co là bản lưu nhanh, bằng tổng sổ điểm; có job đối chiếu hằng tuần |
| lich_su_diem | id (bigserial), khach_hang_id FK, thoi_gian, loai, so_diem (có dấu), so_du_sau, hoa_don_id FK null, phieu_doi_tra_id FK null, nguoi_thuc_hien FK, ly_do | Chỉ ghi thêm (UR-KH-14). Duy nhất có điều kiện (hoa_don_id, loai) để không tích hai lần cho một hóa đơn |
| muc_voucher | ma_muc, so_diem_can, so_tien_giam, kich_hoat | Hóa đơn chụp so_diem_dung và tien_giam_voucher nên sửa mức sau này không đổi hóa đơn cũ (UR-KH-06) |

**Báo cáo và AI (tùy chọn)**

| Bảng | Cột chính | Ghi chú |
|----|----|----|
| bao_cao_xuat | loai_bc, tu_ngay, den_ngay, dinh_dang, trang_thai, duong_dan_tep | Theo dõi yêu cầu xuất Excel, PDF lớn |
| ket_qua_phan_tich | loai, du_lieu (jsonb), tao_luc | Module ketQuaPhanTich |
| anh_hang_loi | duong_dan, ket_luan, do_tin_cay, tao_boi | Không để AI ghi trực tiếp vào CSDL vận hành |

Báo cáo đọc từ các view hoặc materialized view trên hoa_don, chi_tiet_hoa_don, phan_bo_lo, bien_dong_ton, cong_no_ncc, dong_doi_soat; làm mới theo lịch (mục 9).

### 5.4 Khóa cấu hình (bảng cau_hinh, UR-NF-14)

| Khóa | Ý nghĩa | Giá trị mẫu |
|----|----|----|
| ca.nguong_chenh_lech | Ngưỡng chênh lệch ca cần quản lý xác nhận (UR-CA-05) | 50.000 đ (mẫu, cần chủ chốt) |
| giam_gia.tran | Trần giảm giá tối đa (UR-BH-08) | Chưa có số liệu |
| giam_gia.han_muc_nhan_vien | Hạn mức nhân viên tự giảm (UR-PQ-02) | Chưa có số liệu |
| ton.nguong_an_toan_mac_dinh | Ngưỡng tồn an toàn mặc định khi hàng chưa đặt ton_toi_thieu | Chưa có số liệu |
| can_date.chu_ky_soat_muc_1_ngay | Chu kỳ soát hạn mức 1 (UR-TK-18) | 1 (mẫu, D07) |
| can_date.chu_ky_soat_muc_2_ngay | Chu kỳ soát hạn mức 2 | 3 (mẫu, D07) |
| diem.so_tien_moi_diem | Số tiền thanh toán đổi 1 điểm (UR-KH-04) | 10.000 đ (mẫu, D06) |
| diem.han_dung_ngay | Hạn dùng điểm, trống là không hết hạn | Trống (D06) |
| qr.thoi_gian_hieu_luc_phut | Thời gian hiệu lực của mã QR | 15 (mẫu) |
| qr.chu_ky_hoi_sepay_giay | Chu kỳ hỏi giao dịch SePay | 10 |
| pin.so_lan_sai_toi_da | Số lần sai PIN trước khi khóa tạm | 5 (mẫu) |

Các mức voucher nằm trong muc_voucher, không nằm trong cau_hinh.

## 6. Đặc tả chức năng theo module

Quy ước chung của mục này: đường dẫn tính từ /api/v1; mọi endpoint yêu cầu Authorization: Bearer trừ khi ghi khác đi; cột “Quyền” dùng mã quyền ở mục 2.2; định dạng lỗi, phân trang, khóa chống trùng xem mục 8.1. Mọi thao tác ghi trên dữ liệu nghiệp vụ chạy trong một transaction và ghi nhật ký (FR-TK-10).

### 6.1 Tài khoản, phân quyền, nhật ký (module taiKhoan)

| Mã | Chức năng và endpoint | Quyền | Quy tắc xử lý | UR |
|----|----|----|----|----|
| FR-TK-01 | POST /auth/dang-nhap {tenDangNhap, matKhau} trả {accessToken, refreshToken, nguoiDung, quyen\[\]} | Công khai | Kiểm tra tài khoản, mật khẩu và trạng thái. Sai thì trả 401 SAI_THONG_TIN (không nói sai cái nào), tăng so_lan_sai; vượt pin.so_lan_sai_toi_da khóa tạm 5 phút. Tài khoản BI_KHOA trả 403 TAI_KHOAN_BI_KHOA. Đúng thì nạp quyền theo vai trò và ghi nhật ký đăng nhập. Access token 15 phút, refresh token 7 ngày | UR-PQ-06 |
| FR-TK-02 | POST /auth/lam-moi, POST /auth/dang-xuat | Đã đăng nhập | Làm mới đổi refresh token (xoay vòng). Đăng xuất thu hồi refresh token | UR-PQ-06 |
| FR-TK-03 | POST /auth/duyet-pin {pin, hanhDong, thamChieu} trả {tokenDuyet, nguoiDuyetId} | Đã đăng nhập | PIN thuộc người có quyền tương ứng với hanhDong (ví dụ kho.duyet). Token duyệt hiệu lực 2 phút, dùng một lần, gửi kèm header X-Token-Duyet vào thao tác cần duyệt. Ghi nhật ký người duyệt, người xin, thao tác. Duyệt bằng thẻ chưa đặc tả riêng | UR-PQ-03 |
| FR-TK-04 | POST /tai-khoan {hoTen, tenDangNhap, vaiTro, pin, matKhauTamThoi, soDienThoai, ngayVaoLam} | tai_khoan.quan_ly | tenDangNhap duy nhất. Băm mật khẩu và PIN bằng argon2. Yêu cầu đổi mật khẩu lần đầu | UR-PQ-01 |
| FR-TK-05 | GET /tai-khoan, GET /tai-khoan/:id, PATCH /tai-khoan/:id | tai_khoan.quan_ly | Sửa họ tên, số điện thoại, vai trò. Không bao giờ trả băm mật khẩu hay PIN | UR-PQ-01 |
| FR-TK-06 | POST /tai-khoan/:id/dat-lai-mat-khau, /khoa, /mo-khoa | tai_khoan.quan_ly | Khóa: chuyển BI_KHOA và thu hồi mọi phiên; không tự khóa mình và không khóa tài khoản QUAN_LY cuối cùng. Mở khóa là bổ sung kỹ thuật (D08) | UR-PQ-07, UR-PQ-08 |
| FR-TK-07 | POST /tai-khoan/doi-mat-khau {matKhauCu, matKhauMoi} | Đã đăng nhập | Chính mình đổi mật khẩu, thu hồi các phiên khác | UR-PQ-07 |
| FR-TK-08 | GET/POST/PATCH/DELETE /lich-lam-viec | ca.lap_lich | Lịch ca làm việc của nhân viên (khác với phiên ca bán hàng ca_lam_viec). Hai lịch cùng người không chồng giờ | UR-PQ-05 |
| FR-TK-09 | GET /nhat-ky (lọc thời gian, người dùng, đối tượng) | QUAN_LY | Không có endpoint sửa hay xóa nhật ký | UR-PQ-04, UR-NF-09 |
| FR-TK-10 | Interceptor nhật ký dùng chung | Hệ thống | Tự ghi cho các thao tác: đăng nhập, sửa giá, sửa danh mục, duyệt, hủy hóa đơn, xóa món, điều chỉnh tồn, hủy hàng, in lại bill, đổi số điện thoại khách, xác nhận QR bằng tay, đổi cấu hình. Ghi ai, lúc nào, giá trị trước và sau, lý do. Thao tác quy định có lý do thì thiếu lyDo trả 422 THIEU_LY_DO | UR-PQ-04, UR-BH-04 |
| FR-TK-11 | Guard xác thực và phân quyền | Hệ thống | Kiểm JWT, trạng thái tài khoản (bộ đệm 30 giây) và mã quyền của decorator @Quyen. Không đủ quyền trả 403 KHONG_DU_QUYEN. Mọi chức năng yêu cầu đăng nhập | UR-PQ-02, UR-NF-10 |

### 6.2 Danh mục và khuyến mãi (module danhMuc, khuyenMai)

| Mã | Chức năng và endpoint | Quyền | Quy tắc xử lý | UR |
|----|----|----|----|----|
| FR-DM-01 | GET/POST/PATCH /nhom-hang | danh_muc.ghi (đọc: mọi vai trò) | Nhóm hàng quyết định yêu cầu lô, hạn, hai mức cảnh báo (ngày), kiểu và chu kỳ kiểm kê. Lưu khi mucCanhBao2 \> mucCanhBao1 \>= 0 | UR-DM-06, UR-NF-14 |
| FR-DM-02 | POST /hang-hoa, PATCH /hang-hoa/:id kèm mảng donVi\[\] {maDV, tenDV, heSoQuyDoi, maVach, giaBan} | danh_muc.ghi | Trùng maHang hoặc maVach (toàn hệ thống, kể cả mã vạch đơn vị quy đổi) trả 409 TRUNG_MA kèm hàng đang dùng mã để nhập lại. Có đúng một đơn vị cơ sở hệ số 1. COMBO phải có thành phần. DICH_VU không theo dõi tồn và không có lô. CAN_KY cho phép số lượng thập phân. Ghi lịch sử và nhật ký | UR-DM-01 đến UR-DM-05, UR-DM-09 |
| FR-DM-03 | GET /hang-hoa?tuKhoa&nhomHangId&trang, GET /hang-hoa/tra-ma-vach/:maVach | Mọi vai trò | Tìm không dấu (unaccent và trigram trên ten_khong_dau). Tra mã vạch trả hàng, đơn vị, giá, khuyến mãi đang áp dụng, tồn khả dụng | UR-DM-08, UR-BH-02, UR-BH-10 |
| FR-DM-04 | POST /don-vi-quy-doi/:id/doi-gia {giaMoi, lyDo}, GET /don-vi-quy-doi/:id/lich-su-gia | gia.sua | Ghi lich_su_doi_gia và nhật ký. Giá mới có hiệu lực ngay; POS cập nhật trong tối đa 60 giây. Hóa đơn đã bán giữ giá cũ | UR-DM-10 |
| FR-DM-05 | POST /hang-hoa/nhap-excel/kiem-tra, POST /hang-hoa/nhap-excel/nhap (tệp .xlsx) | danh_muc.ghi | Hai bước. Bước kiểm tra không ghi dữ liệu, trả lỗi theo từng dòng (trùng mã, thiếu cột, nhóm hàng không có). Bước nhập chỉ chạy khi không còn lỗi hoặc khi người dùng chọn bỏ dòng lỗi. Tồn đầu kỳ tạo lô và ghi bien_dong_ton lý do TON_DAU_KY. Cột mẫu đề xuất: maHang, tenHang, maVach, nhomHang, donViCoSo, giaBan, tonDauKy, soLo, hanSuDung | UR-DM-07 |
| FR-DM-06 | GET/POST/PATCH /combo | danh_muc.ghi | Combo là hàng loại COMBO có thành phần. Khi bán trừ kho từng thành phần theo FEFO | UR-DM-04 |
| FR-DM-07 | GET/POST/PATCH /khuyen-mai, POST /khuyen-mai/:id/ket-thuc | gia.sua | Loại theo LoaiKhuyenMai. Mức giảm không vượt giam_gia.tran; có muc_giam_toi_da để giá sau giảm không dưới giá vốn. Hiệu lực theo ngay_bd đến ngay_kt | UR-BH-08 |
| FR-DM-08 | GET /pos/danh-muc?capNhatSau= | Mọi vai trò | Bản chụp tăng dần cho POS: hàng, đơn vị, khuyến mãi hiệu lực, cấu hình POS; có cờ daXoa; trả capNhatDen để lần sau gọi tiếp | UR-NF-04, UR-NF-01 |

UR-DM-11 nêu “đặt hạn sử dụng cho mặt hàng”. Vì hạn khác nhau theo từng lô, SRS đặt hạn ở **lô** (nhập lúc nhận hàng) và đặt cờ bắt buộc ở **nhóm hàng**; cần chốt ở D11 (mục 12.2).

### 6.3 Mua hàng và nhận hàng (module muaHang)

| Mã | Chức năng và endpoint | Quyền | Quy tắc xử lý | UR |
|----|----|----|----|----|
| FR-MH-01 | GET/POST/PATCH /nha-cung-cap, PUT /nha-cung-cap/:id/hang-hoa | mua_hang.ghi | Quản lý thông tin liên hệ, điều khoản thanh toán, danh sách hàng cung cấp | UR-MH-11 |
| FR-MH-02 | GET /mua-hang/de-xuat | mua_hang.ghi | Danh sách hàng có cảnh báo TON_THAP kèm slDeXuat. Công thức đề xuất chưa có trong URD (mục 12.2, D10) | UR-MH-01 |
| FR-MH-03 | POST /don-dat-hang (nháp), PATCH /don-dat-hang/:id, POST /don-dat-hang/:id/gui {kenh}, POST /don-dat-hang/:id/huy | mua_hang.ghi | Đơn nháp có gui_luc rỗng và trang_thai rỗng. Gửi chỉ được khi mọi dòng có slDat đã được xem xét (cờ da_xem_xet do người dùng xác nhận) (UR-MH-02). Gửi: sinh PDF đơn đặt hàng và viết sẵn nội dung Zalo; quản lý gửi cho nhà cung cấp rồi xác nhận, hệ thống đặt gui_luc, kenh_gui, trang_thai = DA_GUI (D12) | UR-MH-02, UR-MH-03 |
| FR-MH-04 | POST /phieu-nhan-hang {donDatHangId?, nccId, dong\[\]: {hangHoaId, slThucNhan, slLoi, loaiLoi (HONG, LOI), soLo?, hanSuDung?, giaNhap}} | nhan_hang.ghi | Xem quy tắc nhận hàng bên dưới. Cho phép nhiều phiếu cho cùng một đơn | UR-MH-04, UR-MH-05 |
| FR-MH-05 | GET /phieu-nhan-hang/:id/doi-soat | nhan_hang.ghi | So sánh dòng đặt và dòng nhận, trả ketQua (DU, THIEU, LOI, THIEU_VA_LOI, SAI_HANG). Dòng nhận không có trong đơn là SAI_HANG: không cộng tồn, đề xuất phiếu trả | UR-MH-10 |
| FR-MH-06 | POST /phieu-tra-hang {phieuNhanId, dong\[\]: {hangHoaId, loHangId?, soLuong, lyDoTra}}, POST /phieu-tra-hang/:id/xac-nhan | nhan_hang.ghi | Trả hàng thiếu, lỗi, sai. Hàng chưa vào tồn (lỗi, sai hàng) không trừ kho; hàng đã vào tồn thì trừ lô. Xác nhận đặt HOAN_TAT và ghi cong_no_ncc loại GHI_GIAM | UR-MH-07, UR-MH-08 |
| FR-MH-07 | POST /don-dat-hang/:id/yeu-cau-bo-sung {ghiChu} | nhan_hang.ghi | Ghi nhận yêu cầu nhà cung cấp giao bổ sung khi còn thiếu hoặc lỗi; đợt giao sau tạo phiếu nhận mới liên kết cùng đơn | UR-MH-04, UR-MH-10 |
| FR-MH-08 | GET /cong-no-ncc?nccId, GET /cong-no-ncc/tong-hop | bao_cao.tai_chinh | Số dư bằng tổng GHI_NO trừ tổng GHI_GIAM. Chưa có chức năng thanh toán công nợ vì URD chưa nêu | UR-MH-08 |
| FR-MH-09 | GET /mua-hang/lich-su?hangHoaId | mua_hang.ghi | Trả lịch sử nhập, thời gian giao (từ gui_luc đến ngay_nhan), mức tiêu thụ trung bình theo ngày và tuần | UR-MH-09 |

**Quy tắc nhận hàng (FR-MH-04)** — thực hiện trong một transaction theo đúng thứ tự:

1.  Với mỗi dòng: slNhapKho = slThucNhan − slLoi; slThieu = max(0, slDat − slNhapKho) (số lượng đạt chất lượng còn thiếu so với đặt).

2.  Nhóm hàng bắt buộc lô hoặc hạn mà thiếu soLo hoặc hanSuDung thì trả 422 THIEU_LO_HAN.

3.  Tạo một lo_hang mới cho mỗi dòng có slNhapKho \> 0 (không gộp vào lô cũ, kể cả khi cùng hạn, vì giá nhập có thể khác). gia_von lấy từ giaNhap.

4.  Ghi bien_dong_ton loại NHAP, cập nhật tồn (UR-TK-01).

5.  Sau khi cập nhật tồn mới ghi cong_no_ncc GHI_NO theo giá trị slNhapKho × giaNhap (UR-MH-08).

6.  Kiểm giá nhập: chênh quá mua.nguong_bien_dong_gia_phan_tram (mẫu 10, thêm vào cau_hinh) so với lần nhập gần nhất thì tạo canh_bao GIA_NHAP cho quản lý (UR-MH-06).

7.  Cập nhật ket_qua của phiếu và trang_thai của đơn: DU nếu mọi dòng đã đủ (slThieu = 0 tính tổng các phiếu); nếu không thì THIEU khi còn thiếu số lượng, HONG khi có hàng hỏng, LOI khi có hàng lỗi khác. Nếu xảy ra nhiều trường hợp, ưu tiên THIEU, rồi HONG, rồi LOI (đề xuất, D13).

### 6.4 Kho, lô, cảnh báo, hủy hàng, soát hạn (module kho)

| Mã | Chức năng và endpoint | Quyền | Quy tắc xử lý | UR |
|----|----|----|----|----|
| FR-KHO-01 | GET /ton-kho?hangHoaId, GET /lo-hang?hangHoaId&trangThai | Mọi vai trò | Tồn theo lô và hạn; tổng tồn quy đổi ra đơn vị cơ sở và hiển thị theo đơn vị bán | UR-TK-16, UR-TK-01 |
| FR-KHO-02 | Hàm nội bộ truKhoFEFO(tx, hangHoaId, slCoSo, boiCanhBan) | Hệ thống | Xem thuật toán bên dưới | UR-TK-03, UR-TK-04 |
| FR-KHO-03 | Chuyển trạng thái lô theo hạn (job quet-han-su-dung) | Hệ thống | soNgayConHan \<= mucCanhBao2 chuyển CAN_DATE_2; \<= mucCanhBao1 chuyển CAN_DATE_1; \< 0 chuyển HET_HAN và khóa. Chỉ chuyển theo chiều tăng mức; phát sự kiện CanDate mỗi khi vào mức mới | UR-TK-04, UR-TK-05 |
| FR-KHO-04 | GET /canh-bao?loai&daXem, POST /canh-bao/:id/da-xem | QUAN_LY (đọc cảnh báo cận date: mọi vai trò) | Danh sách hàng cận date mỗi sáng cho chủ (gộp theo lô, sắp theo số ngày còn lại). Đánh dấu đã xem khi người dùng mở | UR-TK-05, UR-MH-01 |
| FR-KHO-05 | GET /can-date/:loHangId/phuong-an, POST /can-date/:loHangId/ap-dung {phuongAn: HA_GIA, COMBO, …} | can_date.xu_ly | Phương án trả tồn, hạn, giá vốn, đề xuất. HA_GIA: tạo khuyen_mai loại HA_GIA gắn lô (ap_dung_theo_lo = true) có hiệu lực đến hạn. COMBO: tạo combo với sản phẩm kết hợp và định giá. Giá dưới giá vốn chỉ được khi quản lý xác nhận rõ choPhepDuoiGiaVon (D14). Cập nhật giá khuyến mãi và combo rồi phát cho POS | UR-TK-14 |
| FR-KHO-06 | GET /can-date/:loHangId/thu-hoi-von | can_date.xu_ly | Số đã bán theo khuyến mãi, doanh thu, giá vốn đã thu hồi, cờ hòa vốn khi doanh thu ≥ giá vốn lô lúc áp dụng. Theo dõi đến khi bán hết hoặc hòa vốn, khi đó ketThuc() khuyến mãi | UR-TK-15 |
| FR-KHO-07 | POST /phieu-huy-hang {lyDo, dong\[\]: {loHangId, soLuong, lyDoChiTiet}}, POST /phieu-huy-hang/:id/xac-nhan, POST /phieu-huy-hang/:id/huy-phieu | Lập: nhân viên và quản lý. Xác nhận: kho.duyet hoặc X-Token-Duyet | Lập phiếu đặt CHO_DUYET. Xác nhận: trừ lô, ghi bien_dong_ton HUY, tính chi_phi_hao_hut bằng Σ số lượng nhân gia_von lô, ghi nhật ký giá trị trước và sau, đặt HOAN_TAT. Hủy phiếu (DA_HUY) chỉ trước khi xác nhận (bổ sung kỹ thuật). Có thể đính ảnh hàng lỗi POST /phieu-huy-hang/:id/anh | UR-TK-09, UR-NF-08 |
| FR-KHO-08 | Danh sách soát hạn: GET /soat-han/hom-nay, POST /soat-han/dong/:id/ghi-nhan, POST /soat-han/:id/hoan-tat | kiem_ke.thuc_hien (mọi vai trò) | Xem thuật toán QT-13 bên dưới | UR-TK-17 đến UR-TK-22 |

**Thuật toán FEFO (FR-KHO-02)**

1.  Với hàng COMBO, trừ từng thành phần theo cách dưới đây. Hàng DICH_VU bỏ qua. Số lượng cần trừ quy đổi về đơn vị cơ sở (so_luong × he_so_quy_doi).

2.  Chọn lô: SELECT … FROM lo_hang WHERE hang_hoa_id = \$1 AND so_luong_ton \> 0 AND trang_thai \<\> 'HET_HAN' AND (han_su_dung IS NULL OR han_su_dung \>= CURRENT_DATE) ORDER BY han_su_dung NULLS LAST, ngay_nhap, id FOR UPDATE. Khóa dòng để hai quầy không bán cùng lô vượt tồn.

3.  Trừ dần từng lô đến khi đủ. Mỗi lô được trừ ghi một dòng phan_bo_lo và một dòng bien_dong_ton loai BAN; lô về 0 vẫn giữ lại.

4.  Nếu không đủ tồn: bình thường trả 409 KHONG_DU_TON (kể cả khi chỉ còn lô đã quá hạn, vì lô quá hạn không bán được). Khi xử lý hóa đơn đồng bộ từ POS offline (boiCanhBan = DONG_BO_OFFLINE) thì cho trừ âm lô cuối cùng còn hạn, ghi canh_bao TON_AM, không từ chối (mục 4.5 điểm 6).

5.  Sau khi trừ, kiểm tổng tồn của hàng; ≤ ton_toi_thieu thì phát sự kiện TonThap (sau commit).

**Thuật toán soát hạn (QT-13, FR-KHO-08)**

1.  **Lập danh sách** (job quet-han-su-dung, UR-TK-17): lấy lô có so_luong_ton \> 0 và thỏa một trong: trạng thái HET_HAN (luôn có, UR-TK-19); CAN_DATE_1 và đã quá can_date.chu_ky_soat_muc_1_ngay kể từ lần soát gần nhất của lô; CAN_DATE_2 và đã quá can_date.chu_ky_soat_muc_2_ngay. Mỗi lô là một dong_soat_han kèm tên hàng, lô, hạn, sl_so_sach. Dòng chưa soát của ngày trước được chuyển sang danh sách mới (UR-TK-22). Danh sách của ngày là duy nhất; chạy lại không tạo thêm. Phát sự kiện DanhSachSoatHanDaLap.

2.  **Ghi nhận một dòng** POST /soat-han/dong/:id/ghi-nhan {slDaGo, slConLaiThucTe, ghiChu}: kiểm slDaGo ≥ 0, slConLaiThucTe ≥ 0. Nếu slDaGo \> 0 tạo phiếu hủy hàng CHO_DUYET, lý do chi tiết HET_HAN (UR-TK-21). So sánh slConLaiThucTe với sl_so_sach − slDaGo; khác nhau thì tạo phiếu điều chỉnh CHO_DUYET (yêu cầu lyDo). Đánh dấu da_soat, lưu nguoi_soat, soat_luc (UR-TK-22). Idempotent theo id dòng.

3.  Dòng đã soát ngoài danh sách của ngày vẫn được nhận nếu lô đúng là lô trong danh sách.

4.  **Hoàn tất danh sách** khi mọi dòng da_soat = true; nếu còn dòng chưa soát, danh sách vẫn DANG_SOAT và các dòng đó sang ngày kế tiếp.

5.  Hàng cận date còn bán được không phải gỡ trong luồng này; quản lý xử lý bằng FR-KHO-05.

### 6.5 Kiểm kê và điều chỉnh tồn (module kiemKe)

| Mã | Chức năng và endpoint | Quyền | Quy tắc xử lý | UR |
|----|----|----|----|----|
| FR-KK-01 | POST /ke-hoach-kiem-ke, GET /ke-hoach-kiem-ke | kiem_ke.ke_hoach | Chọn nhóm hàng hoặc khu vực, kỳ kiểm, người thực hiện. loaiKiemKe mặc định theo nhom_hang.kieu_kiem_ke (NHANH chỉ đếm tổng, CHI_TIET đếm theo lô và hạn). Job nhắc lịch khi đến chu_ky_kiem_ke | UR-TK-10, UR-TK-12, UR-TK-13 |
| FR-KK-02 | POST /phieu-kiem-ke {keHoachId} | kiem_ke.thuc_hien | Bắt đầu: chốt tồn sổ sách trong một transaction (mức cô lập REPEATABLE READ), sinh chi_tiet_kiem_ke cho mọi hàng hoặc lô trong phạm vi với ton_chot, đặt chot_luc. Cửa hàng vẫn bán bình thường trong lúc kiểm kê | UR-TK-11 |
| FR-KK-03 | PUT /phieu-kiem-ke/:id/dong (gửi theo mảng) \[{id, hangHoaId, loHangId?, slThucTe, thoiGianDem}\] | kiem_ke.thuc_hien | Kiểm kê cuốn chiếu bằng máy quét: client gửi tổng số đếm mới nhất cho từng hàng hoặc lô. Idempotent theo id; bản ghi có thoiGianDem mới hơn ghi đè bản cũ. Cho phép gửi sau khi có mạng trở lại (mục 4.5) | UR-TK-06, UR-TK-07, UR-NF-07 |
| FR-KK-04 | POST /phieu-kiem-ke/:id/doi-soat | kiem_ke.thuc_hien | Tính sl_so_sach và chenh_lech cho từng dòng theo quy tắc bên dưới, trả danh sách chênh lệch | UR-TK-11 |
| FR-KK-05 | POST /phieu-dieu-chinh {phieuKiemKeId?, dong\[\], lyDo}, POST /phieu-dieu-chinh/:id/duyet, POST /phieu-dieu-chinh/:id/khong-duyet {lyDo} | Lập: kiem_ke.thuc_hien. Duyệt: kho.duyet hoặc X-Token-Duyet | Lập đặt CHO_DUYET, bắt buộc lyDo. Duyệt đặt DA_DUYET rồi capNhatTon() trong cùng transaction: ghi bien_dong_ton DIEU_CHINH, cập nhật lô, ghi nhật ký giá trị trước và sau, đặt HOAN_TAT. Không duyệt đặt KHONG_DUYET và phiếu kiểm kê quay về trạng thái cần kiểm lại. Mặc định người lập không được tự duyệt phiếu của mình; cho phép khi kho.cho_phep_tu_duyet = true (cửa hàng gộp vai trò, UR-NF-10) | UR-TK-08, UR-NF-08, UR-NF-10 |
| FR-KK-06 | Hủy hàng lỗi phát hiện khi kiểm kê | NV lập, QL xác nhận | Dùng FR-KHO-07 | UR-TK-09 |
| FR-KK-07 | POST /phieu-kiem-ke/:id/hoan-tat, GET /phieu-kiem-ke, GET /phieu-kiem-ke/:id | kiem_ke.thuc_hien | Hoàn tất khi không còn chênh lệch chưa có phiếu điều chỉnh đã HOAN_TAT hoặc bị hủy | UR-TK-08 |

**Quy tắc tính chênh lệch (FR-KK-04)**: vì cửa hàng vẫn bán trong lúc đếm, sl_so_sach của một dòng = ton_chot cộng tổng so_luong (có dấu) của các dòng bien_dong_ton cùng hàng hoặc lô trong khoảng (chot_luc, thoi_gian_dem\]. chenh_lech = sl_thuc_te − sl_so_sach. Cách này loại bỏ sai lệch do hàng bán ra sau khi chốt. Đây là quy tắc kỹ thuật do SRS đặt ra, URD chỉ nêu “đối soát số đếm với tồn đã chốt” (UR-TK-11); cần xác nhận với chủ cửa hàng.

### 6.6 Bán hàng tại quầy (module banHang)

Giỏ hàng và các đơn lưu tạm nằm ở POS (Zustand và Dexie). Server chỉ lưu hóa đơn khi đã thanh toán xong. Quy tắc tính tiền viết một lần trong gói TypeScript dùng chung @sieuthi/tinh-tien (mục 6.8), POS và server cùng dùng để kết quả khớp nhau.

| Mã | Chức năng và endpoint | Quyền | Quy tắc xử lý | UR |
|----|----|----|----|----|
| FR-BH-01 | Quét và hiển thị dòng hàng (xử lý tại POS) | Nhân viên, quản lý | Tra maVach trong bộ nhớ, hiển thị dòng hàng, giá và khuyến mãi áp dụng dưới 0,3 giây; còn hàng thì tiếp tục quét. Không tìm thấy mã thì báo lỗi và cho tìm không dấu | UR-BH-01, UR-BH-02, UR-BH-10, UR-NF-01 |
| FR-BH-02 | POST /hoa-don (chốt hóa đơn) body: {id, maMay, caId, thoiGian, khachHang?: {soDienThoai, hoTen?}, dong\[\]: {hangHoaId, donViId, soLuong, donGia, khuyenMaiId?}, giamTay?\[\], mucVoucherId?, giuDiemId?, thanhToan\[\]: {phuongThuc, soTien, qrId?, tienKhachDua?}}, header Idempotency-Key bằng id | ban_hang (nhân viên, quản lý) | Xem chuỗi xử lý bên dưới. Trả hóa đơn và dữ liệu in. Gửi lại cùng id trả hóa đơn cũ, không tạo trùng | UR-BH-11, UR-NF-05 |
| FR-BH-03 | Giảm giá tay trong giamTay\[\] {dongId?, loai: PHAN_TRAM hoặc SO_TIEN, giaTri, lyDo} | gia.giam_tay | Nhân viên chỉ trong hạn mức giam_gia.han_muc_nhan_vien, vượt thì cần X-Token-Duyet của quản lý. Quản lý đến giam_gia.tran. Không được làm giá bán thấp hơn giá vốn (mục 6.8) | UR-PQ-02, UR-BH-08 |
| FR-BH-04 | Lưu tạm nhiều đơn (xử lý tại POS) | Nhân viên, quản lý | Store Zustand giữ từ 5 đơn trở lên (giới hạn mặc định 20, cấu hình pos.so_don_luu_tam_toi_da), chuyển đơn bằng phím tắt, lưu bền vào Dexie sau mỗi thay đổi. Khôi phục toàn bộ khi mở lại ứng dụng sau mất điện | UR-BH-03, UR-NF-05 |
| FR-BH-05 | POST /nhat-ky/su-kien-pos (lô) | Nhân viên, quản lý | POS gửi sự kiện XOA_MON, HUY_DON_LUU_TAM, IN_LAI: {loai, hangHoaId?, soLuong?, nguoiThucHien, thoiGian, lyDo?}. Server ghi nhat_ky_he_thong. Offline thì gửi cùng hàng đợi | UR-BH-04 |
| FR-BH-06 | POST /hoa-don/:id/in-lai | Nhân viên, quản lý | Tăng so_lan_in, trả dữ liệu in có dòng “Bản in lại”. Không tạo hóa đơn mới, không cộng doanh thu; ghi nhật ký | UR-BH-06 |
| FR-BH-07 | GET /hoa-don, GET /hoa-don/:id | QUAN_LY: tất cả. NHAN_VIEN: hóa đơn do mình bán trong ca đang mở | Lọc theo ngày, ca, nhân viên, khách | UR-BH-05 |
| FR-BH-08 | Bán hàng cân ký (xử lý tại POS) | Nhân viên, quản lý | Lấy khối lượng từ cân điện tử (mục 4.6), số lượng NUMERIC(12,3), tiền tính theo khối lượng nhân đơn giá trên kg | UR-BH-09, UR-TB-04 |
| FR-BH-09 | Thanh toán chia nhiều phương thức | Nhân viên, quản lý | Mảng thanhToan\[\] có nhiều dòng; tổng soTien bằng số tiền phải trả; tiền thối chỉ áp dụng cho dòng tiền mặt | UR-BH-07 |
| FR-BH-10 | Phím tắt F1 đến F7 (xử lý tại POS) | Nhân viên, quản lý | URD chỉ nêu “F1 đến F7”. Đề xuất gán: F1 tìm hàng, F2 nhập số điện thoại khách, F3 lưu tạm hay mở đơn tạm, F4 giảm giá, F5 thanh toán tiền mặt, F6 thanh toán QR, F7 in lại. Cần chủ cửa hàng xác nhận | UR-BH-01 |

**Chuỗi xử lý POST /hoa-don (FR-BH-02)**, tất cả trong một transaction:

1.  Kiểm ca: ca_lam_viec của người bán đang DANG_MO và trùng caId. Không có ca mở trả 409 CHUA_MO_CA (với hóa đơn offline, chấp nhận caId đã ghi trong hàng đợi kể cả khi ca đã kết, rồi ghi nhận vào ca đang mở và đánh dấu bo_sung_sau_ket_ca; cần chốt ở D19).

2.  Tải giá và khuyến mãi, tính lại theo mục 6.8. Nếu gọi trực tiếp (online) mà tổng khác tổng POS gửi thì trả 409 GIA_THAY_DOI kèm số mới để POS xác nhận lại. Hóa đơn đồng bộ từ offline giữ giá POS đã bán.

3.  Khách: có soDienThoai thì tìm; chưa có thì đăng ký (FR-KH-03).

4.  Voucher: nếu có mucVoucherId, kiểm điểm đang giữ (FR-KH-07).

5.  Kiểm tổng thanhToan\[\] bằng số tiền phải trả; dòng QR phải ở trạng thái đã xác nhận (tự động hoặc tay).

6.  Ghi hoa_don, chi_tiet_hoa_don, thanh_toan, tien_mat.

7.  Trừ kho FEFO từng dòng (FR-KHO-02), ghi phan_bo_lo. Kiểm giá bán không dưới giá vốn (mục 6.8).

8.  Tích điểm (FR-KH-04).

9.  Ghi sự kiện BanHangXong vào outbox. Commit.

10. Sau commit, POS in hóa đơn và mở két qua hàng đợi in; lỗi in không ảnh hưởng giao dịch (UR-NF-06).

Thứ tự bước 4, 7, 8 đúng với quy tắc D05: xét đủ điểm trước, tích điểm sau khi hóa đơn đã chốt.

### 6.7 Đổi trả và hủy hóa đơn (module banHang)

| Mã | Chức năng và endpoint | Quyền | Quy tắc xử lý | UR |
|----|----|----|----|----|
| FR-DT-01 | GET /hoa-don/tra-cuu?ma= hoặc ?soDienThoai=&ngay= | Nhân viên, quản lý | Tra hóa đơn gốc. Không tìm thấy thì không được lập phiếu. Hóa đơn DA_HUY không đổi trả | UR-BH-05, UR-BH-12 |
| FR-DT-02 | POST /phieu-doi-tra {hoaDonGocId, hinhThuc, lyDo, dong\[\]: {chiTietHoaDonId, soLuong, tinhTrangHang}} | Quản lý, hoặc nhân viên kèm X-Token-Duyet | Tổng số lượng đã trả của một dòng không vượt số đã bán (kiemTraHangDoi). Tiền hoàn theo mục 6.8. Tình trạng hàng còn bán được thì cộng lại vào lô gốc (phan_bo_lo) nếu lô còn hạn, không thì đề xuất phiếu hủy. Ghi bien_dong_ton DOI_TRA, doanh thu và giá vốn điều chỉnh theo phiếu (không sửa hóa đơn gốc). HOAN_TIEN ghi dòng chi tiền mặt vào ca đang mở. DOI_HANG: hóa đơn bán mới liên kết phiếu, tính phần chênh lệch. Phát DoiTraHoanTat để điều chỉnh điểm (FR-KH-12) | UR-BH-05, UR-BH-12, UR-NF-11 |
| FR-DT-03 | POST /hoa-don/:id/huy {lyDo} | hoa_don.huy_doi_tra_duyet, hoặc X-Token-Duyet | Hóa đơn đã thanh toán chỉ đảo ngược bằng phiếu đổi trả hoặc hủy có duyệt. Hủy đảo toàn bộ: cộng lại lô, ghi dòng đảo thanh toán vào ca đang mở (không sửa ca đã kết), đặt DA_HUY, hoàn điểm đã dùng, thu hồi điểm đã tích. Không xóa vật lý | UR-NF-11, UR-KH-08 |

### 6.8 Quy tắc tính tiền và làm tròn

URD chưa quy định thứ tự áp dụng giảm giá. Các quy tắc dưới đây là đề xuất mặc định của SRS, cần chủ cửa hàng xác nhận (D15). Toàn bộ viết trong gói @sieuthi/tinh-tien và có bộ kiểm thử riêng.

1.  **Giá dòng:** giaDon lấy từ đơn vị đang bán (don_vi_quy_doi.gia_ban). thanhTienGoc = lamTron(soLuong × giaDon) đến 1 đồng, làm tròn nửa lên.

2.  **Khuyến mãi theo dòng:** mỗi dòng chỉ áp dụng một khuyến mãi (loại GIAM_PHAN_TRAM, GIAM_SO_TIEN, HA_GIA) đang hiệu lực; nếu có nhiều thì chọn khuyến mãi giảm nhiều nhất cho khách. Khuyến mãi gắn lô (ap_dung_theo_lo) chỉ áp dụng cho phần số lượng lấy từ lô đó theo FEFO. Mức giảm không vượt muc_giam_toi_da.

3.  **Combo:** giá combo thay cho tổng giá các thành phần; trừ kho từng thành phần.

4.  **Giảm theo hóa đơn** (GIAM_THEO_HOA_DON) áp dụng trên tổng sau bước 2 và 3; **giảm tay** áp dụng sau đó trong hạn mức.

5.  **Voucher đổi điểm** áp dụng cuối cùng: tienGiamVoucher = min(soTienGiam, soTienConPhaiTra). Không đưa hóa đơn xuống dưới 0 đồng. Mỗi hóa đơn tối đa một voucher (D16).

6.  soTienPhaiTra = tongThanhTien − tienGiam − tienGiamVoucher.

7.  **Không bán dưới giá vốn:** với từng dòng, phần giảm của khuyến mãi và giảm tay không đưa đơn giá xuống thấp hơn giá vốn bình quân các lô được trừ. Trái quy tắc trả 422 DUOI_GIA_VON, trừ khuyến mãi xử lý cận date đã được quản lý cho phép (FR-KHO-05). Voucher đổi điểm không tính vào kiểm tra này (đây là chi phí chương trình khách hàng, D16).

8.  **Phân bổ giảm giá xuống dòng** (dùng khi đổi trả): giảm theo hóa đơn, giảm tay, voucher chia cho từng dòng theo tỷ lệ thanhTien; phần dư do làm tròn cộng vào dòng có thanhTien lớn nhất. Tiền hoàn một dòng = thanhTien sau phân bổ nhân tỷ lệ số lượng trả.

9.  Không làm tròn thêm ở tổng tiền.

### 6.9 Khách hàng thân thiết (module khachHang)

| Mã | Chức năng và endpoint | Quyền | Quy tắc xử lý | UR |
|----|----|----|----|----|
| FR-KH-01 | POST /khach-hang {soDienThoai, hoTen?, ngaySinh?, dongY} | ban_hang.tich_diem | Chuẩn hóa số điện thoại về dạng số (bỏ khoảng trắng, đổi +84 thành 0). Chỉ bắt buộc số điện thoại. Trùng trả 409 TRUNG_SDT kèm khách hiện có. Ghi thời điểm khách đồng ý lưu thông tin (dong_y_luc, bổ sung kỹ thuật cho rủi ro dữ liệu cá nhân ở URD mục 7.1) | UR-KH-01 |
| FR-KH-02 | GET /khach-hang/tra-sdt/:soDienThoai | ban_hang.tich_diem | Nhân viên chỉ nhận {id, hoTen, diemHienCo, cacMucDoiDuoc\[\]}, không nhận danh sách hay lịch sử. Không tìm thấy trả 404 để POS mở form đăng ký | UR-KH-02, UR-KH-16 |
| FR-KH-03 | Gắn khách vào hóa đơn (trong FR-BH-02) | ban_hang.tich_diem | Có soDienThoai: khách đã đăng ký thì dùng hồ sơ; chưa đăng ký thì đăng ký ngay rồi tích. Không nhập số thì bán bình thường, không có dòng điểm trên hóa đơn | UR-KH-02, UR-KH-03 |
| FR-KH-04 | Tích điểm (trong FR-BH-02, bước 8) | Hệ thống | soDiem = floor(soTienPhaiTra / diem.so_tien_moi_diem) trên số tiền khách thực trả (sau giảm và voucher). soDiem \> 0 thì khóa dòng khách (FOR UPDATE), ghi lich_su_diem TICH_DIEM, cập nhật diem_hien_co và tong_tien_da_mua. Chỉ mục duy nhất (hoa_don_id, loai) chống tích hai lần | UR-KH-04 |
| FR-KH-05 | Báo khách đủ điểm (kết quả FR-KH-02) | Hệ thống | cacMucDoiDuoc là các muc_voucher kích hoạt có so_diem_can ≤ diem_hien_co tính theo số dư trước hóa đơn đang thanh toán. Nếu khác rỗng, màn hình thu ngân hiện thông báo “Khách đủ điểm đổi voucher” và các mức để nhân viên hỏi khách | UR-KH-05 |
| FR-KH-06 | GET/POST/PATCH /muc-voucher | cau_hinh.diem_voucher (đọc: mọi vai trò) | Thêm, sửa, tắt (kich_hoat = false), không xóa, không đổi mã. Hóa đơn đã dùng giữ so_diem_dung và tien_giam_voucher tại lúc đổi | UR-KH-06, UR-NF-14 |
| FR-KH-07 | POST /khach-hang/:id/giu-diem {mucVoucherId, hoaDonId}; POST /khach-hang/giu-diem/:giuId/huy | ban_hang.tich_diem | Khi nhân viên chọn voucher: kiểm mức kích hoạt và diem_hien_co ≥ so_diem_can (nếu không trả 422 KHONG_DU_DIEM), trừ điểm ngay và ghi lich_su_diem DOI_DIEM, tạo bản ghi giu_diem (bổ sung kỹ thuật: id, khach_hang_id, muc_voucher_id, hoa_don_id, so_diem, het_han, trang_thai ∈ DANG_GIU, DA_DUNG, DA_HOAN). Giữ tối đa 30 phút. Hóa đơn chốt thành công chuyển DA_DUNG. Nhân viên gỡ voucher, hủy hóa đơn trước khi thanh toán xong hoặc hết 30 phút thì ghi lich_su_diem HOAN_DIEM và chuyển DA_HOAN (job hoan-diem-giu). Mỗi hóa đơn tối đa một lần giữ đang hiệu lực. Không dùng được khi POS offline | UR-KH-07, UR-KH-08, UR-KH-17 |
| FR-KH-08 | Dữ liệu in điểm (trong kết quả FR-BH-02) | Hệ thống | Mọi hóa đơn của khách thành viên trả {diemTich, diemDaDung, tongDiem}. Nếu tongDiem sau hóa đơn ≥ mức voucher thấp nhất kích hoạt, trả thêm dòng “Bạn có {n} điểm, có thể đổi giảm {x} đ” với x là mức giảm của mức cao nhất mà tongDiem đủ. Khách không đăng ký thì không có các trường này | UR-KH-03, UR-KH-09, UR-KH-10 |
| FR-KH-09 | GET /khach-hang?tuKhoa, GET /khach-hang/:id, PATCH /khach-hang/:id, GET /khach-hang/:id/hoa-don, GET /khach-hang/:id/lich-su-diem | khach_hang.quan_ly | Tìm theo số điện thoại hoặc tên. Hồ sơ: họ tên, số điện thoại, ngày đăng ký, điểm hiện có, tổng tiền đã mua. Sửa thông tin; đổi số điện thoại kiểm trùng và ghi nhật ký giá trị trước và sau. Lịch sử mua: ngày, số hóa đơn, tổng tiền, điểm tích, điểm đã dùng, mở được chi tiết. Lịch sử điểm: thời điểm, loại, số điểm, số dư sau, hóa đơn liên quan, người thực hiện; chỉ đọc | UR-KH-11 đến UR-KH-14 |
| FR-KH-10 | POST /khach-hang/:id/dieu-chinh-diem {soDiem, lyDo} | khach_hang.dieu_chinh_diem, hoặc nhân viên kèm X-Token-Duyet | Ghi lich_su_diem DIEU_CHINH kèm lý do và người thực hiện. Gộp hồ sơ khách có trong ma trận quyền nhưng URD chưa có yêu cầu chi tiết nên SRS chưa đặc tả | ma trận URD 4.6 |
| FR-KH-11 | Điều chỉnh điểm khi đổi trả (nghe sự kiện DoiTraHoanTat và HoaDonDaHuy) | Hệ thống | Thu hồi điểm đã tích cho phần hàng trả: floor(thanhTienTraSauGiam / diem.so_tien_moi_diem) ghi THU_HOI_DIEM. Điểm đã dùng hoàn (HOAN_DIEM) chỉ khi hóa đơn gốc bị hủy hoặc trả toàn bộ. Số dư không được âm: nếu không đủ để thu hồi thì thu tới 0 và ghi phần không thu được vào ly_do (URD mục 7.2, D17) | UR-KH-15 |
| FR-KH-12 | Job diem-het-han và doi-chieu-diem | Hệ thống | Khi có diem.han_dung_ngay thì thu hồi điểm quá hạn (THU_HOI_DIEM). Mỗi tuần so diem_hien_co với tổng lich_su_diem; lệch thì tạo cảnh báo cho quản lý, không tự sửa (cổng nghiệm giai đoạn 5) | UR-NF-14, 6.1 URD |
| FR-KH-13 | Đồng bộ hóa đơn offline có khách | Hệ thống | Đăng ký khách nếu chưa có, tính và ghi điểm tại server khi đồng bộ. Hóa đơn offline không có voucher | UR-KH-17 |

### 6.10 Thanh toán (module thanhToan)

| Mã | Chức năng và endpoint | Quyền | Quy tắc xử lý | UR |
|----|----|----|----|----|
| FR-TT-01 | POST /thanh-toan/qr {soTien, mayId, thamChieuHoaDon} trả {id, maQR, noiDungCK, thoiGianHetHan} | Nhân viên, quản lý | Tạo bản ghi chuyen_khoan_qr trạng thái CHO_THANH_TOAN, noi_dung_ck duy nhất (tiền tố cố định cộng 6 ký tự ngẫu nhiên), hạn theo qr.thoi_gian_hieu_luc_phut. Gọi DichVuThanhToan.taoQRDong(soTien, noiDung) để lấy đường dẫn ảnh QR. Tài khoản nhận và ngân hàng lấy từ biến môi trường (mục 10.2). Tham số cụ thể của SePay phải đối chiếu lại với tài liệu hiện hành khi lập trình | UR-TB-05 |
| FR-TT-02 | GET /thanh-toan/qr/:id | Nhân viên, quản lý | Trả trạng thái QR, dùng khi POS cần kiểm tra lại sau khi nối mạng | UR-TB-05 |
| FR-TT-03 | Xác nhận tự động: webhook POST /webhook/sepay và job doi-soat-sepay | Hệ thống | Xem mục 8.2 | UR-TB-05 |
| FR-TT-04 | POST /thanh-toan/qr/:id/xac-nhan-tay {lyDo} | Nhân viên, quản lý | Không tự xác nhận được (mất Internet, SePay lỗi, sai số tiền hoặc nội dung) thì xác nhận tay, bắt buộc lyDo. Đặt XAC_NHAN_TAY, tu_dong = false, lưu nguoi_xac_nhan và ly_do_xac_nhan_tay, ghi nhật ký. Ca có xác nhận tay sẽ hiện trong đối soát chuyển khoản của ca | UR-TB-06, UR-CA-03 |
| FR-TT-05 | POST /thanh-toan/qr/:id/huy, job het-han-qr | Nhân viên, quản lý | Hủy hoặc quá hạn chuyển DA_HUY hoặc HET_HAN và gọi huyQR(). Tiền về sau khi QR hết hạn không tự gắn hóa đơn; ghi canh_bao “giao dịch không khớp” để quản lý xử lý | UR-TB-05 |

Hoàn tiền qua chuyển khoản không có trong URD; hoàn tiền đổi trả ghi nhận như chi tiền mặt từ két (FR-DT-02).

### 6.11 Ca làm việc và đối soát (module caVaCauHinh)

| Mã | Chức năng và endpoint | Quyền | Quy tắc xử lý | UR |
|----|----|----|----|----|
| FR-CA-01 | POST /ca-lam-viec/mo {quyDauCa, mayId} | Nhân viên, quản lý | Mỗi người chỉ có một ca DANG_MO. Doanh thu của ca mới tính từ 0, doanh thu ca trước vẫn giữ | UR-CA-01, UR-CA-07 |
| FR-CA-02 | POST /ca-lam-viec/:id/ket-ca {tienDem} | Nhân viên, quản lý | Blind Close: API lưu tienDem trước; chỉ sau đó mới trả số hệ thống. Khi ca còn DANG_MO, mọi API không trả trường soTienHeThong cho nhân viên. Tạo dong_doi_soat mỗi phương thức: tiền mặt hệ thống = quỹ đầu ca cộng tiền mặt thu trừ tiền mặt hoàn; chuyển khoản = tổng giao dịch QR đã xác nhận của ca. chenh_lech = thực tế − hệ thống. Mỗi chênh lệch là một dòng riêng | UR-CA-02, UR-CA-03, UR-CA-04 |
| FR-CA-03 | POST /ca-lam-viec/:id/giai-trinh {dong\[\]: {dongDoiSoatId, lyDo}} | Nhân viên, quản lý | Mọi dòng có chenh_lech ≠ 0 phải có giải trình trước khi hệ thống xét ngưỡng | UR-CA-08 |
| FR-CA-04 | Xét ngưỡng sau giải trình | Hệ thống | \` | chenh_lech |
| FR-CA-05 | POST /ca-lam-viec/:id/xac-nhan-chenh-lech {dongId} | ca.xac_nhan_chenh_lech, hoặc X-Token-Duyet | Xác nhận từng dòng vượt ngưỡng; khi mọi dòng đã xác nhận thì lập biên bản và đặt DA_KET | UR-CA-05 |
| FR-CA-06 | GET /ca-lam-viec/:id/bien-ban, POST /ca-lam-viec/:id/in-bien-ban | Nhân viên (ca của mình), quản lý | Biên bản kết ca được lập cả khi không chênh lệch | UR-CA-06 |
| FR-CA-07 | GET /ca-lam-viec?tuNgay&denNgay, GET /ca-lam-viec/:id/bao-cao-doi-soat | QUAN_LY | Xem báo cáo đối soát của ca | UR-CA-09 |

Mỗi phương thức có ngưỡng riêng nên thêm hai khóa ca.nguong_chenh_lech.tien_mat và ca.nguong_chenh_lech.chuyen_khoan vào cau_hinh thay cho khóa chung ở mục 5.4 (UR-CA-05 nêu “các ngưỡng” ở số nhiều).

### 6.12 Báo cáo (module baoCao)

Báo cáo chỉ đọc. Dữ liệu trong ngày truy vấn trực tiếp; dữ liệu lịch sử dùng materialized view làm mới mỗi 5 phút và sau khi kết ca.

| Mã | Chức năng và endpoint | Quyền | Nội dung | UR |
|----|----|----|----|----|
| FR-BC-01 | GET /bao-cao/doanh-thu?tuNgay&denNgay&nhom=ngay,gio,ca,nhanVien, GET /bao-cao/hang-ban?sapXep=chay,cham&top | bao_cao.ban_hang_kho | Doanh thu theo ngày, giờ, ca, nhân viên. Lợi nhuận gộp = Σ(thành tiền trừ giá vốn từ phan_bo_lo) cộng điều chỉnh đổi trả. Hàng bán chạy và chậm; lợi nhuận gộp theo mặt hàng | UR-BC-01 |
| FR-BC-02 | GET /bao-cao/kho | bao_cao.ban_hang_kho | Giá trị tồn (Σ tồn lô nhân giá vốn), danh sách cận date, hàng dưới định mức, hao hụt (chi phí hủy hàng cộng điều chỉnh âm) | UR-BC-02 |
| FR-BC-03 | GET /bao-cao/tai-chinh | bao_cao.tai_chinh | Công nợ nhà cung cấp, dòng tiền theo phương thức, chênh lệch ca | UR-BC-03 |
| FR-BC-04 | Mọi báo cáo nhận ?dinhDang=xlsx hoặc pdf | Như báo cáo gốc | Xuất tệp. Tệp lớn tạo job và bản ghi bao_cao_xuat, người dùng tải sau | UR-BC-04 |
| FR-BC-05 | Giao diện báo cáo thích ứng điện thoại | QUAN_LY | Bố cục responsive; truy cập từ xa qua tunnel (mục 10.3). Không có API riêng | UR-BC-05 |
| FR-BC-06 | API đọc dành cho chatbot | Tài khoản dịch vụ giới hạn | Các endpoint báo cáo ở trên với token dịch vụ chỉ đọc và quyền bằng quyền quản lý (tùy chọn, mục 8.5) | sơ đồ thành phần |

### 6.13 Cấu hình hệ thống (module caVaCauHinh)

| Mã | Chức năng và endpoint | Quyền | Quy tắc xử lý | UR |
|----|----|----|----|----|
| FR-CH-01 | GET /cau-hinh, PUT /cau-hinh/:ten {giaTri, lyDo} | QUAN_LY (đọc: khóa POS cần dùng cho mọi vai trò) | Kiểm kiểu giá trị theo kieu. Ghi nhật ký giá trị cũ và mới. Áp dụng không cần khởi động lại (bộ đệm 60 giây; POS lấy qua FR-DM-08). Danh sách khóa ở mục 5.4 | UR-NF-14 |
| FR-CH-02 | Gộp vai trò chủ và quản lý | QUAN_LY | Cấu hình vai_tro_quyen để một vai trò có đủ quyền; không cần sửa mã | UR-NF-10 |

## 7. Máy trạng thái

Lấy từ trang “sơ đồ trạng thái”, bổ sung các chuyển trạng thái cần cho cài đặt. Mọi chuyển trạng thái phải kiểm trạng thái hiện tại trong transaction (khóa dòng hoặc phien_ban); chuyển sai trả 409 TRANG_THAI_KHONG_HOP_LE.

| Đối tượng | Từ | Sự kiện và điều kiện | Đến | Nguồn |
|----|----|----|----|----|
| TaiKhoan | (mới) | Quản lý tạo tài khoản (FR-TK-04) | HOAT_DONG | Sơ đồ trạng thái |
| TaiKhoan | HOAT_DONG | Quản lý khóa (FR-TK-06) | BI_KHOA | Sơ đồ trạng thái |
| TaiKhoan | BI_KHOA | Quản lý mở khóa (D08) | HOAT_DONG | Bổ sung kỹ thuật |
| CaLamViec | (mới) | Mở ca (FR-CA-01) | DANG_MO | Sơ đồ trạng thái |
| CaLamViec | DANG_MO | Kết ca, có chênh lệch vượt ngưỡng sau giải trình | CHO_XAC_NHAN | Sơ đồ trạng thái |
| CaLamViec | DANG_MO | Kết ca, không chênh lệch hoặc chưa vượt ngưỡng; lập biên bản | DA_KET | Sơ đồ trạng thái |
| CaLamViec | CHO_XAC_NHAN | Quản lý xác nhận mọi dòng vượt ngưỡng; lập biên bản | DA_KET | Sơ đồ trạng thái |
| DonDatHang | (nháp) | Gửi nhà cung cấp, guiNCC() (FR-MH-03) | DA_GUI | Sơ đồ trạng thái |
| DonDatHang | DA_GUI | Nhận hàng đủ | DU | Sơ đồ trạng thái |
| DonDatHang | DA_GUI | Nhận hàng thiếu, hỏng hoặc lỗi (quy tắc mục 6.3) | THIEU, HONG, LOI | Sơ đồ trạng thái |
| DonDatHang | THIEU, HONG, LOI | Nhận đợt bổ sung bằng phiếu nhận mới, tính lại theo tổng các phiếu | DU, THIEU, HONG, LOI | UR-MH-04, UR-MH-05 |
| PhieuDieuChinh | (mới) | Lập phiếu kèm lý do (FR-KK-05) | CHO_DUYET | Sơ đồ trạng thái |
| PhieuDieuChinh | CHO_DUYET | Quản lý duyệt | DA_DUYET | Sơ đồ trạng thái |
| PhieuDieuChinh | CHO_DUYET | Quản lý không duyệt, kiểm lại | KHONG_DUYET | Sơ đồ trạng thái |
| PhieuDieuChinh | DA_DUYET | capNhatTon() trong cùng giao dịch duyệt | HOAN_TAT | Sơ đồ trạng thái |
| PhieuHuyHang | (mới) | Lập phiếu (FR-KHO-07) | CHO_DUYET | UR-TK-09 |
| PhieuHuyHang | CHO_DUYET | Quản lý xác nhận, trừ lô, ghi hao hụt | HOAN_TAT | UR-TK-09 |
| PhieuHuyHang | CHO_DUYET | Người lập hủy phiếu | DA_HUY | Bổ sung kỹ thuật |
| HoaDon (POS) | (mới) | Khách đến quầy, quét hàng | DANG_LAP | Sơ đồ trạng thái |
| HoaDon (POS) | DANG_LAP | Lưu tạm đơn; mở lại đơn lưu tạm | LUU_TAM, rồi DANG_LAP | Sơ đồ trạng thái, UR-BH-03 |
| HoaDon (server) | DANG_LAP (ở POS) | Ghi nhận thanh toán, trừ kho, in hóa đơn (FR-BH-02) | DA_THANH_TOAN | Sơ đồ trạng thái |
| HoaDon | DANG_LAP | Hủy hóa đơn trước khi thanh toán xong (chỉ ở POS, hoàn điểm đang giữ) | DA_HUY (không lưu lên server) | UR-KH-08 |
| HoaDon | DA_THANH_TOAN | Hủy có duyệt (FR-DT-03) | DA_HUY | Sơ đồ trạng thái, UR-NF-11 |
| LoHang | (mới) | Nhận hàng, cập nhật tồn kho (FR-MH-04) | CON_HAN | Sơ đồ trạng thái |
| LoHang | CON_HAN | soNgayConHan ≤ mucCanhBao2 (job) | CAN_DATE_2 | Sơ đồ trạng thái, UR-TK-05 |
| LoHang | CAN_DATE_2 | soNgayConHan ≤ mucCanhBao1 (job) | CAN_DATE_1 | Sơ đồ trạng thái |
| LoHang | CAN_DATE_1, CAN_DATE_2, CON_HAN | Quá hạn sử dụng; tự khóa, không bán được | HET_HAN | Sơ đồ trạng thái, UR-TK-04 |
| ChuyenKhoanQR | (mới) | Tạo QR (FR-TT-01) | CHO_THANH_TOAN | Bổ sung kỹ thuật |
| ChuyenKhoanQR | CHO_THANH_TOAN | Khớp giao dịch SePay | XAC_NHAN_TU_DONG | UR-TB-05 |
| ChuyenKhoanQR | CHO_THANH_TOAN | Nhân viên xác nhận tay kèm lý do | XAC_NHAN_TAY | UR-TB-06 |
| ChuyenKhoanQR | CHO_THANH_TOAN | Quá thoi_gian_het_han | HET_HAN | Bổ sung kỹ thuật |
| ChuyenKhoanQR | CHO_THANH_TOAN | huyQR() | DA_HUY | Bổ sung kỹ thuật |
| DongSoatHan | (mới) | Job lập danh sách | da_soat = false | QT-13 |
| DongSoatHan | da_soat = false | Nhân viên ghi nhận (FR-KHO-08) | da_soat = true | QT-13 |

Lô chỉ chuyển theo chiều tăng mức; không có chuyển ngược. Hóa đơn đã DA_THANH_TOAN không được sửa nội dung, chỉ đảo bằng phiếu đổi trả hoặc hủy.

## 8. Giao diện bên ngoài

### 8.1 Quy ước REST chung

- **Định dạng:** JSON UTF-8, trường camelCase tên Việt không dấu. Thời gian ISO 8601 UTC. Tiền là số nguyên đồng (không chuỗi, không số thực).

- **Phân trang:** ?trang=1&kichThuoc=50 (tối đa 100); trả { duLieu: \[\], tong: n }.

- **Header:** Authorization: Bearer \<accessToken\>; Idempotency-Key bắt buộc cho các POST tạo chứng từ (/hoa-don, /phieu-nhan-hang, /phieu-doi-tra, /phieu-huy-hang, /phieu-dieu-chinh, /thanh-toan/qr); X-Token-Duyet cho thao tác cần duyệt tại chỗ; X-May-Id mã máy POS; X-Phien-Ban-Client phiên bản ứng dụng.

- **Lỗi:** { maLoi, thongDiep, chiTiet\[\], idYeuCau }; thongDiep tiếng Việt để hiển thị, maLoi ổn định để client xử lý.

- **Giới hạn tốc độ:** đăng nhập 10 lần mỗi phút mỗi IP; webhook và duyệt PIN có giới hạn riêng. CORS chỉ cho các origin khai trong cấu hình.

- **Tài liệu:** OpenAPI sinh từ mã (@nestjs/swagger), được phục vụ tại /api/tai-lieu chỉ trong mạng nội bộ, và dùng để sinh kiểu TypeScript cho packages/shared.

| Mã lỗi | HTTP | Khi nào |
|----|----|----|
| DU_LIEU_KHONG_HOP_LE | 400 | DTO sai định dạng |
| SAI_THONG_TIN | 401 | Sai tài khoản hoặc mật khẩu, PIN sai |
| TAI_KHOAN_BI_KHOA, KHONG_DU_QUYEN | 403 | Tài khoản khóa, thiếu quyền |
| KHONG_TIM_THAY | 404 | Không có bản ghi |
| TRUNG_MA, TRUNG_SDT | 409 | Trùng mã vạch, mã hàng, số điện thoại |
| KHONG_DU_TON, GIA_THAY_DOI, CHUA_MO_CA, TRANG_THAI_KHONG_HOP_LE | 409 | Xung đột nghiệp vụ |
| THIEU_LY_DO, THIEU_LO_HAN, DUOI_GIA_VON, KHONG_DU_DIEM | 422 | Vi phạm quy tắc nghiệp vụ |
| QUA_NHIEU_YEU_CAU | 429 | Vượt giới hạn tốc độ |

### 8.2 SePay (thanh toán QR)

Tất cả gọi qua port DichVuThanhToan với adapter adapters/thanh-toan; mục này nêu hợp đồng ở mức logic. Tham số cụ thể (tên trường, URL) phải đối chiếu lại với tài liệu hiện hành của SePay khi lập trình.

| Phương thức của port | Việc làm |
|----|----|
| taoQRDong(soTien, noiDung) | Tạo mã VietQR động cho tài khoản nhận đã cấu hình; trả đường dẫn ảnh QR |
| layGiaoDichGanDay(tuThoiGian) | Hỏi API giao dịch của SePay (dùng khi hỏi định kỳ và để đối chiếu) |
| xacThucWebhook(header, body) | Kiểm khóa webhook, trả giao dịch đã chuẩn hóa (mã giao dịch, thời gian, tài khoản, nội dung, số tiền, loại giao dịch) |

**Thuật toán khớp giao dịch** (dùng chung cho webhook và hỏi định kỳ):

1.  Chỉ xét giao dịch loại tiền vào. Lưu mọi giao dịch vào bảng giao_dich_ngan_hang (bổ sung kỹ thuật: id, ma_giao_dich duy nhất, thoi_gian, so_tien, noi_dung, trang_thai_khop). ma_giao_dich đã có thì bỏ qua, không xử lý lại.

2.  Tìm chuyen_khoan_qr đang CHO_THANH_TOAN, chưa hết hạn, có noi_dung_ck nằm trong nội dung chuyển khoản (không phân biệt hoa thường, bỏ khoảng trắng).

3.  Số tiền phải bằng so_tien của QR. Đúng thì chuyển XAC_NHAN_TU_DONG, gắn ma_giao_dich, tu_dong = true, phát ThanhToanQRXacNhan.

4.  Không khớp (sai số tiền, sai nội dung, QR đã hết hạn) thì đánh dấu KHONG_KHOP, tạo canh_bao cho quản lý; nhân viên vẫn có thể xác nhận tay (FR-TT-04).

**Hai cách nhận biến động số dư (D04):**

- Hỏi API theo chu kỳ: job doi-soat-sepay gọi layGiaoDichGanDay theo qr.chu_ky_hoi_sepay_giay khi có QR đang chờ. Cơ chế này chỉ dùng để kiểm thử hoặc trong trường hợp đã có tunnel công khai; không phải phương thức xác nhận mặc định khi chạy thật.

- Webhook (phương thức dùng khi chạy thật): SePay gửi POST /webhook/sepay đến backend thông qua Cloudflare Tunnel. Xác thực bằng header Authorization: Apikey \<khóa webhook\> so sánh hằng thời gian; sai khóa trả 401. Phản hồi nhanh (dưới 3 giây) kèm mã thành công; xử lý idempotent. Chỉ công khai route /webhook/sepay qua Cloudflare Tunnel; các đường dẫn quản trị khác được bảo vệ bằng Cloudflare Access.

- Mất Internet: không tạo được QR động; POS báo rõ và chỉ còn xác nhận tay (UR-TB-06). QR tĩnh in sẵn nằm ngoài phạm vi phần mềm.

### 8.3 WebSocket, thiết bị

Xem mục 4.4 (sự kiện WebSocket) và mục 4.6 (thiết bị trong Tauri).

### 8.4 Thông báo (DichVuThongBao)

Port guiThongBao(kenh, nguoiNhan, noiDung, mucUuTien). Kênh theo sơ đồ: WebSocket nội bộ (luôn dùng), Push, SMS, Email. Cảnh báo cận date và tồn thấp gửi quản lý qua WebSocket và thêm kênh ngoài nếu đã cấu hình. Nhà cung cấp SMS, Email, Push chưa chọn (D20). Lỗi gửi kênh ngoài không được làm hỏng nghiệp vụ; thử lại qua hàng đợi, tối đa 5 lần.

### 8.5 AI service (tùy chọn, ngoài URD)

- Backend gọi AI service nội bộ (Python, FastAPI theo sơ đồ triển khai) qua REST, timeout 10 giây, lỗi thì tắt tính năng AI chứ không ảnh hưởng bán hàng. Port: DichVuChatAI.hoiDap(cauHoi, ngCanh), DichVuPhanTichAI.phanTich(loai, khoangThoiGian), DichVuQuetHangLoi.nhanDien(anh).

- AI **chỉ đọc** dữ liệu qua API báo cáo chỉ đọc (FR-BC-06) hoặc dữ liệu xuất ra, không ghi vào CSDL vận hành; kết quả lưu ket_qua_phan_tich. Không gửi số điện thoại khách sang dịch vụ ngoài (Gemini).

- Chatbot không được thực hiện thao tác ghi. Mất Internet thì chatbot tạm ngưng (theo sơ đồ triển khai). Chi tiết mô hình và đầu ra chưa thuộc SRS này.

## 9. Yêu cầu phi chức năng

| Mã | Yêu cầu | Cách đáp ứng và đo | UR |
|----|----|----|----|
| NFR-01 | Quét mã ra dòng hàng dưới 0,3 giây | Tra cứu từ bộ nhớ trên POS (mục 4.5). Đo từ lúc nhận chuỗi mã đến lúc dòng hàng hiển thị; mục tiêu P95 dưới 300 ms trên máy cấu hình tối thiểu của cửa hàng | UR-NF-01 |
| NFR-02 | 3 quầy chạy song song giờ cao điểm | Khóa dòng FEFO, không dùng khóa toàn bảng. Kiểm thử tải: 3 POS gửi hóa đơn đồng thời, không lệch tồn, POST /hoa-don P95 dưới 500 ms (mục tiêu đề xuất) | UR-NF-02 |
| NFR-03 | 20.000 mã hàng | Chỉ mục ma_vach duy nhất, trigram tên không dấu; tìm kiếm P95 dưới 100 ms; bản chụp POS tăng dần | UR-NF-03 |
| NFR-04 | Bán được khi mất kết nối | Dexie và hàng đợi đồng bộ (mục 4.5); thiết bị không phụ thuộc mạng | UR-NF-04 |
| NFR-05 | Không mất đơn dở, không tạo hóa đơn trùng khi mất điện | Ghi Dexie sau mỗi thay đổi (trễ 300 ms); Idempotency-Key; PostgreSQL giữ fsync và synchronous_commit bật | UR-NF-05 |
| NFR-06 | Lỗi in không chặn thanh toán | In qua hàng đợi in, thử lại và nút in lại | UR-NF-06 |
| NFR-07 | Kiểm kê và soát hạn khi mất mạng | kiemKeNhap trong Dexie, gửi sau theo id idempotent | UR-NF-07 |
| NFR-08 | Tồn kho chỉ đổi bằng chứng từ, nhật ký chỉ ghi thêm, hóa đơn không sửa | bien_dong_ton và nhat_ky_he_thong chỉ ghi thêm, thu hồi UPDATE/DELETE ở mức quyền CSDL; hóa đơn chỉ đảo bằng chứng từ | UR-NF-08, UR-NF-09, UR-NF-11 |
| NFR-09 | Gộp vai trò, nhiều chi nhánh, API phiên bản | Phân quyền theo dữ liệu, chi_nhanh_id mọi bảng, /api/v1 | UR-NF-10, UR-NF-12, UR-NF-13 |
| NFR-10 | Tham số cấu hình được | Bảng cau_hinh, không sửa mã | UR-NF-14 |
| NFR-11 | Bảo mật | HTTPS khi đi qua tunnel; mật khẩu và PIN băm argon2; JWT ngắn hạn kèm refresh xoay vòng; kiểm tra đầu vào bằng DTO; truy vấn tham số hóa (Prisma); giới hạn tốc độ; che số điện thoại với nhân viên; log không chứa mật khẩu, PIN, token; bí mật chỉ ở biến môi trường, không đưa vào kho mã; quét thư viện định kỳ (npm audit); sao lưu được mã hóa | URD mục 7.1 |
| NFR-12 | Sẵn sàng và phục hồi | Dịch vụ tự khởi động, endpoint GET /suc-khoe (CSDL, hàng đợi, đĩa trống). Mục tiêu đề xuất: mất tối đa 24 giờ dữ liệu khi hỏng máy (sao lưu hằng ngày, có thể giảm bằng sao lưu 2 lần một ngày hoặc lưu nhật ký WAL), khôi phục trong 2 giờ | sơ đồ triển khai |
| NFR-13 | Quan sát | Log JSON (pino) kèm idYeuCau, xoay vòng theo ngày giữ 30 ngày; bảng lan_chay_job; cảnh báo cho quản lý khi job hoặc sao lưu lỗi |  |
| NFR-14 | Tương thích | POS: Windows 10 hoặc 11 64-bit, màn hình từ 1366×768. Dashboard: trình duyệt Chrome hoặc Edge hai phiên bản gần nhất, hiển thị tốt trên điện thoại | UR-BC-05 |
| NFR-15 | Ngôn ngữ và định dạng | Giao diện tiếng Việt; tiền dạng 1.234.567 đ; ngày dd/MM/yyyy; múi giờ Asia/Ho_Chi_Minh |  |
| NFR-16 | Chất lượng mã | TypeScript strict, ESLint, Prettier; @sieuthi/tinh-tien phủ 100% nhánh; service nghiệp vụ phủ từ 80% dòng; CI chạy kiểm thử và lint trước khi hợp nhất |  |
| NFR-17 | Thao tác POS | Điều khiển đầy đủ bằng bàn phím và máy quét, phím tắt F1 đến F7, chế độ toàn màn hình, chữ đủ lớn để đọc ở quầy | UR-BH-01 |

## 10. Triển khai và vận hành

### 10.1 Thành phần chạy trên máy cửa hàng

| Thành phần | Cách chạy | Cổng và mạng |
|----|----|----|
| PostgreSQL 16 | Dịch vụ hệ điều hành | Chỉ localhost, không mở ra LAN |
| Backend NestJS | Dịch vụ nền (Linux: systemd; Windows: NSSM hoặc PM2), tự khởi động cùng máy | 127.0.0.1:3000. Nếu có quầy ngoài máy chủ thì đặt HOST sang địa chỉ LAN cố định |
| pg-boss | Tiến trình nền trong backend | Dùng chung PostgreSQL; không mở cổng riêng. |
| Ứng dụng POS (Tauri) | Cài trên máy quầy, mở toàn màn hình khi khởi động | Gọi localhost hoặc địa chỉ LAN của máy chủ |
| AI service (tùy chọn) | Tiến trình riêng | Chỉ localhost |
| cloudflared | Dịch vụ nền (mục 10.3) | Kết nối đi ra, không mở cổng vào |

Đề xuất cấu hình máy chủ: 4 nhân CPU, RAM 8 GB trở lên, ổ SSD, UPS để không hỏng CSDL khi mất điện, tắt chế độ ngủ, bật tự khởi động khi có điện, đặt giờ hoạt động để hệ điều hành không tự khởi động lại giữa giờ bán. Đây là đề xuất, URD chưa có số liệu.

### 10.2 Biến môi trường

| Biến | Ý nghĩa |
|----|----|
| DATABASE_URL | Chuỗi kết nối PostgreSQL (tài khoản ứng dụng không có UPDATE, DELETE trên bảng chỉ ghi thêm) |
| PG_BOSS_SCHEMA | Schema PostgreSQL dùng cho pg-boss (có thể dùng giá trị mặc định nếu không cấu hình riêng) |
| JWT_SECRET, JWT_TTL, REFRESH_TTL | Khóa và hạn token |
| HOST, PORT, CORS_ORIGINS | Địa chỉ nghe và danh sách origin được phép |
| TZ | Asia/Ho_Chi_Minh |
| SEPAY_API_KEY, SEPAY_WEBHOOK_KEY, SEPAY_TAI_KHOAN, SEPAY_NGAN_HANG | Thông tin SePay và tài khoản nhận tiền |
| THONG_BAO\_\* | Nhà cung cấp SMS, Email, Push (D20) |
| AI_URL, GEMINI_API_KEY | AI service (tùy chọn) |
| THU_MUC_ANH, THU_MUC_SAO_LUU | Nơi lưu ảnh và bản sao lưu |

Bí mật không đưa vào kho mã. Chỉ đưa tệp .env.mau không có giá trị thật. Ứng dụng kiểm tra đủ biến khi khởi động và từ chối chạy nếu thiếu.

### 10.3 Truy cập từ xa cho máy quản lý (D02)

Máy quản lý ở mạng khác truy cập dashboard qua Cloudflare Tunnel kết hợp Cloudflare Access. Giải pháp không cần mở cổng trên router và vẫn hoạt động khi cửa hàng dùng IP động.

| Nội dung | Phương án đã chốt: Cloudflare Tunnel + Cloudflare Access |
|----|----|
| Cách kết nối | cloudflared trên máy chủ tạo kết nối đi ra; máy quản lý truy cập qua tên miền đã cấu hình |
| Cài trên máy quản lý | Không cần cài ứng dụng riêng; truy cập bằng trình duyệt |
| Địa chỉ công khai | Có; bật Cloudflare Access để xác thực người dùng trước khi truy cập dashboard |
| Cách cấu hình | Route tên miền vào http://localhost:3000, bật WebSocket; chỉ công khai route webhook /webhook/sepay theo cấu hình riêng, các đường dẫn còn lại đặt sau Access |
| Phù hợp | Máy quản lý cần truy cập từ nhiều thiết bị, kể cả điện thoại, không muốn cài VPN |

Quy tắc chung:

1.  Backend vẫn chỉ nghe localhost (khớp sơ đồ triển khai); tunnel chuyển tiếp vào cổng đó.

2.  Mọi truy cập từ xa dùng HTTPS và đăng nhập ứng dụng bình thường; tunnel không thay thế phân quyền. Có thể thêm cấu hình chỉ cho vai trò QUAN_LY đăng nhập từ xa (đề xuất).

3.  Khi chạy thật, tạo route công khai riêng cho /webhook/sepay để SePay gửi webhook; các đường dẫn quản trị và dashboard còn lại được bảo vệ bằng Cloudflare Access.

4.  Máy chủ tắt hoặc cửa hàng mất Internet thì máy quản lý tạm thời không vào được; bán hàng tại quầy vẫn chạy qua LAN hoặc localhost. Xem báo cáo khi máy chủ tắt cần bản sao dữ liệu ở nơi khác, ngoài phạm vi.

### 10.4 Sao lưu

- pg_dump -Fc lúc 02:00 mỗi ngày; giữ 14 bản theo ngày, 8 bản theo tuần, 6 bản theo tháng (đề xuất).

- Sao chép bản sao lưu và thư mục ảnh ra **nơi khác máy chủ** (ổ ngoài hoặc dịch vụ lưu trữ có mã hóa, ví dụ qua rclone). Một bản nằm cùng ổ với CSDL không được tính là sao lưu.

- Thử khôi phục vào máy khác mỗi tháng và ghi kết quả. Lỗi sao lưu tạo cảnh báo cho quản lý.

- Có thể bật lưu trữ nhật ký ghi trước (WAL archiving) để giảm dữ liệu có thể mất xuống dưới một ngày (NFR-12).

### 10.5 Cập nhật và di trú dữ liệu

1.  Sao lưu trước mỗi lần nâng cấp.

2.  Chạy prisma migrate deploy trước khi khởi động bản backend mới. Migration phải tương thích ngược một phiên bản để POS chưa cập nhật vẫn chạy tạm thời.

3.  POS dùng trình cập nhật của Tauri (gói cập nhật có ký số). Khi POS nối, so phienBanToiThieuPos mà server gửi (WebSocket he-thong.phien-ban); POS cũ hơn phiên bản tối thiểu thì yêu cầu cập nhật trước khi bán.

4.  Quay lại: cài lại bản trước và khôi phục bản sao lưu trước nâng cấp nếu migration đã đổi cấu trúc.

### 10.6 Môi trường phát triển và kiểm thử

- docker compose cho dev gồm PostgreSQL, Redis. Mã seed tạo chi nhánh, hai vai trò và bảng quyền mặc định, tài khoản quản lý đầu tiên (bắt buộc đổi mật khẩu), cấu hình mẫu và mức voucher mẫu.

- SePay dùng bản giả lập (mock) trong dev và CI; thiết bị dùng mock theo mục 4.6.

- Ba môi trường: dev, thử (cùng cấu hình sản xuất, dữ liệu giả), sản xuất tại cửa hàng.

## 11. Kiểm thử và nghiệm thu

### 11.1 Chiến lược kiểm thử

| Lớp | Nội dung | Công cụ gợi ý |
|----|----|----|
| Đơn vị | @sieuthi/tinh-tien, thuật toán FEFO, tính điểm, máy trạng thái, khớp giao dịch QR, ViewModel của POS | Jest hoặc Vitest |
| Tích hợp | Service với PostgreSQL thật (container), transaction, khóa dòng, outbox | Testcontainers |
| Chịu tải và đồng thời | 3 POS cùng bán lô cuối; gửi lại cùng Idempotency-Key | k6, kịch bản viết tay |
| API end-to-end | Chuỗi nghiệp vụ theo giai đoạn | supertest |
| Giao diện | ViewModel và luồng POS trên bản web | Testing Library, Playwright |
| Offline | Ngắt kết nối giữa chừng, đồng bộ lại, không tạo hóa đơn trùng | Playwright, bản giả mạng |
| Bảo mật cơ bản | Phân quyền từng endpoint, giới hạn tốc độ, quét thư viện | Kiểm thử phân quyền tự động, npm audit, OWASP ZAP |

### 11.2 Ca kiểm thử trọng yếu theo giai đoạn

| Giai đoạn | Ca kiểm thử (chỉ nêu những ca quan trọng nhất) |
|----|----|
| 1\. Nền tảng | Đăng nhập đúng, sai, tài khoản khóa; PIN sai nhiều lần bị khóa tạm; nhân viên không sửa được giá; nhập Excel trùng mã vạch báo đúng dòng; mã vạch đơn vị quy đổi không trùng mã hàng khác; đổi giá ghi lịch sử và nhật ký |
| 2\. Mua hàng, kho, hạn | Nhận hàng thiếu và lỗi: tồn, công nợ và trạng thái đơn đúng; nhận đợt bổ sung; hàng thiếu soLo hoặc hanSuDung bị chặn; hai lô khác hạn, bán lô hết hạn sớm trước; lô quá hạn không bán được; cảnh báo mức 2 rồi mức 1 mỗi mức một lần; job quét hạn chạy lại không tạo trùng và chạy bù khi khởi động |
| 3\. Bán hàng | Quét dưới 0,3 giây; chia hai phương thức; QR tự xác nhận bằng webhook khi chạy thật; hỏi API theo chu kỳ chỉ dùng để kiểm thử hoặc khi đã có tunnel công khai; giao dịch trùng mã không được xử lý lặp; xác nhận tay bắt buộc lý do; tắt ứng dụng giữa chừng khôi phục đơn; in lại không tạo doanh thu; đổi trả vượt số lượng bị chặn; không bán dưới giá vốn; Blind Close không lộ số hệ thống; chênh lệch vượt ngưỡng chờ xác nhận; hai POS bán lô cuối cùng thì một thành công, một KHONG_DU_TON |
| 4\. Kiểm soát | Kiểm kê trong lúc bán không lệch (quy tắc mục 6.5); phiếu điều chỉnh không duyệt thì tồn không đổi; hủy hàng ghi hao hụt đúng; danh sách soát hạn: lô quá hạn luôn có, mức 1 và mức 2 theo chu kỳ, dòng chưa soát sang ngày sau; ghi nhận soát tạo đúng phiếu hủy và phiếu điều chỉnh; hạ giá cận date không dưới giá vốn nếu chưa cho phép; báo cáo khớp số liệu |
| 5\. Khách hàng | Đăng ký khách mới từ số điện thoại, trùng số bị chặn; tích điểm đúng theo số tiền; chống tích hai lần; thông báo đủ điểm; đổi voucher trừ điểm ngay và hoàn khi hủy hoặc gỡ voucher; khách không đăng ký không có dòng điểm; dòng “Bạn có xxx điểm…” chỉ hiện khi đủ điểm; nhân viên không xem được danh sách khách; đổi trả thu hồi điểm; đồng bộ hóa đơn offline tích điểm đúng và không cho đổi điểm khi offline; đối chiếu số dư điểm bằng tổng sổ điểm |

### 11.3 Định nghĩa hoàn thành (Definition of Done)

Một chức năng chỉ được coi là xong khi: (1) đúng quy tắc trong SRS và các mã UR liên quan; (2) có kiểm thử đơn vị và tích hợp cho nhánh chính và nhánh lỗi; (3) có migration và seed nếu đổi dữ liệu; (4) OpenAPI đã cập nhật; (5) thao tác cần nhật ký đã ghi; (6) đã phân quyền bằng mã quyền; (7) không có bí mật trong mã; (8) đã qua review mã và CI.

## 12. Truy vết và điểm cần chốt

### 12.1 Truy vết URD sang SRS

| Nhóm URD | Mã SRS |
|----|----|
| UR-PQ-01 đến UR-PQ-08 | FR-TK-01 đến FR-TK-11, mục 2.2 |
| UR-DM-01 đến UR-DM-11 | FR-DM-01 đến FR-DM-08 |
| UR-MH-01 đến UR-MH-11 | FR-MH-01 đến FR-MH-09 |
| UR-TK-01 đến UR-TK-16 | FR-KHO-01 đến FR-KHO-07, FR-KK-01 đến FR-KK-07 |
| UR-TK-17 đến UR-TK-22 (QT-13) | FR-KHO-08, mục 4.3 (job), mục 5.3 (bảng) |
| UR-BH-01 đến UR-BH-12 | FR-BH-01 đến FR-BH-10, FR-DT-01 đến FR-DT-03, mục 6.8 |
| UR-TB-01 đến UR-TB-06 | Mục 4.6, FR-TT-01 đến FR-TT-05, mục 8.2 |
| UR-CA-01 đến UR-CA-09 | FR-CA-01 đến FR-CA-07 |
| UR-BC-01 đến UR-BC-05 | FR-BC-01 đến FR-BC-06 |
| UR-KH-01 đến UR-KH-17 | FR-KH-01 đến FR-KH-13, mục 4.5 (offline) |
| UR-NF-01 đến UR-NF-14 | NFR-01 đến NFR-17, mục 4, mục 10 |

### 12.2 Điểm cần chốt bổ sung

Các mã D01 đến D09 ở mục 2.5. Tiếp theo:

| Mã | Nội dung | Đề xuất tạm |
|----|----|----|
| D10 | Công thức đề xuất số lượng mua khi tồn thấp (UR-MH-01) | Đưa tồn về gấp đôi ngưỡng ton_toi_thieu, có thể cộng mức tiêu thụ trung bình nhân thời gian giao nếu có dữ liệu (UR-MH-09) |
| D11 | UR-DM-11 “đặt hạn sử dụng cho mặt hàng”: ở mặt hàng hay ở lô | Đặt hạn ở lô, cờ bắt buộc ở nhóm hàng |
| D12 | Gửi đơn đặt hàng qua Zalo hay PDF: có tích hợp API Zalo không | Không tích hợp: tạo PDF và nội dung, quản lý gửi tay rồi xác nhận |
| D13 | Thứ tự ưu tiên trạng thái đơn khi vừa thiếu vừa hỏng vừa lỗi | THIEU, rồi HONG, rồi LOI |
| D14 | Hạ giá cận date dưới giá vốn | Chỉ khi quản lý xác nhận rõ từng lần |
| D15 | Thứ tự áp dụng giảm giá và việc chồng khuyến mãi trên một dòng | Theo mục 6.8, mỗi dòng một khuyến mãi, chọn mức giảm nhiều nhất |
| D16 | Mỗi hóa đơn tối đa bao nhiêu voucher; voucher có bị kiểm “không bán dưới giá vốn” không | Một voucher; không kiểm giá vốn cho voucher |
| D17 | Thu hồi điểm khi đổi trả mà số dư không đủ | Thu tới 0 và ghi phần thiếu vào lý do |
| D18 | Hoàn tiền đổi trả bằng chuyển khoản | Chưa hỗ trợ; hoàn tiền mặt từ két |
| D19 | Hóa đơn offline đồng bộ sau khi ca đã kết | Ghi vào ca đang mở, đánh dấu bo_sung_sau_ket_ca, báo quản lý |
| D20 | Nhà cung cấp SMS, Email, Push | Chưa chọn; tách sau port DichVuThongBao |

### 12.3 Lịch sử tài liệu

| Phiên bản | Ngày | Nội dung |
|----|----|----|
| 0.1 | 11/11/2026 | Bản nháp đầu: lập trình theo URD v0.8 và bộ sơ đồ 8 trang |
