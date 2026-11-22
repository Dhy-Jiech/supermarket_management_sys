-- Tạo enum NhomThongBao và MucDoNghiemTrong
DO $$ BEGIN
  CREATE TYPE "NhomThongBao" AS ENUM ('TON_KHO', 'DON_HANG', 'MUA_HANG', 'KHUYEN_MAI', 'HE_THONG');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "MucDoNghiemTrong" AS ENUM ('THONG_TIN', 'CANH_BAO', 'KHAN_CAP');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Bổ sung cột phân loại, mức độ nghiêm trọng và tiêu đề cho bảng canh_bao
ALTER TABLE "canh_bao"
  ADD COLUMN IF NOT EXISTS "nhom_thong_bao" "NhomThongBao" NOT NULL DEFAULT 'TON_KHO',
  ADD COLUMN IF NOT EXISTS "muc_do_nghiem_trong" "MucDoNghiemTrong" NOT NULL DEFAULT 'CANH_BAO',
  ADD COLUMN IF NOT EXISTS "tieu_de" VARCHAR(255);

-- Backfill dữ liệu hiện có theo loại & mức độ
UPDATE "canh_bao"
SET
  "nhom_thong_bao" = CASE
    WHEN "loai" IN ('CAN_DATE', 'HET_HAN', 'TON_THAP', 'TON_AM') THEN
      CASE WHEN "noi_dung" ILIKE '%SAO LƯU%' OR "noi_dung" ILIKE '%CSDL%' THEN 'HE_THONG'::"NhomThongBao" ELSE 'TON_KHO'::"NhomThongBao" END
    WHEN "loai" = 'GIA_NHAP' THEN 'MUA_HANG'::"NhomThongBao"
    WHEN "loai" IN ('GIAM_TAY', 'GIAO_DICH_KHONG_KHOP', 'BO_SUNG_SAU_KET_CA', 'LECH_DIEM') THEN 'DON_HANG'::"NhomThongBao"
    ELSE 'HE_THONG'::"NhomThongBao"
  END,
  "muc_do_nghiem_trong" = CASE
    WHEN "loai" IN ('HET_HAN', 'TON_AM') OR "muc_do" >= 3 THEN 'KHAN_CAP'::"MucDoNghiemTrong"
    WHEN "loai" = 'CAN_DATE' AND "muc_do" >= 2 THEN 'KHAN_CAP'::"MucDoNghiemTrong"
    WHEN "loai" = 'GIAM_TAY' AND "muc_do" <= 1 THEN 'THONG_TIN'::"MucDoNghiemTrong"
    ELSE 'CANH_BAO'::"MucDoNghiemTrong"
  END;

CREATE INDEX IF NOT EXISTS "canh_bao_chi_nhanh_id_nhom_thong_bao_da_xem_idx"
  ON "canh_bao"("chi_nhanh_id", "nhom_thong_bao", "da_xem");

