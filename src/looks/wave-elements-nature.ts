// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { DUNE_WIND_SOURCE } from './erg.js';
import { DANDELION_AIR_SOURCE } from './achene.js';
import { DISTANT_THUNDER_SOURCE, STORM_FLOW } from './anvil.js';
import { RIVER_REFLECTIONS_SOURCE } from './oxbow.js';
import { SUMMER_RAIN_SOURCE } from './rain.js';
import { DEEP_WATER_SOURCE, CAVE_WAVES } from './reef.js';
import { SNOW_DRIFT_SOURCE } from './flurry.js';
import { CAMPFIRE_SOURCE } from './embers.js';
import { CANOPY_BOKEH_SOURCE } from './aperture.js';
import { VOLCANIC_HEARTH_SOURCE } from './caldera.js';
import { CIRRUS_HORIZON_SOURCE } from './cirrus.js';
import { TIDE_POOL_SOURCE, RIPPLE_LIGHT } from './tide-pool.js';
import { VALLEY_MIST, RIDGE_WEATHER } from './landscapes.js';
import { stillLife } from './still-life.js';
import { TWILIGHT_SWELL_SOURCE } from './ocean.js';
import { NORTHERN_CURTAINS } from './borealis.js';
import { STARS } from './cosmos.js';
import { LIGHT_RESPONSE } from './radiance.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

const GLACIAL_PRISM_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 m=reach()*orbit(u_theta*max(u_wind,u_osc));
    float t=TAU*drift();
    vec2 q=turn(0.47)*p*u_p.x+0.136*m;
    float aa=opticalPixel();
    float depth=billow(q*vec2(2.65,1.18)+u_seed.zy);
    vec3 base=gel(u_pal[1]),ice=gel(u_pal[2]),day=gel(u_pal[3]);
    vec3 c=base*(0.037+0.074*exp2(2.53*depth));
    for(int i=0;i<5;i++){
      float k=float(i);
      vec2 v=turn(0.7*sin(2.96*k)+0.068*cos(t+k))*q+u_seed.yw+2.183*k;
      v.x+=0.021*depth;
      float x=v.x*(0.84+0.31*k+u_complexity*0.72);
      vec2 h=hash22(vec2(floor(x),k));
      float edge=fract(x);
      float cut=edge-0.16-0.69*h.x;
      float w=1.21*aa*u_p.x;
      float light=bell((0.76*q.y+0.29*q.x+0.77*cos(t*1.0+4.53*h.x))*1.76);
      float seam=bell(cut/(0.0031+w))*0.008/(0.008+w);
      float frost=brush(v*vec2(79.2,5.11)+depth);
      float facet=exp(-abs(cut)*(5.62+4.1*h.y));
      float shard=bell((edge-0.531)*2.31);
      c*=1.0-0.39*shard;
      c+=ice*facet*(0.039+u_p.y*0.32*light)*(0.78+0.32*frost);
      c+=day*light*(0.137*seam+0.024*shard)*exp2(depth);
    }
    c+=stars(p+m*0.019,18.1,3.1,t,0.49+0.41*u_complexity,0.31,day);
    return u_pal[0]+exposeLight(c*u_p.z,fn);
  }
`;

type NatureStudy = Pick<LookManifest,
  'id' | 'slug' | 'name' | 'family' | 'composition' | 'defaultPaletteId' | 'params' | 'tags' | 'lightSource' | 'lightProfileRows'
> & {
  readonly source: string;
  readonly rate: number;
  readonly winding: number;
};

function natureLook({ source, rate, winding, ...study }: NatureStudy): LookManifest {
  return {
    ...study,
    version: 2,
    channels: ['E', 'W'],
    nativeRate: rate,
    nativeWinding: winding,
    nativeOsc: 0,
    breatheThreshold: 0.025,
    boilThreshold: 2.4,
    bitrateBoost: 1.2,
    defaultFinishId: 0,
    fragmentSource: source,
    provenance: BEAM_SHADER_PROVENANCE,
  };
}

/** IDs 69–84 are permanent. Array position is not serialized. */
export const WAVE_ELEMENTS_NATURE_LOOKS: readonly LookManifest[] = Object.freeze([
  stillLife(natureLook({
    id: 69, slug: 'deep-water-caustics', name: 'Deepwater Sun', family: 'current',
    composition: 'field', defaultPaletteId: 43, rate: 0.11, winding: 1,
    params: [
      param('scale', 'Caustic scale', 0.8, 2.3, 1.43, true),
      param('bend', 'Water distortion', 0.14, 0.62, 0.40, true),
      param('light', 'Focused light', 0.45, 1.25, 0.94, false),
    ],
    source: DEEP_WATER_SOURCE, lightSource: CAVE_WAVES, tags: ['water', 'underwater', 'caustics', 'sunlight'],
  }), 'cenote', 'landscape'),
  stillLife(natureLook({
    id: 70, slug: 'campfire-embers', name: 'Campfire Embers', family: 'haze',
    composition: 'field', defaultPaletteId: 40, rate: 0.08, winding: 1,
    params: [
      param('rise', 'Ember lift', 0.75, 1.28, 0.99, true),
      param('size', 'Spark softness', 0.65, 1.45, 1.06, true),
      param('light', 'Ember light', 0.45, 1.25, 0.97, false),
    ],
    source: CAMPFIRE_SOURCE, tags: ['fire', 'embers', 'smoke', 'warm'],
  }), 'coalbed', 'landscape'),
  stillLife(natureLook({
    id: 71, slug: 'rolling-valley-mist', name: 'Valley Mist', family: 'haze',
    composition: 'horizon', defaultPaletteId: 28, winding: 1, rate: 0.11,
    params: [
      param('ridges', 'Ridge scale', 0.68, 1.65, 1.04, true),
      param('depth', 'Mist depth', 0.56, 1.42, 0.95, true),
      param('light', 'Mist light', 0.38, 1.25, 0.88, false),
    ],
    source: VALLEY_MIST, lightSource: RIDGE_WEATHER, tags: ['mountains', 'valley', 'fog', 'forest'],
  }), 'glen', 'landscape'),
  stillLife(natureLook({
    id: 72, slug: 'twilight-ocean-swell', name: 'Twilight Swell', family: 'current',
    composition: 'horizon', defaultPaletteId: 3, rate: 0.067, winding: 0.75,
    params: [
      param('horizon', 'Sea horizon', 0.40, 0.66, 0.51, true),
      param('light', 'Swell light', 0.45, 1.25, 0.96, true),
    ],
    source: TWILIGHT_SWELL_SOURCE, tags: ['ocean', 'waves', 'twilight', 'horizon'],
  }), 'twill', 'landscape'),
  stillLife(natureLook({
    id: 73, slug: 'northern-curtains', name: 'Northern Curtains', family: 'current',
    composition: 'horizon', defaultPaletteId: 41, winding: 1, rate: 0.12,
    params: [
      param('folds', 'Curtain scale', 1.08, 3.05, 1.82, true),
      param('falloff', 'Curtain height', 0.054, 0.20, 0.113, true),
      param('light', 'Aurora light', 0.42, 1.25, 0.93, false),
    ],
    source: NORTHERN_CURTAINS.fragmentSource, lightSource: NORTHERN_CURTAINS.lightSource,
    lightProfileRows: NORTHERN_CURTAINS.lightProfileRows, tags: ['aurora', 'ribbons', 'night', 'sky'],
  }), 'sund', 'landscape'),
  stillLife(natureLook({
    id: 74, slug: 'gentle-snowfall', name: 'Gentle Snowfall', family: 'haze',
    composition: 'field', defaultPaletteId: 22, rate: 0.075, winding: 0.65,
    params: [
      param('drift', 'Crosswind', 0.38, 1.48, 0.88, true),
      param('size', 'Flake softness', 0.76, 1.48, 1.09, true),
      param('light', 'Snow light', 0.42, 1.25, 0.95, false),
    ],
    source: SNOW_DRIFT_SOURCE, tags: ['snow', 'winter', 'drift', 'particles'],
  }), 'larch', 'landscape', 4),
  stillLife(natureLook({
    id: 75, slug: 'wind-carved-dunes', name: 'Wind-Carved Dunes', family: 'material',
    composition: 'horizon', defaultPaletteId: 44, winding: 1, rate: 0.105,
    params: [
      param('scale', 'Dune spacing', 0.68, 1.83, 1.07, true),
      param('light', 'Sand light', 0.46, 1.26, 0.98, true),
      param('dust', 'Windblown dust', 0.25, 1.27, 0.81, false),
    ],
    source: DUNE_WIND_SOURCE, tags: ['sand', 'desert', 'dunes', 'ripples'],
  }), 'namib', 'landscape'),
  stillLife(natureLook({
    id: 76, slug: 'summer-rainfall', name: 'Summer Rainfall', family: 'current',
    composition: 'field', defaultPaletteId: 24, rate: 0.083, winding: 0.65,
    params: [
      param('slant', 'Rain slant', -0.32, 0.42, 0.18, true),
      param('length', 'Streak length', 0.027, 0.090, 0.056, true),
      param('light', 'Rain light', 0.42, 1.25, 0.99, false),
    ],
    source: SUMMER_RAIN_SOURCE, tags: ['rain', 'summer', 'streaks', 'warm'],
  }), 'downpour', 'landscape'),
  stillLife(natureLook({
    id: 77, slug: 'distant-thunder', name: 'Distant Thunder', family: 'haze',
    composition: 'horizon', defaultPaletteId: 46, winding: 1, rate: 0.077,
    params: [
      param('clouds', 'Cloud scale', 0.72, 1.8, 1.06, true),
      param('spread', 'Glow spread', 0.39, 1.20, 0.76, true),
      param('light', 'Sheet glow', 0.42, 1.12, 0.90, false),
    ],
    source: DISTANT_THUNDER_SOURCE, lightSource: STORM_FLOW, tags: ['storm', 'clouds', 'midnight', 'sheet-glow'],
  }), 'supercell', 'landscape'),
  stillLife(natureLook({
    id: 78, slug: 'dandelion-air', name: 'Dandelion Air', family: 'haze',
    composition: 'field', defaultPaletteId: 21, winding: 1, rate: 0.10,
    params: [
      param('drift', 'Seed drift', 0.24, 0.83, 0.55, true),
      param('size', 'Seed head size', 0.68, 1.38, 1.02, true),
      param('light', 'Pollen light', 0.40, 1.24, 0.92, false),
    ],
    source: DANDELION_AIR_SOURCE, tags: ['dandelion', 'pollen', 'motes', 'meadow'],
  }), 'pappus', 'landscape'),
  stillLife(natureLook({
    id: 79, slug: 'sunlit-canopy-bokeh', name: 'Canopy Bokeh', family: 'haze',
    composition: 'field', defaultPaletteId: 14, winding: 1, rate: 0.10,
    params: [
      param('size', 'Bokeh scale', 0.66, 1.39, 0.98, true),
      param('light', 'Canopy light', 0.42, 1.25, 0.93, true),
      param('rims', 'Bokeh rims', 0.18, 1.25, 0.70, false),
    ],
    source: CANOPY_BOKEH_SOURCE, tags: ['forest', 'canopy', 'bokeh', 'sunlight'],
  }), 'karri', 'landscape'),
  natureLook({
    id: 80, slug: 'glacial-prism', name: 'Glacial Prism', family: 'pane',
    composition: 'field', defaultPaletteId: 19, winding: 1, rate: 0.085,
    params: [
      param('scale', 'Crystal scale', 1.0, 2.6, 1.63, true),
      param('relief', 'Refraction', 0.14, 0.57, 0.31, true),
      param('light', 'Crystal light', 0.43, 1.25, 0.94, false),
    ],
    source: GLACIAL_PRISM_SOURCE, tags: ['ice', 'crystal', 'refraction', 'glacier'],
  }),
  stillLife(natureLook({
    id: 81, slug: 'slow-river-reflections', name: 'River Reflections', family: 'current',
    composition: 'horizon', defaultPaletteId: 8, rate: 0.082, winding: 0.65,
    params: [
      param('width', 'Channel width', 0.28, 0.59, 0.43, true),
      param('light', 'Reflection light', 0.42, 1.25, 0.92, true),
    ],
    source: RIVER_REFLECTIONS_SOURCE, tags: ['river', 'reflections', 'water', 'current'],
  }), 'oxbow', 'landscape'),
  stillLife(natureLook({
    id: 82, slug: 'cirrus-horizon', name: 'Cirrus Horizon', family: 'haze',
    composition: 'horizon', defaultPaletteId: 15, winding: 1, rate: 0.11,
    params: [
      param('height', 'Cloud height', 0.66, 0.87, 0.76, true),
      param('width', 'Cloud layer depth', 0.074, 0.20, 0.127, true),
      param('light', 'Cirrus light', 0.42, 1.25, 0.93, false),
    ],
    source: CIRRUS_HORIZON_SOURCE, tags: ['cirrus', 'clouds', 'sky', 'horizon'],
  }), 'cirrus', 'landscape'),
  stillLife(natureLook({
    id: 83, slug: 'tide-pool-ripples', name: 'Tide Pool Ripples', family: 'current',
    composition: 'field', defaultPaletteId: 47, rate: 0.092, winding: 0.65,
    params: [
      param('spacing', 'Ring scale', 19.0, 38.0, 27.0, true),
      param('reach', 'Ripple reach', 0.27, 0.68, 0.46, true),
      param('light', 'Pool light', 0.44, 1.25, 0.92, false),
    ],
    source: TIDE_POOL_SOURCE, lightSource: RIPPLE_LIGHT, tags: ['tide-pool', 'ripples', 'water', 'coast'],
  }), 'tidal', 'landscape'),
  stillLife(natureLook({
    id: 84, slug: 'volcanic-hearth', name: 'Volcanic Hearth', family: 'material',
    composition: 'horizon', defaultPaletteId: 45, winding: 1, rate: 0.084,
    params: [
      param('scale', 'Fissure scale', 0.80, 2.02, 1.32, true),
      param('light', 'Fissure light', 0.42, 1.24, 0.94, true),
      param('haze', 'Heat haze', 0.20, 1.26, 0.80, false),
    ],
    source: VOLCANIC_HEARTH_SOURCE, tags: ['volcanic', 'lava', 'fire', 'stone'],
  }), 'kilauea', 'landscape'),
]);
