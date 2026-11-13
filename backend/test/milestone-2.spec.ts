import { describe, it, expect, beforeAll } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { DanhMucController } from '../src/modules/danh-muc/danh-muc.controller';
import { LoaiHang } from '@prisma/client';
import { NotFoundException } from '@nestjs/common';

describe('Milestone 2 (R2): Quét mã lấy dữ liệu tự động Danh mục & Giá', () => {
  let prisma: PrismaService;
  let danhMucService: DanhMucService;
  let danhMucController: DanhMucController;
  let chiNhanhId: string;
  let nhomId: string;
  let maHangNoiBo: string;
  let maVachNoiBo: string;
  let hangHoaIdNoiBo: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    danhMucService = new DanhMucService(prisma);
    danhMucController = new DanhMucController(danhMucService);

    const cn = await prisma.chiNhanh.findFirstOrThrow();
    chiNhanhId = cn.id;

    // Tìm hoặc tạo nhóm hàng mẫu
    let nhom = await prisma.nhomHang.findFirst({
      where: { chi_nhanh_id: chiNhanhId, da_xoa_luc: null },
    });
    if (!nhom) {
      nhom = await danhMucService.taoNhomHang(chiNhanhId, {
        maNhom: `NH-M2-${Date.now()}`,
        tenNhom: 'Bánh kẹo & Nước giải khát',
        mucCanhBao1: 30,
        mucCanhBao2: 7,
      });
    }
    nhomId = nhom.id;

    // Tạo hàng hóa nội bộ để quét
    const ts = Date.now();
    maHangNoiBo = `HH-M2-${ts}`;
    maVachNoiBo = `893888${ts.toString().slice(-7)}`;
    const sp = await danhMucService.taoHangHoa(chiNhanhId, 'admin', {
      maHang: maHangNoiBo,
      tenHang: `Sản phẩm test quét mã M2 ${ts}`,
      maVach: maVachNoiBo,
      nhomHangId: nhomId,
      loaiHang: LoaiHang.THUONG,
      donViCoSo: 'Chai',
      giaBan: 25000,
      tonToiThieu: 5,
    });
    hangHoaIdNoiBo = sp.id;
  });

  it('1. Quét mã vạch có trong DB nội bộ: trả về đầy đủ các trường và nguonTraCuu = NOI_BO', async () => {
    const res = await danhMucService.quetMaVach(chiNhanhId, maVachNoiBo);

    expect(res).toBeDefined();
    expect(res.hangHoaId).toBe(hangHoaIdNoiBo);
    expect(res.maHang).toBe(maHangNoiBo);
    expect(res.maVach).toBe(maVachNoiBo);
    expect(res.nhomHangId).toBe(nhomId);
    expect(res.tenNhom).toBeTruthy();
    expect(res.loaiHang).toBe('THUONG');
    expect(res.donViCoSo).toBe('Chai');
    expect(res.tenDonVi).toBe('Chai');
    expect(res.heSoQuyDoi).toBe(1);
    expect(res.giaBan).toBe(25000);
    expect(res.laCoSo).toBe(true);
    expect(res.nguonTraCuu).toBe('NOI_BO');
    expect(typeof res.tongTon).toBe('number');
  });

  it('2. Quét mã vạch mở rộng (fallback/mock): trả về nguonTraCuu = MO_RONG kèm thông tin gợi ý', async () => {
    // Mã vạch trong danh mục chuẩn mở rộng: 8934567890123 (Mì Hảo Hảo tôm chua cay 75g)
    const maVachMoRong = '8934567890123';
    const res = await danhMucService.quetMaVach(chiNhanhId, maVachMoRong);

    expect(res).toBeDefined();
    expect(res.nguonTraCuu).toBe('MO_RONG');
    expect(res.tenHang).toBe('Mì Hảo Hảo tôm chua cay 75g');
    expect(res.maVach).toBe(maVachMoRong);
    expect(res.donViCoSo).toBe('Gói');
    expect(res.tenDonVi).toBe('Gói');
    expect(res.giaBan).toBe(4500);
    expect(res.hangHoaId).toBeTruthy();
    expect(res.donViId).toBeTruthy();
    expect(res.tongTon).toBe(0);
  });

  it('3. Quét mã vạch không tồn tại ở cả 2 nguồn: ném NotFoundException với maLoi KHONG_TIM_THAY', async () => {
    const maKhongCo = '8930009998887';
    await expect(danhMucService.quetMaVach(chiNhanhId, maKhongCo)).rejects.toThrow(
      NotFoundException,
    );

    try {
      await danhMucService.quetMaVach(chiNhanhId, maKhongCo);
      expect.unreachable('Phải ném NotFoundException');
    } catch (err: any) {
      expect(err).toBeInstanceOf(NotFoundException);
      const res = err.getResponse();
      expect(res.maLoi).toBe('KHONG_TIM_THAY');
      expect(res.statusCode).toBe(404);
      expect(res.thongDiep).toContain(maKhongCo);
    }
  });

  it('4. Controller hỗ trợ cả route chính và alias route quét mã', async () => {
    const nguoiDungMock = {
      id: 'admin-id',
      chiNhanhId,
      vaiTro: 'QUAN_LY',
      hoTen: 'Admin',
      tenDangNhap: 'admin',
    };

    const res = await danhMucController.quetMaVach(nguoiDungMock, maVachNoiBo);
    expect(res.hangHoaId).toBe(hangHoaIdNoiBo);
    expect(res.nguonTraCuu).toBe('NOI_BO');
  });
});
