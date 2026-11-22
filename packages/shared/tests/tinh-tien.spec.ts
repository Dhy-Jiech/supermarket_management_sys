/**
 * @file tinh-tien.spec.ts
 * @description Unit tests cho thuật toán tính tiền @sieuthi/tinh-tien
 * Yêu cầu: Phủ 100% nhánh theo SRS mục 11.1 & NFR-16
 */

import { describe, it, expect } from 'vitest';
import {
  lamTronNuaLen,
  tinhKhuyenMaiDongTotNhat,
  tinhTienHoaDon,
  kiemTraDieuKienKhuyenMai,
  chonKhuyenMaiHoaDonTotNhat,
  DongHangInput,
  TinhTienHoaDonInput
} from '../src/tinh-tien/tinh-tien.js';

describe('Thuật toán tính tiền (@sieuthi/tinh-tien)', () => {
  describe('lamTronNuaLen (Làm tròn nửa lên đến 1 đồng)', () => {
    it('làm tròn đúng các trường hợp biên nửa lên', () => {
      expect(lamTronNuaLen(10.5)).toBe(11);
      expect(lamTronNuaLen(10.49)).toBe(10);
      expect(lamTronNuaLen(10.0)).toBe(10);
      expect(lamTronNuaLen(10.51)).toBe(11);
      expect(lamTronNuaLen(0)).toBe(0);
    });
  });

  describe('tinhKhuyenMaiDongTotNhat', () => {
    it('trả về 0 khi danh sách khuyến mãi rỗng hoặc undefined', () => {
      expect(tinhKhuyenMaiDongTotNhat(100000, 10000, 10, undefined)).toEqual({ tienGiam: 0 });
      expect(tinhKhuyenMaiDongTotNhat(100000, 10000, 10, [])).toEqual({ tienGiam: 0 });
    });

    it('chọn khuyến mãi giảm nhiều nhất giữa giảm %, giảm số tiền và hạ giá', () => {
      const kmList = [
        { id: 'km1', loai: 'GIAM_PHAN_TRAM' as const, mucGiam: 10 }, // 10.000 đ
        { id: 'km2', loai: 'GIAM_SO_TIEN' as const, mucGiam: 2000 }, // 2000 * 10 = 20.000 đ
        { id: 'km3', loai: 'HA_GIA' as const, donViGiam: 'SO_TIEN' as const, mucGiam: 1500 } // 1500 * 10 = 15.000 đ
      ];

      const res = tinhKhuyenMaiDongTotNhat(100000, 10000, 10, kmList);
      expect(res.tienGiam).toBe(20000);
      expect(res.kmChon?.id).toBe('km2');
    });

    it('áp dụng đúng trần giảm tối đa mucGiamToiDa', () => {
      const kmList = [
        {
          id: 'km1',
          loai: 'GIAM_PHAN_TRAM' as const,
          mucGiam: 50, // 50.000 đ
          mucGiamToiDa: 30000 // Trần 30.000 đ
        }
      ];

      const res = tinhKhuyenMaiDongTotNhat(100000, 10000, 10, kmList);
      expect(res.tienGiam).toBe(30000);
    });

    it('không giảm quá thành tiền gốc', () => {
      const kmList = [
        {
          id: 'km1',
          loai: 'GIAM_SO_TIEN' as const,
          mucGiam: 15000 // 15.000 * 2 = 30.000 đ trên gốc 20.000 đ
        }
      ];

      const res = tinhKhuyenMaiDongTotNhat(20000, 10000, 2, kmList);
      expect(res.tienGiam).toBe(20000);
    });

    it('hạ giá theo % và theo VNĐ: tính đúng và không làm giá bán âm', () => {
      // Hạ giá 20% trên giá 50.000đ x 2 = 100.000đ -> giảm 20.000đ
      const resPt = tinhKhuyenMaiDongTotNhat(100000, 50000, 2, [
        { id: 'km-hg-pt', loai: 'HA_GIA', donViGiam: 'PHAN_TRAM', mucGiam: 20 }
      ]);
      expect(resPt.tienGiam).toBe(20000);

      // Hạ giá theo VNĐ vượt giá bán -> chặn tại giá bán (giá sau giảm >= 0)
      const resVnd = tinhKhuyenMaiDongTotNhat(20000, 10000, 2, [
        { id: 'km-hg-vnd', loai: 'HA_GIA', donViGiam: 'SO_TIEN', mucGiam: 12000 }
      ]);
      expect(resVnd.tienGiam).toBe(20000);
    });

    it('kiểm tra điều kiện áp dụng TAT_CA và DON_TOI_THIEU (chưa đạt & đạt ngưỡng)', () => {
      expect(kiemTraDieuKienKhuyenMai({ loaiDieuKien: 'TAT_CA', giaTriDonToiThieu: 0 }, 50000)).toEqual({
        duDieuKien: true,
        conThieu: 0,
      });

      const chuaDat = kiemTraDieuKienKhuyenMai(
        { loaiDieuKien: 'DON_TOI_THIEU', giaTriDonToiThieu: 200000 },
        165000
      );
      expect(chuaDat.duDieuKien).toBe(false);
      expect(chuaDat.conThieu).toBe(35000);
      expect(chuaDat.thongDiep).toContain('35.000đ');

      // Giảm theo đơn 10% tối đa 30.000đ với ngưỡng 200.000đ
      const kmDonPt = {
        id: 'km-hd-10',
        tenKm: 'Giảm 10% đơn từ 200k',
        donViGiam: 'PHAN_TRAM' as const,
        mucGiam: 10,
        mucGiamToiDa: 30000,
        loaiDieuKien: 'DON_TOI_THIEU' as const,
        giaTriDonToiThieu: 200000,
      };
      expect(chonKhuyenMaiHoaDonTotNhat([kmDonPt], 150000, 150000)).toBeUndefined();
      expect(chonKhuyenMaiHoaDonTotNhat([kmDonPt], 250000, 250000)?.id).toBe('km-hd-10');

      const kqChuaDat = tinhTienHoaDon({
        dongHangList: [
          { dongId: 'd1', hangHoaId: 'h1', tenHang: 'Sữa', donViId: 'dv1', soLuong: 1, giaBan: 150000 }
        ],
        khuyenMaiHoaDon: kmDonPt,
      });
      expect(kqChuaDat.tongGiamHoaDon).toBe(0);
      expect(kqChuaDat.soTienPhaiTra).toBe(150000);

      const kqDat = tinhTienHoaDon({
        dongHangList: [
          { dongId: 'd1', hangHoaId: 'h1', tenHang: 'Sữa', donViId: 'dv1', soLuong: 2, giaBan: 200000 }
        ],
        khuyenMaiHoaDon: kmDonPt,
      });
      // 10% của 400.000 = 40.000 -> trần 30.000đ
      expect(kqDat.tongGiamHoaDon).toBe(30000);
      expect(kqDat.soTienPhaiTra).toBe(370000);
    });
  });

  describe('tinhTienHoaDon', () => {
    it('báo lỗi khi danh sách dòng hàng rỗng', () => {
      expect(() => tinhTienHoaDon({ dongHangList: [] })).toThrow('DU_LIEU_KHONG_HOP_LE');
    });

    it('báo lỗi khi số lượng <= 0 hoặc giá bán < 0', () => {
      const dongLoi1: DongHangInput = {
        dongId: 'd1',
        hangHoaId: 'hh1',
        tenHang: 'Mì tôm',
        donViId: 'dv1',
        soLuong: 0,
        giaBan: 5000
      };
      expect(() => tinhTienHoaDon({ dongHangList: [dongLoi1] })).toThrow('DU_LIEU_KHONG_HOP_LE');

      const dongLoi2: DongHangInput = {
        dongId: 'd2',
        hangHoaId: 'hh2',
        tenHang: 'Mì tôm',
        donViId: 'dv1',
        soLuong: 2,
        giaBan: -100
      };
      expect(() => tinhTienHoaDon({ dongHangList: [dongLoi2] })).toThrow('DU_LIEU_KHONG_HOP_LE');
    });

    it('tính toán chính xác hóa đơn cơ bản không giảm giá', () => {
      const input: TinhTienHoaDonInput = {
        dongHangList: [
          {
            dongId: 'd1',
            hangHoaId: 'hh1',
            tenHang: 'Bánh mì',
            donViId: 'dv1',
            soLuong: 2,
            giaBan: 15000
          },
          {
            dongId: 'd2',
            hangHoaId: 'hh2',
            tenHang: 'Sữa tươi',
            donViId: 'dv2',
            soLuong: 3,
            giaBan: 10000
          }
        ]
      };

      const res = tinhTienHoaDon(input);
      expect(res.tongThanhTienGoc).toBe(60000);
      expect(res.tongTienGiam).toBe(0);
      expect(res.soTienPhaiTra).toBe(60000);
      expect(res.dongHangList[0].thanhTienThucTe).toBe(30000);
      expect(res.dongHangList[1].thanhTienThucTe).toBe(30000);
    });

    it('tính đúng cho hàng cân ký với số lượng số thập phân (NUMERIC 12,3)', () => {
      const input: TinhTienHoaDonInput = {
        dongHangList: [
          {
            dongId: 'd1',
            hangHoaId: 'hh1',
            tenHang: 'Thịt bò (kg)',
            donViId: 'dv1',
            soLuong: 0.355, // 355 gram
            giaBan: 280000 // 280.000 đ/kg
          }
        ]
      };

      // 0.355 * 280000 = 99400
      const res = tinhTienHoaDon(input);
      expect(res.tongThanhTienGoc).toBe(99400);
      expect(res.soTienPhaiTra).toBe(99400);
    });

    it('chặn bán dưới giá vốn khi không có phê duyệt (DUOI_GIA_VON)', () => {
      const input: TinhTienHoaDonInput = {
        dongHangList: [
          {
            dongId: 'd1',
            hangHoaId: 'hh1',
            tenHang: 'Dầu ăn',
            donViId: 'dv1',
            soLuong: 1,
            giaBan: 50000,
            giaVonBinhQuan: 45000,
            giamTay: {
              loai: 'SO_TIEN',
              giaTri: 10000, // Giá sau giảm = 40.000 < giá vốn 45.000
              lyDo: 'Khách quen'
            }
          }
        ]
      };

      expect(() => tinhTienHoaDon(input)).toThrow('DUOI_GIA_VON');
    });

    it('cho phép bán dưới giá vốn khi quản lý duyệt xả hàng cận date (choPhepDuoiGiaVon = true)', () => {
      const input: TinhTienHoaDonInput = {
        dongHangList: [
          {
            dongId: 'd1',
            hangHoaId: 'hh1',
            tenHang: 'Sữa chua cận date',
            donViId: 'dv1',
            soLuong: 1,
            giaBan: 30000,
            giaVonBinhQuan: 25000,
            choPhepDuoiGiaVon: true, // Quản lý phê duyệt (D14)
            khuyenMaiList: [
              {
                id: 'km1',
                loai: 'HA_GIA',
                mucGiam: 15000 // Hạ xuống 15.000 < giá vốn 25.000
              }
            ]
          }
        ]
      };

      const res = tinhTienHoaDon(input);
      expect(res.soTienPhaiTra).toBe(15000);
      expect(res.dongHangList[0].tienGiamKhuyenMai).toBe(15000);
    });

    it('áp dụng đầy đủ các tầng giảm giá và phân bổ chiết khấu xuống dòng chính xác', () => {
      const input: TinhTienHoaDonInput = {
        dongHangList: [
          {
            dongId: 'd1',
            hangHoaId: 'hh1',
            tenHang: 'Hàng A',
            donViId: 'dv1',
            soLuong: 2,
            giaBan: 50000, // Gốc 100.000
            khuyenMaiList: [{ id: 'km1', loai: 'GIAM_PHAN_TRAM', mucGiam: 10 }] // Giảm 10.000 -> còn 90.000
          },
          {
            dongId: 'd2',
            hangHoaId: 'hh2',
            tenHang: 'Hàng B',
            donViId: 'dv2',
            soLuong: 1,
            giaBan: 60000, // Gốc 60.000
            giamTay: { loai: 'SO_TIEN', giaTri: 10000, lyDo: 'Giam tay' } // Giảm 10.000 -> còn 50.000
          }
        ],
        // Tổng sau giảm dòng = 90.000 + 50.000 = 140.000
        khuyenMaiHoaDon: {
          mucGiamPhanTram: 10 // Giảm 10% HĐ = 14.000 -> còn 126.000
        },
        giamTayHoaDon: {
          loai: 'SO_TIEN',
          giaTri: 6000, // Giảm tay HĐ 6.000 -> còn 120.000
          lyDo: 'Uu dai VIP'
        },
        voucher: {
          mucVoucherId: 'vc1',
          soTienGiam: 50000 // Giảm voucher 50.000 -> còn 70.000
        }
      };

      const res = tinhTienHoaDon(input);
      expect(res.tongThanhTienGoc).toBe(160000);
      expect(res.tongGiamKhuyenMaiDong).toBe(10000);
      expect(res.tongGiamTayDong).toBe(10000);
      expect(res.tongGiamHoaDon).toBe(14000);
      expect(res.tongGiamTayHoaDon).toBe(6000);
      expect(res.tienGiamVoucher).toBe(50000);
      expect(res.soTienPhaiTra).toBe(70000);

      // Kiểm tra tổng thành tiền thực tế các dòng phải bằng số tiền phải trả
      const tongThucTeDongs = res.dongHangList.reduce((acc, d) => acc + d.thanhTienThucTe, 0);
      expect(tongThucTeDongs).toBe(res.soTienPhaiTra);
    });

    it('voucher giảm không vượt quá số tiền còn lại và không làm số tiền âm', () => {
      const input: TinhTienHoaDonInput = {
        dongHangList: [
          {
            dongId: 'd1',
            hangHoaId: 'hh1',
            tenHang: 'Hàng A',
            donViId: 'dv1',
            soLuong: 1,
            giaBan: 30000
          }
        ],
        voucher: {
          mucVoucherId: 'vc1',
          soTienGiam: 50000 // Lớn hơn 30.000
        }
      };

      const res = tinhTienHoaDon(input);
      expect(res.tienGiamVoucher).toBe(30000);
      expect(res.soTienPhaiTra).toBe(0);
    });

    it('kiểm tra giảm tay dòng bằng phần trăm', () => {
      const input: TinhTienHoaDonInput = {
        dongHangList: [
          {
            dongId: 'd1',
            hangHoaId: 'hh1',
            tenHang: 'Hàng A',
            donViId: 'dv1',
            soLuong: 1,
            giaBan: 100000,
            giamTay: {
              loai: 'PHAN_TRAM',
              giaTri: 15,
              lyDo: 'Khách VIP'
            }
          }
        ]
      };

      const res = tinhTienHoaDon(input);
      expect(res.tongGiamTayDong).toBe(15000);
      expect(res.soTienPhaiTra).toBe(85000);
    });

    it('kiểm tra giảm tay hóa đơn bằng phần trăm', () => {
      const input: TinhTienHoaDonInput = {
        dongHangList: [
          {
            dongId: 'd1',
            hangHoaId: 'hh1',
            tenHang: 'Hàng A',
            donViId: 'dv1',
            soLuong: 1,
            giaBan: 100000
          }
        ],
        giamTayHoaDon: {
          loai: 'PHAN_TRAM',
          giaTri: 10,
          lyDo: 'Giam tay 10%'
        }
      };

      const res = tinhTienHoaDon(input);
      expect(res.tongGiamTayHoaDon).toBe(10000);
      expect(res.soTienPhaiTra).toBe(90000);
    });

    it('khuyến mãi hóa đơn giảm theo số tiền có trần', () => {
      const input: TinhTienHoaDonInput = {
        dongHangList: [
          {
            dongId: 'd1',
            hangHoaId: 'hh1',
            tenHang: 'Hàng A',
            donViId: 'dv1',
            soLuong: 1,
            giaBan: 100000
          }
        ],
        khuyenMaiHoaDon: {
          mucGiamSoTien: 50000,
          mucGiamToiDa: 20000
        }
      };

      const res = tinhTienHoaDon(input);
      expect(res.tongGiamHoaDon).toBe(20000);
      expect(res.soTienPhaiTra).toBe(80000);
    });

    it('cho phép khuyến mãi (dòng & đơn) và voucher quy đổi điểm giảm dưới giá vốn nhưng không dưới 0đ', () => {
      // Trường hợp 1: Cà chua 28.000đ, giá vốn 19.000đ, KM hóa đơn giảm 20.000đ -> còn 8.000đ (dưới giá vốn, hợp lệ)
      const resKmDon = tinhTienHoaDon({
        dongHangList: [
          {
            dongId: 'd1',
            hangHoaId: 'hh1',
            tenHang: 'Cà chua Đà Lạt',
            donViId: 'dv1',
            soLuong: 1,
            giaBan: 28000,
            giaVonBinhQuan: 19000,
          },
        ],
        khuyenMaiHoaDon: {
          donViGiam: 'SO_TIEN',
          mucGiam: 20000,
        },
      });
      expect(resKmDon.soTienPhaiTra).toBe(8000);
      expect(resKmDon.dongHangList[0].thanhTienThucTe).toBe(8000);

      // Trường hợp 2: KM dòng + Voucher vượt giá gốc -> chặn sàn tại 0đ, tuyệt đối không âm
      const resSan0 = tinhTienHoaDon({
        dongHangList: [
          {
            dongId: 'd1',
            hangHoaId: 'hh1',
            tenHang: 'Cà chua Đà Lạt',
            donViId: 'dv1',
            soLuong: 1,
            giaBan: 28000,
            giaVonBinhQuan: 19000,
            khuyenMaiList: [
              { id: 'km1', loai: 'GIAM_SO_TIEN', mucGiam: 15000 },
            ],
          },
        ],
        voucher: {
          mucVoucherId: 'vc1',
          soTienGiam: 50000,
        },
      });
      expect(resSan0.soTienPhaiTra).toBe(0);
      expect(resSan0.tienGiamVoucher).toBe(13000);
      expect(resSan0.dongHangList[0].thanhTienThucTe).toBe(0);
    });
  });
});
