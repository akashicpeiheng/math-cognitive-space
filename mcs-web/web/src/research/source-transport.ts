import type { SourceTransport } from './source-requests.ts';

/** A single request owns a dedicated, same-origin worker and its fetch. Only
 * that script receives the narrow connect-src exception. Do not use a blob,
 * a shared worker pool, a main-thread fetch or a server fallback. */
export const requestSource: SourceTransport = (job, signal) => new Promise((resolve, reject) => {
  signal.throwIfAborted();
  const worker = new Worker(new URL('./source-request.worker.ts', import.meta.url), {
    type: 'module', credentials: 'omit',
  });
  function close() {
    signal.removeEventListener('abort', abort);
    worker.onmessage = worker.onmessageerror = worker.onerror = null;
    worker.terminate();
  }
  function abort() {
    close();
    reject(signal.reason);
  }
  function fail() {
    close();
    reject(new Error('Source worker unavailable'));
  }
  worker.onmessage = ({ data }) => {
    if (signal.aborted) return abort();
    if (data?.ok !== true) return fail();
    close();
    resolve(data.value);
  };
  worker.onmessageerror = worker.onerror = fail;
  signal.addEventListener('abort', abort, { once: true });
  try { worker.postMessage(job); }
  catch { fail(); }
});
