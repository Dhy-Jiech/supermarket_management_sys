import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { BaoCaoPhanTichService } from '../src/modules/bao-cao/bao-cao-phan-tich.service';
import { ChatbotService } from '../src/modules/chatbot/chatbot.service';
import { ChatbotController } from '../src/modules/chatbot/chatbot.controller';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';

describe('Chatbot Trợ lý Quản trị (/api/v1/chatbot)', () => {
  let prisma: PrismaService;
  let chatbotService: ChatbotService;
  let chatbotController: ChatbotController;
  let chiNhanhId: string;
  let taiKhoanId: string;
  let tenDangNhap: string;

  const tkTestTag = 'CHATBOT_TEST';

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    chatbotService = new ChatbotService(prisma);
    chatbotController = new ChatbotController(chatbotService);

    const cn = await prisma.chiNhanh.findFirstOrThrow();
    chiNhanhId = cn.id;

    const tk = await prisma.taiKhoan.findFirstOrThrow({
      where: { chi_nhanh_id: chiNhanhId, trang_thai: 'HOAT_DONG' },
    });
    taiKhoanId = tk.id;
    tenDangNhap = tk.ten_dang_nhap;
  });

  afterAll(async () => {
    await prisma.phienTroChuyen.deleteMany({
      where: { tai_khoan_id: taiKhoanId, tao_boi: tkTestTag },
    });
    await prisma.$disconnect();
  });

  it('Controller được bảo vệ bởi JwtAuthGuard', () => {
    const guards = Reflect.getMetadata('__guards__', ChatbotController) as any[];
    expect(Array.isArray(guards)).toBe(true);
    expect(guards).toContain(JwtAuthGuard);
  });

  it('Tạo phiên, hỏi đáp đa intent (doanh thu, FEFO, tồn thấp, bán chạy, NCC, khuyến mãi, hướng dẫn), xem lịch sử và xóa phiên', async () => {
    const nguoiDung = {
      id: taiKhoanId,
      tenDangNhap,
      chiNhanhId,
      vaiTroId: '',
      vaiTroMa: 'QUAN_LY',
      quyens: [],
    };

    // 1. Tạo phiên mới
    const phienMoi = await chatbotController.taoPhienMoi(nguoiDung as any);
    expect(phienMoi.id).toBeTruthy();

    await prisma.phienTroChuyen.update({
      where: { id: phienMoi.id },
      data: { tao_boi: tkTestTag },
    });

    // 2. Gửi các câu hỏi nghiệp vụ qua Controller / Service
    const kqDoanhThu = await chatbotController.guiTinNhan(nguoiDung as any, {
      noiDung: 'Doanh thu hôm nay?',
      phienId: phienMoi.id,
    });
    expect(kqDoanhThu.phienId).toBe(phienMoi.id);
    expect(kqDoanhThu.tinTroLy.noi_dung).toContain('Doanh thu hôm nay');

    const kqBanChay = await chatbotController.guiTinNhan(nguoiDung as any, {
      noiDung: 'Top sản phẩm bán chạy tháng này?',
      phienId: phienMoi.id,
    });
    expect(kqBanChay.tinTroLy.noi_dung.length).toBeGreaterThan(10);

    const kqFefo = await chatbotController.guiTinNhan(nguoiDung as any, {
      noiDung: 'Hàng sắp hết hạn FEFO?',
      phienId: phienMoi.id,
    });
    expect(kqFefo.tinTroLy.noi_dung.length).toBeGreaterThan(10);

    const kqTon = await chatbotController.guiTinNhan(nguoiDung as any, {
      noiDung: 'Sản phẩm sắp hết tồn kho?',
      phienId: phienMoi.id,
    });
    expect(kqTon.tinTroLy.noi_dung.length).toBeGreaterThan(10);

    const kqNcc = await chatbotController.guiTinNhan(nguoiDung as any, {
      noiDung: 'Tình hình nhập hàng và công nợ nhà cung cấp?',
      phienId: phienMoi.id,
    });
    expect(kqNcc.tinTroLy.noi_dung).toContain('Nhập hàng');

    const kqKm = await chatbotController.guiTinNhan(nguoiDung as any, {
      noiDung: 'Khuyến mãi đang chạy?',
      phienId: phienMoi.id,
    });
    expect(kqKm.tinTroLy.noi_dung.length).toBeGreaterThan(10);

    const kqHuongDan = await chatbotController.guiTinNhan(nguoiDung as any, {
      noiDung: 'Hướng dẫn thao tác nhanh',
      phienId: phienMoi.id,
    });
    expect(kqHuongDan.tinTroLy.noi_dung).toContain('Hướng dẫn thao tác nhanh');

    // 3. Lấy lịch sử hội thoại theo phiên
    const lichSu = await chatbotController.layLichSu(
      nguoiDung as any,
      phienMoi.id,
    );
    expect(lichSu.phienHienTai?.id).toBe(phienMoi.id);
    expect(lichSu.tinNhans.length).toBe(14); // 7 cặp hỏi-đáp

    // 4. Xóa mềm phiên hội thoại & xác nhận không còn gửi tin vào phiên đã xóa
    const kqXoa = await chatbotController.xoaPhien(
      nguoiDung as any,
      phienMoi.id,
    );
    expect(kqXoa.daXoa).toBe(1);

    await expect(
      chatbotService.guiTinNhan(chiNhanhId, taiKhoanId, tkTestTag, {
        noiDung: 'Test sau khi xóa',
        phienId: phienMoi.id,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('System Prompt chống bịa đặt, truy vấn đa intent và Cache giảm token khi hỏi lặp lại', async () => {
    const nguoiDung = {
      id: taiKhoanId,
      tenDangNhap,
      chiNhanhId,
      vaiTroId: '',
      vaiTroMa: 'QUAN_LY',
      quyens: [],
    };

    const cauHinh = await chatbotController.layCauHinh(nguoiDung as any);
    expect(cauHinh.systemPromptMacDinh).toContain('công cụ hệ thống');
    expect(cauHinh.systemPrompt.length).toBeGreaterThan(20);
    expect(cauHinh.trangThaiLlm).toBeDefined();

    const phien = await chatbotController.taoPhienMoi(nguoiDung as any);
    await prisma.phienTroChuyen.update({
      where: { id: phien.id },
      data: { tao_boi: tkTestTag },
    });

    // Hỏi về khách hàng -> trả về dữ liệu khách hàng chứ không rơi về Tổng quan
    const kqKhachHang = await chatbotController.guiTinNhan(nguoiDung as any, {
      noiDung: 'hãy cho tôi biết khách hàng chúng ta là ai',
      phienId: phien.id,
    });
    expect(kqKhachHang.tinTroLy.noi_dung).not.toContain('Tổng quan nhanh hôm nay');

    // Câu hỏi ghép nhiều intent
    const kqKep = await chatbotController.guiTinNhan(nguoiDung as any, {
      noiDung: 'Doanh thu hôm nay và hàng sắp hết hạn thế nào?',
      phienId: phien.id,
    });
    expect(kqKep.tinTroLy.noi_dung).toContain('Doanh thu hôm nay');

    // Hỏi lại câu tương đương (không dấu/hoa thường khác) -> hit Cache 0 token
    const kqCache = await chatbotController.guiTinNhan(nguoiDung as any, {
      noiDung: 'doanh thu hom nay va hang sap het han the nao?',
      phienId: phien.id,
    });
    expect(kqCache.tinTroLy.nguon_xu_ly).toBe('CACHE_NOI_BO');

    const cauHinhSau = await chatbotController.layCauHinh(nguoiDung as any);
    expect(cauHinhSau.thongKeCache.soLuotHitCachePhanHoi).toBeGreaterThanOrEqual(1);
    expect(cauHinhSau.thongKeCache.tyLeTietKiemPhanTram).toBeGreaterThan(0);

    await chatbotController.xoaCache(nguoiDung as any);
    await chatbotController.xoaPhien(nguoiDung as any, phien.id);
  });

  it('Số liệu Chatbot (doanh thu & top bán chạy hôm nay) khớp 100% Báo cáo Bán hàng & POS (đã nhân hệ số quy đổi ĐVT)', async () => {
    const baoCaoService = new BaoCaoPhanTichService(prisma);
    const now = new Date();
    const vnNow = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    const ymdHomNay = `${vnNow.getUTCFullYear()}-${String(vnNow.getUTCMonth() + 1).padStart(2, '0')}-${String(vnNow.getUTCDate()).padStart(2, '0')}`;

    const bcHomNay = await baoCaoService.baoCaoBanHangHieuSuat(chiNhanhId, {
      tuNgay: ymdHomNay,
      denNgay: ymdHomNay,
      top: '10',
      tieuChiTop: 'soLuong',
    });
    const topChayBaoCao = bcHomNay.topBanChay.filter((x) => x.soLuongBan > 0);

    const kqToolDoanhThu = await (chatbotService as any).thucThiCongCuCoCache(
      chiNhanhId,
      'truy_van_doanh_thu_va_don_hang',
      { khoangThoiGian: 'HOM_NAY' },
    );
    expect(kqToolDoanhThu.doanhThu).toBe(bcHomNay.chiSoHoaDon.doanhThuThuan);
    expect(kqToolDoanhThu.soDon).toBe(bcHomNay.chiSoHoaDon.soHoaDon);

    const kqToolBanChay = await (chatbotService as any).thucThiCongCuCoCache(
      chiNhanhId,
      'truy_van_san_pham_ban_chay',
      { khoangThoiGian: 'HOM_NAY', gioiHan: 10, tieuChi: 'soLuong', loai: 'BAN_CHAY' },
    );
    expect(kqToolBanChay.items.length).toBe(topChayBaoCao.length);
    for (let i = 0; i < topChayBaoCao.length; i++) {
      expect(kqToolBanChay.items[i].maHang).toBe(topChayBaoCao[i].maHang);
      expect(kqToolBanChay.items[i].soLuongBan).toBe(topChayBaoCao[i].soLuongBan);
      expect(kqToolBanChay.items[i].doanhThu).toBe(topChayBaoCao[i].doanhThu);
    }
  });
});
