// SPDX-License-Identifier: Apache-2.0
import type { ManifestLookup } from '../code/index.js';
import { PreviewRenderer, type RendererOptions } from './preview.js';
export type { LoupeState, RendererOptions } from './preview.js';
import { LOOKS } from '../looks/index.js';
import { FINISHES } from '../finishes/index.js';
import { PALETTES } from '../palettes/index.js';

export const DEFAULT_LOOKUP: ManifestLookup = { looks: LOOKS, finishes: FINISHES, palettes: PALETTES };

/** Standard renderer with the complete catalog, also used by the exporters. */
export class WorshipFramesRenderer extends PreviewRenderer {
  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, options: RendererOptions = {}) {
    super(canvas, { ...options, lookup: options.lookup ?? DEFAULT_LOOKUP });
  }
}
