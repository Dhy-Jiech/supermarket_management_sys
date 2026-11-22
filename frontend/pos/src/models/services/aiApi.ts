import type {
  CheDoPhanHoiAi,
  KetQuaKiemThuPos,
  NhomHangKiemThu,
  ThongTinTrangThaiAi,
} from '../types';
import { goiApi } from './apiClient';

/**
 * Sinh kết quả giả lập ngoại quan khi AI Service chưa bật hoặc máy POS đang ngoại tuyến.
 * Đảm bảo tính toán chính xác theo đúng công thức trọng số và ngưỡng đạt của từng nhóm hàng.
 */
export function sinhKetQuaMockKiemThu(
  nhomHang: NhomHangKiemThu,
  epKetQua?: 'DAT' | 'LOI',
): KetQuaKiemThuPos {
  const laDat = epKetQua ? epKetQua === 'DAT' : Math.random() > 0.25;

  if (nhomHang === 'THUC_PHAM') {
    const baoBi = laDat ? 0.92 : 0.68;
    const maVach = laDat ? 0.95 : 0.65;
    const hanDung = laDat ? 0.88 : 0.6;
    const diemTong = Number((0.4 * baoBi + 0.35 * maVach + 0.25 * hanDung).toFixed(3));
    const ketLuan = diemTong >= 0.85 && baoBi >= 0.8 ? 'DAT' : 'LOI';

    return {
      nhomHang,
      diemTongHop: diemTong,
      nguongDat: 0.85,
      ketLuan,
      lyDoLoi:
        ketLuan === 'LOI'
          ? ['Bao bì có dấu hiệu móp méo / rách mép', 'Mã vạch mờ khó nhận diện']
          : [],
      nhanDien: {
        tenSanPhanGoiY: 'Sữa tươi tiệt trùng Vinamilk 1L',
        maHangGoiY: 'SUA001',
        maVachPhatHien: '8934673100112',
        doTinCayNhanDien: 0.94,
      },
      tieuChi: [
        {
          maTieuChi: 'bao_bi',
          tenTieuChi: 'Độ nguyên vẹn bao bì',
          trongSo: 0.4,
          diemSo: baoBi,
          nguongToiThieu: 0.8,
          datYeuCau: baoBi >= 0.8,
        },
        {
          maTieuChi: 'ma_vach',
          tenTieuChi: 'Mã vạch & Đối soát danh mục',
          trongSo: 0.35,
          diemSo: maVach,
          nguongToiThieu: 0.7,
          datYeuCau: maVach >= 0.7,
        },
        {
          maTieuChi: 'han_dung',
          tenTieuChi: 'Độ sắc nét NSX/HSD',
          trongSo: 0.25,
          diemSo: hanDung,
          nguongToiThieu: 0.7,
          datYeuCau: hanDung >= 0.7,
        },
      ],
      nguonKetQua: 'GIA_LAP_MOCK',
      thoiGianXuLyMs: 120,
    };
  }

  if (nhomHang === 'GIA_DUNG') {
    const hinhDang = laDat ? 0.89 : 0.71;
    const nhanMac = laDat ? 0.91 : 0.64;
    const beMat = laDat ? 0.86 : 0.68;
    const diemTong = Number((0.5 * hinhDang + 0.35 * nhanMac + 0.15 * beMat).toFixed(3));
    const ketLuan = diemTong >= 0.8 && hinhDang >= 0.75 ? 'DAT' : 'LOI';

    return {
      nhomHang,
      diemTongHop: diemTong,
      nguongDat: 0.8,
      ketLuan,
      lyDoLoi:
        ketLuan === 'LOI'
          ? ['Sai lệch hình khối chuẩn (nguy cơ móp nắp)', 'Tem nhãn trầy xước']
          : [],
      nhanDien: {
        tenSanPhanGoiY: 'Nước rửa chén Sunlight Chanh 750g',
        maHangGoiY: 'GD002',
        maVachPhatHien: '8934868112001',
        doTinCayNhanDien: 0.91,
      },
      tieuChi: [
        {
          maTieuChi: 'hinh_dang',
          tenTieuChi: 'Đường nét & Hình dáng chuẩn',
          trongSo: 0.5,
          diemSo: hinhDang,
          nguongToiThieu: 0.75,
          datYeuCau: hinhDang >= 0.75,
        },
        {
          maTieuChi: 'nhan_mac',
          tenTieuChi: 'Nhãn mác & Tem tiếng Việt',
          trongSo: 0.35,
          diemSo: nhanMac,
          nguongToiThieu: 0.7,
          datYeuCau: nhanMac >= 0.7,
        },
        {
          maTieuChi: 'be_mat',
          tenTieuChi: 'Độ nhẵn bóng & Không nứt vỡ',
          trongSo: 0.15,
          diemSo: beMat,
          nguongToiThieu: 0.7,
          datYeuCau: beMat >= 0.7,
        },
      ],
      nguonKetQua: 'GIA_LAP_MOCK',
      thoiGianXuLyMs: 110,
    };
  }

  // RAU_CU
  const tuoiMoi = laDat ? 0.93 : 0.62;
  const chungLoai = laDat ? 0.9 : 0.72;
  const khongKhuyetTat = laDat ? 0.87 : 0.55;
  const diemTong = Number(
    (0.45 * tuoiMoi + 0.35 * chungLoai + 0.2 * khongKhuyetTat).toFixed(3),
  );
  const ketLuan = diemTong >= 0.75 && tuoiMoi >= 0.7 ? 'DAT' : 'LOI';

  return {
    nhomHang,
    diemTongHop: diemTong,
    nguongDat: 0.75,
    ketLuan,
    lyDoLoi:
      ketLuan === 'LOI'
        ? ['Phát hiện đốm thâm dập trên vỏ', 'Sắc tố màu ngả vàng / héo úa']
        : [],
    nhanDien: {
      tenSanPhanGoiY: 'Táo Envy New Zealand (Hàng cân ký)',
      maHangGoiY: 'TAO001',
      maVachPhatHien: '8930000000222',
      doTinCayNhanDien: 0.92,
    },
    tieuChi: [
      {
        maTieuChi: 'tuoi_moi',
        tenTieuChi: 'Độ tươi mới & Màu sắc tươi sáng',
        trongSo: 0.45,
        diemSo: tuoiMoi,
        nguongToiThieu: 0.7,
        datYeuCau: tuoiMoi >= 0.7,
      },
      {
        maTieuChi: 'chung_loai',
        tenTieuChi: 'Độ đồng đều & Định danh chủng loại',
        trongSo: 0.35,
        diemSo: chungLoai,
        nguongToiThieu: 0.7,
        datYeuCau: chungLoai >= 0.7,
      },
      {
        maTieuChi: 'khong_khuyet_tat',
        tenTieuChi: 'Không dập nát / nấm mốc',
        trongSo: 0.2,
        diemSo: khongKhuyetTat,
        nguongToiThieu: 0.75,
        datYeuCau: khongKhuyetTat >= 0.75,
      },
    ],
    nguonKetQua: 'GIA_LAP_MOCK',
    thoiGianXuLyMs: 135,
  };
}

/**
 * Lấy trạng thái preload / warmup của tiến trình AI Camera từ Backend.
 */
export async function layTrangThaiDichVuAi(): Promise<ThongTinTrangThaiAi> {
  return goiApi<ThongTinTrangThaiAi>('/ai/trang-thai', {
    method: 'GET',
    congKhai: true,
    timeoutMs: 3500,
  });
}

/**
 * Gửi frame ảnh kiểm thử ngoại quan tới backend AI proxy (/api/v1/ai/kiem-thu -> FastAPI /api/inspect),
 * tự động kích hoạt Mock Inspection Engine nội bộ khi ngoại tuyến hoặc AI service chưa sẵn sàng.
 */
export async function kiemThuNhanDienAi(
  nhomHang: NhomHangKiemThu,
  anhBase64: string,
  maHang?: string,
  epKetQua?: 'DAT' | 'LOI',
  nguongTuyChinh?: number,
): Promise<KetQuaKiemThuPos> {
  // Nếu người dùng đang ép kết quả trong chế độ kiểm thử thủ công, ưu tiên sinh mock theo ý muốn
  if (epKetQua) {
    return sinhKetQuaMockKiemThu(nhomHang, epKetQua);
  }

  try {
    const ketQua = await goiApi<KetQuaKiemThuPos>('/ai/kiem-thu', {
      method: 'POST',
      timeoutMs: 10000,
      body: {
        nhomHang,
        anhBase64,
        maHang,
        kemAnhKhoanhVung: true,
        ...(nguongTuyChinh !== undefined ? { nguongTuyChinh } : {}),
      },
    });

    if (ketQua && ketQua.ketLuan && Array.isArray(ketQua.tieuChi)) {
      return ketQua;
    }
    return sinhKetQuaMockKiemThu(nhomHang);
  } catch {
    // Khi AI proxy hoặc AI_URL không phản hồi, tự động fallback sang client mock engine
    return sinhKetQuaMockKiemThu(nhomHang);
  }
}

/**
 * Gửi phản hồi Active Learning (Thưởng / Phạt) cho lần kiểm thử gần nhất trên AI server.
 */
export async function guiPhanHoiKiemThuAi(
  cheDo: CheDoPhanHoiAi,
  maLopLoi?: number,
): Promise<{ thanhCong: boolean; thongDiep: string; duLieu?: unknown }> {
  try {
    return await goiApi<{ thanhCong: boolean; thongDiep: string; duLieu?: unknown }>(
      '/ai/phan-hoi',
      {
        method: 'POST',
        timeoutMs: 8000,
        body: {
          cheDo,
          ...(maLopLoi !== undefined ? { maLopLoi } : {}),
        },
      },
    );
  } catch (err) {
    return {
      thanhCong: false,
      thongDiep:
        err instanceof Error
          ? err.message
          : 'Không thể gửi phản hồi tới dịch vụ AI.',
    };
  }
}

