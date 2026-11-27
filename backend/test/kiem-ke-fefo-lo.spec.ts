import { describe, it, expect, beforeAll } from 'vitest';
import { randomUUID } from 'crypto';
import { lastValueFrom, of } from 'rxjs';
import { ConflictException, UnprocessableEntityException } from '@nestjs/common';
import {
  KieuKiemKe,
  PhuongThucTT,
  Prisma,
  TrangThaiLo,
  TrangThaiPhieu,
} from '@prisma/client';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import { KhoService } from '../src/modules/kho/kho.service';
import { KiemKeService } from '../src/modules/kiem-ke/kiem-ke.service';
import { BanHangService } from '../src/modules/ban-hang/ban-hang.service';
import { CaLamViecService } from '../src/modules/ca-lam-viec/ca-lam-viec.service';
import { BaoCaoPhanTichService } from '../src/modules/bao-cao/bao-cao-phan-tich.service';
import { TaiKhoanService } from '../src/modules/tai-khoan/tai-khoan.service';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';

describe('Kiểm kê theo Lô hàng FEFO, Chống NaN Decimal & Phân biệt Lệch lô FEFO vs Hao hụt thực tế', () => {
  let prisma: PrismaService;
  let khoService: KhoService;
  let kiemKeService: KiemKeService;
  let banHangService: BanHangService;
  let caService: CaLamViecService;
  let baoCaoService: BaoCaoPhanTichService;

  let chiNhanhId: string;
  let quanLyId: string;
  let caId: string;

  let hangHoaId: string;
  let donViCoSoId: string;
  let loACuHetTonId: string;
  let loBMoiConTonId: string;
  let loXQuaHanSauId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    const realtimeGateway = {
      phatThanhToanQrXacNhan: () => undefined,
      phatCaChoXacNhan: () => undefined,
      phatCanhBaoGiamTay: () => undefined,
      phatCanhBaoQuanLy: () => undefined,
    } as unknown as RealtimeGateway;

    khoService = new KhoService(prisma);
    kiemKeService = new KiemKeService(prisma, khoService);
    banHangService = new BanHangService(prisma, khoService, realtimeGateway);
    caService = new CaLamViecService(prisma, realtimeGateway);
    baoCaoService = new BaoCaoPhanTichService(prisma);

    const cnMau = await prisma.chiNhanh.findFirstOrThrow();
    const qlMau = await prisma.taiKhoan.findFirstOrThrow({
      where: { chi_nhanh_id: cnMau.id },
    });

    const ts = Date.now();
    const cnRieng = await prisma.chiNhanh.create({
      data: {
        ma: `CN-KK-${ts.toString().slice(-6)}`,
        ten: `Chi nhánh test Kiểm kê FEFO ${ts}`,
        tao_boi: 'test',
      },
    });
    chiNhanhId = cnRieng.id;

    const ql = await prisma.taiKhoan.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_tk: `QL-KK-${ts.toString().slice(-6)}`,
        ho_ten: 'Quản lý Kiểm Kê FEFO',
        ten_dang_nhap: `ql_kiemke_${ts}`,
        mat_khau_bam: qlMau.mat_khau_bam,
        vai_tro_id: qlMau.vai_tro_id,
      },
    });
    quanLyId = ql.id;

    const ca = await caService.moCa(chiNhanhId, quanLyId, {
      quyDauCa: 500000,
      mayId: 'POS-KK-FEFO-01',
    });
    caId = ca.id;

    const nhom = await prisma.nhomHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_nhom: `NH-KK-${ts.toString().slice(-6)}`,
        ten_nhom: `Sữa thanh trùng FEFO ${ts}`,
        kieu_kiem_ke: KieuKiemKe.CHI_TIET,
        muc_canh_bao_1: 7,
        muc_canh_bao_2: 15,
        tao_boi: 'test',
      },
    });

    const maVach = `893666${ts.toString().slice(-7)}`;
    const hh = await prisma.hangHoa.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        nhom_hang_id: nhom.id,
        ma_hang: `SP-KK-${ts.toString().slice(-6)}`,
        ten_hang: `Sữa tươi thanh trùng test FEFO ${ts}`,
        ten_khong_dau: `sua tuoi thanh trung test fefo ${ts}`,
        ma_vach: maVach,
        don_vi_co_so: 'Hộp',
        ton_toi_thieu: 3,
        trang_thai: 'DANG_BAN',
        tao_boi: 'test',
        don_vi_quy_dois: {
          create: [
            {
              ma_dv: `DV-HOP-${ts.toString().slice(-6)}`,
              ten_dv: 'Hộp',
              he_so_quy_doi: 1,
              ma_vach: maVach,
              la_co_so: true,
              gia_ban: BigInt(30000),
              gia_nhap: BigInt(20000),
              tao_boi: 'test',
            },
          ],
        },
      },
      include: { don_vi_quy_dois: true },
    });
    hangHoaId = hh.id;
    donViCoSoId = hh.don_vi_quy_dois[0].id;

    // Lô A (cũ, cận hạn còn 5 ngày): hệ thống đã trừ về 0 do FEFO khi khách lấy nhầm lô mới
    const loA = await prisma.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: hangHoaId,
        ma_lo: `LO-A-CU-${ts.toString().slice(-5)}`,
        ngay_nhap: new Date(Date.now() - 20 * 86400_000),
        han_su_dung: new Date(Date.now() + 5 * 86400_000),
        muc_canh_bao_1: 7,
        muc_canh_bao_2: 15,
        so_luong_ton: 0,
        gia_von: BigInt(18000),
        trang_thai: TrangThaiLo.CON_HAN,
        tao_boi: 'test',
      },
    });
    loACuHetTonId = loA.id;

    // Lô B (mới, hạn xa 90 ngày): hệ thống đang ghi còn 10 Hộp, nhưng thực tế trên kệ chỉ còn 7 Hộp
    const loB = await prisma.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: hangHoaId,
        ma_lo: `LO-B-MOI-${ts.toString().slice(-5)}`,
        ngay_nhap: new Date(Date.now() - 2 * 86400_000),
        han_su_dung: new Date(Date.now() + 90 * 86400_000),
        muc_canh_bao_1: 7,
        muc_canh_bao_2: 15,
        so_luong_ton: 10,
        gia_von: BigInt(20000),
        trang_thai: TrangThaiLo.CON_HAN,
        tao_boi: 'test',
      },
    });
    loBMoiConTonId = loB.id;

    // Lô X (đã hết tồn = 0 VÀ quá hạn cách đây 45 ngày > 30 ngày): phải tự loại khỏi bảng kiểm kê để gọn kệ
    const loX = await prisma.loHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        hang_hoa_id: hangHoaId,
        ma_lo: `LO-X-CU45D-${ts.toString().slice(-5)}`,
        ngay_nhap: new Date(Date.now() - 90 * 86400_000),
        han_su_dung: new Date(Date.now() - 45 * 86400_000),
        so_luong_ton: 0,
        gia_von: BigInt(17000),
        trang_thai: TrangThaiLo.HET_HAN,
        tao_boi: 'test',
      },
    });
    loXQuaHanSauId = loX.id;
  });

  it('1. TransformInterceptor chuyển đổi chính xác Prisma.Decimal, BigInt & object {s,e,d} thành number hữu hạn (không bao giờ NaN)', async () => {
    const interceptor = new TransformInterceptor();
    const res = await lastValueFrom(
      interceptor.intercept({} as any, {
        handle: () =>
          of({
            sl_so_sach: new Prisma.Decimal('12.5'),
            ton_chot: new Prisma.Decimal(0),
            gia_von: BigInt(25000),
            cloned_decimal: { s: 1, e: 1, d: [10] },
          }),
      }),
    );

    expect(res.thanhCong).toBe(true);
    expect(res.duLieu.sl_so_sach).toBe(12.5);
    expect(res.duLieu.ton_chot).toBe(0);
    expect(res.duLieu.gia_von).toBe(25000);
    expect(res.duLieu.cloned_decimal).toBe(10);
    expect(Number.isNaN(Number(res.duLieu.sl_so_sach))).toBe(false);
  });

  it('2. Kiểm kê CHI_TIET nạp cả Lô A (tồn = 0 còn hạn) & Lô B (tồn = 10), loại bỏ Lô X quá hạn > 30 ngày, trả về Tồn hệ thống kiểu number chuẩn', async () => {
    const phieu = await kiemKeService.taoPhieuKiemKe(
      chiNhanhId,
      quanLyId,
      'Quản lý Kiểm Kê FEFO',
      { loaiKiemKe: KieuKiemKe.CHI_TIET, khuVuc: 'Tủ mát sữa' },
    );

    const dsDong = phieu.chi_tiet_kiem_kes;
    const loIds = dsDong.map((d: any) => d.lo_hang_id);

    expect(loIds).toContain(loACuHetTonId);
    expect(loIds).toContain(loBMoiConTonId);
    expect(loIds).not.toContain(loXQuaHanSauId);

    for (const dong of dsDong) {
      expect(typeof dong.sl_so_sach).toBe('number');
      expect(typeof dong.tonHeThong).toBe('number');
      expect(Number.isNaN(dong.sl_so_sach)).toBe(false);
      expect(Number.isNaN(dong.chenh_lech)).toBe(false);
    }

    const dongLoA = dsDong.find((d: any) => d.lo_hang_id === loACuHetTonId);
    const dongLoB = dsDong.find((d: any) => d.lo_hang_id === loBMoiConTonId);
    expect(dongLoA.tonHeThong).toBe(0);
    expect(dongLoB.tonHeThong).toBe(10);

    // Điều chỉnh lệch lô FEFO: Lô A từ 0 -> 3 (+3), Lô B từ 10 -> 7 (-3) => Tổng tồn SP vẫn là 10!
    const kqCanBang = await kiemKeService.canBangKhoTuPhieuKiemKe(
      chiNhanhId,
      phieu.id,
      quanLyId,
      'Quản lý Kiểm Kê FEFO',
      {
        lyDo: 'Khách lấy lô date mới (lệch lô FEFO)',
        dong: [
          {
            id: dongLoA.id,
            hangHoaId,
            loHangId: loACuHetTonId,
            slThucTe: 3,
            ghiChu: 'Còn 3 hộp lô cũ trên kệ trong',
          },
          {
            id: dongLoB.id,
            hangHoaId,
            loHangId: loBMoiConTonId,
            slThucTe: 7,
            ghiChu: 'Khách lấy trước 3 hộp lô mới',
          },
        ],
      },
      `idem-cb-fefo-${Date.now()}`,
    );

    expect(kqCanBang.phieuKiemKe.trang_thai).toBe(TrangThaiPhieu.HOAN_TAT);
    expect(kqCanBang.phieuDieuChinh?.trang_thai).toBe(TrangThaiPhieu.HOAN_TAT);
    expect(kqCanBang.chiTietBienDong).toHaveLength(2);

    // Đối chiếu Trước -> Sau trong chi tiết phiếu điều chỉnh
    const chiTietPdc = await kiemKeService.layChiTietPhieuDieuChinh(
      chiNhanhId,
      kqCanBang.phieuDieuChinh!.id,
    );
    const bdA = chiTietPdc.chi_tiet_dieu_chinhs.find(
      (x: any) => x.lo_hang_id === loACuHetTonId,
    );
    const bdB = chiTietPdc.chi_tiet_dieu_chinhs.find(
      (x: any) => x.lo_hang_id === loBMoiConTonId,
    );
    expect(bdA).toMatchObject({ tonTruoc: 0, tonSau: 3, chenhLech: 3 });
    expect(bdB).toMatchObject({ tonTruoc: 10, tonSau: 7, chenhLech: -3 });

    // Kiểm tra DB thực tế của 2 lô hàng, sổ BienDongTon & Cảnh báo cận hạn
    const [loASau, loBSau, bienDongs, canhBaoCanDate] = await Promise.all([
      prisma.loHang.findUniqueOrThrow({ where: { id: loACuHetTonId } }),
      prisma.loHang.findUniqueOrThrow({ where: { id: loBMoiConTonId } }),
      prisma.bienDongTon.findMany({
        where: {
          chi_nhanh_id: chiNhanhId,
          chung_tu_id: kqCanBang.phieuDieuChinh!.id,
        },
      }),
      prisma.canhBao.findFirst({
        where: {
          chi_nhanh_id: chiNhanhId,
          lo_hang_id: loACuHetTonId,
          loai: 'CAN_DATE',
        },
      }),
    ]);

    expect(Number(loASau.so_luong_ton)).toBe(3);
    expect(loASau.trang_thai).toBe(TrangThaiLo.CAN_DATE_1);
    expect(Number(loBSau.so_luong_ton)).toBe(7);
    expect(loBSau.trang_thai).toBe(TrangThaiLo.CON_HAN);
    expect(bienDongs).toHaveLength(2);
    expect(
      bienDongs.every((b) => b.chung_tu_loai === 'DIEU_CHINH_KIEM_KE'),
    ).toBe(true);
    expect(canhBaoCanDate).not.toBeNull();
  });

  it('3. Sau khi phục hồi Lô A (0 -> 3), bán 2 Hộp theo FEFO phải trừ đúng Lô A cận hạn trước (3 -> 1), giữ nguyên Lô B = 7', async () => {
    await banHangService.taoHoaDon(
      chiNhanhId,
      quanLyId,
      'QUAN_LY',
      undefined,
      `idem-hd-fefo-sau-kk-${Date.now()}`,
      {
        id: randomUUID(),
        caId,
        maMay: 'POS-KK-FEFO-01',
        dong: [
          {
            hangHoaId,
            donViId: donViCoSoId,
            soLuong: 2,
            donGia: 30000,
          },
        ],
        thanhToan: [
          { phuongThuc: PhuongThucTT.TIEN_MAT, soTien: 60000, tienKhachDua: 60000 },
        ],
      },
    );

    const [loASauBan, loBSauBan] = await Promise.all([
      prisma.loHang.findUniqueOrThrow({ where: { id: loACuHetTonId } }),
      prisma.loHang.findUniqueOrThrow({ where: { id: loBMoiConTonId } }),
    ]);
    expect(Number(loASauBan.so_luong_ton)).toBe(1);
    expect(Number(loBSauBan.so_luong_ton)).toBe(7);
  });

  it('4. Báo cáo Tồn kho & P&L: Lệch lô FEFO thuần (+3 / -3 = 0) ghi Hao hụt mất hàng = 0 đ; khi thiếu hụt thật (-2 Hộp) mới tính đúng giá vốn hao hụt', async () => {
    const homNayIso = new Date(Date.now() + 7 * 3600_000)
      .toISOString()
      .slice(0, 10);

    // Trước khi có hao hụt thật: dù Lô A (+3 * 18k) và Lô B (-3 * 20k) khác giá vốn, tổng SL sản phẩm lệch ròng = 0 => Hao hụt kiểm kê = 0 đ!
    const [bcKho1, bcTaiChinh1] = await Promise.all([
      baoCaoService.baoCaoTonKhoKiemKe(chiNhanhId, {
        tuNgay: homNayIso,
        denNgay: homNayIso,
      }),
      baoCaoService.baoCaoTaiChinhLaiLo(chiNhanhId, {
        tuNgay: homNayIso,
        denNgay: homNayIso,
      }),
    ]);
    expect(bcKho1.kiemKeHaoHut.giaTriThieu).toBe(0);
    expect(bcTaiChinh1.tongHop.haoHutKiemKe).toBe(0);

    // Đợt kiểm kê thứ 2 phát hiện thiếu hụt thật: Lô B mất 2 Hộp (7 -> 5 => -2 * 20.000đ = 40.000đ) + kiểm tra Idempotency-Key chống tạo trùng
    const phieuKk2 = await kiemKeService.taoPhieuKiemKe(
      chiNhanhId,
      quanLyId,
      'Quản lý Kiểm Kê FEFO',
      { loaiKiemKe: KieuKiemKe.CHI_TIET, khuVuc: 'Tủ mát sữa đợt 2' },
    );
    const dongLoB2 = phieuKk2.chi_tiet_kiem_kes.find(
      (d: any) => d.lo_hang_id === loBMoiConTonId,
    );
    await kiemKeService.capNhatDongKiemKe(
      chiNhanhId,
      phieuKk2.id,
      'Quản lý Kiểm Kê FEFO',
      [
        {
          id: dongLoB2.id,
          hangHoaId,
          loHangId: loBMoiConTonId,
          slThucTe: 5,
          ghiChu: 'Vỡ hỏng 2 hộp sữa lô mới',
        },
      ],
    );

    const idemKey = `idem-pdc-haohut-${Date.now()}`;
    const pdc1 = await kiemKeService.taoPhieuDieuChinh(
      chiNhanhId,
      quanLyId,
      'Quản lý Kiểm Kê FEFO',
      {
        phieuKiemKeId: phieuKk2.id,
        lyDo: 'Vỡ hỏng 2 hộp sữa lô mới khi xếp kệ',
      },
      idemKey,
    );
    const pdcTrung = await kiemKeService.taoPhieuDieuChinh(
      chiNhanhId,
      quanLyId,
      'Quản lý Kiểm Kê FEFO',
      {
        phieuKiemKeId: phieuKk2.id,
        lyDo: 'Vỡ hỏng 2 hộp sữa lô mới khi xếp kệ',
      },
      idemKey,
    );
    expect(pdcTrung.id).toBe(pdc1.id);

    await kiemKeService.duyetPhieuDieuChinh(
      chiNhanhId,
      pdc1.id,
      quanLyId,
      'Quản lý Kiểm Kê FEFO',
    );

    const [bcKho2, bcTaiChinh2] = await Promise.all([
      baoCaoService.baoCaoTonKhoKiemKe(chiNhanhId, {
        tuNgay: homNayIso,
        denNgay: homNayIso,
      }),
      baoCaoService.baoCaoTaiChinhLaiLo(chiNhanhId, {
        tuNgay: homNayIso,
        denNgay: homNayIso,
      }),
    ]);
    expect(bcKho2.kiemKeHaoHut.giaTriThieu).toBe(40000);
    expect(bcTaiChinh2.tongHop.haoHutKiemKe).toBe(40000);
  });

  it('5. Edge cases: Chặn 422 THIEU_LY_DO khi thiếu lý do điều chỉnh & Chặn 409 KHONG_DU_TON nếu trừ lô xuống âm', async () => {
    await expect(
      kiemKeService.taoPhieuDieuChinh(chiNhanhId, quanLyId, 'Quản lý', {
        lyDo: '   ',
        dong: [{ hangHoaId, loHangId: loBMoiConTonId, chenhLech: -1 }],
      }),
    ).rejects.toThrow(UnprocessableEntityException);

    // Lô A hiện còn 1 Hộp, lập phiếu trừ -5 Hộp -> khi duyệt phải bị chặn 409 KHONG_DU_TON và rollback
    const pdcAm = await kiemKeService.taoPhieuDieuChinh(
      chiNhanhId,
      quanLyId,
      'Quản lý',
      {
        lyDo: 'Test chặn âm tồn lô',
        dong: [{ hangHoaId, loHangId: loACuHetTonId, chenhLech: -5 }],
      },
    );

    await expect(
      kiemKeService.duyetPhieuDieuChinh(
        chiNhanhId,
        pdcAm.id,
        quanLyId,
        'Quản lý',
      ),
    ).rejects.toThrow(ConflictException);

    const loAKiemTra = await prisma.loHang.findUniqueOrThrow({
      where: { id: loACuHetTonId },
    });
    expect(Number(loAKiemTra.so_luong_ton)).toBe(1);
  });

  it('6. Chuẩn hóa 1 luồng Kiểm kê duy nhất (FEFO): truyền NHANH hoặc bỏ trống đều sinh phiếu CHI_TIET đầy đủ lô', async () => {
    const khLegacy = await kiemKeService.taoKeHoachKiemKe(
      chiNhanhId,
      quanLyId,
      'Quản lý',
      {
        ngayBatDau: new Date().toISOString().slice(0, 10),
        loaiKiemKe: KieuKiemKe.NHANH,
        khuVuc: 'Test gộp kiểm kê',
      },
    );
    expect(khLegacy.loai_kiem_ke).toBe(KieuKiemKe.CHI_TIET);

    const phieuThongNhat = await kiemKeService.taoPhieuKiemKe(
      chiNhanhId,
      quanLyId,
      'Quản lý',
      { loaiKiemKe: KieuKiemKe.NHANH },
    );
    expect(phieuThongNhat.ke_hoach?.loai_kiem_ke).toBe(KieuKiemKe.CHI_TIET);
    const cacDongSp = phieuThongNhat.chi_tiet_kiem_kes.filter(
      (d) => d.hang_hoa_id === hangHoaId,
    );
    expect(cacDongSp.length).toBeGreaterThanOrEqual(2);
    expect(cacDongSp.every((d) => Boolean(d.lo_hang_id))).toBe(true);
  });

  it('7. Ràng buộc Kết ca trước khi Đăng xuất POS (409 DANG_MO_CA khi có X-May-Id; cho phép sau khi kết ca)', async () => {
    const taiKhoanService = new TaiKhoanService(prisma);

    // Đang có ca mở (caId) trên POS -> đăng xuất từ POS (có X-May-Id) bị chặn 409 DANG_MO_CA
    await expect(
      taiKhoanService.dangXuat(quanLyId, 'POS-KK-FEFO-01'),
    ).rejects.toThrow(ConflictException);

    try {
      await taiKhoanService.dangXuat(quanLyId, 'POS-KK-FEFO-01');
    } catch (err: any) {
      expect(err.getResponse()).toMatchObject({
        maLoi: 'DANG_MO_CA',
      });
      expect(String(err.getResponse().thongDiep)).toContain(
        'Vui lòng thực hiện kết ca trước khi đăng xuất',
      );
    }

    // Cổng Quản trị (không gửi X-May-Id) vẫn đăng xuất độc lập bình thường
    const kqAdmin = await taiKhoanService.dangXuat(quanLyId);
    expect(kqAdmin.thongDiep).toBe('Đăng xuất thành công');

    // Sau khi hoàn tất kết ca (kèm lý do chênh lệch nếu có) -> đăng xuất POS được phép thành công
    await caService.ketCa(chiNhanhId, quanLyId, 'QUAN_LY', caId, {
      tienDem: 500000,
      lyDoChenhLech: 'Giải trình chênh lệch kiểm thử kết ca trước khi đăng xuất',
    });
    const kqSauKetCa = await taiKhoanService.dangXuat(
      quanLyId,
      'POS-KK-FEFO-01',
    );
    expect(kqSauKetCa.thongDiep).toBe('Đăng xuất thành công');
  });
});

