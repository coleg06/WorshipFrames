// SPDX-License-Identifier: Apache-2.0
import type { VideoTransfer } from '../types.js';

// WebCodecs avc format supplies an AVCDecoderConfigurationRecord (avcC).
// Inspect the encoder's sequence headers independently of its JS colorSpace.
// H.264 7.3.2.1.1 (SPS), 7.3.2.1.1.1 (scaling list) and Annex E (VUI).
function videoSignal(sps: Uint8Array) {
  if ((sps[0]! & 0x9f) !== 7) throw new Error('Expected an AVC sequence parameter set');
  const rbsp = new Uint8Array(sps.length);
  let length = 0, zeros = 0;
  for (let i = 1; i < sps.length; i++) {
    const byte = sps[i]!;
    if (zeros >= 2 && byte === 3) { zeros = 0; continue; }
    rbsp[length++] = byte;
    zeros = byte === 0 ? zeros + 1 : 0;
  }
  let pos = 0;
  function bits(n: number): number {
    if (pos + n > length * 8) throw new Error('Truncated AVC sequence parameter set');
    let value = 0;
    for (let i = 0; i < n; i++, pos++) value = value * 2 + ((rbsp[pos >> 3]! >> (7 - (pos & 7))) & 1);
    return value;
  }
  function ue(): number {
    let n = 0;
    while (!bits(1)) if (++n > 31) throw new Error('Invalid AVC header code');
    return 2 ** n - 1 + bits(n);
  }
  function scalingList(size: number) {
    let next = 8;
    for (let i = 0; i < size && next; i++) {
      const code = ue();
      const delta = code % 2 ? (code + 1) / 2 : -code / 2;
      next = (next + delta) & 255;
    }
  }
  const profile = bits(8);
  bits(16); ue(); // constraint flags, level, seq_parameter_set_id
  if ([100, 110, 122, 244, 44, 83, 86, 118, 128, 138, 139, 134, 135].includes(profile)) {
    const chroma = ue();
    if (chroma === 3) bits(1);
    ue(); ue(); bits(1); // bit depth and transform bypass
    if (bits(1)) {
      for (let i = 0; i < (chroma === 3 ? 12 : 8); i++) if (bits(1)) scalingList(i < 6 ? 16 : 64);
    }
  }
  ue(); // log2_max_frame_num_minus4
  const order = ue();
  if (order === 0) ue();
  if (order === 1) {
    bits(1); ue(); ue();
    const count = ue();
    if (count > 255) throw new Error('Invalid AVC picture order cycle');
    for (let i = 0; i < count; i++) ue(); // skip signed offsets with the same code lengths
  }
  ue(); bits(1); ue(); ue(); // reference frames, gaps, picture width and height
  if (!bits(1)) bits(1); // interlaced
  bits(1); // direct_8x8_inference_flag
  if (bits(1)) { ue(); ue(); ue(); ue(); } // cropping
  if (!bits(1)) return null; // no VUI
  if (bits(1) && bits(8) === 255) bits(32); // extended sample aspect ratio
  if (bits(1)) bits(1); // overscan
  if (!bits(1)) return null; // no video signal type
  bits(3);
  const fullRange = bits(1);
  return { fullRange, color: bits(1) ? [bits(8), bits(8), bits(8)] : null };
}

export function checkAvcColor(description: AllowSharedBufferSource, transfer: VideoTransfer): void {
  const bytes = ArrayBuffer.isView(description)
    ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength)
    : new Uint8Array(description);
  const count = (bytes[5] ?? 0) & 31;
  if (bytes[0] !== 1 || !count) throw new Error('Missing AVC sequence parameter set');
  let offset = 6;
  for (let i = 0; i < count; i++) {
    const size = (bytes[offset]! << 8) | bytes[offset + 1]!;
    offset += 2;
    if (size === 0 || offset + size > bytes.length) throw new Error('Invalid AVC sequence parameter set length');
    const signal = videoSignal(bytes.subarray(offset, offset + size));
    offset += size;
    // Unspecified fields (code 2) can inherit the conventional video default.
    // The optional screen profile requires an explicit matching signal.
    if (transfer === 'srgb') {
      if (signal?.fullRange !== 0 || signal.color?.[0] !== 1 || signal.color[1] !== 13 || signal.color[2] !== 1) {
        throw new Error('AVC header did not confirm sRGB video. Try BT.709 instead.');
      }
    } else if (signal?.fullRange || signal?.color?.some(value => value !== 1 && value !== 2)) {
      throw new Error('AVC header conflicts with limited-range BT.709 video');
    }
  }
}
