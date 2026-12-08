import { Worker } from 'node:worker_threads';

function query(database, period, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new Error('ADMIN_ANALYTICS_UNAVAILABLE')); return; }
    const worker = new Worker(new URL('./admin-room-analytics-worker.mjs', import.meta.url), {
      workerData: { database, period },
    });
    const stop = () => { void worker.terminate(); };
    const timeout = setTimeout(stop, 10_000);
    timeout.unref();
    signal.addEventListener('abort', stop, { once: true });
    let report;
    worker.once('message', value => { report = value; });
    worker.once('error', reject);
    worker.once('exit', code => {
      clearTimeout(timeout);
      signal.removeEventListener('abort', stop);
      if (code === 0 && report && !signal.aborted) resolve(report);
      else reject(new Error('ADMIN_ANALYTICS_UNAVAILABLE'));
    });
    worker.unref();
  });
}

export function createRoomAnalyticsReader(database) {
  const pending = new Map();
  const controller = new AbortController();
  let queue = Promise.resolve();
  const read = period => {
    if (controller.signal.aborted) return Promise.reject(new Error('ADMIN_ANALYTICS_UNAVAILABLE'));
    const existing = pending.get(period);
    if (existing) return existing;
    const result = queue.then(() => query(database, period, controller.signal)).finally(() => pending.delete(period));
    pending.set(period, result);
    queue = result.catch(() => {});
    return result;
  };
  read.close = () => {
    controller.abort();
    return queue;
  };
  return read;
}
