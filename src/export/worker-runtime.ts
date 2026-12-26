// SPDX-License-Identifier: Apache-2.0
import { exportFastMp4 } from './fast-mp4-pipeline.js';
import type { Mp4WorkerReply, Mp4WorkerRequest } from './worker-export-bridge.js';

// Dedicated-worker bundle only. A fresh worker owns one export and one renderer.
if (typeof document === 'undefined' && typeof self !== 'undefined' && 'postMessage' in self) {
  const send = (value: Mp4WorkerReply) => self.postMessage(value);
  const controller = new AbortController();
  let busy = false;
  self.addEventListener('message',async ({data}: MessageEvent<Mp4WorkerRequest>) => {
    if (data.type === 'abort') { controller.abort(); return; }
    if (data.type !== 'start' || busy) return;
    busy = true;
    try {
      let last = -Infinity;
      const result = await exportFastMp4({...data.options,signal:controller.signal,onProgress:progress => {
        const now = performance.now();
        if (now-last >= 100 || progress.frame === progress.totalFrames) { send({type:'progress',progress}); last=now; }
      }});
      send({type:'done',result});
    } catch (error) {
      send({type:'error',name:error instanceof Error ? error.name : 'Error',message:error instanceof Error ? error.message : String(error)});
    }
  });
  let supported = false;
  try {
    const gl = new OffscreenCanvas(2,2).getContext('webgl2');
    supported = !!gl && typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { /* Window retries when worker WebGL2 is unavailable. */ }
  send({type:'ready',supported});
}
