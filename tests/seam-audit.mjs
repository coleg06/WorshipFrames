// SPDX-License-Identifier: Apache-2.0
// Run: node tests/seam-audit.mjs [--shard <index>/<total>] [--serial].
// CHROME_BIN may override google-chrome.
// Bundles CURRENT source in memory; no dist dependency, server, or disk fixtures.
// JSON and Markdown go to stdout; progress goes to stderr. Any failed gate exits 1.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { build, stop as stopBuildService } from 'esbuild';

function parseShard(value = '1/1') {
  const match = /^([1-9]\d*)\/([1-9]\d*)$/.exec(value);
  const index = Number(match?.[1]), total = Number(match?.[2]);
  if (!Number.isSafeInteger(index) || !Number.isSafeInteger(total) || index > total) {
    throw new Error('Invalid audit shard. Use --shard <index>/<total> (1-based).');
  }
  return { index, total };
}

// A full catalog contains tens of megabytes of JPEG strings. Each worker
// would copy all of them through the build service, Node, CDP and Chrome.
// Keep every manifest and shader, but only embed pixels used by this shard.
// A normal full run still exercises the package's complete embedded entry.
async function auditEntry(root, shard, onlyLooks) {
  if (shard.total === 1 && !onlyLooks) return { entryPoints: ['src/index.ts'] };
  const { outputFiles: [catalog] } = await build({
    absWorkingDir: root, entryPoints: ['src/looks/index.ts'], bundle: true,
    format: 'esm', write: false, platform: 'browser',
  });
  const { LOOKS } = await import('data:text/javascript;base64,' + Buffer.from(catalog.contents).toString('base64'));
  const keys = new Set(LOOKS
    .filter((look, index) => index % shard.total === shard.index - 1 && (!onlyLooks || onlyLooks.includes(look.id)))
    .map(look => look.material).filter(Boolean));
  const lines = ["import { registerMaterial } from './src/materials/index.js';"];
  for (const key of keys) {
    if (!/^[a-z][a-z0-9_]*$/.test(key)) throw new Error('Unexpected material name: ' + key);
    const symbol = key.toUpperCase();
    lines.push(`import { ${symbol} } from './src/materials/${key}.js';`,
      `registerMaterial('${key}', ${symbol});`);
  }
  lines.push("export * from './src/public.js';");
  return { stdin: { contents: lines.join('\n'), resolveDir: root, loader: 'ts' } };
}

async function runBrowserAudit(shard) {
const root = fileURLToPath(new URL('../', import.meta.url));
const onlyLooks = process.env.WF_AUDIT_LOOKS?.split(',').map(Number) ?? null;
const entry = await auditEntry(root, shard, onlyLooks);
const bundle = await build({ absWorkingDir: root, ...entry, bundle: true,
  format: 'iife', globalName: 'WF', write: false, platform: 'browser' });
// The in-memory outputs are independent of the build service. Release
// its parsed artwork before starting a browser in each audit worker.
await stopBuildService();
const chrome = spawn(process.env.CHROME_BIN ?? 'google-chrome', [
  '--headless', '--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader', '--remote-debugging-pipe', '--disable-background-timer-throttling',
], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
chrome.stderr.resume();
let pageLoadResolve;
const pageLoaded = new Promise(resolve => { pageLoadResolve = resolve; });
let buffer = '', nextId = 0;
const pending = new Map();
const rejectPending = error => { for (const request of pending.values()) request.reject(error); pending.clear(); };
chrome.on('error', rejectPending);
chrome.on('exit', (code, signal) => rejectPending(new Error(`Chrome exited (${code ?? signal})`)));
chrome.stdio[4].on('data', chunk => {
  buffer += chunk;
  let end;
  while ((end = buffer.indexOf('\0')) >= 0) {
    const raw = buffer.slice(0, end); buffer = buffer.slice(end + 1);
    if (!raw) continue;
    const message = JSON.parse(raw);
    if (message.method === 'Page.loadEventFired') pageLoadResolve();
    const request = pending.get(message.id);
    if (request) { pending.delete(message.id); message.error ? request.reject(new Error(JSON.stringify(message.error))) : request.resolve(message.result); }
    if (message.method === 'Runtime.consoleAPICalled') {
      const line = message.params.args.map(arg => arg.value ?? arg.description ?? '').join(' ');
      console.error(line);
    }
  }
});
function cdp(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
  });
}
const timeout = Number(process.env.WF_AUDIT_TIMEOUT_MS ?? 5_400_000);
if (!Number.isFinite(timeout) || timeout < 1) { chrome.kill(); throw new Error('Invalid WF_AUDIT_TIMEOUT_MS'); }
const deadline = setTimeout(() => {
  rejectPending(new Error(`Audit timed out after ${timeout}ms`)); chrome.kill('SIGTERM');
}, timeout);
try {
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  await cdp('Page.enable', {}, sessionId);
  await cdp('Page.navigate', { url: 'file:///dev/null' }, sessionId);
  await pageLoaded;
  await cdp('Runtime.enable', {}, sessionId);
  const options = {
    shard,
    onlyLooks,
    mp4Only: process.env.WF_AUDIT_MP4_ONLY === '1',
    skipMp4: process.env.WF_AUDIT_SKIP_MP4 === '1',
  };
  const expression = bundle.outputFiles[0].text + `;(${audit.toString()})(${JSON.stringify(options)})`;
  const response = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
  if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
  const report = response.result.value;
  report.sourceBundleSha256 = createHash('sha256').update(bundle.outputFiles[0].text).digest('hex');
  printReport(report);
} catch (error) {
  console.error(error.stack ?? error); process.exitCode = 1;
} finally {
  clearTimeout(deadline);
  if (!chrome.killed && chrome.exitCode === null) await Promise.race([
    cdp('Browser.close').catch(() => {}), new Promise(resolve => setTimeout(resolve, 1000)),
  ]);
  if (!chrome.killed && chrome.exitCode === null) chrome.kill('SIGTERM');
}

}

// Separate raw and decoded checks use independent GPU contexts and identical
// source bundles. Memory-limited hosts can run one browser at a time.
// Both modes require matching coverage before combining evidence.
async function runPairedAudit(shard, serial) {
  const children = [];
  const stop = () => { for (const child of children) child.kill('SIGTERM'); };
  process.once('SIGTERM', stop); process.once('SIGINT', stop);
  const run = mode => new Promise((resolve,reject) => {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url),
      '--audit-worker', '--shard', `${shard.index}/${shard.total}`], {
      env:{...process.env,WF_AUDIT_SKIP_MP4:mode==='raw'?'1':'0',WF_AUDIT_MP4_ONLY:mode==='mp4'?'1':'0'},
      stdio:['ignore','pipe','pipe'],
    }); children.push(child);
    let output='';
    child.stdout.on('data',chunk => { output+=chunk; });
    child.stderr.on('data',chunk => { process.stderr.write(chunk); });
    child.once('error',reject);
    child.once('close',code => {
      try {
        const end=output.indexOf('\n| Look');
        if(end<0)throw new Error(`${mode} audit worker did not return a report (exit ${code})`);
        const report=JSON.parse(output.slice(0,end));
        if(code !== (report.pass ? 0 : 1))throw new Error(`${mode} audit worker failed (exit ${code})`);
        resolve(report);
      } catch(error) { reject(error); }
    });
  });
  try {
    const [raw,decoded] = serial
      ? [await run('raw'), await run('mp4')]
      : await Promise.all([run('raw'), run('mp4')]);
    const expectedLooks = Math.ceil((raw.lookCount - shard.index + 1) / shard.total);
    if (raw.sourceBundleSha256 !== decoded.sourceBundleSha256 || raw.lookCount !== decoded.lookCount ||
        raw.finishCount !== decoded.finishCount || expectedLooks < 1 ||
        raw.looks.length !== expectedLooks || decoded.looks.length !== expectedLooks)
      throw new Error('Audit workers disagree on source bundle or catalog coverage');
    for(const row of raw.looks) {
      const other=decoded.looks.find(l=>l.id===row.id && l.slug===row.slug);
      if(!other || !other.mp4)throw new Error(`Missing decoded MP4 evidence for ${row.slug}`);
      row.mp4=other.mp4; row.failures.push(...other.failures);
    }
    raw.globalFailures=[...new Set([...raw.globalFailures,...decoded.globalFailures])];
    raw.diagnosticSubset=false;
    raw.execution=(serial ? 'serial' : 'parallel') + ' raw-frame and decoded-MP4 workers, matching source SHA-256';
    raw.failureCount=raw.globalFailures.length+raw.looks.reduce((n,row)=>n+row.failures.length,0);
    raw.pass=raw.failureCount===0;
    printReport(raw);
  } catch(error) { console.error(error.stack ?? error); process.exitCode=1; }
  finally { stop(); process.removeListener('SIGTERM',stop); process.removeListener('SIGINT',stop); }
}

function printReport(report) {
  if (process.env.WF_AUDIT_VERBOSE !== '1') for (const row of report.looks) {
    // Keep the standard report concise without losing any failing cases. Set
    // WF_AUDIT_VERBOSE=1 to print every sampled value measurement as well.
    const cases = row.valueCases;
    row.valueSamples ??= cases.length;
    row.valueCases = [...new Set([
      cases.reduce((a,b) => !a || b.contrastRatio < a.contrastRatio ? b : a,null),
      cases.reduce((a,b) => !a || b.meanLuma > a.meanLuma ? b : a,null),
      cases.reduce((a,b) => !a || b.darkPercent < a.darkPercent ? b : a,null),
    ].filter(Boolean))];
  }
  console.log(JSON.stringify(report, null, 2));
  console.log('\n| Look | Seam 0.5× / 1× / 4× | Accel 1× | Contrast ≥4.5 | Mean luma ≤0.22 | Dark % | MP4 | Result |');
  console.log('|---|---:|---:|---:|---:|---:|---|---|');
  const num = (value, places = 3) => Number.isFinite(value) ? value.toFixed(places) : '—';
  for (const row of report.looks) console.log(`| ${row.slug} | ${[64,128,255].map(speed => num(row.motion.find(m => m.speed === speed)?.seamRatio)).join(' / ')} | ${num(row.motion.find(m => m.speed === 128)?.accelRatio)} | ${num(row.contrastRatio,2)} | ${num(row.meanLuma,4)} | ${num(row.darkPercent,1)}% | ${row.mp4?.pass === true ? 'PASS' : row.mp4?.pass === false ? 'FAIL' : 'not selected'} | ${row.failures.length ? 'FAIL' : 'PASS'} |`);
  console.log(`\n${report.pass ? 'PASS' : 'FAIL'}: ${report.looks.length} Looks, ${report.failureCount} failed gates. Dark/contrast/luma are worst sampled default-or-Silver aspect/phase values; inspect JSON for the exact failing cases.`);
  if (!report.pass) process.exitCode = 1;
}

const { values } = parseArgs({ options: {
  shard: { type: 'string' },
  serial: { type: 'boolean' },
  'audit-worker': { type: 'boolean' },
} });
const shard = parseShard(values.shard);
if (values['audit-worker'] || process.env.WF_AUDIT_LOOKS || process.env.WF_AUDIT_MP4_ONLY === '1' || process.env.WF_AUDIT_SKIP_MP4 === '1') {
  await runBrowserAudit(shard);
} else {
  await runPairedAudit(shard, values.serial);
}

async function audit({ shard, onlyLooks, mp4Only, skipMp4 }) {
  const fps = WF.RATIONAL_FPS_MAP['30'], n = 60, seconds = 2;
  const thresholds = { seamMin: 0.5, seamMax: 1.6, accelMax: 2,
    deltaFloor: 1e-4, darkMinPercent: 0, meanLumaMax: 0.22, contrastMin: 4.5,
    luminanceSwing: 0.1, maxSwingsPerSecond: 3 };
  const report = { pass: false, lookCount: WF.LOOKS.length, finishCount: WF.FINISHES.length,
    ...(shard.total > 1 && { shard }),
    diagnosticSubset: !!onlyLooks || mp4Only || skipMp4,
    thresholds, sampling: { fps: 30, frames: n, seconds, motionSize: [160,90],
      aspectSizes: [[160,90],[480,90],[90,160]], valuePhases: [0,15,30,45,59],
      speeds: [64,128,255], mp4Size: [640,360], mp4Frames: n },
    notes: [
      'RGB differences are normalized sRGB, excluding alpha. Interior steps exclude the wrap; acceleration is the mean absolute signed second difference.',
      'Contrast uses linear Rec.709 luminance at the 95th percentile inside the default lyric zone, consistent with renderer.measureContrast but without its 8-bit probe quantization.',
      'Value gates use default grade/finish with default and Silver palettes at five phases for each aspect. Intermediate floating render targets are read before clamping can hide NaN/negative values.',
      'Photosensitivity is a conservative circular rolling-one-second global mean-luminance swing screen, not complete WCAG 2.3.1 certification (localized/red flashes require a separate spatial assessment).',
      'Decoded MP4 verification proves the measured sample set and timing, not a mathematical guarantee for every parameter, device, seed or codec.',
      'Speed 255 is the engine\'s exact 4× maximum.',
    ], looks: [], globalFailures: [] };
  if (!WF.LOOKS.length) report.globalFailures.push('LOOKS is empty');
  const selectedLooks = WF.LOOKS.filter((look, index) => index % shard.total === shard.index - 1 &&
    (!onlyLooks || onlyLooks.includes(look.id)));
  if (shard.index > WF.LOOKS.length) report.globalFailures.push('Audit shard has no Looks');
  const silver = WF.PALETTES.find(p => p.slug === 'silver');
  if (!silver) report.globalFailures.push('Required Silver palette is missing');
  const families = ['haze','current','pane','material','form'];
  const representatives = new Set(WF.LOOKS.map(l => l.id));
  for (const family of families) {
    const look = WF.LOOKS.find(l => l.family === family);
    if (look) representatives.add(look.id); else report.globalFailures.push(`No MP4 representative in ${family}`);
  }
  const canvas = document.createElement('canvas'); canvas.width = 160; canvas.height = 90;
  const renderer = new WF.WorshipFramesRenderer(canvas, { preserveDrawingBuffer: true });
  const gl = renderer.gl;
  report.gpu = renderer.gpuRenderer; report.floatFbo = renderer.supportsFloatFbo;
  if (!renderer.supportsFloatFbo) report.globalFailures.push('Float FBO unavailable: cannot prove absence of NaN/negative pre-clamp pixels');
  const linear = Float64Array.from({ length: 256 }, (_, i) => WF.srgbToLinear(i/255));
  let rawLookTarget, rawLightTarget;
  const read = () => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const bytes = new Uint8Array(canvas.width * canvas.height * 4);
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    return bytes;
  };
  const scene = (design, width = canvas.width, height = canvas.height) => ({ design, loopSeconds: seconds, fps, outputWidth: width, outputHeight: height });
  function errors(row, label) {
    for (let i = 0; i < 32; i++) {
      const error = gl.getError(); if (error === gl.NO_ERROR) return;
      row.failures.push({ check: 'webgl', case: label, error });
    }
  }
  function intermediates(row, label) {
    if (!renderer.supportsFloatFbo) return;
    // TypeScript private fields are ordinary runtime properties. Deliberately
    // inspect the engine's REAL linear Look/Finish/bloom attachments, not RGBA8
    // readback, which would silently clamp negative and non-finite values.
    if (!(renderer.targets instanceof Map)) throw new Error('Renderer target layout changed; update the float audit');
    // lookFragment clamps renderLook() before the normal Look attachment. Draw
    // the same source and engine uniforms into a separate unclamped RGBA16F
    // target as well, so that wrapper cannot hide invalid shader return values.
    // This diagnostic pass never replaces the real renderer's output/program.
    function rawPass(pass, source, reference, target, light) {
      const { width, height } = reference;
      if (!target || target.width !== width || target.height !== height) {
        if (target) renderer.deleteTarget(target);
        target = renderer.allocateTarget(width, height, true);
        if (!target) throw new Error(`Cannot allocate raw ${pass} float probe`);
      }
      const key = `audit-raw-${pass}:${renderer.look.id}`;
      renderer.program(key, WF.FRAGMENT_PREAMBLE + WF.GLSL_STDLIB + source +
        '\nvoid main(){outColor=vec4(renderLook(aspectUv(v_fragNorm),v_fragNorm),1); }');
      renderer.draw(key, target, undefined, light ? p => renderer.bindTexture(p, 'u_lightField', light, 0) : undefined);
      return target;
    }
    const probes = [];
    const light = renderer.targets.get('light');
    if (renderer.look.lightSource) {
      if (!light) throw new Error('Missing Look lighting pass');
      rawLightTarget = rawPass('light', renderer.look.lightSource, light, rawLightTarget);
      probes.push(['raw-light', rawLightTarget]);
    }
    rawLookTarget = rawPass('look', renderer.look.fragmentSource, canvas, rawLookTarget, light);
    probes.push(['raw-renderLook', rawLookTarget]);
    for (const [key, target] of [...probes, ...renderer.targets]) {
      if (['out','probe','previous','difference'].includes(key)) continue;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      const values = new Float32Array(target.width * target.height * 4);
      gl.readPixels(0,0,target.width,target.height,gl.RGBA,gl.FLOAT,values);
      let nonFinite = 0, negative = 0;
      for (let i = 0; i < values.length; i++) if (i % 4 !== 3) {
        if (!Number.isFinite(values[i])) nonFinite++;
        else if (values[i] < 0) negative++;
      }
      row.floatSamples += target.width * target.height;
      if (nonFinite || negative) row.failures.push({ check: 'float-values', case: label, target: key, nonFinite, negative });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function values(bytes, width, height, zone = 'whole') {
    let sum = 0, dark = 0, peak = 0;
    const zoneLumas = [];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4, r = linear[bytes[i]], g = linear[bytes[i+1]], b = linear[bytes[i+2]];
      const luma = 0.2126*r + 0.7152*g + 0.0722*b;
      sum += luma; peak = Math.max(peak,luma);
      if (WF.linearRgbToOklab([r,g,b])[0] < 0.25) dark++;
      const normY = (y+0.5)/height;
      if (zone === 'whole' || (zone === 'center' ? Math.abs(normY-0.5) <= 0.29 : Math.abs(normY-0.19) <= 0.17)) zoneLumas.push(luma);
    }
    zoneLumas.sort((a,b) => a-b);
    const p95 = zoneLumas[Math.max(0,Math.ceil(zoneLumas.length*0.95)-1)];
    return { meanLuma: sum/(width*height), darkPercent: 100*dark/(width*height),
      contrastRatio: 1.05/(p95+0.05), p95Luma: p95, peakLuma: peak };
  }
  function meanLuma(bytes) {
    let sum = 0;
    for (let i = 0; i < bytes.length; i += 4) sum += 0.2126*linear[bytes[i]]+0.7152*linear[bytes[i+1]]+0.0722*linear[bytes[i+2]];
    return sum/(bytes.length/4);
  }
  function diff(a,b) {
    let sum = 0;
    for (let i = 0; i < a.length; i += 4) {
      sum += Math.abs(a[i]-b[i]) + Math.abs(a[i+1]-b[i+1]) + Math.abs(a[i+2]-b[i+2]);
    }
    return sum/(a.length/4*3*255);
  }
  function acceleration(a,b,c) {
    let sum = 0;
    for (let i = 0; i < a.length; i += 4) {
      sum += Math.abs(c[i]-2*b[i]+a[i]) + Math.abs(c[i+1]-2*b[i+1]+a[i+1]) + Math.abs(c[i+2]-2*b[i+2]+a[i+2]);
    }
    return sum/(a.length/4*3*255);
  }
  const median = numbers => { const sorted = [...numbers].sort((a,b) => a-b), i = Math.floor(sorted.length/2); return sorted.length%2 ? sorted[i] : (sorted[i-1]+sorted[i])/2; };
  const adjacentSteps = frames => frames.slice(1).map((frame,k) => diff(frames[k],frame));
  function motion(frames, steps = adjacentSteps(frames)) {
    const accels = [];
    for (let k = 1; k < frames.length-1; k++) accels.push(acceleration(frames[k-1],frames[k],frames[k+1]));
    const seamDelta = diff(frames.at(-1),frames[0]), medianStepDelta = median(steps), medianAccel = median(accels);
    const accelBefore = acceleration(frames.at(-2),frames.at(-1),frames[0]);
    const accelSeam = acceleration(frames.at(-1),frames[0],frames[1]);
    return { seamDelta, medianStepDelta, seamRatio: seamDelta/Math.max(medianStepDelta,thresholds.deltaFloor),
      accelSeam, accelBefore, medianAccel, accelRatio: Math.max(accelBefore,accelSeam)/Math.max(medianAccel,thresholds.deltaFloor) };
  }
  function captureMotion(row, design, label, inspectFrame, reusable) {
    renderer.setScene(scene(design));
    const probe = k => {
      renderer.render(k);
      const bytes = read();
      intermediates(row,`${label}:${k}`);
      return bytes;
    };
    // After changing scene, independently probe the first frame before sharing
    // the intermediate frames of an otherwise identical, passing sweep.
    const failuresBefore = row.failures.length;
    const first = probe(0);
    if (reusable && (row.failures.length !== failuresBefore ||
        !first.every((v,i) => v === reusable.frames[0][i]))) reusable = undefined;
    const frames = [first];
    inspectFrame(first,0);
    for (let k = 1; k < n; k++) {
      const bytes = reusable?.frames[k] ?? probe(k);
      frames.push(bytes);
      inspectFrame(bytes,k);
    }
    renderer.render(n);
    const periodicExact = read().every((v,i) => v === first[i]);
    return { frames, metrics: { ...(reusable?.metrics ?? motion(frames)), periodicExact } };
  }
  function motionFailures(row, result, label) {
    if (!Number.isFinite(result.seamRatio) || result.seamRatio < thresholds.seamMin || result.seamRatio > thresholds.seamMax)
      row.failures.push({ check: 'seam-velocity', case: label, ...result });
    if (!Number.isFinite(result.accelRatio) || result.accelRatio > thresholds.accelMax)
      row.failures.push({ check: 'seam-acceleration', case: label, ...result });
  }
  function swings(lumas) {
    // Hysteresis tracks cumulative rising/falling excursions, catching gradual
    // flashes missed by testing adjacent-frame differences alone. Repeat the
    // loop to include excursions spanning its cut and rolling window wrap.
    let direction = 0, low = lumas[0], high = lumas[0];
    const events = [], epsilon = thresholds.luminanceSwing;
    for (let i = 1; i < lumas.length*4; i++) {
      const value = lumas[i%lumas.length];
      if (direction >= 0) {
        high = Math.max(high,value);
        if (high-value > epsilon) { events.push(i); direction = -1; low = value; }
      }
      if (direction <= 0) {
        low = Math.min(low,value);
        if (value-low > epsilon) { events.push(i); direction = 1; high = value; }
      }
    }
    let max = 0;
    for (let start = lumas.length; start < lumas.length*3; start++)
      max = Math.max(max,events.filter(i => i >= start && i < start+30).length);
    return { maxSwingsPerSecond: max, minMeanLuma: Math.min(...lumas), maxMeanLuma: Math.max(...lumas), pass: max <= thresholds.maxSwingsPerSecond };
  }
  // In-memory adversarial controls ensure the numerical gates cannot quietly
  // turn a frozen boundary, cut, velocity reversal or 4 Hz flash into a pass.
  const smooth = Array.from({length:n},(_,k) => {
    const frame = new Uint8Array(16*4);
    for (let p = 0; p < 16; p++) {
      for (let c = 0; c < 3; c++) frame[p*4+c] = Math.round(128+50*Math.sin(2*Math.PI*(k/n+p/16+c/3)));
      frame[p*4+3] = 255;
    }
    return frame;
  });
  const cut = smooth.slice(); cut[n-1] = new Uint8Array(smooth[0].length);
  const stalled = smooth.slice(); stalled[n-1] = smooth[0];
  const reversal = Array.from({length:n},(_,k) => new Uint8Array([40+5*Math.abs(k-n/2),0,0,255]));
  const smoothResult = motion(smooth), cutResult = motion(cut), stalledResult = motion(stalled), reversalResult = motion(reversal);
  report.selfTests = {
    smoothPass: smoothResult.seamRatio >= thresholds.seamMin && smoothResult.seamRatio <= thresholds.seamMax && smoothResult.accelRatio <= thresholds.accelMax,
    cutRejected: cutResult.seamRatio > thresholds.seamMax,
    frozenBoundaryRejected: stalledResult.seamRatio < thresholds.seamMin,
    reversalRejected: reversalResult.accelRatio > thresholds.accelMax,
    flashRejected: !swings(Array.from({length:n},(_,k) => 0.3+0.2*Math.sin(2*Math.PI*8*k/n))).pass,
    quietPass: swings(Array.from({length:n},(_,k) => 0.05+0.01*Math.sin(2*Math.PI*k/n))).pass,
  };
  for (const [check,pass] of Object.entries(report.selfTests)) if (!pass) report.globalFailures.push(`Audit self-test failed: ${check}`);
  try {
    for (const look of selectedLooks) {
      console.log(`[seam-audit] ${look.id}: ${look.slug}`);
      const row = { id: look.id, slug: look.slug, family: look.family, failures: [], valueCases: [], motion: [],
        floatSamples: 0, freeze: null, photosensitivity: null, mp4: null, contrastRatio: null, meanLuma: null, darkPercent: null };
      report.looks.push(row);
      const guard = async (label, fn) => { try { await fn(); } catch (error) { row.failures.push({ check: label, error: error.message }); console.log(`[seam-audit] ${label}: ${error.message}`); } finally { errors(row,label); } };
      if (!mp4Only) {
      // Cover every current Finish with every Look, including future additions.
      for (const finish of WF.FINISHES) await guard(`compile-finish:${finish.slug}`, () => {
        renderer.resize(160,90);
        const design = WF.createDefaultDesign(look); design.finishId = finish.id;
        design.finishParams = finish.params.map(p => p.defaultQuant);
        renderer.setScene(scene(design)); renderer.render(0); intermediates(row,`finish:${finish.slug}`);
      });
      for (const [width,height] of report.sampling.aspectSizes) for (const palette of [null,silver]) {
        if (palette === undefined) continue;
        await guard(`values:${width}x${height}:${palette?.slug ?? 'default'}`, () => {
          renderer.resize(width,height);
          const design = WF.createDefaultDesign(look); if (palette) design.paletteId = palette.id;
          renderer.setScene(scene(design));
          for (const k of report.sampling.valuePhases) {
            const label = `${width}x${height}:${palette?.slug ?? 'default'}:${k}`;
            renderer.render(k); intermediates(row,label);
            const measured = values(read(),width,height,design.grade.lyricZone);
            row.valueCases.push({ case: label, ...measured });
            if (measured.darkPercent < thresholds.darkMinPercent) row.failures.push({ check: 'dark-area', case: label, value: measured.darkPercent });
            if (measured.meanLuma > thresholds.meanLumaMax) row.failures.push({ check: 'mean-luma', case: label, value: measured.meanLuma });
            if (measured.contrastRatio < thresholds.contrastMin) row.failures.push({ check: 'white-lyric-contrast', case: label, value: measured.contrastRatio });
            errors(row,label);
          }
        });
      }
      if (row.valueCases.length) {
        row.contrastRatio = Math.min(...row.valueCases.map(v => v.contrastRatio));
        row.meanLuma = Math.max(...row.valueCases.map(v => v.meanLuma));
        row.darkPercent = Math.min(...row.valueCases.map(v => v.darkPercent));
      }
      renderer.resize(160,90);
      await guard('freeze', () => {
        const design = WF.createDefaultDesign(look); design.speed = 0; renderer.setScene(scene(design));
        const phases = [0,17,43], frames = phases.map(k => { renderer.render(k); return read(); });
        row.freeze = { phases, byteIdentical: frames.every(frame => frame.every((v,i) => v === frames[0][i])) };
        if (!row.freeze.byteIdentical) row.failures.push({ check: 'freeze', ...row.freeze });
      });
      const defaults = WF.createDefaultDesign(look);
      let defaultMotion;
      for (const speed of report.sampling.speeds) {
        const label = `motion:${speed}`;
        const failuresBefore = row.failures.length;
        let capture;
        await guard(label, () => {
          capture = captureMotion(row,{ ...defaults, speed },label,(_,k) => errors(row,`${label}:${k}`));
          const result = { speed, ...capture.metrics };
          row.motion.push(result);
          motionFailures(row,result,`speed:${speed}`);
          if (!result.periodicExact) row.failures.push({ check: 'periodicity', speed });
          if (speed === 255) {
            row.photosensitivity = swings(capture.frames.map(meanLuma));
            if (!row.photosensitivity.pass) row.failures.push({ check: 'luminance-swings', ...row.photosensitivity });
          }
        });
        if (speed === defaults.speed && row.failures.length === failuresBefore) defaultMotion = capture;
      }
      row.complexity = []; row.complexityValueCases = [];
      const complexityFrames = [];
      for (const complexity of [0,128,255]) await guard(`complexity:${complexity}`, () => {
        const design = { ...defaults, complexity };
        const inspectFrame = (bytes,k) => {
          if (report.sampling.valuePhases.includes(k)) {
            const measured = values(bytes,canvas.width,canvas.height,design.grade.lyricZone);
            row.complexityValueCases.push({ complexity,frame:k,...measured });
            if (measured.darkPercent < thresholds.darkMinPercent) row.failures.push({check:'complexity-dark-area',complexity,frame:k,value:measured.darkPercent});
            if (measured.meanLuma > thresholds.meanLumaMax) row.failures.push({check:'complexity-mean-luma',complexity,frame:k,value:measured.meanLuma});
            if (measured.contrastRatio < thresholds.contrastMin) row.failures.push({check:'complexity-contrast',complexity,frame:k,value:measured.contrastRatio});
          }
        };
        // At default complexity this scene also matches the default-speed
        // sweep, including every intermediate frame and value-check phase.
        const reusable = complexity === defaults.complexity ? defaultMotion : undefined;
        const capture = captureMotion(row,design,`complexity:${complexity}`,inspectFrame,reusable);
        const result = { complexity, ...capture.metrics };
        row.complexity.push(result); complexityFrames.push(capture.frames[15]);
        motionFailures(row,result,`complexity:${complexity}`);
        if (!result.periodicExact) row.failures.push({ check:'complexity-periodicity', complexity });
      });
      if (complexityFrames.length === 3 && (diff(complexityFrames[0],complexityFrames[1]) < 0.0001 || diff(complexityFrames[1],complexityFrames[2]) < 0.0001))
        row.failures.push({ check:'complexity-visible-response' });
      }
      if (!skipMp4 && representatives.has(look.id)) await guard('mp4-export-decode', async () => {
        row.mp4 = { pass: false };
        const design = WF.createDefaultDesign(look); design.speed = 128;
        const output = { width: 640, height: 360, fps, loopSeconds: seconds, bitrate: 4_000_000, format: 'mp4' };
        const exported = await WF.exportLoopMp4({ scene: scene(design,640,360), output });
        if (!exported.blob) throw new Error('Export did not return MP4 bytes');
        const bytes = new Uint8Array(await exported.blob.arrayBuffer());
        const parsed = demuxAvc(bytes), decoded = await decodeAvc(parsed);
        const countBefore = row.failures.length;
        const steps = adjacentSteps(decoded.frames);
        const result = motion(decoded.frames,steps);
        row.mp4 = { pass: false, bytes: bytes.length, codec: parsed.codec, path: exported.path,
          exportedFrames: exported.totalFrames, sampleCount: parsed.samples.length, decodedFrames: decoded.frames.length,
          pts: decoded.pts, timescale: parsed.timescale, stts: parsed.stts,
          minMeanLuma: Math.min(...decoded.lumas), maxMeanLuma: Math.max(...decoded.lumas), ...result };
        if (exported.totalFrames !== n || parsed.samples.length !== n || decoded.frames.length !== n)
          row.failures.push({ check: 'mp4-frame-count', expected: n, exported: exported.totalFrames, samples: parsed.samples.length, decoded: decoded.frames.length });
        if (decoded.pts[0] !== 0) row.failures.push({ check: 'mp4-first-pts', value: decoded.pts[0] });
        if (parsed.stts.length !== 1 || parsed.stts[0].count !== n || parsed.stts[0].delta*30 !== parsed.timescale)
          row.failures.push({ check: 'mp4-constant-stts', stts: parsed.stts, timescale: parsed.timescale });
        if (decoded.pts.some((pts,k) => Math.abs(pts-WF.frameTimestampUs(k,fps)) > 1))
          row.failures.push({ check: 'mp4-presentation-timing', pts: decoded.pts });
        if (decoded.lumas.some(luma => luma <= 1e-5)) row.failures.push({ check: 'mp4-black-frame', lumas: decoded.lumas });
        // A duplicated decoded frame anywhere is a hitch even if the seam passes.
        const frozenSteps = steps.map((delta,k) => delta === 0 ? k : -1).filter(k => k >= 0);
        if (frozenSteps.length) row.failures.push({ check: 'mp4-duplicate-frame', steps: frozenSteps });
        if (frozenSteps.length || result.seamRatio > thresholds.seamMax || result.accelRatio > thresholds.accelMax) {
          // Distinguish codec reconstruction changes from real motion variation
          // at the EXACT output size; the small raw probe has different pitch guards.
          renderer.resize(640,360); renderer.setScene(scene(design,640,360));
          const exactRaw = [];
          for (let k=0;k<n;k++) { renderer.render(k); exactRaw.push(read()); }
          row.mp4.rawAtOutputSize = motion(exactRaw);
          console.log(JSON.stringify({look:look.slug,decoded:result,rawAtOutputSize:row.mp4.rawAtOutputSize}));
        }
        motionFailures(row,result,'decoded-mp4');
        row.mp4.pass = row.failures.length === countBefore;
      });
      if (!skipMp4 && representatives.has(look.id) && !row.mp4) row.mp4 = { pass: false };
      if(row.failures.length) console.log(JSON.stringify({look:look.slug,failures:row.failures}));
      console.log(`[seam-audit] ${look.slug}: ${row.failures.length} failed gates; seams=${row.motion.map(m => m.seamRatio.toFixed(3)).join('/')}; contrast=${row.contrastRatio?.toFixed(2)}; luma=${row.meanLuma?.toFixed(4)}; dark=${row.darkPercent?.toFixed(1)}%; mp4=${row.mp4?.pass ?? 'not selected'}`);
      await new Promise(resolve => setTimeout(resolve,0));
    }
  } finally {
    if (rawLookTarget) renderer.deleteTarget(rawLookTarget);
    if (rawLightTarget) renderer.deleteTarget(rawLightTarget);
    renderer.dispose(true);
  }
  report.failureCount = report.globalFailures.length + report.looks.reduce((sum,row) => sum+row.failures.length,0);
  report.pass = report.failureCount === 0;
  return report;

  // Strict ISO-BMFF box traversal, not a byte-string search (mdat can contain
  // box-like strings). Supports stco/co64, stsc runs, variable/fixed stsz,
  // optional signed ctts, and avcC configuration from the actual video track.
  function demuxAvc(bytes) {
    const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const u32 = offset => view.getUint32(offset);
    const u64 = offset => { const value = Number(view.getBigUint64(offset)); if (!Number.isSafeInteger(value)) throw new Error('Unsafe 64-bit MP4 value'); return value; };
    function boxes(start,end) {
      const found = [];
      for (let offset = start; offset < end;) {
        if (offset+8 > end) throw new Error('Truncated MP4 box');
        let size = u32(offset), header = 8;
        if (size === 1) { if (offset+16 > end) throw new Error('Truncated large box'); size = u64(offset+8); header = 16; }
        if (size === 0) size = end-offset;
        if (size < header || offset+size > end) throw new Error('Invalid MP4 box size');
        found.push({ type: String.fromCharCode(...bytes.subarray(offset+4,offset+8)), data: offset+header, end: offset+size });
        offset += size;
      }
      return found;
    }
    const child = (parent,type) => { const match = boxes(parent.data,parent.end).find(b => b.type === type); if (!match) throw new Error(`Missing MP4 ${type}`); return match; };
    const moov = child({data:0,end:bytes.length},'moov');
    let mdia;
    for (const trak of boxes(moov.data,moov.end).filter(b => b.type === 'trak')) {
      const candidate = child(trak,'mdia'), hdlr = child(candidate,'hdlr');
      if (String.fromCharCode(...bytes.subarray(hdlr.data+8,hdlr.data+12)) === 'vide') { mdia = candidate; break; }
    }
    if (!mdia) throw new Error('No MP4 video track');
    const mdhd = child(mdia,'mdhd'), version = bytes[mdhd.data];
    if (version !== 0 && version !== 1) throw new Error('Unsupported mdhd version');
    const timescale = u32(mdhd.data+(version === 1 ? 20 : 12));
    if (!timescale) throw new Error('Zero MP4 timescale');
    const stbl = child(child(mdia,'minf'),'stbl'), tables = boxes(stbl.data,stbl.end);
    const table = type => { const match = tables.find(b => b.type === type); if (!match) throw new Error(`Missing MP4 ${type}`); return match; };
    const stsd = table('stsd');
    const avc1 = boxes(stsd.data+8,stsd.end).find(b => b.type === 'avc1' || b.type === 'avc3');
    if (!avc1) throw new Error('No AVC sample entry');
    const avcC = child({data:avc1.data+78,end:avc1.end},'avcC');
    const description = bytes.slice(avcC.data,avcC.end);
    if (description.length < 7 || description[0] !== 1) throw new Error('Invalid AVCDecoderConfigurationRecord');
    const codec = 'avc1.'+[...description.subarray(1,4)].map(v => v.toString(16).padStart(2,'0')).join('');
    const sttsBox = table('stts'), stts = [];
    for (let i = 0; i < u32(sttsBox.data+4); i++) stts.push({ count: u32(sttsBox.data+8+i*8), delta: u32(sttsBox.data+12+i*8) });
    const sizeBox = table('stsz'), fixed = u32(sizeBox.data+4), count = u32(sizeBox.data+8);
    const sizes = Array.from({length:count},(_,i) => fixed || u32(sizeBox.data+12+i*4));
    const chunkBox = tables.find(b => b.type === 'stco' || b.type === 'co64');
    if (!chunkBox) throw new Error('Missing MP4 chunk offsets');
    const offsets = Array.from({length:u32(chunkBox.data+4)},(_,i) => chunkBox.type === 'co64' ? u64(chunkBox.data+8+i*8) : u32(chunkBox.data+8+i*4));
    const stscBox = table('stsc'), runs = [];
    for (let i = 0; i < u32(stscBox.data+4); i++) runs.push({ first: u32(stscBox.data+8+i*12), count: u32(stscBox.data+12+i*12), description: u32(stscBox.data+16+i*12) });
    const durations = stts.flatMap(entry => Array(entry.count).fill(entry.delta));
    if (durations.length !== count) throw new Error('stts/stsz frame counts disagree');
    const composition = Array(count).fill(0), ctts = tables.find(b => b.type === 'ctts');
    if (ctts) {
      let sample = 0;
      for (let i = 0; i < u32(ctts.data+4); i++) {
        const run = u32(ctts.data+8+i*8), at = ctts.data+12+i*8;
        const offset = bytes[ctts.data] === 1 ? view.getInt32(at) : u32(at);
        for (let j = 0; j < run; j++) composition[sample++] = offset;
      }
      if (sample !== count) throw new Error('ctts/stsz frame counts disagree');
    }
    const stss = tables.find(b => b.type === 'stss'), sync = new Set();
    if (stss) for (let i = 0; i < u32(stss.data+4); i++) sync.add(u32(stss.data+8+i*4));
    const samples = []; let sample = 0, dts = 0, run = 0;
    const media = boxes(0,bytes.length).filter(b => b.type === 'mdat');
    for (let chunk = 0; chunk < offsets.length; chunk++) {
      while (run+1 < runs.length && runs[run+1].first <= chunk+1) run++;
      if (!runs[run] || runs[run].first > chunk+1 || runs[run].description !== 1) throw new Error('Invalid stsc run');
      let offset = offsets[chunk];
      for (let j = 0; j < runs[run].count; j++) {
        const size = sizes[sample];
        if (!size || !media.some(box => offset >= box.data && offset+size <= box.end)) throw new Error('AVC sample outside mdat');
        samples.push({ data: bytes.subarray(offset,offset+size), key: !stss || sync.has(sample+1),
          pts: Math.round((dts+composition[sample])*1e6/timescale), duration: Math.round(durations[sample]*1e6/timescale) });
        offset += size; dts += durations[sample]; sample++;
      }
    }
    if (samples.length !== count) throw new Error('Chunk/sample counts disagree');
    return { codec, description, samples, timescale, stts };
  }
  async function decodeAvc(parsed) {
    if (typeof VideoDecoder === 'undefined') throw new Error('WebCodecs VideoDecoder unavailable');
    const config = { codec: parsed.codec, description: parsed.description, hardwareAcceleration: 'prefer-software' };
    if (!(await VideoDecoder.isConfigSupported(config)).supported) throw new Error('Actual MP4 AVC decoder config unsupported');
    const frames = [], pts = [], lumas = [];
    const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 360;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Decoded-frame readback unavailable');
    let rejectDecode;
    const failed = new Promise((_,reject) => { rejectDecode = reject; }); void failed.catch(() => {});
    const decoder = new VideoDecoder({ output: frame => {
      try {
        if (frame.displayWidth !== 640 || frame.displayHeight !== 360) throw new Error('Decoded dimensions changed');
        context.drawImage(frame,0,0);
        const bytes = context.getImageData(0,0,640,360).data;
        frames.push(bytes); pts.push(frame.timestamp); lumas.push(meanLuma(bytes));
      } catch (error) { rejectDecode(error); } finally { frame.close(); }
    }, error: rejectDecode });
    let timer;
    try {
      decoder.configure(config);
      for (const sample of parsed.samples) decoder.decode(new EncodedVideoChunk({
        type: sample.key ? 'key' : 'delta', timestamp: sample.pts, duration: sample.duration, data: sample.data,
      }));
      await Promise.race([decoder.flush(),failed,new Promise((_,reject) => { timer = setTimeout(() => reject(new Error('MP4 decoder flush timed out')),30000); })]);
      if (frames.length < 3) throw new Error('Too few decoded frames for velocity/acceleration');
      return { frames, pts, lumas };
    } finally { clearTimeout(timer); if (decoder.state !== 'closed') decoder.close(); }
  }
}
