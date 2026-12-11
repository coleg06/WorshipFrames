// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

/**
 * The Worship Frames Look collection.
 *
 * IDs are immutable and append-only (uint16, Frame Code). Never renumber,
 * never reuse an ID; ship visual changes as a new `version` so old Recipes
 * can name exactly what they rendered.
 *
 * GLSL contract (see ../types.ts): each `fragmentSource` defines
 *   vec3 renderLook(vec2 uv, vec2 fragNorm)
 * using only the guaranteed uniforms and stdlib. Sources never declare
 * uniforms, `precision`, `#version` or `main`; any look-local helper is
 * prefixed with the Look's slug so sources can be concatenated safely.
 */

import type { LookFamily, LookManifest } from '../types.js';
import { CURRENT_LOOKS } from './current.js';
import { FORM_LOOKS } from './form.js';
import { HAZE_LOOKS } from './haze.js';
import { MATERIAL_LOOKS } from './material.js';
import { PANE_LOOKS } from './pane.js';
import { WAVE_STAGE_LOOKS } from './wave-stage.js';
import { WAVE_MODERN_LOOKS } from './wave-modern.js';
import { WAVE_SACRED_LIGHT_LOOKS } from './wave-sacred-light.js';
import { WAVE_ARCHITECTURAL_KINETIC_LOOKS } from './wave-architectural-kinetic.js';
import { WAVE_ELEMENTS_NATURE_LOOKS } from './wave-elements-nature.js';
import { WAVE_TACTILE_GRAPHIC_LOOKS } from './wave-tactile-graphic.js';
import { WAVE_GRADIENTS_GLITTER_MOUNTAINS_LOOKS } from './wave-gradients-glitter-mountains.js';
import { WAVE_BOLD_ARC_A_LOOKS } from './wave-bold-arc-forms-a.js';
import { WAVE_BOLD_ARC_B_LOOKS } from './wave-bold-arc-forms-b.js';
import { WAVE_STAINED_GLASS_LOOKS } from './wave-stained-glass-cathedral.js';
import { WAVE_VIBRANT_GRADIENTS_LOOKS } from './wave-vibrant-gradients.js';
import { WAVE_COMPLEX_GEOMETRY_LOOKS } from './wave-complex-geometry.js';
import { WAVE_NATURE_FESTIVE_LOOKS } from './wave-nature-festive-200.js';
import { WAVE_MODERN_STAGE_LOOKS } from './wave-modern-stage-220.js';
import { WAVE_SEASONAL_KINETIC_LOOKS } from './wave-seasonal-kinetic-240.js';
import { WAVE_STAGE_PRISM_LOOKS } from './wave-stage-prism-260.js';
import { WAVE_SIGNATURE_280_LOOKS } from './wave-signature-280.js';
import { WAVE_MILESTONE_300_LOOKS } from './wave-milestone-300.js';

export { BEAM_SHADER_PROVENANCE } from './shared.js';

export interface LookFamilyInfo {
  readonly id: LookFamily;
  readonly name: string;
  readonly numeral: string;
  readonly description: string;
}

/** The five families, in display order (Roman numerals are the rubric numerals). */
export const LOOK_FAMILIES: readonly LookFamilyInfo[] = Object.freeze([
  {
    id: 'haze',
    name: 'Haze',
    numeral: 'I',
    description: 'Light moving through atmosphere: the stage haze every church already runs.',
  },
  {
    id: 'current',
    name: 'Current',
    numeral: 'II',
    description: 'Slow fluid motion: fabric, deep water, smoke.',
  },
  {
    id: 'pane',
    name: 'Pane',
    numeral: 'III',
    description: 'Light seen through architectural glass.',
  },
  {
    id: 'material',
    name: 'Material',
    numeral: 'IV',
    description: 'Surfaces, print and texture: the handmade register.',
  },
  {
    id: 'form',
    name: 'Form',
    numeral: 'V',
    description: 'Quiet geometry: architecture, arcs, planes.',
  },
] satisfies LookFamilyInfo[]);

/** All shipping Looks, ordered by immutable ID (1..12 are the P0 collection). */
export const LOOKS: readonly LookManifest[] = Object.freeze(
  [
    ...HAZE_LOOKS, ...CURRENT_LOOKS, ...PANE_LOOKS, ...MATERIAL_LOOKS, ...FORM_LOOKS,
    ...WAVE_STAGE_LOOKS, ...WAVE_MODERN_LOOKS, ...WAVE_SACRED_LIGHT_LOOKS,
    ...WAVE_ARCHITECTURAL_KINETIC_LOOKS, ...WAVE_ELEMENTS_NATURE_LOOKS,
    ...WAVE_TACTILE_GRAPHIC_LOOKS, ...WAVE_GRADIENTS_GLITTER_MOUNTAINS_LOOKS,
    ...WAVE_BOLD_ARC_A_LOOKS, ...WAVE_BOLD_ARC_B_LOOKS,
    ...WAVE_STAINED_GLASS_LOOKS, ...WAVE_VIBRANT_GRADIENTS_LOOKS,
    ...WAVE_COMPLEX_GEOMETRY_LOOKS, ...WAVE_NATURE_FESTIVE_LOOKS,
    ...WAVE_MODERN_STAGE_LOOKS, ...WAVE_SEASONAL_KINETIC_LOOKS,
    ...WAVE_STAGE_PRISM_LOOKS, ...WAVE_SIGNATURE_280_LOOKS,
    ...WAVE_MILESTONE_300_LOOKS,
  ]
    .map((look): LookManifest => ({ ...look, tier: look.id <= 12 ? 'free' : 'supporter' }))
    .sort((a, b) => a.id - b.id),
);

const LOOKS_BY_ID = new Map<number, LookManifest>(LOOKS.map((l) => [l.id, l]));
const LOOKS_BY_SLUG = new Map<string, LookManifest>(LOOKS.map((l) => [l.slug, l]));

export function getLookById(id: number): LookManifest | undefined {
  return LOOKS_BY_ID.get(id);
}

export function getLookBySlug(slug: string): LookManifest | undefined {
  return LOOKS_BY_SLUG.get(slug);
}

export function getLooksByFamily(family: LookFamily): readonly LookManifest[] {
  return LOOKS.filter((l) => l.family === family);
}

/** The Look a fresh Studio opens on (Christmas is close: Lantern in Candlelight). */
export const DEFAULT_LOOK_ID = 1;

export {
  CURRENT_LOOKS, FORM_LOOKS, HAZE_LOOKS, MATERIAL_LOOKS, PANE_LOOKS,
  WAVE_STAGE_LOOKS, WAVE_MODERN_LOOKS, WAVE_SACRED_LIGHT_LOOKS,
  WAVE_ARCHITECTURAL_KINETIC_LOOKS, WAVE_ELEMENTS_NATURE_LOOKS,
  WAVE_TACTILE_GRAPHIC_LOOKS, WAVE_GRADIENTS_GLITTER_MOUNTAINS_LOOKS,
  WAVE_BOLD_ARC_A_LOOKS, WAVE_BOLD_ARC_B_LOOKS,
  WAVE_STAINED_GLASS_LOOKS, WAVE_VIBRANT_GRADIENTS_LOOKS,
  WAVE_COMPLEX_GEOMETRY_LOOKS, WAVE_NATURE_FESTIVE_LOOKS,
  WAVE_MODERN_STAGE_LOOKS, WAVE_SEASONAL_KINETIC_LOOKS,
  WAVE_STAGE_PRISM_LOOKS, WAVE_SIGNATURE_280_LOOKS,
  WAVE_MILESTONE_300_LOOKS,
};
