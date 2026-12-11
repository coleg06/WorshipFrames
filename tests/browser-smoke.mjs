// SPDX-License-Identifier: Apache-2.0
// Run from the repository root: node tests/browser-smoke.mjs
// Uses Chrome's private debugging pipe. No server, network requests, or fixtures.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const bundle = await build({ absWorkingDir: fileURLToPath(new URL('../', import.meta.url)), entryPoints: ['src/index.ts'], bundle: true, format: 'iife', globalName: 'WF', write: false, platform: 'browser' });
const chrome = spawn(process.env.CHROME_BIN ?? 'google-chrome', ['--headless', '--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-pipe'], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
chrome.stderr.resume();
let pageLoadResolve;
const pageLoaded = new Promise(resolve => { pageLoadResolve = resolve; });
let buffer = '', nextId = 0;
const waiting = new Map();
chrome.on('error', error => { for (const p of waiting.values()) p.reject(error); waiting.clear(); });
chrome.stdio[4].on('data', chunk => {
  buffer += chunk;
  let end;
  while ((end = buffer.indexOf('\0')) >= 0) {
    const raw = buffer.slice(0, end); buffer = buffer.slice(end + 1);
    if (!raw) continue;
    const message = JSON.parse(raw);
    if (message.method === 'Page.loadEventFired') pageLoadResolve();
    const pending = waiting.get(message.id);
    if (pending) { waiting.delete(message.id); message.error ? pending.reject(new Error(JSON.stringify(message.error))) : pending.resolve(message.result); }
  }
});
function cdp(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const request = { id: ++nextId, method, params, ...(sessionId ? { sessionId } : {}) };
    waiting.set(request.id, { resolve, reject }); chrome.stdio[3].write(JSON.stringify(request) + '\0');
  });
}
const deadline = setTimeout(() => { console.error('Browser validation timed out'); chrome.kill('SIGTERM'); process.exitCode = 1; for (const p of waiting.values()) p.reject(new Error('Timed out')); waiting.clear(); }, 600_000);
try {
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  await cdp('Page.enable', {}, sessionId);
  await cdp('Page.navigate', { url: 'file:///dev/null' }, sessionId);
  await pageLoaded;
  const expression = bundle.outputFiles[0].text + `;(${browserChecks.toString()})(${process.env.WF_SMOKE_NATIVE1080 === '1'})`;
  const response = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
  if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
  const findings = response.result.value;
  console.log(JSON.stringify(findings, null, 2));
  assert.equal(findings.lookCount, 120); assert.equal(findings.finishCount, 10);
  assert.equal(findings.lookFinishChecks, 1200);
  assert.deepEqual(findings.shaderFailures, []); assert.deepEqual(findings.freezeFailures, []); assert.deepEqual(findings.anchorFailures, []);
  assert.equal(findings.speedClosureChecks, 480);
  assert.deepEqual(findings.speedClosureFailures, []);
  assert.deepEqual(findings.wakeEvents, ['acquire:1', 'release:1', 'acquire:2', 'release:2']);
  assert.equal(findings.seamMax, 0); assert.equal(findings.fileOpenCancel.error, 'AbortError'); assert.equal(findings.fileOpenCancel.lateStreamAborted, true);
  assert.equal(findings.writeFailure.error, 'disk full'); assert.equal(findings.writeFailure.aborted, true);
  assert.equal(findings.loupeDifferentComponents, 0); assert.equal(findings.glError, 0);
  assert.ok(findings.contrast.contrastRatio >= 4.5);
  assert.equal(findings.recovery.identical, true); assert.equal(findings.fallback.floatFbo, false); assert.equal(findings.fallback.glError, 0);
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
  clearTimeout(deadline);
  if (!chrome.killed && chrome.exitCode === null) await Promise.race([cdp('Browser.close').catch(() => {}), new Promise(resolve => setTimeout(resolve, 1000))]);
  chrome.kill('SIGTERM');
}

async function browserChecks(native1080) {
  const findings = { lookCount: WF.LOOKS.length, finishCount: WF.FINISHES.length, lookFinishChecks: 0, shaderFailures: [], freezeFailures: [], anchorFailures: [], speedClosureChecks: 0, speedClosureFailures: [], exports: {} };
  const canvas = document.createElement('canvas'); canvas.width = 160; canvas.height = 90;
  let lost = false, restored;
  const recovered = new Promise(resolve => { restored = resolve; });
  const renderer = new WF.WorshipFramesRenderer(canvas, { preserveDrawingBuffer: true, onContextLost: () => { lost = true; }, onContextRestored: () => restored() });
  const fps = WF.RATIONAL_FPS_MAP['30'];
  const read = () => { const a = new Uint8Array(canvas.width * canvas.height * 4); renderer.gl.readPixels(0, 0, canvas.width, canvas.height, renderer.gl.RGBA, renderer.gl.UNSIGNED_BYTE, a); return a; };
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  for (const look of WF.LOOKS) {
    const d = WF.createDefaultDesign(look), scene = { design: d, loopSeconds: 20, fps, outputWidth: 1920, outputHeight: 1080 };
    try {
      renderer.setScene(scene); renderer.render(0); const anchor = read();
      d.speed = 255; renderer.setScene(scene); renderer.render(0); if (!same(anchor, read())) findings.anchorFailures.push(look.slug);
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
  const ext = renderer.gl.getExtension('WEBGL_lose_context');
  canvas.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 50), { once: true });
  ext.loseContext(); await recovered; renderer.render(0); findings.recovery = { lost, identical: same(crop, read()) }; renderer.dispose(true);
  const fallbackCanvas = document.createElement('canvas'); fallbackCanvas.width = 32; fallbackCanvas.height = 18;
  const gl = fallbackCanvas.getContext('webgl2'), originalExtension = gl.getExtension.bind(gl);
  gl.getExtension = name => name === 'EXT_color_buffer_float' ? null : originalExtension(name);
  const fallback = new WF.WorshipFramesRenderer(fallbackCanvas); fallback.setScene(smallScene); fallback.render(0);
  findings.fallback = { floatFbo: fallback.supportsFloatFbo, glError: gl.getError() }; fallback.dispose(true);
  const ntsc = WF.RATIONAL_FPS_MAP['29.97'];
  const scene = { design: WF.createDefaultDesign(WF.LOOKS[0]), loopSeconds: 0.2, fps: ntsc, outputWidth: 320, outputHeight: 180 };
  const output = { width: 320, height: 180, fps: ntsc, loopSeconds: 0.2, bitrate: 2_000_000, format: 'mp4' };
  const atom = (bytes, type) => { for (let i = 4; i < bytes.length - 4; i++) if (String.fromCharCode(...bytes.slice(i, i + 4)) === type) return i - 4; throw new Error('Missing ' + type); };
  for (const mode of ['look', 'test-card']) {
    const exported = await WF.exportLoopMp4({ scene, output, mode });
    const bytes = new Uint8Array(await exported.blob.arrayBuffer()), view = new DataView(bytes.buffer), stts = atom(bytes, 'stts'), colr = atom(bytes, 'colr');
    findings.exports[mode] = { frames: exported.totalFrames, bytes: exported.byteLength, codec: exported.codec, path: exported.path, stts: [view.getUint32(stts + 12), view.getUint32(stts + 16), view.getUint32(stts + 20)], colr: [view.getUint16(colr + 12), view.getUint16(colr + 14), view.getUint16(colr + 16), view.getUint8(colr + 18)] };
  }
  const controller = new AbortController();
  try { await WF.exportLoopMp4({ scene, output, signal: controller.signal, onProgress: p => { if (p.frame === 2) controller.abort(); } }); findings.cancel = 'FAILED'; } catch (e) { findings.cancel = e.name; }
  const png = await WF.exportStillPng({ scene, output: { ...output, format: 'png' } });
  const pngView = new DataView(await png.blob.arrayBuffer()); findings.png = { width: pngView.getUint32(16), height: pngView.getUint32(20), bytes: png.byteLength }; findings.afterCancel = png.byteLength > 0;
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
