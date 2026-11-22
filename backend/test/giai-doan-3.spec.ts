import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as crypto from 'crypto';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { MuaHangService } from '../src/modules/mua-hang/mua-hang.service';
import { ThanhToanService } from '../src/modules/thanh-toan/thanh-toan.service';
import { CaLamViecService } from '../src/modules/ca-lam-viec/ca-lam-viec.service';
import { BanHangService } from '../src/modules/ban-hang/ban-hang.service';
import { SepayAdapter } from '../src/adapters/thanh-toan/sepay.adapter';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';
import {
  HinhThucDoiTra,
  LoaiBienDongDiem,
  LoaiCanhBao,
  LoaiHang,
  LoaiKhuyenMai,
  PhuongThucTT,
  TrangThaiCa,
  TrangThaiHoaDon,
  TrangThaiQR,
} from '@prisma/client';

describe('Giai đoạn 3: Bán Hàng POS, Thanh Toán SePay QR, Ca Làm Việc & Đổi Trả (CQ-01, CQ-02, D05, D14-D19)', () => {
  let prisma: PrismaService;
  let danhMucService: DanhMucService;
  let khoService: KhoService;
  let muaHangService: MuaHangService;
  let thanhToanService: ThanhToanService;
  let caLamViecService: CaLamViecService;
  let banHangService: BanHangService;

  let chiNhanhId: string;
  let adminId: string;
  let nhanVienId: string;
  let nhomId: string;
  let nccId: string;
  let hangCafeId: string;
  let donViCafeId: string;
  let caId: string;
  let qrTuDongId: string;
  let qrNoiDungCk: string;
  let hoaDon1Id: string;
  let kmToanChTamDungIds: string[] = [];

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    const realtimeGateway = new RealtimeGateway();
    const sepayAdapter = new SepayAdapter();

    danhMucService = new DanhMucService(prisma);
    khoService = new KhoService(prisma);
    muaHangService = new MuaHangService(prisma, khoService);
    thanhToanService = new ThanhToanService(
      prisma,
      sepayAdapter,
      realtimeGateway,
    );
    caLamViecService = new CaLamViecService(prisma, realtimeGateway);
    banHangService = new BanHangService(prisma, khoService, realtimeGateway);

    const cn = await prisma.chiNhanh.findFirst();
    chiNhanhId = cn!.id;

    const ad = await prisma.taiKhoan.findUnique({
      where: { ten_dang_nhap: 'admin' },
    });
    adminId = ad!.id;

    const vaiTroNv = await prisma.vaiTro.findUnique({
      where: { ma: 'NHAN_VIEN' },
    });
    const nv = await prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_tk: `NV_GD3_${Date.now()}`,
        ho_ten: 'Nhân viên Thu ngân GD3',
        ten_dang_nhap: `nv_gd3_${Date.now()}`,
        mat_khau_bam: ad!.mat_khau_bam,
        vai_tro_id: vaiTroNv!.id,
      },
    });
    nhanVienId = nv.id;

    // Tạo nhóm hàng, nhà cung cấp, mặt hàng và nhập tồn 10 hộp (giá vốn 40.000đ, giá bán 60.000đ)
    const nhom = await danhMucService.taoNhom(chiNhanhId, 'admin', {
      maNhom: `NH_GD3_${Date.now()}`,
      tenNhom: 'Đồ uống đóng hộp GD3',
      batBuocLo: true,
      batBuocHanDung: true,
    });
    nhomId = nhom.id;

    const ncc = await muaHangService.taoNcc(chiNhanhId, 'admin', {
      maNcc: `NCC_GD3_${Date.now()}`,
      tenNcc: 'Công ty Cà Phê Việt',
    });
    nccId = ncc.id;

    const sp = await danhMucService.taoHangHoa(chiNhanhId, 'admin', {
      maHang: `SP_CAFE_${Date.now()}`,
      tenHang: 'Cà phê rang xay cao cấp 500g',
      nhomHangId: nhomId,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Hộp',
      giaBan: 60000,
    });
    hangCafeId = sp.id;
    const dvCoSo = await prisma.donViQuyDoi.findFirstOrThrow({
      where: { hang_hoa_id: sp.id, la_co_so: true },
    });
    donViCafeId = dvCoSo.id;

    const hsd = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const pnGd3 = await muaHangService.taoPhieuNhanHang(
      chiNhanhId,
      adminId,
      'admin',
      {
        nccId,
        chiTietList: [
          {
            hangHoaId: hangCafeId,
            slThucNhan: 10,
            slLoi: 0,
            maLo: `LO-CAFE-${Date.now()}`,
            hanSuDung: hsd,
          },
        ],
      },
      `IDEM-PN-GD3-${Date.now()}`,
    );
    await muaHangService.chotDoiSoatPhieuNhan(chiNhanhId, pnGd3.id, 'admin', {});
    const dsGd3 = await muaHangService.doiSoatPhieuNhan(pnGd3.id);
    await muaHangService.nhapGiaPhieuNhan(chiNhanhId, pnGd3.id, adminId, 'admin', {
      chiTietList: [{ chiTietId: dsGd3.dongDoiSoat[0].chiTietId, donGia: 40000 }],
    });

    const dsKmToanCh = await prisma.khuyenMai.findMany({
      where: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: null,
        nhom_hang_id: null,
        trang_thai: 'HIEU_LUC',
      },
      select: { id: true },
    });
    kmToanChTamDungIds = dsKmToanCh.map((k) => k.id);
    if (kmToanChTamDungIds.length > 0) {
      await prisma.khuyenMai.updateMany({
        where: { id: { in: kmToanChTamDungIds } },
        data: { trang_thai: 'TAM_DUNG' },
      });
    }
  });

  afterAll(async () => {
    if (kmToanChTamDungIds.length > 0) {
      await prisma.khuyenMai.updateMany({
        where: { id: { in: kmToanChTamDungIds } },
        data: { trang_thai: 'HIEU_LUC' },
      });
    }
    await prisma.$disconnect();
  });

  // ============================================================================
  // 1. BẢN CHỤP DANH MỤC POS TĂNG DẦN (FR-DM-08)
  // ============================================================================
  describe('FR-DM-08: Bản chụp danh mục POS tăng dần', () => {
    it('Trả về đầy đủ hàng hóa, đơn vị quy đổi, khuyến mãi, cấu hình và mốc capNhatDen', async () => {
      const snapshot = await banHangService.layDanhMucPos(chiNhanhId);
      expect(snapshot.capNhatDen).toBeDefined();
      expect(
        snapshot.hangHoa.some((h) => h.id === hangCafeId && !h.daXoa),
      ).toBe(true);
      expect(snapshot.donVi.some((d) => d.id === donViCafeId)).toBe(true);
      expect(snapshot.cauHinh.length).toBeGreaterThanOrEqual(14);
    });
  });

  // ============================================================================
  // 2. CA LÀM VIỆC & CHẶN BÁN KHI CHƯA MỞ CA (FR-CA-01, FR-BH-02)
  // ============================================================================
  describe('FR-CA-01 & FR-BH-02: Mở ca làm việc & Kiểm tra ca khi bán', () => {
    it('Chặn chốt hóa đơn online khi chưa mở ca (409 CHUA_MO_CA)', async () => {
      await expect(
        banHangService.taoHoaDon(
          chiNhanhId,
          nhanVienId,
          'NHAN_VIEN',
          undefined,
          `IDEM-HD-CHUAMOCA-${Date.now()}`,
          {
            id: crypto.randomUUID(),
            maMay: 'POS-01',
            caId: crypto.randomUUID(),
            dong: [
              {
                hangHoaId: hangCafeId,
                donViId: donViCafeId,
                soLuong: 1,
                donGia: 60000,
              },
            ],
            thanhToan: [
              {
                phuongThuc: PhuongThucTT.TIEN_MAT,
                soTien: 60000,
                tienKhachDua: 60000,
              },
            ],
          },
        ),
      ).rejects.toMatchObject({
        response: { maLoi: 'CHUA_MO_CA' },
      });
    });

    it('FR-CA-01: Nhân viên mở ca thành công, chặn mở ca thứ 2 khi ca cũ đang mở, và Blind Close không lộ số hệ thống', async () => {
      const ca = await caLamViecService.moCa(chiNhanhId, nhanVienId, {
        quyDauCa: 500000,
        mayId: 'POS-01',
      });
      expect(ca.trangThai).toBe(TrangThaiCa.DANG_MO);
      expect(ca.quyDauCa).toBe(500000);
      caId = ca.id;

      // Chặn mở ca thứ 2 khi đang có ca DANG_MO
      await expect(
        caLamViecService.moCa(chiNhanhId, nhanVienId, {
          quyDauCa: 500000,
          mayId: 'POS-01',
        }),
      ).rejects.toMatchObject({
        response: { maLoi: 'TRANG_THAI_KHONG_HOP_LE' },
      });

      // Blind Close: khi ca đang mở, layCaHienTai không trả về dòng đối soát hệ thống
      const caHienTai = await caLamViecService.layCaHienTai(
        chiNhanhId,
        nhanVienId,
      );
      expect(caHienTai?.dongDoiSoat).toEqual([]);
    });
  });

  // ============================================================================
  // 3. THANH TOÁN SEPAY QR: TẠO QR, WEBHOOK TỰ ĐỘNG, CHỐNG TRÙNG & XÁC NHẬN TAY (FR-TT-01..04)
  // ============================================================================
  describe('FR-TT-01..04 & SRS 8.2: Thanh toán QR động & Webhook SePay', () => {
    it('FR-TT-01: Tạo QR động có Idempotency-Key chống tạo trùng', async () => {
      const idemKey = `IDEM-QR-1-${Date.now()}`;
      const qr1 = (await thanhToanService.taoQr(
        chiNhanhId,
        nhanVienId,
        idemKey,
        {
          soTien: 60000,
          mayId: 'POS-01',
        },
      )) as any;

      const qrLap = (await thanhToanService.taoQr(
        chiNhanhId,
        nhanVienId,
        idemKey,
        {
          soTien: 60000,
          mayId: 'POS-01',
        },
      )) as any;

      expect(qr1.id).toBe(qrLap.id);
      expect(qr1.noiDungCK).toMatch(/^ST[A-Z0-9]+$/);
      expect(qr1.maQR).toContain('https://vietqr.app/img?');
      expect(qr1.maQR).toContain('amount=60000');
      expect(qr1.maQR).toContain(`des=${qr1.noiDungCK}`);
      qrTuDongId = qr1.id;
      qrNoiDungCk = qr1.noiDungCK;
    });

    it('FR-TT-03 & SRS 8.2: Webhook SePay tự động khớp giao dịch QR và bỏ qua khi gửi trùng maGiaoDich', async () => {
      const webhookKey =
        process.env.SEPAY_WEBHOOK_KEY || 'sepay_webhook_secret_dev_key';
      const maGd = `SEPAY-TX-${Date.now()}`;

      const kq1 = await thanhToanService.xuLyWebhookSepay(
        `Apikey ${webhookKey}`,
        {
          id: maGd,
          transactionDate: new Date().toISOString(),
          accountNumber: '0123456789',
          content: `Chuyen khoan ${qrNoiDungCk} thanh toan`,
          transferAmount: 60000,
          transferType: 'in',
        },
      );

      expect(kq1.trangThaiKhop).toBe('DA_KHOP');
      expect(kq1.trungLap).toBe(false);

      // Gửi lại đúng giao dịch đó lần 2 -> không xử lý lặp
      const kq2 = await thanhToanService.xuLyWebhookSepay(
        `Apikey ${webhookKey}`,
        {
          id: maGd,
          transactionDate: new Date().toISOString(),
          accountNumber: '0123456789',
          content: `Chuyen khoan ${qrNoiDungCk} thanh toan`,
          transferAmount: 60000,
          transferType: 'in',
        },
      );
      expect(kq2.trungLap).toBe(true);

      const trangThaiQr = await thanhToanService.layTrangThaiQr(
        chiNhanhId,
        qrTuDongId,
      );
      expect(trangThaiQr.trangThai).toBe(TrangThaiQR.XAC_NHAN_TU_DONG);
    });

    it('FR-TT-04: Xác nhận tay QR bắt buộc phải có lý do (422 THIEU_LY_DO nếu trống)', async () => {
      const qrTay = (await thanhToanService.taoQr(
        chiNhanhId,
        nhanVienId,
        `IDEM-QR-TAY-${Date.now()}`,
        {
          soTien: 50000,
          mayId: 'POS-01',
        },
      )) as any;

      await expect(
        thanhToanService.xacNhanTayQr(chiNhanhId, nhanVienId, qrTay.id, {
          lyDo: '   ',
        }),
      ).rejects.toMatchObject({
        response: { maLoi: 'THIEU_LY_DO' },
      });

      const daXacNhan = await thanhToanService.xacNhanTayQr(
        chiNhanhId,
        nhanVienId,
        qrTay.id,
        {
          lyDo: 'Khách đã xuất trình biên lai chuyển khoản thành công trên app ngân hàng',
        },
      );
      expect(daXacNhan.trangThai).toBe(TrangThaiQR.XAC_NHAN_TAY);
      expect(daXacNhan.tuDong).toBe(false);
    });
  });

  // ============================================================================
  // 4. BÁN HÀNG CHIA PHƯƠNG THỨC, GIẢM GIÁ TAY (CQ-02), CHỐNG BÁN DƯỚI GIÁ VỐN & IN LẠI
  // ============================================================================
  describe('FR-BH-02..09 & CQ-02: Chốt hóa đơn, Giảm giá tay báo Quản lý, Giá vốn & In lại', () => {
    it('FR-BH-02 & FR-BH-09: Chốt hóa đơn chia 2 phương thức (Tiền mặt + QR), tự đăng ký khách & tích điểm, chống trùng Idempotency-Key', async () => {
      // Bán 2 hộp cà phê = 120.000đ, giảm giá tay nhân viên 5% (= 6.000đ) -> phải trả 114.000đ
      // Chia 2 phương thức: QR 60.000đ + Tiền mặt 54.000đ (khách đưa 100.000đ, thối 46.000đ)
      const hdUuid = crypto.randomUUID();
      const sdtKhach = `098${Date.now().toString().slice(-7)}`;

      const hd = (await banHangService.taoHoaDon(
        chiNhanhId,
        nhanVienId,
        'NHAN_VIEN',
        undefined,
        hdUuid,
        {
          id: hdUuid,
          maMay: 'POS-01',
          caId,
          khachHang: {
            soDienThoai: sdtKhach,
            hoTen: 'Khách Hàng Thân Thiết GD3',
          },
          dong: [
            {
              dongId: 'D1',
              hangHoaId: hangCafeId,
              donViId: donViCafeId,
              soLuong: 2,
              donGia: 60000,
            },
          ],
          giamTay: [
            {
              dongId: 'D1',
              loai: 'PHAN_TRAM',
              giaTri: 5,
              lyDo: 'Ưu đãi khách quen mở hàng đầu ca',
            },
          ],
          thanhToan: [
            {
              phuongThuc: PhuongThucTT.CHUYEN_KHOAN,
              soTien: 60000,
              qrId: qrTuDongId,
            },
            {
              phuongThuc: PhuongThucTT.TIEN_MAT,
              soTien: 54000,
              tienKhachDua: 100000,
            },
          ],
        },
      )) as any;

      expect(hd.soTienPhaiTra).toBe(114000);
      expect(hd.diemTich).toBe(11); // floor(114000 / 10000) = 11 điểm
      expect(hd.thanhToan).toHaveLength(2);
      hoaDon1Id = hd.id;

      // Gửi lại cùng Idempotency-Key -> trả về hóa đơn cũ, không trừ kho lần 2
      const hdLap = (await banHangService.taoHoaDon(
        chiNhanhId,
        nhanVienId,
        'NHAN_VIEN',
        undefined,
        hdUuid,
        {
          id: hdUuid,
          maMay: 'POS-01',
          caId,
          dong: [
            {
              hangHoaId: hangCafeId,
              donViId: donViCafeId,
              soLuong: 2,
              donGia: 60000,
            },
          ],
          thanhToan: [{ phuongThuc: PhuongThucTT.TIEN_MAT, soTien: 114000 }],
        },
      )) as any;
      expect(hdLap.id).toBe(hoaDon1Id);

      // CQ-02: Kiểm tra hệ thống đã tạo Cảnh báo GIAM_TAY cho Quản lý
      const canhBaoGiamTay = await prisma.canhBao.findFirst({
        where: {
          chi_nhanh_id: chiNhanhId,
          loai: LoaiCanhBao.GIAM_TAY,
          noi_dung: { contains: hd.maHd },
        },
      });
      expect(canhBaoGiamTay).toBeDefined();
    });

    it('FR-BH-03: Chặn nhân viên tự giảm vượt hạn mức 5% khi không có duyệt PIN và chặn bán dưới giá vốn (422 DUOI_GIA_VON)', async () => {
      // Nhân viên tự giảm 15% (> 5%) không có nguoiDuyetId -> 403 KHONG_DU_QUYEN
      await expect(
        banHangService.taoHoaDon(
          chiNhanhId,
          nhanVienId,
          'NHAN_VIEN',
          undefined,
          crypto.randomUUID(),
          {
            id: crypto.randomUUID(),
            maMay: 'POS-01',
            caId,
            dong: [
              {
                dongId: 'D1',
                hangHoaId: hangCafeId,
                donViId: donViCafeId,
                soLuong: 1,
                donGia: 60000,
              },
            ],
            giamTay: [
              {
                dongId: 'D1',
                loai: 'PHAN_TRAM',
                giaTri: 15,
                lyDo: 'Giảm vượt quyền nhân viên',
              },
            ],
            thanhToan: [{ phuongThuc: PhuongThucTT.TIEN_MAT, soTien: 51000 }],
          },
        ),
      ).rejects.toMatchObject({
        response: { maLoi: 'KHONG_DU_QUYEN' },
      });

      // Quản lý giảm số tiền 25.000đ làm giá bán còn 35.000đ < giá vốn 40.000đ -> 422 DUOI_GIA_VON
      await expect(
        banHangService.taoHoaDon(
          chiNhanhId,
          adminId,
          'QUAN_LY',
          adminId,
          crypto.randomUUID(),
          {
            id: crypto.randomUUID(),
            maMay: 'POS-01',
            caId,
            dong: [
              {
                dongId: 'D1',
                hangHoaId: hangCafeId,
                donViId: donViCafeId,
                soLuong: 1,
                donGia: 60000,
              },
            ],
            giamTay: [
              {
                dongId: 'D1',
                loai: 'SO_TIEN',
                giaTri: 25000,
                lyDo: 'Giảm sâu dưới giá vốn',
              },
            ],
            thanhToan: [{ phuongThuc: PhuongThucTT.TIEN_MAT, soTien: 35000 }],
          },
        ),
      ).rejects.toMatchObject({
        response: { maLoi: 'DUOI_GIA_VON' },
      });
    });

    it('FR-BH-06: In lại hóa đơn tăng so_lan_in, gắn chữ "Bản in lại" và không làm thay đổi doanh thu', async () => {
      const kqInLai = await banHangService.inLaiHoaDon(
        chiNhanhId,
        nhanVienId,
        hoaDon1Id,
      );
      expect(kqInLai.banInLai).toBe(true);
      expect(kqInLai.dongChuInLai).toBe('Bản in lại');
      expect(kqInLai.soLanIn).toBe(2);
    });

    it('NFR-02: Hai POS cùng bán lô cuối cùng đồng thời -> 1 thành công, 1 nhận 409 KHONG_DU_TON', async () => {
      // Hiện tồn còn 8 hộp (nhập 10, đã bán 2). Hai POS cùng lúc đặt mua mỗi bên 6 hộp
      const [kqPos1, kqPos2] = await Promise.allSettled([
        banHangService.taoHoaDon(
          chiNhanhId,
          nhanVienId,
          'NHAN_VIEN',
          undefined,
          crypto.randomUUID(),
          {
            id: crypto.randomUUID(),
            maMay: 'POS-01',
            caId,
            dong: [
              {
                hangHoaId: hangCafeId,
                donViId: donViCafeId,
                soLuong: 6,
                donGia: 60000,
              },
            ],
            thanhToan: [{ phuongThuc: PhuongThucTT.TIEN_MAT, soTien: 360000 }],
          },
        ),
        banHangService.taoHoaDon(
          chiNhanhId,
          nhanVienId,
          'NHAN_VIEN',
          undefined,
          crypto.randomUUID(),
          {
            id: crypto.randomUUID(),
            maMay: 'POS-02',
            caId,
            dong: [
              {
                hangHoaId: hangCafeId,
                donViId: donViCafeId,
                soLuong: 6,
                donGia: 60000,
              },
            ],
            thanhToan: [{ phuongThuc: PhuongThucTT.TIEN_MAT, soTien: 360000 }],
          },
        ),
      ]);

      const thanhCong = [kqPos1, kqPos2].filter((r) => r.status === 'fulfilled');
      const thatBai = [kqPos1, kqPos2].filter(
        (r) => r.status === 'rejected',
      ) as PromiseRejectedResult[];

      expect(thanhCong).toHaveLength(1);
      expect(thatBai).toHaveLength(1);
      expect(thatBai[0].reason?.response?.maLoi).toBe('KHONG_DU_TON');
    });
  });

  // ============================================================================
  // 5. ĐỔI TRẢ HÀNG HÓA, THU HỒI ĐIỂM TỚI SÀN 0 (D17) & HỦY HÓA ĐƠN (FR-DT-01..03)
  // ============================================================================
  describe('FR-DT-01..03 & D17: Đổi trả hàng hóa, thu hồi điểm tới sàn 0 & Hủy hóa đơn', () => {
    it('Chặn đổi trả vượt số lượng đã bán (409 KHONG_DU_TON) và thu hồi điểm tới sàn 0 khi khách đã tiêu bớt điểm (D17)', async () => {
      const traCuu = await banHangService.traCuuHoaDonGoc(
        chiNhanhId,
        hoaDon1Id,
      );
      const dongChiTietId = traCuu.chiTiet[0].id;

      // Chặn trả 3 hộp trong khi hóa đơn chỉ mua 2 hộp
      await expect(
        banHangService.taoPhieuDoiTra(
          chiNhanhId,
          nhanVienId,
          adminId,
          `IDEM-DT-LOI-${Date.now()}`,
          {
            hoaDonGocId: hoaDon1Id,
            hinhThuc: HinhThucDoiTra.HOAN_TIEN,
            lyDo: 'Khách trả quá số lượng mua',
            dong: [
              {
                chiTietHoaDonId: dongChiTietId,
                soLuong: 3,
                tinhTrangHang: 'CON_TOT',
              },
            ],
          },
        ),
      ).rejects.toMatchObject({
        response: { maLoi: 'KHONG_DU_TON' },
      });

      // Giả lập khách đã dùng bớt điểm chỉ còn 2 điểm trước khi trả 1 hộp (57.000đ -> cần thu hồi 5 điểm)
      const hdGoc = await prisma.hoaDon.findUniqueOrThrow({
        where: { id: hoaDon1Id },
      });
      await prisma.khachHang.update({
        where: { id: hdGoc.khach_hang_id! },
        data: { diem_hien_co: 2 },
      });

      const phieuDt = (await banHangService.taoPhieuDoiTra(
        chiNhanhId,
        nhanVienId,
        adminId,
        `IDEM-DT-OK-${Date.now()}`,
        {
          hoaDonGocId: hoaDon1Id,
          hinhThuc: HinhThucDoiTra.HOAN_TIEN,
          lyDo: 'Khách đổi ý trả lại 1 hộp còn nguyên tem',
          dong: [
            {
              chiTietHoaDonId: dongChiTietId,
              soLuong: 1,
              tinhTrangHang: 'CON_TOT',
            },
          ],
        },
      )) as any;

      expect(phieuDt.tongTienHoan).toBe(57000);
      expect(phieuDt.diemThuHoi).toBe(2); // Thu tới sàn 0
      expect(phieuDt.diemThieuChuaThuDuoc).toBe(3); // Thiếu 3 điểm được ghi vào lý do

      const khSau = await prisma.khachHang.findUniqueOrThrow({
        where: { id: hdGoc.khach_hang_id! },
      });
      expect(khSau.diem_hien_co).toBe(0);

      const lichSuThuHoi = await prisma.lichSuDiem.findFirst({
        where: {
          phieu_doi_tra_id: phieuDt.id,
          loai: LoaiBienDongDiem.THU_HOI_DIEM,
        },
      });
      expect(lichSuThuHoi?.ly_do).toContain('còn thiếu 3 điểm');
    });
  });

  // ============================================================================
  // 6. KẾT CA BLIND CLOSE, GIẢI TRÌNH VƯỢT NGƯỠNG (CQ-01) & ĐỒNG BỘ OFFLINE SAU KẾT CA (D19)
  // ============================================================================
  describe('FR-CA-02..06 (CQ-01) & D19: Kết ca Blind Close, Xác nhận chênh lệch & Đồng bộ Offline sau kết ca', () => {
    it('FR-CA-02..05 (CQ-01): Kết ca Blind Close có chênh lệch vượt ngưỡng 50.000đ chuyển CHO_XAC_NHAN, Quản lý xác nhận mới lập Biên bản và đặt DA_KET', async () => {
      // Quỹ đầu ca: 500.000đ + thu tiền mặt (54.000 + 360.000) - hoàn tiền mặt (57.000) = 857.000đ
      // Nhân viên đếm thực tế 750.000đ (lệch -107.000đ > ngưỡng 50.000đ)
      const kqKetCa = await caLamViecService.ketCa(
        chiNhanhId,
        nhanVienId,
        'NHAN_VIEN',
        caId,
        {
          tienDem: 750000,
        },
      );

      expect(kqKetCa.yeuCauGiaiTrinh).toBe(true);
      const dongTm = kqKetCa.dongDoiSoat.find(
        (d) => d.phuongThuc === PhuongThucTT.TIEN_MAT,
      )!;
      expect(dongTm.soTienHeThong).toBe(857000);
      expect(dongTm.chenhLech).toBe(-107000);

      // Thiếu lý do giải trình bị chặn 422 THIEU_LY_DO
      await expect(
        caLamViecService.giaiTrinhChenhLech(chiNhanhId, nhanVienId, caId, {
          dong: [],
        }),
      ).rejects.toMatchObject({
        response: { maLoi: 'THIEU_LY_DO' },
      });

      // Giải trình đầy đủ -> vì |-107.000| > 50.000đ nên ca chuyển sang CHO_XAC_NHAN
      const kqGiaiTrinh = await caLamViecService.giaiTrinhChenhLech(
        chiNhanhId,
        nhanVienId,
        caId,
        {
          dong: [
            {
              dongDoiSoatId: dongTm.id,
              lyDo: 'Nhầm mệnh giá khi thối tiền giờ cao điểm',
            },
          ],
        },
      );
      expect(kqGiaiTrinh.trangThai).toBe(TrangThaiCa.CHO_XAC_NHAN);
      expect(kqGiaiTrinh.coVuotNguong).toBe(true);

      // Quản lý xác nhận chênh lệch -> lập Biên bản kết ca và chuyển DA_KET
      const kqXacNhan = await caLamViecService.xacNhanChenhLech(
        chiNhanhId,
        adminId,
        caId,
        {
          dongId: dongTm.id,
          ghiChu: 'Đã kiểm tra camera và xác nhận chênh lệch ca',
        },
      );
      expect(kqXacNhan.trangThai).toBe(TrangThaiCa.DA_KET);
      expect(kqXacNhan.bienBanKetCa).toBeDefined();
    });

    it('D19: Hóa đơn Offline gửi đồng bộ sau khi ca gốc đã kết được ghi vào ca đang mở kèm cờ bo_sung_sau_ket_ca = true và cảnh báo Quản lý', async () => {
      // Mở ca mới cho cửa hàng
      const caMoi = await caLamViecService.moCa(chiNhanhId, nhanVienId, {
        quyDauCa: 500000,
        mayId: 'POS-01',
      });

      // Gửi hóa đơn offline có caId là ca cũ đã DA_KET
      const hdOffUuid = crypto.randomUUID();
      const hdOffline = (await banHangService.taoHoaDon(
        chiNhanhId,
        nhanVienId,
        'NHAN_VIEN',
        undefined,
        hdOffUuid,
        {
          id: hdOffUuid,
          maMay: 'POS-01',
          caId, // ca cũ đã kết!
          laDongBoOffline: true,
          dong: [
            {
              hangHoaId: hangCafeId,
              donViId: donViCafeId,
              soLuong: 1,
              donGia: 60000,
            },
          ],
          thanhToan: [
            {
              phuongThuc: PhuongThucTT.TIEN_MAT,
              soTien: 60000,
              tienKhachDua: 60000,
            },
          ],
        },
      )) as any;

      expect(hdOffline.caId).toBe(caMoi.id);
      expect(hdOffline.boSungSauKetCa).toBe(true);

      const baoCaoDoiSoat = await caLamViecService.layBaoCaoDoiSoatCa(
        chiNhanhId,
        caMoi.id,
      );
      expect(baoCaoDoiSoat.soHoaDonBoSungSauKetCa).toBe(1);
      expect(baoCaoDoiSoat.canhBaoBoSungSauKetCa).toBe(true);
    });

    it('FR-BH-02 & FR-DM-01/02: Chặn bán sản phẩm hoặc danh mục ở trạng thái Ngừng bán khi quét mã và tạo hóa đơn (400 SAN_PHAM_NGUNG_BAN / DANH_MUC_NGUNG_BAN)', async () => {
      const caDangMo = await prisma.caLamViec.findFirst({
        where: { chi_nhanh_id: chiNhanhId, trang_thai: TrangThaiCa.DANG_MO },
        orderBy: { thoi_gian_mo: 'desc' },
      });
      expect(caDangMo).toBeDefined();

      // 1. Chuyển sản phẩm sang NGUNG_BAN
      await danhMucService.capNhatHangHoa(hangCafeId, { trangThai: 'NGUNG_BAN' });
      const dvCafe = await prisma.donViQuyDoi.findUnique({ where: { id: donViCafeId } });
      const quetSpNgung = await danhMucService.quetMaVach(chiNhanhId, dvCafe!.ma_vach);
      expect(quetSpNgung.choPhepBan).toBe(false);
      expect(quetSpNgung.trangThai).toBe('NGUNG_BAN');
      expect(quetSpNgung.lyDoNgungBan).toContain('đã ngừng bán');

      await expect(
        banHangService.taoHoaDon(
          chiNhanhId,
          nhanVienId,
          'NHAN_VIEN',
          undefined,
          crypto.randomUUID(),
          {
            id: crypto.randomUUID(),
            maMay: 'POS-01',
            caId: caDangMo!.id,
            dong: [
              {
                dongId: 'D1',
                hangHoaId: hangCafeId,
                donViId: donViCafeId,
                soLuong: 1,
                donGia: 60000,
              },
            ],
            thanhToan: [{ phuongThuc: PhuongThucTT.TIEN_MAT, soTien: 60000 }],
          },
        ),
      ).rejects.toMatchObject({
        response: { maLoi: 'SAN_PHAM_NGUNG_BAN' },
      });

      // 2. Mở bán lại sản phẩm nhưng chuyển Danh mục cha sang NGUNG_BAN
      await danhMucService.capNhatHangHoa(hangCafeId, { trangThai: 'DANG_BAN' });
      await danhMucService.capNhatNhom(nhomId, { trangThai: 'NGUNG_BAN' });

      const quetNhomNgung = await danhMucService.quetMaVach(chiNhanhId, dvCafe!.ma_vach);
      expect(quetNhomNgung.choPhepBan).toBe(false);
      expect(quetNhomNgung.trangThaiNhom).toBe('NGUNG_BAN');
      expect(quetNhomNgung.lyDoNgungBan).toContain('Danh mục');

      await expect(
        banHangService.taoHoaDon(
          chiNhanhId,
          nhanVienId,
          'NHAN_VIEN',
          undefined,
          crypto.randomUUID(),
          {
            id: crypto.randomUUID(),
            maMay: 'POS-01',
            caId: caDangMo!.id,
            dong: [
              {
                dongId: 'D1',
                hangHoaId: hangCafeId,
                donViId: donViCafeId,
                soLuong: 1,
                donGia: 60000,
              },
            ],
            thanhToan: [{ phuongThuc: PhuongThucTT.TIEN_MAT, soTien: 60000 }],
          },
        ),
      ).rejects.toMatchObject({
        response: { maLoi: 'DANH_MUC_NGUNG_BAN' },
      });

      // Khôi phục lại trạng thái nhóm hàng DANG_BAN
      await danhMucService.capNhatNhom(nhomId, { trangThai: 'DANG_BAN' });
    });

    it('FR-KM-01 & FR-BH-03: Khuyến mãi toàn cửa hàng / theo danh mục / cùng ngày 00:00:00 tự động chọn mức giảm tốt nhất và lưu khuyen_mai_id vào hóa đơn', async () => {
      const caDangMo = await prisma.caLamViec.findFirst({
        where: { chi_nhanh_id: chiNhanhId, trang_thai: TrangThaiCa.DANG_MO },
        orderBy: { thoi_gian_mo: 'desc' },
      });
      expect(caDangMo).toBeDefined();

      // Chuỗi ngày hôm nay lúc 00:00:00 (mô phỏng DatePicker gửi lên)
      const homNayDauNgay = new Date();
      homNayDauNgay.setHours(0, 0, 0, 0);

      const tsKm = Date.now();
      // 1. Tạo khuyến mãi Toàn cửa hàng giảm 5% (kết thúc trong hôm nay lúc 00:00:00 -> phải được chuẩn hóa về 23:59:59.999)
      const kmToanCuaHang = await prisma.khuyenMai.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_km: `KM_TOAN_CH_5_${tsKm}`,
          ten_km: 'Giảm 5% Toàn cửa hàng',
          loai: LoaiKhuyenMai.GIAM_PHAN_TRAM,
          muc_giam: 5,
          ngay_bd: homNayDauNgay,
          ngay_kt: homNayDauNgay,
          ap_dung_theo_lo: false,
          trang_thai: 'HIEU_LUC',
          tao_boi: adminId,
        },
      });

      // 2. Tạo khuyến mãi Theo Nhóm hàng giảm 10% (mức giảm tốt hơn 5%)
      const kmTheoNhom = await prisma.khuyenMai.create({
        data: {
          chi_nhanh_id: chiNhanhId,
          ma_km: `KM_NHOM_10_${tsKm}`,
          ten_km: 'Giảm 10% Nhóm Đồ uống',
          loai: LoaiKhuyenMai.GIAM_PHAN_TRAM,
          muc_giam: 10,
          nhom_hang_id: nhomId,
          ngay_bd: homNayDauNgay,
          ngay_kt: homNayDauNgay,
          ap_dung_theo_lo: false,
          trang_thai: 'HIEU_LUC',
          tao_boi: adminId,
        },
      });

      // Bán 1 gói Cafe giá 60.000đ -> Hệ thống tự chọn KM_NHOM_10 (giảm 6.000đ, còn 54.000đ)
      const hdKmId = crypto.randomUUID();
      const kqHd = (await banHangService.taoHoaDon(
        chiNhanhId,
        nhanVienId,
        'NHAN_VIEN',
        undefined,
        hdKmId,
        {
          id: hdKmId,
          maMay: 'POS-01',
          caId: caDangMo!.id,
          dong: [
            {
              dongId: 'D1',
              hangHoaId: hangCafeId,
              donViId: donViCafeId,
              soLuong: 1,
              donGia: 60000,
            },
          ],
          thanhToan: [
            {
              phuongThuc: PhuongThucTT.TIEN_MAT,
              soTien: 54000,
              tienKhachDua: 54000,
            },
          ],
        },
      )) as any;

      expect(kqHd.tongThanhTienGoc).toBe(60000);
      expect(kqHd.tienGiam).toBe(6000);
      expect(kqHd.soTienPhaiTra).toBe(54000);
      expect(kqHd.chiTiet[0].khuyenMaiId).toBe(kmTheoNhom.id);
      expect(kqHd.chiTiet[0].tenKhuyenMai).toBe('Giảm 10% Nhóm Đồ uống');
      expect(kqHd.chiTiet[0].tienGiamKhuyenMai).toBe(6000);

      // Dọn dữ liệu KM vừa tạo để không ảnh hưởng test khác
      await prisma.khuyenMai.updateMany({
        where: { id: { in: [kmToanCuaHang.id, kmTheoNhom.id] } },
        data: { trang_thai: 'TAM_DUNG' },
      });
    });
  });
});
