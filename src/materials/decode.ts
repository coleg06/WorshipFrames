// SPDX-License-Identifier: Apache-2.0
import { decode } from 'jpeg-js';

export type Material = { width: number; height: number; data: Uint8Array };

/** Use the same bounded decoder in the offline engine, Studio and workers. */
export function decodePlate(jpeg: string): Material {
  const binary = atob(jpeg);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return decode(bytes, {
    useTArray: true, formatAsRGBA: true, tolerantDecoding: false,
    maxResolutionInMP: 4, maxMemoryUsageInMB: 96,
  });
}
