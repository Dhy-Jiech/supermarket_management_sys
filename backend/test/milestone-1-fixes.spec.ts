import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { ConflictException, BadRequestException, StreamableFile } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { BaoCaoService } from '../src/modules/bao-cao/bao-cao.service';
import { BaoCaoController } from '../src/modules/bao-cao/bao-cao.controller';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { TaoHangHoaDto } from '../src/modules/danh-muc/dto/danh-muc.dto';
import { KhoService } from '../src/modules/kho/kho.service';
import { KhoController } from '../src/modules/kho/kho.controller';
import { KiemKeService } from '../src/modules/kiem-ke/kiem-ke.service';
import { KiemKeController } from '../src/modules/kiem-ke/kiem-ke.controller';
import { KhongDuyetPhieuDieuChinhDto } from '../src/modules/kiem-ke/dto/kiem-ke.dto';
import { CaLamViecService } from '../src/modules/ca-lam-viec/ca-lam-viec.service';
import { CaLamViecController } from '../src/modules/ca-lam-viec/ca-lam-viec.controller';
import { KetCaDto } from '../src/modules/ca-lam-viec/dto/ca-lam-viec.dto';
import { BanHangController } from '../src/modules/ban-hang/ban-hang.controller';
import { BanHangService } from '../src/modules/ban-hang/ban-hang.service';
import { MuaHangController } from '../src/modules/mua-hang/mua-hang.controller';
import { MuaHangService } from '../src/modules/mua-hang/mua-hang.service';
import { RealtimeGateway } from '../src/realtime/realtime.gateway';
import { LoaiHang } from '@prisma/client';

describe('Milestone 1 Verification: Sửa lỗi toàn bộ API & Khớp nối Frontend', () => {
  let prisma: PrismaService;
  let chiNhanhId: string;
  let baoCaoService: BaoCaoService;
  let baoCaoController: BaoCaoController;
  let danhMucService: DanhMucService;
  let khoService: KhoService;
  let khoController: KhoController;
  let kiemKeService: KiemKeService;
  let kiemKeController: KiemKeController;
  let caLamViecService: CaLamViecService;
  let caLamViecController: CaLamViecController;
  let banHangController: BanHangController;
  let muaHangController: MuaHangController;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    const cn = await prisma.chiNhanh.findFirstOrThrow();
    chiNhanhId = cn.id;

    baoCaoService = new BaoCaoService(prisma);
    baoCaoController = new BaoCaoController(baoCaoService);
    danhMucService = new DanhMucService(prisma);
    khoService = new KhoService(prisma);
    khoController = new KhoController(khoService);
    kiemKeService = new KiemKeService(prisma, khoService);
    kiemKeController = new KiemKeController(kiemKeService);
    const realtimeGateway = new RealtimeGateway();
    caLamViecService = new CaLamViecService(prisma, realtimeGateway);
    caLamViecController = new CaLamViecController(caLamViecService);
    const banHangService = new BanHangService(prisma, khoService, realtimeGateway);
    banHangController = new BanHangController(banHangService);
    const muaHangService = new MuaHangService(prisma, khoService);
    muaHangController = new MuaHangController(muaHangService);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  // =========================================================================
  // FIX 1: API Kết ca POS (POST /api/v1/ca-lam-viec/:id/ket-ca)
  // =========================================================================
  describe('Fix 1: API Kết ca POS hỗ trợ cả 2 dạng payload phẳng và lồng object', () => {
    it('KetCaDto hợp lệ với payload phẳng { tienDem: 2500000, tienChuyenKhoanThucTe: 500000 }', async () => {
      const dto = plainToInstance(KetCaDto, {
        tienDem: 2500000,
        tienChuyenKhoanThucTe: 500000,
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('KetCaDto hợp lệ với payload lồng object { tienDem: { tienMat: 2500000, chuyenKhoan: 500000 } }', async () => {
      const dto = plainToInstance(KetCaDto, {
        tienDem: { tienMat: 2500000, chuyenKhoan: 500000 },
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('KetCaDto từ chối khi tienDem âm hoặc không hợp lệ', async () => {
      const dto = plainToInstance(KetCaDto, {
        tienDem: -5000,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
    });
  });

  // =========================================================================
  // FIX 2: API Báo cáo xuất file xlsx & Date Validation
  // =========================================================================
  describe('Fix 2: API Báo cáo xuất Excel StreamableFile và kiểm tra ngày hợp lệ', () => {
    it('BaoCaoService kiểm tra tham số ngày không hợp lệ sẽ ném BadRequestException', async () => {
      await expect(
        baoCaoService.baoCaoDoanhThu(chiNhanhId, 'Admin', {
          tuNgay: 'ngay-khong-hop-le',
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        baoCaoService.baoCaoDoanhThu(chiNhanhId, 'Admin', {
          denNgay: 'ngay-sai',
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        baoCaoService.baoCaoDoanhThu(chiNhanhId, 'Admin', {
          tuNgay: '2026-12-31',
          denNgay: '2026-01-01',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('BaoCaoService sinh binary Excel buffer hợp lệ khi dinhDang=xlsx', async () => {
      const res = await baoCaoService.baoCaoDoanhThu(chiNhanhId, 'Admin', {
        dinhDang: 'xlsx',
      });
      expect((res as any).buffer).toBeDefined();
      expect(Buffer.isBuffer((res as any).buffer)).toBe(true);
      expect((res as any).buffer.length).toBeGreaterThan(100);
      expect((res as any).baoCaoXuat).toBeDefined();
      expect((res as any).baoCaoXuat.dinh_dang).toBe('xlsx');
    });

    it('BaoCaoController trả về StreamableFile kèm header đúng định dạng khi yêu cầu xlsx', async () => {
      const mockRes = {
        headers: {} as Record<string, string>,
        set(h: Record<string, string>) {
          Object.assign(this.headers, h);
          return this;
        },
      } as any;

      const fileStream = await baoCaoController.baoCaoDoanhThu(
        { id: 'u1', chiNhanhId, hoTen: 'Admin', vaiTroMa: 'QUAN_LY' } as any,
        mockRes,
        undefined,
        undefined,
        undefined,
        'xlsx',
      );

      expect(fileStream).toBeInstanceOf(StreamableFile);
      expect(mockRes.headers['Content-Type']).toBe(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      expect(mockRes.headers['Content-Disposition']).toContain('attachment; filename=');
    });
  });

  // =========================================================================
  // FIX 3: DTO Tạo hàng hóa (giaBanCoSo vs giaBan)
  // =========================================================================
  describe('Fix 3: TaoHangHoaDto & DanhMucService hỗ trợ cả giaBan và giaBanCoSo', () => {
    it('TaoHangHoaDto chấp nhận giaBanCoSo khi không truyền giaBan', async () => {
      const dto = plainToInstance(TaoHangHoaDto, {
        maHang: 'SP-ALIAS-01',
        tenHang: 'Sản phẩm Test Alias',
        nhomHangId: 'nh-1',
        loaiHang: LoaiHang.THUONG,
        donViCoSo: 'Cái',
        giaBanCoSo: 25000,
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('TaoHangHoaDto chấp nhận giaBan khi không truyền giaBanCoSo', async () => {
      const dto = plainToInstance(TaoHangHoaDto, {
        maHang: 'SP-ALIAS-01B',
        tenHang: 'Sản phẩm Test GiaBan',
        nhomHangId: 'nh-1',
        loaiHang: LoaiHang.THUONG,
        donViCoSo: 'Cái',
        giaBan: 30000,
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('TaoHangHoaDto chấp nhận khi cả giaBan và giaBanCoSo đều hợp lệ', async () => {
      const dto = plainToInstance(TaoHangHoaDto, {
        maHang: 'SP-ALIAS-01C',
        tenHang: 'Sản phẩm Cả Hai Giá',
        nhomHangId: 'nh-1',
        loaiHang: LoaiHang.THUONG,
        donViCoSo: 'Cái',
        giaBan: 25000,
        giaBanCoSo: 25000,
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('TaoHangHoaDto từ chối khi cả giaBan và giaBanCoSo đều thiếu', async () => {
      const dto = plainToInstance(TaoHangHoaDto, {
        maHang: 'SP-ALIAS-02',
        tenHang: 'Sản phẩm Thiếu Giá',
        nhomHangId: 'nh-1',
        loaiHang: LoaiHang.THUONG,
        donViCoSo: 'Cái',
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
    });

    it('TaoHangHoaDto từ chối khi giaBan âm hoặc không phải là số kể cả khi có giaBanCoSo hợp lệ', async () => {
      const dtoAm = plainToInstance(TaoHangHoaDto, {
        maHang: 'SP-ALIAS-ERR1',
        tenHang: 'Sản phẩm Giá Âm',
        nhomHangId: 'nh-1',
        loaiHang: LoaiHang.THUONG,
        donViCoSo: 'Cái',
        giaBan: -100,
        giaBanCoSo: 25000,
      });
      const errorsAm = await validate(dtoAm);
      expect(errorsAm.length).toBeGreaterThan(0);
      expect(errorsAm.some((e) => e.property === 'giaBan')).toBe(true);

      const dtoChu = plainToInstance(TaoHangHoaDto, {
        maHang: 'SP-ALIAS-ERR2',
        tenHang: 'Sản phẩm Giá Chữ',
        nhomHangId: 'nh-1',
        loaiHang: LoaiHang.THUONG,
        donViCoSo: 'Cái',
        giaBan: 'abc' as any,
        giaBanCoSo: 25000,
      });
      const errorsChu = await validate(dtoChu);
      expect(errorsChu.length).toBeGreaterThan(0);
      expect(errorsChu.some((e) => e.property === 'giaBan')).toBe(true);
    });

    it('TaoHangHoaDto từ chối khi giaBanCoSo âm hoặc không phải là số kể cả khi có giaBan hợp lệ', async () => {
      const dtoAm = plainToInstance(TaoHangHoaDto, {
        maHang: 'SP-ALIAS-ERR3',
        tenHang: 'Sản phẩm Giá Cơ Sở Âm',
        nhomHangId: 'nh-1',
        loaiHang: LoaiHang.THUONG,
        donViCoSo: 'Cái',
        giaBan: 25000,
        giaBanCoSo: -50,
      });
      const errorsAm = await validate(dtoAm);
      expect(errorsAm.length).toBeGreaterThan(0);
      expect(errorsAm.some((e) => e.property === 'giaBanCoSo')).toBe(true);
    });

    it('DanhMucService.taoHangHoa ném BadRequestException nếu giaBanSo âm hoặc NaN', async () => {
      await expect(
        danhMucService.taoHangHoa(chiNhanhId, 'Admin', {
          maHang: 'SP-INVALID-PRICE-1',
          tenHang: 'Sản phẩm test giá âm',
          nhomHangId: 'nh-1',
          loaiHang: LoaiHang.THUONG,
          donViCoSo: 'Cái',
          giaBan: -500,
        } as any),
      ).rejects.toThrow(BadRequestException);

      await expect(
        danhMucService.taoHangHoa(chiNhanhId, 'Admin', {
          maHang: 'SP-INVALID-PRICE-2',
          tenHang: 'Sản phẩm test giá NaN',
          nhomHangId: 'nh-1',
          loaiHang: LoaiHang.THUONG,
          donViCoSo: 'Cái',
          giaBan: NaN,
        } as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // =========================================================================
  // FIX 5: Standardize API DELETE & Immutable Records Protection
  // =========================================================================
  describe('Fix 5: Chặn xóa chứng từ kế toán bất biến bằng mã lỗi 409 CHUNG_TU_BAT_BIEN', () => {
    it('Xóa hóa đơn ném ConflictException CHUNG_TU_BAT_BIEN', () => {
      expect(() => banHangController.xoaHoaDon('hd-123')).toThrow(ConflictException);
      try {
        banHangController.xoaHoaDon('hd-123');
      } catch (err: any) {
        expect(err.getResponse()).toEqual({
          maLoi: 'CHUNG_TU_BAT_BIEN',
          thongDiep: 'Chứng từ kế toán bất biến không được phép xóa',
        });
      }
    });

    it('Xóa phiếu đổi trả ném ConflictException CHUNG_TU_BAT_BIEN', () => {
      expect(() => banHangController.xoaPhieuDoiTra('pdt-123')).toThrow(ConflictException);
    });

    it('Xóa phiếu nhận hàng ném ConflictException CHUNG_TU_BAT_BIEN', () => {
      expect(() => muaHangController.xoaPhieuNhanHang('pnh-123')).toThrow(ConflictException);
    });

    it('Xóa phiếu trả hàng NCC ném ConflictException CHUNG_TU_BAT_BIEN', () => {
      expect(() => muaHangController.xoaPhieuTraHang('pth-123')).toThrow(ConflictException);
    });

    it('Xóa phiếu hủy hàng ném ConflictException CHUNG_TU_BAT_BIEN', () => {
      expect(() => khoController.xoaPhieuHuyHang('phh-123')).toThrow(ConflictException);
    });

    it('Xóa phiếu kiểm kê ném ConflictException CHUNG_TU_BAT_BIEN', () => {
      expect(() => kiemKeController.xoaPhieuKiemKe('pkk-123')).toThrow(ConflictException);
    });

    it('Xóa phiếu điều chỉnh ném ConflictException CHUNG_TU_BAT_BIEN', () => {
      expect(() => kiemKeController.xoaPhieuDieuChinh('pdc-123')).toThrow(ConflictException);
    });

    it('Xóa ca làm việc ném ConflictException CHUNG_TU_BAT_BIEN', () => {
      expect(() => caLamViecController.xoaCaLamViec('ca-123')).toThrow(ConflictException);
    });
  });

  // =========================================================================
  // FIX 6: Rejection Reason Parameter (lyDo vs lyDoTuChoi)
  // =========================================================================
  describe('Fix 6: KhongDuyetPhieuDieuChinhDto chấp nhận cả lyDo và lyDoTuChoi', () => {
    it('KhongDuyetPhieuDieuChinhDto chấp nhận lyDoTuChoi', async () => {
      const dto = plainToInstance(KhongDuyetPhieuDieuChinhDto, {
        lyDoTuChoi: 'Số liệu không khớp biên bản',
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
      expect(dto.lyDoTuChoi).toBe('Số liệu không khớp biên bản');
    });

    it('KhongDuyetPhieuDieuChinhDto chấp nhận lyDo', async () => {
      const dto = plainToInstance(KhongDuyetPhieuDieuChinhDto, {
        lyDo: 'Lý do chính xác',
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
      expect(dto.lyDo).toBe('Lý do chính xác');
    });
  });

  // =========================================================================
  // FIX 7: Batch filtering (chiConTon)
  // =========================================================================
  describe('Fix 7: KhoService.layDanhSachLoHang hỗ trợ lọc chiConTon=true', () => {
    it('layDanhSachLoHang khi chiConTon=true chỉ trả các lô có so_luong_ton > 0', async () => {
      const tatCaLo = await khoService.layDanhSachLoHang(chiNhanhId);
      const loConTon = await khoService.layDanhSachLoHang(chiNhanhId, undefined, undefined, true);

      expect(Array.isArray(loConTon)).toBe(true);
      for (const lo of loConTon) {
        expect(lo.so_luong_ton).toBeGreaterThan(0);
      }
      expect(loConTon.length).toBeLessThanOrEqual(tatCaLo.length);
    });
  });
});
