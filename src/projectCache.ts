import Parser from "./project.worker?worker&inline";
import { boardBytes } from "./boardFile";
import type { Pcb } from "./epro";
import type { BoardFile, Work } from "./lab";

// Scope both decoded geometry and concurrent requests to this page lifetime.
type Entry = { source: string; promise: Promise<Pcb>; board?: Pcb };
const cache = new Map<string, Entry>();
const limit = 6;

export function firstWork(works: Work[]) {
  return (
    works.find((w) => w.featured && w.attachment) ??
    works.find((w) => w.attachment) ??
    works.find((w) => w.featured) ??
    works[0]
  );
}

async function decode(file: BoardFile) {
  const bytes = await boardBytes(file);
  let worker: Worker;
  // Keep the verified bytes available for browsers that block inline workers.
  const fallback = async () => (await import("./epro")).parseProject(bytes);
  try {
    worker = new Parser();
  } catch {
    return fallback();
  }
  try {
    return await new Promise<Pcb>((resolve, reject) => {
      worker.onmessage = ({ data }) =>
        data.board ? resolve(data.board) : reject(Error(data.error));
      worker.onerror = (e) => {
        e.preventDefault();
        resolve(fallback());
      };
      worker.postMessage(bytes);
    });
  } finally {
    worker.terminate();
  }
}

export function cachedBoard(file: BoardFile) {
  const entry = cache.get(file.sha256);
  return entry?.source === file.data ? entry.board : undefined;
}

export function loadBoard(file: BoardFile) {
  const key = file.sha256;
  const hit = cache.get(key);
  if (hit?.source === file.data) {
    cache.delete(key);
    cache.set(key, hit);
    return hit.promise;
  }
  const next: Entry = { source: file.data, promise: decode(file) };
  cache.set(key, next);
  if (cache.size > limit) cache.delete(cache.keys().next().value);
  next.promise.then(
    (board) => {
      next.board = board;
    },
    () => {
      // A transient failure must not poison subsequent opens.
      if (cache.get(key) === next) cache.delete(key);
    },
  );
  return next.promise;
}

export function prepareBoards(works: Work[] = []) {
  const files = works.flatMap((w) => (w.attachment ? [w.attachment] : []));
  for (const [key, entry] of cache) {
    if (!files.some((f) => f.sha256 === key && f.data === entry.source))
      cache.delete(key);
  }
  const first = firstWork(works)?.attachment;
  if (
    !first ||
    (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection?.saveData
  )
    return;
  const queue = [first, ...files.filter((f) => f !== first)].slice(0, 4);
  let stopped = false;
  // Stagger attachment reads so foreground requests and boot rendering take priority.
  async function warm() {
    if (stopped || document.hidden) return;
    const file = queue.shift();
    if (!file) return;
    try {
      await loadBoard(file);
    } catch {
      /* Show errors only on explicit open. */
    }
    if (!stopped && queue.length) timer = window.setTimeout(warm, 100);
  }
  let timer = window.setTimeout(warm, 180);
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
