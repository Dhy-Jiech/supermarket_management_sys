import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export interface DelegateXoaMem {
  findFirst(args: {
    where: Record<string, unknown>;
  }): Promise<{ id: string; da_xoa_luc?: Date | null; da_xoa_vinh_vien_luc?: Date | null } | null>;
  update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<unknown>;
  delete(args: { where: { id: string } }): Promise<unknown>;
}

/**
 * Đánh dấu xóa mềm (da_xoa_luc = now) cho bản ghi thuộc chi nhánh.
 */
export async function xoaMemBanGhi(
  delegate: DelegateXoaMem,
  chiNhanhId: string,
  id: string,
  tenDoiTuong: string,
) {
  const tonTai = await delegate.findFirst({
    where: { id, chi_nhanh_id: chiNhanhId, da_xoa_luc: null, da_xoa_vinh_vien_luc: null },
  });
  if (!tonTai) {
    throw new NotFoundException({
      maLoi: 'KHONG_TIM_THAY',
      thongDiep: `Không tìm thấy ${tenDoiTuong} hoặc đã được chuyển vào thùng rác`,
    });
  }
  return delegate.update({
    where: { id },
    data: { da_xoa_luc: new Date() },
  });
}

/**
 * Khôi phục bản ghi đã xóa mềm (da_xoa_luc = null), chỉ khôi phục khi chưa bị xóa vĩnh viễn.
 */
export async function khoiPhucBanGhi(
  delegate: DelegateXoaMem,
  chiNhanhId: string,
  id: string,
  tenDoiTuong: string,
) {
  const tonTai = await delegate.findFirst({
    where: {
      id,
      chi_nhanh_id: chiNhanhId,
      da_xoa_luc: { not: null },
      da_xoa_vinh_vien_luc: null,
    },
  });
  if (!tonTai) {
    throw new NotFoundException({
      maLoi: 'KHONG_TIM_THAY',
      thongDiep: `Không tìm thấy ${tenDoiTuong} trong thùng rác`,
    });
  }
  return delegate.update({
    where: { id },
    data: { da_xoa_luc: null },
  });
}

/**
 * Xóa vĩnh viễn 1 bản ghi trong thùng rác:
 * - Nếu chưa có giao dịch lịch sử: xóa vật lý (DELETE) khỏi CSDL.
 * - Nếu vướng khóa ngoại lịch sử (P2003): đánh dấu da_xoa_vinh_vien_luc = now()
 *   để ẩn hoàn toàn khỏi danh mục, tìm kiếm và thùng rác (không thể khôi phục),
 *   đồng thời giữ nguyên dữ liệu hóa đơn/báo cáo lịch sử.
 */
export async function xoaVinhVienBanGhi(
  delegate: DelegateXoaMem,
  chiNhanhId: string,
  id: string,
  tenDoiTuong: string,
  xuLySauKhiAnLichSu?: (id: string) => Promise<void>,
) {
  const tonTai = await delegate.findFirst({
    where: {
      id,
      chi_nhanh_id: chiNhanhId,
      da_xoa_luc: { not: null },
      da_xoa_vinh_vien_luc: null,
    },
  });
  if (!tonTai) {
    throw new NotFoundException({
      maLoi: 'KHONG_TIM_THAY',
      thongDiep: `Không tìm thấy ${tenDoiTuong} trong thùng rác`,
    });
  }
  try {
    const daXoa = await delegate.delete({ where: { id } });
    return {
      daXoaVinhVien: true,
      kieuXoa: 'XOA_VAT_LY' as const,
      id,
      banGhi: daXoa,
    };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
      await delegate.update({
        where: { id },
        data: { da_xoa_vinh_vien_luc: new Date() },
      });
      if (xuLySauKhiAnLichSu) {
        await xuLySauKhiAnLichSu(id);
      }
      return {
        daXoaVinhVien: true,
        kieuXoa: 'AN_LICH_SU' as const,
        id,
        thongDiep: `Đã xóa vĩnh viễn ${tenDoiTuong} khỏi danh mục quản lý (dữ liệu hóa đơn/báo cáo lịch sử vẫn được bảo toàn).`,
      };
    }
    throw err;
  }
}

