-- Bổ sung ngày muốn nhận cho đơn hàng Online (YYYY-MM-DD theo UTC+7, tương thích ngược đơn cũ)
ALTER TABLE "don_hang_online" ADD COLUMN IF NOT EXISTS "ngay_muon_nhan" VARCHAR(10);

