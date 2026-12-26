// SPDX-License-Identifier: Apache-2.0
// Both browser checks use Chrome's private, null-delimited debugging pipe.
// Reject outstanding and future requests if Chrome exits during a transfer.
export function browserPipe(chrome, onEvent) {
  let buffer = '', next = 0, failure;
  const pending = new Map();
  function stop(error) {
    failure ??= error;
    for (const request of pending.values()) request.reject(failure);
    pending.clear();
  }
  chrome.once('error', stop);
  chrome.once('exit', (code, signal) => stop(new Error(`Chrome exited (${code ?? signal})`)));
  chrome.stdio[3].on('error', stop);
  chrome.stdio[4].on('error', stop);
  chrome.stdio[4].setEncoding('utf8').on('data', chunk => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\0')) >= 0) {
      const raw = buffer.slice(0, end);
      buffer = buffer.slice(end + 1);
      if (!raw) continue;
      const message = JSON.parse(raw);
      const key = message.method === 'Page.loadEventFired' ? message.sessionId : message.id;
      const request = pending.get(key);
      if (request) {
        pending.delete(key);
        if (message.error) request.reject(new Error(JSON.stringify(message.error)));
        else request.resolve(message.result);
      }
      if (message.method) onEvent(message);
    }
  });
  function cdp(method, params = {}, sessionId) {
    if (failure) return Promise.reject(failure);
    return new Promise((resolve, reject) => {
      const id = ++next;
      pending.set(id, { resolve, reject });
      chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
  }
  async function openPage(url) {
    const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
    await cdp('Page.enable', {}, sessionId);
    const loaded = new Promise((resolve, reject) => pending.set(sessionId, { resolve, reject }));
    await Promise.all([loaded, cdp('Page.navigate', { url }, sessionId)]);
    return { targetId, sessionId };
  }
  return { cdp, openPage, stop };
}

// The page and worker each embed the complete artwork. Passing both as
// one CDP expression multiplies their size during JSON encoding, transport
// and script compilation. Copy bounded pieces as data, never as source.
export async function loadBundle(cdp, sessionId, bytes, worker = false) {
  const call = async (method, params) => {
    const { result, exceptionDetails } = await cdp(method, params, sessionId);
    if (exceptionDetails) throw new Error(JSON.stringify(exceptionDetails));
    return result;
  };
  const { objectId } = await call('Runtime.evaluate', { expression: '[]' });
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    const size = 512 * 1024;
    for (let offset = 0; offset < bytes.length; offset += size) {
      const end = offset + size;
      const value = decoder.decode(bytes.subarray(offset, end), { stream: end < bytes.length });
      await call('Runtime.callFunctionOn', {
        objectId, functionDeclaration: 'function(piece) { this.push(piece); }', arguments: [{ value }],
      });
    }
    const result = await call('Runtime.callFunctionOn', {
      objectId, functionDeclaration: install.toString(), arguments: [{ value: worker }],
      awaitPromise: true, returnByValue: true,
    });
    return result.value;
  } finally {
    // A dead page has already dropped its objects. Preserve the original error.
    await cdp('Runtime.releaseObject', { objectId }, sessionId).catch(() => {});
  }
}

// Runs in the page. The worker test owns its URL until its exports finish.
async function install(worker) {
  const url = URL.createObjectURL(new Blob(this, { type: 'text/javascript;charset=utf-8' }));
  this.length = 0;
  if (worker) return url;
  const script = document.createElement('script');
  // The empty file document can otherwise default to Windows-1252.
  script.charset = 'utf-8';
  let failure;
  const capture = event => { failure = event.error ?? new Error(event.message); };
  try {
    // Top-level script exceptions fire on the window, even on a successful load.
    window.addEventListener('error', capture);
    await new Promise((resolve, reject) => {
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Could not load the engine bundle'));
      script.src = url;
      document.head.append(script);
    });
    if (failure) throw failure;
  } finally {
    window.removeEventListener('error', capture);
    script.remove();
    URL.revokeObjectURL(url);
  }
}
