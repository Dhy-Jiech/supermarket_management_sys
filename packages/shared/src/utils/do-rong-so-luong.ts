/**
 * Tính chiều rộng CSS (đơn vị `ch`) tự co giãn cho ô nhập số lượng
 * theo số lượng ký tự hiện tại để không bao giờ bị cắt mất chữ số bên phải
 * (hỗ trợ cả số nguyên lớn như 10000 lẫn số thập phân cân ký như 12.345).
 */
export function tinhDoRongOInputSoLuong(
  giaTri: number | string | null | undefined,
  tuyChon?: { toiThieuCh?: number; toiDaCh?: number; demThemCh?: number },
): string {
  const toiThieuCh = tuyChon?.toiThieuCh ?? 4.5;
  const toiDaCh = tuyChon?.toiDaCh ?? 14;
  const demThemCh = tuyChon?.demThemCh ?? 2.4;
  const chuoi =
    giaTri === null || giaTri === undefined ? '' : String(giaTri).trim();
  const doDai = Math.max(1, chuoi.length);
  const ch = Math.min(
    toiDaCh,
    Math.max(toiThieuCh, Number((doDai + demThemCh).toFixed(2))),
  );
  return `${ch}ch`;
}

