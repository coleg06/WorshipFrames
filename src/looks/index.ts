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
import { WAVE_BLURRY_MESH_GRADIENTS } from './wave-blurry-mesh-gradients.js';
import { WAVE_NEON_OPTICAL_GLASS } from './wave-neon-optical-glass.js';
import { WAVE_NEON_FLUID_SILK } from './wave-neon-fluid-silk.js';
import { WAVE_NEON_MODERN_STAGE } from './wave-neon-modern-stage.js';
import { WAVE_REBUILD_STAINED_GLASS_LOOKS } from './wave-rebuild-stained-glass.js';
import { WAVE_REBUILD_CHRISTMAS_LOOKS } from './wave-rebuild-christmas.js';
import { WAVE_REBUILD_NATURE_MOUNTAINS_LOOKS } from './wave-rebuild-nature-mountains.js';
import { WAVE_REBUILD_MILESTONE_F_LOOKS } from './wave-rebuild-milestone-f.js';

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

/** Visually verified B-grade classics retained in default Studio curation. */
const VISUAL_QC_KEEP_IDS = new Set<number>([
  2, 4, 5, 19, 26, 34, 37, 40, 53, 69, 87, 92, 95, 97,
  103, 107, 109, 113, 116, 125, 128, 129, 162, 170, 193, 218, 220, 235, 244,
]);

/** Visually verified shader rebuilds (preserving immutable IDs and slugs). */
const REBUILT_LOOKS_BY_ID = new Map<number, LookManifest>(
  [
    ...WAVE_REBUILD_STAINED_GLASS_LOOKS,
    ...WAVE_REBUILD_CHRISTMAS_LOOKS,
    ...WAVE_REBUILD_NATURE_MOUNTAINS_LOOKS,
    ...WAVE_REBUILD_MILESTONE_F_LOOKS,
  ].map((look): [number, LookManifest] => [
    look.id,
    Object.freeze({ ...look, version: Math.max(2, look.version), featured: true, archived: false }),
  ]),
);

const NEW_SHOWCASE_LOOKS: readonly LookManifest[] = [
  ...WAVE_BLURRY_MESH_GRADIENTS,
  ...WAVE_NEON_OPTICAL_GLASS,
  ...WAVE_NEON_FLUID_SILK,
  ...WAVE_NEON_MODERN_STAGE,
].map((look): LookManifest => Object.freeze({ ...look, featured: true, archived: false }));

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
    .map((look): LookManifest => {
      const rebuilt = REBUILT_LOOKS_BY_ID.get(look.id);
      if (rebuilt) {
        return { ...rebuilt, tier: rebuilt.id <= 12 ? 'free' : 'supporter' };
      }
      return {
        ...look,
        tier: look.id <= 12 ? 'free' : 'supporter',
        featured: false,
        archived: !VISUAL_QC_KEEP_IDS.has(look.id),
      };
    })
    .concat(
      NEW_SHOWCASE_LOOKS.map((look): LookManifest => ({
        ...look,
        tier: look.id <= 12 ? 'free' : 'supporter',
      })),
    )
    .sort((a, b) => a.id - b.id),
);

/** Visually audited, non-archived Looks for default Studio browsing (featured first). */
export const CURATED_LOOKS: readonly LookManifest[] = Object.freeze(
  LOOKS.filter((l) => !l.archived).sort((a, b) => {
    if (Boolean(a.featured) !== Boolean(b.featured)) return a.featured ? -1 : 1;
    return b.id - a.id;
  }),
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
  WAVE_BLURRY_MESH_GRADIENTS, WAVE_NEON_OPTICAL_GLASS,
  WAVE_NEON_FLUID_SILK, WAVE_NEON_MODERN_STAGE,
  WAVE_REBUILD_STAINED_GLASS_LOOKS, WAVE_REBUILD_CHRISTMAS_LOOKS,
  WAVE_REBUILD_NATURE_MOUNTAINS_LOOKS, WAVE_REBUILD_MILESTONE_F_LOOKS,
};
