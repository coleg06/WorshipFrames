// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it, vi } from 'vitest';
import { LOOKS } from '../src/looks/index.js';
import { prepareMaterial, readMaterial, setMaterialDecoder } from '../src/materials/deferred.js';
import { bounded } from '../src/export/bounded.js';
import { registerMaterial } from '../src/materials/index.js';

describe('photographic materials', () => {
  it('prepares only the requested assets and keeps the catalog serializable', async () => {
    const scenes = LOOKS.filter(l => l.material);
    expect(scenes.map(l => l.id)).toEqual([12, 33, 50, 199, 211, 215, 221, 223, 292]);
    expect(prepareMaterial(undefined)).toBeUndefined();
    for (const look of scenes) {
      const key = look.material!;
      expect(look.provenance.notes).toContain('AI-assisted');
      expect(JSON.parse(JSON.stringify(look)).material).toBe(key);
      expect(() => readMaterial(key)).toThrow(/Prepare/);
      const promise = prepareMaterial(key);
      expect(promise).toBeInstanceOf(Promise);
      expect(prepareMaterial(key)).toBe(promise);
      await promise;
      expect(prepareMaterial(key)).toBeUndefined();
      const { width, height, data } = readMaterial(key);
      expect(width).toBeGreaterThanOrEqual(1500);
      expect(width).toBeLessThanOrEqual(2048);
      expect(data.length).toEqual(4 * width * height);
      expect(data[3]).toBe(255);
    }
  }, 30000);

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
