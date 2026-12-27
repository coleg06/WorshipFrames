// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FLYTOWER_SPARKS } from './spark-curtain.js';
import { CROWN } from './celebration.js';
import { LAKESIDE } from './night-harbour.js';
import { EMBER_GALAXY } from './galactic-disk.js';
import { ORION, ORION_FIELD } from './orion.js';
import { HIGH_WINDOWS, COUNTER_AIR } from './counterpoint.js';
import { OPAL_LEADLIGHT } from './nacre.js';
import { TRINITY } from './goldwork.js';
import { LOOM } from './threadwork.js';
import { stillLife } from './still-life.js';
import { CHALICE } from './communion.js';
import { BRAZIER, COMBUSTION } from './brazier.js';
import { STORM_LIGHT, GOOD_FRIDAY } from './sacred.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

type Sliders = readonly [string,string,string,string];
function rebuilt(id:number,slug:string,name:string,family:LookManifest['family'],
  composition:LookManifest['composition'],palette:number,sliders:Sliders,shader:string,
  tags:readonly string[],lightSource?:string):LookManifest {
  const windOnly=shader===CHALICE || shader===GOOD_FRIDAY;
  return {
    id,slug,name,family,composition,version:3,channels:windOnly?['W']:['E','W','O'],
    nativeRate:windOnly ? 0 : 0.028,nativeWinding:1,nativeOsc:windOnly?0:1,breatheThreshold:0,boilThreshold:4,
    bitrateBoost:1.25,defaultPaletteId:palette,defaultFinishId:0,
    params:sliders.map((label,i)=>param(['scale','flow','body','light'][i]!,label,.15,1.55,
      [.80,.85,.90,.85][i]!,i<2)),
    fragmentSource:shader,lightSource,provenance:BEAM_SHADER_PROVENANCE,
    tier:'supporter',featured:true,tags:[...tags,'atmosphere','multicolor','optical'],
  };
}

export const WAVE_REBUILD_MILESTONE_F_LOOKS: readonly LookManifest[] = Object.freeze([
  stillLife(rebuilt(215,'sanctuary-chalice-glow','Sanctuary Chalice Glow','haze','field',80,
    ['Sanctuary scale','Light drift','Window haze','Golden bloom'],CHALICE,['sacred','velvet','amber']), 'supper', 'still-life', 5),
  stillLife(rebuilt(223,'good-friday-cross-light','Good Friday Cross Light','haze','field',80,
    ['Cross scale','Wind','Cloud depth','Backlight'],GOOD_FRIDAY,['good-friday','chiaroscuro'],STORM_LIGHT), 'timber', 'landscape', 5),
  stillLife(rebuilt(224,'pentecost-wind-flames','Pentecost Wind Flames','current','field',86,
    ['Current scale','Wind turbulence','Flame softness','Radiant air'],BRAZIER,['pentecost','fire','wind','brazier','dusk'],COMBUSTION), 'ironbowl', 'fire'),
  stillLife(rebuilt(251,'metatron-star-loom','Metatron Star Loom','pane','field',61,
    ['Turn','Star size','Glass density','Wire glow'],LOOM,['stage','architectural','prism']), 'orrery', 'glass'),
  stillLife(rebuilt(253,'trinity-triquetra-rings','Trinity Triquetra Rings','current','field',83,
    ['Light reach','Band width','Surface depth','Edge light'],TRINITY,['sacred','silk','weave','embroidery']), 'vestment'),
  stillLife(rebuilt(258,'ember-galaxy-swirl','Ember Galaxy Swirl','haze','field',83,
    ['Nebula scale','Dust turbulence','Cloud depth','Ember starlight'],EMBER_GALAXY,['cosmic','nebula','dust','spiral','stars']), 'spiral', 'celestial'),
  stillLife(rebuilt(272,'opal-leadlight-rings','Opal Leadlight Rings','material','field',71,
    ['Glass scale','Refraction','Opal softness','Pearl light'],OPAL_LEADLIGHT,['glass','opalescent','caustic']), 'nacre', 'architecture'),
  stillLife(rebuilt(279,'festival-spark-curtain','Festival Spark Curtain','haze','columns',85,
    ['Curtain fullness','Bokeh depth','Magenta haze','Gold bloom'],FLYTOWER_SPARKS,['celebration','bokeh','stage','sparks']), 'spillway', 'stage'),
  stillLife(rebuilt(280,'jubilee-crown-burst','Jubilee Crown Burst','haze','field',61,
    ['Burst radius','Spark trails','Atmosphere','Spark light'],LAKESIDE,['celebration','stage','fireworks','lake']), 'seefeld', 'landscape'),
  // These two historic slugs are intentionally retained from the live registry.
  stillLife(rebuilt(282,'chromatic-arc-cathedral','Clerestory in Counterpoint','pane','columns',77,
    ['Counterpoint sway','Flute spacing','Glass body','Transmitted light'],HIGH_WINDOWS,['architectural','fluted-glass'],COUNTER_AIR), 'counterpoint', 'architecture'),
  stillLife(rebuilt(299,'nebula-prism-spiral','The Choir Beyond Orion','haze','field',91,
    ['Deep-field scale','Cloud turbulence','Emission depth','Starlight'],ORION,['cosmic','nebula','deep-field','stars'],ORION_FIELD), 'orion', 'celestial'),
  stillLife(rebuilt(300,'tricentennial-crown','Tricentennial Crown','current','field',83,
    ['Fan spread','Silk breadth','Fold depth','Champagne edge'],CROWN,['signature','fan','silk','celebration']), 'couching', 'textile'),
]);
