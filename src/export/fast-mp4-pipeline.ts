// SPDX-License-Identifier: Apache-2.0
import { assertOutputLimits, computeExactDuration, computeTotalFrames } from '../loop/index.js';
import { prepareLook, WorshipFramesRenderer } from '../renderer/webgl-renderer.js';
import type { ExportResult, ProbeResult, RationalFps, VideoTransfer } from '../types.js';
import { bounded } from './bounded.js';
import { avcCodecString } from './h264.js';
import { exportLoopMp4, matchesVideoProbe, probeH264, type ExportOptions } from './index.js';
import { buildExportResult } from './result.js';
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { checkedVideoConfig, videoColorSpace } from './color.js';
import { captureCpuFrame, I420FrameUnsupported, I420Readback, timing } from './i420-readback.js';

export interface FastOptions extends ExportOptions {
  /** 'intra' retains the reference keyframe policy. Periodic GOP always forces both endpoints. */
  gop?: 'intra' | { interval: number };
  queueWatermark?: number;
}
const preroll = 30;
const sleep = () => new Promise<void>(resolve => setTimeout(resolve,1));

function requestedKey(k: number, n: number, gop: FastOptions['gop']) {
  return !gop || gop === 'intra' || k % gop.interval === 0 || k === n-1;
}

type Codec = Pick<Extract<ProbeResult,{ok:true}>,'codec'|'path'|'config'>;
async function canvasCodec(o: FastOptions): Promise<Codec> {
  const {width,height,fps,bitrate} = o.output;
  for (const profile of ['64','4d'] as const) for (const hw of ['prefer-hardware','prefer-software'] as const) {
    o.signal?.throwIfAborted();
    const codec = avcCodecString(width,height,fps.num,fps.den,bitrate,profile);
    if (!codec) continue;
    const config: VideoEncoderConfig = {codec,width,height,bitrate,framerate:fps.num/fps.den,
      bitrateMode:'variable',hardwareAcceleration:hw,latencyMode:'realtime',avc:{format:'avc'},alpha:'discard'};
    if ((await VideoEncoder.isConfigSupported(config)).supported) return {config,codec,path:hw === 'prefer-hardware' ? 'hw' : 'sw'};
  }
  throw new Error('No supported canvas AVC configuration');
}

export type Mp4RenderSource = Pick<WorshipFramesRenderer,'render'|'gl'|'canvas'|'contextLost'>;
export type RenderedMp4Options = Pick<FastOptions,'signal'|'gop'|'queueWatermark'|'onProgress'> & {
  fps: Pick<RationalFps,'num'|'den'>;
  totalFrames: number;
  videoTransfer?: VideoTransfer;
  config: VideoEncoderConfig;
};

type Capture = Pick<I420Readback, 'submit' | 'frame' | 'dispose'>;

async function encode(o: RenderedMp4Options, renderer: Mp4RenderSource, readback: Capture | null): Promise<Blob> {
  const {fps,totalFrames:n,config:codecConfig} = o;
  const {width,height} = codecConfig;
  const watermark = o.queueWatermark ?? (width*height > 2073600 ? 4 : 8);
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({target,video:{codec:'avc',width,height,frameRate:fps.num},fastStart:'in-memory',firstTimestampBehavior:'strict'});
  let count = 0, config: VideoDecoderConfig | undefined, failure: Error | undefined;
  const encoder = new VideoEncoder({error: error => { failure = error; },output:(chunk,metadata) => {
    try {
      if (metadata?.decoderConfig) {
        // Only callers without a selected transfer may use native canvas color.
        config = readback || o.videoTransfer !== undefined
          ? checkedVideoConfig(metadata.decoderConfig, o.videoTransfer, config)
          : metadata.decoderConfig;
        metadata = {...metadata,decoderConfig:config};
      }
      if (chunk.timestamp < timing(preroll,fps).timestamp) return;
      if (chunk.timestamp !== timing(preroll+count,fps).timestamp || count >= n)
        throw new Error('Encoder dropped, duplicated or reordered a retained frame');
      if (requestedKey(count,n,o.gop) && chunk.type !== 'key') throw new Error('Encoder missed a requested keyframe');
      if (!config?.description?.byteLength) throw new Error('Missing AVC decoder configuration');
      const bytes = new Uint8Array(chunk.byteLength);
      chunk.copyTo(bytes);
      muxer.addVideoChunkRaw(bytes,chunk.type,count*1e6*fps.den/fps.num,1e6*fps.den/fps.num,count ? metadata : {decoderConfig:config});
      count++;
    } catch (e) { failure = e instanceof Error ? e : new Error(String(e)); }
  }});
  const abort = () => { if (encoder.state !== 'closed') encoder.close(); };
  o.signal?.addEventListener('abort',abort,{once:true});
  const check = () => {
    o.signal?.throwIfAborted();
    if (failure) throw failure;
    if (renderer.contextLost) throw new Error('Export context lost');
  };
  const flush = async () => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([encoder.flush(),new Promise<never>((_,reject) => {
        timeout = setTimeout(() => reject(new Error('AVC flush timed out')),30000);
      })]);
      check();
    } finally { clearTimeout(timeout); }
  };
  const submit = (k: number) => {
    check();
    renderer.render(k);
    return readback?.submit() ?? -1;
  };
  const frame = (slot: number, k: number) => readback ? readback.frame(slot,timing(k,fps),o.signal)
    : new VideoFrame(renderer.canvas,timing(k,fps));
  async function credit() {
    const deadline = performance.now()+30000;
    while (encoder.encodeQueueSize >= watermark) {
      check();
      if (performance.now() >= deadline) throw new Error('Encoder queue stalled');
      await sleep();
    }
    check();
  }
  try {
    check();
    encoder.configure(codecConfig);
    const anchor = await frame(submit(0),0);
    try {
      for (let k=0;k<preroll;k++) {
        await credit();
        const clone = new VideoFrame(anchor,timing(k,fps));
        try { encoder.encode(clone,{keyFrame:true}); } finally { clone.close(); }
        if (k%8 === 7) await flush();
      }
      await flush();
    } finally { anchor.close(); }
    const start = performance.now();
    // Only GPU staging supports two outstanding reads. Capture CPU or canvas frames immediately.
    const depth = readback instanceof I420Readback ? 2 : 1;
    const slots: number[] = [];
    let next = 0;
    for (let k=0;k<n;k++) {
      await credit();
      while (next<n && slots.length<depth) slots.push(submit(next++));
      const source = await frame(slots.shift()!,preroll+k);
      try { check(); encoder.encode(source,{keyFrame:requestedKey(k,n,o.gop)}); }
      finally { source.close(); }
      const speed = (k+1)*1000/Math.max(1,performance.now()-start);
      o.onProgress?.({frame:k+1,totalFrames:n,percent:(k+1)*100/n,fps:speed,etaSeconds:(n-k-1)/speed,
        tabHidden:typeof document !== 'undefined' && document.hidden});
      if ((k+1)%8 === 0) await sleep();
    }
    await flush();
    if (count !== n) throw new Error('AVC output incomplete: '+count+'/'+n);
    muxer.finalize();
    return new Blob([target.buffer],{type:'video/mp4'});
  } finally { o.signal?.removeEventListener('abort',abort); abort(); }
}

function cpuCapture(renderer: Mp4RenderSource, width: number, height: number, videoTransfer?: VideoTransfer): Capture {
  const rgba = new Uint8Array(width * height * 4);
  const planes = new Uint8Array(width * height * 1.5);
  return {
    submit: () => 0,
    async frame(_, stamp, signal) {
      signal?.throwIfAborted();
      return captureCpuFrame(renderer, { width, height, videoTransfer }, stamp, rgba, planes);
    },
    dispose() {},
  };
}

function captureFor(renderer: Mp4RenderSource, width: number, height: number, transfer?: VideoTransfer): Capture {
  try { return new I420Readback(renderer.gl, width, height, transfer); }
  catch (e) {
    if (renderer.contextLost) throw e;
    return cpuCapture(renderer, width, height, transfer);
  }
}

// A browser may reject padded GPU strides while accepting contiguous CPU planes.
// Browser-selected canvas color is only safe if the caller left the profile unset.
function nextCapture(error: unknown, capture: Capture | null, renderer: Mp4RenderSource, transfer?: VideoTransfer) {
  if (!(error instanceof I420FrameUnsupported) || !capture) throw error;
  capture.dispose();
  if (capture instanceof I420Readback) return cpuCapture(renderer, renderer.canvas.width, renderer.canvas.height, transfer);
  if (transfer !== undefined) throw new Error('This browser cannot encode the selected MP4 color. Try another browser or export PNG.');
  return null;
}

async function encodeWithFallback(options: RenderedMp4Options, renderer: Mp4RenderSource, capture: Capture | null) {
  for (;;) {
    try { return await encode(options, renderer, capture); }
    catch (e) {
      options.signal?.throwIfAborted();
      capture = nextCapture(e, capture, renderer, options.videoTransfer);
    }
  }
}

function validatePolicy(o: Pick<FastOptions,'queueWatermark'|'gop'>) {
  if (o.gop && o.gop !== 'intra' && (!Number.isSafeInteger(o.gop.interval) || o.gop.interval<1)) throw new RangeError('Invalid GOP interval');
  if (o.queueWatermark !== undefined && (!Number.isSafeInteger(o.queueWatermark) || o.queueWatermark < 1 || o.queueWatermark > 64)) throw new RangeError('Invalid queue watermark');
}

/** Media-only API for a caller-owned, frame-indexed renderer, including 24/1 and 24000/1001. */
export async function exportRenderedMp4(renderer: Mp4RenderSource, o: RenderedMp4Options): Promise<Blob> {
  o.signal?.throwIfAborted();
  validatePolicy(o);
  videoColorSpace(o.videoTransfer);
  timing(0,o.fps);
  const {width,height,bitrate,codec} = o.config;
  assertOutputLimits({width,height,frames:o.totalFrames,bitrate});
  if (width%2 || height%2 || renderer.canvas.width!==width || renderer.canvas.height!==height ||
      !bitrate || !codec.startsWith('avc1.') || o.config.avc?.format!=='avc' || o.config.framerate!==o.fps.num/o.fps.den)
    throw new RangeError('Provide a matching even-sized AVC configuration and canvas');
  if (bitrate*o.totalFrames*o.fps.den/o.fps.num/8>1.5e9) throw new RangeError('Export exceeds the in-memory limit');
  const capture = captureFor(renderer,width,height,o.videoTransfer);
  try { return await encodeWithFallback(o,renderer,capture); } finally { capture?.dispose(); }
}

/** Same input/result as exportLoopMp4. File targets and 2D test cards retain the engine implementation. */
export async function exportFastMp4(o: FastOptions): Promise<ExportResult> {
  o.signal?.throwIfAborted();
  if (o.writable || o.fileHandle || o.mode === 'test-card') return exportLoopMp4(o);
  const {width,height,fps,bitrate,loopSeconds} = o.output;
  const n = computeTotalFrames(loopSeconds,fps);
  assertOutputLimits(o.output);
  videoColorSpace(o.output.videoTransfer);
  if (width%2 || height%2 || bitrate<=0) throw new RangeError('AVC needs even dimensions and positive bitrate');
  if (!avcCodecString(width,height,fps.num,fps.den,bitrate,'64') &&
      !avcCodecString(width,height,fps.num,fps.den,bitrate,'4d')) throw new RangeError('Output exceeds AVC limits');
  if (bitrate*computeExactDuration(n,fps)/8 > 1.5e9) throw new RangeError('Choose a disk target for this export');
  validatePolicy(o);
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined')
    throw new Error('This browser does not provide WebCodecs H.264 encoding');
  const pending = prepareLook(o.scene.design.lookId, o.lookup);
  if (pending) { await bounded(pending, 30_000, o.signal, 'Background'); o.signal?.throwIfAborted(); }
  const canvas = typeof document === 'undefined' ? new OffscreenCanvas(width,height) : document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  let renderer: WorshipFramesRenderer | undefined, capture: Capture | null = null;
  try {
    renderer = new WorshipFramesRenderer(canvas,{preserveDrawingBuffer:true,lookup:o.lookup});
    renderer.setScene({...o.scene,outputWidth:width,outputHeight:height,fps,loopSeconds});
    const supplied = o.probe?.ok && matchesVideoProbe(o.probe, o.output) ? o.probe : undefined;
    capture = captureFor(renderer,width,height,o.output.videoTransfer);
    if (capture && !supplied) {
      // The engine probe itself needs I420 construction. Test it at the requested layout before probing.
      renderer.render(0);
      while (capture) {
        try { (await capture.frame(capture.submit(), timing(0, fps), o.signal)).close(); break; }
        catch (e) { capture = nextCapture(e, capture, renderer, o.output.videoTransfer); }
      }
    }
    const selected = supplied ?? (capture ? await probeH264(o.output,renderer,o.signal) : await canvasCodec(o));
    if (!('config' in selected)) throw new Error(selected.reason);
    const blob = await encodeWithFallback({...o,fps,totalFrames:n,videoTransfer:o.output.videoTransfer,config:selected.config},renderer,capture);
    const result = await buildExportResult(o, blob, blob.size, selected.codec, selected.path, 'mp4');
    o.signal?.throwIfAborted();
    return result;
  } finally {
    capture?.dispose();
    if (renderer) renderer.dispose(true);
    else (canvas.getContext('webgl2') as WebGL2RenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.width = 1;
    canvas.height = 1;
  }
}
