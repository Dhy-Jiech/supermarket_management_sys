/**
 * @file amThanhQuet.ts
 * @description Phát âm thanh bíp khi quét mã vạch bằng Web Audio API (không cần file mp3 ngoài).
 */

const KHOA_AM_THANH = 'st_pos_am_thanh_quet';

let audioCtxSingleton: AudioContext | null = null;

function layAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtxSingleton) {
    audioCtxSingleton = new Ctx();
  }
  if (audioCtxSingleton.state === 'suspended') {
    void audioCtxSingleton.resume().catch(() => undefined);
  }
  return audioCtxSingleton;
}

export function docTrangThaiAmThanhQuet(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(KHOA_AM_THANH);
    if (raw === '0') return false;
  } catch {
    // Bỏ qua trong môi trường test không có localStorage
  }
  return true;
}

export function luuTrangThaiAmThanhQuet(bat: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KHOA_AM_THANH, bat ? '1' : '0');
  } catch {
    // Bỏ qua
  }
}

export function phatAmThanhQuet(loai: 'thanh-cong' | 'loi'): void {
  try {
    const ctx = layAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (loai === 'thanh-cong') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1320, now);
      osc.frequency.exponentialRampToValueAtTime(1760, now + 0.07);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    } else {
      // Âm cảnh báo 2 nhịp trầm khi không tìm thấy mã
      [0, 0.12].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(idx === 0 ? 340 : 250, now + offset);
        gain.gain.setValueAtTime(0.18, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.105);
      });
    }
  } catch {
    // Không làm gián đoạn luồng bán hàng nếu trình duyệt chặn autoplay audio
  }
}

