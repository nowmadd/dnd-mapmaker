/** Loads each image URL once and notifies listeners when one finishes, so the canvas can redraw. */

type Entry = { img: HTMLImageElement; status: 'loading' | 'ok' | 'error'; promise: Promise<void> };

const cache = new Map<string, Entry>();
const listeners = new Set<() => void>();

function load(url: string): Entry {
  let e = cache.get(url);
  if (e) return e;
  const img = new Image();
  img.crossOrigin = 'anonymous'; // keeps the canvas exportable
  const entry: Entry = { img, status: 'loading', promise: Promise.resolve() };
  entry.promise = new Promise<void>((resolve) => {
    img.onload = () => {
      entry.status = 'ok';
      resolve();
      listeners.forEach((l) => l());
    };
    img.onerror = () => {
      entry.status = 'error';
      resolve();
      listeners.forEach((l) => l());
    };
  });
  img.src = url;
  cache.set(url, entry);
  return entry;
}

/** The image if loaded, 'loading' while pending, 'error' if it failed (e.g. deleted asset). */
export function getImage(url: string): HTMLImageElement | 'loading' | 'error' {
  const e = load(url);
  return e.status === 'ok' ? e.img : e.status;
}

export function loadAll(urls: Iterable<string>): Promise<void> {
  return Promise.all([...new Set(urls)].map((u) => load(u).promise)).then(() => undefined);
}

export function onImageLoaded(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
