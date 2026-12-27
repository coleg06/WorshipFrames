// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it, vi } from 'vitest';
import { LOOKS } from '../src/looks/index.js';
import { prepareMaterial, readMaterial, setMaterialDecoder } from '../src/materials/deferred.js';
import { bounded } from '../src/export/bounded.js';
import { registerMaterial } from '../src/materials/index.js';

describe('photographic materials', () => {
  const scenes = LOOKS.filter(l => l.material);
  it('pins the photographic Looks and the materials shared by multiple scenes', () => {
    expect(scenes.map(l => l.id)).toEqual([
      1,2,3,4,8,9,10,12,13,14,15,16,17,18,19,20,21,22,23,24,25,27,28,29,30,31,32,33,35,36,37,38,
      39,40,41,42,43,44,45,46,47,48,49,50,51,52,54,56,57,58,60,61,63,65,66,67,69,70,71,72,73,74,
      75,76,77,78,79,80,81,82,83,84,85,86,87,88,92,93,94,96,97,98,99,109,110,111,112,113,114,115,
      116,117,118,119,120,126,134,135,136,138,139,141,142,143,144,145,146,147,148,149,150,151,152,
      153,154,155,172,173,174,176,177,178,179,180,181,182,183,184,185,186,187,188,189,190,191,192,
      193,194,195,196,197,198,199,200,201,202,204,206,208,209,210,211,212,213,214,215,216,217,219,
      220,221,222,223,224,225,226,231,232,234,235,236,237,238,239,240,241,242,243,244,245,246,248,
      251,252,253,254,255,256,258,261,264,266,267,268,269,270,271,272,273,274,275,276,277,278,279,
      280,282,283,284,286,289,290,291,292,293,294,295,296,297,298,299,300,307,308,309,314,316,318,
      319,320,323,324,325,326,327,328,329,330,331,334,336,373,375,376,380,382,383,384,385,386,387,
      388,389,390,391,392,393,394,
    ]);
    // A reflection environment or cloth sample can light more than one
    // scene. Keep a single import and decoded texture per material.
    const byMaterial = new Map<string, number[]>();
    for (const { material, id } of scenes) {
      const users = byMaterial.get(material!) ?? [];
      users.push(id);
      byMaterial.set(material!, users);
    }
    expect(Object.fromEntries([...byMaterial].filter(([, ids]) => ids.length > 1))).toEqual({
      backline: [206, 334], causticfield: [241, 268, 373], changeant: [286, 328],
      charmeuse: [4, 19, 248, 323, 385], damask: [92, 172, 182], deckle: [29, 136, 234],
      enamel: [126, 270], hairline: [67, 96, 183, 208, 386], hanji: [9, 27, 57, 139],
      intonaco: [10, 184], loft: [47, 56, 176, 179, 181, 245, 246], opalescent: [144, 274],
      organdy: [283, 331], orion: [284, 299], quartersawn: [22, 177, 178, 232], sateen: [28, 235, 264],
      vellum: [134, 217, 219], vitrail: [243, 307],
    });
    expect(prepareMaterial(undefined)).toBeUndefined();
  });

  it('keeps only two decoded materials and reuses recent pixels across renderers', async () => {
    const decoder = vi.fn(async () => ({ width: 1, height: 1, data: new Uint8Array([0, 0, 0, 255]) }));
    setMaterialDecoder(decoder);
    try {
      for (const key of ['study-a', 'study-b', 'study-c']) registerMaterial(key, 'test');
      await Promise.all([prepareMaterial('study-a'), prepareMaterial('study-a')]);
      const first = readMaterial('study-a');
      await prepareMaterial('study-b');
      expect(first).toBe(readMaterial('study-a'));
      await prepareMaterial('study-c');
      expect(prepareMaterial('study-a')).toBeUndefined();
      await prepareMaterial('study-b');
      expect(decoder).toHaveBeenCalledTimes(4);
    } finally { setMaterialDecoder(); }
  });

  it('uses the local decoder when the browser blocks workers', async () => {
    const jpeg = (await import('../src/materials/solace.js')).SOLACE;
    registerMaterial('offline', jpeg);
    const blocked = vi.fn(async () => { throw new Error('Worker unavailable'); });
    setMaterialDecoder(blocked);
    try {
      await prepareMaterial('offline');
      expect(blocked).toHaveBeenCalledOnce();
      const { width, height, data } = readMaterial('offline');
      expect([width, height, data.length]).toEqual([1536, 1024, 4 * 1536 * 1024]);
    } finally { setMaterialDecoder(); }
  }, 10_000);

  it('can cancel a cold export without cancelling another listener for the same scene', async () => {
    const controller = new AbortController();
    let loaded!: (source: string) => void;
    registerMaterial('stalled', () => new Promise(resolve => { loaded = resolve; }));
    const shared = prepareMaterial('stalled')!;
    const wait = bounded(shared, 30_000, controller.signal, 'Background');
    controller.abort();
    await expect(wait).rejects.toMatchObject({ name: 'AbortError' });
    await expect(bounded(shared, 5, undefined, 'Background')).rejects.toThrow(/Background timed out/);
    loaded('test');
    await shared;
    expect(prepareMaterial('stalled')).toBeUndefined();
  });

  it('rejects noncatalog input and can retry an interrupted load', async () => {
    expect(() => prepareMaterial('__proto__')).toThrow(/Unknown material/);
    expect(() => readMaterial('missing')).toThrow(/Unknown material/);
    let attempts = 0;
    registerMaterial('interrupted', async () => {
      if (++attempts === 1) throw new Error('offline');
      return (await import('../src/materials/advent.js')).ADVENT;
    });
    await expect(prepareMaterial('interrupted')).rejects.toThrow('offline');
    await prepareMaterial('interrupted');
    expect(prepareMaterial('interrupted')).toBeUndefined();
    expect(attempts).toBe(2);
  }, 10_000);
});
