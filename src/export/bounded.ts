// SPDX-License-Identifier: Apache-2.0
export function abortError(): DOMException { return new DOMException('Export cancelled', 'AbortError'); }
export function checkAbort(signal?: AbortSignal): void { if (signal?.aborted) throw abortError(); }
/** Each asset or encoder wait has cancellation and a finite lifetime. */
export async function bounded<T>(promise: Promise<T>, timeoutMs: number, signal?: AbortSignal, label = 'Encoder'): Promise<T> {
  checkAbort(signal);
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let abort: (() => void) | undefined;
  try {
    return await Promise.race([promise, new Promise<never>((_, reject) => {
      timeout = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs/1000}s`)), timeoutMs);
      abort = () => reject(abortError()); signal?.addEventListener('abort',abort,{once:true});
    })]);
  } finally { if(timeout)clearTimeout(timeout); if(abort)signal?.removeEventListener('abort',abort); }
}
