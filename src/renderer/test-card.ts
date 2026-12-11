// SPDX-License-Identifier: Apache-2.0
import type { OutputSpec } from '../types.js';
import { computeTotalFrames } from '../loop/index.js';
export interface TestCardSpec extends OutputSpec {
  frameIndex?: number;
  codec?: string;
  date?: string;
  shareCode?: string;
}
/** Original calibration artwork. Coordinates and grid lines lie on exact device pixels. */
export function renderTestCardToCanvas(canvas: HTMLCanvasElement | OffscreenCanvas, spec: TestCardSpec): void {
  const { width: w, height: h } = spec;
  if (!Number.isSafeInteger(w) || !Number.isSafeInteger(h) || w < 1 || h < 1) throw new RangeError('Invalid test card dimensions');
  if (canvas.width !== w) canvas.width = w; if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new Error('Canvas 2D is unavailable');
  ctx.resetTransform(); ctx.globalAlpha = 1; ctx.fillStyle = '#101010'; ctx.fillRect(0, 0, w, h);
  const scale = Math.min(w / 1920, h / 1080), font = Math.max(10, Math.round(20 * scale));
  ctx.font = `${font}px monospace`; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  const cw = Math.round(spec.cabinetWidth ?? 192), ch = Math.round(spec.cabinetHeight ?? 192);
  if (Number.isSafeInteger(cw) && Number.isSafeInteger(ch) && cw >= 8 && ch >= 8) {
    ctx.fillStyle = '#414141';
    for (let x = cw; x < w; x += cw) ctx.fillRect(x, 0, 1, h);
    for (let y = ch; y < h; y += ch) ctx.fillRect(0, y, w, 1);
  }
  ctx.fillStyle = '#ff922f'; for (let x = 1920; x < w; x += 1920) { ctx.fillRect(x, 0, 1, h); ctx.fillText(`${x}px split`, x + 6, Math.round(h * 0.35)); }
  const rect = (x: number, y: number, rw: number, rh: number, color: string): void => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.round(rw), Math.round(rh)); };
  const bars = ['#bfbfbf', '#bfbf00', '#00bfbf', '#00bf00', '#bf00bf', '#bf0000', '#0000bf'];
  const barTop = Math.round(h * 0.08), barHeight = Math.round(h * 0.18);
  bars.forEach((c, i) => rect(w * i / 7, barTop, Math.ceil(w / 7), barHeight, c));
  const size = Math.max(8, Math.round(Math.min(w / 6, h * 0.17)));
  for (const fraction of [0.25, 0.5, 0.75]) {
    const x = Math.round(w * fraction), y = Math.round(h * 0.5);
    ctx.lineWidth = 1; ctx.strokeStyle = '#eeeeee';
    ctx.strokeRect(x - size / 2 + 0.5, y - size / 2 + 0.5, size, size);
    ctx.beginPath(); ctx.arc(x + 0.5, y + 0.5, size / 2, 0, Math.PI * 2); ctx.stroke();
    rect(x, y - size / 2, 1, size, '#818181'); rect(x - size / 2, y, size, 1, '#818181');
    ctx.fillStyle = '#eee'; ctx.textAlign = 'center'; ctx.fillText(`${x}, ${y}`, x, y + size / 2 + 8);
  }
  ctx.textAlign = 'left';
  const levels = [16,20,24,32,235,240,255], patchTop = h * 0.64, patchH = h * 0.09;
  levels.forEach((v, i) => { rect(i * w / 7, patchTop, Math.ceil(w / 7), patchH, `rgb(${v},${v},${v})`); ctx.fillStyle = v > 128 ? '#000' : '#fff'; ctx.fillText(String(v), i * w / 7 + 7, patchTop + 5); });
  for (let x = 0; x < w; x++) { const v = Math.round(x / Math.max(1,w-1) * 255); rect(x, h * 0.75, 1, h * 0.05, `rgb(${v},${v},${v})`); }
  for (let i = 0; i < 10; i++) { const v = Math.round(i / 9 * 255); rect(i * w / 10, h * 0.81, Math.ceil(w/10), h * 0.035, `rgb(${v},${v},${v})`); }
  const n = computeTotalFrames(spec.loopSeconds, spec.fps), k = ((spec.frameIndex ?? 0) % n + n) % n;
  if (spec.format === 'mp4') {
    rect(k % w, 1, 1, h - 2, '#fff');
    ctx.font = `${Math.max(14, Math.round(64 * scale))}px monospace`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    const digits = Math.max(3, String(n-1).length); ctx.fillText(`${String(k).padStart(digits,'0')} / ${String(n-1).padStart(digits,'0')}`, w/2, h*0.87);
  }
  ctx.font = `${Math.max(9, Math.round(font*0.8))}px monospace`; ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
  const lines = [`WORSHIP FRAMES · ${w} x ${h} · ${spec.fps.num}/${spec.fps.den} fps · ${n} frames`, `${spec.codec ?? 'PNG'} · ${spec.date ?? new Date().toISOString().slice(0,10)} · grid ${cw} x ${ch}`, spec.shareCode ?? 'LED & PROJECTOR TEST CARD'];
  lines.forEach((line, i) => ctx.fillText(line, 10, h - (lines.length-i)*(font+2)-8));
  ctx.font = `${font}px monospace`;
  ctx.textAlign = 'left'; ctx.fillText('0, 0', 5, 5); ctx.fillText(`0, ${h-1}`, 5, h-font-4);
  ctx.textAlign = 'right'; ctx.fillText(`${w-1}, 0`, w-5, 5); ctx.fillText(`${w-1}, ${h-1}`, w-5, h-font-4);
  // Draw the one-pixel border last, so calibration content cannot cover it.
  rect(0,0,w,1,'#ff4040'); rect(w-1,0,1,h,'#40ff40'); rect(0,h-1,w,1,'#4080ff'); rect(0,0,1,h,'#ffff40');
}
