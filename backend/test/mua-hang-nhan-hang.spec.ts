import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { MuaHangService } from '../src/modules/mua-hang/mua-hang.service';
import { KhoService } from '../src/modules/kho/kho.service';
import { DanhMucService } from '../src/modules/danh-muc/danh-muc.service';
import { KenhGuiDon, KetQuaNhanHang, TrangThaiDonHang } from '@prisma/client';

describe('Mua hàng & Nhận hàng (SRS 6.3, FR-MH-03..07)', () => {
  let prisma: PrismaService;
  let muaHangService: MuaHangService;
  let khoService: KhoService;
  let danhMucService: DanhMucService;

  let chiNhanhId: string;
  let adminId: string;
  let nhomHangId: string;
  let nccId: string;
  let hangId: string;
  let donId: string;

  const suf = Date.now().toString().slice(-6);

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    khoService = new KhoService(prisma);
    muaHangService = new MuaHangService(prisma, khoService);
    danhMucService = new DanhMucService(prisma);

    const cn = await prisma.chiNhanh.findFirst();
    const admin = await prisma.taiKhoan.findFirst();
    if (!cn || !admin) throw new Error('Thiếu dữ liệu Chi nhánh hoặc Tài khoản trong DB');
    chiNhanhId = cn.id;
    adminId = admin.id;

    const nhom = await prisma.nhomHang.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        ma_nhom: `NH_MH_${suf}`,
        ten_nhom: 'Nhóm test mua nhận hàng',
        bat_buoc_lo: true,
        bat_buoc_han_dung: true,
        tao_boi: 'test',
      },
    });
    nhomHangId = nhom.id;

    const hh = await prisma.hangHoa.create({
      data: {
        chi_nhanh_id: chiNhanhId,
        nhom_hang_id: nhomHangId,
        ma_hang: `HH_MH_${suf}`,
        ten_hang: 'Sữa tươi test nhận hàng',
        ten_khong_dau: 'sua tuoi test nhan hang',
        don_vi_co_so: 'Hộp',
        ton_toi_thieu: 5,
        tao_boi: 'test',
      },
    });
    hangId = hh.id;

    const ncc = await muaHangService.taoNcc(chiNhanhId, 'test', {
      maNcc: `NCC_MH_${suf}`,
      tenNcc: 'NCC Test Nhận Hàng',
    });
    nccId = ncc.id;
  }, 30000);

  afterAll(async () => {
    try {
      if (nccId) {
        await prisma.nccHangHoa.deleteMany({ where: { nha_cung_cap_id: nccId } });
        await prisma.congNoNCC.deleteMany({ where: { ncc_id: nccId } });
        await prisma.phieuTraHang.deleteMany({ where: { phieu_nhan: { ncc_id: nccId } } });
        await prisma.phieuNhanHang.deleteMany({ where: { ncc_id: nccId } });
        await prisma.donDatHang.deleteMany({ where: { ncc_id: nccId } });
        await prisma.nhaCungCap.deleteMany({ where: { id: nccId } });
      }
      if (hangId) {
        await prisma.bienDongTon.deleteMany({ where: { hang_hoa_id: hangId } });
        await prisma.loHang.deleteMany({ where: { hang_hoa_id: hangId } });
        await prisma.hangHoa.deleteMany({ where: { id: hangId } });
      }
      if (nhomHangId) {
        await prisma.nhomHang.deleteMany({ where: { id: nhomHangId } });
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  let phieu1Id: string;

  it('Gán mặt hàng & giá NCC, tra cứu 2 chiều và tự động điền đơn giá khi đặt hàng', async () => {
    await muaHangService.ganHangHoaChoNcc(nccId, {
      danhSach: [{ hangHoaId: hangId, donGiaNcc: 20000 }],
    });

    const dsHangTheoNcc = await muaHangService.layHangHoaTheoNcc(nccId);
    expect(dsHangTheoNcc.some((h) => h.hangHoaId === hangId && h.donGiaNcc === 20000)).toBe(true);

    const dsNccTheoHang = await muaHangService.layNccTheoHangHoa(hangId);
    expect(dsNccTheoHang.some((n) => n.nccId === nccId && n.donGiaNcc === 20000)).toBe(true);

    const donAutoGia = await muaHangService.taoDonDatHang(chiNhanhId, adminId, 'test', {
      nccId,
      chiTietList: [{ hangHoaId: hangId, slDat: 2, daXemXet: true }],
    });
    const chiTietAutoGia = await muaHangService.layChiTietDonDatHang(chiNhanhId, donAutoGia.id);
    expect(chiTietAutoGia.chiTietList[0].donGiaDuKien).toBe(20000);
    await muaHangService.huyDonDatHang(donAutoGia.id);
  });

  it('Tạo đơn nháp, chặn nhận hàng khi đơn còn NHAP, cho phép nhận sau khi DA_GUI', async () => {
    const don = await muaHangService.taoDonDatHang(chiNhanhId, adminId, 'test', {
      nccId,
      chiTietList: [{ hangHoaId: hangId, slDat: 10, donGiaDuKien: 20000, daXemXet: true }],
    });
    donId = don.id;

    await expect(
      muaHangService.taoPhieuNhanHang(chiNhanhId, adminId, 'test', {
        donDatHangId: donId,
        nccId,
        chiTietList: [
          {
            hangHoaId: hangId,
            slThucNhan: 10,
            maLo: `LO-${suf}-1`,
            hanSuDung: '2027-12-31',
            giaNhap: 20000,
          },
        ],
      }),
    ).rejects.toThrow(ConflictException);

    const guiRes = await muaHangService.guiDonDatHang(donId, {
      kenhGui: KenhGuiDon.ZALO,
      xacNhanDaXemXet: true,
    });
    expect(guiRes.trangThai).toBe(TrangThaiDonHang.DA_GUI);
  });

  it('Chặn slLoi > slThucNhan (400) và tính đúng slNhapKho = slThucNhan - slLoi khi vừa thiếu vừa lỗi', async () => {
    await expect(
      muaHangService.taoPhieuNhanHang(chiNhanhId, adminId, 'test', {
        donDatHangId: donId,
        nccId,
        chiTietList: [
          {
            hangHoaId: hangId,
            slThucNhan: 3,
            slLoi: 5,
            maLo: `LO-${suf}-ERR`,
            hanSuDung: '2027-12-31',
            giaNhap: 20000,
          },
        ],
      }),
    ).rejects.toThrow(BadRequestException);

    // Đặt 10, nhận vật lý 8 trong đó 2 lỗi -> đạt chuẩn nhập kho 6, thiếu 4
    const p1 = await muaHangService.taoPhieuNhanHang(chiNhanhId, adminId, 'test', {
      donDatHangId: donId,
      nccId,
      chiTietList: [
        {
          hangHoaId: hangId,
          slThucNhan: 8,
          slLoi: 2,
          loaiLoi: 'LOI',
          maLo: `LO-${suf}-D1`,
          hanSuDung: '2027-12-31',
          giaNhap: 20000,
        },
      ],
    });
    expect(p1.ket_qua).toBe(KetQuaNhanHang.THIEU_VA_LOI);
    expect(p1.trangThaiDonHang).toBe(TrangThaiDonHang.THIEU);
    expect(p1.tongTienNhap).toBe(120000); // 6 * 20.000
    phieu1Id = p1.id;

    const chiTietDon = await muaHangService.layChiTietDonDatHang(chiNhanhId, donId);
    expect(chiTietDon.chiTietList[0].slDaNhan).toBe(6);
    expect(chiTietDon.chiTietList[0].slConLai).toBe(4);
    expect(chiTietDon.coTheNhanHang).toBe(false);

    // Hàng lỗi hoàn trả ngay tại chỗ -> không đề xuất lập phiếu trả hàng ở bước đối soát
    const dsPreview = await muaHangService.doiSoatPhieuNhan(phieu1Id);
    expect(dsPreview.daDoiSoat).toBe(false);
    expect(dsPreview.dongDoiSoat[0].deXuatTraHang).toBe(false);
  });

  it('Khóa nhận trùng & yêu cầu đối soát trước khi bổ sung; sửa sai khi đối soát đồng bộ tồn kho & công nợ', async () => {
    // Chặn nhận hàng lần 2 khi chưa đối soát & chưa yêu cầu bổ sung
    await expect(
      muaHangService.taoPhieuNhanHang(chiNhanhId, adminId, 'test', {
        donDatHangId: donId,
        nccId,
        chiTietList: [
          {
            hangHoaId: hangId,
            slThucNhan: 4,
            maLo: `LO-${suf}-BLOCK`,
            hanSuDung: '2028-01-15',
            giaNhap: 20000,
          },
        ],
      }),
    ).rejects.toThrow(ConflictException);

    // Chốt đối soát & sửa sai: giao 9, lỗi 1 -> đạt chuẩn nhập kho 8 (tăng +2 so với 6)
    const dsPreview = await muaHangService.doiSoatPhieuNhan(phieu1Id);
    const kqChot = await muaHangService.chotDoiSoatPhieuNhan(chiNhanhId, phieu1Id, 'test', {
      chiTietList: [
        {
          chiTietId: dsPreview.dongDoiSoat[0].chiTietId,
          hangHoaId: hangId,
          slThucNhan: 9,
          slLoi: 1,
          loaiLoi: 'LOI',
          giaNhap: 20000,
          maLo: `LO-${suf}-D1`,
          hanSuDung: '2027-12-31',
        },
      ],
    });
    expect(kqChot.daDoiSoat).toBe(true);
    expect(kqChot.tongCongNo).toBe(160000);

    // Tồn kho đồng bộ lên 8
    const tonSauChot = await khoService.layTonKho(chiNhanhId, hangId);
    expect(tonSauChot[0].tongTonCoSo).toBe(8);

    // Chặn đối soát lại lần 2
    await expect(
      muaHangService.chotDoiSoatPhieuNhan(chiNhanhId, phieu1Id, 'test', {
        chiTietList: [
          {
            chiTietId: dsPreview.dongDoiSoat[0].chiTietId,
            hangHoaId: hangId,
            slThucNhan: 9,
            slLoi: 1,
          },
        ],
      }),
    ).rejects.toThrow(ConflictException);

    // Yêu cầu NCC giao bổ sung 2 hộp còn lại
    const boSungRes = await muaHangService.yeuCauBoSungDonHang(donId, {
      ghiChu: 'Giao bù 2 hộp còn thiếu',
    });
    expect(boSungRes.coTheNhanHang).toBe(true);
  });

  it('Nhận đợt 2 đủ 2 hộp còn lại -> đơn chuyển DU, tồn kho = 10, công nợ = 200.000đ', async () => {
    const p2 = await muaHangService.taoPhieuNhanHang(chiNhanhId, adminId, 'test', {
      donDatHangId: donId,
      nccId,
      chiTietList: [
        {
          hangHoaId: hangId,
          slThucNhan: 2,
          maLo: `LO-${suf}-D2`,
          hanSuDung: '2028-01-15',
          giaNhap: 20000,
        },
      ],
    });
    expect(p2.ket_qua).toBe(KetQuaNhanHang.DU);
    expect(p2.trangThaiDonHang).toBe(TrangThaiDonHang.DU);

    const ton = await khoService.layTonKho(chiNhanhId, hangId);
    expect(ton[0].tongTonCoSo).toBe(10);

    const dsPhieu = await muaHangService.layDanhSachPhieuNhanHang(chiNhanhId, donId);
    expect(dsPhieu.length).toBe(2);

    const tongHopNo = await muaHangService.layTongHopCongNo(chiNhanhId);
    const noNcc = tongHopNo.danhSachNcc.find((n) => n.nccId === nccId);
    expect(noNcc?.tongGhiNo).toBe(200000);
    expect(noNcc?.tongGhiGiam).toBe(0);
    expect(noNcc?.duNoHienTai).toBe(200000);
  });

  it('Cấu hình đơn vị quy đổi (1 Cọc = 6 Hộp) kèm giá bán/nhập, đặt & nhận theo Cọc và trả soLuongNhap trong lịch sử', async () => {
    const dvs = await danhMucService.capNhatDanhSachDonViQuyDoi(hangId, 'test', [
      {
        tenDv: 'Cọc',
        heSoQuyDoi: 6,
        giaBan: 150000,
        giaNhap: 120000,
      },
    ]);
    const dvCoc = dvs.find((d) => d.ten_dv === 'Cọc');
    expect(dvCoc).toBeDefined();
    expect(dvCoc?.he_so_quy_doi).toBe(6);
    expect(dvCoc?.gia_ban).toBe(150000);
    expect(dvCoc?.gia_nhap).toBe(120000);

    // Đặt 2 Cọc (tự quy đổi thành 12 Hộp cơ sở, đơn giá 20.000đ/Hộp)
    const donCoc = await muaHangService.taoDonDatHang(chiNhanhId, adminId, 'test', {
      nccId,
      chiTietList: [{ hangHoaId: hangId, donViId: dvCoc!.id, slDat: 2, daXemXet: true }],
    });
    const chiTietCoc = await muaHangService.layChiTietDonDatHang(chiNhanhId, donCoc.id);
    expect(chiTietCoc.chiTietList[0].slDat).toBe(12);
    expect(chiTietCoc.chiTietList[0].donGiaDuKien).toBe(20000);

    await muaHangService.guiDonDatHang(donCoc.id, {
      kenhGui: KenhGuiDon.ZALO,
      xacNhanDaXemXet: true,
    });

    // Nhận 2 Cọc với đơn giá 120.000đ/Cọc -> cộng 12 Hộp vào tồn kho (10 + 12 = 22)
    const phieuCoc = await muaHangService.taoPhieuNhanHang(chiNhanhId, adminId, 'test', {
      donDatHangId: donCoc.id,
      nccId,
      chiTietList: [
        {
          hangHoaId: hangId,
          donViId: dvCoc!.id,
          slThucNhan: 2,
          maLo: `LO-${suf}-COC`,
          hanSuDung: '2028-06-30',
          giaNhap: 120000,
        },
      ],
    });
    expect(phieuCoc.trangThaiDonHang).toBe(TrangThaiDonHang.DU);
    expect(phieuCoc.tongTienNhap).toBe(240000);

    const tonSauCoc = await khoService.layTonKho(chiNhanhId, hangId);
    expect(tonSauCoc[0].tongTonCoSo).toBe(22);

    // Kiểm tra Lịch sử nhập hàng có đủ soLuongNhap & slThucNhan = 12
    const lichSu = await muaHangService.layLichSuMuaHang(chiNhanhId, hangId);
    const dongMoi = lichSu.lichSuNhap.find((x) => x.maPhieuNhan === phieuCoc.ma_phieu);
    expect(dongMoi?.slThucNhan).toBe(12);
    expect(dongMoi?.soLuongNhap).toBe(12);
  });
});

