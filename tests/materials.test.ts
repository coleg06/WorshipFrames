// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it, vi } from 'vitest';
import { LOOKS } from '../src/looks/index.js';
import { prepareMaterial, readMaterial, setMaterialDecoder } from '../src/materials/deferred.js';
import { bounded } from '../src/export/bounded.js';
import { registerMaterial } from '../src/materials/index.js';

describe('photographic materials', () => {
  const scenes = LOOKS.filter(l => l.material);
  it('pins photographic Looks and the silk material shared by the two cloth studies', () => {
    expect(scenes.map(l => l.id)).toEqual([
      1,2,3,4,8,10,12,13,14,15,16,17,18,19,20,21,22,23,24,25,27,28,
      29,30,31,32,33,35,36,37,38,39,40,41,42,43,44,45,46,48,49,50,51,60,
      69,70,71,72,73,74,75,76,77,78,79,81,82,83,84,87,92,97,109,110,111,112,113,114,115,116,117,118,
      119,120,126,135,138,141,142,143,144,145,146,147,148,149,150,151,152,153,154,155,173,186,
      187,188,189,190,191,192,193,194,195,196,197,198,199,200,201,202,204,211,212,213,214,215,217,220,
      221,222,223,224,225,226,231,237,238,239,240,254,256,258,261,271,272,273,275,276,277,278,279,280,282,
      289,290,291,292,293,294,295,296,297,298,299,307,308,309,318,320,324,325,326,327,329,330,336,375,376,380,
      382,383,387,388,389,390,391,392,393,394,
    ]);
    // Both shaders sample the same length of charmeuse for its weave.
    // One models tension across a sheet, the other cuts separate ribbons.
    expect(scenes.filter(l => l.material === 'charmeuse').map(l => l.id)).toEqual([4, 19]);
    expect(new Set(scenes.map(l => l.material)).size).toBe(scenes.length - 1);
    expect(prepareMaterial(undefined)).toBeUndefined();
  });

  // Test each first load separately. Decoding unrelated JPEGs on a busy
  // runner should not use up the deadline for the last scene.
  const sources = [...new Set(scenes.map(look => look.material!))];
  it.each(sources)('loads %s once on demand for all of its Looks', async key => {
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
      rosace: [1254, 1254], solace: [1536, 1024], limestone: [1681, 935],
      heliograph: [1254, 1254], regolith: [1254, 1254], spiral: [1254, 1254], totality: [1254, 1254],
      orfray: [1672, 1424], pavement: [1672, 1424],
      vestry: [2048, 1684], garnet: [1672, 1901],
      manger: [2048, 1711], garden: [2048, 1684], calvary: [2048, 1684],
      emmaus: [2048, 1702], ashstone: [2048, 1703], seefeld: [1672, 940],
    };
    expect([width, height], key).toEqual(sizes[key] ?? [1672, 941]);
    expect(data.length).toEqual(4 * width * height);
    expect(data[3]).toBe(255);
  }, 10000);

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
    setMaterialDecoder(async () => { throw new Error('Worker unavailable'); });
    try {
      await prepareMaterial('offline');
      expect(readMaterial('offline').width).toBe(1536);
    } finally { setMaterialDecoder(); }
  });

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
  });
});
