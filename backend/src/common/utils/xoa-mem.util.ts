import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export interface DelegateXoaMem {
  findFirst(args: { where: Record<string, unknown> }): Promise<{ id: string; da_xoa_luc?: Date | null } | null>;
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
    where: { id, chi_nhanh_id: chiNhanhId, da_xoa_luc: null },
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
 * Khôi phục bản ghi đã xóa mềm (da_xoa_luc = null).
 */
export async function khoiPhucBanGhi(
  delegate: DelegateXoaMem,
  chiNhanhId: string,
  id: string,
  tenDoiTuong: string,
) {
  const tonTai = await delegate.findFirst({
    where: { id, chi_nhanh_id: chiNhanhId, da_xoa_luc: { not: null } },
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
 * Xóa vĩnh viễn 1 bản ghi trong thùng rác; nếu có ràng buộc khóa ngoại lịch sử thì trả 409 rõ ràng.
 */
export async function xoaVinhVienBanGhi(
  delegate: DelegateXoaMem,
  chiNhanhId: string,
  id: string,
  tenDoiTuong: string,
) {
  const tonTai = await delegate.findFirst({
    where: { id, chi_nhanh_id: chiNhanhId, da_xoa_luc: { not: null } },
  });
  if (!tonTai) {
    throw new NotFoundException({
      maLoi: 'KHONG_TIM_THAY',
      thongDiep: `Không tìm thấy ${tenDoiTuong} trong thùng rác`,
    });
  }
  try {
    return await delegate.delete({ where: { id } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
      throw new ConflictException({
        maLoi: 'DANG_DUOC_SU_DUNG',
        thongDiep: `${tenDoiTuong} đã phát sinh giao dịch lịch sử nên không thể xóa vĩnh viễn khỏi hệ thống.`,
      });
    }
    throw err;
  }
}

