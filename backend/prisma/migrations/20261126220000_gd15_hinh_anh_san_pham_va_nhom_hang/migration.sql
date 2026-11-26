-- Bổ sung trường lưu đường dẫn ảnh sản phẩm (HangHoa.hinh_anh) & ảnh mặc định danh mục (NhomHang.hinh_anh_mac_dinh)
ALTER TABLE "nhom_hang" ADD COLUMN IF NOT EXISTS "hinh_anh_mac_dinh" TEXT;
ALTER TABLE "hang_hoa" ADD COLUMN IF NOT EXISTS "hinh_anh" TEXT;

