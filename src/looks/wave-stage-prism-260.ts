// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks

import { PRISM_CURTAIN, SONIC_RIBBON } from './spectral-stage.js';
import { DUAL_HORIZON, SILK_HALO } from './silk-curtains.js';
import { PRISM_DAWN } from './prism-dawn.js';
import { FANLIGHT } from './fanlight.js';
import { SILVERPOOL } from './silverpool.js';
import { ILLUMINATION } from './illumination.js';
import { FRESNEL } from './lantern-lens.js';
import { SPIRAL_BEAMS } from './helix-rail.js';
import { RIBBON_SLING } from './silk-orbit.js';
import { GOLDEN_SPIRALS } from './sun-inlay.js';
import { CROSS_HAZE, VELVET_SPOTS } from './cross-light.js';
import { NAVE_SKY, RIB_VAULT } from './nave.js';
import { stillLife } from './still-life.js';
import { AURORA_PRISM } from './prismatic-gradient.js';
import { CUT_CRYSTAL, GLASS_FINS } from './stage-optics.js';
import { WAVE_REBUILD_MILESTONE_F_LOOKS } from './wave-rebuild-milestone-f.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

type StageLook = Pick<LookManifest, 'id' | 'slug' | 'name' | 'family' | 'composition' |
  'defaultPaletteId' | 'params' | 'tags'> & { version?: number };

function look(spec: StageLook, source: { fragment: string; lightSource?: string }): LookManifest {
  return {
    ...spec, version: spec.version ?? 2, channels: ['O'], nativeOsc: 1, nativeRate: 0, nativeWinding: 0,
    breatheThreshold: 0, boilThreshold: 1, bitrateBoost: spec.family === 'haze' ? 1.2 : 1,
    defaultFinishId: 0, provenance: BEAM_SHADER_PROVENANCE, tier: 'supporter',
    fragmentSource: source.fragment, lightSource: source.lightSource,
  };
}

export const WAVE_STAGE_PRISM_LOOKS: readonly LookManifest[] = Object.freeze([
  stillLife(look({
    id: 241, slug: 'dichroic-glass-fins', name: 'Dichroic Glass Fins', family: 'pane',
    composition: 'columns', defaultPaletteId: 58, tags: ['pane', 'glass', 'prism', 'modern'],
    params: [param('pitch','Fin spacing',0.12,0.38,0.23,true), param('rake','Fin tilt',-0.6,0.6,0.24,true),
      param('split','Edge separation',0.04,0.19,0.105,false), param('sweep','Light travel',0.18,0.85,0.55,false)],
  }, { fragment: GLASS_FINS }), 'causticfield', 'glass'),
  stillLife(look({
    id: 242, slug: 'fresnel-lens-rings', name: 'Fresnel Lens Rings', family: 'pane',
    composition: 'field', defaultPaletteId: 60, tags: ['pane','optical','stage', 'beacon'],
    params: [param('pitch','Lens step',0.05,0.19,0.092,true), param('aperture','Glint aperture',0.1,0.85,0.47,true),
      param('offset','Optical offset',-0.55,0.55,-0.22,false), param('bevel','Ridge bevel',0.03,0.12,0.068,false)],
  }, { fragment: FRESNEL }), 'dioptric', 'glass'),
  stillLife(look({
    id: 243, slug: 'refract-arch-gallery', name: 'Refract Arch Gallery', family: 'pane',
    composition: 'columns', defaultPaletteId: 53, tags: ['pane','stained-glass','arch'],
    params: [param('bay','Arch bay width',0.24,0.76,0.46,true), param('rise','Arch rise',0.14,0.55,0.32,true),
      param('flutes','Glass flutes',3,11,7,false,{integer:true}),param('lead','Glass seam width',0.006,0.022,0.012,false)],
  }, { fragment: FANLIGHT }), 'vitrail', 'glass'),
  stillLife(look({
    id: 244, slug: 'crystal-facet-drift', name: 'Crystal Facet Drift', family: 'pane',
    composition: 'field', defaultPaletteId: 48, tags: ['pane','crystal','modern'],
    params: [param('facet','Crystal size',0.18,0.62,0.36,true),param('cut','Crystal cut',0.08,0.82,0.54,true),
      param('turn','Facet angle',-0.8,0.8,-0.23,false),param('polish','Edge polish',0.012,0.052,0.031,false)],
  }, { fragment: CUT_CRYSTAL }), 'rutile', 'glass'),
  stillLife(look({
    id: 245, slug: 'liquid-mercury-glass', name: 'Liquid Mercury Glass', family: 'material',
    composition: 'field', defaultPaletteId: 58, tags: ['material','glass','fluid'],
    params: [param('scale','Ripple scale',2.5,8,5.2,true),param('curl','Surface curl',0.28,1.8,0.95,true),
      param('focus','Reflection focus',0.025,0.12,0.062,false),param('rake','Wash rake',-0.8,0.8,0.33,false)],
  }, { fragment: SILVERPOOL }), 'loft', 'glass'),
  stillLife(look({
    id: 246, slug: 'double-helix-beams', name: 'Double Helix Beams', family: 'form',
    composition: 'horizon', defaultPaletteId: 58, tags: ['form','kinetic','bold', 'optical'],
    params: [param('pitch','Helix pitch',2.8,8,5.4,true),param('radius','Coil radius',0.08,0.36,0.22,true),
      param('gauge','Beam gauge',0.008,0.032,0.018,false),param('bridges','Cross links',0,1,0.66,false)],
  }, { fragment: SPIRAL_BEAMS }), 'loft', 'stage'),
  stillLife(look({
    id: 247, slug: 'sonic-wave-ribbon', name: 'Sonic Wave Ribbon', family: 'current',
    composition: 'horizon', defaultPaletteId: 48, tags: ['current','kinetic','worship'],
    params: [param('amplitude','Crest height',0.06,0.29,0.17,true),param('harmonic','Overtone spacing',2.5,9,5.2,true),
      param('spread','Voice spacing',0.014,0.095,0.055,false),param('wire','Filament glow',0.15,1.25,0.8,false)],
  }, { fragment: SONIC_RIBBON }), 'lightguide', 'fibre-optics'),
  stillLife(look({
    id: 248, slug: 'orbital-ribbon-sling', name: 'Orbital Ribbon Sling', family: 'form',
    composition: 'field', defaultPaletteId: 53, tags: ['form','kinetic','bold', 'satin'],
    params: [param('reach','Orbital reach',0.35,0.9,0.70,true),param('lift','Sling height',0.12,0.42,0.295,true),
      param('weave','Loop separation',0.1,0.65,0.37,false),param('gauge','Ribbon gauge',0.007,0.026,0.014,false)],
  }, { fragment: RIBBON_SLING }), 'charmeuse', 'fabric'),
  stillLife(look({
    id: 249, slug: 'prism-wave-curtain', name: 'Prism Wave Curtain', family: 'current',
    composition: 'columns', defaultPaletteId: 48, tags: ['current','gradient','stage','glass','pleated','dichroic'],
    params: [param('pleats','Pleat spacing',0.13,0.42,0.245,true),param('sway','Curtain sway',0.018,0.14,0.08,true),
      param('bias','Bias cut',-0.4,0.4,0.12,false),param('edge','Selvedge width',0.01,0.055,0.019,false)],
  }, { fragment: PRISM_CURTAIN }), 'dichroism', 'glass'),
  stillLife(look({
    id: 250, slug: 'horizon-ribbon-sweep', name: 'Horizon Ribbon Sweep', family: 'current',
    composition: 'horizon', defaultPaletteId: 58, tags: ['current','gradient','modern','organza','gold','ribbon'],
    params: [param('opening','Stage opening',0.16,0.43,0.31,true),param('arc','Ribbon bow',0.025,0.18,0.105,true),
      param('silk','Silk width',0.008,0.044,0.024,false),param('offset','Hem offset',0.013,0.075,0.042,false)],
  }, { fragment: DUAL_HORIZON }), 'organdy', 'textile'),
  ...WAVE_REBUILD_MILESTONE_F_LOOKS.filter(look => look.id === 251),
  stillLife(look({
    id: 252, slug: 'celtic-knot-light', name: 'Celtic Knot Light', family: 'form',
    composition: 'horizon', defaultPaletteId: 60, tags: ['form','sacred','celtic'],
    params: [param('repeat','Knot spacing',0.33,0.82,0.59,true),param('reach','Knot height',0.09,0.30,0.18,true),
      param('strap','Braid width',0.01,0.035,0.024,false),param('emboss','Raised border',0.18,1,0.72,false)],
  }, { fragment: ILLUMINATION }), 'missal', 'metal'),
  ...WAVE_REBUILD_MILESTONE_F_LOOKS.filter(look => look.id === 253),
  stillLife(look({
    id: 254, slug: 'cathedral-rib-vault', name: 'Cathedral Rib Vault', family: 'form',
    composition: 'columns', defaultPaletteId: 58, tags: ['form','sacred','cathedral','gothic','church'],
    params: [param('span','Vault span',0.48,1.12,0.76,true),param('rise','Crown height',0.3,0.90,0.65,true),
      param('bays','Bay recession',0.55,0.85,0.70,false),param('stone','Rib thickness',0.006,0.022,0.012,false)],
  }, { fragment: RIB_VAULT, lightSource: NAVE_SKY }), 'narthex', 'architecture'),
  stillLife(look({
    id: 255, slug: 'golden-ratio-spirals', name: 'Golden Ratio Spirals', family: 'form',
    composition: 'field', defaultPaletteId: 58, tags: ['form','sacred','bold', 'goldwork'],
    params: [param('span','Spiral span',0.22,0.64,0.42,true),param('opening','Arm separation',0.38,1.5,0.95,true),
      param('ink','Arc width',0.004,0.018,0.008,false),param('stars','Star size',0.005,0.027,0.014,false)],
  }, { fragment: GOLDEN_SPIRALS }), 'cloisonne', 'metal'),
  stillLife(look({
    id: 256, slug: 'velvet-spotlight-cross', name: 'Velvet Spotlight Cross', family: 'haze',
    composition: 'field', defaultPaletteId: 58, tags: ['haze','stage','spotlight','beams'],
    params: [param('aim','Crossing angle',0.44,1.45,0.91,true),param('cone','Cone spread',0.02,0.13,0.064,true),
      param('travel','Fixture sweep',0.03,0.25,0.11,false),param('dust','Dust light',0.15,1.25,0.80,false)],
  }, { fragment: VELVET_SPOTS, lightSource: CROSS_HAZE }), 'diagonals', 'stage'),
  look({
    id: 257, version: 4, slug: 'aurora-prism-veil', name: 'Aurora Prism Veil', family: 'haze',
    composition: 'columns', defaultPaletteId: 53, tags: ['haze','aurora','gradient'],
    params: [param('fold','Veil fold',2.7,7.4,4.8,true),param('fall','Veil fall',0.09,0.43,0.26,true),
      param('twist','Skyward twist',0.1,1.1,0.62,false),param('silvery','Ray glint',0.15,1.2,0.88,false)],
  }, { fragment: AURORA_PRISM }),
  ...WAVE_REBUILD_MILESTONE_F_LOOKS.filter(look => look.id === 258),
  stillLife(look({
    id: 259, slug: 'silk-halo-pulse', name: 'Silk Halo Pulse', family: 'current',
    composition: 'field', defaultPaletteId: 60, tags: ['current','gradient','modern','silk','halos','weave'],
    params: [param('spacing','Halo spacing',0.15,0.48,0.31,true),param('oval','Silk aspect',0.5,1.55,0.95,true),
      param('width','Halo width',0.018,0.105,0.057,false),param('offset','Edge offset',-0.2,0.28,0.04,false)],
  }, { fragment: SILK_HALO }), 'changeant', 'textile'),
  stillLife(look({
    id: 260, slug: 'sanctuary-prism-dawn', name: 'Sanctuary Prism Dawn', family: 'haze',
    composition: 'horizon', defaultPaletteId: 48, tags: ['haze','gradient','dawn','landscape','lake','island','church','mountains'],
    params: [param('radius','Sun glow radius',0.17,0.49,0.32,true),param('height','Horizon height',-0.37,-0.06,-0.24,true),
      param('spread','Spectral spacing',0.014,0.07,0.039,false),param('mirror','Water reflection',0.1,1,0.63,false)],
  }, { fragment: PRISM_DAWN }), 'pieve', 'chapel'),
]);
