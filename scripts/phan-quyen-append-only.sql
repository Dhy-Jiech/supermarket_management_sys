-- =============================================================================
-- scripts/phan-quyen-append-only.sql
-- Căn cứ: docs/SRS.md mục 5.2, NFR-08 & AGENTS.md mục 3.3
-- Mục đích: Thu hồi quyền UPDATE, DELETE, TRUNCATE của tài khoản ứng dụng
--           trên 4 bảng sổ cái chỉ ghi thêm (Append-only Ledgers):
--           1. bien_dong_ton
--           2. nhat_ky_he_thong
--           3. lich_su_diem
--           4. cong_no_ncc
-- =============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'sieuthi_app') THEN
    CREATE ROLE sieuthi_app WITH LOGIN PASSWORD 'CHANGE_ME_IN_PRODUCTION';
  END IF;
END
$$;

GRANT CONNECT ON DATABASE sieuthi_mini TO sieuthi_app;
GRANT USAGE ON SCHEMA public TO sieuthi_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO sieuthi_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO sieuthi_app;

-- Thu hồi triệt để UPDATE, DELETE, TRUNCATE trên 4 bảng sổ cái bất biến
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE
  public.bien_dong_ton,
  public.nhat_ky_he_thong,
  public.lich_su_diem,
  public.cong_no_ncc
FROM sieuthi_app;

-- Bổ sung Trigger bảo vệ phòng trường hợp chạy bằng tài khoản chủ sở hữu (postgres) trong môi trường dev
CREATE OR REPLACE FUNCTION public.chan_sua_xoa_so_cai()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Bang so cai % chi cho phep INSERT (Append-only theo SRS 5.2 & NFR-08)', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_append_only_bien_dong_ton ON public.bien_dong_ton;
CREATE TRIGGER trg_append_only_bien_dong_ton
BEFORE UPDATE OR DELETE ON public.bien_dong_ton
FOR EACH ROW EXECUTE FUNCTION public.chan_sua_xoa_so_cai();

DROP TRIGGER IF EXISTS trg_append_only_nhat_ky_he_thong ON public.nhat_ky_he_thong;
CREATE TRIGGER trg_append_only_nhat_ky_he_thong
BEFORE UPDATE OR DELETE ON public.nhat_ky_he_thong
FOR EACH ROW EXECUTE FUNCTION public.chan_sua_xoa_so_cai();

DROP TRIGGER IF EXISTS trg_append_only_lich_su_diem ON public.lich_su_diem;
CREATE TRIGGER trg_append_only_lich_su_diem
BEFORE UPDATE OR DELETE ON public.lich_su_diem
FOR EACH ROW EXECUTE FUNCTION public.chan_sua_xoa_so_cai();

DROP TRIGGER IF EXISTS trg_append_only_cong_no_ncc ON public.cong_no_ncc;
CREATE TRIGGER trg_append_only_cong_no_ncc
BEFORE UPDATE OR DELETE ON public.cong_no_ncc
FOR EACH ROW EXECUTE FUNCTION public.chan_sua_xoa_so_cai();

