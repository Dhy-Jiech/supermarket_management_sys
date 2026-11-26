import { describe, expect, it } from 'vitest';
import {
  DANH_SACH_ANH_DU_PHONG_DANH_MUC,
  giaiQuyetNguonAnhSanPham,
  laUrlAnhAnToan,
  layAnhDuPhongTheoDanhMuc,
  xacDinhKhoaAnhDuPhongDanhMuc,
} from '../src/hinh-anh/anh-san-pham.js';

describe('Hệ thống ảnh dự phòng theo Danh mục & Helper phân giải ảnh (@sieuthi/shared)', () => {
  it('1. Có đầy đủ 7 bộ ảnh minh họa SVG nội bộ chuẩn tông KeyMart (#084824 & #649C1C)', () => {
    expect(DANH_SACH_ANH_DU_PHONG_DANH_MUC).toHaveLength(7);
    for (const item of DANH_SACH_ANH_DU_PHONG_DANH_MUC) {
      expect(item.duongDanTinh).toMatch(/^\/uploads\/fallbacks\/.+\.svg$/);
      expect(item.dataUri).toMatch(/^data:image\/svg\+xml;utf8,/);
    }
  });

  it('2. Phân loại chính xác tên/mã của cả 6 nhóm hàng siêu thị và nhóm mặc định KeyMart', () => {
    expect(
      xacDinhKhoaAnhDuPhongDanhMuc({ maNhom: 'NH-DOUONG', tenNhom: 'Nước giải khát & Sữa' }),
    ).toBe('DO_UONG_SUA');
    expect(
      xacDinhKhoaAnhDuPhongDanhMuc({ tenNhom: 'Bánh kẹo & Đồ ăn vặt' }),
    ).toBe('BANH_KEO_AN_VAT');
    expect(
      xacDinhKhoaAnhDuPhongDanhMuc({ tenNhom: 'Mì ăn liền & Đồ khô' }),
    ).toBe('MI_DO_KHO');
    expect(
      xacDinhKhoaAnhDuPhongDanhMuc({ tenNhom: 'Gia vị & Dầu ăn' }),
    ).toBe('GIA_VI_DAU_AN');
    expect(
      xacDinhKhoaAnhDuPhongDanhMuc({ tenNhom: 'Rau củ quả & Trái cây' }),
    ).toBe('RAU_CU_TRAI_CAY');
    expect(
      xacDinhKhoaAnhDuPhongDanhMuc({ tenNhom: 'Hóa mỹ phẩm & Gia dụng' }),
    ).toBe('HOA_MY_PHAM_GIA_DUNG');
    expect(
      xacDinhKhoaAnhDuPhongDanhMuc({ tenNhom: 'Văn phòng phẩm tổng hợp' }),
    ).toBe('MAC_DINH_KEYMART');
  });

  it('3. Waterfall 3 lớp chống vỡ ảnh: hinhAnh riêng -> hinhAnhMacDinhNhom -> SVG nội bộ theo Danh mục', () => {
    // Lớp 1: Có hinhAnh hợp lệ -> dùng ảnh riêng
    const kq1 = giaiQuyetNguonAnhSanPham({
      hinhAnh: '/uploads/products/sp-sua-01.webp',
      tenNhom: 'Nước giải khát & Sữa',
    });
    expect(kq1.laAnhDuPhong).toBe(false);
    expect(kq1.src).toBe('/uploads/products/sp-sua-01.webp');

    // Lớp 2: Khi ảnh chính bị lỗi tải (onError -> daLoiAnhChinh = true) -> chuyển sang ảnh đại diện tùy chỉnh của Nhóm hàng
    const kq2 = giaiQuyetNguonAnhSanPham({
      hinhAnh: 'https://broken.example.com/404.jpg',
      hinhAnhMacDinhNhom: '/uploads/categories/dm-douong.png',
      tenNhom: 'Nước giải khát & Sữa',
      daLoiAnhChinh: true,
    });
    expect(kq2.laAnhDuPhong).toBe(true);
    expect(kq2.src).toBe('/uploads/categories/dm-douong.png');

    // Lớp 3: Khi hinhAnh trống (hoặc cả 2 lớp ngoài lỗi) -> luôn trả về SVG Data URI nội bộ đúng Danh mục
    const kq3 = giaiQuyetNguonAnhSanPham({
      hinhAnh: null,
      hinhAnhMacDinhNhom: 'https://broken.example.com/cat-404.png',
      tenNhom: 'Rau củ quả & Trái cây',
      daLoiAnhNhom: true,
    });
    expect(kq3.laAnhDuPhong).toBe(true);
    expect(kq3.khoaDuPhong).toBe('RAU_CU_TRAI_CAY');
    expect(kq3.src).toBe(
      layAnhDuPhongTheoDanhMuc({ tenNhom: 'Rau củ quả & Trái cây' }),
    );
    expect(kq3.src).toMatch(/^data:image\/svg\+xml;utf8,/);
  });

  it('4. Chặn các đường dẫn không an toàn (XSS javascript:, path traversal ..)', () => {
    expect(laUrlAnhAnToan('javascript:alert(1)')).toBe(false);
    expect(laUrlAnhAnToan('/uploads/../etc/passwd')).toBe(false);
    expect(laUrlAnhAnToan('/uploads/products/test.png')).toBe(true);
    expect(laUrlAnhAnToan('https://images.openfoodfacts.org/images/products/123/front.jpg')).toBe(true);
    expect(laUrlAnhAnToan('preset:MI_DO_KHO')).toBe(true);
  });
});

