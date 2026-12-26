// SPDX-License-Identifier: Apache-2.0
import { buildRecipeV1, buildRightsReceiptText, canonicalRecipeJson } from '../code/index.js';
import { DEFAULT_LOOKUP } from '../renderer/webgl-renderer.js';
import type { ExportResult } from '../types.js';
import type { ExportOptions } from './index.js';

export function manifests(options: ExportOptions) {
  const lookup = options.lookup ?? DEFAULT_LOOKUP;
  const design = options.scene.design;
  const look = lookup.looks.find(entry => entry.id === design.lookId);
  const finish = lookup.finishes.find(entry => entry.id === design.finishId);
  const palette = lookup.palettes.find(entry => entry.id === (design.paletteId ?? look?.defaultPaletteId));
  if (!look || !finish || !palette) throw new Error('Missing Look, Finish or Palette manifest');
  return { look, finish, palette };
}

export async function buildExportResult(
  options: ExportOptions,
  blob: Blob | null,
  byteLength: number,
  codec: string,
  path: ExportResult['path'],
  format: 'png' | 'mp4',
): Promise<ExportResult> {
  const { look, finish, palette } = manifests(options);
  const output = { ...options.output, format };
  const recipe = buildRecipeV1({ design: options.scene.design, output, look, finish, palette, codec,
    frameIndex: format === 'png' ? options.frameIndex : undefined,
    engineVersion: options.engineVersion, engineCommit: options.engineCommit });
  const recipeJson = canonicalRecipeJson(recipe);
  const slug = options.mode === 'test-card' ? 'test-card' : look.slug;
  const suffix = recipe.output.frameIndex ? `_f${recipe.output.frameIndex}` : '';
  const filename = options.filename ??
    `worshipframes_${slug}_${output.width}x${output.height}_${output.fps.label}p_${recipe.output.frames}f${suffix}.${format}`;
  return {
    blob, streamedToDisk: blob === null, byteLength, filename,
    mimeType: format === 'png' ? 'image/png' : 'video/mp4',
    codec, path,
    totalFrames: recipe.output.frames,
    exactDurationSec: recipe.output.exactDurationSec,
    recipe, recipeJson,
    rightsReceiptText: await buildRightsReceiptText(recipe, filename, recipeJson, undefined, options.mode),
    shareCode: recipe.shareCode,
  };
}
