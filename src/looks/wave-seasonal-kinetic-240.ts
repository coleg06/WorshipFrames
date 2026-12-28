// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { FIELD_WIND, HARVEST } from './wheat.js';
import { LAMP_CURTAIN } from './seasonal-studies.js';
import { ARCADE } from './chevron-bars.js';
import { SPARK_DRIFT } from './paper-rain.js';
import { BUBBLES } from './orangery.js';
import { STREAMERS } from './maypole.js';
import { WAVE_REBUILD_MILESTONE_F_LOOKS } from './wave-rebuild-milestone-f.js';
import { WAVE_REBUILD_NATURE_MOUNTAINS_LOOKS } from './wave-rebuild-nature-mountains.js';
import { WAVE_REBUILD_CHRISTMAS_LOOKS } from './wave-rebuild-christmas.js';
import { STAGE_RAIN, WET_STAGE } from './rain-stage.js';
import { CLOUD_BANK, CLOUD_SEA } from './landscapes.js';
import { FIREFLIES } from './meadow.js';
import { TIDELINE, BACKWASH } from './swash.js';
import { MONOLITHS } from './calcite-pool.js';
import { ARC_BLOCKS } from './mobile-blocks.js';
import { PAPER_WAVES } from './presswork.js';
import { stillLife } from './still-life.js';
import { PALM_SHADOWS, PALM_SUN } from './palm.js';
import { ADVENT_RING } from './candle.js';
import { SHUTTERS } from './shutters.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

function look(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], defaultPaletteId: number,
  labels: readonly [string, string, string, string], tags: string[],
  fragment: { source: string; lightSource?: string }, version = 2,
): LookManifest {
  return {
    id, slug, name, family, composition, defaultPaletteId, defaultFinishId: 0,
    version,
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
    ['Wreath size','Candle flicker','Wax halo','Rose light'],['advent','liturgical'],{ source: ADVENT_RING }), 'advent', 'still-life', 5),

  stillLife(look(222,'palm-frond-shadows','Palm Frond Shadows','material','columns',62,
    ['Frond sway','Leaflet length','Backlight spread','Gold shafts'],['palm-sunday','easter','nature'],{ source: PALM_SHADOWS, lightSource: PALM_SUN }), 'limewash', 'landscape', 4),

  ...WAVE_REBUILD_MILESTONE_F_LOOKS.filter(look => look.id === 223 || look.id === 224),
  stillLife(look(225,'harvest-wheat-sway','Harvest Wheat Sway','material','horizon',62,
    ['Stalk height','Wind strength','Grain length','Harvest glow'],['thanksgiving','autumn','nature'],{ source: HARVEST, lightSource: FIELD_WIND }), 'einkorn', 'landscape', 4),

  ...WAVE_REBUILD_CHRISTMAS_LOOKS.filter(look => look.id === 226),
  stillLife(look(227,'confetti-spark-drift','Confetti Spark Drift','form','field',72,
    ['Flutter span','Paper size','Foil glint','Tumble'],['celebration','youth','glitter','foil'],{ source: SPARK_DRIFT }, 3), 'soffit', 'foil'),

  stillLife(look(228,'prism-bubble-rise','Prism Bubble Rise','pane','field',71,
    ['Bubble size','Lateral drift','Prism split','Surface sheen'],['youth','celebration','modern','bubbles','glasshouse'],{ source: BUBBLES }), 'orangery', 'botanical'),

  stillLife(look(229,'ribbon-streamer-dance','Ribbon Streamer Dance','current','columns',61,
    ['Silk width','Ribbon swing','Twist pitch','Selvedge shine'],['celebration','praise','kinetic','silk'],{ source: STREAMERS }), 'charmeuse', 'textile'),

  stillLife(look(230,'arcade-chevron-stream','Arcade Chevron Stream','form','columns',61,
    ['Rail span','Chevron rise','Tube width','Pulse glow'],['youth','kinetic','form','neon','stage'],{ source: ARCADE }), 'blackmesh', 'stage'),

  stillLife(look(231,'starburst-firefly-meadow','Starburst Firefly Meadow','haze','horizon',72,
    ['Meadow swell','Flight arc','Spark radius','Star rays'],['celebration','sparkle','nature'],{ source: FIREFLIES }), 'meadow', 'landscape', 4),

  stillLife(look(232,'bauhaus-arc-grid','Bauhaus Arc Grid','form','field',72,
    ['Tile scale','Counter motion','Arc weight','Inner track'],['form','minimal','modern'],{ source: ARC_BLOCKS }), 'quartersawn', 'wood'),

  stillLife(look(233,'pendulum-light-curtain','Pendulum Light Curtain','form','columns',65,
    ['Sway span','Filament count','Curtain weight','Lamp tips'],['form','stage','modern'],{ source: LAMP_CURTAIN }), 'filigreebulb', 'light-installation'),

  stillLife(look(234,'layered-paper-waves','Layered Paper Waves','material','horizon',70,
    ['Fold height','Sheet spacing','Cut depth','Edge glow'],['material','gradient','modern'],{ source: PAPER_WAVES }), 'deckle', 'paper'),

  stillLife({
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
    fragmentSource: SHUTTERS,
  }, 'sateen', 'metal'),

  stillLife(look(236,'floating-monolith-rims','Floating Monolith Rims','form','field',63,
    ['Monolith height','Orbit span','Bevel depth','Rim intensity'],['form','minimal','architectural'],{ source: MONOLITHS }), 'calcite', 'stone'),

  ...WAVE_REBUILD_NATURE_MOUNTAINS_LOOKS.filter(look => look.id === 237),
  stillLife(look(238,'tide-line-shimmer','Tide Line Shimmer','current','horizon',71,
    ['Tide reach','Shoreline curl','Foam width','Moon shimmer'],['water','ocean','nature'],{ source: TIDELINE, lightSource: BACKWASH }), 'vik', 'landscape', 4),

  stillLife(look(239,'highland-cloud-sea','Highland Cloud Sea','haze','horizon',68,
    ['Ridge height','Cloud drift','Mist depth','Silver lining'],['mountain','mist','nature'],{ source: CLOUD_SEA, lightSource: CLOUD_BANK }), 'inversion', 'landscape', 4),

  stillLife(look(240,'rain-on-stage-glass','Rain on Stage Glass','pane','field',67,
    ['Bokeh defocus','Drop length','Rain density','Glass edge'],['water','rain','mood','bokeh','raindrops'],{ source: STAGE_RAIN, lightSource: WET_STAGE }), 'raincheck', 'stage'),
]);
