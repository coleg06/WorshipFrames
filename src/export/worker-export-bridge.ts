// SPDX-License-Identifier: Apache-2.0
import { exportFastMp4, type FastOptions } from './fast-mp4-pipeline.js';
import type { ExportProgress, ExportResult } from '../types.js';

type Job = Omit<FastOptions,'signal'|'onProgress'|'fileHandle'|'writable'>;
export type Mp4WorkerRequest = {type:'start'; options:Job} | {type:'abort'};
export type Mp4WorkerReply = {type:'ready'; supported:boolean} | {type:'progress'; progress:ExportProgress}
  | {type:'done'; result:ExportResult} | {type:'error'; name:string; message:string};

/** Start a dedicated worker that imports @worshipframes/engine/export-worker. */
export async function exportMp4WithWorker(options: FastOptions, createWorker: () => Worker): Promise<ExportResult> {
  options.signal?.throwIfAborted();
  if (typeof Worker === 'undefined' || options.writable || options.fileHandle || options.mode === 'test-card') return exportFastMp4(options);
  const {signal,onProgress,writable,fileHandle,...job} = options;
  let worker: Worker;
  try { worker = createWorker(); } catch { return exportFastMp4(options); }
  let started = false, startup: ReturnType<typeof setTimeout> | undefined;
  let abortTimer: ReturnType<typeof setTimeout> | undefined, abort: (() => void) | undefined;
  let result: ExportResult | undefined;
  try {
    result = await new Promise<ExportResult | undefined>((resolve,reject) => {
      startup = setTimeout(() => resolve(undefined),10000);
      abort = () => {
        if (!started) { reject(signal?.reason); return; }
        worker.postMessage({type:'abort'} satisfies Mp4WorkerRequest);
        abortTimer = setTimeout(() => reject(signal?.reason),2000);
      };
      signal?.addEventListener('abort',abort,{once:true});
      worker.onerror = event => started ? reject(new Error(event.message)) : resolve(undefined);
      worker.onmessageerror = () => reject(new Error('Invalid export worker message'));
      worker.onmessage = ({data}: MessageEvent<Mp4WorkerReply>) => {
        try {
          if (signal?.aborted) {
            if (!started || data.type === 'done' || data.type === 'error') reject(signal.reason);
            return;
          }
          switch (data.type) {
            case 'ready':
              clearTimeout(startup);
              if (!data.supported) { resolve(undefined); break; }
              worker.postMessage({type:'start',options:job} satisfies Mp4WorkerRequest);
              started = true;
              break;
            case 'progress': onProgress?.(data.progress); break;
            case 'done': resolve(data.result); break;
            case 'error': reject(new DOMException(data.message,data.name)); break;
          }
        } catch (error) { reject(error); }
      };
    });
  } finally {
    clearTimeout(startup); clearTimeout(abortTimer);
    if (abort) signal?.removeEventListener('abort',abort);
    worker.terminate();
  }
  signal?.throwIfAborted();
  return result ?? exportFastMp4(options);
}
