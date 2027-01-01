// SPDX-License-Identifier: Apache-2.0
// Run from the repository root: node tests/browser-smoke.mjs
// Uses Chrome's private debugging pipe. No server, network requests, or fixtures.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { build, stop as stopBuildService } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { browserPipe, loadBundle } from './browser-bundle.mjs';

const bundleOptions = { absWorkingDir: fileURLToPath(new URL('../', import.meta.url)), bundle: true, format: 'iife', write: false, platform: 'browser' };
// Release the parsed artwork between entry points and before starting Chrome.
async function bundle(entry, globalName) {
  try {
    const result = await build({ ...bundleOptions, entryPoints: [entry], globalName });
    return result.outputFiles[0].contents;
  } finally {
    await stopBuildService();
  }
}
let host = await bundle('src/public.ts', 'WF');
let engine = await bundle('src/index.ts', 'WF');
let worker = await bundle('src/export/export-worker.ts');
// Only the file targets below need renderers. Skip the startup tab,
// background services and large caches when running the whole library.
const chrome = spawn(process.env.CHROME_BIN ?? 'google-chrome', [
  '--headless', '--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader', '--remote-debugging-pipe', '--no-first-run',
  '--disable-background-networking', '--enable-low-end-device-mode', '--no-startup-window',
], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
chrome.stderr.resume();
const { cdp, openPage, stop } = browserPipe(chrome, message => {
  if (message.method === 'Runtime.bindingCalled' && message.params.name === 'reportSmoke') {
    idle.refresh();
    console.error('[browser ' + Math.round((Date.now() - started) / 1000) + 's] ' + message.params.payload);
  }
});
// Rendering the photographic catalogue on a software GPU can exceed
// ten minutes. Detect a stalled section independently of the total run.
const started = Date.now();
function timeout(reason) {
  console.error('Browser validation timed out: ' + reason);
  chrome.kill('SIGTERM');
  process.exitCode = 1;
  stop(new Error('Timed out: ' + reason));
}
const idle = setTimeout(() => timeout('no progress in 10 minutes'), 600_000);
const deadline = setTimeout(() => timeout('40 minute limit'), 40 * 60_000);
try {
  // The worker owns the artwork during the accelerated checks. Close its
  // lightweight host page before loading the full synchronous entry point.
  const exportsPage = await openPage('file:///dev/null');
  await cdp('Runtime.addBinding', { name: 'reportSmoke' }, exportsPage.sessionId);
  await loadBundle(cdp, exportsPage.sessionId, host);
  host = null;
  const workerUrl = await loadBundle(cdp, exportsPage.sessionId, worker, true);
  worker = null;
  const exported = await cdp('Runtime.evaluate', {
    expression: `reportSmoke('Accelerated exports'); (${acceleratedChecks.toString()})(${JSON.stringify(workerUrl)})`,
    awaitPromise: true, returnByValue: true,
  }, exportsPage.sessionId);
  if (exported.exceptionDetails) throw new Error(JSON.stringify(exported.exceptionDetails));
  await cdp('Target.closeTarget', { targetId: exportsPage.targetId });

  const { sessionId } = await openPage('file:///dev/null');
  await cdp('Runtime.addBinding', { name: 'reportSmoke' }, sessionId);
  await loadBundle(cdp, sessionId, engine);
  engine = null;
  const expression = `(async () => {
    reportSmoke('Optics');
    (${opticsChecks.toString()})();
    return (${browserChecks.toString()})(${process.env.WF_SMOKE_NATIVE1080 === '1'});
  })()`;
  const response = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
  if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
  const findings = response.result.value;
  console.log(JSON.stringify(findings, null, 2));
  assert.equal(findings.lookCount, 360); assert.equal(findings.finishCount, 10);
  assert.equal(findings.paletteCount, 128); assert.equal(findings.paletteRoundTrips, 128);
  assert.equal(findings.presetCount, 140);
  assert.equal(findings.presetChecks, 420);
  assert.equal(findings.framingChecks, 12);
  assert.equal(findings.gradientContrast.length, 266);
  for (const sample of findings.gradientContrast) {
    assert.ok(sample.contrastRatio >= 4.5, 'Portrait gradient contrast ' + JSON.stringify(sample));
  }
  assert.equal(findings.auroraContrast.length, 8);
  assert.equal(findings.fallback.auroraContrast.length, 8);
  for (const sample of [...findings.auroraContrast, ...findings.fallback.auroraContrast]) {
    assert.ok(sample.contrastRatio >= 4.5, 'Landscape aurora contrast ' + JSON.stringify(sample));
  }
  assert.equal(findings.bulbContrast.length, 3);
  for (const value of findings.bulbContrast) assert.ok(value >= 4.5, 'Portrait bokeh contrast ' + value);
  assert.equal(findings.lookFinishChecks, 3600);
  assert.deepEqual(findings.shaderFailures, []); assert.deepEqual(findings.freezeFailures, []); assert.deepEqual(findings.anchorFailures, []);
  assert.equal(findings.seedChecks, findings.curatedLookCount);
  assert.deepEqual(findings.seedFailures, []);
  assert.equal(findings.seededPngIdentical, true);
  assert.equal(findings.overlayChecks, 60);
  assert.equal(findings.hazeChecks, 6);
  assert.equal(findings.recolorChecks, findings.lookCount);
  assert.equal(findings.monochromeFinishes, findings.finishCount);
  assert.equal(findings.fineSpeedChecks, findings.lookCount);
  assert.equal(findings.speedClosureChecks, 1440);
  assert.deepEqual(findings.speedClosureFailures, []);
  assert.deepEqual(findings.wakeEvents, ['acquire:1', 'release:1', 'acquire:2', 'release:2']);
  assert.equal(findings.seamMax, 0); assert.equal(findings.fileOpenCancel.error, 'AbortError'); assert.equal(findings.fileOpenCancel.lateStreamAborted, true);
  assert.equal(findings.writeFailure.error, 'disk full'); assert.equal(findings.writeFailure.aborted, true);
  assert.equal(findings.loupeDifferentComponents, 0); assert.equal(findings.glError, 0);
  assert.ok(findings.contrast.contrastRatio >= 4.5);
  assert.deepEqual(findings.recovery, { lost: true, identical: true, lightIdentical: true, materialIdentical: true });
  assert.equal(findings.fallback.floatFbo, false);
  assert.equal(findings.fallback.glError, 0);
  assert.equal(findings.fallback.visible, true);
  assert.ok(findings.fallback.lampLevels.every((level, i) =>
    Math.abs(level - [225, 137, 46][i]) < 6), JSON.stringify(findings.fallback));
  for (const mode of ['look', 'test-card']) {
    assert.equal(findings.exports[mode].frames, 6); assert.ok(findings.exports[mode].bytes > 0);
    assert.deepEqual(findings.exports[mode].stts, [1, 6, 1001]);
    assert.deepEqual(findings.exports[mode].colr, [1, 1, 1, 0]);
  }
  assert.equal(findings.cancel, 'AbortError'); assert.equal(findings.afterCancel, true);
  assert.equal(findings.stream.closed, true); assert.ok(findings.stream.bytes > 0); assert.equal(findings.stream.blob, null);
  assert.equal(findings.png.width, 320); assert.equal(findings.png.height, 180);
  if(findings.native1080)for(const mode of ['look','test-card']){assert.equal(findings.native1080[mode].width,1920);assert.equal(findings.native1080[mode].height,1080);assert.equal(findings.native1080[mode].frames,6);}
  console.log('Browser smoke checks PASSED.');
} finally {
  clearTimeout(idle);
  clearTimeout(deadline);
  if (!chrome.killed && chrome.exitCode === null) await Promise.race([cdp('Browser.close').catch(() => {}), new Promise(resolve => setTimeout(resolve, 1000))]);
  chrome.kill('SIGTERM');
}

// A single lamp over black isolates each lens response from the Look artwork.
// Use odd dimensions to expose off-by-one and half-resolution target bugs.
function opticsChecks() {
  const width = 255, height = 149;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const lamp = {
    ...WF.getLookById(59), id: 900,
    fragmentSource: `vec3 renderLook(vec2 uv, vec2 fn) {
      float d = length((fn-0.5)*u_resolution);
      return u_pal[0]+u_pal[3]*(1.0-smoothstep(2.5,3.5,d));
    }`,
  };
  const renderer = new WF.WorshipFramesRenderer(canvas, {
    preserveDrawingBuffer: true, lookup: { ...WF.DEFAULT_LOOKUP, looks: [lamp, WF.getLookById(6)] },
  });
  const gl = renderer.gl;
  const design = WF.createDefaultDesign(lamp);
  design.paletteId = null;
  design.customStops = ['#000000', '#000000', '#000000', '#8C8C8C'];
  const draw = (d, finishId, frame = 37) => {
    const finishParams = WF.getFinishById(finishId).params.map(p => p.defaultQuant);
    renderer.setScene({
      design: { ...d, finishId, finishParams }, loopSeconds: 20,
      fps: WF.RATIONAL_FPS_MAP['30'], outputWidth: width, outputHeight: height,
    });
    renderer.render(frame);
    const pixels = new Uint8Array(canvas.width * canvas.height * 4);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    if (gl.getError() !== gl.NO_ERROR) throw new Error('GL error in optical pass ' + finishId);
    return pixels;
  };
  const red = (pixels, x, y) => pixels[4 * ((74 + y) * width + 127 + x)];
  const clean = draw(design, 0);
  for (const id of [3, 6, 7]) {
    const lit = draw(design, id);
    let across = 0, up = 0;
    for (let r = 5; r <= 18; r++) {
      across += red(lit, r, 0) - red(clean, r, 0);
      up += red(lit, 0, r) - red(clean, 0, r);
    }
    if (across < 20 || (id === 6 ? across <= 4 * up : up < 20)) {
      throw new Error('Missing or misdirected light ' + JSON.stringify({ id, across, up }));
    }
  }
  // The bright core of a candle should fade progressively, with no
  // hollow outline when defocus reaches the engraved edge of a subject.
  design.customStops[3] = '#FFFFFF';
  const core = [0, 128, 192, 255].map(room => {
    design.grade.lyricRoom = room;
    const pixels = draw(design, 0);
    const centre = red(pixels, 0, 0);
    for (let dx = 1; dx <= 5; dx++) {
      if (red(pixels, dx, 0) > centre + 1) throw new Error('Hollow light at Lyric Room ' + room);
    }
    return centre;
  });
  if (!(core[0] > core[1] && core[1] > core[2] && core[2] >= core[3] + 36)) {
    throw new Error('Lost highlight separation ' + JSON.stringify(core));
  }
  // Fill the screen with white to stress the limiter, including the maximum
  // amount of grain. Check actual output pixels, independently of the probe.
  design.customStops.fill('#FFFFFF');
  design.grade.exposure = 255;
  design.grade.lyricRoom = 255;
  design.grade.grain = 255;
  for (const zone of ['whole', 'center', 'lower-third']) {
    design.grade.lyricZone = zone;
    const frame = draw(design, 0);
    const measured = renderer.measureContrast(zone);
    let peak = 0;
    for (let y = 0; y < height; y++) {
      const v = (y + 0.5) / height;
      if (zone === 'center' && Math.abs(v - 0.5) > 0.29) continue;
      if (zone === 'lower-third' && (v < 0.02 || v > 0.36)) continue;
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        peak = Math.max(peak, 0.2126 * WF.srgbToLinear(frame[i] / 255)
          + 0.7152 * WF.srgbToLinear(frame[i + 1] / 255) + 0.0722 * WF.srgbToLinear(frame[i + 2] / 255));
      }
    }
    if (1.05 / (peak + 0.05) < 4.5 || measured.contrastRatio < 4.5) {
      throw new Error('Lyric Room ' + JSON.stringify({ zone, peak, measured }));
    }
    if (zone !== 'whole' && red(frame, 0, 74) < 232) throw new Error('Lost top margin in ' + zone);
  }
  // Rebuild all temporary textures, switch passes, and re-seek after a resize.
  const glass = WF.createDefaultDesign(WF.getLookById(6));
  glass.grade.lyricRoom = 150;
  const reference = draw(glass, 6);
  renderer.resize(1, 1);
  draw(design, 3);
  draw(glass, 7);
  renderer.resize(width, height);
  const replay = draw(glass, 6, 637);
  if (!reference.every((v, i) => v === replay[i])) throw new Error('Light-field seek changed pixels');
  renderer.dispose(true);

  // Single-row red, green and blue bars on either side of the centre
  // must carry equal energy through vertical reduction. A 1502p frame
  // produces 751 rows, where a bilinear sample can miss the middle one.
  // Repeat with vertical wires to cover the other axis, including
  // the packed fallback's decode and interpolation of horizontal taps.
  const streak = WF.createDefaultDesign(lamp);
  streak.finishId = 6;
  streak.finishParams = WF.getFinishById(6).params.map(p => p.defaultQuant);
  for (const floating of [true, false]) {
    const target = document.createElement('canvas');
    const lens = new WF.WorshipFramesRenderer(target, {
      lookup: { ...WF.DEFAULT_LOOKUP, looks: [lamp] },
    });
    const g = lens.gl;
    if (!floating || !g.getExtension('EXT_color_buffer_float')) lens.supportsFloatFbo = false;
    const fp = lens.supportsFloatFbo;
    try {
      lens.setScene({ design: streak, loopSeconds: 20, fps: WF.RATIONAL_FPS_MAP['30'],
        outputWidth: 1536, outputHeight: 1502 });
      const source = lens.target('bars', 768, 751);
      for (const rows of [true, false]) {
        g.bindFramebuffer(g.FRAMEBUFFER, source.fbo);
        g.clearColor(0, 0, 0, 1);
        g.clear(g.COLOR_BUFFER_BIT);
        g.enable(g.SCISSOR_TEST);
        for (let i = 0; i < 3; i++) {
          if (rows) g.scissor(0, 374 + i, source.width, 1);
          else g.scissor(383 + i, 0, 1, source.height);
          g.clearColor(i === 0 ? 0.5 : 0, i === 1 ? 0.5 : 0, i === 2 ? 0.5 : 0, 1);
          g.clear(g.COLOR_BUFFER_BIT);
        }
        g.disable(g.SCISSOR_TEST);
        const beam = lens.horizontalBloom(source);
        g.bindFramebuffer(g.FRAMEBUFFER, beam.fbo);
        const size = rows ? beam.height : beam.width;
        const data = fp ? new Float32Array(4 * size) : new Uint8Array(4 * size);
        g.readPixels(rows ? Math.floor(beam.width / 2) : 0, rows ? 0 : Math.floor(beam.height / 2),
          rows ? 1 : size, rows ? size : 1, g.RGBA, fp ? g.FLOAT : g.UNSIGNED_BYTE, data);
        const flux = [0, 1, 2].map(channel => {
          let sum = 0;
          for (let i = channel; i < data.length; i += 4) {
            const squared = (data[i] / 255) ** 2;
            sum += fp ? data[i] : squared / (1 - squared);
          }
          return sum * (rows ? source.height : source.width) / size;
        });
        const expected = fp ? 0.5 : 1 / 3;
        if (g.getError() !== g.NO_ERROR || !flux.every(v => Math.abs(1 - v / expected) < (fp ? 0.025 : 0.11))) {
          throw new Error('Light energy ' + JSON.stringify({ fp, rows, flux }));
        }
      }
    } finally {
      lens.dispose(true);
    }
  }
}

async function browserChecks(native1080) {
  const findings = { lookCount: WF.LOOKS.length, finishCount: WF.FINISHES.length, lookFinishChecks: 0, shaderFailures: [], freezeFailures: [], anchorFailures: [], fineSpeedChecks: 0, speedClosureChecks: 0, speedClosureFailures: [], exports: {} };
  findings.curatedLookCount = WF.CURATED_LOOKS.length;
  findings.paletteCount = WF.PALETTES.length;
  findings.presetCount = WF.CURATED_PRESETS.length;
  const firstLook = WF.LOOKS[0], firstFinish = WF.FINISHES[0];
  const paletteDesign = WF.createDefaultDesign(firstLook);
  findings.paletteRoundTrips = WF.PALETTES.filter(({ id }) => {
    paletteDesign.paletteId = id;
    const decoded = WF.decodeFrameCode(WF.encodeFrameCode(paletteDesign, firstLook, firstFinish), WF.DEFAULT_LOOKUP);
    return decoded.ok && decoded.design.paletteId === id;
  }).length;
  const canvas = document.createElement('canvas'); canvas.width = 160; canvas.height = 90;
  let lost = false, restored;
  const recovered = new Promise(resolve => { restored = resolve; });
  const renderer = new WF.WorshipFramesRenderer(canvas, { preserveDrawingBuffer: true, onContextLost: () => { lost = true; }, onContextRestored: () => restored() });
  const fps = WF.RATIONAL_FPS_MAP['30'];
  const read = (target = renderer) => {
    const { gl } = target;
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return pixels;
  };
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  // Presets combine a palette, Finish and Lyric Room strength that the
  // default Look audit never sees. Check the reading displayed by Studio.
  reportSmoke('Preset contrast');
  findings.presetChecks = 0;
  for (const { recipeId, design } of WF.CURATED_PRESETS) {
    renderer.setScene({ design, loopSeconds: 20, fps, outputWidth: 1920, outputHeight: 1080 });
    for (const frame of [0, 150, 450]) {
      renderer.render(frame);
      const { contrastRatio, meanLuma } = renderer.measureContrast(design.grade.lyricZone);
      if (!(contrastRatio >= 4.5 && meanLuma > 0.001)) {
        throw new Error('Preset contrast ' + JSON.stringify({ recipeId, frame, contrastRatio, meanLuma }));
      }
      findings.presetChecks++;
      if (findings.presetChecks % 105 === 0) reportSmoke('Contrast checks ' + findings.presetChecks);
    }
  }
  // The bright knot in this arc can move into the lyric band when
  // the stage gets wider. Exercise the authored finish, too.
  const heavens = WF.CURATED_PRESETS.find(p => p.recipeId === 'heavens-declare');
  findings.framingChecks = 0;
  for (const [width, height] of [[90, 160], [280, 120], [320, 90], [480, 90]]) {
    renderer.resize(width, height);
    renderer.setScene({ design: heavens.design, loopSeconds: 20, fps, outputWidth: width * 8, outputHeight: height * 8 });
    for (const frame of [0, 142, 391]) {
      renderer.render(frame);
      const { contrastRatio, meanLuma } = renderer.measureContrast(heavens.design.grade.lyricZone);
      if (!(contrastRatio >= 4.5 && meanLuma > 0.001)) {
        throw new Error('Preset framing ' + JSON.stringify({ width, height, frame, contrastRatio, meanLuma }));
      }
      findings.framingChecks++;
    }
  }
  // A portrait crop puts the two strings of lights on top of the
  // title. At full size the moving pupils overlap near the loop cut.
  const bulbs = WF.createDefaultDesign(WF.getLookById(320));
  bulbs.lookParams = [255, 131, 197, 221];
  renderer.resize(198, 352);
  renderer.setScene({ design: bulbs, loopSeconds: 20, fps, outputWidth: 1080, outputHeight: 1920 });
  findings.bulbContrast = [111, 302, 530].map(frame => {
    renderer.render(frame);
    return renderer.measureContrast(bulbs.grade.lyricZone).contrastRatio;
  });
  // A tall frame spreads a point reflection across a larger part of
  // the lyric zone. Silver also carries more luminance than the default
  // gels. Exercise phases where glints, lit petals and haze meet.
  renderer.resize(126, 224);
  findings.gradientContrast = [];
  for (const [id, frames] of [
    [101, [193, 289, 393]], [106, [206, 483]], [156, [455]],
    [170, [165, 251]], [305, [375, 388, 423, 458]], [309, [130, 136, 142]],
    [381, [178, 276, 296]],
    // The brightest folds and glass edges pass the centre at these phases.
    [121, [105]], [124, [458]], [128, [282]], [132, [70]], [140, [317]],
    [235, [317]], [241, [105]], [244, [317]], [300, [388]], [316, [105]],
    [319, [494]], [323, [0, 35, 282]], [328, [458]], [331, [105, 423]],
    // Check a swing, a crossing, a pass of the lamp and its deck reflection.
    [47, [109]], [179, [167]], [210, [139, 211]], [242, [99, 287]],
    [246, [79, 317]], [248, [78, 466]], [255, [118, 358]], [284, [141, 319]], [334, [96, 359]],
    // Check the glass, burnished edges, fabric and moving reflections behind lyrics.
    [52, [109]], [57, [287]], [65, [79]], [66, [317]], [86, [167]],
    [94, [79]], [216, [79, 420]], [232, [109]], [236, [109, 420]], [243, [109]],
    [245, [287]], [252, [167]], [264, [317]], [274, [79]], [283, [317]],
    [286, [420]],
    // Catch the narrow crops of the final 26 at the peak of a light cue
    // or where a moving element crosses the lines of text.
    [64, [109]], [90, [317]], [158, [79]], [161, [167]], [163, [287]],
    [165, [317]], [166, [109]], [167, [420]], [169, [79]], [203, [287]],
    [205, [317]], [227, [109]], [228, [79]], [229, [317]], [230, [420]],
    [233, [167]], [247, [317]], [249, [287]], [250, [79]], [259, [317]],
    [260, [109, 287]], [262, [317]], [281, [109]], [285, [0, 575]], [287, [187, 420]],
    [288, [79, 287]],
    // A central portrait crop can bring a lamp, bevel or glint behind
    // the lyrics. Include the cover and both swings of the house rig.
    [5, [187, 426]], [6, [79]], [7, [426]], [11, [187]], [21, [79]],
    [26, [187]], [34, [109]], [53, [117]], [55, [426]], [59, [187]],
    [62, [317]], [68, [117]], [122, [79]], [123, [187]], [125, [79]],
    [127, [109]], [129, [187]], [130, [426]], [131, [187]], [133, [317]],
    [137, [420]], [160, [426]], [171, [79]], [175, [187]], [207, [79]],
    [218, [426]], [313, [79, 187]], [315, [317]], [317, [109]], [377, [0, 187, 426]],
  ]) {
    const look = WF.getLookById(id);
    for (const design of [WF.createDefaultDesign(look), { ...WF.createDefaultDesign(look), paletteId: 12 }]) {
      renderer.setScene({ design, loopSeconds: 20, fps, outputWidth: 1080, outputHeight: 1920 });
      for (const frame of frames) {
        renderer.render(frame);
        const { contrastRatio } = renderer.measureContrast('center');
        findings.gradientContrast.push({ id, palette: design.paletteId, frame, contrastRatio });
      }
    }
  }
  // Sample bright folds close to the centre of the frame and the
  // skyline. The default exposure must work without extra shading.
  const auroras = [[46, 300], [73, 50], [119, 150], [190, 150], [276, 500], [288, 150], [296, 0], [324, 153]];
  function auroraContrast(target) {
    target.resize(384, 216);
    return auroras.map(([id, frame]) => {
      const design = WF.createDefaultDesign(WF.getLookById(id));
      target.setScene({ design, loopSeconds: 20, fps, outputWidth: 1920, outputHeight: 1080 });
      target.render(frame);
      const { contrastRatio } = target.measureContrast('center');
      return { id, frame, contrastRatio, floatFbo: target.supportsFloatFbo };
    });
  }
  findings.auroraContrast = auroraContrast(renderer);
  renderer.resize(160, 90);
  // The silhouettes stay put as the light moves on cut paper and
  // relief. Reuse the height texture until an edit or reallocation,
  // and never freeze an animated profile such as moving fabric.
  for (const id of [27, 91, 92]) {
    const design = WF.createDefaultDesign(WF.getLookById(id));
    const scene = { design, loopSeconds: 20, fps, outputWidth: 320, outputHeight: 180 };
    const light = 'light:' + id;
    const draw = renderer.draw;
    let passes = 0;
    renderer.draw = function (key, ...args) {
      if (key === light) passes++;
      return draw.call(this, key, ...args);
    };
    try {
      renderer.resize(160, 90);
      renderer.setScene(scene);
      renderer.render(3);
      const first = read();
      renderer.render(217);
      const lit = read();
      if (same(first, lit)) throw Error(id + ' lost moving light');
      if (passes !== (id === 92 ? 2 : 1)) throw Error(id + ' unexpected light passes ' + passes);
      renderer.setScene(scene);
      renderer.render(217);
      if (!same(lit, read())) throw Error(id + ' cached lighting drift');
      design.seed ^= 1234567;
      design.seed >>>= 0;
      renderer.setScene(scene);
      renderer.render(217);
      if (same(lit, read())) throw Error(id + ' stale lighting after edit');
      renderer.resize(203, 125);
      renderer.render(217);
      if (passes !== (id === 92 ? 5 : 4)) throw Error(id + ' failed light invalidations ' + passes);
      const resized = read();
      renderer.setSeamDifference(true);
      renderer.render(0);
      renderer.setSeamDifference(false);
      if (passes !== (id === 92 ? 7 : 4)) throw Error(id + ' seam lighting ' + passes);
      renderer.setLoupe({ enabled: true, normX: 0.25, normY: 0.5 });
      renderer.render(217);
      renderer.setLoupe({ enabled: true, normX: 0.75, normY: 0.5 });
      renderer.render(217);
      if (passes !== (id === 92 ? 9 : 5)) throw Error(id + ' loupe passes ' + passes);
      renderer.setLoupe({ enabled: false, normX: 0.5, normY: 0.5 });
      renderer.render(217);
      if (!same(resized, read())) throw Error(id + ' lighting after loupe');
      const other = WF.createDefaultDesign(WF.getLookById(id === 92 ? 27 : 92));
      renderer.setScene({ ...scene, design: other });
      renderer.render(13);
      renderer.setScene(scene);
      renderer.render(217);
      if (passes !== (id === 92 ? 11 : 7) || !same(resized, read())) throw Error(id + ' lighting after Look change');
    } finally {
      renderer.draw = draw;
      renderer.resize(160, 90);
    }
  }

  // Slow pulses must travel at full intensity. Blending phases before
  // shaping a narrow pulse can put out every fibre tip midway through
  // a loop, even at normal speed for a 30-second export.
  renderer.resize(640, 360);
  for (const [loopSeconds, speed] of [[10, 128], [20, 64], [30, 128]]) {
    const design = WF.createDefaultDesign(WF.getLookById(59));
    design.speed = speed;
    renderer.setScene({ design, loopSeconds, fps, outputWidth: 1920, outputHeight: 1080 });
    for (const frame of [0, loopSeconds * 6, loopSeconds * 14, loopSeconds * 23]) {
      renderer.render(frame);
      const pixels = read();
      let tips = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > 184) tips++;
      }
      if (tips < 12) throw Error('Fibre tip dropout ' + JSON.stringify({ loopSeconds, speed, frame, tips }));
    }
  }
  renderer.resize(160, 90);

  // Both sides of normal speed must move, even when winding is
  // unchanged. Speed must never alter the chosen opening frame.
  for (const id of [6, 7, 21, 34, 62, 201, 202, 217, 218, 220, 313, 330]) {
    const design = WF.createDefaultDesign(WF.getLookById(id));
    let anchor, previous;
    // The light table and water used to stop responding to small
    // changes on the same winding near the top of the speed range.
    const speeds = [6, 7, 21, 34, 62, 313].includes(id) ? [127, 128, 129, 243, 244, 254, 255] : [127, 128, 129];
    for (const speed of speeds) {
      renderer.setScene({ design: { ...design, speed }, loopSeconds: 20, fps, outputWidth: 1920, outputHeight: 1080 });
      renderer.render(0);
      const start = read();
      renderer.render(167);
      const moved = read();
      if (anchor && !same(anchor, start)) throw Error(id + ' opening frame changed at ' + speed);
      if (previous && same(previous, moved)) throw Error(id + ' stopped responding at ' + speed);
      anchor = start;
      previous = moved;
    }
  }

  // An off-white palette is not pure gray, so the final grade won't
  // mask stray colour from a photographic source or a fixed light.
  renderer.resize(672, 378);
  for (const id of [202, 330]) {
    const design = WF.createDefaultDesign(WF.getLookById(id));
    design.paletteId = 7; // Ash
    renderer.setScene({ design, loopSeconds: 20, fps, outputWidth: 1920, outputHeight: 1080 });
    renderer.render(81);
    const pixels = read();
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      if (Math.max(r, g, b) - Math.min(r, g, b) > 32) throw Error(id + ' leaked colour onto Ash');
    }
  }
  // Follow both the polished edge and the adjacent groove across
  // 50 scanlines of a dense diagonal. Subpixel shifts should never
  // turn either one into alternating beads in a small preview.
  renderer.resize(640, 360);
  for (const paletteId of [12, 63]) {
    const design = WF.createDefaultDesign(WF.getLookById(330));
    design.paletteId = paletteId;
    design.lookParams.fill(255);
    renderer.setScene({ design, loopSeconds: 20, fps, outputWidth: 1920, outputHeight: 1080 });
    renderer.render(281);
    const pixels = read();
    const lightAt = (x, y) => {
      const i = ((359 - y) * 640 + x) * 4;
      return 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
    };
    const ridge = [], groove = [];
    for (let y = 11; y <= 60; y++) {
      let peak = 0, trough = 255;
      for (let x = 599; x < 632; x++) {
        const light = lightAt(x, y);
        peak = Math.max(peak, light);
        trough = Math.min(trough, light);
      }
      ridge.push(peak);
      groove.push(trough);
    }
    const ripple = line => Math.max(...line.slice(2).map((v, i) => Math.abs(v + line[i] - 2 * line[i + 1]) / 2));
    // A bulb seen in the narrow end of another blade travelled
    // over 30 source texels per pixel. Follow that reflection
    // until the next, brighter blade enters the same window.
    const bevel = [];
    for (let y = 38; y <= 45; y++) {
      let peak = 0;
      for (let x = 32; x <= 38; x++) peak = Math.max(peak, lightAt(x, y));
      bevel.push(peak);
    }
    const error = Math.max(ripple(ridge), ripple(groove), ripple(bevel));
    if (ridge.some((peak, i) => peak - groove[i] < 70) || Math.min(...bevel) < 35 || error > 9) {
      throw Error('Louver edge ' + JSON.stringify({ paletteId, error }));
    }
  }
  renderer.resize(160, 90);

  // A full gallery pass must release old GPU programs, including the
  // separate light field. Returning to that scene must give identical pixels.
  const reed = WF.getLookById(6);
  if (!reed.lightSource) throw new Error('Expected two-pass glass for program eviction');
  const firstGlass = { design: WF.createDefaultDesign(reed), loopSeconds: 20, fps,
    outputWidth: 1920, outputHeight: 1080 };
  renderer.setScene(firstGlass);
  renderer.render(94);
  const glassFrame = read();
  const oldPasses = ['look:', 'light:'].map(prefix => {
    const pass = renderer.programs.get(prefix + reed.id);
    if (!pass) throw new Error('Missing program for ' + prefix + reed.id);
    return pass.gl;
  });
  // Exercise the same renderer across edits. The seed must change visible
  // pixels and survive unsigned Frame Code encoding, seeking and restoration.
  findings.seedChecks = 0;
  findings.seedFailures = [];
  for (const look of WF.CURATED_LOOKS) {
    const design = WF.createDefaultDesign(look);
    const scene = { design, loopSeconds: 20, fps, outputWidth: 1920, outputHeight: 1080 };
    const render = (k) => { renderer.setScene(scene); renderer.render(k); return read(); };
    design.seed = 0xffffffff;
    const original = render(253);
    const code = WF.encodeFrameCode(design, look, WF.getFinishById(design.finishId));
    design.seed = 123456789;
    const other = render(253);
    const restored = WF.decodeFrameCode(code, WF.DEFAULT_LOOKUP);
    if (!restored.ok || restored.design.seed !== 0xffffffff) throw new Error(look.slug + ': seed round trip');
    scene.design = restored.design;
    const replay = render(253 + 600);
    if (!same(original, replay) || !original.some((v,i) => Math.abs(v-other[i])>2)) {
      findings.seedFailures.push({ look: look.slug, repeatable: same(original, replay) });
    }
    findings.seedChecks++;
    if (findings.seedChecks % 50 === 0) reportSmoke('Seed checks ' + findings.seedChecks);
  }

  if (oldPasses.some(program => renderer.gl.isProgram(program))) {
    throw new Error('Renderer retained old GPU programs after browsing the catalog');
  }
  if ([...renderer.programs.keys()].filter(key => key.startsWith('look:')).length > 16) {
    throw new Error('Unbounded Look program cache');
  }
  renderer.setScene(firstGlass);
  renderer.render(94);
  if (!same(glassFrame, read())) throw new Error('Evicted Look changed after recompilation');

  // An achromatic custom palette must remove the authored colors. Check
  // pixels after grading, not only the saved palette or editor swatches.
  findings.recolorChecks = 0;
  for (const look of WF.LOOKS) {
    const design = WF.createDefaultDesign(look);
    const draw = d => {
      renderer.setScene({ design: d, loopSeconds: 20, fps, outputWidth: 1920, outputHeight: 1080 });
      renderer.render(120);
      return read();
    };
    const normal = draw(design);
    const neutral = draw({ ...design, paletteId: null, customStops: ['#070707','#343434','#898989','#EEEEEE'] });
    let changed = 0;
    for (let i = 0; i < neutral.length; i += 4) {
      const [r,g,b] = neutral.subarray(i,i+3);
      if (Math.max(r,g,b)-Math.min(r,g,b) > 3) throw new Error(look.slug + ': residual hue');
      if (Math.abs(normal[i]-r)+Math.abs(normal[i+1]-g)+Math.abs(normal[i+2]-b) > 10) changed++;
    }
    if (changed < canvas.width*canvas.height*0.1) throw new Error(look.slug + ': palette ignored');
    findings.recolorChecks++;
    if (findings.recolorChecks % 50 === 0) reportSmoke('Palette checks ' + findings.recolorChecks);
  }

  // Bright points reveal a red halo or a dispersed streak more clearly
  // than a smooth gradient. Max saturation must still preserve neutral ink.
  const mono = WF.createDefaultDesign(WF.getLookById(377));
  mono.paletteId = 57;
  mono.grade.saturation = 255;
  function monoSpread() {
    renderer.setScene({ design: mono, loopSeconds: 20, fps, outputWidth: 1920, outputHeight: 1080 });
    renderer.render(87);
    const bytes = read();
    let spread = 0;
    for (let i = 0; i < bytes.length; i += 4) {
      const r = bytes[i], g = bytes[i + 1], b = bytes[i + 2];
      spread = Math.max(spread, Math.max(r, g, b) - Math.min(r, g, b));
    }
    return spread;
  }
  findings.monochromeFinishes = 0;
  for (const finish of WF.FINISHES) {
    mono.finishId = finish.id;
    mono.finishParams = finish.params.map(p => p.defaultQuant);
    if (monoSpread() > 3) throw new Error(finish.slug + ' tinted a monochrome palette');
    findings.monochromeFinishes++;
  }
  mono.grade.warmth = 255;
  if (monoSpread() <= 3) throw new Error('Monochrome suppressed explicit warmth');
  mono.grade.warmth = 128;
  mono.grade.backgroundColor = '#00CCFF';
  mono.grade.backgroundMix = 128;
  if (monoSpread() < 32) throw new Error('Monochrome suppressed the background fill');

  // Haze is an independent, persistent control. Verify the actual pixels
  // across the range, including seeking back to the same frame from a code.
  findings.hazeChecks = 0;
  for (const [id, key] of [[329, 'hazeDensity'], [334, 'mistSoftness']]) {
    const look = WF.getLookById(id);
    const idx = look.params.findIndex(p => p.key === key);
    if (idx < 0) throw new Error('Missing ' + key);
    const design = WF.createDefaultDesign(look);
    const finish = WF.getFinishById(design.finishId);
    const draw = (d, frame) => {
      renderer.setScene({ design: d, fps, loopSeconds: 20, outputWidth: 1920, outputHeight: 1080 });
      renderer.render(frame);
      return read();
    };
    let previous;
    for (const q of [0, design.lookParams[idx], 255]) {
      design.lookParams[idx] = q;
      const pixels = draw(design, 172);
      if (id === 329) {
        // The wash and haze must not be the only light left at either end
        // of the fader. Changing the spread should still move beam edges
        // through the middle of the frame, well away from the fixtures.
        const wide = structuredClone(design);
        wide.lookParams[look.params.findIndex(p => p.key === 'beamWidth')] = 255;
        const spread = draw(wide, 172);
        let changed = 0;
        const start = 4 * canvas.width * Math.floor(canvas.height * 0.25);
        const end = 4 * canvas.width * Math.floor(canvas.height * 0.75);
        for (let i = start; i < end; i += 4) {
          if (Math.abs(pixels[i] - spread[i]) + Math.abs(pixels[i+1] - spread[i+1])
              + Math.abs(pixels[i+2] - spread[i+2]) > 18) changed++;
        }
        if (changed < 0.05 * (end - start) / 4) throw new Error('Missing Arena beams at haze ' + q);
      }
      const restored = WF.decodeFrameCode(WF.encodeFrameCode(design, look, finish), WF.DEFAULT_LOOKUP);
      if (!restored.ok || restored.design.lookParams[idx] !== q || !same(pixels, draw(restored.design, 772))) {
        throw new Error(key + ' did not replay at ' + q);
      }
      if (previous && pixels.reduce((sum, v, i) => sum + Math.abs(v - previous[i]), 0) < 2 * pixels.length) {
        throw new Error(key + ' had too little visible effect at ' + q);
      }
      previous = pixels;
      findings.hazeChecks++;
    }
  }

  // These controls must be legible even in a small Studio preview. Test
  // the rendered result, since a working binding can still be lost to
  // antialiasing or move the light along the wrong axis.
  for (const [id, key] of [[181, 'beads'], [206, 'pulse-length'], [295, 'source'], [314, 'frost']]) {
    const look = WF.getLookById(id);
    const index = look.params.findIndex(p => p.key === key);
    if (index < 0) throw new Error('Missing ' + key);
    const design = WF.createDefaultDesign(look);
    const [low, high] = [0, 255].map(q => {
      design.lookParams[index] = q;
      renderer.setScene({ design, fps, loopSeconds: 20, outputWidth: 1920, outputHeight: 1080 });
      renderer.render(131);
      return read();
    });
    const delta = high.reduce((sum, value, i) => sum + Math.abs(value - low[i]), 0);
    if (delta < 0.24 * high.length) throw new Error(look.slug + ' lost ' + key);
    if (id === 295) {
      // WebGL reads from the bottom left, so a higher sun has a larger y.
      const sun = pixels => {
        let peak = -1, point;
        for (let i = 0; i < pixels.length; i += 4) {
          const luma = pixels[i] + pixels[i+1] + pixels[i+2];
          if (luma > peak) {
            peak = luma;
            point = { x: (i / 4) % canvas.width, y: Math.floor(i / 4 / canvas.width) };
          }
        }
        return point;
      };
      const a = sun(low), b = sun(high);
      if (b.y - a.y < canvas.height * 0.35 || Math.abs(b.x - a.x) > 3) {
        throw new Error('Sun elevation must raise the sun in place');
      }
    }
  }

  // One texture can be combined with each optical finish. The no-op mix
  // must be exact, and every texture must seek, freeze and loop cleanly.
  findings.overlayChecks = 0;
  for (const finish of WF.FINISHES) {
    const look = WF.getLookById(329);
    const design = WF.createDefaultDesign(look);
    design.finishId = finish.id;
    design.finishParams = finish.params.map(p => p.defaultQuant);
    const draw = k => {
      renderer.setScene({ design, fps, loopSeconds: 20, outputWidth: 1920, outputHeight: 1080 });
      renderer.render(k);
      return read();
    };
    const clean = draw(0);
    for (const {id, name} of WF.OVERLAYS) {
      design.grade.overlay = { ...WF.defaultOverlay(id), motion: 177 };
      const start = draw(0);
      if (same(clean, start) || !same(start, draw(600))) throw new Error(name + ' missing or discontinuous');
      design.speed = 0;
      if (!same(start, draw(233))) throw new Error(name + ' freeze moved');
      design.speed = 128;
      design.grade.overlay.amount = 0;
      if (!same(clean, draw(0))) throw new Error(name + ' zero mix changed grade');
      findings.overlayChecks++;
    }
  }

  // PNG export creates a fresh context. Compare decoded pixels with the
  // interactive renderer (readPixels uses the opposite vertical origin).
  const arena = WF.getLookById(329);
  const variation = WF.createDefaultDesign(arena);
  variation.seed = 0;
  const size = { width: canvas.width, height: canvas.height };
  const sceneForPng = { design: variation, loopSeconds: 20, fps, outputWidth: size.width, outputHeight: size.height };
  renderer.setScene(sceneForPng);
  renderer.render(187);
  const preview = read();
  const pngOutput = { ...size, fps, loopSeconds: 20, format: 'png', bitrate: 2000000 };
  const { blob, recipeJson, filename } = await WF.exportStillPng({ scene: sceneForPng, frameIndex: 787, output: pngOutput });
  const recipe = WF.parseRecipeV1(recipeJson);
  if (recipe.output.frameIndex !== 187 || !filename.endsWith('_f187.png')) throw new Error('PNG did not preserve the wrapped preview frame');
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'flipY', colorSpaceConversion: 'none' });
  const ctx = new OffscreenCanvas(size.width, size.height).getContext('2d');
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  findings.seededPngIdentical = same(preview,ctx.getImageData(0,0,size.width,size.height).data);
  const wreath = { ...sceneForPng, design: WF.createDefaultDesign(WF.getLookById(221)) };
  renderer.setScene(wreath);
  renderer.render(36);
  const lit = read();
  const photo = await WF.exportStillPng({ scene: wreath, frameIndex: 36, output: pngOutput });
  const still = await createImageBitmap(photo.blob, { imageOrientation: 'flipY', colorSpaceConversion: 'none' });
  ctx.drawImage(still, 0, 0);
  still.close();
  if (!same(lit, ctx.getImageData(0, 0, size.width, size.height).data) ||
      !photo.rightsReceiptText.includes('AI-assisted')) throw new Error('Material PNG or receipt mismatch');
  const frozen = await WF.exportStillPng({
    scene: { ...sceneForPng, design: { ...variation, speed: 0 } }, frameIndex: 187, output: pngOutput,
  });
  if (frozen.recipe.output.frameIndex !== undefined) throw new Error('Frozen PNG has a nonzero frame');
  const card = await WF.exportStillPng({ scene: wreath, frameIndex: 187, output: pngOutput, mode: 'test-card' });
  if (card.recipe.output.frameIndex !== undefined || card.filename.endsWith('_f187.png') ||
      card.rightsReceiptText.includes(' · frame 187') || card.rightsReceiptText.includes('AI-assisted')) throw new Error('Static test card has a frame clock');

  reportSmoke('Short loops and Look × Finish checks');
  // A seamless boundary can still hide a second copy of the same snow
  // or cloud pass. Ignore single-code-value display dither.
  for (const [id, loopSeconds] of [[74, 60], [82, 60], [110, 20]]) {
    const look = WF.getLookById(id), design = WF.createDefaultDesign(look);
    const metrics = WF.computeLoopMetrics(look, design.speed, loopSeconds, fps);
    if (metrics.winding < 2) continue;
    renderer.setScene({ design, loopSeconds, fps, outputWidth: 1920, outputHeight: 1080 });
    renderer.render(19); const first = read();
    renderer.render(19 + Math.round(metrics.totalFrames / metrics.winding));
    if (!read().some((v, i) => Math.abs(v - first[i]) > 3)) throw new Error('Repeated weather pass: ' + look.slug);
  }

  // The tide-pool light field encodes horizontal and vertical surface
  // slopes in green and blue. A blend between static and travelling
  // waves can cancel at the midpoint even when the loop seam is clean.
  {
    const design = WF.createDefaultDesign(WF.getLookById(83));
    const context = renderer.gl;
    for (const speed of [64, 128]) {
      design.speed = speed;
      renderer.setScene({ design, loopSeconds: 2, fps, outputWidth: 1920, outputHeight: 1080 });
      const energy = [];
      for (let frame = 0; frame < 60; frame += 5) {
        renderer.render(frame);
        const field = renderer.targets.get('light');
        const floating = renderer.supportsFloatFbo;
        const buffer = new (floating ? Float32Array : Uint8Array)(field.width * field.height * 4);
        context.bindFramebuffer(context.FRAMEBUFFER, field.fbo);
        context.readPixels(0, 0, field.width, field.height, context.RGBA, floating ? context.FLOAT : context.UNSIGNED_BYTE, buffer);
        context.bindFramebuffer(context.FRAMEBUFFER, null);
        const mid = floating ? 0.5 : 127.5;
        let sum = 0;
        for (let i = 0; i < buffer.length; i += 4) sum += (buffer[i + 1] - mid) ** 2 + (buffer[i + 2] - mid) ** 2;
        energy.push(sum);
      }
      if (!(Math.min(...energy) > 0.65 * Math.max(...energy))) throw new Error('Loss of ripple energy at speed ' + speed);
    }
  }

  // Both speeds snap to one winding on a two-second loop. These Looks
  // also model continuous travel. Editing speed must leave the paused
  // first frame alone, while producing different motion after it.
  function checkShortLoop(target, id) {
    const look = WF.getLookById(id);
    const design = WF.createDefaultDesign(look);
    const short = { design, loopSeconds: 2, fps, outputWidth: 1920, outputHeight: 1080 };
    target.setScene(short); target.render(0); const start = read(target);
    target.render(11); const normal = read(target);
    design.speed = 64;
    target.setScene(short); target.render(0);
    if (!same(start, read(target))) throw new Error('Short loop moved its anchor: ' + look.slug);
    target.render(11);
    if (same(normal, read(target))) throw new Error('Short loop ignored speed: ' + look.slug);
    if ([46, 288, 324].includes(id)) {
      // A full exchange of two parcels used to continue underneath
      // a nearly stationary ray texture. Compare the change across
      // the whole image, leaving two code values for display dither.
      const travel = pixels => {
        let sum = 0;
        for (let i = 0; i < start.length; i++) sum += Math.max(0, Math.abs(pixels[i] - start[i]) - 2);
        return sum;
      };
      design.speed = 1;
      target.setScene(short); target.render(11);
      if (!(travel(read(target)) < 0.35 * travel(normal))) throw new Error('Sky speed floor: ' + look.slug);
    }
    design.speed = 0;
    target.setScene(short); target.render(11);
    if (!same(start, read(target))) throw new Error('Paused loop moved its anchor: ' + look.slug);
  }
  for (const id of [
    12, 29, 33, 50, 71, 72, 74, 76, 82, 83, 91, 110, 118, 152, 153, 154, 155,
    199, 211, 213, 215, 221, 222, 223, 225, 238, 273, 292, 322, 327, 332, 333, 335,
  ]) checkShortLoop(renderer, id);
  for (const [id] of auroras) checkShortLoop(renderer, id);

  for (const look of WF.LOOKS) {
    const d = WF.createDefaultDesign(look), scene = { design: d, loopSeconds: 20, fps, outputWidth: 1920, outputHeight: 1080 };
    try {
      renderer.setScene(scene); renderer.render(0); const anchor = read();
      d.speed = 255; renderer.setScene(scene); renderer.render(0); if (!same(anchor, read())) findings.anchorFailures.push(look.slug);
      // Hold the grain pattern and frame time fixed. Both speeds may
      // share an integer winding. The shader must still move the image.
      d.speed = 128; renderer.setScene(scene); renderer.render(167);
      const normal = read();
      d.speed = 129; renderer.setScene(scene); renderer.render(167);
      if (same(normal, read())) {
        renderer.render(385); const second = read();
        d.speed = 128; renderer.setScene(scene); renderer.render(385);
        if (same(second, read())) throw new Error('No fine speed response: ' + look.slug);
      }
      findings.fineSpeedChecks++;
      for (const speed of [0, 64, 128, 255]) {
        d.speed = speed;
        renderer.setScene(scene);
        renderer.render(WF.computeTotalFrames(scene.loopSeconds, fps));
        if (!same(anchor, read())) findings.speedClosureFailures.push({ look: look.slug, speed });
        findings.speedClosureChecks++;
      }
      d.speed = 0; renderer.setScene(scene); renderer.render(0); const frozen = read(); renderer.render(17); if (!same(frozen, read())) findings.freezeFailures.push(look.slug);
      for (const finish of WF.FINISHES) {
        d.finishId = finish.id;
        d.finishParams = finish.params.map(p => p.defaultQuant);
        renderer.setScene(scene); renderer.render(0);
        findings.lookFinishChecks++;
        if (findings.lookFinishChecks % 320 === 0) reportSmoke('Look × Finish checks ' + findings.lookFinishChecks);
      }
    } catch (e) { findings.shaderFailures.push({ look: look.slug, error: e.message }); }
  }
  const d = WF.createDefaultDesign(WF.LOOKS[0]); d.grade.lyricRoom = 255; d.grade.lyricZone = 'whole'; d.grade.grain = 255; d.grade.cameraSafe = true;
  renderer.setScene({ design: d, loopSeconds: 20, fps, outputWidth: 1920, outputHeight: 1080 }); renderer.render(0); findings.contrast = renderer.measureContrast('whole');
  const nativeDesign = WF.createDefaultDesign(WF.LOOKS[0]); nativeDesign.speed = 0;
  const smallScene = { design: nativeDesign, loopSeconds: 20, fps, outputWidth: 64, outputHeight: 36 };
  renderer.resize(64, 36); renderer.setScene(smallScene); renderer.render(0); const native = read();
  renderer.resize(32, 18); renderer.setLoupe({ enabled: true, normX: 0.5, normY: 0.5 }); renderer.render(0); const crop = read();
  let cropDiff = 0;
  for (let y = 0; y < 18; y++) for (let x = 0; x < 32; x++) for (let c = 0; c < 4; c++) if (crop[(y * 32 + x) * 4 + c] !== native[((y + 9) * 64 + x + 16) * 4 + c]) cropDiff++;
  renderer.setSeamDifference(true); renderer.render(0); const difference=read(); findings.seamMax=Math.max(...difference.filter((_,i)=>i%4!==3)); renderer.setSeamDifference(false); renderer.render(0);
  findings.loupeDifferentComponents = cropDiff; findings.glError = renderer.gl.getError(); findings.gpu = renderer.gpuRenderer; findings.floatFbo = renderer.supportsFloatFbo;
  // The square loupe must crop the actual widescreen render. Daybreak
  // now uses a half-resolution fog field. The aurora uses a ray profile
  // with two 80-segment paths, seven index rows and one range row.
  for (const [id, width, height] of [[376, 80, 45], [296, 160, 168]]) {
    const look = WF.getLookById(id);
    renderer.setLoupe({ enabled: false, normX: 0.5, normY: 0.5 });
    renderer.resize(160, 90);
    renderer.setScene({ ...smallScene, design: WF.createDefaultDesign(look), outputWidth: 160, outputHeight: 90 });
    renderer.render(107);
    const skyline = read();
    const field = renderer.targets.get('light');
    if (field?.width !== width || field.height !== height) throw new Error(look.slug + ': light field allocation changed');
    renderer.resize(64, 64);
    renderer.setLoupe({ enabled: true, normX: 0.5, normY: 0.5 });
    renderer.render(107);
    const zoom = read();
    for (let y = 0; y < 64; y++) {
      const line = ((y + 13) * 160 + 48) * 4;
      if (!same(zoom.subarray(y * 256, (y + 1) * 256), skyline.subarray(line, line + 256))) {
        throw new Error(look.slug + ': lighting moved under the loupe');
      }
    }
  }
  renderer.resize(32, 18);
  // Recovery must recreate the light pass, spread targets and lyric pyramid,
  // even if the caller changes its copy while the context is lost.
  const glass = WF.createDefaultDesign(WF.getLookById(6));
  glass.finishId = 6;
  glass.finishParams = WF.getFinishById(6).params.map(p => p.defaultQuant);
  glass.grade.lyricRoom = 173;
  const glassScene = { ...smallScene, design: glass };
  renderer.setScene(glassScene);
  renderer.render(182);
  const lightFrame = read();
  const ext = renderer.gl.getExtension('WEBGL_lose_context');
  canvas.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 50), { once: true });
  ext.loseContext();
  glass.grade.lyricRoom = 0;
  await recovered;
  const lightIdentical = same(lightFrame, read());
  renderer.setScene(smallScene);
  renderer.render(0);
  const identical = same(crop, read());
  const materialScene = { ...smallScene, design: WF.createDefaultDesign(WF.getLookById(223)) };
  renderer.setScene(materialScene);
  renderer.render(26);
  const plate = renderer.material.texture;
  const print = read();
  renderer.setScene(materialScene);
  renderer.resize(32, 18);
  renderer.render(26);
  if (renderer.material.texture !== plate) throw new Error('Redundant material upload');
  const materialLoss = renderer.gl.getExtension('WEBGL_lose_context');
  const materialRecovery = new Promise(resolve => { restored = resolve; });
  canvas.addEventListener('webglcontextlost', () => setTimeout(() => materialLoss.restoreContext(), 50), { once: true });
  materialLoss.loseContext();
  await materialRecovery;
  const replacement = renderer.material.texture;
  const materialIdentical = replacement !== plate && same(print, read());
  renderer.setScene(smallScene);
  renderer.setScene(materialScene);
  if (!renderer.hasMaterial(223) || renderer.material.texture !== replacement) throw new Error('Revisited a warm material without reuse');
  const originalRead = renderer.options.readMaterial;
  renderer.options.readMaterial = () => { throw new Error('interrupted'); };
  let failed = false;
  try { renderer.setScene(wreath); } catch (error) { failed = error.message === 'interrupted'; }
  renderer.options.readMaterial = originalRead;
  renderer.render(26);
  if (!failed || renderer.material.texture !== replacement || !same(print, read())) {
    throw new Error('Failed material load corrupted the previous scene');
  }
  renderer.setScene(wreath);
  renderer.setScene({ ...smallScene, design: WF.createDefaultDesign(WF.getLookById(211)) });
  const second = renderer.material.texture;
  if (renderer.hasMaterial(223) || renderer.textures.size > 2 || renderer.gl.isTexture(replacement)) throw new Error('Unbounded WebGL material cache');
  renderer.gl.pixelStorei(renderer.gl.UNPACK_FLIP_Y_WEBGL, 1);
  renderer.gl.pixelStorei(renderer.gl.UNPACK_ROW_LENGTH, 4);
  renderer.setScene(materialScene);
  renderer.render(26);
  if (!same(print, read())) throw new Error('Reuploaded material changed pixels');
  const activeMaterial = renderer.material.texture;
  findings.recovery = { lost, identical, lightIdentical, materialIdentical };
  renderer.dispose();
  if (renderer.gl.isTexture(activeMaterial) || renderer.gl.isTexture(second)) throw new Error('Material retained after disposal');
  renderer.gl.getExtension('WEBGL_lose_context').loseContext();
  const fallbackCanvas = document.createElement('canvas'); fallbackCanvas.width = 32; fallbackCanvas.height = 18;
  const gl = fallbackCanvas.getContext('webgl2'), originalExtension = gl.getExtension.bind(gl);
  gl.getExtension = name => ['EXT_color_buffer_float', 'EXT_color_buffer_half_float'].includes(name) ? null : originalExtension(name);
  // A 6:2 light and a dim blue fill must survive refraction, then exposure.
  // Clipping either intermediate to 1.0 would lose the red/green difference.
  const hdrLamp = {
    ...WF.getLookById(6), id: 912, defaultFinishId: 0, defaultFinishParams: [],
    lightSource: 'vec3 renderLook(vec2 uv,vec2 fn){return wfPackRadiance(vec3(6,2,0.22));}',
    fragmentSource: 'vec3 renderLook(vec2 uv,vec2 fn){return wfUnpackRadiance(texture(u_lightField,fn).rgb)*0.25;}',
  };
  const fallback = new WF.WorshipFramesRenderer(fallbackCanvas, {
    lookup: { ...WF.DEFAULT_LOOKUP, looks: [...WF.LOOKS, hdrLamp] },
  });
  fallback.setScene(smallScene);
  fallback.render(0);
  const hdrDesign = WF.createDefaultDesign(hdrLamp);
  hdrDesign.grade.exposure = 43; // One stop below neutral.
  fallback.setScene({ ...smallScene, design: hdrDesign });
  fallback.render(0);
  const lamp = new Uint8Array(4);
  gl.readPixels(16, 9, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, lamp);
  glass.grade.lyricRoom = 198;
  reportSmoke('Fallback material playback');
  const materials = WF.LOOKS.filter(l => l.material);
  for (const [index, look] of materials.entries()) {
    if (index && index % 25 === 0) reportSmoke('Fallback checks ' + index);
    fallback.setScene({ ...smallScene, design: WF.createDefaultDesign(look) });
    fallback.render(120);
    const rgba = new Uint8Array(32 * 18 * 4);
    gl.readPixels(0, 0, 32, 18, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    if (!rgba.some((v,i) => i % 4 !== 3 && v > 64)) throw new Error(look.slug + ': missing RGBA8 material');
  }
  fallback.setScene(glassScene);
  fallback.render(182);
  const fallbackPixels = new Uint8Array(32 * 18 * 4);
  gl.readPixels(0, 0, 32, 18, gl.RGBA, gl.UNSIGNED_BYTE, fallbackPixels);
  // A moving, quantized light field can shimmer even when the
  // floating-point path stays still. Check the same scenes on both.
  reportSmoke('RGBA8 aurora contrast and motion');
  const fallbackAuroras = auroraContrast(fallback);
  fallback.resize(160, 90);
  for (const [id] of auroras) checkShortLoop(fallback, id);
  findings.fallback = {
    auroraContrast: fallbackAuroras,
    floatFbo: fallback.supportsFloatFbo, glError: gl.getError(), lampLevels: [...lamp.slice(0, 3)],
    visible: fallbackPixels.some((v, i) => i % 4 !== 3 && v > 35),
  };
  fallback.dispose(true);
  reportSmoke('File export and recovery');
  const ntsc = WF.RATIONAL_FPS_MAP['29.97'];
  const scene = { design: WF.createDefaultDesign(WF.LOOKS[0]), loopSeconds: 0.2, fps: ntsc, outputWidth: 320, outputHeight: 180 };
  const output = { width: 320, height: 180, fps: ntsc, loopSeconds: 0.2, bitrate: 2_000_000, format: 'mp4' };
  const atom = (bytes, type) => { for (let i = 4; i < bytes.length - 4; i++) if (String.fromCharCode(...bytes.slice(i, i + 4)) === type) return i - 4; throw new Error('Missing ' + type); };
  for (const mode of ['look', 'test-card']) {
    const exported = await WF.exportLoopMp4({ scene, output, mode });
    const bytes = new Uint8Array(await exported.blob.arrayBuffer()), view = new DataView(bytes.buffer), stts = atom(bytes, 'stts'), colr = atom(bytes, 'colr');
    findings.exports[mode] = { frames: exported.totalFrames, bytes: exported.byteLength, codec: exported.codec, path: exported.path, stts: [view.getUint32(stts + 12), view.getUint32(stts + 16), view.getUint32(stts + 20)], colr: [view.getUint16(colr + 12), view.getUint16(colr + 14), view.getUint16(colr + 16), view.getUint8(colr + 18)] };
  }
  // The main-thread path must carry the same screen profile as the worker.
  const screen = await WF.exportLoopMp4({ scene, output: { ...output, videoTransfer: 'srgb' } });
  const screenBytes = new Uint8Array(await screen.blob.arrayBuffer());
  const tag = atom(screenBytes, 'colr'), info = new DataView(screenBytes.buffer);
  if (info.getUint16(tag+12) !== 1 || info.getUint16(tag+14) !== 13 || info.getUint16(tag+16) !== 1 ||
      info.getUint8(tag+18) !== 0 || WF.parseRecipeV1(screen.recipeJson).output.videoTransfer !== 'srgb')
    throw new Error('Screen MP4 tags or recipe changed');
  const controller = new AbortController();
  try { await WF.exportLoopMp4({ scene, output, signal: controller.signal, onProgress: p => { if (p.frame === 2) controller.abort(); } }); findings.cancel = 'FAILED'; } catch (e) { findings.cancel = e.name; }
  const png = await WF.exportStillPng({ scene, output: { ...output, format: 'png' } });
  const pngView = new DataView(await png.blob.arrayBuffer()); findings.png = { width: pngView.getUint32(16), height: pngView.getUint32(20), bytes: png.byteLength }; findings.afterCancel = png.byteLength > 0;
  // Validate the actual browser presentation of the first frame too. Tags
  // alone would miss an accidental second conversion of the RGB samples.
  {
    const preview = document.createElement('video');
    const screenUrl = URL.createObjectURL(screen.blob);
    const poster = await createImageBitmap(png.blob);
    try {
      await new Promise((resolve, reject) => {
        preview.onloadeddata = () => { preview.currentTime = .008; };
        preview.onseeked = resolve;
        preview.onerror = () => reject(new Error('Could not decode the screen export'));
        preview.src = screenUrl;
      });
      const pixels = source => {
        // A decoder may have metadata before the first drawable frame. Use
        // separate blank surfaces so a missed draw cannot reuse the poster.
        const surface = document.createElement('canvas');
        surface.width = output.width; surface.height = output.height;
        const ctx = surface.getContext('2d', {willReadFrequently:true});
        ctx.drawImage(source, 0, 0);
        const data = ctx.getImageData(0, 0, output.width, output.height).data;
        if (data[3] !== 255 || !data.some((v,i) => i % 4 !== 3 && v > 100))
          throw new Error('Missing image data in ' + source.constructor.name);
        return data;
      };
      const rgba = pixels(poster), decoded = pixels(preview);
      let error = 0;
      for (let i = 0; i < rgba.length; i++) if (i % 4 !== 3) error += Math.abs(rgba[i] - decoded[i]);
      findings.screenMeanError = error / (output.width * output.height * 3);
      if (!(findings.screenMeanError < 7)) throw new Error('Screen MP4 differs from PNG by ' + findings.screenMeanError);
    } finally {
      poster.close();
      URL.revokeObjectURL(screenUrl);
    }
  }
  let closed = false, length = 0;
  const writable = { write: async command => { length = Math.max(length, command.position + command.data.byteLength); }, close: async () => { closed = true; }, abort: async () => {} };
  const wakeEvents = []; let wakeRequest = 0;
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: {
    async request() {
      const id = ++wakeRequest;
      wakeEvents.push(`acquire:${id}`);
      return { released: false, async release() { this.released = true; wakeEvents.push(`release:${id}`); } };
    },
  } });
  try {
    const streamed = await WF.exportLoopMp4({ scene, output, mode: 'test-card', writable,
      onProgress: ({ frame }) => {
        if (frame !== 1) return;
        document.dispatchEvent(new Event('visibilitychange'));
        document.dispatchEvent(new Event('visibilitychange'));
      },
    });
    findings.stream = { closed, bytes: length, blob: streamed.blob };
    findings.wakeEvents = wakeEvents;
  } finally {
    delete navigator.wakeLock;
    delete document.hidden;
  }
  const fileController=new AbortController();let lateStreamAborted=false,opened;
  const pendingOpen=new Promise(resolve=>{opened=resolve;});
  const fileHandle={createWritable:()=>{setTimeout(()=>fileController.abort(),0);return new Promise(resolve=>setTimeout(()=>resolve({abort:async()=>{lateStreamAborted=true;opened();}}),50));}};
  try{await WF.exportLoopMp4({scene,output,mode:'test-card',fileHandle,signal:fileController.signal});findings.fileOpenCancel={error:'FAILED'};}catch(e){findings.fileOpenCancel={error:e.name};}
  await pendingOpen;findings.fileOpenCancel.lateStreamAborted=lateStreamAborted;
  let aborted=false;
  try{await WF.exportLoopMp4({scene,output,mode:'test-card',writable:{write:async()=>{throw new Error('disk full');},close:async()=>{},abort:async()=>{aborted=true;}}});findings.writeFailure={error:'FAILED'};}catch(e){findings.writeFailure={error:e.message,aborted};}
  if(native1080){
    const output1080={...output,width:1920,height:1080,fps,bitrate:16_000_000};
    const scene1080={...scene,outputWidth:1920,outputHeight:1080,fps};
    findings.native1080={};
    for(const mode of ['look','test-card']){
      const start=performance.now(),mp4=await WF.exportLoopMp4({scene:scene1080,output:output1080,mode});
      const video=document.createElement('video'),url=URL.createObjectURL(mp4.blob);video.preload='auto';
      try{
        await new Promise((resolve,reject)=>{video.onloadeddata=resolve;video.onerror=()=>reject(new Error('Native1080 MP4 decode failed'));video.src=url;});
        findings.native1080[mode]={width:video.videoWidth,height:video.videoHeight,frames:mp4.totalFrames,bytes:mp4.byteLength,seconds:video.duration,elapsedSeconds:(performance.now()-start)/1000};
      }finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url);}
    }
  }
  return findings;
}

async function acceleratedChecks(workerUrl) {
  const width = 258, height = 6;
  for (const transfer of ['bt709', 'srgb']) for (const usePbo of [true, false]) {
    const canvas = new OffscreenCanvas(width, height);
    const gl = canvas.getContext('webgl2', { alpha: false, preserveDrawingBuffer: true });
    gl.disable(gl.DITHER);
    gl.clearColor(0.2, 0.42, 0.89, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(5, 0, 189, 3);
    gl.clearColor(0.92, 0.2, 0.51, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.SCISSOR_TEST);
    const rgba = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    const expected = WF.rgbaToI420(rgba, width, height, transfer, true);
    let reads = 0;
    const getBufferSubData = gl.getBufferSubData.bind(gl);
    gl.getBufferSubData = (...args) => { reads++; getBufferSubData(...args); };
    if (!usePbo) gl.createBuffer = () => null;
    const capture = new WF.I420Readback(gl, width, height, transfer);
    try {
      const slots = [capture.submit(), capture.submit()];
      if (slots[0] === slots[1]) throw new Error('I420 capture reused a busy slot');
      for (const slot of slots) {
        const frame = await capture.frame(slot, { timestamp: 0, duration: 33367 });
        try {
          const actual = new Uint8Array(frame.allocationSize());
          await frame.copyTo(actual);
          if (actual.length !== expected.length || actual.some((byte, i) => byte !== expected[i]))
            throw new Error('GPU I420 planes differ from the CPU reference');
          for (const key of ['primaries', 'transfer', 'matrix', 'fullRange']) {
            if (frame.colorSpace[key] !== WF.videoColorSpace(transfer)[key]) throw new Error('Wrong I420 color metadata: ' + key);
          }
        } finally { frame.close(); }
      }
      if (reads !== (usePbo ? 2 : 0)) throw new Error('Unexpected PBO reads: ' + reads);
    } finally {
      capture.dispose();
      gl.getExtension('WEBGL_lose_context').loseContext();
    }
  }

  const fps = WF.RATIONAL_FPS_MAP['29.97'];
  // The host uses public.ts without a material registry. Keep a procedural
  // control for its canvas fallback as individual Looks acquire textures.
  const procedural = WF.LOOKS.find(look => !look.material);
  if (!procedural) throw new Error('Accelerated fallback needs a procedural test scene');
  const scene = { design: WF.createDefaultDesign(procedural), loopSeconds: 0.1, fps, outputWidth: 320, outputHeight: 180 };
  const output = { width: 320, height: 180, fps, loopSeconds: 0.1, bitrate: 2_000_000, format: 'mp4' };
  let workerCompleted = false;
  const workerEvents = [];
  const createWorker = () => {
    const worker = new Worker(workerUrl);
    worker.addEventListener('message', ({ data }) => {
      workerCompleted ||= data.type === 'done';
      workerEvents.push(data.type === 'ready' ? { type: data.type, supported: data.supported } : data.type);
    });
    worker.addEventListener('error', ({ message }) => workerEvents.push(message));
    return worker;
  };
  async function checkWorker(videoTransfer) {
    workerCompleted = false;
    let completed = false;
    const workerScene = videoTransfer === 'srgb' ? { ...scene, design: WF.createDefaultDesign(WF.getLookById(221)) } : scene;
    const result = await WF.exportMp4WithWorker({ scene: workerScene, output: { ...output, videoTransfer }, onProgress: p => { completed ||= p.frame === 3; } }, createWorker);
    if (videoTransfer === 'srgb' && !result.rightsReceiptText.includes('AI-assisted')) throw new Error('Worker skipped material');
    const bytes = new Uint8Array(await result.blob.arrayBuffer());
    const atom = type => {
      for (let i = 4; i < bytes.length - 4; i++)
        if (String.fromCharCode(...bytes.slice(i, i + 4)) === type) return i - 4;
      throw new Error('Missing ' + type);
    };
    const view = new DataView(bytes.buffer);
    const stts = atom('stts'), colr = atom('colr');
    if (result.recipe.output.videoTransfer !== videoTransfer || !workerCompleted || !completed || result.totalFrames !== 3 || result.shareCode !== result.recipe.shareCode ||
        !result.recipeJson.includes(result.shareCode) || !result.rightsReceiptText.includes('WORSHIP FRAMES RIGHTS RECEIPT'))
      throw new Error('Worker MP4 result or sidecars are incomplete ' + JSON.stringify({
        workerEvents, completed, frames: result.totalFrames, shareCode: result.shareCode,
        recipeCode: result.recipe.shareCode, jsonCode: result.recipeJson.includes(result.shareCode),
        receipt: result.rightsReceiptText.includes('WORSHIP FRAMES RIGHTS RECEIPT'),
      }));
    if (view.getUint32(stts + 12) !== 1 || view.getUint32(stts + 16) !== 3 || view.getUint32(stts + 20) !== 1001 ||
        view.getUint16(colr + 12) !== 1 || view.getUint16(colr + 14) !== (videoTransfer === 'srgb' ? 13 : 1) || view.getUint16(colr + 16) !== 1 || view.getUint8(colr + 18) !== 0)
      throw new Error('Worker MP4 timing or video color metadata changed');
  }
  try {
    await checkWorker();
    await checkWorker('bt709');
    await checkWorker('srgb');
  } finally { URL.revokeObjectURL(workerUrl); }

  // A caller-owned source must still get a tagged file if the GPU staging
  // texture cannot be allocated. CPU capture must preserve the same curve.
  const custom = new OffscreenCanvas(output.width, output.height);
  const gl = custom.getContext('webgl2', { preserveDrawingBuffer: true });
  const source = { canvas: custom, gl, contextLost: false, render(k) {
    gl.clearColor(.3, .25 + k / 10, .78, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  } };
  try {
    const trial = await WF.probeH264({...output, videoTransfer:'srgb'}, source);
    if (!trial.ok) throw new Error(trial.reason);
    for (const cpu of [false, true]) {
      if (cpu) gl.createTexture = () => null;
      const blob = await WF.exportRenderedMp4(source, {fps, totalFrames:3, config:trial.config, videoTransfer:'srgb'});
      const view = new DataView(await blob.arrayBuffer());
      let colr = 0;
      for (let i = 4; i < view.byteLength - 15; i++) if (view.getUint32(i) === 0x636f6c72) { colr = i; break; }
      if (!colr || view.getUint16(colr+10) !== 13) throw new Error('Caller-owned export lost its sRGB profile');
    }
  } finally { gl.getExtension('WEBGL_lose_context').loseContext(); }

  // Simulate a browser that supports canvas-backed frames but rejects I420.
  const nativeFrame = globalThis.VideoFrame;
  let rejectedI420 = false;
  globalThis.VideoFrame = class extends nativeFrame {
    constructor(source, options) {
      if (options?.format === 'I420') {
        rejectedI420 = true;
        throw new TypeError('Buffer-backed I420 unavailable');
      }
      super(source, options);
    }
  };
  try {
    const result = await WF.exportFastMp4({ scene, output });
    if (!rejectedI420 || result.totalFrames !== 3 || !result.blob?.size) throw new Error('Canvas MP4 fallback did not complete');
    for (const videoTransfer of ['bt709','srgb']) {
      let message = '';
      try { await WF.exportFastMp4({scene, output:{...output,videoTransfer}}); }
      catch (error) { message = error.message; }
      if (!message.includes('selected MP4 color')) throw new Error('Canvas fallback silently replaced ' + videoTransfer + ': ' + message);
    }
  } finally { globalThis.VideoFrame = nativeFrame; }
}
