// SPDX-License-Identifier: Apache-2.0
import { decodePlate, type Material } from './decode.js';

// These are local, fixed camera plates. Never decode a URL, user input or
// arbitrary bytes from a recipe. A scene selects an entry by manifest key.
type Source = string | (() => Promise<string>);
const plates = new Map<string, Source>();
const pending = new Map<string, Promise<void>>();

/** Internal to the two package entry points. An embedded source always
 * takes precedence if an embed and the full catalog share a module graph. */
export function registerMaterial(name: string, source: Source): void {
  if (!plates.has(name) || typeof source === 'string') plates.set(name, source);
}

// Two full-size decoded frames cover an A/B comparison and a second
// renderer for a still or Live view. Do not keep a gallery's worth of RGBA.
const pixels = new Map<string, Material>();
const MAX_DECODED = 2;
let decodeAsync: ((jpeg: string) => Promise<Material>) | undefined;

export function setMaterialDecoder(decode?: (jpeg: string) => Promise<Material>) {
  decodeAsync = decode;
}

function remember(name: string, image: Material): Material {
  pixels.delete(name);
  pixels.set(name, image);
  if (pixels.size > MAX_DECODED) pixels.delete(pixels.keys().next().value!);
  return image;
}

/** No scheduling boundary for ready or procedural Looks. A failed import
 * releases the pending entry so subsequent attempts can start again. */
export function prepareMaterial(name: string | undefined): Promise<void> | undefined {
  if (!name) return;
  const entry = plates.get(name);
  if (!entry) throw new Error(`Unknown material: ${name}`);
  if (typeof entry === 'string' && (!decodeAsync || pixels.has(name))) return;
  let task = pending.get(name);
  if (!task) {
    const source = typeof entry === 'string' ? Promise.resolve(entry) : entry();
    task = source.then(async jpeg => {
      plates.set(name, jpeg);
      if (decodeAsync && !pixels.has(name)) {
        const image = await decodeAsync(jpeg).catch(() => decodePlate(jpeg));
        remember(name, image);
      }
    }).finally(() => { pending.delete(name); });
    pending.set(name, task);
  }
  return task;
}

/** Renderer-owned pixels in top-down sRGB row order. Recovery is synchronous
 * even if a different context evicted the decoded copy since the last draw. */
export function readMaterial(name: string): Material {
  const jpeg = plates.get(name);
  if (!jpeg) throw new Error(`Unknown material: ${name}`);
  if (typeof jpeg !== 'string') throw new Error(`Prepare the material before rendering: ${name}`);
  return remember(name, pixels.get(name) ?? decodePlate(jpeg));
}
