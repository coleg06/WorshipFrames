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
import { MOTION_STUDIES } from './motion-studies.js';
import { SEASONAL_SCENES } from './seasonal-scenes.js';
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

/** Visually reviewed classics, including the 12 free Looks. */
const VISUAL_QC_KEEP_IDS = new Set<number>([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25,
  26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49,
  50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72,
  73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95,
  96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 113, 116, 121, 122, 123,
  124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 152,
  153, 154, 155, 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166, 167, 168, 169, 170,
  171, 172, 173, 174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185, 191, 192, 193,
  194, 195, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211, 212, 213, 214, 216, 217,
  218, 219, 220, 221, 222, 225, 227, 228, 229, 230, 231, 232, 233, 234, 235, 236, 238, 239,
  240, 241, 242, 243, 244, 245, 246, 247, 248, 249, 250, 252, 254, 255, 256, 257, 259, 260,
  261, 262, 263, 264, 265, 266, 267, 268, 269, 270, 271, 273, 274, 275, 276, 277, 281, 283,
  284, 285, 286, 287, 288, 289, 290, 291, 292, 293, 294, 295, 296, 297, 298,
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
  ...MOTION_STUDIES,
  ...SEASONAL_SCENES,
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

/** Stable free fallback when a player has no saved scene. */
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
  MOTION_STUDIES, SEASONAL_SCENES,
  WAVE_REBUILD_STAINED_GLASS_LOOKS, WAVE_REBUILD_CHRISTMAS_LOOKS,
  WAVE_REBUILD_NATURE_MOUNTAINS_LOOKS, WAVE_REBUILD_MILESTONE_F_LOOKS,
};
