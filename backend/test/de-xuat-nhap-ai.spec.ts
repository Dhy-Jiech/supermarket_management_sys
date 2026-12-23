import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { MuaHangService } from '../src/modules/mua-hang/mua-hang.service';
import { AiDeXuatNhapService } from '../src/modules/mua-hang/ai-de-xuat-nhap.service';
import {
  chonUomNhapMacDinh,
  tinhDeXuatNhapChoSanPham,
} from '../src/modules/mua-hang/de-xuat-nhap.engine';

describe('Đề xuất đặt hàng theo Tốc độ bán, UOM nhập & AI Agent', () => {
  describe('1. Unit Test — Deterministic Engine (UOM & chống đặt trùng PO)', () => {
    it('làm tròn lên theo UOM nhập lớn nhất (tồn tối thiểu 5 gói, tồn 3 gói, UOM Thùng 30 gói -> 1 Thùng = 30 gói)', () => {
      const uomList = [
        { id: 'u-goi', tenDv: 'Gói', heSoQuyDoi: 1, laCoSo: true, giaNhap: 3500 },
        { id: 'u-thung', tenDv: 'Thùng', heSoQuyDoi: 30, laCoSo: false, giaNhap: 100000 },
      ];
      expect(chonUomNhapMacDinh(uomList, 'Gói').tenDv).toBe('Thùng');

      const kq = tinhDeXuatNhapChoSanPham({
        hangHoaId: 'hh-mi',
        maHang: 'MI-HAOHAO',
        tenHang: 'Mì Hảo Hảo tôm chua cay 75g',
        donViCoSo: 'Gói',
        tonHienTai: 3,
        tonToiThieu: 5,
        dangDatChuaNhan: 0,
        soLuongCanDate: 0,
        tongBan14Ngay: 28, // 2 gói/ngày -> 7 ngày = 14 gói -> nhuCau = 11 -> làm tròn lên 1 Thùng (30 gói)
        tongBan7Ngay: 14,
        thoiGianGiaoNgay: 0,
        donGiaUocTinh: 3500,
        soNgayDuTru: 7,
        danhSachUom: uomList,
      });

      expect(kq).not.toBeNull();
      expect(kq!.uomDeXuat).toBe('Thùng');
      expect(kq!.uomDeXuatId).toBe('u-thung');
      expect(kq!.heSoQuyDoiUom).toBe(30);
      expect(kq!.soLuongUomDeXuat).toBe(1);
      expect(kq!.soLuongCoSoTuongUng).toBe(30);
      expect(kq!.slDeXuat).toBe(30);
      expect(kq!.mucDoUuTien).toBe('KHAN_CAP'); // tồn 3 / bán 2 = 1.5 ngày <= 2 ngày
      expect(kq!.lyDoDeXuat).toContain('1 Thùng (30 Gói)');
    });

    it('trừ đúng số lượng đang nằm trên đơn PO chưa nhận (dangDatChuaNhan) để không đề xuất đặt trùng', () => {
      const uomList = [
        { id: 'u-goi', tenDv: 'Gói', heSoQuyDoi: 1, laCoSo: true, giaNhap: 3500 },
        { id: 'u-thung', tenDv: 'Thùng', heSoQuyDoi: 30, laCoSo: false, giaNhap: 100000 },
      ];

      // Nhu cầu 7 ngày = 14 gói, tồn = 3, nhưng đang có 1 Thùng (30 gói) trên PO chưa về -> nhuCauCoSo = 0 -> KHÔNG đề xuất trùng
      const kqKhongTrung = tinhDeXuatNhapChoSanPham({
        hangHoaId: 'hh-mi',
        maHang: 'MI-HAOHAO',
        tenHang: 'Mì Hảo Hảo',
        donViCoSo: 'Gói',
        tonHienTai: 3,
        tonToiThieu: 5,
        dangDatChuaNhan: 30,
        soLuongCanDate: 0,
        tongBan14Ngay: 28,
        tongBan7Ngay: 14,
        thoiGianGiaoNgay: 0,
        donGiaUocTinh: 3500,
        soNgayDuTru: 7,
        danhSachUom: uomList,
      });
      expect(kqKhongTrung).toBeNull();

      // Nếu bán mạnh 10 gói/ngày (7 ngày = 70 gói), tồn 3 + đang về 30 = 33 -> cần thêm 37 gói -> làm tròn lên 2 Thùng (60 gói)
      const kqCanThem = tinhDeXuatNhapChoSanPham({
        hangHoaId: 'hh-mi',
        maHang: 'MI-HAOHAO',
        tenHang: 'Mì Hảo Hảo',
        donViCoSo: 'Gói',
        tonHienTai: 3,
        tonToiThieu: 5,
        dangDatChuaNhan: 30,
        soLuongCanDate: 0,
        tongBan14Ngay: 140,
        tongBan7Ngay: 84,
        thoiGianGiaoNgay: 0,
        donGiaUocTinh: 3500,
        soNgayDuTru: 7,
        danhSachUom: uomList,
      });
      expect(kqCanThem).not.toBeNull();
      expect(kqCanThem!.soLuongUomDeXuat).toBe(2);
      expect(kqCanThem!.soLuongCoSoTuongUng).toBe(60);
      expect(kqCanThem!.xuHuongBan).toBe('TANG');
      expect(kqCanThem!.lyDoDeXuat).toContain('đang chờ về từ PO');
    });

    it('AI Agent fallback an toàn sang công thức nội bộ khi Groq AI không khả dụng (test env / không có key)', async () => {
      const aiService = new AiDeXuatNhapService();
      const spMau = tinhDeXuatNhapChoSanPham({
        hangHoaId: 'hh-sua',
        maHang: 'SUA-VNM',
        tenHang: 'Sữa tươi Vinamilk 180ml',
        donViCoSo: 'Hộp',
        tonHienTai: 2,
        tonToiThieu: 8,
        dangDatChuaNhan: 0,
        soLuongCanDate: 0,
        tongBan14Ngay: 56,
        tongBan7Ngay: 28,
        thoiGianGiaoNgay: 0,
        donGiaUocTinh: 7500,
        soNgayDuTru: 7,
        danhSachUom: [
          { id: 'u-hop', tenDv: 'Hộp', heSoQuyDoi: 1, laCoSo: true, giaNhap: 7500 },
          { id: 'u-thung', tenDv: 'Thùng', heSoQuyDoi: 48, laCoSo: false, giaNhap: 340000 },
        ],
      })!;

      const res = await aiService.phanTichDeXuat([spMau], 7);
      expect(res.nguonPhanTich).toBe('CONG_THUC_NOI_BO');
      expect(res.danhSach.length).toBe(1);
      expect(res.danhSach[0].uomDeXuat).toBe('Thùng');
      expect(res.danhSach[0].soLuongUomDeXuat).toBe(1);
      expect(res.danhSach[0].soLuongCoSoTuongUng).toBe(48);
      expect(res.danhSach[0].lyDoDeXuat.length).toBeGreaterThan(15);
    });

    it('mô phỏng FEFO theo HSD: loại lô quá hạn UTC+7 dù chưa đổi trạng thái và trừ lượng rủi ro hết hạn không kịp bán', () => {
      const moc = new Date('2026-12-04T05:00:00.000Z'); // 12:00 04/12/2026 giờ VN
      const uomList = [
        { id: 'u-hop', tenDv: 'Hộp', heSoQuyDoi: 1, laCoSo: true, giaNhap: 7000 },
        { id: 'u-loc', tenDv: 'Lốc 4', heSoQuyDoi: 4, laCoSo: false, giaNhap: 28000 },
      ];

      // 3 lô:
      // - Lô A: 10 hộp đã quá hạn hôm qua (03/12/2026) nhưng trangThai vẫn CON_HAN -> phải bị loại hoàn toàn
      // - Lô B: 15 hộp hết hạn sau 2 ngày (06/12/2026), bán 2 hộp/ngày -> chỉ bán kịp 4 hộp, rủi ro 11 hộp
      // - Lô C: 5 hộp hết hạn sau 30 ngày (03/01/2027) -> bán kịp cả 5 hộp
      // => tonHienTai = 20, tonKhaDungBanKip = 9, soLuongRuiRoHetHan = 11
      // => nhuCauMucTieu (7 ngày × 2/ngày = 14) - 9 = 5 hộp -> quy tròn lên 2 Lốc 4 (8 hộp)
      const kq = tinhDeXuatNhapChoSanPham({
        hangHoaId: 'hh-sua-fefo',
        maHang: 'SUA-FEFO',
        tenHang: 'Sữa tươi tiệt trùng 180ml',
        donViCoSo: 'Hộp',
        tonHienTai: 30,
        tonToiThieu: 5,
        dangDatChuaNhan: 0,
        soLuongCanDate: 15,
        tongBan14Ngay: 28, // 2 hộp/ngày
        tongBan7Ngay: 14,
        thoiGianGiaoNgay: 0,
        donGiaUocTinh: 7000,
        soNgayDuTru: 7,
        danhSachUom: uomList,
        ngayThamChieu: moc,
        loHangList: [
          {
            soLuongTon: 10,
            hanSuDung: '2026-12-03T12:00:00.000Z',
            ngayNhap: '2026-10-01T00:00:00.000Z',
            trangThai: 'CON_HAN',
          },
          {
            soLuongTon: 15,
            hanSuDung: '2026-12-06T12:00:00.000Z',
            ngayNhap: '2026-11-01T00:00:00.000Z',
            trangThai: 'CAN_DATE_2',
          },
          {
            soLuongTon: 5,
            hanSuDung: '2027-01-03T12:00:00.000Z',
            ngayNhap: '2026-12-01T00:00:00.000Z',
            trangThai: 'CON_HAN',
          },
        ],
      });

      expect(kq).not.toBeNull();
      expect(kq!.tonHienTai).toBe(20);
      expect(kq!.tonKhaDungBanKip).toBe(9);
      expect(kq!.soLuongRuiRoHetHan).toBe(11);
      expect(kq!.soNgayTonConLai).toBe(4.5);
      expect(kq!.uomDeXuat).toBe('Lốc 4');
      expect(kq!.soLuongUomDeXuat).toBe(2);
      expect(kq!.soLuongCoSoTuongUng).toBe(8);
      expect(kq!.lyDoDeXuat).toContain('nguy cơ hết hạn không kịp bán');
    });

    it('giới hạn chu kỳ dự trữ & hạ UOM cho hàng hạn ngắn (shelf-life 4 ngày < 7 ngày dự trữ)', () => {
      const moc = new Date('2026-12-04T05:00:00.000Z');
      const uomList = [
        { id: 'u-chai', tenDv: 'Chai', heSoQuyDoi: 1, laCoSo: true, giaNhap: 25000 },
        { id: 'u-khay', tenDv: 'Khay 6', heSoQuyDoi: 6, laCoSo: false, giaNhap: 150000 },
        { id: 'u-thung', tenDv: 'Thùng 24', heSoQuyDoi: 24, laCoSo: false, giaNhap: 580000 },
      ];

      // Sữa thanh trùng vòng đời 4 ngày (nhập 02/12, HSD 06/12), bán 3 chai/ngày:
      // - soNgayDuTruHieuLuc = floor(4 * 0.8) = 3 ngày
      // - sức bán tối đa cả vòng đời 4 ngày = 12 chai -> không chọn Thùng 24, chọn Khay 6!
      // - nhuCauMucTieu = max(2, ceil(3 * 3)) = 9 chai; tồn bán kịp = 2 chai -> nhuCau = 7 chai -> 2 Khay 6 (12 chai)
      const kq = tinhDeXuatNhapChoSanPham({
        hangHoaId: 'hh-thanh-trung',
        maHang: 'SUA-TT',
        tenHang: 'Sữa tươi thanh trùng 900ml',
        donViCoSo: 'Chai',
        tonHienTai: 2,
        tonToiThieu: 2,
        dangDatChuaNhan: 0,
        soLuongCanDate: 2,
        tongBan14Ngay: 42, // 3 chai/ngày
        tongBan7Ngay: 21,
        thoiGianGiaoNgay: 0,
        donGiaUocTinh: 25000,
        soNgayDuTru: 7,
        danhSachUom: uomList,
        ngayThamChieu: moc,
        loHangList: [
          {
            soLuongTon: 2,
            ngayNhap: '2026-12-02T05:00:00.000Z',
            hanSuDung: '2026-12-06T05:00:00.000Z',
            trangThai: 'CAN_DATE_1',
          },
        ],
      });

      expect(kq).not.toBeNull();
      expect(kq!.vongDoiHsdNgay).toBe(4);
      expect(kq!.soNgayDuTruHieuLuc).toBe(3);
      expect(kq!.uomDeXuat).toBe('Khay 6');
      expect(kq!.soLuongUomDeXuat).toBe(2);
      expect(kq!.soLuongCoSoTuongUng).toBe(12);
      expect(kq!.lyDoDeXuat).toContain('Hàng hạn ngắn (~4 ngày)');
    });

    it('AI Purchasing Agent xử lý yếu tố bên ngoài: tạm ngưng nhập (0) khi sản phẩm bị phốt & tăng dự trữ (+1 UOM) khi có bão/mưa lớn', async () => {
      const aiService = new AiDeXuatNhapService();
      const spMi = tinhDeXuatNhapChoSanPham({
        hangHoaId: 'hh-mi-phot',
        maHang: 'MI-HH',
        tenHang: 'Mì Hảo Hảo tôm chua cay 75g',
        donViCoSo: 'Gói',
        tonHienTai: 2,
        tonToiThieu: 10,
        dangDatChuaNhan: 0,
        soLuongCanDate: 0,
        tongBan14Ngay: 140, // bán rất chạy 10 gói/ngày
        tongBan7Ngay: 84,
        thoiGianGiaoNgay: 0,
        donGiaUocTinh: 3500,
        soNgayDuTru: 7,
        danhSachUom: [
          { id: 'u-goi', tenDv: 'Gói', heSoQuyDoi: 1, laCoSo: true, giaNhap: 3500 },
          { id: 'u-thung', tenDv: 'Thùng', heSoQuyDoi: 30, laCoSo: false, giaNhap: 100000 },
        ],
      })!;

      // Kịch bản 1: Sản phẩm đang bán rất chạy nhưng bị phốt chất lượng -> tạm ngưng nhập (0 Thùng)
      const kqPhot = await aiService.phanTichDeXuat([spMi], 7, {
        ghiChuQuanLy: 'Mì Hảo Hảo đang bị phốt chất lượng, chờ xác minh',
        batTraCuuBenNgoai: false,
      });
      expect(kqPhot.danhSach[0].hanhDongDeXuat).toBe('TAM_NGUNG');
      expect(kqPhot.danhSach[0].soLuongUomDeXuat).toBe(0);
      expect(kqPhot.danhSach[0].soLuongCoSoTuongUng).toBe(0);
      expect(kqPhot.danhSach[0].mucDoUuTien).toBe('THEO_DOI');
      expect(kqPhot.danhSach[0].yeuToBenNgoai).toContain('Cảnh báo rủi ro');
      expect(kqPhot.tomTatBoiCanh?.nhanDinhTongQuan).toContain('tạm ngưng nhập 1 SP');

      // Kịch bản 2: Dự báo bão/mưa lớn 3 ngày tới -> tăng dự trữ sớm (+1 Thùng) cho mì gói thiết yếu
      const kqBao = await aiService.phanTichDeXuat([spMi], 7, {
        ghiChuQuanLy: 'Bão / mưa lớn 3 ngày tới, cần dự trữ sớm',
        batTraCuuBenNgoai: false,
      });
      expect(kqBao.danhSach[0].hanhDongDeXuat).toBe('TANG_DU_TRU');
      expect(kqBao.danhSach[0].soLuongUomDeXuat).toBe(spMi.soLuongUomDeXuat + 1);
      expect(kqBao.danhSach[0].yeuToBenNgoai).toContain('thời tiết xấu');
    });

    it('trích xuất chính xác thương hiệu/sản phẩm từ bảng đề xuất & tự cảnh báo riêng từng sản phẩm khi có tin thu hồi/phốt', () => {
      const aiService = new AiDeXuatNhapService();
      const sp1 = tinhDeXuatNhapChoSanPham({
        hangHoaId: 'hh-1',
        maHang: 'SP-01',
        tenHang: 'Mì Hảo Hảo tôm chua cay 75g',
        donViCoSo: 'Gói',
        tonHienTai: 2,
        tonToiThieu: 10,
        dangDatChuaNhan: 0,
        soLuongCanDate: 0,
        tongBan14Ngay: 70,
        tongBan7Ngay: 35,
        thoiGianGiaoNgay: 0,
        donGiaUocTinh: 3500,
        soNgayDuTru: 7,
        danhSachUom: [{ id: 'u1', tenDv: 'Thùng', heSoQuyDoi: 30, laCoSo: false, giaNhap: 100000 }],
      })!;
      const sp2 = tinhDeXuatNhapChoSanPham({
        hangHoaId: 'hh-2',
        maHang: 'SP-02',
        tenHang: 'Sữa tươi Vinamilk 100% không đường 180ml',
        donViCoSo: 'Hộp',
        tonHienTai: 3,
        tonToiThieu: 10,
        dangDatChuaNhan: 0,
        soLuongCanDate: 0,
        tongBan14Ngay: 56,
        tongBan7Ngay: 28,
        thoiGianGiaoNgay: 0,
        donGiaUocTinh: 7500,
        soNgayDuTru: 7,
        danhSachUom: [{ id: 'u2', tenDv: 'Thùng', heSoQuyDoi: 48, laCoSo: false, giaNhap: 340000 }],
      })!;

      const thuongHieus = aiService.trichXuatTuKhoaSanPham([sp1, sp2], 4);
      expect(thuongHieus.map((t) => t.tuKhoa)).toEqual(['Hảo Hảo', 'Vinamilk']);
      expect(thuongHieus.map((t) => t.nguCanhNganh)).toEqual(['mì', 'sữa']);

      // Lọc bỏ tin giải trí/diễn viên bị trùng tên ("Đệ Nhất") nhưng giữ tin sản phẩm thật ("Coca-Cola")
      expect(
        aiService.kiemTraTinSanPhamHopLe(
          "'Đệ nhất mỹ nam' từng bị TVB tẩy chay, phải đóng phim cấp 3 giờ ra sao? - Báo Thanh Niên",
          'Đệ Nhất',
          'phở ăn liền',
        ),
      ).toBe(false);
      expect(
        aiService.kiemTraTinSanPhamHopLe(
          'Coca-Cola thu hồi nhiều dòng nước đóng chai tại Australia do nguy cơ gây hóc - báo An Giang',
          'Coca-Cola',
          'nước ngọt',
        ),
      ).toBe(true);

      // Giả lập RSS trả tin cảnh báo thu hồi riêng cho Hảo Hảo, không ảnh hưởng Vinamilk
      const kq = aiService.apDungBoiCanhNoiBo([sp1, sp2], {
        tinTucTheoSanPham: {
          'hh-1': ['Cảnh báo thu hồi lô Mì Hảo Hảo không đạt chỉ tiêu chất lượng'],
        },
      });
      expect(kq.danhSach[0].hanhDongDeXuat).toBe('TAM_NGUNG');
      expect(kq.danhSach[0].soLuongUomDeXuat).toBe(0);
      expect(kq.danhSach[0].yeuToBenNgoai).toContain('Mì Hảo Hảo');
      expect(kq.danhSach[1].hanhDongDeXuat).toBe('GIU_NGUYEN');
      expect(kq.danhSach[1].soLuongUomDeXuat).toBe(sp2.soLuongUomDeXuat);
    });

    it('trích xuất toàn bộ ngành hàng (kèm từ đồng nghĩa trà/chè) & đề xuất TANG_DU_TRU khi có tin ngành tăng giá/tăng mạnh', () => {
      const aiService = new AiDeXuatNhapService();
      const spTra = tinhDeXuatNhapChoSanPham({
        hangHoaId: 'hh-tra',
        maHang: 'SP-TRA',
        tenHang: 'Trà xanh Không Độ 455ml',
        donViCoSo: 'Chai',
        tonHienTai: 10,
        tonToiThieu: 20,
        dangDatChuaNhan: 0,
        soLuongCanDate: 0,
        tongBan14Ngay: 70,
        tongBan7Ngay: 35,
        thoiGianGiaoNgay: 0,
        donGiaUocTinh: 8000,
        soNgayDuTru: 7,
        danhSachUom: [{ id: 'u-tra', tenDv: 'Thùng', heSoQuyDoi: 24, laCoSo: false, giaNhap: 180000 }],
      })!;

      const cacNganh = aiService.trichXuatNganhHangSanPham([spTra]);
      expect(cacNganh).toHaveLength(1);
      expect(cacNganh[0].nhanNganh).toBe('Trà / Chè');
      expect(cacNganh[0].tuKhoaTruyVan).toEqual(['trà', 'chè']);

      expect(
        aiService.kiemTraTinNganhHopLe('Chè Việt xuất sang Mỹ tăng giá - VnExpress', cacNganh[0].tuKhoaTruyVan),
      ).toBe(true);
      expect(
        aiService.kiemTraTinNganhHopLe(
          '[Video] Đề xuất mỗi năm chỉ kiểm tra an toàn thực phẩm tối đa 1 lần - Báo Nhân Dân điện tử',
          ['thực phẩm'],
        ),
      ).toBe(false);
      expect(
        aiService.kiemTraTinNganhHopLe(
          'Đẩy mạnh tuyên truyền về an toàn thực phẩm, vì sức khỏe Nhân dân - dangcongsan.vn',
          ['thực phẩm'],
        ),
      ).toBe(false);
      // Loại bỏ tin mỹ phẩm "sữa rửa mặt" khỏi Ngành: Sữa
      expect(
        aiService.kiemTraTinNganhHopLe(
          'TOP 5 sữa rửa mặt bán chạy nhất Nhật Bản - Kenh14.vn',
          ['sữa tươi', 'sữa hộp', 'sữa bột', 'sữa công thức'],
        ),
      ).toBe(false);
      // Lọc cứng bài báo quá 30 ngày kể từ ngày hiện tại
      const homNay = new Date('2026-12-05T08:00:00.000Z');
      expect(aiService.kiemTraTinTrongKhoangNgay('2021-12-08T00:00:00.000Z', 30, homNay)).toBe(false);
      expect(aiService.kiemTraTinTrongKhoangNgay('2026-06-24T00:00:00.000Z', 30, homNay)).toBe(false);
      expect(aiService.kiemTraTinTrongKhoangNgay('2026-11-23T00:00:00.000Z', 30, homNay)).toBe(true);

      const kq = aiService.apDungBoiCanhNoiBo([spTra], {
        tinTucTheoSanPham: {
          'hh-tra': ['Chè Việt xuất sang Mỹ tăng giá - VnExpress'],
        },
      });
      expect(kq.danhSach[0].hanhDongDeXuat).toBe('TANG_DU_TRU');
      expect(kq.danhSach[0].soLuongUomDeXuat).toBe(spTra.soLuongUomDeXuat + 1);
      expect(kq.danhSach[0].yeuToBenNgoai).toContain('Chè Việt');
    });

    it('gộp ĐỒNG THỜI nhiều luồng thông tin bên ngoài (Thời tiết + Tin ngành + Ghi chú QL) vào 1 quyết định duy nhất', () => {
      const aiService = new AiDeXuatNhapService();
      const spMi = tinhDeXuatNhapChoSanPham({
        hangHoaId: 'hh-mi-gop',
        maHang: 'SP-MI-GOP',
        tenHang: 'Mì Hảo Hảo tôm chua cay 75g',
        donViCoSo: 'Gói',
        tonHienTai: 20,
        tonToiThieu: 30,
        dangDatChuaNhan: 0,
        soLuongCanDate: 0,
        tongBan14Ngay: 210,
        tongBan7Ngay: 105,
        thoiGianGiaoNgay: 0,
        donGiaUocTinh: 4000,
        soNgayDuTru: 7,
        danhSachUom: [{ id: 'u-mi', tenDv: 'Thùng', heSoQuyDoi: 30, laCoSo: false, giaNhap: 115000 }],
      })!;

      // Gộp 3 luồng: Bão lớn (thời tiết) + Tin ngành tăng giá + Ghi chú lễ cuối tuần
      const kq = aiService.apDungBoiCanhNoiBo([spMi], {
        thoiTiet: {
          loaiCanhBao: 'BAO_MUA_LON',
          moTa: 'Hà Nội 5 ngày tới có mưa lớn/dông bão',
          nguonUrl: 'https://api.open-meteo.com/v1/forecast',
        },
        ghiChuQuanLy: 'Cuối tuần lễ đông khách',
        tinTucTheoSanPham: {
          'hh-mi-gop': ['Giá mì ăn liền tăng mạnh do chi phí nguyên liệu'],
        },
      });

      expect(kq.danhSach[0].hanhDongDeXuat).toBe('TANG_DU_TRU');
      expect(kq.danhSach[0].soLuongUomDeXuat).toBe(spMi.soLuongUomDeXuat + 2);
      expect(kq.danhSach[0].yeuToBenNgoai).toContain('Tin thị trường');
      expect(kq.danhSach[0].yeuToBenNgoai).toContain('mưa bão');
      expect(kq.danhSach[0].yeuToBenNgoai).toContain('cuối tuần');
    });
  });

  describe('2. Integration Test — MuaHangService với PostgreSQL thật', () => {
    let prisma: PrismaService;
    let muaHangService: MuaHangService;
    let chiNhanhId: string;

    beforeAll(async () => {
      prisma = new PrismaService();
      await prisma.$connect();
      const khoService = new KhoService(prisma);
      muaHangService = new MuaHangService(prisma, khoService, new AiDeXuatNhapService());
      const cn = await prisma.chiNhanh.findFirstOrThrow();
      chiNhanhId = cn.id;
    });

    afterAll(async () => {
      await prisma.$disconnect();
    });

    it('layDeXuatDatHang & phanTichDeXuatDatHangBangAi trả về đầy đủ cấu trúc UOM, tốc độ bán & fallback hợp lệ', async () => {
      const ds = await muaHangService.layDeXuatDatHang(chiNhanhId, 7);
      expect(Array.isArray(ds)).toBe(true);
      for (const item of ds) {
        expect(item.soLuongUomDeXuat).toBeGreaterThanOrEqual(1);
        expect(item.heSoQuyDoiUom).toBeGreaterThanOrEqual(1);
        expect(item.soLuongCoSoTuongUng).toBe(
          Number((item.soLuongUomDeXuat * item.heSoQuyDoiUom).toFixed(3)),
        );
        expect(['KHAN_CAP', 'NEN_NHAP', 'THEO_DOI']).toContain(item.mucDoUuTien);
        expect(item.lyDoDeXuat.length).toBeGreaterThan(10);
      }

      const kqAi = await muaHangService.phanTichDeXuatDatHangBangAi(chiNhanhId, 7);
      expect(kqAi.nguonPhanTich).toBe('CONG_THUC_NOI_BO');
      expect(kqAi.danhSach.length).toBe(ds.length);
    });
  });
});

