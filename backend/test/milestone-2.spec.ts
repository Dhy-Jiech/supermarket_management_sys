import { describe, it, expect, beforeAll } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { DanhMucController } from '../src/modules/danh-muc/danh-muc.controller';
import { KhoService } from '../src/modules/kho/kho.service';
import { LoaiHang, TrangThaiLo } from '@prisma/client';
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

  it('2. Luồng bán hàng POS quét mã ngoài cửa hàng (kể cả có trên Open Food Facts): trả 404 và KHÔNG tạo bản ghi EXT-... nào trong DB', async () => {
    const maVachNgoai = '8934567890123';
    const soHangTruoc = await prisma.hangHoa.count({
      where: { chi_nhanh_id: chiNhanhId },
    });

    try {
      await danhMucService.quetMaVach(chiNhanhId, maVachNgoai);
      expect.unreachable('Luồng POS phải ném NotFoundException cho mã không có trong DB');
    } catch (err: any) {
      expect(err).toBeInstanceOf(NotFoundException);
      const res = err.getResponse();
      expect(res.maLoi).toBe('KHONG_TIM_THAY');
      expect(res.statusCode).toBe(404);
      expect(res.thongDiep).toContain('Không tìm thấy sản phẩm với mã vạch này trong cửa hàng');
    }

    const soHangSau = await prisma.hangHoa.count({
      where: { chi_nhanh_id: chiNhanhId },
    });
    const banGhiExt = await prisma.hangHoa.findFirst({
      where: {
        chi_nhanh_id: chiNhanhId,
        ma_hang: { startsWith: 'EXT-' },
      },
    });
    expect(soHangSau).toBe(soHangTruoc);
    expect(banGhiExt).toBeNull();
  });

  it('3. Quét mã vạch không tồn tại trên POS: ném NotFoundException 404 KHONG_TIM_THAY', async () => {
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

  it('4. API tra cứu gợi ý Quản trị (Lookup Preview): trả đúng local / open_food_facts / not_found và KHÔNG ghi vào DB', async () => {
    const soHangTruoc = await prisma.hangHoa.count({
      where: { chi_nhanh_id: chiNhanhId },
    });

    // 4a. Mã đã có trong DB cửa hàng -> nguon = local
    const kqLocal = await danhMucService.traCuuGoiYMaVach(chiNhanhId, maVachNoiBo);
    expect(kqLocal.nguon).toBe('local');
    expect(kqLocal.maVach).toBe(maVachNoiBo);
    expect(kqLocal.sanPhamNoiBo?.hangHoaId).toBe(hangHoaIdNoiBo);

    // 4b. Mã chưa có trong DB, có trên Open Food Facts / danh mục chuẩn -> nguon = open_food_facts
    const maVachMoRong = '8934567890123';
    const kqOff = await danhMucService.traCuuGoiYMaVach(chiNhanhId, maVachMoRong);
    expect(kqOff.nguon).toBe('open_food_facts');
    expect(kqOff.maVach).toBe(maVachMoRong);
    expect(kqOff.goiY?.tenHang).toBe('Mì Hảo Hảo tôm chua cay 75g');
    expect(kqOff.goiY?.donViCoSo).toBe('Gói');

    // 4c. Mã không có ở cả 2 nguồn -> nguon = not_found
    const maKhongCo = '8930009998887';
    const kqNotFound = await danhMucService.traCuuGoiYMaVach(chiNhanhId, maKhongCo);
    expect(kqNotFound.nguon).toBe('not_found');
    expect(kqNotFound.maVach).toBe(maKhongCo);
    expect(kqNotFound.sanPhamNoiBo).toBeUndefined();
    expect(kqNotFound.goiY).toBeUndefined();

    // Đảm bảo tuyệt đối KHÔNG tự ghi bản ghi nào vào DB
    const soHangSau = await prisma.hangHoa.count({
      where: { chi_nhanh_id: chiNhanhId },
    });
    expect(soHangSau).toBe(soHangTruoc);
  });

  it('5. Controller hỗ trợ cả route POS quetMaVach và route Quản trị traCuuGoiYMaVach', async () => {
    const nguoiDungMock = {
      id: 'admin-id',
      chiNhanhId,
      vaiTro: 'QUAN_LY',
      hoTen: 'Admin',
      tenDangNhap: 'admin',
    };

    const resPos = await danhMucController.quetMaVach(nguoiDungMock, maVachNoiBo);
    expect(resPos.hangHoaId).toBe(hangHoaIdNoiBo);
    expect(resPos.nguonTraCuu).toBe('NOI_BO');

    const resPreview = await danhMucController.traCuuGoiYMaVach(nguoiDungMock, maVachNoiBo);
    expect(resPreview.nguon).toBe('local');
    expect(resPreview.sanPhamNoiBo?.hangHoaId).toBe(hangHoaIdNoiBo);
  });

  it('6. Tìm kiếm hàng hóa theo từ khóa (layDanhSachHang) trả về đầy đủ don_vi_quy_dois & giá bán', async () => {
    const kqTimTheoMa = await danhMucService.layDanhSachHang(chiNhanhId, maHangNoiBo);
    expect(Array.isArray(kqTimTheoMa)).toBe(true);
    const spTim = (kqTimTheoMa as any[]).find((x) => x.id === hangHoaIdNoiBo);
    expect(spTim).toBeDefined();
    expect(Array.isArray(spTim.don_vi_quy_dois)).toBe(true);
    expect(spTim.don_vi_quy_dois.length).toBeGreaterThanOrEqual(1);
    const dvCoSo = spTim.don_vi_quy_dois.find((d: any) => d.la_co_so);
    expect(dvCoSo).toBeDefined();
    expect(dvCoSo.gia_ban).toBe(25000);
    expect(spTim.nhom_hang?.id).toBe(nhomId);

    // Tìm theo mã vạch cũng phải có đầy đủ giá bán
    const kqTimTheoMaVach = await danhMucService.layDanhSachHang(chiNhanhId, maVachNoiBo);
    const spMv = (kqTimTheoMaVach as any[]).find((x) => x.id === hangHoaIdNoiBo);
    expect(spMv?.don_vi_quy_dois?.[0]?.gia_ban).toBe(25000);
  });

  it('7. Lọc danh sách Lô hàng FEFO (KhoService.layDanhSachLoHang) theo CON_HAN, CAN_DATE, HET_HAN, HET_TON và tuKhoa', async () => {
    const khoService = new KhoService(prisma);
    const suffix = Date.now().toString().slice(-6);
    const maLoConHan = `LO-CH-${suffix}`;
    const maLoCan1 = `LO-CD1-${suffix}`;
    const maLoHetHan = `LO-HH-${suffix}`;
    const maLoHetTon = `LO-HT-${suffix}`;

    await prisma.loHang.createMany({
      data: [
        {
          chi_nhanh_id: chiNhanhId,
          hang_hoa_id: hangHoaIdNoiBo,
          ma_lo: maLoConHan,
          han_su_dung: new Date(Date.now() + 90 * 86400_000),
          so_luong_ton: 20,
          gia_von: 18000,
          trang_thai: TrangThaiLo.CON_HAN,
          tao_boi: 'test',
        },
        {
          chi_nhanh_id: chiNhanhId,
          hang_hoa_id: hangHoaIdNoiBo,
          ma_lo: maLoCan1,
          han_su_dung: new Date(Date.now() + 5 * 86400_000),
          so_luong_ton: 8,
          gia_von: 18000,
          trang_thai: TrangThaiLo.CAN_DATE_1,
          tao_boi: 'test',
        },
        {
          chi_nhanh_id: chiNhanhId,
          hang_hoa_id: hangHoaIdNoiBo,
          ma_lo: maLoHetHan,
          han_su_dung: new Date(Date.now() - 3 * 86400_000),
          so_luong_ton: 3,
          gia_von: 18000,
          trang_thai: TrangThaiLo.HET_HAN,
          tao_boi: 'test',
        },
        {
          chi_nhanh_id: chiNhanhId,
          hang_hoa_id: hangHoaIdNoiBo,
          ma_lo: maLoHetTon,
          han_su_dung: new Date(Date.now() + 60 * 86400_000),
          so_luong_ton: 0,
          gia_von: 18000,
          trang_thai: TrangThaiLo.CON_HAN,
          tao_boi: 'test',
        },
      ],
    });

    const dsConHan = await khoService.layDanhSachLoHang(chiNhanhId, hangHoaIdNoiBo, 'CON_HAN', true);
    expect(dsConHan.map((l) => l.ma_lo)).toContain(maLoConHan);
    expect(dsConHan.map((l) => l.ma_lo)).not.toContain(maLoHetTon);

    const dsCanDate = await khoService.layDanhSachLoHang(chiNhanhId, hangHoaIdNoiBo, 'CAN_DATE');
    expect(dsCanDate.map((l) => l.ma_lo)).toEqual([maLoCan1]);

    const dsHetHan = await khoService.layDanhSachLoHang(chiNhanhId, hangHoaIdNoiBo, 'HET_HAN');
    expect(dsHetHan.map((l) => l.ma_lo)).toEqual([maLoHetHan]);

    const dsHetTon = await khoService.layDanhSachLoHang(chiNhanhId, hangHoaIdNoiBo, 'HET_TON');
    expect(dsHetTon.map((l) => l.ma_lo)).toEqual([maLoHetTon]);

    const dsTuKhoa = await khoService.layDanhSachLoHang(chiNhanhId, undefined, undefined, false, maLoCan1);
    expect(dsTuKhoa.map((l) => l.ma_lo)).toEqual([maLoCan1]);
  });
});
