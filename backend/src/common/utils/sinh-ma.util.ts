/**
 * @file sinh-ma.util.ts
 * @description Tiện ích tự động sinh mã định danh duy nhất theo tiền tố (DM-0001, SP-0001, NCC-0001, KM-0001, VC-0001...)
 * Đảm bảo không trùng lặp kể cả với bản ghi đã xóa mềm trong thùng rác.
 */

interface PrismaCodeDelegate {
  findMany: (args: any) => Promise<Array<Record<string, any>>>;
  findFirst: (args: any) => Promise<Record<string, any> | null>;
}

export async function sinhMaTuDong(
  delegate: PrismaCodeDelegate,
  truongMa: string,
  tienTo: string,
  doDaiSo = 4,
): Promise<string> {
  const prefix = `${tienTo.toUpperCase()}-`;
  const banGhiCu = await delegate.findMany({
    where: {
      [truongMa]: { startsWith: prefix },
    },
    select: { [truongMa]: true },
  });

  const regex = new RegExp(`^${tienTo.toUpperCase()}-(\\d+)$`);
  let soLonNhat = 0;
  const daTonTai = new Set<string>();

  for (const row of banGhiCu) {
    const val = String(row[truongMa] || '').trim().toUpperCase();
    if (!val) continue;
    daTonTai.add(val);
    const m = val.match(regex);
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > soLonNhat) {
        soLonNhat = n;
      }
    }
  }

  let stt = soLonNhat + 1;
  for (let lanThu = 0; lanThu < 1000; lanThu++) {
    const maUngVien = `${prefix}${String(stt).padStart(doDaiSo, '0')}`;
    if (!daTonTai.has(maUngVien)) {
      const kiemTra = await delegate.findFirst({
        where: { [truongMa]: maUngVien },
        select: { [truongMa]: true },
      });
      if (!kiemTra) {
        return maUngVien;
      }
    }
    stt += 1;
  }

  return `${prefix}${Date.now().toString(36).toUpperCase()}`;
}

