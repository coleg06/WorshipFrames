// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { ODEON } from './odeon.js';
import { MIURA } from './miura.js';
import { FLYTOWER } from './house-silk.js';
import { STELAE } from './stelae.js';
import { ARC_MOBILE } from './balance.js';
import { BASIN } from './cymatic.js';
import { RANGEFINDER } from './viewfinder.js';
import { RELAY } from './relay.js';
import { PORTAL } from './portal.js';
import { HOUSE_AIR } from './house-lights.js';
import { RISERS } from './risers.js';
import { MERCURY } from './mercury.js';
import { LIGHT_STRINGS } from './strings.js';
import { CORBEL_SKY, FAN_VAULT } from './fan-vault.js';
import { HALO_BOX, LENTICULAR } from './lenticular.js';
import { stillLife } from './still-life.js';
import { CRYSTAL_CLEAVAGE } from './fluorite.js';
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

const STAGE_LIGHT = RADIANCE + LIGHT_RESPONSE + glsl`
  float stripLine(float d,float w){
    float width=0.78*opticalPixel()+w;
    return bell(d/width)*w/width;
  }
  vec3 stagePrint(vec3 c,vec2 fn){
    float light=0.21+1.36*u_p.y;
    return u_pal[0]+exposeLight(c*diffuseKey(fn)*light,fn);
  }
`;

function stage(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], palette: number, control: string,
  label: string, tags: string[], body: string, lightSource?: string, version = 2,
): LookManifest {
  return {
    id, slug, name, family, version, composition, channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: palette, defaultFinishId: 0,
    params: [
      param(control, label, 0, 1, 0.5, true),
      param('light', 'Key light', 0, 1, 0.6, true),
    ],
    ...(lightSource ? { lightSource } : {}),
    fragmentSource: body,
    provenance: BEAM_SHADER_PROVENANCE, tags,
  };
}

export const WAVE_ARCHITECTURAL_KINETIC_LOOKS: readonly LookManifest[] = Object.freeze([
  stage(53, 'chevron-relay', 'Chevron Relay', 'form', 'columns', 127,
    'rake', 'Chevron rake', ['chevron', 'kinetic', 'stage'], RELAY, undefined, 3),
  stillLife(stage(54, 'processional-portal', 'Processional Portal', 'form', 'columns', 116,
    'depth', 'Hall depth', ['perspective', 'colonnade', 'architecture', 'limestone', 'vault'], PORTAL, HOUSE_AIR, 3), 'romanesque', 'architecture'),
  stage(55, 'mercury-blades', 'Mercury Blades', 'material', 'columns', 116,
    'warp', 'Reflection bend', ['liquid', 'chrome', 'prism'], MERCURY, undefined, 3),
  stillLife(stage(56, 'cymatic-basin', 'Cymatic Basin', 'form', 'field', 47,
    'resonance', 'Resonance', ['cymatics', 'resonance', 'rings', 'water', 'reflections'], BASIN), 'loft', 'water'),
  stillLife(stage(57, 'hinged-paper', 'Hinged Paper', 'material', 'field', 31,
    'fold', 'Fold relief', ['origami', 'panels', 'folds'], MIURA), 'hanji', 'paper'),
  stillLife(stage(58, 'silk-flytower', 'Silk Flytower', 'current', 'columns', 39,
    'draw', 'Curtain sweep', ['curtain', 'sweep', 'led'], FLYTOWER), 'figured', 'textile'),
  stage(59, 'counterpoint-ribbons', 'Counterpoint Ribbons', 'current', 'horizon', 114,
    'span', 'Ribbon span', ['harmonic', 'ribbon', 'lattice', 'fiber-optic', 'light'], LIGHT_STRINGS, undefined, 3),
  stillLife(stage(60, 'fan-vault', 'Fan Vault', 'form', 'columns', 32,
    'rise', 'Vault rise', ['cathedral', 'stone', 'vault', 'church', 'gothic'], FAN_VAULT, CORBEL_SKY), 'corbel', 'architecture'),
  stillLife(stage(61, 'suspended-stelae', 'Suspended Stelae', 'form', 'columns', 38,
    'lift', 'Suspension travel', ['monolith', 'floating', 'pillars'], STELAE), 'porphyry', 'stone'),
  stage(62, 'lenticular-gallery', 'Lenticular Gallery', 'pane', 'columns', 30,
    'lens', 'Lens curvature', ['optical', 'fluted', 'lens', 'prism', 'glass'], LENTICULAR, HALO_BOX, 3),
  stillLife(stage(63, 'rangefinder-halos', 'Rangefinder Halos', 'form', 'field', 41,
    'aperture', 'Sweep aperture', ['radar', 'halos', 'pulse', 'iris', 'optics'], RANGEFINDER), 'retaining', 'instrument'),
  stage(64, 'crossfade-gantry', 'Crossfade Gantry', 'haze', 'horizon', 40,
    'tilt', 'Beam tilt', ['diagonal', 'wash', 'beams'], STAGE_LIGHT + glsl`
    vec3 renderLook(vec2 uv,vec2 fn) {
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),hot=gel(u_pal[3]);
      vec3 c=a*(0.018+0.056*bell((p.y+0.49)*4.2));
      float fog=billow(p*vec2(2.24,3.73)+0.51*orbit(t)+u_seed.wx);
      float mist=brush(p*13.14+0.26*orbit(t+0.51)+u_seed.zw);
      for(int i=0;i<8;i++){
        float k=float(i);
        float signX=mod(k,2.0)*2.0-1.0;
        float z=floor(k*0.5);
        float gain=smoothstep(z-0.91,z+0.12,0.63+2.71*u_complexity);
        float source=0.318+z*0.118;
        float h=0.433-p.y;
        float x=signX*p.x-source;
        float angle=0.33+0.64*u_p.x+0.34*sin(t+signX*0.31+z*0.46+u_seed.x);
        float v=x+angle*h;
        float w=0.015+max(h,0.0)*(0.054+0.012*z);
        float beam=bell(v/w)+0.37*bell(v/(w*2.87));
        float lamp=spot(vec2(x,h)*63.71);
        float halo=spot(vec2(x,h)*12.21);
        vec3 color=mix(a,b,0.5+0.47*signX*cos(t*2.0+z*0.4));
        float visible=smoothstep(-0.025,0.016,h);
        c+=gain*(color*(0.27*halo+0.232*beam*visible*exp(-1.7*h))*exp2(fog*1.61+mist*0.31)
              +hot*lamp*2.86);
      }
      return stagePrint(c,fn);
    }
  `),
  stillLife(stage(65, 'contour-amphitheatre', 'Contour Amphitheatre', 'form', 'horizon', 27,
    'bowl', 'Terrace curve', ['terraces', 'contours', 'steps'], ODEON), 'odeon', 'architecture'),
  stillLife(stage(66, 'crystal-cleavage', 'Crystal Cleavage', 'pane', 'field', 48,
    'cut', 'Facet cut', ['crystal', 'facets', 'refraction'], CRYSTAL_CLEAVAGE), 'cleave', 'glass'),
  stillLife(stage(67, 'arc-mobile', 'Arc Mobile', 'form', 'field', 44,
    'opening', 'Arc opening', ['bauhaus', 'arcs', 'mobile', 'brass', 'hanging', 'sculpture'], ARC_MOBILE), 'hairline', 'metal'),
  stage(68, 'vertical-cadence', 'Vertical Cadence', 'form', 'columns', 114,
    'throw', 'Fader travel', ['equalizer', 'vertical', 'kinetic'], RISERS, HOUSE_AIR, 3),
]);
