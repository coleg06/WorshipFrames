// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import {
  ARCADE, BAUHAUS, BUBBLES, FIELD_WIND, HARVEST, LAMP_CURTAIN, MONOLITHS,
  PAPER_WAVES, SPARK_DRIFT, STREAMERS,
} from './seasonal-studies.js';
import { WAVE_REBUILD_MILESTONE_F_LOOKS } from './wave-rebuild-milestone-f.js';
import { WAVE_REBUILD_NATURE_MOUNTAINS_LOOKS } from './wave-rebuild-nature-mountains.js';
import { WAVE_REBUILD_CHRISTMAS_LOOKS } from './wave-rebuild-christmas.js';
import { STAGE_RAIN, WET_STAGE } from './rain-stage.js';
import { CLOUD_BANK, CLOUD_SEA } from './landscapes.js';
import { FIREFLIES } from './meadow.js';
import { TIDELINE, BACKWASH } from './swash.js';
import { stillLife } from './still-life.js';
import { PALM_SHADOWS, PALM_SUN } from './palm.js';
import { ADVENT_RING } from './candle.js';
import { ATMOSPHERE } from './atmosphere.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

function look(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], defaultPaletteId: number,
  labels: readonly [string, string, string, string], tags: string[],
  fragment: { source: string; lightSource?: string },
): LookManifest {
  return {
    id, slug, name, family, composition, defaultPaletteId, defaultFinishId: 0,
    version: 2,
    channels: ['W'], nativeRate: 0, nativeOsc: 0, nativeWinding: 1,
    breatheThreshold: 0, boilThreshold: 0, bitrateBoost: 1.15, tier: 'supporter',
    provenance: BEAM_SHADER_PROVENANCE, tags,
    params: labels.map((label,index) => param(label.toLowerCase().replace(/ /g,'-'),
      label,0,1,0.5,index < 2)),
    fragmentSource: fragment.source, lightSource: fragment.lightSource,
  };
}

export const WAVE_SEASONAL_KINETIC_LOOKS: readonly LookManifest[] = Object.freeze([
  stillLife(look(221,'advent-candle-rings','Advent Candle Rings','form','field',67,
    ['Wreath size','Candle flicker','Wax halo','Rose light'],['advent','liturgical'],{ source: ADVENT_RING }), 'advent', 'still-life', 4),

  stillLife(look(222,'palm-frond-shadows','Palm Frond Shadows','material','columns',62,
    ['Frond sway','Leaflet length','Backlight spread','Gold shafts'],['palm-sunday','easter','nature'],{ source: PALM_SHADOWS, lightSource: PALM_SUN }), 'limewash', 'landscape'),

  ...WAVE_REBUILD_MILESTONE_F_LOOKS.filter(look => look.id === 223 || look.id === 224),
  stillLife(look(225,'harvest-wheat-sway','Harvest Wheat Sway','material','horizon',62,
    ['Stalk height','Wind strength','Grain length','Harvest glow'],['thanksgiving','autumn','nature'],{ source: HARVEST, lightSource: FIELD_WIND }), 'einkorn', 'landscape'),

  ...WAVE_REBUILD_CHRISTMAS_LOOKS.filter(look => look.id === 226),
  look(227,'confetti-spark-drift','Confetti Spark Drift','form','field',72,
    ['Flutter span','Paper size','Foil glint','Tumble'],['celebration','youth','glitter'],{ source: SPARK_DRIFT }),

  look(228,'prism-bubble-rise','Prism Bubble Rise','pane','field',71,
    ['Bubble size','Lateral drift','Prism split','Surface sheen'],['youth','celebration','modern'],{ source: BUBBLES }),

  look(229,'ribbon-streamer-dance','Ribbon Streamer Dance','current','columns',61,
    ['Silk width','Ribbon swing','Twist pitch','Selvedge shine'],['celebration','praise','kinetic'],{ source: STREAMERS }),

  look(230,'arcade-chevron-stream','Arcade Chevron Stream','form','columns',61,
    ['Rail span','Chevron rise','Tube width','Pulse glow'],['youth','kinetic','form'],{ source: ARCADE }),

  stillLife(look(231,'starburst-firefly-meadow','Starburst Firefly Meadow','haze','horizon',72,
    ['Meadow swell','Flight arc','Spark radius','Star rays'],['celebration','sparkle','nature'],{ source: FIREFLIES }), 'meadow', 'landscape'),

  look(232,'bauhaus-arc-grid','Bauhaus Arc Grid','form','field',72,
    ['Tile scale','Counter motion','Arc weight','Inner track'],['form','minimal','modern'],{ source: BAUHAUS }),

  look(233,'pendulum-light-curtain','Pendulum Light Curtain','form','columns',65,
    ['Sway span','Filament count','Curtain weight','Lamp tips'],['form','stage','modern'],{ source: LAMP_CURTAIN }),

  look(234,'layered-paper-waves','Layered Paper Waves','material','horizon',70,
    ['Fold height','Sheet spacing','Cut depth','Edge glow'],['material','gradient','modern'],{ source: PAPER_WAVES }),

  {
    id: 235, slug: 'kinetic-louvers', name: 'Kinetic Louvers',
    family: 'pane', composition: 'columns', defaultPaletteId: 67,
    version: 2, defaultFinishId: 0, channels: ['W'],
    nativeRate: 0, nativeOsc: 0, nativeWinding: 1,
    breatheThreshold: 0, boilThreshold: 0, bitrateBoost: 1.15, tier: 'supporter',
    provenance: BEAM_SHADER_PROVENANCE, tags: ['pane','stage','kinetic'],
    params: [
      param('louver-angle', 'Louver angle', 0, 1, 0.5, true),
      param('sweep-depth', 'Sweep depth', 0, 1, 0.5, true),
      param('mirror-width', 'Mirror width', 0, 1, 0.5, false),
      param('grazing-light', 'Grazing light', 0, 1, 0.5, false),
    ],
    fragmentSource: ATMOSPHERE + glsl`
      vec3 renderLook(vec2 uv, vec2 fn) {
        vec2 p = airFrame(fn);
        float t = u_theta*u_wind;
        vec4 seed = u_seed/64.0;
        float tilt = 0.07 + 0.55*u_p.x + 0.24*(seed.y-0.5);
        vec2 q = mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*p;
        float pitch = (0.36+0.15*seed.z)/(0.85+1.58*u_complexity);
        float x = q.x/pitch+seed.w;
        float blade = floor(x);
        float side = fract(x)-0.5;
        vec2 h = hash22(vec2(blade,u_seed.z));
        // Foreshorten each slat as it turns on its own fixed pivot.
        float yaw = 0.52+0.15*h.x + (0.16+0.48*u_p.y)*sin(t+0.78*blade+u_seed.x);
        float width = (0.32+0.166*u_p.z)*cos(yaw);
        float dist = width-abs(side);
        float aa = min(0.09,0.85/(pitch*u_resolution.y));
        float mask = smoothstep(-aa,aa,dist);
        float rim = exp(-abs(dist)/max(aa,0.011));
        vec3 cool = airTint(u_pal[1]);
        vec3 amber = airTint(u_pal[3]);
        vec3 plum = airTint(u_pal[2]);
        float key = 0.43*sin(t+u_seed.y)+0.29*(seed.x-0.5);
        float haze = airCloud(p*vec2(1.9,3.8)+u_seed.xy+airWind(t)*0.52);
        float hot = exp(-4.5*pow(abs(p.x-0.44*p.y-key),2.0));
        vec3 air = (cool*0.042+mix(plum,amber,hot)*hot*0.27)*exp2(3.7*haze);
        // Each face mirrors the same broad source, shifted by twice its yaw.
        float delta = 2.0*yaw-1.30+0.40*q.y+0.27*side+0.4*key;
        float reflection = exp(-7.0*delta*delta);
        float spec = exp(-119.0*delta*delta);
        vec3 metal = cool*(0.016+0.053*reflection)+mix(plum,amber,h.y)*0.014;
        metal += mix(plum,amber,0.69)*(0.11*reflection+0.15*spec)*(0.42+hot);
        metal *= 0.59+0.41*smoothstep(0.0,0.28,dist);
        vec3 col = u_pal[0]*0.65+mix(air,metal,mask);
        col += amber*u_p.w*rim*(0.055+0.71*hot)*smoothstep(-0.5,0.45,side);
        return airExpose(col,fn);
      }
    `,
  },

  look(236,'floating-monolith-rims','Floating Monolith Rims','form','field',63,
    ['Monolith height','Orbit span','Bevel depth','Rim intensity'],['form','minimal','architectural'],{ source: MONOLITHS }),

  ...WAVE_REBUILD_NATURE_MOUNTAINS_LOOKS.filter(look => look.id === 237),
  stillLife(look(238,'tide-line-shimmer','Tide Line Shimmer','current','horizon',71,
    ['Tide reach','Shoreline curl','Foam width','Moon shimmer'],['water','ocean','nature'],{ source: TIDELINE, lightSource: BACKWASH }), 'vik', 'landscape'),

  stillLife(look(239,'highland-cloud-sea','Highland Cloud Sea','haze','horizon',68,
    ['Ridge height','Cloud drift','Mist depth','Silver lining'],['mountain','mist','nature'],{ source: CLOUD_SEA, lightSource: CLOUD_BANK }), 'inversion', 'landscape'),

  stillLife(look(240,'rain-on-stage-glass','Rain on Stage Glass','pane','field',67,
    ['Bokeh defocus','Drop length','Rain density','Glass edge'],['water','rain','mood','bokeh','raindrops'],{ source: STAGE_RAIN, lightSource: WET_STAGE }), 'raincheck', 'stage'),
]);
