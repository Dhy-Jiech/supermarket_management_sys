# CAU-HOI-MO.md — Danh Sách Câu Hỏi Mở & Các Điểm Cần Chủ Cửa Hàng Xác Nhận

Tài liệu này ghi nhận các điểm mà tài liệu URD / SRS chưa cung cấp đủ số liệu cụ thể hoặc cần sự đồng thuận trực tiếp từ Chủ cửa hàng / Quản lý trước khi triển khai vận hành thực tế.

---

## Danh Sách Câu Hỏi Cần Xác Nhận

### 1. CQ-01: Ngưỡng chênh lệch ca mặc định cần Quản lý duyệt giải trình (UR-CA-05)
- **Hiện trạng:** SRS đang tạm lấy mẫu là `50.000 đ` cho tiền mặt (`ca.nguong_chenh_lech.tien_mat`) và `0 đ` cho chuyển khoản (`ca.nguong_chenh_lech.chuyen_khoan`).
- **Câu hỏi cho Chủ cửa hàng:**
  - Ngưỡng chênh lệch tiền mặt chấp nhận được khi nhân viên tự bàn giao ca là bao nhiêu? (Ví dụ: dưới 50.000 đ chỉ ghi nhận biên bản, từ 50.000 đ trở lên bắt buộc Quản lý ký duyệt).
  - Với chuyển khoản, mọi sai lệch dù chỉ 1 đồng có bắt buộc Quản lý duyệt không?
=> cái này có thể cấu hình trong cấu hình của quản lý✅
### 2. CQ-02: Trần giảm giá tối đa & Hạn mức Nhân viên tự giảm giá tay (UR-PQ-02, UR-BH-08)
- **Hiện trạng:** Bảng cấu hình có 2 khóa `giam_gia.tran` và `giam_gia.han_muc_nhan_vien`. SRS ghi chú "Chưa có số liệu cụ thể".
- **Đề xuất tạm thời:**
  - Nhân viên được tự giảm tối đa: `20.000 đ/dòng` hoặc tối đa `5%` giá trị dòng hàng. Vượt mức này bắt buộc có PIN Quản lý duyệt (`X-Token-Duyet`).
  - Quản lý được giảm tối đa (Trần giảm giá): `20%` tổng giá trị hóa đơn (nhưng vẫn không được dưới giá vốn).
- **Câu hỏi cho Chủ cửa hàng:** Hạn mức trên có phù hợp với chính sách cửa hàng không?
=> khi giảm giá tay bắt buộc phải báo cho quản lý, hạn mức có thể cấu hình trong cấu hình quản lý ✅
### 3. CQ-03: Ngưỡng tồn an toàn mặc định cho hàng hóa mới (UR-MH-01)
- **Hiện trạng:** Bảng cấu hình có khóa `ton.nguong_an_toan_mac_dinh`. SRS ghi "Chưa có số liệu".
- **Đề xuất tạm thời:** Mặc định là `5 đơn vị cơ sở` nếu mặt hàng chưa được cấu hình `ton_toi_thieu` riêng.
- **Câu hỏi cho Chủ cửa hàng:** Cửa hàng muốn mức mặc định là bao nhiêu đơn vị?
=> chốt theo đề xuất ✅
### 4. CQ-04: Phím tắt chức năng F1 đến F7 trên màn hình bán hàng POS (UR-BH-01)
- **Hiện trạng:** URD yêu cầu hỗ trợ phím tắt F1–F7 nhưng chưa gán cụ thể phím nào làm nhiệm vụ gì.
- **Đề xuất gán phím chuẩn:**
  - `F1`: Tìm kiếm hàng hóa (mở ô tìm không dấu).
  - `F2`: Nhập / Tìm khách hàng thân thiết (qua số điện thoại).
  - `F3`: Lưu tạm đơn hàng hiện tại / Mở danh sách đơn lưu tạm.
  - `F4`: Giảm giá tay (cho dòng đang chọn hoặc toàn hóa đơn).
  - `F5`: Thanh toán Tiền mặt nhanh.
  - `F6`: Thanh toán Chuyển khoản QR (SePay).
  - `F7`: In lại hóa đơn vừa thanh toán gần nhất.
- **Câu hỏi cho Thu ngân / Quản lý:** Bộ phím tắt trên đã thuận tiện cho thao tác một tay ở quầy chưa?
=> chốt phương án đề xuất ✅
### 5. CQ-05: Thuật toán chốt tồn kiểm kê cuốn chiếu (UR-TK-11, FR-KK-04)
- **Hiện trạng:** Cửa hàng không đóng cửa khi kiểm kê. Nhân viên vừa đếm hàng, quầy thu ngân vẫn vừa bán hàng.
- **Quy tắc kỹ thuật SRS đề xuất:**
  $$\text{slSoSach} = \text{tonChot} + \sum \text{bienDongTon}(\text{chotLuc} \rightarrow \text{thoiGianDem})$$
  $$\text{chenhLech} = \text{slThucTe} - \text{slSoSach}$$
- **Câu hỏi cho Quản lý:** Xác nhận đồng ý sử dụng công thức này để hệ thống tự động loại trừ các đơn hàng bán ra sau thời điểm bắt đầu kiểm kê.
=> chốt phương án đề xuất ✅
