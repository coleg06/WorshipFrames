// SPDX-License-Identifier: Apache-2.0
import type { DesignConfig, GradeConfig, LookManifest, LoopMetrics, RationalFps } from '../types.js';

export const MAX_OUTPUT_DIM = 16384;
export const MAX_OUTPUT_PIXELS = 36_000_000;
export const MAX_OUTPUT_FRAMES = 36_000;
export const MAX_OUTPUT_BITRATE = 300_000_000;

function validFps(fps: RationalFps): void {
  if (!Number.isSafeInteger(fps.num) || !Number.isSafeInteger(fps.den) || fps.num <= 0 || fps.den <= 0) throw new RangeError('Invalid rational frame rate');
}
export function assertOutputLimits(spec: {
  width: number;
  height: number;
  fps?: RationalFps;
  loopSeconds?: number;
  frames?: number;
  bitrate?: number;
}): void {
  const { width, height, fps, loopSeconds, frames, bitrate } = spec;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
    throw new RangeError('Output dimensions must be positive whole pixels');
  }
  if (width > MAX_OUTPUT_DIM || height > MAX_OUTPUT_DIM) {
    throw new RangeError(`Output dimension exceeds maximum ${MAX_OUTPUT_DIM} px`);
  }
  if (width * height > MAX_OUTPUT_PIXELS) {
    throw new RangeError(`Output pixel count (${width * height}) exceeds maximum ${MAX_OUTPUT_PIXELS}`);
  }
  if (frames !== undefined) {
    if (fps !== undefined) validFps(fps);
    if (!Number.isSafeInteger(frames) || frames < 1 || frames > MAX_OUTPUT_FRAMES) {
      throw new RangeError(`Frame count must be between 1 and ${MAX_OUTPUT_FRAMES}`);
    }
  } else if (fps !== undefined && loopSeconds !== undefined) {
    const n = computeTotalFrames(loopSeconds, fps);
    if (n > MAX_OUTPUT_FRAMES) {
      throw new RangeError(`Frame count (${n}) exceeds maximum ${MAX_OUTPUT_FRAMES}`);
    }
  }
  if (bitrate !== undefined) {
    if (!Number.isFinite(bitrate) || bitrate < 0 || bitrate > MAX_OUTPUT_BITRATE) {
      throw new RangeError(`Bitrate must be between 0 and ${MAX_OUTPUT_BITRATE}`);
    }
  }
}
export function computeTotalFrames(loopSeconds: number, fps: RationalFps): number {
  validFps(fps);
  const n = Math.round(loopSeconds * Math.round(fps.num / fps.den));
  if (!Number.isFinite(loopSeconds) || loopSeconds <= 0 || !Number.isSafeInteger(n) || n < 1) throw new RangeError('Loop must contain at least one frame');
  return n;
}
export function computeExactDuration(totalFrames: number, fps: RationalFps): number {
  validFps(fps);
  return (totalFrames * fps.den) / fps.num;
}
export function frameTimestampUs(frameIndex: number, fps: RationalFps): number {
  validFps(fps);
  return Math.round((frameIndex * 1_000_000 * fps.den) / fps.num);
}
/** Integer PCG permutation; top 24 bits are exactly representable by GPU float32. */
export function seedToVec4(seed: number): [number, number, number, number] {
  let state = seed >>> 0;
  const next = (): number => {
    state = (Math.imul(state, 747796405) + 2891336453) >>> 0;
    const word = Math.imul(((state >>> ((state >>> 28) + 4)) ^ state), 277803737) >>> 0;
    return (((word >>> 22) ^ word) >>> 8) / 262144;
  };
  return [next(), next(), next(), next()];
}
export function computeLoopMetrics(look: LookManifest, speedQuant: number, loopSeconds: number, fps: RationalFps): LoopMetrics {
  const totalFrames = computeTotalFrames(loopSeconds, fps);
  const exactDurationSec = computeExactDuration(totalFrames, fps);
  const speed = Math.max(0, Math.min(255, Math.round(speedQuant)));
  const upperProgress = Math.max(0, speed - 128) / 127;
  // Add a quadratic above nominal to keep the response slope continuous at 1×.
  const speedMul = speed / 128 + (4 - 255 / 128) * upperProgress ** 2;
  const torusRadius = speedMul * look.nativeRate * exactDurationSec / (2 * Math.PI);
  const winding =
    speedMul === 0 || !look.channels.includes('W') || look.nativeWinding === 0
      ? 0
      : Math.max(1, Math.round((speedMul * look.nativeWinding * exactDurationSec) / 20));
  const oscHarmonic = speedMul === 0 || !look.channels.includes('O') ? 0 : Math.max(1, Math.round(speedMul * look.nativeOsc * exactDurationSec / 20));
  return { totalFrames, exactDurationSec, speedMul, torusRadius, winding, oscHarmonic,
    snappedSpeedMul: look.channels.includes('W') && look.nativeWinding !== 0 ? winding * 20 / (look.nativeWinding * exactDurationSec) : null,
    hint: speedMul === 0 || !look.channels.includes('E') ? 'none' : torusRadius < look.breatheThreshold ? 'breathe' : torusRadius > look.boilThreshold ? 'boil' : 'none' };
}
export function createDefaultGrade(): GradeConfig {
  return { exposure: 128, contrast: 128, saturation: 128, warmth: 128, lyricRoom: 0, lyricZone: 'center', grain: 0, vignette: 0, cameraSafe: false };
}
export function createDefaultDesign(look: LookManifest): DesignConfig {
  return {
    lookId: look.id, seed: 3141592653, paletteId: look.defaultPaletteId,
    lookParams: look.params.map(p => p.defaultQuant),
    finishId: look.defaultFinishId, finishParams: [...(look.defaultFinishParams ?? [])],
    speed: 128, complexity: 128, grade: createDefaultGrade(),
  };
}
export function recommendedBitrate(width: number, height: number, fps: RationalFps, bitrateBoost = 1, quality: 'standard' | 'high' = 'standard'): number {
  validFps(fps);
  return Math.round(Math.max(2_000_000, width * height * (fps.num / fps.den) * (quality === 'high' ? 0.32 : 0.22) * bitrateBoost) / 100_000) * 100_000;
}
