// SPDX-License-Identifier: Apache-2.0
import { expect, it } from 'vitest';
import { LOOKS } from '../src/looks/index.js';
import { prepareMaterial, readMaterial } from '../src/materials/deferred.js';

// Discarding decoded pixels leaves each imported module and its JPEG
// string in Node's module cache. Use two files so Vitest can release
// the first half of the library before importing the second half.
export function checkMaterialLoads(group: 'a-l' | 'm-z') {
  const scenes = LOOKS.filter(l => l.material);
  // Test each first load separately. Decoding unrelated JPEGs on a busy
  // runner should not use up the deadline for the last scene.
  const sources = [...new Set(scenes.map(look => look.material!))];
  const keys = sources.filter(key => (key < 'm' ? 'a-l' : 'm-z') === group);
  it.each(keys)('loads %s once on demand for all of its Looks', async key => {
    const users = scenes.filter(look => look.material === key);
    expect(() => readMaterial(key)).toThrow(/Prepare/);
    const promise = prepareMaterial(key);
    expect(promise).toBeInstanceOf(Promise);
    for (const look of users) {
      expect(look.tags).toContain('photographic');
      expect(look.provenance.notes).toContain('AI-assisted');
      expect(JSON.parse(JSON.stringify(look)).material).toBe(key);
      expect(prepareMaterial(look.material)).toBe(promise);
    }
    await promise;
    for (const look of users) expect(prepareMaterial(look.material)).toBeUndefined();
    const { width, height, data } = readMaterial(key);
    // Cameras and light shafts use native material coordinates. Include
    // the square pool window and other individually framed exceptions.
    const sizes: Record<string, [number, number]> = {
      gimbal: [1254, 1254], retaining: [1254, 1254], sidereal: [1254, 1254],
      dioptric: [1280, 1920], loft: [1774, 887],
      orrery: [1254, 1254], rosace: [1254, 1254], solace: [1536, 1024], limestone: [1681, 935],
      heliograph: [1254, 1254], regolith: [1254, 1254], spiral: [1254, 1254], totality: [1254, 1254],
      orfray: [1672, 1424], pavement: [1672, 1424],
      vestry: [2048, 1684], garnet: [1672, 1901], calcite: [1672, 1901],
      quadrangle: [1672, 1901], filigreebulb: [1024, 1536],
      manger: [2048, 1711], garden: [2048, 1684], calvary: [2048, 1684],
      emmaus: [2048, 1702], ashstone: [2048, 1703], seefeld: [1672, 940],
    };
    expect([width, height], key).toEqual(sizes[key] ?? [1672, 941]);
    expect(data.length).toEqual(4 * width * height);
    expect(data[3]).toBe(255);
  }, 10000);
}
