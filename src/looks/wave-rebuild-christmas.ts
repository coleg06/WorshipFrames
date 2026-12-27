// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

import { stillLife } from './still-life.js';
import { FIRST_SNOW } from './first-snow.js';
import { WINTER_LANTERN } from './flurry.js';
import { ORNAMENT } from './ornament.js';
import { DESERT_COMPASS, DESERT_AIR } from './wilderness.js';
import { HILLTOWN, HILLTOWN_AIR } from './hilltown.js';
import { OLIVE_DAWN } from './easter.js';
import * as scene from './seasonal-light.js';

function opticalLook(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], palette: number,
  labels: readonly [string,string,string,string], shader: string | { source: string }, tags: readonly string[],
): LookManifest {
  return {
    id,slug,name,family,composition,version:3,
    // One slow sky drift, or two passes of falling snow and sequins per 20s loop.
    channels:['W'],nativeRate:0,nativeWinding:family === 'form' ? 1 : 2,nativeOsc:0,
    breatheThreshold:0,boilThreshold:1,bitrateBoost:1.2,
    defaultPaletteId:palette,defaultFinishId:0,
    params:labels.map((label,i)=>param(['density','diffusion','spread','radiance'][i]!,label,0,1,[0.68,0.58,0.62,0.7][i]!,i<2)),
    provenance:BEAM_SHADER_PROVENANCE,tier:'supporter',tags,
    fragmentSource: typeof shader === 'string' ? scene.SEASONAL + shader : shader.source,
  };
}

export const WAVE_REBUILD_CHRISTMAS_LOOKS: readonly LookManifest[]=Object.freeze([
  stillLife(opticalLook(110,'snowfall-lantern-bokeh','Snowfall Lantern Bokeh','haze','field',82,
    ['Snow depth','Lens diffusion','Lantern spread','Candlelight'],{ source: WINTER_LANTERN },['christmas','winter','snow','cinema','bokeh']), 'lampglass', 'still-life', 6),
  stillLife({ ...opticalLook(111,'star-of-bethlehem-burst','Star of Bethlehem Burst','form','field',84,
    ['Diffraction detail','Halo softness','Beacon height','Beacon glow'],{ source: HILLTOWN },['christmas','advent','epiphany','diffraction','beacon','bethlehem','night']),
    lightSource: HILLTOWN_AIR }, 'hilltown', 'landscape'),
  opticalLook(112,'festive-shimmer-curtain','Festive Shimmer Curtain','material','columns',64,
    ['Curtain fullness','Silk softness','Pleat sway','Shimmer glow'],scene.CURTAIN,['christmas','festive','silk','curtain','gold']),
  opticalLook(114,'frosted-crystal-glint','Frosted Crystal Glint','pane','field',74,
    ['Crystal depth','Frost diffusion','Refraction spread','Silver glow'],scene.GLINT,['winter','christmas','frost','ice','optical']),
  opticalLook(115,'gilded-confetti-glow','Gilded Confetti Glow','material','field',70,
    ['Foil density','Defocus depth','Tumbling spread','Gold glow'],scene.CONFETTI,['christmas','easter','celebration','foil','bokeh']),
  opticalLook(196,'golden-tinsel-cascade','Golden Tinsel Cascade','material','columns',82,
    ['Tinsel density','Ribbon softness','Cascade curl','Amber glow'],scene.TINSEL,['christmas','festive','tinsel','metallic','cascade']),
  stillLife(opticalLook(197,'velvet-snow-flurry','Velvet Snow Flurry','material','field',80,
    ['Flurry density','Snow defocus','Velvet drift','Winter glow'],{ source: FIRST_SNOW },['christmas','winter','velvet','snow','flurry','chapel']), 'vestry', 'landscape'),
  opticalLook(198,'champagne-sparkle-curtain','Champagne Sparkle Curtain','current','columns',64,
    ['Sparkle fullness','Champagne defocus','Curtain falloff','Celebration glow'],scene.CHAMPAGNE,['christmas','new-years-eve','champagne','sparkle','curtain']),
  stillLife(opticalLook(199,'festive-ornament-bokeh','Festive Ornament Bokeh','material','field',73,
    ['Ornament scale','Aperture softness','Reflection sweep','Festive glow'],{ source: ORNAMENT },['christmas','festive','cinema','ornament','bokeh']), 'bauble', 'still-life', 5),
  stillLife(opticalLook(200,'resurrection-dawn-burst','Resurrection Dawn Burst','form','horizon',75,
    ['Ray depth','Dawn diffusion','Sunrise height','Dawn radiance'],{ source: OLIVE_DAWN },['easter','resurrection','sunrise','dawn','atmosphere','olives']), 'olivet', 'landscape'),
  stillLife({ ...opticalLook(226,'epiphany-star-compass','Epiphany Star Compass','form','field',67,
    ['Optical depth','Halo diffusion','Guiding light position','Epiphany glow'],{ source: DESERT_COMPASS },['epiphany','christmas','guiding-light','anamorphic','optics','desert','canyon','star']),
    lightSource: DESERT_AIR }, 'wilderness', 'landscape'),
  opticalLook(278,'winter-frost-prism','Winter Frost Prism','pane','field',78,
    ['Prism layering','Frosted softness','Chromatic spread','Ice radiance'],scene.WINTER,['winter','christmas','frost','prism','refraction']),
]);
