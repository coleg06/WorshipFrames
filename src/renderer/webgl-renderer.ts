// SPDX-License-Identifier: Apache-2.0
import type { ManifestLookup } from '../code/index.js';
import { PreviewRenderer, type RendererOptions } from './preview.js';
export type { LoupeState, RendererOptions } from './preview.js';
import { prepareMaterial, readMaterial } from '../materials/index.js';
import { LOOKS } from '../looks/index.js';
import { FINISHES } from '../finishes/index.js';
import { PALETTES } from '../palettes/index.js';

export const DEFAULT_LOOKUP: ManifestLookup = { looks: LOOKS, finishes: FINISHES, palettes: PALETTES };

/**
 * The optional wf-deferred package condition splits materials by Look.
 * Await the return value, when present, before calling setScene().
 * The default offline bundle and all procedural Looks are ready immediately.
 */
export function prepareLook(lookId: number, lookup: ManifestLookup = DEFAULT_LOOKUP): Promise<void> | undefined {
  return prepareMaterial(lookup.looks.find(look => look.id === lookId)?.material);
}

/** Standard renderer with the complete catalog, also used by the exporters. */
export class WorshipFramesRenderer extends PreviewRenderer {
  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, options: RendererOptions = {}) {
    super(canvas, { readMaterial, ...options, lookup: options.lookup ?? DEFAULT_LOOKUP });
  }
}
