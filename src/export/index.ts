// SPDX-License-Identifier: Apache-2.0
import { ArrayBufferTarget, Muxer, StreamTarget } from 'mp4-muxer';
import type { DiagnosticsSnapshot, ExportProgress, ExportResult, OutputSpec, ProbeAttempt, ProbeResult, SceneConfig, VideoTransfer } from '../types.js';
import type { ManifestLookup } from '../code/index.js';
import { encodeFrameCode } from '../code/index.js';
import { assertOutputLimits, computeTotalFrames, computeExactDuration, frameTimestampUs } from '../loop/index.js';
import { WorshipFramesRenderer } from '../renderer/webgl-renderer.js';
import { renderTestCardToCanvas } from '../renderer/test-card.js';
import { ENGINE_VERSION } from '../version.js';

import { avcCodecString } from './h264.js';
import { checkedVideoConfig, videoColorSpace } from './color.js';
import { captureCpuFrame } from './i420-readback.js';
import { buildExportResult, manifests } from './result.js';
export { rgbaToBt709I420 } from './color.js';
export { avcCodecString } from './h264.js';
function abortError(): DOMException { return new DOMException('Export cancelled', 'AbortError'); }
function checkAbort(signal?: AbortSignal): void { if (signal?.aborted) throw abortError(); }
function message(e: unknown): string { return e instanceof Error ? e.message : String(e); }
/** Every pending encoder/support/flush wait has cancellation and a finite lifetime. */
async function bounded<T>(promise: Promise<T>, timeoutMs: number, signal?: AbortSignal): Promise<T> {
  checkAbort(signal);
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let abort: (() => void) | undefined;
  try {
    return await Promise.race([promise, new Promise<never>((_, reject) => {
      timeout = setTimeout(() => reject(new Error(`Encoder timed out after ${timeoutMs/1000}s`)), timeoutMs);
      abort = () => reject(abortError()); signal?.addEventListener('abort',abort,{once:true});
    })]);
  } finally { if(timeout)clearTimeout(timeout); if(abort)signal?.removeEventListener('abort',abort); }
}
export interface ExportFrameRenderer {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  render(frameIndex: number): void;
  setCodec?(codec: string): void;
}
/** Capture synchronously after render, including bottom-up WebGL readback. Reuses scratch buffers when provided. */
function captureVideoFrame(renderer:ExportFrameRenderer,out:OutputSpec,k:number,rgbaBuf?:Uint8Array,i420Buf?:Uint8Array):VideoFrame {
  const timestamp = frameTimestampUs(k, out.fps);
  return captureCpuFrame(renderer, out, {timestamp, duration:frameTimestampUs(k+1,out.fps)-timestamp}, rgbaBuf, i420Buf);
}
const AVC_WARMUP_FRAMES = 30;
async function warmAvcEncoder(encoder: VideoEncoder, renderer: ExportFrameRenderer, out: OutputSpec, failed: Promise<never>, signal?: AbortSignal): Promise<void> {
  renderer.render(0);
  const anchor = captureVideoFrame(renderer,out,0);
  try {
    for(let k=0;k<AVC_WARMUP_FRAMES;k++) {
      checkAbort(signal);
      const frame = new VideoFrame(anchor,{timestamp:frameTimestampUs(k,out.fps),duration:frameTimestampUs(k+1,out.fps)-frameTimestampUs(k,out.fps)});
      try { encoder.encode(frame,{keyFrame:true}); } finally { frame.close(); }
      if(k%8===7) await bounded(Promise.race([encoder.flush(),failed]),30000,signal);
    }
    await bounded(Promise.race([encoder.flush(),failed]),30000,signal);
  } finally { anchor.close(); }
}
function videoMetadata(meta: EncodedVideoChunkMetadata | undefined, transfer?: VideoTransfer, previous?: VideoDecoderConfig) {
  if (!meta?.decoderConfig) return meta;
  return { ...meta, decoderConfig: checkedVideoConfig(meta.decoderConfig, transfer, previous) };
}
function validateOutput(out: OutputSpec, video: boolean): void {
  assertOutputLimits({ width: out.width, height: out.height, fps: out.fps, loopSeconds: out.loopSeconds, bitrate: video ? out.bitrate : undefined });
  if(video)videoColorSpace(out.videoTransfer);
  if(video && ((out.width&1)||(out.height&1))) throw new RangeError('H.264 requires even dimensions. Choose the nearest even pixel size.');
  if(video && (!Number.isFinite(out.bitrate)||out.bitrate<=0))throw new RangeError('Invalid bitrate');
}
export async function probeH264(out: OutputSpec, renderer: ExportFrameRenderer, signal?: AbortSignal): Promise<ProbeResult> {
  const tried: ProbeAttempt[] = [];
  try { validateOutput(out,true); if(renderer.canvas.width!==out.width||renderer.canvas.height!==out.height)throw new Error('The trial renderer must use the exact output dimensions'); } catch(e){return {ok:false,reason:message(e),tried};}
  if(typeof VideoEncoder==='undefined'||typeof VideoFrame==='undefined')return {ok:false,reason:'This browser does not provide WebCodecs H.264 encoding. Export a PNG or use another browser.',tried};
  for(const profile of ['64','4d'] as const)for(const hw of ['prefer-hardware','prefer-software'] as const){
    checkAbort(signal);
    const codec=avcCodecString(out.width,out.height,out.fps.num,out.fps.den,out.bitrate,profile);
    if(!codec){tried.push({codec:'—',hardwareAcceleration:hw,reason:'Exceeds portable H.264 Level 5.2 limits'});continue;}
    // All-intra samples avoid I/P reconstruction changes at the cut. Pre-roll
    // repeated anchor frames to settle rate control before retaining any sample;
    // restarting for every frame instead repeats the coarse startup quantizer.
    // The discarded pre-roll never changes source phase or presentation timing.
    const config: VideoEncoderConfig={codec,width:out.width,height:out.height,bitrate:out.bitrate,bitrateMode:'variable',framerate:out.fps.num/out.fps.den,hardwareAcceleration:hw,latencyMode:'realtime',avc:{format:'avc'},alpha:'discard'};
    let encoder: VideoEncoder | undefined;
    let expired = false;
    try {
      const start=performance.now();
      const trial = async () => {
        const supported=await VideoEncoder.isConfigSupported(config);
        if (expired) throw new Error('Trial expired');
        if(!supported.supported||!supported.config)throw new Error('isConfigSupported=false');
        checkAbort(signal);
        let chunks=0,firstKey=false,warming=true;
        let verified: VideoDecoderConfig | undefined;
        let trialFailure: Error | undefined;
        let rejectError!: (reason:unknown)=>void;
        const errorPromise = new Promise<never>((_,reject) => {
          rejectError = reason => {
            trialFailure ??= reason instanceof Error ? reason : new Error(message(reason));
            reject(trialFailure);
          };
        });
        void errorPromise.catch(()=>{});
        encoder=new VideoEncoder({output:(chunk,meta)=>{try{
          verified = videoMetadata(meta,out.videoTransfer,verified)?.decoderConfig ?? verified;
          if(chunk.type!=='key')throw new Error('Independent AVC trial sample is not a keyframe');
          if(warming)return;
          if(chunks===0)firstKey=chunk.type==='key'; chunks++;
        }catch(e){rejectError(e);}},error:rejectError});
        encoder.configure(supported.config);
        await warmAvcEncoder(encoder,renderer,out,errorPromise,signal);
        // Some encoders deliver output synchronously and return an already
        // resolved flush. Preserve a reported error even when flush wins the race.
        if (trialFailure) throw trialFailure;
        warming=false;
        const sampleStart = performance.now();
        for(let k=0;k<3;k++){
          checkAbort(signal); renderer.render(k);
          const frame=captureVideoFrame(renderer,out,AVC_WARMUP_FRAMES+k);
          try{encoder.encode(frame,{keyFrame:true});}finally{frame.close();}
          await Promise.race([encoder.flush(),errorPromise]);
          if (trialFailure) throw trialFailure;
        }
        const description = !!verified?.description?.byteLength;
        if(chunks!==3||!firstKey||!description)throw new Error(`Trial incomplete: ${chunks}/3 chunks, keyframe=${firstKey}, avcC=${description}`);
        return { config: supported.config, setupMs: sampleStart - start, sampleMs: performance.now() - sampleStart };
      };
      // Shader compilation and encoder pre-roll are one-time setup costs.
      const { config: supportedConfig, setupMs, sampleMs } = await bounded(trial(), 30_000, signal);
      const msPerFrame = sampleMs / 3;
      const totalFrames = computeTotalFrames(out.loopSeconds, out.fps);
      return {
        ok: true,
        codec,
        config: supportedConfig,
        videoTransfer: out.videoTransfer ?? 'bt709',
        path: hw === 'prefer-hardware' ? 'hw' : 'sw',
        msPerFrame,
        estimatedSeconds: (setupMs + msPerFrame * totalFrames) / 1000,
        estimatedBytes: Math.ceil(out.bitrate * computeExactDuration(totalFrames, out.fps) / 8 * 1.02),
        tried,
      };
    }catch(e){checkAbort(signal);tried.push({codec,hardwareAcceleration:hw,reason:message(e)});}
    finally{expired = true;if(encoder&&encoder.state!=='closed')encoder.close();}
  }
  if (out.videoTransfer === 'srgb' && tried.some(t => t.reason.includes('confirm sRGB'))) {
    return {ok:false, reason:'No available H.264 encoder confirmed sRGB at these settings. Try BT.709 instead.', tried};
  }
  const reasons = [...new Set(tried.map(t => t.reason))];
  return {ok:false,reason:'No encoder passed a real three-frame trial at this exact size, rate and bitrate. '+reasons.join('; '),tried};
}

export interface ExportOptions {
  scene: SceneConfig;
  output: OutputSpec;
  lookup?: ManifestLookup;
  mode?: 'look'|'test-card';
  signal?: AbortSignal;
  onProgress?: (progress: ExportProgress)=>void;
  probe?: ProbeResult;
  fileHandle?: FileSystemFileHandle;
  writable?: FileSystemWritableFileStream;
  engineVersion?: string;
  engineCommit?: string;
  filename?: string;
  /** Zero-based PNG frame. Integer positions wrap at the loop boundary. */
  frameIndex?: number;
}
function makeRenderer(o: ExportOptions,canvas: HTMLCanvasElement,forcedFormat?: 'mp4'|'png'): {renderer: ExportFrameRenderer;glRenderer: WorshipFramesRenderer|null} {
  const {look,finish}=manifests(o),shareCode=encodeFrameCode(o.scene.design,look,finish);
  const fmt = forcedFormat ?? o.output.format;
  if(o.mode==='test-card'){
    const date=new Date().toISOString();
    let codec = fmt === 'png' ? 'PNG' : 'H.264 trial';
    return {renderer:{canvas,setCodec:value=>{codec=value;},render:k=>renderTestCardToCanvas(canvas,{...o.output,format:fmt,frameIndex:k,date,shareCode,codec})},glRenderer:null};
  }
  const glRenderer=new WorshipFramesRenderer(canvas,{preserveDrawingBuffer:true,lookup:o.lookup});
  glRenderer.setScene({...o.scene,outputWidth:o.output.width,outputHeight:o.output.height,loopSeconds:o.output.loopSeconds,fps:o.output.fps});
  return {renderer:glRenderer,glRenderer};
}
/**
 * Verified against pinned mp4-muxer 5.2.2 build/mp4-muxer.mjs:
 * - firstTimestampBehavior='strict' enforces first DTS/PTS zero; 'offset' rebases it.
 * - frameRate must be an integer, and becomes track.timescale (createVideoTrack).
 *   Passing fps.num deliberately makes each sample delta fps.den ticks. Both raw
 *   timestamps and durations are recomputed from the frame index, not accumulated.
 *   Atom regression tests prove mdhd=30000/60000 and one stts entry, delta=1001.
 * - fastStart='in-memory' buffers media; false writes mdat before moov and streams.
 * - colr is emitted from decoderConfig.colorSpace. Both profiles use limited
 *   range and the BT.709 primaries and matrix. Set the transfer when constructing
 *   I420 planes, then verify the encoder metadata before muxing. Video uses
 *   nclx 1/1/1 and Screen uses 1/13/1. Browser tests read both from real files.
 */
export async function exportLoopMp4(o: ExportOptions): Promise<ExportResult> {
  validateOutput(o.output,true);checkAbort(o.signal);
  if(!avcCodecString(o.output.width,o.output.height,o.output.fps.num,o.output.fps.den,o.output.bitrate,'64')&&!avcCodecString(o.output.width,o.output.height,o.output.fps.num,o.output.fps.den,o.output.bitrate,'4d'))throw new Error('This canvas, frame rate, or bitrate exceeds portable H.264 Level 5.2 limits.');
  if(typeof document==='undefined')throw new Error('Browser canvas export is unavailable');
  const canvas=document.createElement('canvas');canvas.width=o.output.width;canvas.height=o.output.height;
  let glRenderer: WorshipFramesRenderer|null=null,encoder:VideoEncoder|undefined,writable=o.writable;
  let wake:WakeLockSentinel|undefined,wakeRefresh:Promise<void>|undefined;
  let wakeClosed=false,tabHidden=document.hidden,error:unknown=null;
  const refreshWake=():Promise<void>=>{
    wakeRefresh??=(async()=>{
      const previous=wake;wake=undefined;
      await releaseWakeLock(previous);
      if(wakeClosed||tabHidden||o.signal?.aborted)return;
      const acquired=await acquireWakeLock(o.signal);
      if(wakeClosed||tabHidden||o.signal?.aborted)await releaseWakeLock(acquired);
      else wake=acquired;
    })().catch(()=>{/* Optional feature. */}).finally(()=>{wakeRefresh=undefined;});
    return wakeRefresh;
  };
  const visibility=():void=>{
    tabHidden=document.hidden;
    if(!tabHidden&&!o.signal?.aborted)void refreshWake();
  };
  const onAbort=():void=>{if(encoder&&encoder.state!=='closed')encoder.close();};
  document.addEventListener('visibilitychange',visibility);o.signal?.addEventListener('abort',onAbort,{once:true});
  try{
    await refreshWake();checkAbort(o.signal);
    if(!writable&&o.fileHandle)writable=await acquireWritable(o.fileHandle,o.signal);
    const built=makeRenderer(o,canvas,'mp4');glRenderer=built.glRenderer;const renderer=built.renderer;
    const probe=o.probe?.ok&&matchesVideoProbe(o.probe,o.output)?o.probe:await probeH264(o.output,renderer,o.signal);
    if(!probe.ok)throw new Error(probe.reason);checkAbort(o.signal);renderer.setCodec?.(probe.codec);
    const n=computeTotalFrames(o.output.loopSeconds,o.output.fps),duration=computeExactDuration(n,o.output.fps);
    const estimatedBytes=o.output.bitrate*duration/8;
    if(!writable&&estimatedBytes>1_500_000_000)throw new Error('This export may exceed browser memory. Choose a disk file or reduce duration or bitrate.');
    checkAbort(o.signal);
    let byteLength=0,writes=Promise.resolve(),writeError:unknown=null;
    const target=writable?new StreamTarget({chunked:true,chunkSize:4*1024*1024,onData:(data,position)=>{
      byteLength=Math.max(byteLength,position+data.byteLength);const copy=new Uint8Array(data);
      writes=writes.then(()=>writable!.write({type:'write',position,data:copy})).catch(e=>{writeError=e;});
    }}):new ArrayBufferTarget();
    const muxer=new Muxer({target,video:{codec:'avc',width:o.output.width,height:o.output.height,frameRate:o.output.fps.num},fastStart:writable?false:'in-memory',firstTimestampBehavior:'strict'});
    let chunks=0,rejectEncoder!: (e:unknown)=>void;
    const encoderFailed=new Promise<never>((_,reject)=>{rejectEncoder=reject;});
    // A rejection can precede a flush/backpressure await; attach a handler immediately.
    void encoderFailed.catch(()=>{});
    let decoderConfig: VideoDecoderConfig | undefined;
    encoder=new VideoEncoder({output:(chunk,meta)=>{
      try{
        const metadata=videoMetadata(meta,o.output.videoTransfer,decoderConfig);
        if(metadata?.decoderConfig)decoderConfig=metadata.decoderConfig;
        const sourceK=Math.round(chunk.timestamp*o.output.fps.num/(1_000_000*o.output.fps.den));
        if(sourceK<AVC_WARMUP_FRAMES)return;
        const k=sourceK-AVC_WARMUP_FRAMES;
        if(k!==chunks)throw new Error('Encoder reordered or dropped a frame; export stopped to preserve exact timing.');
        if(chunk.type!=='key')throw new Error('Independent AVC sample is not a keyframe');
        if (!decoderConfig?.description?.byteLength) throw new Error('Missing AVC decoder configuration');
        const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);
        // Exact fractional microseconds are permitted by addVideoChunkRaw. Encoder
        // integer-us timestamps identify k; muxer gets exact rational sample times.
        muxer.addVideoChunkRaw(data,chunk.type,k*1_000_000*o.output.fps.den/o.output.fps.num,1_000_000*o.output.fps.den/o.output.fps.num,chunks===0?{...metadata,decoderConfig}:metadata);
        chunks++;
      }catch(e){error=e;rejectEncoder(e);}
    },error:e=>{error=e;rejectEncoder(e);}});
    encoder.configure(probe.config);
    await warmAvcEncoder(encoder,renderer,o.output,encoderFailed,o.signal);
    const recent: {time:number;frame:number}[]=[];const start=performance.now();
    const pixels=o.output.width*o.output.height;
    const rgbaBuf=new Uint8Array(pixels*4),i420Buf=new Uint8Array(pixels+(pixels>>1));
    for(let k=0;k<n;k++){
      checkAbort(o.signal);if(error)throw error;if(writeError)throw writeError;
      if(glRenderer?.contextLost)throw new Error('Graphics context was reset during export. Please retry.');
      renderer.render(k);
      const frame=captureVideoFrame(renderer,o.output,AVC_WARMUP_FRAMES+k,rgbaBuf,i420Buf);
      try{encoder.encode(frame,{keyFrame:true});}finally{frame.close();}
      await bounded(Promise.race([encoder.flush(),encoderFailed]),30000,o.signal);
      if(error)throw error;
      if(chunks!==k+1)throw new Error('Independent AVC encoder dropped or duplicated a sample');
      const now=performance.now();recent.push({time:now,frame:k+1});while(recent.length>1&&recent[1]!.time<now-5000)recent.shift();
      const first=recent[0]!,elapsed=(now-first.time)/1000;
      const fps=elapsed>0?(k+1-first.frame)/elapsed:(k+1)/Math.max(0.001,(now-start)/1000);
      o.onProgress?.({frame:k+1,totalFrames:n,percent:(k+1)/n*100,fps,etaSeconds:(n-k-1)/Math.max(fps,0.001),tabHidden});
      // Yield to cancellation/UI every frame; each flushed sample bounds memory.
      await bounded(writes,30000,o.signal);
      if(k%4===0)await yieldToHost(o.signal);
    }
    // Each retained sample has already been flushed; pre-roll is never muxed.
    checkAbort(o.signal);if(error)throw error;
    if(chunks!==n||!decoderConfig?.description?.byteLength)throw new Error('Encoder output is incomplete or missing its AVC decoder configuration');
    muxer.finalize();await bounded(writes,30000,o.signal);if(writeError)throw writeError;checkAbort(o.signal);
    const blob=target instanceof ArrayBufferTarget?new Blob([target.buffer],{type:'video/mp4'}):null;
    if(blob)byteLength=blob.size;
    // Build/hash sidecars before closing the stream so failures can still abort it.
    const exported=await buildExportResult(o,blob,byteLength,probe.codec,probe.path,'mp4');checkAbort(o.signal);
    if(writable){await bounded(writable.close(),30000,o.signal);writable=undefined;}
    checkAbort(o.signal);
    return exported;
  }catch(e){if(writable){try{await writable.abort(e);}catch{/* preserve original error */}writable=undefined;}checkAbort(o.signal);throw e;}
  finally{
    wakeClosed=true;
    document.removeEventListener('visibilitychange',visibility);o.signal?.removeEventListener('abort',onAbort);
    await releaseWakeLock(wake);
    if(encoder&&encoder.state!=='closed')encoder.close();
    glRenderer?.dispose(true);
    // Also covers a constructor/program-build exception before renderer assignment.
    if(!glRenderer&&o.mode!=='test-card')(canvas.getContext('webgl2') as WebGL2RenderingContext|null)?.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.width=1;canvas.height=1;
  }
}
export function matchesVideoProbe(p: Extract<ProbeResult,{ok:true}>,o:OutputSpec):boolean {
  return (p.videoTransfer ?? 'bt709') === (o.videoTransfer ?? 'bt709') &&
    p.config.width===o.width&&p.config.height===o.height&&p.config.bitrate===o.bitrate&&p.config.framerate===o.fps.num/o.fps.den;
}
function yieldToHost(signal?:AbortSignal):Promise<void>{
  checkAbort(signal);
  if(typeof MessageChannel==='undefined')return bounded(new Promise<void>(resolve=>setTimeout(resolve,0)),30000,signal);
  return new Promise((resolve,reject)=>{
    const channel=new MessageChannel();
    const cleanup=():void=>{channel.port1.close();channel.port2.close();signal?.removeEventListener('abort',abort);};
    const abort=():void=>{cleanup();reject(abortError());};
    channel.port1.onmessage=()=>{cleanup();resolve();};
    signal?.addEventListener('abort',abort,{once:true});channel.port2.postMessage(0);
  });
}
async function acquireWritable(handle:FileSystemFileHandle,signal?:AbortSignal):Promise<FileSystemWritableFileStream>{
  let active=true;
  const pending=handle.createWritable().then(stream=>{if(!active)void stream.abort(abortError()).catch(()=>{});return stream;});
  try{return await bounded(pending,30000,signal);}finally{active=false;}
}
async function acquireWakeLock(signal?: AbortSignal):Promise<WakeLockSentinel|undefined>{
  if(typeof navigator==='undefined'||!navigator.wakeLock)return undefined;
  let active=true;
  const pending=navigator.wakeLock.request('screen').then(s=>{if(!active)void releaseWakeLock(s);return s;});
  try{return await bounded(pending,5000,signal);}finally{active=false;}
}
async function releaseWakeLock(wake?: WakeLockSentinel):Promise<void>{
  try{if(wake&&!wake.released)await wake.release();}catch{/* Already released by the browser. */}
}
export async function exportStillPng(o: ExportOptions): Promise<ExportResult> {
  validateOutput(o.output,false);checkAbort(o.signal);
  const requested = o.frameIndex === undefined ? 0 : o.frameIndex;
  if (!Number.isSafeInteger(requested)) throw new RangeError('Invalid PNG frame index');
  const frames = computeTotalFrames(o.output.loopSeconds, o.output.fps);
  // A PNG calibration card omits the moving sweep and frame clock.
  const fixed = o.mode === 'test-card' || o.scene.design.speed === 0;
  const frameIndex = fixed ? 0 : ((requested % frames) + frames) % frames;
  const options: ExportOptions = { ...o, frameIndex, output: { ...o.output, format: 'png' } };
  if(typeof document==='undefined')throw new Error('Browser canvas export is unavailable');
  const canvas=document.createElement('canvas');canvas.width=o.output.width;canvas.height=o.output.height;
  let glRenderer:WorshipFramesRenderer|null=null;
  try{
    const built=makeRenderer(options,canvas);glRenderer=built.glRenderer;built.renderer.render(frameIndex);
    const blob=await bounded(new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('PNG encoding failed')),'image/png')),30000,o.signal);
    if(glRenderer?.contextLost)throw new Error('Graphics context was reset during PNG export');
    const exported=await buildExportResult(options,blob,blob.size,'png','still','png');checkAbort(o.signal);return exported;
  }finally{glRenderer?.dispose(true);if(!glRenderer&&o.mode!=='test-card')(canvas.getContext('webgl2') as WebGL2RenderingContext|null)?.getExtension('WEBGL_lose_context')?.loseContext();canvas.width=1;canvas.height=1;}
}
export function buildDiagnosticsSnapshot(renderer: WorshipFramesRenderer|null,output:OutputSpec,probe:ProbeResult|null=null,lastError:string|null=null,engineVersion:string=ENGINE_VERSION):DiagnosticsSnapshot {
  return {timestamp:new Date().toISOString(),engineVersion,userAgent:typeof navigator==='undefined'?'unavailable':navigator.userAgent,webgl2:!!renderer,gpuRenderer:renderer?.gpuRenderer??'unavailable',maxTextureSize:renderer?.maxTextureSize??0,maxRenderbufferSize:renderer?.maxRenderbufferSize??0,supportsFloatFbo:renderer?.supportsFloatFbo??false,supportsWebCodecs:typeof VideoEncoder!=='undefined',output:structuredClone(output),probe,lastError};
}
