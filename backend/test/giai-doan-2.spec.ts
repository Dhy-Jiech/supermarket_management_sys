import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { MuaHangService } from '../src/modules/mua-hang/mua-hang.service';
import {
  KenhGuiDon,
  KetQuaNhanHang,
  LoaiCanhBao,
  LoaiHang,
  LyDoTraHang,
  TrangThaiDonHang,
  TrangThaiLo,
  TrangThaiPhieu,
} from '@prisma/client';

describe('Giai đoạn 2: Mua Hàng, Công Nợ NCC & Kho Theo Lô/Hạn (FEFO, D10-D14, CQ-03)', () => {
  let prisma: PrismaService;
  let danhMucService: DanhMucService;
  let khoService: KhoService;
  let muaHangService: MuaHangService;

  let chiNhanhId: string;
  let adminId: string;
  let nhomCoHanId: string;
  let hangSuaId: string;
  let hangSaiId: string;
  let nccId: string;
  let donDatId: string;
  let phieuNhan1Id: string;
  let loSua1Id: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    danhMucService = new DanhMucService(prisma);
    khoService = new KhoService(prisma);
    muaHangService = new MuaHangService(prisma, khoService);

    const cn = await prisma.chiNhanh.findFirst();
    chiNhanhId = cn!.id;

    const ad = await prisma.taiKhoan.findUnique({
      where: { ten_dang_nhap: 'admin' },
    });
    adminId = ad!.id;

    // Tạo nhóm hàng bắt buộc số lô và hạn sử dụng
    const nhom = await danhMucService.taoNhom(chiNhanhId, 'admin', {
      maNhom: `NH_GD2_${Date.now()}`,
      tenNhom: 'Sữa tươi & Thực phẩm có hạn',
      batBuocLo: true,
      batBuocHanDung: true,
    });
    nhomCoHanId = nhom.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  // ============================================================================
  // 1. KIỂM TRA CQ-03 & FR-MH-01, FR-MH-02 (NHÀ CUNG CẤP & ĐỀ XUẤT MUA D10)
  // ============================================================================
  describe('CQ-03, FR-MH-01 & FR-MH-02 (D10)', () => {
    it('CQ-03: Tạo hàng hóa không truyền tonToiThieu tự lấy mặc định = 5 từ cau_hinh', async () => {
      const sp = await danhMucService.taoHangHoa(chiNhanhId, 'admin', {
        maHang: `SP_SUA_${Date.now()}`,
        tenHang: 'Sữa tươi tiệt trùng Vinamilk 1L',
        nhomHangId: nhomCoHanId,
        loaiHang: LoaiHang.THUONG,
        donViCoSo: 'Hộp',
        giaBan: 32000,
      });

      expect(Number(sp.ton_toi_thieu)).toBe(5);
      hangSuaId = sp.id;

      // Tạo thêm 1 mặt hàng dùng để test giao sai hàng (SAI_HANG)
      const spSai = await danhMucService.taoHangHoa(chiNhanhId, 'admin', {
        maHang: `SP_SAI_${Date.now()}`,
        tenHang: 'Nước khoáng Lavie 500ml',
        nhomHangId: nhomCoHanId,
        loaiHang: LoaiHang.THUONG,
        donViCoSo: 'Chai',
        giaBan: 6000,
      });
      hangSaiId = spSai.id;
    });

    it('FR-MH-01: Tạo nhà cung cấp, chặn trùng mã (409 TRUNG_MA) và gán hàng cung cấp', async () => {
      const maNcc = `NCC_${Date.now()}`;
      const ncc = await muaHangService.taoNcc(chiNhanhId, 'admin', {
        maNcc,
        tenNcc: 'Công ty Phân phối Sữa Miền Nam',
        soDienThoai: '0909123456',
        dieuKhoanTt: 'Công nợ 15 ngày',
      });

      expect(ncc.id).toBeDefined();
      nccId = ncc.id;

      // Chặn trùng mã NCC
      try {
        await muaHangService.taoNcc(chiNhanhId, 'admin', {
          maNcc,
          tenNcc: 'NCC Trùng',
        });
        expect.unreachable('Phải ném lỗi 409 TRUNG_MA');
      } catch (e: any) {
        expect(e.getResponse?.().maLoi).toBe('TRUNG_MA');
      }

      // Gán danh sách hàng hóa cho NCC
      const ganRes = await muaHangService.ganHangHoaChoNcc(nccId, {
        hangHoaIds: [hangSuaId],
      });
      expect(ganRes.soHangHoaCungCap).toBe(1);
    });

    it('FR-MH-02 & D10: Đề xuất số lượng đặt mua khi tồn kho (0) <= tonToiThieu (5)', async () => {
      const deXuat = await muaHangService.layDeXuatDatHang(chiNhanhId);
      const item = deXuat.find((d) => d.hangHoaId === hangSuaId);
      expect(item).toBeDefined();
      expect(item.tonHienTai).toBe(0);
      expect(item.tonToiThieu).toBe(5);
      // Công thức tốc độ bán & quy đổi UOM mới: max(tonToiThieu=5, 0) - 0 - 0 = 5 (đơn vị cơ sở)
      expect(item.slDeXuat).toBe(5);
      expect(item.soLuongUomDeXuat).toBe(5);
    });
  });

  // ============================================================================
  // 2. ĐƠN ĐẶT HÀNG (FR-MH-03, D12)
  // ============================================================================
  describe('Module MuaHang: Đơn đặt hàng (FR-MH-03, D12)', () => {
    it('FR-MH-03: Chặn gửi đơn đặt hàng khi chưa xem xét số lượng, cho phép gửi sau khi xem xét (D12)', async () => {
      const don = await muaHangService.taoDonDatHang(
        chiNhanhId,
        adminId,
        'admin',
        {
          nccId,
          chiTietList: [
            {
              hangHoaId: hangSuaId,
              slDeXuat: 10,
              slDat: 10,
              donGiaDuKien: 25000,
              daXemXet: false, // Chưa xem xét
            },
          ],
        },
      );

      expect(don.id).toBeDefined();
      expect(don.trang_thai).toBe(TrangThaiDonHang.NHAP);
      expect(don.tong_tien).toBe(0);
      donDatId = don.id;

      // Chặn gửi khi da_xem_xet = false
      try {
        await muaHangService.guiDonDatHang(donDatId, {
          kenhGui: KenhGuiDon.ZALO,
        });
        expect.unreachable('Phải chặn gửi khi chưa xem xét số lượng');
      } catch (e: any) {
        expect(e.getResponse?.().maLoi).toBe('CHUA_XEM_XET_SO_LUONG');
      }

      // Quản lý xem xét và cập nhật đơn
      await muaHangService.capNhatDonDatHang(donDatId, 'admin', {
        daXemXetTatCa: true,
      });

      // Gửi đơn thành công qua kênh ZALO (D12)
      const guiRes = await muaHangService.guiDonDatHang(donDatId, {
        kenhGui: KenhGuiDon.ZALO,
      });
      expect(guiRes.trangThai).toBe(TrangThaiDonHang.DA_GUI);
      expect(guiRes.textTemplateZalo).toContain('Sữa tươi tiệt trùng Vinamilk 1L');
      expect(guiRes.pdfMetadata.tongTien).toBe(0);
    });

    it('FR-MH-03: Hủy đơn đặt hàng nháp khi chưa có phiếu nhận', async () => {
      const donTam = await muaHangService.taoDonDatHang(
        chiNhanhId,
        adminId,
        'admin',
        {
          nccId,
          chiTietList: [
            {
              hangHoaId: hangSuaId,
              slDat: 5,
              donGiaDuKien: 25000,
            },
          ],
        },
      );

      const huyRes = await muaHangService.huyDonDatHang(donTam.id);
      expect(huyRes.trangThai).toBe(TrangThaiDonHang.DA_HUY);
    });
  });

  // ============================================================================
  // 3. NHẬN HÀNG, ĐỐI SOÁT, CHỐNG TRÙNG & GẮN CẢNH BÁO TẠI LÔ (FR-MH-04, FR-MH-05, D11, D13)
  // ============================================================================
  describe('Module MuaHang: Nhận hàng, Đối soát & D11, D13', () => {
    it('FR-MH-04: Chặn nhận hàng thiếu số lô hoặc hạn sử dụng với nhóm bắt buộc (422 THIEU_LO_HAN)', async () => {
      try {
        await muaHangService.taoPhieuNhanHang(chiNhanhId, adminId, 'admin', {
          donDatHangId: donDatId,
          nccId,
          chiTietList: [
            {
              hangHoaId: hangSuaId,
              slThucNhan: 5,
              giaNhap: 25000,
              // Cố tình bỏ trống maLo và hanSuDung
            },
          ],
        });
        expect.unreachable('Phải ném lỗi 422 THIEU_LO_HAN');
      } catch (e: any) {
        expect(e.getStatus()).toBe(422);
        expect(e.getResponse?.().maLoi).toBe('THIEU_LO_HAN');
      }
    });

    it('FR-MH-04, D11, D13 & Idempotency: Nhận hàng đợt 1 vừa thiếu vừa lỗi, gắn mức cảnh báo tại lô và chống trùng Idempotency-Key', async () => {
      const hsd35Ngay = new Date(Date.now() + 35 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      const idemKey = `IDEM-PNH-${Date.now()}`;

      // Đặt 10 hộp, nhận đạt chuẩn 6 hộp, thiếu 3 hộp, hỏng/lỗi 1 hộp
      // Gắn mức cảnh báo riêng tại lô theo D11: mucCanhBao1 = 10 ngày, mucCanhBao2 = 40 ngày
      const phieu1 = await muaHangService.taoPhieuNhanHang(
        chiNhanhId,
        adminId,
        'admin',
        {
          donDatHangId: donDatId,
          nccId,
          chiTietList: [
            {
              hangHoaId: hangSuaId,
              slThucNhan: 6,
              slThieu: 3,
              slLoi: 1,
              loaiLoi: 'HONG',
              maLo: `LO-SUA-01-${Date.now()}`,
              hanSuDung: hsd35Ngay,
              mucCanhBao1: 10,
              mucCanhBao2: 40,
              giaNhap: 25000,
            },
          ],
        },
        idemKey,
      );

      expect(phieu1.ket_qua).toBe(KetQuaNhanHang.THIEU_VA_LOI);
      // Theo D13: vừa thiếu vừa hỏng ưu tiên trạng thái đơn là THIEU
      expect(phieu1.trangThaiDonHang).toBe(TrangThaiDonHang.THIEU);
      // Bước nhận hàng chưa có giá NCC -> tongTienNhap = 0
      expect(phieu1.tongTienNhap).toBe(0);
      phieuNhan1Id = phieu1.id;

      // Xác nhận hàng thiếu/lỗi -> Quản lý nhập giá NCC 25.000đ cho 6 hộp đạt chuẩn = 150.000đ
      await muaHangService.chotDoiSoatPhieuNhan(chiNhanhId, phieu1.id, 'admin', {});
      const dsP1 = await muaHangService.doiSoatPhieuNhan(phieu1.id);
      const kqGia1 = await muaHangService.nhapGiaPhieuNhan(chiNhanhId, phieu1.id, adminId, 'admin', {
        chiTietList: [{ chiTietId: dsP1.dongDoiSoat[0].chiTietId, donGia: 25000 }],
      });
      expect(kqGia1.tongTienHangDat).toBe(150000);

      // Gửi lại cùng Idempotency-Key -> trả kết quả cũ, không nhân đôi tồn kho hay phiếu
      const phieuTrung = await muaHangService.taoPhieuNhanHang(
        chiNhanhId,
        adminId,
        'admin',
        {
          donDatHangId: donDatId,
          nccId,
          chiTietList: [
            {
              hangHoaId: hangSuaId,
              slThucNhan: 6,
              slThieu: 3,
              slLoi: 1,
              maLo: `LO-SUA-01-${Date.now()}`,
              hanSuDung: hsd35Ngay,
              giaNhap: 25000,
            },
          ],
        },
        idemKey,
      );
      expect(phieuTrung.id).toBe(phieu1.id);

      // Kiểm tra lô hàng trong kho đã lưu đúng muc_canh_bao_1 = 10, muc_canh_bao_2 = 40 (D11)
      const danhSachLo = await khoService.layDanhSachLoHang(
        chiNhanhId,
        hangSuaId,
      );
      expect(danhSachLo.length).toBe(1);
      expect(danhSachLo[0].so_luong_ton).toBe(6);
      expect(danhSachLo[0].muc_canh_bao_1).toBe(10);
      expect(danhSachLo[0].muc_canh_bao_2).toBe(40);
      loSua1Id = danhSachLo[0].id;
    });

    it('FR-MH-07, FR-MH-05 & UR-MH-06: Yêu cầu giao bổ sung, nhận đợt 2 đủ hàng kèm 1 dòng SAI_HANG và cảnh báo biến động giá nhập', async () => {
      // Yêu cầu NCC giao bổ sung 4 hộp còn thiếu
      const boSungRes = await muaHangService.yeuCauBoSungDonHang(donDatId, {
        ghiChu: 'Giao bù 4 hộp sữa thiếu ở đợt 1',
      });
      expect(boSungRes.ghiChu).toContain('Giao bù 4 hộp');

      // Nhận đợt 2:
      // - 4 hộp sữa còn thiếu với hạn sử dụng sớm hơn (còn 8 ngày) và giá nhập tăng lên 30.000đ (+20% > ngưỡng 10%)
      // - 2 chai nước khoáng Lavie không nằm trong đơn đặt -> SAI_HANG (không cộng tồn)
      const hsd8Ngay = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

      const phieu2 = await muaHangService.taoPhieuNhanHang(
        chiNhanhId,
        adminId,
        'admin',
        {
          donDatHangId: donDatId,
          nccId,
          chiTietList: [
            {
              hangHoaId: hangSuaId,
              slThucNhan: 4,
              maLo: `LO-SUA-02-SOM-${Date.now()}`,
              hanSuDung: hsd8Ngay,
              mucCanhBao1: 10,
              mucCanhBao2: 30,
              giaNhap: 30000, // Tăng 20% so với 25.000đ -> sinh cảnh báo GIA_NHAP
            },
            {
              hangHoaId: hangSaiId,
              slThucNhan: 2,
              giaNhap: 4000,
            },
          ],
        },
      );

      // Tổng sữa đã nhập = 6 + 4 = 10 (đủ đơn đặt 10) -> đơn chuyển sang DU
      expect(phieu2.trangThaiDonHang).toBe(TrangThaiDonHang.DU);
      expect(phieu2.tongTienNhap).toBe(0);

      // Đối soát phiếu nhận 2 (FR-MH-05): phát hiện dòng SAI_HANG
      const doiSoat = await muaHangService.doiSoatPhieuNhan(phieu2.id);
      expect(doiSoat.coSaiHang).toBe(true);
      const dongSai = doiSoat.dongDoiSoat.find(
        (d) => d.hangHoaId === hangSaiId,
      );
      expect(dongSai?.laSaiHang).toBe(true);
      expect(dongSai?.deXuatTraHang).toBe(true);

      // Chốt đối soát & Quản lý nhập giá NCC 30.000đ cho 4 hộp sữa (tăng +20% -> sinh cảnh báo GIA_NHAP)
      await muaHangService.chotDoiSoatPhieuNhan(chiNhanhId, phieu2.id, 'admin', {});
      const dongSua2 = doiSoat.dongDoiSoat.find((d) => d.hangHoaId === hangSuaId)!;
      const kqGia2 = await muaHangService.nhapGiaPhieuNhan(chiNhanhId, phieu2.id, adminId, 'admin', {
        chiTietList: [{ chiTietId: dongSua2.chiTietId, donGia: 30000 }],
      });
      // Tiền nhập chỉ tính 4 hộp sữa (4 * 30.000 = 120.000), không tính hàng SAI_HANG
      expect(kqGia2.tongTienHangDat).toBe(120000);

      // Kiểm tra mặt hàng SAI_HANG không được cộng tồn kho
      const tonSai = await khoService.layTonKho(chiNhanhId, hangSaiId);
      expect(tonSai[0].tongTonCoSo).toBe(0);

      // Kiểm tra cảnh báo biến động giá nhập (GIA_NHAP) đã được tạo
      const canhBaoGia = await khoService.layDanhSachCanhBao(
        chiNhanhId,
        LoaiCanhBao.GIA_NHAP,
      );
      expect(canhBaoGia.some((c) => c.hang_hoa_id === hangSuaId)).toBe(true);
    });
  });

  // ============================================================================
  // 4. TRẢ HÀNG NCC & CÔNG NỢ NCC (FR-MH-06, FR-MH-08)
  // ============================================================================
  describe('Module MuaHang: Trả hàng & Công nợ NCC (FR-MH-06, FR-MH-08)', () => {
    it('FR-MH-06 & FR-MH-08: Trả hàng lỗi chưa vào tồn (không trừ kho) và trả 1 hộp từ lô đã vào tồn (trừ lô + giảm công nợ)', async () => {
      // Lập phiếu trả hàng ở trạng thái CHO_DUYET (xacNhanNgay = false)
      const phieuTra = await muaHangService.taoPhieuTraHang(
        chiNhanhId,
        'admin',
        {
          phieuNhanId: phieuNhan1Id,
          lyDo: 'Trả 1 hộp lỗi lúc nhận và trả bớt 1 hộp trong lô 1',
          xacNhanNgay: false,
          chiTietList: [
            {
              // Hàng lỗi lúc nhận chưa vào tồn (không truyền loHangId)
              hangHoaId: hangSuaId,
              soLuong: 1,
              lyDo: LyDoTraHang.LOI,
            },
            {
              // Hàng đã vào tồn ở lô 1 (truyền loHangId)
              hangHoaId: hangSuaId,
              loHangId: loSua1Id,
              soLuong: 1,
              lyDo: LyDoTraHang.LOI,
            },
          ],
        },
      );

      expect(phieuTra.trang_thai).toBe(TrangThaiPhieu.CHO_DUYET);

      // Xác nhận hoàn tất phiếu trả hàng
      const xacNhanRes = await muaHangService.xacNhanPhieuTraHang(
        chiNhanhId,
        phieuTra.id,
        'admin',
      );
      expect(xacNhanRes.trang_thai).toBe(TrangThaiPhieu.HOAN_TAT);
      // Chỉ trừ tiền công nợ cho 1 hộp đã vào tồn (25.000đ)
      expect(xacNhanRes.tongTienTra).toBe(25000);

      // Kiểm tra lô 1 đã giảm tồn từ 6 xuống 5
      const lo1 = await prisma.loHang.findUnique({ where: { id: loSua1Id } });
      expect(Number(lo1?.so_luong_ton)).toBe(5);

      // Kiểm tra công nợ NCC: Tổng ghi nợ (150.000 + 120.000 = 270.000) - Ghi giảm (25.000) = 245.000
      const congNo = await muaHangService.laySoCongNo(chiNhanhId, nccId);
      expect(congNo.tongGhiNo).toBe(270000);
      expect(congNo.tongGhiGiam).toBe(25000);
      expect(congNo.duNoHienTai).toBe(245000);

      const tongHop = await muaHangService.layTongHopCongNo(chiNhanhId);
      const nccItem = tongHop.danhSachNcc.find((n) => n.nccId === nccId);
      expect(nccItem?.duNoHienTai).toBe(245000);
    });
  });

  // ============================================================================
  // 5. KHO: FEFO KHÓA DÒNG, QUÉT HẠN THEO LÔ (D11), XỬ LÝ CẬN DATE (D14)
  // ============================================================================
  describe('Module Kho: Xuất kho FEFO, Quét hạn theo lô (D11) & Cận date (D14)', () => {
    it('FR-KHO-02: Xuất kho FEFO tự động ưu tiên lô có hạn sử dụng sớm hơn trước', async () => {
      // Hiện tại hangSuaId có 2 lô:
      // - Lô 2 (hạn còn 8 ngày): tồn 4 hộp
      // - Lô 1 (hạn còn 35 ngày): tồn 5 hộp
      // Khi xuất 6 hộp: phải lấy hết 4 hộp của Lô 2 (hạn sớm) trước, sau đó lấy 2 hộp của Lô 1!
      const phanBo = await prisma.$transaction(async (tx) => {
        return khoService.xuatKhoFefo(tx, chiNhanhId, {
          hangHoaId: hangSuaId,
          soLuongCanXuat: 6,
          chungTuLoai: 'HOA_DON_TEST',
          chungTuId: `HD-FEFO-${Date.now()}`,
          creatorName: 'admin',
        });
      });

      expect(phanBo.length).toBe(2);
      expect(phanBo[0].soLuongXuat).toBe(4); // Lô hạn sớm (8 ngày) xuất hết 4
      expect(phanBo[1].loHangId).toBe(loSua1Id);
      expect(phanBo[1].soLuongXuat).toBe(2); // Lô hạn xa (35 ngày) xuất 2, còn lại 3

      // Tổng tồn còn lại = 3 hộp (<= tonToiThieu 5) -> phải tự động sinh cảnh báo TON_THAP
      const canhBaoTon = await khoService.layDanhSachCanhBao(
        chiNhanhId,
        LoaiCanhBao.TON_THAP,
        false,
      );
      expect(canhBaoTon.some((c) => c.hang_hoa_id === hangSuaId)).toBe(true);
    });

    it('FR-KHO-02 (Concurrency): Hai yêu cầu đồng thời xuất lô cuối cùng -> 1 thành công, 1 báo 409 KHONG_DU_TON', async () => {
      // Hiện tại hangSuaId chỉ còn đúng 3 hộp ở loSua1Id.
      // Bắn 2 transaction song song, mỗi bên đòi xuất 2 hộp (tổng 4 > 3).
      const ketQuaSongSong = await Promise.allSettled([
        prisma.$transaction((tx) =>
          khoService.xuatKhoFefo(tx, chiNhanhId, {
            hangHoaId: hangSuaId,
            soLuongCanXuat: 2,
            chungTuLoai: 'HOA_DON_CONC_1',
            chungTuId: 'HD-C1',
          }),
        ),
        prisma.$transaction((tx) =>
          khoService.xuatKhoFefo(tx, chiNhanhId, {
            hangHoaId: hangSuaId,
            soLuongCanXuat: 2,
            chungTuLoai: 'HOA_DON_CONC_2',
            chungTuId: 'HD-C2',
          }),
        ),
      ]);

      const thanhCong = ketQuaSongSong.filter((r) => r.status === 'fulfilled');
      const thatBai = ketQuaSongSong.filter(
        (r) => r.status === 'rejected',
      ) as PromiseRejectedResult[];

      expect(thanhCong.length).toBe(1);
      expect(thatBai.length).toBe(1);
      expect(thatBai[0].reason.getResponse?.().maLoi).toBe('KHONG_DU_TON');

      // Tồn kho còn đúng 1 hộp, không bị âm
      const loSau = await prisma.loHang.findUnique({ where: { id: loSua1Id } });
      expect(Number(loSau?.so_luong_ton)).toBe(1);
    });

    it('FR-KHO-03 & D11: Job quét hạn sử dụng đọc muc_canh_bao_1/2 gắn trên từng Lô hàng và chạy lặp không tạo cảnh báo trùng', async () => {
      // Lô 1 hiện có hạn sử dụng còn 35 ngày, muc_canh_bao_1 = 10, muc_canh_bao_2 = 40 (do 35 <= 40 nên phải vào CAN_DATE_2)
      const resQuet1 = await khoService.jobQuetHanSuDung(chiNhanhId);
      expect(resQuet1.soLoCanDate2).toBeGreaterThanOrEqual(1);

      const loSauQuet1 = await prisma.loHang.findUnique({
        where: { id: loSua1Id },
      });
      expect(loSauQuet1?.trang_thai).toBe(TrangThaiLo.CAN_DATE_2);

      // Chạy lại job lần 2 ngay lập tức -> Idempotent, không tạo thêm cảnh báo CAN_DATE_2 trùng cho loSua1Id
      const soCanhBaoTruoc = await prisma.canhBao.count({
        where: {
          lo_hang_id: loSua1Id,
          loai: LoaiCanhBao.CAN_DATE,
          muc_do: 2,
        },
      });
      await khoService.jobQuetHanSuDung(chiNhanhId);
      const soCanhBaoSau = await prisma.canhBao.count({
        where: {
          lo_hang_id: loSua1Id,
          loai: LoaiCanhBao.CAN_DATE,
          muc_do: 2,
        },
      });
      expect(soCanhBaoSau).toBe(soCanhBaoTruoc);
      expect(soCanhBaoSau).toBe(1);

      // Cập nhật mức cảnh báo trực tiếp trên lô (D11): nâng mucCanhBao1 lên 36 ngày, mucCanhBao2 lên 45 ngày
      await khoService.capNhatMucCanhBaoLo(loSua1Id, {
        mucCanhBao1: 36,
        mucCanhBao2: 45,
      });

      // Quét lại -> lô chuyển tăng mức từ CAN_DATE_2 lên CAN_DATE_1
      await khoService.jobQuetHanSuDung(chiNhanhId);
      const loSauQuet2 = await prisma.loHang.findUnique({
        where: { id: loSua1Id },
      });
      expect(loSauQuet2?.trang_thai).toBe(TrangThaiLo.CAN_DATE_1);
    });

    it('FR-KHO-05, FR-KHO-06 & D14: Chặn hạ giá cận date dưới giá vốn khi chưa duyệt (422 DUOI_GIA_VON), cho phép khi Quản lý xác nhận', async () => {
      const phuongAn = await khoService.layPhuongAnCanDate(loSua1Id);
      expect(phuongAn.giaVon).toBe(25000);

      // Giá xả 18.000đ < giá vốn 25.000đ mà không bật choPhepDuoiGiaVon -> chặn 422 DUOI_GIA_VON
      try {
        await khoService.xuLyCanDate(chiNhanhId, 'admin', {
          loHangId: loSua1Id,
          phuongAn: 'HA_GIA',
          giaXaHang: 18000,
          choPhepDuoiGiaVon: false,
        });
        expect.unreachable('Phải chặn 422 DUOI_GIA_VON');
      } catch (e: any) {
        expect(e.getStatus()).toBe(422);
        expect(e.getResponse?.().maLoi).toBe('DUOI_GIA_VON');
      }

      // Quản lý xác nhận choPhepDuoiGiaVon = true -> tạo khuyến mãi xả hàng thành công
      const apDungRes = await khoService.xuLyCanDate(chiNhanhId, 'admin', {
        loHangId: loSua1Id,
        phuongAn: 'HA_GIA',
        giaXaHang: 18000,
        choPhepDuoiGiaVon: true,
        lyDo: 'Xả nhanh lô cận date mức 1 thu hồi dòng tiền',
      });
      expect(apDungRes.khuyenMaiId).toBeDefined();
      expect(apDungRes.choPhepDuoiGiaVon).toBe(true);

      // Kiểm tra theo dõi thu hồi vốn (FR-KHO-06)
      const thuHoiRes = await khoService.theoDoiThuHoiVonCanDate(loSua1Id);
      expect(thuHoiRes.loHangId).toBe(loSua1Id);
      expect(thuHoiRes.giaVonDonVi).toBe(25000);
    });
  });
});

