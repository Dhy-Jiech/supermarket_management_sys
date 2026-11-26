/**
 * @file anh-san-pham.ts
 * @description Hệ thống ảnh sản phẩm 3 lớp dùng chung cho Quản trị, POS (kể cả Offline) & Website KeyMart:
 * 1. Ảnh riêng của sản phẩm (`hinhAnh`: `/uploads/products/...` hoặc `https://...`)
 * 2. Ảnh đại diện tùy chỉnh của Danh mục (`hinhAnhMacDinh`)
 * 3. Bộ 7 ảnh minh họa SVG nội bộ chuẩn tông KeyMart (#084824 / #0D3B2E & #649C1C) — không bao giờ lỗi link chết.
 */

export type KhoaAnhDuPhongDanhMuc =
  | 'DO_UONG_SUA'
  | 'BANH_KEO_AN_VAT'
  | 'MI_DO_KHO'
  | 'GIA_VI_DAU_AN'
  | 'RAU_CU_TRAI_CAY'
  | 'HOA_MY_PHAM_GIA_DUNG'
  | 'MAC_DINH_KEYMART';

export interface ThongTinAnhDuPhongDanhMuc {
  khoa: KhoaAnhDuPhongDanhMuc;
  tenHienThi: string;
  tenFileSvg: string;
  duongDanTinh: string;
  dataUri: string;
}

function taoDataUriSvg(svg: string): string {
  const gon = svg
    .replace(/\r?\n\s*/g, ' ')
    .replace(/>\s+</g, '><')
    .trim();
  return `data:image/svg+xml;utf8,${encodeURIComponent(gon)}`;
}

const SVG_THEO_KHOA: Record<KhoaAnhDuPhongDanhMuc, { ten: string; file: string; svg: string }> = {
  DO_UONG_SUA: {
    ten: 'Nước giải khát & Sữa',
    file: 'do-uong-sua.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <rect width="120" height="120" rx="24" fill="#ECFDF3"/>
      <circle cx="94" cy="26" r="22" fill="#D1FAE5"/>
      <circle cx="24" cy="96" r="18" fill="#DCFCE7"/>
      <path d="M34 42L42 30H62L70 42V90C70 93.3 67.3 96 64 96H40C36.7 96 34 93.3 34 90V42Z" fill="#FFFFFF" stroke="#084824" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M42 30V24H62V30" stroke="#084824" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M34 44H70" stroke="#084824" stroke-width="3"/>
      <rect x="41" y="54" width="22" height="24" rx="5" fill="#649C1C" fill-opacity="0.2" stroke="#649C1C" stroke-width="2.5"/>
      <path d="M52 60C52 60 47 66 47 69C47 71.8 49.2 74 52 74C54.8 74 57 71.8 57 69C57 66 52 60 52 60Z" fill="#084824"/>
      <rect x="74" y="50" width="20" height="46" rx="8" fill="#649C1C" stroke="#084824" stroke-width="3.5"/>
      <path d="M79 50V43H89V50" fill="#FFFFFF" stroke="#084824" stroke-width="3" stroke-linejoin="round"/>
      <path d="M74 66H94" stroke="#FFFFFF" stroke-width="2.5"/>
    </svg>`,
  },
  BANH_KEO_AN_VAT: {
    ten: 'Bánh kẹo & Đồ ăn vặt',
    file: 'banh-keo-an-vat.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <rect width="120" height="120" rx="24" fill="#F2FCE8"/>
      <circle cx="92" cy="28" r="20" fill="#DCFCE7"/>
      <rect x="28" y="30" width="44" height="62" rx="8" fill="#FFFFFF" stroke="#084824" stroke-width="3.5"/>
      <path d="M28 36L34 30L40 36L46 30L52 36L58 30L64 36L72 30" stroke="#649C1C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="36" y="48" width="28" height="22" rx="6" fill="#649C1C" fill-opacity="0.22" stroke="#649C1C" stroke-width="2.5"/>
      <circle cx="78" cy="74" r="20" fill="#FFFFFF" stroke="#084824" stroke-width="3.5"/>
      <circle cx="72" cy="68" r="2.8" fill="#084824"/>
      <circle cx="84" cy="67" r="2.5" fill="#649C1C"/>
      <circle cx="79" cy="77" r="3" fill="#084824"/>
      <circle cx="71" cy="81" r="2.3" fill="#649C1C"/>
      <circle cx="86" cy="80" r="2.5" fill="#084824"/>
    </svg>`,
  },
  MI_DO_KHO: {
    ten: 'Mì ăn liền & Đồ khô',
    file: 'mi-do-kho.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <rect width="120" height="120" rx="24" fill="#ECFDF3"/>
      <circle cx="28" cy="28" r="18" fill="#D1FAE5"/>
      <path d="M24 62H96C94 82 80 94 60 94C40 94 26 82 24 62Z" fill="#FFFFFF" stroke="#084824" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M44 94H76" stroke="#084824" stroke-width="4" stroke-linecap="round"/>
      <path d="M32 56C38 50 44 50 50 56C56 62 62 62 68 56C74 50 80 50 86 56" stroke="#649C1C" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M36 48C42 42 48 42 54 48C60 54 66 54 72 48" stroke="#649C1C" stroke-width="3" stroke-linecap="round"/>
      <path d="M48 34L94 24" stroke="#084824" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M52 42L96 34" stroke="#084824" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M24 72H96" stroke="#649C1C" stroke-width="3"/>
    </svg>`,
  },
  GIA_VI_DAU_AN: {
    ten: 'Gia vị & Dầu ăn',
    file: 'gia-vi-dau-an.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <rect width="120" height="120" rx="24" fill="#F2FCE8"/>
      <circle cx="94" cy="90" r="20" fill="#D1FAE5"/>
      <path d="M42 44L47 32H59L64 44L68 54V90C68 93.3 65.3 96 62 96H44C40.7 96 38 93.3 38 90V54L42 44Z" fill="#FFFFFF" stroke="#084824" stroke-width="3.5" stroke-linejoin="round"/>
      <rect x="47" y="24" width="12" height="8" rx="3" fill="#649C1C" stroke="#084824" stroke-width="3"/>
      <rect x="43" y="60" width="20" height="22" rx="5" fill="#649C1C" fill-opacity="0.22" stroke="#649C1C" stroke-width="2.5"/>
      <path d="M53 65C53 65 48.5 70.5 48.5 73.5C48.5 76 50.5 78 53 78C55.5 78 57.5 76 57.5 73.5C57.5 70.5 53 65 53 65Z" fill="#649C1C"/>
      <rect x="74" y="56" width="20" height="40" rx="6" fill="#FFFFFF" stroke="#084824" stroke-width="3.5"/>
      <path d="M77 56V49H91V56" fill="#084824"/>
      <circle cx="81" cy="52" r="1.3" fill="#FFFFFF"/>
      <circle cx="87" cy="52" r="1.3" fill="#FFFFFF"/>
      <path d="M78 72H90" stroke="#649C1C" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
  },
  RAU_CU_TRAI_CAY: {
    ten: 'Rau củ quả & Trái cây',
    file: 'rau-cu-trai-cay.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <rect width="120" height="120" rx="24" fill="#ECFDF3"/>
      <circle cx="28" cy="30" r="20" fill="#DCFCE7"/>
      <path d="M52 46C41 46 32 55 32 68C32 83 42 95 53 95C57 95 59 93 62 93C65 93 67 95 71 95C82 95 92 83 92 68C92 55 83 46 72 46C67 46 64 48 62 48C60 48 57 46 52 46Z" fill="#FFFFFF" stroke="#084824" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M62 47C62 39 66 33 72 30" stroke="#084824" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M61 42C53 41 48 35 49 28C56 28 62 33 61 42Z" fill="#649C1C" stroke="#084824" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M44 64C44 58 48 54 53 53" stroke="#649C1C" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
  },
  HOA_MY_PHAM_GIA_DUNG: {
    ten: 'Hóa mỹ phẩm & Gia dụng',
    file: 'hoa-my-pham-gia-dung.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <rect width="120" height="120" rx="24" fill="#F0FDF4"/>
      <rect x="38" y="44" width="38" height="52" rx="12" fill="#FFFFFF" stroke="#084824" stroke-width="3.5"/>
      <rect x="50" y="34" width="14" height="10" rx="3" fill="#649C1C" stroke="#084824" stroke-width="3"/>
      <path d="M57 34V26H72" stroke="#084824" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="57" cy="70" r="10" fill="#649C1C" fill-opacity="0.22" stroke="#649C1C" stroke-width="2.5"/>
      <circle cx="88" cy="44" r="7" fill="#FFFFFF" stroke="#649C1C" stroke-width="2.8"/>
      <circle cx="92" cy="62" r="4.5" fill="#FFFFFF" stroke="#084824" stroke-width="2.5"/>
      <path d="M28 34L30.5 39.5L36 42L30.5 44.5L28 50L25.5 44.5L20 42L25.5 39.5L28 34Z" fill="#649C1C"/>
    </svg>`,
  },
  MAC_DINH_KEYMART: {
    ten: 'Sản phẩm KeyMart',
    file: 'mac-dinh-keymart.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <rect width="120" height="120" rx="24" fill="#ECFDF3"/>
      <circle cx="94" cy="26" r="20" fill="#D1FAE5"/>
      <path d="M28 52H92L84 90C83.3 93.5 80.2 96 76.6 96H43.4C39.8 96 36.7 93.5 36 90L28 52Z" fill="#FFFFFF" stroke="#084824" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M44 52L52 32" stroke="#084824" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M76 52L68 32" stroke="#084824" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M24 52H96" stroke="#649C1C" stroke-width="4" stroke-linecap="round"/>
      <circle cx="55" cy="73" r="6" stroke="#649C1C" stroke-width="3"/>
      <path d="M61 73H72M68 73V78" stroke="#649C1C" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
  },
};

export const DANH_SACH_ANH_DU_PHONG_DANH_MUC: ThongTinAnhDuPhongDanhMuc[] = (
  Object.keys(SVG_THEO_KHOA) as KhoaAnhDuPhongDanhMuc[]
).map((khoa) => {
  const item = SVG_THEO_KHOA[khoa];
  return {
    khoa,
    tenHienThi: item.ten,
    tenFileSvg: item.file,
    duongDanTinh: `/uploads/fallbacks/${item.file}`,
    dataUri: taoDataUriSvg(item.svg),
  };
});

export function layNoiDungSvgAnhDuPhong(khoa: KhoaAnhDuPhongDanhMuc): {
  tenFileSvg: string;
  noiDungSvg: string;
} {
  const item = SVG_THEO_KHOA[khoa] || SVG_THEO_KHOA.MAC_DINH_KEYMART;
  return {
    tenFileSvg: item.file,
    noiDungSvg: item.svg,
  };
}

export function layAnhMinhHoaDanhMucDataUri(khoa: KhoaAnhDuPhongDanhMuc): string {
  const found = DANH_SACH_ANH_DU_PHONG_DANH_MUC.find((x) => x.khoa === khoa);
  return (
    found?.dataUri ??
    DANH_SACH_ANH_DU_PHONG_DANH_MUC[DANH_SACH_ANH_DU_PHONG_DANH_MUC.length - 1].dataUri
  );
}

function chuanHoaChuoiKhongDau(str?: string | null): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

/**
 * Kiểm tra URL ảnh hợp lệ & an toàn (chặn javascript:, vbscript:, v.v.).
 * Cho phép: `/uploads/...`, `https://...`, `http://...`, `preset:...`, `data:image/...`
 */
export function laUrlAnhAnToan(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (trimmed.startsWith('preset:')) {
    const key = trimmed.slice('preset:'.length) as KhoaAnhDuPhongDanhMuc;
    return key in SVG_THEO_KHOA;
  }
  if (trimmed.startsWith('/uploads/')) {
    return !trimmed.includes('..') && !trimmed.includes('\\');
  }
  if (/^https?:\/\/[^\s]+$/i.test(trimmed)) {
    return true;
  }
  if (/^data:image\/(svg\+xml|png|jpe?g|webp);/i.test(trimmed)) {
    return true;
  }
  return false;
}

/**
 * Phân loại thông minh mã/tên danh mục về đúng 1 trong 7 bộ ảnh minh họa chuẩn KeyMart.
 */
export function xacDinhKhoaAnhDuPhongDanhMuc(thongTin?: {
  maNhom?: string | null;
  tenNhom?: string | null;
}): KhoaAnhDuPhongDanhMuc {
  const ma = chuanHoaChuoiKhongDau(thongTin?.maNhom);
  const ten = chuanHoaChuoiKhongDau(thongTin?.tenNhom);
  const gop = `${ma} ${ten}`.trim();
  if (!gop) return 'MAC_DINH_KEYMART';

  // 1. Nước giải khát & Sữa
  if (
    gop.includes('douong') ||
    gop.includes('do uong') ||
    gop.includes('giai khat') ||
    gop.includes('nuoc ngot') ||
    gop.includes('nuoc suoi') ||
    gop.includes('nuoc khoang') ||
    /\bsua\b/.test(gop) ||
    /\bbia\b/.test(gop) ||
    /\btra\b/.test(gop) ||
    gop.includes('ca phe')
  ) {
    return 'DO_UONG_SUA';
  }

  // 2. Bánh kẹo & Đồ ăn vặt
  if (
    gop.includes('banhkeo') ||
    gop.includes('banh') ||
    gop.includes('keo') ||
    gop.includes('snack') ||
    gop.includes('an vat') ||
    gop.includes('socola') ||
    gop.includes('mut') ||
    gop.includes('hat dinh duong')
  ) {
    return 'BANH_KEO_AN_VAT';
  }

  // 3. Mì ăn liền & Đồ khô
  if (
    gop.includes('mianlien') ||
    gop.includes('an lien') ||
    /\bmi\b/.test(gop) ||
    gop.includes('mien') ||
    /\bpho\b/.test(gop) ||
    gop.includes('chao') ||
    gop.includes('bun kho') ||
    gop.includes('do kho') ||
    /\bgao\b/.test(gop) ||
    gop.includes('ngu coc') ||
    gop.includes('do hop')
  ) {
    return 'MI_DO_KHO';
  }

  // 4. Gia vị & Dầu ăn
  if (
    gop.includes('giavi') ||
    gop.includes('gia vi') ||
    gop.includes('dau an') ||
    gop.includes('nuoc mam') ||
    gop.includes('nuoc tuong') ||
    gop.includes('tuong ot') ||
    gop.includes('hat nem') ||
    gop.includes('bot ngot') ||
    /\bmuoi\b/.test(gop) ||
    /\bduong\b/.test(gop)
  ) {
    return 'GIA_VI_DAU_AN';
  }

  // 5. Rau củ quả & Trái cây
  if (
    gop.includes('raucu') ||
    /\brau\b/.test(gop) ||
    gop.includes('cu qua') ||
    gop.includes('trai cay') ||
    gop.includes('hoa qua') ||
    gop.includes('tuoi song') ||
    gop.includes('thit') ||
    gop.includes('hai san')
  ) {
    return 'RAU_CU_TRAI_CAY';
  }

  // 6. Hóa mỹ phẩm & Gia dụng
  if (
    gop.includes('hoamypham') ||
    gop.includes('hoa my pham') ||
    gop.includes('my pham') ||
    gop.includes('gia dung') ||
    gop.includes('rua chen') ||
    gop.includes('bot giat') ||
    gop.includes('nuoc giat') ||
    gop.includes('dau goi') ||
    gop.includes('sua tam') ||
    gop.includes('khan giay') ||
    gop.includes('ve sinh') ||
    gop.includes('cham soc ca nhan')
  ) {
    return 'HOA_MY_PHAM_GIA_DUNG';
  }

  return 'MAC_DINH_KEYMART';
}

/**
 * Chuyển đổi đường dẫn preset (`preset:DO_UONG_SUA` hoặc `/uploads/fallbacks/do-uong-sua.svg`)
 * sang Data URI nội bộ để hiển thị tức thì kể cả khi POS ngoại tuyến.
 */
export function chuanHoaUrlAnhHienThi(url?: string | null): string | null {
  if (!laUrlAnhAnToan(url)) return null;
  const trimmed = url!.trim();
  if (trimmed.startsWith('preset:')) {
    const key = trimmed.slice('preset:'.length) as KhoaAnhDuPhongDanhMuc;
    return layAnhMinhHoaDanhMucDataUri(key);
  }
  const presetTheoPath = DANH_SACH_ANH_DU_PHONG_DANH_MUC.find(
    (p) => p.duongDanTinh === trimmed,
  );
  if (presetTheoPath) {
    return presetTheoPath.dataUri;
  }
  return trimmed;
}

/**
 * Trả về ảnh dự phòng theo Danh mục (ưu tiên `hinhAnhMacDinh` của nhóm hàng nếu hợp lệ,
 * ngược lại tự khớp thông minh về 1 trong 7 ảnh SVG chuẩn KeyMart).
 */
export function layAnhDuPhongTheoDanhMuc(thongTin?: {
  hinhAnhMacDinh?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
  boQuaAnhTuyChinhNhom?: boolean;
}): string {
  if (!thongTin?.boQuaAnhTuyChinhNhom) {
    const tuyChinh = chuanHoaUrlAnhHienThi(thongTin?.hinhAnhMacDinh);
    if (tuyChinh) return tuyChinh;
  }
  const khoa = xacDinhKhoaAnhDuPhongDanhMuc({
    maNhom: thongTin?.maNhom,
    tenNhom: thongTin?.tenNhom,
  });
  return layAnhMinhHoaDanhMucDataUri(khoa);
}

/**
 * Giải quyết nguồn ảnh sản phẩm theo chuỗi ưu tiên 3 lớp chống vỡ ảnh tuyệt đối:
 * 1. `hinhAnh` riêng của sản phẩm (nếu có & chưa gặp lỗi tải `daLoiAnhChinh`)
 * 2. `hinhAnhMacDinhNhom` tùy chỉnh của danh mục (nếu có & chưa gặp lỗi tải `daLoiAnhNhom`)
 * 3. Ảnh minh họa SVG nội bộ theo Danh mục (luôn thành công 100% kể cả Offline)
 */
export function giaiQuyetNguonAnhSanPham(thamSo: {
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
  daLoiAnhChinh?: boolean;
  daLoiAnhNhom?: boolean;
}): {
  src: string;
  laAnhDuPhong: boolean;
  khoaDuPhong: KhoaAnhDuPhongDanhMuc;
} {
  const khoaDuPhong = xacDinhKhoaAnhDuPhongDanhMuc({
    maNhom: thamSo.maNhom,
    tenNhom: thamSo.tenNhom,
  });

  if (!thamSo.daLoiAnhChinh) {
    const anhChinh = chuanHoaUrlAnhHienThi(thamSo.hinhAnh);
    if (anhChinh) {
      return {
        src: anhChinh,
        laAnhDuPhong: false,
        khoaDuPhong,
      };
    }
  }

  const anhDuPhong = layAnhDuPhongTheoDanhMuc({
    hinhAnhMacDinh: thamSo.hinhAnhMacDinhNhom,
    maNhom: thamSo.maNhom,
    tenNhom: thamSo.tenNhom,
    boQuaAnhTuyChinhNhom: Boolean(thamSo.daLoiAnhNhom),
  });

  return {
    src: anhDuPhong,
    laAnhDuPhong: true,
    khoaDuPhong,
  };
}

