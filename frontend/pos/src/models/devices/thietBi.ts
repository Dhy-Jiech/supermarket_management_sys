import type { DuLieuInHoaDon } from '../types';
import { dinhDangGioVn, dinhDangTienVnd } from '../utils/chuanHoa';

/**
 * Interface chuẩn cho thiết bị ngoại vi theo SRS Mục 4.6
 * Cho phép chạy Mock trên trình duyệt hoặc gắn Tauri Rust Bridge khi đóng gói Windows.
 */
export interface IMayIn {
  inHoaDon(duLieu: DuLieuInHoaDon): Promise<{ thanhCong: boolean; thongBao?: string }>;
}

export interface IKetTien {
  moKet(): Promise<void>;
}

export interface ICan {
  docKhoiLuongOnDinh(): Promise<number>;
}

export interface ThongTinManHinhKhach {
  tenDon: string;
  dongHang: Array<{ tenHang: string; soLuong: number; thanhTien: number }>;
  tongCong: number;
  qrUrl?: string | null;
  trangThai: 'DANG_BAN' | 'CHO_THANH_TOAN_QR' | 'DA_THANH_TOAN';
}

export interface IManHinhKhach {
  capNhat(thongTin: ThongTinManHinhKhach): Promise<void>;
}

/**
 * Chuyển dữ liệu hóa đơn thành văn bản K80 / ESC-POS để in hoặc xem trước
 */
export function taoNoiDungInK80(duLieu: DuLieuInHoaDon): string {
  const dong: string[] = [];
  dong.push('================================');
  dong.push('      SIEU THI MINI BINH AN     ');
  if (duLieu.banInLai) {
    dong.push('         *** BAN IN LAI ***     ');
  }
  if (duLieu.laOffline) {
    dong.push('    (Hoa don ban ngoai tuyen)   ');
  }
  dong.push(`Ma HD: ${duLieu.maHd}`);
  dong.push(`Thoi gian: ${dinhDangGioVn(duLieu.thoiGian)}`);
  dong.push(`Thu ngan: ${duLieu.tenNhanVien}`);
  if (duLieu.tenKhachHang) {
    dong.push(`Khach hang: ${duLieu.tenKhachHang}`);
  }
  dong.push('--------------------------------');
  for (const item of duLieu.dongHang) {
    dong.push(`${item.tenHang}`);
    dong.push(
      `  ${item.soLuong} ${item.tenDonVi} x ${dinhDangTienVnd(item.donGia)} = ${dinhDangTienVnd(item.thanhTien)}`,
    );
  }
  dong.push('--------------------------------');
  dong.push(`Tong tien hang: ${dinhDangTienVnd(duLieu.tongTienHang)}`);
  if (duLieu.tienGiam > 0) {
    dong.push(`Giam gia:      -${dinhDangTienVnd(duLieu.tienGiam)}`);
  }
  if (duLieu.tienGiamVoucher > 0) {
    dong.push(`Voucher diem:  -${dinhDangTienVnd(duLieu.tienGiamVoucher)}`);
  }
  dong.push(`THANH TOAN:     ${dinhDangTienVnd(duLieu.soTienPhaiTra)}`);
  for (const tt of duLieu.thanhToan) {
    const nhan = tt.phuongThuc === 'TIEN_MAT' ? 'Tien mat' : 'Chuyen khoan QR';
    dong.push(`  - ${nhan}: ${dinhDangTienVnd(tt.soTien)}`);
    if (tt.tienThoiLai && tt.tienThoiLai > 0) {
      dong.push(`  - Tien thoi: ${dinhDangTienVnd(tt.tienThoiLai)}`);
    }
  }
  if (duLieu.laOffline && duLieu.tenKhachHang) {
    dong.push('--------------------------------');
    dong.push('Diem se duoc cong khi ket noi lai');
  } else if (duLieu.thongTinDiem) {
    dong.push('--------------------------------');
    dong.push(
      `Diem tich: +${duLieu.thongTinDiem.diemTich} | Da dung: ${duLieu.thongTinDiem.diemDaDung} | Tong: ${duLieu.thongTinDiem.tongDiem}`,
    );
    if (duLieu.thongTinDiem.thongBaoDoiDiem) {
      dong.push(duLieu.thongTinDiem.thongBaoDoiDiem);
    }
  }
  dong.push('================================');
  dong.push('   Cam on quy khach va hen gap lai!');
  return dong.join('\n');
}

function layTauriInvoke(): ((cmd: string, args?: Record<string, unknown>) => Promise<unknown>) | null {
  const w = globalThis as unknown as {
    __TAURI__?: { core?: { invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown> } };
  };
  return w.__TAURI__?.core?.invoke ?? null;
}

export class ThietBiPosAdapter implements IMayIn, IKetTien, ICan, IManHinhKhach {
  private readonly hangDoiInLoi: DuLieuInHoaDon[] = [];

  async inHoaDon(duLieu: DuLieuInHoaDon): Promise<{ thanhCong: boolean; thongBao?: string }> {
    const vanBan = taoNoiDungInK80(duLieu);
    const invoke = layTauriInvoke();

    if (invoke) {
      try {
        await invoke('ghi_byte_thuan', { noiDung: vanBan });
        return { thanhCong: true };
      } catch (err) {
        this.hangDoiInLoi.push(duLieu);
        return {
          thanhCong: false,
          thongBao: err instanceof Error ? err.message : 'Lỗi kết nối máy in K80',
        };
      }
    }

    // Bản Mock cho môi trường trình duyệt / dev (SRS 4.6)
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem('pos_bill_gan_nhat', vanBan);
    }
    return { thanhCong: true, thongBao: 'Đã gửi lệnh in (chế độ giả lập K80)' };
  }

  async moKet(): Promise<void> {
    const invoke = layTauriInvoke();
    if (invoke) {
      await invoke('ghi_byte_thuan', { noiDung: '\x1b\x70\x00\x19\xfa' }).catch(() => undefined);
    }
  }

  /**
   * Đọc cân điện tử theo SRS 4.6: chỉ nhận giá trị khi 3 lần đọc liên tiếp giống nhau
   */
  async docKhoiLuongOnDinh(): Promise<number> {
    const invoke = layTauriInvoke();
    if (!invoke) {
      // Mock cho dev: giả lập cân 0.500 kg
      return 0.5;
    }

    const mauDoc: number[] = [];
    for (let lan = 0; lan < 10; lan += 1) {
      const giaTri = Number(await invoke('doc_can'));
      if (Number.isFinite(giaTri) && giaTri > 0) {
        mauDoc.push(Number(giaTri.toFixed(3)));
        const n = mauDoc.length;
        if (n >= 3 && mauDoc[n - 1] === mauDoc[n - 2] && mauDoc[n - 2] === mauDoc[n - 3]) {
          return mauDoc[n - 1];
        }
      }
    }
    throw new Error('Cân chưa ổn định sau 10 lần đọc');
  }

  async capNhat(thongTin: ThongTinManHinhKhach): Promise<void> {
    const invoke = layTauriInvoke();
    if (invoke) {
      await invoke('cap_nhat_man_hinh_khach', { thongTin }).catch(() => undefined);
    } else if (typeof globalThis.BroadcastChannel !== 'undefined') {
      const kenh = new BroadcastChannel('sieuthi_pos_man_hinh_khach');
      kenh.postMessage(thongTin);
      kenh.close();
    }
  }
}

export const thietBiPos = new ThietBiPosAdapter();

