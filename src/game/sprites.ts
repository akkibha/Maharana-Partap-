import { SPRITE_ASSETS, type SpriteKey } from './types';

export interface ProcessedSprite {
  canvas: HTMLCanvasElement;
  flashCanvas: HTMLCanvasElement;
  width: number;
  height: number;
  nativeFacing: 1 | -1;
}

const spriteCache = new Map<SpriteKey, ProcessedSprite>();
const pendingLoads = new Map<SpriteKey, Promise<ProcessedSprite | null>>();

function removeWhiteBackground(img: HTMLImageElement, nativeFacing: 1 | -1): ProcessedSprite {
  // Normalize working resolution for crisp 60fps canvas blitting + fast pixel processing
  const maxDim = 560;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  if (!wctx) {
    return { canvas: work, flashCanvas: work, width: w, height: h, nativeFacing };
  }

  wctx.drawImage(img, 0, 0, w, h);
  const imgData = wctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // 1) Border-connected BFS flood-fill removing white / near-white low-saturation background
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isBgPixel = (idx: number): boolean => {
    const p = idx * 4;
    const r = d[p];
    const g = d[p + 1];
    const b = d[p + 2];
    const max = r > g ? (r > b ? r : b) : g > b ? g : b;
    const min = r < g ? (r < b ? r : b) : g < b ? g : b;
    const sat = max - min;
    return min >= 220 && sat <= 32;
  };

  const pushIfBg = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    if (isBgPixel(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfBg(0, y);
    pushIfBg(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    d[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) pushIfBg(x - 1, y);
    if (x < w - 1) pushIfBg(x + 1, y);
    if (y > 0) pushIfBg(x, y - 1);
    if (y < h - 1) pushIfBg(x, y + 1);
  }

  // 2) Clear trapped pure-white interior islands (gaps between legs, bowstrings, reins, capes)
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    if (d[p + 3] === 0) continue;
    const r = d[p];
    const g = d[p + 1];
    const b = d[p + 2];
    const max = r > g ? (r > b ? r : b) : g > b ? g : b;
    const min = r < g ? (r < b ? r : b) : g < b ? g : b;
    if (min >= 244 && max - min <= 12) {
      d[p + 3] = 0;
    }
  }

  // 3) Softly feather white anti-aliased edge pixels touching transparency
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (d[p + 3] === 0) continue;
      const touchesAlpha =
        d[(idx - 1) * 4 + 3] === 0 ||
        d[(idx + 1) * 4 + 3] === 0 ||
        d[(idx - w) * 4 + 3] === 0 ||
        d[(idx + w) * 4 + 3] === 0;
      if (!touchesAlpha) continue;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      const min = r < g ? (r < b ? r : b) : g < b ? g : b;
      const max = r > g ? (r > b ? r : b) : g > b ? g : b;
      if (min > 195 && max - min < 42) {
        const fade = Math.max(0, Math.min(1, (240 - min) / 48));
        d[p + 3] = Math.round(d[p + 3] * fade);
      }
    }
  }

  wctx.putImageData(imgData, 0, 0);

  // 4) Tight crop to opaque character bounds so feet/hooves touch groundY accurately
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return { canvas: work, flashCanvas: work, width: w, height: h, nativeFacing };
  }

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;

  const cropped = document.createElement('canvas');
  cropped.width = cw;
  cropped.height = ch;
  const cctx = cropped.getContext('2d');
  cctx?.drawImage(work, minX, minY, cw, ch, 0, 0, cw, ch);

  // Pre-bake crisp warm-white hit flash silhouette for zero per-frame filter overhead
  const flash = document.createElement('canvas');
  flash.width = cw;
  flash.height = ch;
  const fctx = flash.getContext('2d');
  if (fctx) {
    fctx.drawImage(cropped, 0, 0);
    fctx.globalCompositeOperation = 'source-in';
    fctx.fillStyle = '#fef3c7';
    fctx.fillRect(0, 0, cw, ch);
  }

  return { canvas: cropped, flashCanvas: flash, width: cw, height: ch, nativeFacing };
}

export function loadProcessedSprite(key: SpriteKey): Promise<ProcessedSprite | null> {
  const cached = spriteCache.get(key);
  if (cached) return Promise.resolve(cached);

  const pending = pendingLoads.get(key);
  if (pending) return pending;

  const def = SPRITE_ASSETS[key];
  const promise = new Promise<ProcessedSprite | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const processed = removeWhiteBackground(img, def.nativeFacing);
        spriteCache.set(key, processed);
        resolve(processed);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = def.url;
  });

  pendingLoads.set(key, promise);
  return promise;
}

export function getCachedSprite(key: SpriteKey): ProcessedSprite | null {
  return spriteCache.get(key) || null;
}

export function preloadAllGameSprites(): Promise<Array<ProcessedSprite | null>> {
  const keys = Object.keys(SPRITE_ASSETS) as SpriteKey[];
  return Promise.all(keys.map((k) => loadProcessedSprite(k)));
}
