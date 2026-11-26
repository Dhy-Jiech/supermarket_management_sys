import { useMemo, useState, type RefObject } from 'react';
import { Barcode, Package, Plus, Search, Tag } from 'lucide-react';
import type { DongGioHang } from '../../models/types';
import {
  danhMucPosRepo,
  type KetQuaTraMaVach,
} from '../../models/repositories/danhMucKhoRepository';
import { dinhDangTienVnd } from '../../models/utils/chuanHoa';
import { STROKE_WIDTH_POS } from './BieuTuongPos';
import { ProductImagePos } from './ProductImagePos';

interface DanhSachHangPosProps {
  oTimRef: RefObject<HTMLInputElement>;
  dongList: DongGioHang[];
  tongSanPhamCache: number;
  onQuetHoacNhapMa: (maVach: string) => {
    thanhCong: boolean;
    daChanNgungBan?: boolean;
    thongDiep?: string;
  };
  onChonSanPham: (kq: KetQuaTraMaVach) => void;
}

/**
 * Vùng trái POS chuẩn Bento Grid:
 * - Thanh tìm kiếm / quét mã vạch thoáng rõ (F1)
 * - Bộ lọc nhanh theo nhóm hàng dạng pill
 * - Lưới thẻ sản phẩm có ảnh thumbnail bo góc, tên đậm, thông tin phụ màu xám, giá bán & trạng thái
 */
export function DanhSachHangPos({
  oTimRef,
  dongList,
  tongSanPhamCache,
  onQuetHoacNhapMa,
  onChonSanPham,
}: DanhSachHangPosProps) {
  const [tuKhoa, setTuKhoa] = useState('');
  const [nhomDangChon, setNhomDangChon] = useState<string>('TAT_CA');

  const dsNhom = useMemo(() => {
    void tongSanPhamCache;
    return danhMucPosRepo.layDanhSachNhomHang();
  }, [tongSanPhamCache]);

  const dsSanPham = useMemo(() => {
    void tongSanPhamCache;
    return danhMucPosRepo.layDanhSachSanPhamHienThi(
      tuKhoa,
      nhomDangChon === 'TAT_CA' ? undefined : nhomDangChon,
      100,
    );
  }, [tuKhoa, nhomDangChon, tongSanPhamCache]);

  const soLuongCoSoTrongGioTheoHang = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of dongList) {
      const slCoSo = d.soLuong * (d.heSoQuyDoi || 1);
      map.set(d.hangHoaId, Number(((map.get(d.hangHoaId) ?? 0) + slCoSo).toFixed(3)));
    }
    return map;
  }, [dongList]);

  const soLuongTrongGioTheoHang = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of dongList) {
      map.set(d.hangHoaId, (map.get(d.hangHoaId) ?? 0) + d.soLuong);
    }
    return map;
  }, [dongList]);

  const xuLyEnter = () => {
    const q = tuKhoa.trim();
    if (!q) return;

    const kqMa = onQuetHoacNhapMa(q);
    if (kqMa.thanhCong || kqMa.daChanNgungBan) {
      setTuKhoa('');
      return;
    }

    if (dsSanPham.length > 0) {
      onChonSanPham(dsSanPham[0]);
      setTuKhoa('');
    }
  };

  return (
    <section className="pos-bento-panel pos-catalog-panel" aria-label="Danh mục sản phẩm chọn nhanh">
      {/* Thanh tìm kiếm / quét mã vạch */}
      <div className="pos-catalog-header">
        <div className="pos-search-row">
          <div className="pos-search-input-box">
            <Search
              size={18}
              strokeWidth={STROKE_WIDTH_POS}
              className="pos-search-leading-icon"
            />
            <input
              ref={oTimRef}
              data-o-quet-ma="true"
              type="text"
              className="pos-search-input"
              placeholder="Quét mã vạch hoặc tìm tên sản phẩm không dấu..."
              aria-label="Quét mã vạch hoặc tìm tên hàng hóa"
              value={tuKhoa}
              onChange={(e) => setTuKhoa(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  xuLyEnter();
                } else if (e.key === 'Escape') {
                  setTuKhoa('');
                }
              }}
            />
            <kbd className="pos-search-kbd">F1</kbd>
          </div>

          <button
            type="button"
            className="pos-btn-pill pos-btn-accent"
            onClick={xuLyEnter}
            aria-label="Thêm hàng từ mã"
          >
            <Barcode size={18} strokeWidth={STROKE_WIDTH_POS} />
            <span>Quét / Thêm</span>
          </button>
        </div>

        {/* Bộ lọc nhanh nhóm hàng dạng pill */}
        {dsNhom.length > 0 && (
          <div className="pos-cat-pills" role="tablist" aria-label="Lọc nhóm hàng">
            <button
              type="button"
              role="tab"
              aria-selected={nhomDangChon === 'TAT_CA'}
              className={`pos-cat-pill ${nhomDangChon === 'TAT_CA' ? 'is-active' : ''}`}
              onClick={() => setNhomDangChon('TAT_CA')}
            >
              Tất cả ({tongSanPhamCache})
            </button>
            {dsNhom.map((nhom) => (
              <button
                key={nhom}
                type="button"
                role="tab"
                aria-selected={nhomDangChon === nhom}
                className={`pos-cat-pill ${nhomDangChon === nhom ? 'is-active' : ''}`}
                onClick={() => setNhomDangChon(nhom)}
              >
                {nhom}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Lưới thẻ sản phẩm Bento */}
      <div className="pos-catalog-grid-wrap">
        {dsSanPham.length === 0 ? (
          <div className="pos-empty-state" role="status">
            <Package size={40} strokeWidth={1.5} />
            <h3>Không tìm thấy sản phẩm phù hợp</h3>
            <p>
              Thử nhập từ khóa khác, quét mã vạch bằng đầu đọc hoặc bấm <strong>Tải lại giá</strong> trong Tác vụ khác.
            </p>
          </div>
        ) : (
          <div className="pos-product-grid">
            {dsSanPham.map((item) => {
              const sp = item.sanPham;
              const dv = item.donVi;
              const daNgungBan =
                sp.trangThai !== 'DANG_BAN' ||
                sp.daXoa ||
                sp.trangThaiNhom === 'NGUNG_BAN';
              const coKm = item.khuyenMaiList.length > 0;
              const slTrongGio = soLuongTrongGioTheoHang.get(sp.id) ?? 0;
              const slCoSoTrongGio = soLuongCoSoTrongGioTheoHang.get(sp.id) ?? 0;
              const coQuanLyTon = sp.loaiHang !== 'DICH_VU' && typeof sp.tonKhaDung === 'number';
              const hetHang = coQuanLyTon && (sp.tonKhaDung ?? 0) <= 0;
              const daChamTranTon =
                coQuanLyTon &&
                !hetHang &&
                slCoSoTrongGio + (dv.heSoQuyDoi || 1) > (sp.tonKhaDung ?? 0);

              return (
                <button
                  key={`${sp.id}-${dv.id}`}
                  type="button"
                  className={`pos-product-card ${daNgungBan || hetHang ? 'is-disabled' : ''} ${slTrongGio > 0 ? 'is-in-cart' : ''}`}
                  style={hetHang ? { opacity: 0.58 } : undefined}
                  onClick={() => {
                    onChonSanPham(item);
                    oTimRef.current?.focus();
                  }}
                >
                  <div className="pos-product-card-top">
                    <ProductImagePos
                      tenSanPham={sp.tenHang}
                      hinhAnh={sp.hinhAnh}
                      hinhAnhMacDinhNhom={sp.hinhAnhMacDinhNhom}
                      maNhom={sp.maNhom}
                      tenNhom={sp.tenNhom}
                      kichThuoc={52}
                      boGoc={12}
                    />

                    <div className="pos-product-badges">
                      {slTrongGio > 0 && (
                        <span className="pos-qty-pill tabular-nums">
                          ×{slTrongGio}
                        </span>
                      )}
                      {coKm && !daNgungBan && !hetHang && (
                        <span className="pos-promo-pill" title="Có khuyến mãi áp dụng">
                          <Tag size={11} strokeWidth={STROKE_WIDTH_POS} />
                          KM
                        </span>
                      )}
                      {daNgungBan ? (
                        <span className="pos-stopped-pill">Ngừng bán</span>
                      ) : hetHang ? (
                        <span className="pos-stopped-pill">Hết hàng</span>
                      ) : null}
                    </div>
                  </div>

                  <div className="pos-product-name" title={sp.tenHang}>
                    {sp.tenHang}
                  </div>
                  <div className="pos-product-sub">
                    {sp.maHang} · {dv.tenDV}
                    {coQuanLyTon ? ` · Tồn: ${sp.tonKhaDung} ${sp.donViCoSo}` : ''}
                  </div>

                  <div className="pos-product-card-foot">
                    <span className="pos-product-price so-tien">
                      {dinhDangTienVnd(dv.giaBan)}
                    </span>
                    <span
                      className="pos-product-add-dot"
                      aria-hidden="true"
                      style={
                        hetHang || daChamTranTon || daNgungBan
                          ? { opacity: 0.35, cursor: 'not-allowed' }
                          : undefined
                      }
                    >
                      <Plus size={14} strokeWidth={2} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
