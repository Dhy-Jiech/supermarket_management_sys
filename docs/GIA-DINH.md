# GIA-DINH.md — Danh Sách Giả Định & Đề Xuất Tạm (D10–D20)

Tài liệu này tổng hợp toàn bộ các quyết định kỹ thuật và nghiệp vụ "cần chốt" theo mục 12.2 của `docs/SRS.md`. Các giá trị tham số được cấu hình hóa trong bảng `cau_hinh` để có thể điều chỉnh linh hoạt trong vận hành mà không cần sửa mã nguồn.

---

## Danh Mục Giả Định Nghiệp Vụ (D10 – D20)

### 1. D10: Công thức đề xuất số lượng mua khi tồn thấp (UR-MH-01)
- **Vấn đề:** URD chưa có công thức tính số lượng đặt hàng đề xuất khi tồn kho chạm ngưỡng `ton_toi_thieu`.
- **Đề xuất tạm áp dụng:**
  - Mục tiêu: Đưa mức tồn kho về gấp đôi ngưỡng an toàn `ton_toi_thieu`.
  - Công thức:
    $$\text{slDeXuat} = \max\left(0, 2 \times \text{tonToiThieu} - \text{tonHienTai}\right)$$
  - Nếu có lịch sử tiêu thụ và thời gian giao hàng của nhà cung cấp (UR-MH-09):
    $$\text{slDeXuat} = \max\left(0, \left(2 \times \text{tonToiThieu} - \text{tonHienTai}\right) + \left(\text{tieuThuTrungBinhNgay} \times \text{thoiGianGiaoNgay}\right)\right)$$
- **Lưu trữ:** Lưu vào tham số hệ thống trong bảng `cau_hinh`.
=> chốt theo đề xuất ✅
### 2. D11: Vị trí đặt Hạn sử dụng và Mức cảnh báo cận date (UR-DM-11)
- **Vấn đề:** UR-DM-11 ghi "đặt hạn sử dụng cho mặt hàng", nhưng trong thực tế mỗi lô nhập về có một hạn sử dụng và thời hạn cảnh báo khác nhau.
- **Phương án áp dụng đã chốt:**
  - Hạn sử dụng cụ thể (`han_su_dung`) và hai mức cảnh báo cận date (`muc_canh_bao_1`, `muc_canh_bao_2` tính bằng số ngày) được lưu trực tiếp tại từng **Lô hàng** (`lo_hang`).
  - Tại **Nhóm hàng** (`nhom_hang`), lưu các cờ cấu hình: `bat_buoc_lo` (boolean), `bat_buoc_han_dung` (boolean).
  => chốt: hạn sử dụng và mức cảnh báo (`muc_canh_bao_1`, `muc_canh_bao_2`) đều gắn về **Lô hàng** (`lo_hang`) ✅
### 3. D12: Kênh gửi đơn đặt hàng Nhà cung cấp (UR-MH-02, UR-MH-03)
- **Vấn đề:** URD nêu gửi đơn qua Zalo hoặc PDF; chưa rõ có tích hợp Zalo API chính thức hay không.
- **Đề xuất tạm áp dụng:**
  - Hệ thống sinh file PDF đơn đặt hàng chuẩn hóa và soạn sẵn chuỗi nội dung văn bản (text template) để gửi tin nhắn.
  - Quản lý copy nội dung/gửi file PDF thủ công qua Zalo/Email cho nhà cung cấp, sau đó bấm xác nhận `Đã gửi` trên hệ thống. Hệ thống ghi nhận `trang_thai = DA_GUI`, `kenh_gui`, `gui_luc`. Không tích hợp API Zalo bên thứ ba.
=> chốt theo đề xuất ✅
### 4. D13: Thứ tự ưu tiên trạng thái Đơn đặt hàng khi nhận hàng phức tạp (UR-MH-04, UR-MH-05)
- **Vấn đề:** Khi một đợt giao hàng vừa thiếu số lượng, vừa có sản phẩm hỏng, vừa có sản phẩm giao sai loại hàng.
- **Đề xuất tạm áp dụng:**
  - Trạng thái tổng thể của đơn hàng ưu tiên theo thứ tự: `THIEU` ➔ `HONG` ➔ `LOI` ➔ `DU`.
  - Nếu tất cả các dòng đều nhận đủ 100% đạt chuẩn: `DU`.
=> chốt theo đề xuất ✅
### 5. D14: Hạ giá hàng cận date bán dưới giá vốn (UR-TK-14, UR-BH-08)
- **Vấn đề:** Nguyên tắc chung cấm bán hàng dưới giá vốn. Tuy nhiên với hàng cận date có nguy cơ hết hạn hủy bỏ gây mất trắng vốn, có được bán dưới giá vốn để thu hồi một phần dòng tiền không?
- **Đề xuất tạm áp dụng:**
  - Mặc định hệ thống chặn mọi giao dịch bán dưới giá vốn (`422 DUOI_GIA_VON`).
  - Ngoại lệ duy nhất: Khi áp dụng phương án xử lý hàng cận date (FR-KHO-05), Quản lý phải tích chọn xác nhận tường minh `choPhepDuoiGiaVon = true` và hệ thống ghi nhật ký phê duyệt.
=> chốt theo đề xuất ✅
### 6. D15: Thứ tự áp dụng giảm giá & quy tắc chồng khuyến mãi (Mục 6.8)
- **Vấn đề:** URD chưa quy định thứ tự ưu tiên khi một đơn hàng vừa có khuyến mãi dòng, vừa có combo, giảm theo hóa đơn, giảm giá tay và voucher điểm.
- **Đề xuất tạm áp dụng:**
  1. Tính giá gốc từng dòng: `thanhTienGoc = round(soLuong * giaBan)`.
  2. Khuyến mãi dòng: Mỗi dòng chỉ nhận 1 khuyến mãi dòng tốt nhất (giảm % / giảm tiền / hạ giá cận date).
  3. Áp dụng giá Combo thay thế tổng giá các mặt hàng con.
  4. Giảm giá theo hóa đơn tổng.
  5. Giảm giá tay (trong hạn mức cho phép).
  6. Trừ voucher đổi điểm của khách hàng thân thiết.
  - Không làm giảm giá trị hóa đơn xuống dưới 0 đồng.
=> chốt theo đề xuất ✅
### 7. D16: Giới hạn Voucher đổi điểm trên một hóa đơn (Mục 6.8, UR-KH-06)
- **Vấn đề:** Một hóa đơn được áp dụng tối đa bao nhiêu voucher đổi điểm? Voucher có bị kiểm tra điều kiện "giá bán không dưới giá vốn" không?
- **Đề xuất tạm áp dụng:**
  - Mỗi hóa đơn chỉ áp dụng **tối đa 01 voucher đổi điểm**.
  - Voucher đổi điểm **không bị ràng buộc** bởi quy tắc kiểm tra giá vốn từng dòng hàng (được hạch toán là chi phí chăm sóc khách hàng của siêu thị).
=> chốt theo đề xuất ✅
### 8. D17: Xử lý thu hồi điểm khi khách đổi trả mà số dư điểm không đủ (UR-KH-15)
- **Vấn đề:** Khách mua hàng tích được 50 điểm, sau đó đã dùng hết điểm đổi voucher. Sau đó khách đem hàng cũ đi đổi/trả.
- **Đề xuất tạm áp dụng:**
  - Hệ thống thu hồi tối đa số điểm khách hiện có về mức `0`, không cho phép số dư điểm bị âm.
  - Số điểm chưa thu hồi được sẽ được ghi rõ vào cột `ly_do` của dòng nhật ký `lich_su_diem` để quản lý theo dõi.
=> chốt theo đề xuất ✅
### 9. D18: Phương thức hoàn tiền khi đổi trả hàng (UR-BH-12)
- **Vấn đề:** Khách thanh toán ban đầu bằng mã QR chuyển khoản, khi đổi trả hoàn tiền thì chuyển khoản trả lại hay trả tiền mặt?
- **Đề xuất tạm áp dụng:**
  - Toàn bộ nghiệp vụ hoàn tiền đổi trả tại quầy được thực hiện bằng **tiền mặt chi từ két tiền** của ca làm việc hiện tại (`TIEN_MAT`).
  - Ghi nhận một dòng chi tiền mặt trong ca để đối soát két cuối ca chính xác. Chưa hỗ trợ API chuyển khoản tự động ngược lại cho khách.
=> chốt theo đề xuất ✅
### 10. D19: Đồng bộ hóa đơn Offline khi Ca làm việc trên Server đã kết thúc (UR-NF-04, UR-CA-02)
- **Vấn đề:** POS mất mạng từ trưa bán offline, đến tối mới có mạng đồng bộ lên server. Tuy nhiên ca bán hàng buổi trưa trên server đã được quản lý kết thúc và lập biên bản.
- **Đề xuất tạm áp dụng:**
  - Server vẫn tiếp nhận và xử lý hóa đơn (không từ chối).
  - Hóa đơn được ghi nhận vào ca đang mở hiện tại của máy đó, đồng thời đánh dấu cờ `bo_sung_sau_ket_ca = true` và sinh thông báo đối soát cho quản lý.
=> chốt theo đề xuất ✅
### 11. D20: Nhà cung cấp dịch vụ thông báo ngoài (SMS, Email, Push) (UR-TB-05, Mục 8.4)
- **Vấn đề:** Chưa ký hợp đồng hay chỉ định nhà cung cấp SMS/Email cụ thể.
- **Đề xuất tạm áp dụng:**
  - Xây dựng theo mẫu Hexagonal Port `DichVuThongBao`.
  - Cung cấp sẵn `AdapterMockThongBao` (ghi log console / lưu bảng tạm) cho môi trường dev và test. Khi có nhà cung cấp thật (như Twilio, SendGrid, ZNS, Viettel), chỉ cần thêm adapter mới mà không ảnh hưởng logic lõi.
=> chốt theo đề xuất ✅

### 12. D-Online-01..07: Quy tắc nghiệp vụ Kênh Bán Hàng Online (`frontend/web` & `DonHangOnline`)
- **Chốt trực tiếp với Chủ dự án (27/11/2026):**
  1. **Giữ tồn mềm & Trừ kho FEFO khi Hoàn thành (`D-Online-01`)**: Khi khách đặt đơn online (`CHO_XAC_NHAN`, `DANG_CHUAN_BI`, `DANG_GIAO`), hệ thống khóa giữ chỗ mềm (`tonDangGiuOnline`) trên cả Storefront lẫn quầy POS; chỉ trừ lô vật lý `LoHang` theo FEFO (`SELECT ... FOR UPDATE`) và ghi `BienDongTon` + tạo `HoaDon` khi đơn chuyển sang `HOAN_THANH`. Hủy đơn (`DA_HUY`) nhả ngay lượng giữ chỗ mà không làm bẩn sổ cái `bien_dong_ton`.
  2. **Tách biệt két tiền mặt Ca POS (`D-Online-02`)**: `HoaDon.ca_id` cho phép `NULL` đối với `kenh_ban = 'ONLINE'` (`may_id = 'WEB-ONLINE'`), giúp đơn online hoàn thành 24/7 không phụ thuộc ca thu ngân POS và không làm lệch đối soát mù két tiền mặt tại quầy, nhưng vẫn tổng hợp 100% vào Báo cáo Doanh thu, AOV, Giá vốn & Lãi lỗ P&L.
  3. **Phí vận chuyển theo Cấu hình (`D-Online-03`)**: Đọc từ `CauHinh` (`online.phi_giao_hang = 15000`, miễn phí `0 đ` khi đơn đạt `online.mien_phi_giao_tu = 200000` hoặc chọn `NHAN_TAI_QUAY`), hạch toán minh bạch trên cả `DonHangOnline.phi_giao_hang` và `HoaDon.phi_giao_hang`.
  4. **Đặt hàng không mật khẩu & Tích điểm tự động theo SĐT (`D-Online-04`)**: Khách đặt nhanh bằng Họ tên + SĐT; khi `HOAN_THANH` tự khớp/tạo `KhachHang` theo SĐT chuẩn hóa để cộng điểm `KeyClub` (`LichSuDiem`). Tra cứu đơn bắt buộc khớp đồng thời `maDon + soDienThoai`.
  5. **SePay VietQR Webhook & Xác nhận tay dự phòng (`D-Online-05`)**: Webhook SePay khớp nội dung CK tự động chuyển `DA_THANH_TOAN` và đẩy đơn `CHO_XAC_NHAN → DANG_CHUAN_BI`; Quản trị có nút xác nhận thanh toán thủ công kèm bắt buộc `lyDo`.
  6. **Phân quyền & Quy tắc hủy đơn (`D-Online-06`)**: Mã quyền `@Quyen('don_online.xu_ly')` cấp cho cả `QUAN_LY` và `NHAN_VIEN`. Khách chỉ được tự hủy trên Web khi đơn còn ở `CHO_XAC_NHAN` và chưa thanh toán.
  7. **Đồng bộ thiết kế Google Stitch & Dữ liệu thật (`D-Online-07`)**: Loại bỏ toàn bộ dữ liệu giả lập khỏi mẫu Stitch (ví ảo, bản đồ GPS giả, đánh giá ảo), chạy độc lập `frontend/web` tại cổng `5175`.
=> chốt theo đề xuất ✅

### 13. D-Desktop-01: Đóng gói Ứng dụng Desktop Windows bằng Electron (`apps/desktop`)
- **Chốt trực tiếp với Chủ dự án (03/12/2026):**
  - Chuyển phương án đóng gói Desktop từ Tauri (SRS v0.1) sang **Electron + `electron-builder`** (`apps/desktop`, tên ứng dụng **`KeyMart POS & Quản Trị`**) để đóng gói chung **2 ứng dụng nội bộ `frontend/pos` và `frontend/quan-tri`** thành file **Portable `.exe`** (`KeyMart-POS-QuanTri-Portable-0.1.0.exe`), **tuyệt đối không đóng gói lẫn `frontend/web`**.
  - Khởi động mở sẵn **2 cửa sổ song song** (POS & Cổng Quản Trị), dùng custom protocol `keymart://pos/` và `keymart://quan-tri/` (secure context, proxy `/uploads/...` sang Backend, SPA reload fallback).
  - Cấu hình `API Base URL` linh hoạt qua `config.json` (và cửa sổ *Cấu hình máy chủ Backend* trong Menu Electron) không cần build lại `.exe`; in hóa đơn qua hộp thoại in Windows (`Ctrl+P` / `window.print`).
=> chốt theo đề xuất ✅
