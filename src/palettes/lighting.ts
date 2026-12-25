// SPDX-License-Identifier: Apache-2.0
// Palette data is dedicated to the public domain under CC0-1.0.
import type { PaletteManifest } from '../types.js';

function light(id: number, slug: string, name: string, stops: PaletteManifest['stops'], ...tags: string[]): PaletteManifest {
  return { id, slug, name, stops, seasonalTags: tags, tags, tier: 'supporter',
    provenance: { author: 'Beam Networks', license: 'CC0-1.0', origin: 'original' } };
}

// A ground, a deep body colour, a key and a light source. Separate the
// values enough to read as different planes even with saturation turned off.
export const LIGHTING_PALETTES: readonly PaletteManifest[] = Object.freeze([
  light(113, 'glacier-tide', 'Glacier Tide', ['#020B1D', '#103C69', '#03BBAF', '#A9EDF1'], 'cool', 'ocean', 'teal'),
  light(114, 'imperial-iris', 'Imperial Iris', ['#0C061E', '#422997', '#CB4F8A', '#FFB79E'], 'violet', 'rose', 'youth'),
  light(115, 'high-desert', 'High Desert', ['#100E1C', '#454068', '#DC704D', '#FFE1A5'], 'dawn', 'terracotta', 'easter'),
  light(116, 'blue-hour-gold', 'Blue Hour Gold', ['#060D1B', '#24456B', '#CF8049', '#FFE1A1'], 'warm', 'gold', 'sky'),
  light(117, 'sapphire-mist', 'Sapphire Mist', ['#02071B', '#102984', '#2C69CD', '#ACE5FF'], 'blue', 'night', 'cool'),
  light(118, 'red-velour', 'Red Velour', ['#130511', '#621335', '#C84540', '#FFB775'], 'red', 'passion', 'pentecost'),
  light(119, 'honey-lantern', 'Honey Lantern', ['#0F070B', '#662812', '#E88A2C', '#FFF0C5'], 'gold', 'candlelight', 'advent'),
  light(120, 'spruce-shadow', 'Spruce Shadow', ['#020F12', '#094A47', '#2EBB83', '#E5EBB7'], 'forest', 'green', 'christmas'),
  light(121, 'violet-hour', 'Violet Hour', ['#090921', '#382071', '#8069DB', '#FDCCC9'], 'lavender', 'evening', 'lent'),
  light(122, 'mojave-clay', 'Mojave Clay', ['#180E14', '#773E43', '#DB8563', '#FFD5AA'], 'clay', 'print', 'autumn'),
  light(123, 'northern-sky', 'Northern Sky', ['#040921', '#263270', '#0DBDAB', '#BBF3CD'], 'northern-lights', 'winter', 'mint'),
  light(124, 'petrol-and-rose', 'Petrol & Rose', ['#051320', '#05627B', '#E05C78', '#FFD2A7'], 'cyan', 'coral', 'prism'),
  light(125, 'daylight-film', 'Daylight Film', ['#050823', '#0369C1', '#DE5954', '#FFD548'], 'red', 'yellow', 'cinema'),
  light(126, 'cedar-gold', 'Cedar Gold', ['#040E12', '#184446', '#92813D', '#FFE6A9'], 'forest', 'sunlight', 'evergreen'),
  light(127, 'polar-night', 'Polar Night', ['#040919', '#173991', '#22B2EC', '#FFE3B0'], 'blue', 'space', 'winter'),
  light(128, 'electric-coral', 'Electric Coral', ['#08051B', '#483BA8', '#D9536B', '#69F3F6'], 'ultraviolet', 'neon', 'concert'),
]);
