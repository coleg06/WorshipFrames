// SPDX-License-Identifier: Apache-2.0
// Deliberately cap browser output at Level 5.2. Level 6 ultrawide decode is not
// a portable presentation-file promise; offer PNG or panel slices instead.
const AVC_LEVELS = [
  [0x28,245760,8192,20000], [0x29,245760,8192,50000], [0x2a,522240,8704,50000],
  [0x32,589824,22080,135000], [0x33,983040,36864,240000], [0x34,2073600,36864,240000],
] as const;
export function avcCodecString(w: number, h: number, fpsNum: number, fpsDen: number, bitrate: number, profile: '64' | '4d' = '64'): string | null {
  if (![w,h,fpsNum,fpsDen].every(x => Number.isSafeInteger(x) && x > 0) || !Number.isFinite(bitrate) || bitrate <= 0) return null;
  const mbW = Math.ceil(w/16), mbH = Math.ceil(h/16), fs = mbW*mbH, mbps = fs*fpsNum/fpsDen;
  for (const [idc,maxMBPS,maxFS,maxBR] of AVC_LEVELS) {
    const maxDim = Math.sqrt(8*maxFS);
    if (fs<=maxFS && mbW<=maxDim && mbH<=maxDim && mbps<=maxMBPS && bitrate<=maxBR*1000*(profile==='64'?1.25:1)) return `avc1.${profile}00${idc.toString(16).padStart(2,'0')}`;
  }
  return null;
}
