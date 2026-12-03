import { describe, it, expect, beforeAll } from 'vitest';
import { randomUUID } from 'crypto';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { BanHangService } from '../src/modules/ban-hang/ban-hang.service';
import { ThanhToanService } from '../src/modules/thanh-toan/thanh-toan.service';
import { CaLamViecService } from '../src/modules/ca-lam-viec/ca-lam-viec.service';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';
import { SepayAdapter } from '../src/adapters/thanh-toan/sepay.adapter';
import {
  PhuongThucTT,
  TrangThaiCa,
  TrangThaiHoaDon,
  TrangThaiLo,
  TrangThaiXuLyChenhLech,
} from '@prisma/client';

describe('4 Tác vụ SePay QR tự lưu Hóa đơn & Quản lý Ca làm việc', () => {
  let prisma: PrismaService;
  let khoService: KhoService;
  let banHangService: BanHangService;
  let thanhToanService: ThanhToanService;
  let caService: CaLamViecService;
  let realtimeGateway: RealtimeGateway;

  let chiNhanhId: string;
  let nhanVienId: string;
  let quanLyId: string;
  let hangHoaId: string;
  let donViId: string;
  let giaBanSp: number;

  const suKienQrDaPhat: Array<{ maMay: string; payload: any }> = [];

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    realtimeGateway = {
      phatThanhToanQrXacNhan: (maMay: string, payload: any) => {
        suKienQrDaPhat.push({ maMay, payload });
      },
      phatCaChoXacNhan: () => undefined,
      phatCanhBaoGiamTay: () => undefined,
      phatCanhBaoQuanLy: () => undefined,
    } as unknown as RealtimeGateway;

    khoService = new KhoService(prisma);
    banHangService = new BanHangService(prisma, khoService, realtimeGateway);
    const sepayAdapter = new SepayAdapter();
    thanhToanService = new ThanhToanService(
      prisma,
      sepayAdapter,
      realtimeGateway,
      banHangService,
    );
    caService = new CaLamViecService(prisma, realtimeGateway);

    const cnMau = await prisma.chiNhanh.findFirstOrThrow();
    const dsTk = await prisma.taiKhoan.findMany({
      where: { chi_nhanh_id: cnMau.id },
      include: { vai_tro: true },
    });
    const qlMau = dsTk.find((t) => t.vai_tro.ma_vai_tro === 'QUAN_LY') ?? dsTk[0];

    // Tạo ChiNhanh & Tài khoản test riêng biệt để cách ly 100% khỏi KM toàn cửa hàng của các test song song
    const ts = Date.now();
    const cnRieng = await prisma.chiNhanh.create({
      data: {
        ma: `CN-SP-${ts.toString().slice(-6)}`,
        ten: `Chi nhánh test SePay ${ts}`,
        tao_boi: 'test',
      },
    });
    chiNhanhId = cnRieng.id;

    const ql = await prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_tk: `QL-SP-${ts.toString().slice(-6)}`,
        ho_ten: 'Quản lý test SePay',
        ten_dang_nhap: `sepay_ql_${ts}`,
        mat_khau_bam: qlMau.mat_khau_bam,
        vai_tro_id: qlMau.vai_tro_id,
      },
    });
    quanLyId = ql.id;

    const nv = await prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_tk: `NV-SP-${ts.toString().slice(-6)}`,
        ho_ten: 'Thu ngân test SePay',
        ten_dang_nhap: `sepay_nv_${ts}`,
        mat_khau_bam: qlMau.mat_khau_bam,
        vai_tro_id: qlMau.vai_tro_id,
      },
    });
    nhanVienId = nv.id;

    // Tạo nhóm hàng & sản phẩm test riêng trong chi nhánh cách ly
    const nhom = await prisma.nhomHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_nhom: `NH-SP-${ts.toString().slice(-6)}`,
        ten_nhom: `Nhóm test SePay ${ts}`,
        tao_boi: 'test',
      },
    });
    giaBanSp = 5000;
    const hh = await prisma.hangHoa.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        nhom_hang_id: nhom.id,
        ma_hang: `SP-SEPAY-${ts.toString().slice(-6)}`,
        ten_hang: `Sản phẩm test SePay ${ts}`,
        ten_khong_dau: `san pham test sepay ${ts}`,
        ma_vach: `893999${ts.toString().slice(-7)}`,
        don_vi_co_so: 'Chai',
        trang_thai: 'DANG_BAN',
        tao_boi: 'test',
        don_vi_quy_dois: {
          create: {
            ma_dv: `DV-SP-${ts.toString().slice(-6)}`,
            ten_dv: 'Chai',
            he_so_quy_doi: 1,
            ma_vach: `893999${ts.toString().slice(-7)}`,
            la_co_so: true,
            gia_ban: BigInt(giaBanSp),
            gia_nhap: BigInt(3000),
            tao_boi: 'test',
          },
        },
      },
      include: { don_vi_quy_dois: true },
    });
    hangHoaId = hh.id;
    donViId = hh.don_vi_quy_dois[0].id;

    await prisma.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: hangHoaId,
        ma_lo: `LO-SEPAY-${ts}`,
        han_su_dung: new Date(Date.now() + 120 * 86400_000),
        so_luong_ton: 50,
        gia_von: BigInt(Math.max(1000, Math.floor(giaBanSp * 0.6))),
        trang_thai: TrangThaiLo.CON_HAN,
        tao_boi: 'test',
      },
    });
  });

  it('1 & 2. Webhook SePay tự động lưu HoaDon (idempotent), trừ tồn FEFO và kết ca ghi nhận đủ doanh thu Tiền mặt + QR SePay', async () => {
    const ca = await caService.moCa(chiNhanhId, nhanVienId, {
      quyDauCa: 500000,
      mayId: 'POS-SEPAY-01',
    });

    const tonTruocAgg = await prisma.loHang.aggregate({
      where: { chi_nhanh_id: chiNhanhId, hang_hoa_id: hangHoaId },
      _sum: { so_luong_ton: true },
    });
    const tonTruoc = Number(tonTruocAgg._sum.so_luong_ton || 0);

    // 1a. Bán 1 đơn Tiền mặt (1 SP)
    const hdMat = (await banHangService.taoHoaDon(
      chiNhanhId,
      nhanVienId,
      'QUAN_LY',
      undefined,
      `idem-tm-${Date.now()}`,
      {
        id: randomUUID(),
        caId: ca.id,
        maMay: 'POS-SEPAY-01',
        dong: [{ hangHoaId, donViId, soLuong: 1, donGia: giaBanSp }],
        thanhToan: [
          { phuongThuc: PhuongThucTT.TIEN_MAT, soTien: giaBanSp, tienKhachDua: giaBanSp },
        ],
      },
    )) as { id: string; maHd: string };
    expect(hdMat.id).toBeTruthy();

    // 1b. Tạo QR SePay kèm dữ liệu hóa đơn (2 SP)
    const soTienQr = giaBanSp * 2;
    const qr = (await thanhToanService.taoQr(
      chiNhanhId,
      nhanVienId,
      `idem-qr-${Date.now()}`,
      {
        soTien: soTienQr,
        mayId: 'POS-SEPAY-01',
        hoaDon: {
          caId: ca.id,
          maMay: 'POS-SEPAY-01',
          dong: [{ hangHoaId, donViId, soLuong: 2, donGia: giaBanSp }],
        },
      },
    )) as { id: string; noiDungCK: string };

    // 1c. Bắn Webhook SePay khớp giao dịch (không cần POS gọi thêm POST /hoa-don)
    const maGdSepay = `SEPAY-TX-${Date.now()}`;
    const kqKhop = await thanhToanService.khopGiaoDichNganHang({
      maGiaoDich: maGdSepay,
      thoiGian: new Date(),
      soTien: soTienQr,
      noiDung: `Khach thanh toan ${qr.noiDungCK}`,
      loaiGiaoDich: 'VAO',
    });

    expect(kqKhop.trangThaiKhop).toBe('DA_KHOP');
    expect((kqKhop as any).hoaDonId).toBeTruthy();
    expect((kqKhop as any).maHoaDon).toBeTruthy();

    // Kiểm tra HoaDon đã được lưu chính thức trong DB + gắn đúng ca_id
    const hdQrDb = await prisma.hoaDon.findUnique({
      where: { id: (kqKhop as any).hoaDonId },
      include: { thanh_toans: true },
    });
    expect(hdQrDb).not.toBeNull();
    expect(hdQrDb?.trang_thai).toBe(TrangThaiHoaDon.DA_THANH_TOAN);
    expect(hdQrDb?.ca_id).toBe(ca.id);
    expect(hdQrDb?.thanh_toans[0]?.phuong_thuc).toBe(PhuongThucTT.CHUYEN_KHOAN);

    // Kiểm tra WebSocket đã phát kèm hoaDonId & maHoaDon
    expect(suKienQrDaPhat).toContainEqual(
      expect.objectContaining({
        maMay: 'POS-SEPAY-01',
        payload: expect.objectContaining({
          qrId: qr.id,
          hoaDonId: hdQrDb?.id,
          maHoaDon: hdQrDb?.ma_hd,
        }),
      }),
    );

    // Kiểm tra idempotent: bắn trùng mã giao dịch SePay không tạo hóa đơn thứ 2
    const kqLap = await thanhToanService.khopGiaoDichNganHang({
      maGiaoDich: maGdSepay,
      thoiGian: new Date(),
      soTien: soTienQr,
      noiDung: `Khach thanh toan ${qr.noiDungCK}`,
      loaiGiaoDich: 'VAO',
    });
    expect(kqLap.trungLap).toBe(true);

    // Kiểm tra tồn kho FEFO đã trừ đủ 1 + 2 = 3 sản phẩm
    const tonSauAgg = await prisma.loHang.aggregate({
      where: { chi_nhanh_id: chiNhanhId, hang_hoa_id: hangHoaId },
      _sum: { so_luong_ton: true },
    });
    expect(Number(tonSauAgg._sum.so_luong_ton || 0)).toBe(tonTruoc - 3);

    // 2. Kết ca khớp tiền mặt (500.000 + giaBanSp) -> kiểm tra ghi nhận đủ Tiền mặt + QR SePay
    const kqKetCa = await caService.ketCa(chiNhanhId, nhanVienId, 'QUAN_LY', ca.id, {
      tienDem: { tienMat: 500000 + giaBanSp },
    });
    expect(kqKetCa.trangThai).toBe(TrangThaiCa.DA_KET);
    expect(kqKetCa.doanhThuTienMat).toBe(giaBanSp);
    expect(kqKetCa.doanhThuChuyenKhoan).toBe(soTienQr);
    expect(kqKetCa.tongDoanhThuCa).toBe(giaBanSp + soTienQr);
    expect(kqKetCa.tienMatDuKien).toBe(500000 + giaBanSp);
    expect(kqKetCa.chenhLech).toBe(0);
    expect(kqKetCa.trangThaiXuLyChenhLech).toBe(TrangThaiXuLyChenhLech.KHONG_CHENH_LECH);
  });

  it('3 & 4. Đóng ca có chênh lệch bắt buộc lý do, bán hàng tiếp lưu vào ca sau khi ca cũ CHO_XAC_NHAN, và Quản lý cập nhật DA_TIM_DU', async () => {
    const caCu = await caService.moCa(chiNhanhId, nhanVienId, {
      quyDauCa: 500000,
      mayId: 'POS-SEPAY-02',
    });

    // Đóng ca thiếu 100.000đ (vượt ngưỡng 50.000đ) -> bước 1 yêu cầu giải trình
    const kq1 = await caService.ketCa(chiNhanhId, nhanVienId, 'QUAN_LY', caCu.id, {
      tienDem: { tienMat: 400000 },
    });
    expect(kq1.yeuCauGiaiTrinh).toBe(true);
    expect(kq1.chenhLech).toBe(-100000);

    // Nếu gọi giaiTrinhChenhLech thiếu lý do -> báo 422 THIEU_LY_DO
    await expect(
      caService.giaiTrinhChenhLech(chiNhanhId, nhanVienId, caCu.id, { dong: [] }),
    ).rejects.toThrow();

    // Nhập lý do chênh lệch -> ca chuyển CHO_XAC_NHAN, trangThaiXuLy = CHUA_XU_LY
    const dongTm = kq1.dongDoiSoat.find((d) => d.phuongThuc === PhuongThucTT.TIEN_MAT)!;
    const kqGiaiTrinh = await caService.giaiTrinhChenhLech(chiNhanhId, nhanVienId, caCu.id, {
      dong: [{ dongDoiSoatId: dongTm.id, lyDo: 'Thối nhầm tờ 100k cho khách' }],
    });
    expect(kqGiaiTrinh.trangThai).toBe(TrangThaiCa.CHO_XAC_NHAN);
    expect(kqGiaiTrinh.lyDoChenhLech).toContain('Thối nhầm tờ 100k');
    expect(kqGiaiTrinh.trangThaiXuLyChenhLech).toBe(TrangThaiXuLyChenhLech.CHUA_XU_LY);

    // Tác vụ 3: Dù gửi caId của ca cũ đang CHO_XAC_NHAN, giao dịch mới KHÔNG bị chặn mà tự lưu vào ca sau!
    const hdMoi = (await banHangService.taoHoaDon(
      chiNhanhId,
      nhanVienId,
      'QUAN_LY',
      undefined,
      `idem-ca-sau-${Date.now()}`,
      {
        id: randomUUID(),
        caId: caCu.id,
        maMay: 'POS-SEPAY-02',
        dong: [{ hangHoaId, donViId, soLuong: 1, donGia: giaBanSp }],
        thanhToan: [
          { phuongThuc: PhuongThucTT.TIEN_MAT, soTien: giaBanSp, tienKhachDua: giaBanSp },
        ],
      },
    )) as { id: string; caId?: string };

    const hdMoiDb = await prisma.hoaDon.findUniqueOrThrow({ where: { id: hdMoi.id } });
    expect(hdMoiDb.ca_id).not.toBe(caCu.id);

    // Ca cũ vẫn giữ nguyên trạng thái CHO_XAC_NHAN (đóng băng số liệu)
    const caCuDb = await prisma.caLamViec.findUniqueOrThrow({ where: { id: caCu.id } });
    expect(caCuDb.trang_thai).toBe(TrangThaiCa.CHO_XAC_NHAN);

    // Tác vụ 4: Quản lý cập nhật xử lý chênh lệch -> DA_XAC_NHAN_CHENH_LECH rồi sau đó tìm thấy -> DA_TIM_DU
    const kqXl1 = await caService.xuLyChenhLech(chiNhanhId, quanLyId, caCu.id, {
      trangThaiXuLyChenhLech: TrangThaiXuLyChenhLech.DA_XAC_NHAN_CHENH_LECH,
      ghiChuXuLyChenhLech: 'Xác nhận thiếu tạm thời, đang kiểm tra camera',
    });
    expect(kqXl1.trangThai).toBe(TrangThaiCa.DA_KET);
    expect(kqXl1.trangThaiXuLyChenhLech).toBe(TrangThaiXuLyChenhLech.DA_XAC_NHAN_CHENH_LECH);

    const kqXl2 = await caService.xuLyChenhLech(chiNhanhId, quanLyId, caCu.id, {
      trangThaiXuLyChenhLech: TrangThaiXuLyChenhLech.DA_TIM_DU,
      ghiChuXuLyChenhLech: 'Đã tìm đủ 100.000đ rơi dưới ngăn kéo',
    });
    expect(kqXl2.trangThaiXuLyChenhLech).toBe(TrangThaiXuLyChenhLech.DA_TIM_DU);
    expect(kqXl2.ghiChuXuLyChenhLech).toBe('Đã tìm đủ 100.000đ rơi dưới ngăn kéo');
  });

  it('3. Webhook SePay CLI thực tế: khớp mã từ payload.code/content (kể cả chuyển thừa tiền & có dấu gạch ngang) và ghi cảnh báo nhẹ thừa tiền cho Quản lý', async () => {
    const caHienTai = await caService.layCaHienTai(chiNhanhId, nhanVienId);
    const ca =
      caHienTai?.id
        ? { id: caHienTai.id }
        : await caService.moCa(chiNhanhId, nhanVienId, {
            quyDauCa: 200000,
            mayId: 'POS-SEPAY-CLI',
          });

    const soTienQr = giaBanSp;
    const qr = (await thanhToanService.taoQr(
      chiNhanhId,
      nhanVienId,
      `idem-qr-cli-${Date.now()}`,
      {
        soTien: soTienQr,
        mayId: 'POS-SEPAY-CLI',
        hoaDon: {
          caId: ca.id,
          maMay: 'POS-SEPAY-CLI',
          dong: [{ hangHoaId, donViId, soLuong: 1, donGia: giaBanSp }],
        },
      },
    )) as { id: string; noiDungCK: string };

    // Mô phỏng đúng payload SePay CLI thực tế (chuyển thừa 5.000đ, mã nằm trong code & content có dấu gạch ngang)
    const webhookKey = (
      process.env.SEPAY_WEBHOOK_KEY || 'sepay_webhook_secret_dev_key'
    ).trim();
    const maGdCli = `SEPAY-CLI-${Date.now()}`;
    const kq = await thanhToanService.xuLyWebhookSepay(`Apikey ${webhookKey}`, {
      id: maGdCli,
      gateway: 'MBBank',
      transactionDate: '2026-12-03 14:14:31',
      accountNumber: '30092005382',
      subAccount: '',
      code: qr.noiDungCK,
      content: `MBVCB-${qr.noiDungCK.toLowerCase()}-TT`,
      transferType: 'in',
      description: `Thanh toan ${qr.noiDungCK}`,
      transferAmount: soTienQr + 5000,
    });

    expect(kq.trangThaiKhop).toBe('DA_KHOP');
    expect((kq as any).hoaDonId).toBeTruthy();

    // Xác nhận trạng thái QR trả về qua API polling (GET /thanh-toan/qr/:id) đã đổi thành XAC_NHAN_TU_DONG
    const trangThaiQr = await thanhToanService.layTrangThaiQr(chiNhanhId, qr.id);
    expect(trangThaiQr.trangThai).toBe('XAC_NHAN_TU_DONG');
    expect(trangThaiQr.hoaDonId).toBe((kq as any).hoaDonId);

    // Xác nhận có thông báo nhẹ cho Quản lý về số tiền khách chuyển thừa
    const canhBaoThua = await prisma.canhBao.findFirst({
      where: {
        chi_nhanh_id: chiNhanhId,
        noi_dung: { contains: qr.noiDungCK },
        tieu_de: { contains: 'thừa tiền' },
      },
      orderBy: { tao_luc: 'desc' },
    });
    expect(canhBaoThua).not.toBeNull();
    expect(canhBaoThua?.noi_dung).toContain('thừa 5000');
  });
});