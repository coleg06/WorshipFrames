// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { TITANIUM_HORIZON_SOURCE } from './titanium.js';
import { HALFTONE_SWEEP_SOURCE } from './halftone.js';
import { WOODBLOCK_WAVES_SOURCE } from './woodprint.js';
import { MOSAIC_TESSERAE_SOURCE } from './mosaic.js';
import { WOVEN_TAPESTRY_SOURCE } from './tapestry.js';
import { MARBLE_RELIEF_SOURCE } from './marble.js';
import { FROSTED_TERRAZZO_SOURCE } from './seminato.js';
import { HAMMERED_BRASS_SOURCE } from './goldsmith.js';
import { PIN_TUCKS, PLEATED_SILK } from './pleats.js';
import { GATHERS, THEATRE } from './valance.js';
import { DIVIDE, HILLSHADE } from './hillshade.js';
import { DAYMARK } from './daymark.js';
import { EBRU } from './ebru.js';
import { IMPASTO } from './impasto.js';
import { stillLife } from './still-life.js';
import { GOLD_KINTSUGI_SOURCE } from './kintsugi.js';
import { STARS } from './cosmos.js';
import { LIGHT_RESPONSE } from './radiance.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';
import type { LookManifest } from '../types.js';

/* ------------------------------------------------------------------ 90 */
const CHIAROSCURO_SPOTS_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 ink=gel(u_pal[1]),light=gel(u_pal[2]),sun=gel(u_pal[3]);
    float fleck=grainField(p,279.6);
    float dust=stream(p*vec2(3.19,4.11)+u_seed.yx,vec2(1.2,0.83),drift()+0.34);
    float wall=exp2(1.51*billow(p*4.61+u_seed.xy)+0.16*fleck);
    vec3 c=ink*(0.028+0.021*wall);
    for(int i=0;i<4;i++){
      float k=float(i);
      float x=(-1.0+0.67*k)*0.72;
      float dx=0.22+0.74*u_p.y*sin(t+1.67*k+u_seed.z);
      float depth=0.59-p.y;
      float d=p.x-x+depth*dx;
      float width=u_p.x*(0.51+0.76*depth);
      float beam=bell(d/width)+0.51*bell(d/width*3.87);
      float pool=spot(vec2((p.x-x+dx)/width,(p.y+0.377)*21.57));
      float energy=0.48+0.38*cos(1.98*k+t);
      c+=light*(0.19*beam*energy*exp2(1.46*dust)+0.079*beam*wall);
      c+=sun*pool*u_p.z*(0.41+0.12*fleck)*energy;
    }
    c+=stars(p+0.053*orbit(t),19.71,7.47,t,0.14+0.49*u_complexity,0.74,sun);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

/** IDs 85..100 are permanent; array position is never serialized. */
export const WAVE_TACTILE_GRAPHIC_LOOKS: readonly LookManifest[] = Object.freeze([
  stillLife({
    id: 85, slug: 'woven-tapestry', name: 'Woven Tapestry', family: 'material',
    version: 2, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 21, defaultFinishId: 0,
    params: [
      param('thread', 'Thread width', 0.012, 0.045, 0.024, true),
      param('relief', 'Weave relief', 0, 1, 0.65, true),
      param('motif', 'Dyed motif', 0, 1, 0.6, false),
    ],
    fragmentSource: WOVEN_TAPESTRY_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['tapestry', 'textile', 'woven', 'tactile'],
  }, 'gobelin', 'textile'),
  stillLife({
    id: 86, slug: 'woodblock-waves', name: 'Woodblock Waves', family: 'current',
    version: 2, composition: 'horizon', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 30, defaultFinishId: 0,
    params: [
      param('scale', 'Wave scale', 0.10, 0.34, 0.20, true),
      param('swell', 'Tidal swell', 0, 1, 0.65, true),
      param('keyline', 'Ink keyline', 0.015, 0.09, 0.04, false),
    ],
    fragmentSource: WOODBLOCK_WAVES_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['woodblock', 'printmaking', 'waves', 'water'],
  }, 'mokuhanga', 'print'),
  stillLife({
    id: 87, slug: 'impasto-drift', name: 'Impasto Light', family: 'material',
    version: 2, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.03, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.08, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 24, defaultFinishId: 0,
    params: [
      param('scale', 'Stroke scale', 0.6, 2.4, 1.2, true),
      param('thickness', 'Paint thickness', 0.2, 1.4, 0.8, true),
      param('gloss', 'Wet gloss', 0, 1, 0.45, false),
    ],
    fragmentSource: IMPASTO, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['oil-paint', 'impasto', 'painterly', 'canvas', 'brush', 'texture'],
  }, 'daub', 'texture'),
  stillLife({
    id: 88, slug: 'hammered-brass', name: 'Hammered Brass', family: 'material',
    version: 2, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 26, defaultFinishId: 0,
    params: [
      param('dimple', 'Hammer size', 0.06, 0.22, 0.11, true),
      param('depth', 'Dent depth', 0.2, 1.4, 0.8, true),
      param('sheen', 'Antique sheen', 0, 1, 0.55, false),
    ],
    fragmentSource: HAMMERED_BRASS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['brass', 'metal', 'hammered', 'antique'],
  }, 'planished', 'metalwork'),
  {
    id: 89, slug: 'gold-kintsugi', name: 'Gold Kintsugi', family: 'material',
    version: 2, composition: 'field', channels: ['E', 'O'],
    nativeRate: 0.02, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.06, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 32, defaultFinishId: 0,
    params: [
      param('scale', 'Fracture scale', 0.7, 2.2, 1.3, true),
      param('veinWidth', 'Gold vein width', 2.5, 8, 4, true, { unit: 'px' }),
      param('gold', 'Gold fill', 0.3, 1, 0.8, false),
    ],
    fragmentSource: GOLD_KINTSUGI_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['kintsugi', 'obsidian', 'gold', 'luxury'],
  },
  {
    id: 90, slug: 'chiaroscuro-spots', name: 'Chiaroscuro Spots', family: 'form',
    version: 2, composition: 'columns', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 40, defaultFinishId: 0,
    params: [
      param('beam', 'Beam width', 0.05, 0.22, 0.10, true),
      param('sweep', 'Sweep travel', 0.1, 1, 0.55, true),
      param('pool', 'Floor pool', 0, 1, 0.55, false),
    ],
    fragmentSource: CHIAROSCURO_SPOTS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['theatrical', 'spotlight', 'chiaroscuro', 'drama'],
  },
  {
    id: 91, slug: 'topo-ridge-light', name: 'Topographic Ridge Light', family: 'material',
    version: 3, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.035, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.1, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 116, defaultFinishId: 0,
    params: [
      param('scale', 'Terrain scale', 0.6, 2.0, 1.1, true),
      param('levels', 'Elevation steps', 6, 16, 10, true),
      param('ridgeWidth', 'Ridge light width', 2.5, 8, 3.5, false, { unit: 'px' }),
      param('relief', 'Hillshade relief', 0, 1.6, 0.9, false),
    ],
    fragmentSource: HILLSHADE, lightSource: DIVIDE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['topographic', 'terrain', 'map', 'hillshade', 'mountains', 'contour'],
  },
  stillLife({
    id: 92, slug: 'silk-pleat-drape', name: 'Silk Pleat Drape', family: 'material',
    version: 2, composition: 'columns', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 31, defaultFinishId: 0,
    params: [
      param('pleat', 'Pleat width', 0.10, 0.40, 0.22, true),
      param('sag', 'Cloth sag', 0, 1, 0.6, true),
      param('sheen', 'Satin sheen', 0, 1, 0.6, false),
    ],
    fragmentSource: PLEATED_SILK, lightSource: PIN_TUCKS, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['silk', 'satin', 'drape', 'soft', 'folds', 'pleats', 'damask'],
  }, 'damask', 'textile'),
  stillLife({
    id: 93, slug: 'frosted-terrazzo', name: 'Frosted Terrazzo', family: 'pane',
    version: 2, composition: 'field', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 23, defaultFinishId: 0,
    params: [
      param('chip', 'Chip scale', 0.12, 0.45, 0.24, true),
      param('shimmer', 'Frost shimmer', 0, 1, 0.55, true),
      param('mottle', 'Matrix mottle', 0, 1, 0.4, false),
    ],
    fragmentSource: FROSTED_TERRAZZO_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['terrazzo', 'stone', 'frosted', 'modern'],
  }, 'seminato', 'pavement'),
  stillLife({
    id: 94, slug: 'halftone-sweep', name: 'Halftone Praise Sweep', family: 'form',
    version: 2, composition: 'horizon', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 43, defaultFinishId: 0,
    params: [
      param('dot', 'Dot pitch', 0.02, 0.07, 0.036, true),
      param('bands', 'Sweep bands', 0.4, 2.4, 1.0, true),
      param('ink', 'Ink load', 0.4, 1, 0.8, false),
    ],
    fragmentSource: HALFTONE_SWEEP_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['halftone', 'print', 'praise', 'graphic'],
  }, 'benediction', 'print'),
  {
    id: 95, slug: 'marbled-ink', name: 'Marbled Ink', family: 'haze',
    version: 3, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.03, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.08, boilThreshold: 1.5, bitrateBoost: 1.25,
    defaultPaletteId: 127, defaultFinishId: 0,
    params: [
      param('scale', 'Marble scale', 0.5, 1.8, 0.9, true),
      param('swirl', 'Ink swirl', 0.2, 1.4, 0.8, true),
      param('diffusion', 'Ink diffusion', 0, 1, 0.3, false),
    ],
    fragmentSource: EBRU, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['marbling', 'ink', 'ebru', 'printmaking'],
  },
  stillLife({
    id: 96, slug: 'titanium-horizon', name: 'Titanium Horizon', family: 'material',
    version: 2, composition: 'horizon', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 34, defaultFinishId: 0,
    params: [
      param('brush', 'Brush density', 40, 130, 80, true),
      param('horizon', 'Horizon height', 0.3, 0.6, 0.45, true),
      param('glint', 'Glint strength', 0, 1, 0.6, false),
    ],
    fragmentSource: TITANIUM_HORIZON_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['titanium', 'metal', 'brushed', 'horizon'],
  }, 'hairline', 'metal'),
  stillLife({
    id: 97, slug: 'theatre-velvet', name: 'Theatre Velvet', family: 'current',
    version: 2, composition: 'columns', channels: ['E', 'O'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.08, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 29, defaultFinishId: 0,
    params: [
      param('fold', 'Fold width', 0.18, 0.60, 0.34, true),
      param('billow', 'Billow', 0.1, 0.9, 0.45, true),
      param('nap', 'Velvet nap', 0.2, 1, 0.7, false),
    ],
    fragmentSource: THEATRE, lightSource: GATHERS, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['velvet', 'curtain', 'theatre', 'luxury', 'tassels', 'stage', 'theater'],
  }, 'garnet', 'textile'),
  stillLife({
    id: 98, slug: 'mosaic-tesserae', name: 'Mosaic Tesserae', family: 'pane',
    version: 2, composition: 'field', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 44, defaultFinishId: 0,
    params: [
      param('tile', 'Tile size', 0.03, 0.10, 0.055, true),
      param('hand', 'Hand-set irregularity', 0, 1, 0.6, true),
      param('glint', 'Gold glint', 0, 1, 0.55, false),
    ],
    fragmentSource: MOSAIC_TESSERAE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['mosaic', 'tesserae', 'byzantine', 'gold'],
  }, 'smalti', 'glass'),
  stillLife({
    id: 99, slug: 'marble-relief', name: 'Marble Relief', family: 'form',
    version: 2, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 36, defaultFinishId: 0,
    params: [
      param('relief', 'Relief depth', 0.4, 2.2, 1.2, true),
      param('vein', 'Marble veining', 0, 1, 0.5, true),
      param('drape', 'Drapery ripple', 0, 1, 0.5, false),
    ],
    fragmentSource: MARBLE_RELIEF_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['marble', 'sculpture', 'relief', 'raking-light'],
  }, 'cipollino', 'sculpture'),
  {
    id: 100, slug: 'editorial-duotone', name: 'Editorial Duotone', family: 'form',
    version: 3, composition: 'field', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 124, defaultFinishId: 0,
    params: [
      param('sun', 'Disc size', 0.16, 0.46, 0.30, true),
      param('wash', 'Wash strength', 0, 1, 0.7, true),
      param('grain', 'Riso grain', 0, 1, 0.5, false),
    ],
    fragmentSource: DAYMARK, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['duotone', 'editorial', 'poster', 'graphic'],
  },
] satisfies LookManifest[]);
