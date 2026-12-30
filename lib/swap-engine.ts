// The free clothes swap, computed in the browser on the visitor's own device.
// Nothing leaves the page: the person photo is read, its clothing area is found from the
// picture itself (skin and background are excluded; what is left below the head is clothing),
// the garment is cut from its own background, cover-fitted into that area with a feathered edge
// and drawn over the original. Face, pose and background are never touched.

export type Box = { x: number; y: number; w: number; h: number };
export type Picture = { canvas: HTMLCanvasElement; width: number; height: number };

export const MAX_EDGE = 1600;
export const MAX_FILE_BYTES = 15 * 1024 * 1024;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif", "image/bmp"];

export function isImageFile(file: File): boolean {
  return file.type.startsWith("image/") || /\.(jpe?g|png|webp|avif|gif|bmp)$/i.test(file.name);
}

export function isSupportedImage(file: File): boolean {
  return IMAGE_TYPES.includes(file.type) || /\.(jpe?g|png|webp|avif|gif|bmp)$/i.test(file.name);
}

export function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/** Decodes a picture and scales it to at most `maxEdge` on its long edge. Throws when it cannot be opened. */
export async function loadPicture(file: Blob, maxEdge = MAX_EDGE): Promise<Picture> {
  let source: ImageBitmap | HTMLImageElement;
  try {
    if (typeof createImageBitmap === "function") {
      source = await createImageBitmap(file, { imageOrientation: "from-image" });
    } else {
      source = await loadWithImageElement(file);
    }
  } catch {
    source = await loadWithImageElement(file);
  }
  const sw = source.width;
  const sh = source.height;
  if (!sw || !sh) throw new Error("unreadable");
  const ratio = Math.min(1, maxEdge / Math.max(sw, sh));
  const canvas = makeCanvas(sw * ratio, sh * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  if ("close" in source && typeof source.close === "function") source.close();
  else URL.revokeObjectURL((source as HTMLImageElement).src);
  return { canvas, width: canvas.width, height: canvas.height };
}

function loadWithImageElement(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable"));
    };
    img.src = url;
  });
}

type Rgb = [number, number, number];

function isSkin(r: number, g: number, b: number): boolean {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  if (cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173) return true;
  // A softer rule for bright or dim photos.
  return y > 40 && y < 250 && r > g && g > b * 0.85 && r - b > 12 && r - b < 110 && g - b > -5;
}

function key(r: number, g: number, b: number): number {
  return ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
}

/** The colours along a picture's border: the background. */
function backgroundColours(data: Uint8ClampedArray, w: number, h: number): Rgb[] {
  const bins = new Map<number, { sum: Rgb; n: number }>();
  const add = (i: number) => {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const k = key(r, g, b);
    const bin = bins.get(k);
    if (bin) {
      bin.sum[0] += r;
      bin.sum[1] += g;
      bin.sum[2] += b;
      bin.n += 1;
    } else bins.set(k, { sum: [r, g, b], n: 1 });
  };
  const step = Math.max(1, Math.floor(w / 64));
  for (let x = 0; x < w; x += step) {
    add((0 * w + x) * 4);
    add(((h - 1) * w + x) * 4);
  }
  const stepY = Math.max(1, Math.floor(h / 64));
  for (let y = 0; y < h; y += stepY) {
    add((y * w + 0) * 4);
    add((y * w + (w - 1)) * 4);
  }
  const sorted = [...bins.values()].sort((a, b) => b.n - a.n);
  const total = sorted.reduce((n, bin) => n + bin.n, 0);
  const out: Rgb[] = [];
  let covered = 0;
  for (const bin of sorted) {
    out.push([bin.sum[0] / bin.n, bin.sum[1] / bin.n, bin.sum[2] / bin.n]);
    covered += bin.n;
    if (covered / total >= 0.6 || out.length >= 4) break;
  }
  return out;
}

function nearColour(r: number, g: number, b: number, colours: Rgb[], tolerance: number): boolean {
  for (const [br, bg, bb] of colours) {
    const dr = r - br;
    const dg = g - bg;
    const db = b - bb;
    if (dr * dr + dg * dg + db * db < tolerance * tolerance) return true;
  }
  return false;
}

function analysisCopy(picture: Picture): { data: Uint8ClampedArray; w: number; h: number } {
  const ratio = 240 / Math.max(picture.width, picture.height);
  const w = Math.max(1, Math.round(picture.width * ratio));
  const h = Math.max(1, Math.round(picture.height * ratio));
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("unreadable");
  ctx.drawImage(picture.canvas, 0, 0, w, h);
  return { data: ctx.getImageData(0, 0, w, h).data, w, h };
}

/**
 * Where the clothing is on the person: the silhouette's rows below the head whose pixels are neither
 * skin nor background. When no person is found (a flat lay, a drawing), the middle of the picture
 * is used so that any two pictures still give a result.
 */
/**
 * The figure's own pixels: not background, plus background-coloured holes inside the
 * silhouette's own row extent — a pale garment on a pale ground would otherwise vanish,
 * shrinking the clothing box to the hair and the props. 1 silhouette, 2 skin.
 */
function figureWithHoles(data: Uint8ClampedArray, w: number, h: number, bg: Rgb[], tol: number): { figure: Uint8Array; top: number; bottom: number } {
  const figure = new Uint8Array(w * h);
  const minX = new Int32Array(h).fill(w);
  const maxX = new Int32Array(h).fill(-1);
  const count = new Int32Array(h);
  let top = -1;
  let bottom = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] < 128) continue;
      if (nearColour(data[i], data[i + 1], data[i + 2], bg, tol)) continue;
      figure[y * w + x] = isSkin(data[i], data[i + 1], data[i + 2]) ? 2 : 1;
      count[y] += 1;
      if (x < minX[y]) minX[y] = x;
      if (x > maxX[y]) maxX[y] = x;
      if (top < 0) top = y;
      bottom = y;
    }
  }
  const least = Math.max(3, Math.round(w * 0.015));
  for (let y = 0; y < h; y++) {
    if (maxX[y] < 0 || count[y] < least) continue;
    const span = maxX[y] - minX[y];
    // A row of stray specks (props, shadows) far apart must not smear the fill across the frame.
    if (span > w * 0.92 && count[y] * 4 < span) continue;
    for (let x = minX[y]; x <= maxX[y]; x++) {
      if (figure[y * w + x]) continue;
      const i = (y * w + x) * 4;
      if (data[i + 3] < 128) continue;
      figure[y * w + x] = isSkin(data[i], data[i + 1], data[i + 2]) ? 2 : 1;
    }
  }
  return { figure, top, bottom };
}

export function locateClothing(person: Picture): Box {
  const { data, w, h } = analysisCopy(person);
  const bg = backgroundColours(data, w, h);
  const { figure, top, bottom } = figureWithHoles(data, w, h, bg, 34);
  if (top < 0 || bottom - top < h * 0.12) return { x: person.width * 0.2, y: person.height * 0.2, w: person.width * 0.6, h: person.height * 0.62 };

  // Reclassify clothing against the skin found on the figure (handles warm backgrounds and dim light).
  let skinR = 0;
  let skinG = 0;
  let skinB = 0;
  let skinN = 0;
  for (let p = 0; p < figure.length; p++) {
    if (figure[p] !== 2) continue;
    const i = p * 4;
    skinR += data[i];
    skinG += data[i + 1];
    skinB += data[i + 2];
    skinN += 1;
  }
  if (skinN > 0) {
    skinR /= skinN;
    skinG /= skinN;
    skinB /= skinN;
    for (let p = 0; p < figure.length; p++) {
      if (figure[p] !== 1) continue;
      const i = p * 4;
      if (nearColour(data[i], data[i + 1], data[i + 2], [[skinR, skinG, skinB]], 46)) figure[p] = 2;
    }
  }

  // The head: the rows from the top where skin makes up most of the figure.
  const perRow = (y: number) => {
    let fig = 0;
    let skin = 0;
    let minX = w;
    let maxX = -1;
    for (let x = 0; x < w; x++) {
      const v = figure[y * w + x];
      if (!v) continue;
      fig += 1;
      if (v === 2) skin += 1;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
    return { fig, skin, minX, maxX };
  };
  let headBottom = top;
  let gaps = 0;
  const headLimit = top + Math.round((bottom - top) * 0.22);
  for (let y = top; y <= Math.min(bottom, headLimit); y++) {
    const row = perRow(y);
    const isHeadRow = row.fig > 0 && row.skin / row.fig >= 0.55;
    if (isHeadRow) {
      headBottom = y;
      gaps = 0;
    } else if (row.fig > 0 && gaps < h * 0.03) {
      gaps += 1;
    } else if (y - top > h * 0.08) {
      break;
    }
  }

  // Seen from behind, or in a silhouette, no row reads as face: the head still takes about the top sixth of a standing figure.
  if (headBottom <= top && bottom - top > h * 0.2) headBottom = top + Math.round((bottom - top) * 0.17);

  const cols = new Int32Array(w);
  let first = -1;
  let last = -1;
  for (let y = headBottom + 1; y <= bottom; y++) {
    let cloth = 0;
    for (let x = 0; x < w; x++) {
      if (figure[y * w + x] !== 1) continue;
      cloth += 1;
      cols[x] += 1;
    }
    if (cloth >= Math.max(3, w * 0.02)) {
      if (first < 0) first = y;
      last = y;
    }
  }
  if (first < 0 || last - first < (bottom - top) * 0.15) {
    const head = perRow(top);
    return {
      x: ((head.minX < 0 ? 0 : head.minX) / w) * person.width,
      y: (top / h) * person.height,
      w: ((head.maxX + 1 - Math.max(0, head.minX)) / w) * person.width,
      h: ((bottom - top) / h) * person.height,
    };
  }
  // A top belongs on the torso: the upper part of the figure under the head, not the legs.
  // The top starts right under the chin, not at the first row the bare arms leave free.
  const torsoRows = (bottom - headBottom) * 0.42;
  if (first - headBottom > (bottom - top) * 0.08) first = headBottom + Math.round((bottom - top) * 0.04);
  if (last - first > torsoRows) {
    last = Math.round(first + torsoRows);
    cols.fill(0);
    for (let y = first; y <= last; y++) {
      for (let x = 0; x < w; x++) if (figure[y * w + x] === 1) cols[x] += 1;
    }
  }
  let x0 = w;
  let x1 = -1;
  for (let x = 0; x < w; x++) {
    if (cols[x] >= 3) {
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
    }
  }
  const sx = person.width / w;
  const sy = person.height / h;
  const box = { x: x0 * sx, y: first * sy, w: (x1 + 1 - x0) * sx, h: (last + 1 - first) * sy };
  // A little room for the garment's own shoulders and hem.
  return { x: box.x - box.w * 0.03, y: box.y - box.h * 0.03, w: box.w * 1.06, h: box.h * 1.06 };
}

/** Removes the garment picture's own background (a flat lay on a plain ground), in place on a copy. */
export function cutOutGarment(garment: Picture): HTMLCanvasElement {
  const { data, w, h } = analysisCopy(garment);
  const bg = backgroundColours(data, w, h);
  const canvas = makeCanvas(garment.width, garment.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return garment.canvas;
  ctx.drawImage(garment.canvas, 0, 0);
  const out = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = out.data;
  const gw = canvas.width;
  const gh = canvas.height;
  for (let y = 0; y < gh; y++) {
    const ay = Math.min(h - 1, Math.floor((y / gh) * h));
    for (let x = 0; x < gw; x++) {
      const ax = Math.min(w - 1, Math.floor((x / gw) * w));
      const s = (ay * w + ax) * 4;
      if (data[s + 3] < 128) continue;
      if (nearColour(data[s], data[s + 1], data[s + 2], bg, 30)) {
        const i = (y * gw + x) * 4;
        d[i + 3] = 0;
      }
    }
  }
  ctx.putImageData(out, 0, 0);
  // Keep only the garment's own extent, so a wide empty ground does not shrink it in the fit.
  let tx0 = gw; let ty0 = gh; let tx1 = -1; let ty1 = -1;
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    if (d[(y * gw + x) * 4 + 3] > 40) { if (x < tx0) tx0 = x; if (x > tx1) tx1 = x; if (y < ty0) ty0 = y; if (y > ty1) ty1 = y; }
  }
  if (tx1 - tx0 < gw * 0.2 || ty1 - ty0 < gh * 0.2) return canvas;
  const pad = Math.round(Math.min(tx1 - tx0, ty1 - ty0) * 0.03);
  const sx0 = Math.max(0, tx0 - pad); const sy0 = Math.max(0, ty0 - pad);
  const sw = Math.min(gw, tx1 + 1 + pad) - sx0; const sh = Math.min(gh, ty1 + 1 + pad) - sy0;
  const trimmed = makeCanvas(sw, sh);
  const tctx = trimmed.getContext("2d");
  if (!tctx) return canvas;
  tctx.drawImage(canvas, sx0, sy0, sw, sh, 0, 0, sw, sh);
  return trimmed;
}

/** The figure's own pixels inside the clothing place (not background): where the cloth may land. */
function figureMask(person: Picture, box: Box): HTMLCanvasElement | null {
  const { data, w, h } = analysisCopy(person);
  const bg = backgroundColours(data, w, h);
  const { figure } = figureWithHoles(data, w, h, bg, 34);
  const small = makeCanvas(w, h);
  const sctx = small.getContext("2d");
  if (!sctx) return null;
  const img = sctx.createImageData(w, h);
  let n = 0;
  const bx0 = (box.x / person.width) * w - 2; const bx1 = ((box.x + box.w) / person.width) * w + 2;
  const by0 = (box.y / person.height) * h - 2; const by1 = ((box.y + box.h) / person.height) * h + 2;
  for (let y = Math.max(0, Math.floor(by0)); y <= Math.min(h - 1, Math.ceil(by1)); y++) {
    for (let x = Math.max(0, Math.floor(bx0)); x <= Math.min(w - 1, Math.ceil(bx1)); x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] < 128) continue;
      if (nearColour(data[i], data[i + 1], data[i + 2], bg, 34)) continue;
      img.data[(y * w + x) * 4 + 3] = 255;
      n += 1;
    }
  }
  const area = Math.max(1, (bx1 - bx0) * (by1 - by0));
  if (n / area < 0.3) return null; // no person found here: the window alone is used
  sctx.putImageData(img, 0, 0);
  const mask = makeCanvas(person.width, person.height);
  const mctx = mask.getContext("2d");
  if (!mctx) return null;
  mctx.imageSmoothingQuality = "high";
  mctx.drawImage(small, 0, 0, mask.width, mask.height);
  return mask;
}

/** Fills `alpha` between 0 and 1 from the blend strength. */
function blendAlpha(alpha: number): number {
  return 0.7 + (Math.min(100, Math.max(20, alpha)) - 20) * (0.3 / 80);
}

/** The person with the garment drawn over the clothing area: the clothing region alone changes. */
export function renderSwap(person: Picture, garmentCanvas: HTMLCanvasElement, box: Box, scale: number, alpha: number, rotation = 0, featherPx = 30, offsetY = 50): HTMLCanvasElement {
  const canvas = makeCanvas(person.width, person.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  ctx.drawImage(person.canvas, 0, 0);

  const s = Math.min(300, Math.max(20, scale)) / 100;
  const bw = box.w * s;
  const bh = box.h * s;
  // Cover-fit: the garment fills the box, cropped.
  const gRatio = garmentCanvas.width / garmentCanvas.height;
  const bRatio = bw / bh;
  let dw = bw;
  let dh = bh;
  if (gRatio > bRatio) dw = bh * gRatio;
  else dh = bw / gRatio;
  const dx = box.x + box.w / 2 - dw / 2;
  const oy = Math.min(90, Math.max(20, offsetY));
  const dy = box.y + box.h * (oy / 100) - dh / 2;

  const layer = makeCanvas(canvas.width, canvas.height);
  const lctx = layer.getContext("2d");
  if (!lctx) throw new Error("unreadable");
  lctx.imageSmoothingQuality = "high";
  const deg = Math.min(45, Math.max(-45, rotation));
  if (deg) {
    lctx.translate(dx + dw / 2, dy + dh / 2);
    lctx.rotate((deg * Math.PI) / 180);
    lctx.drawImage(garmentCanvas, -dw / 2, -dh / 2, dw, dh);
  } else {
    lctx.drawImage(garmentCanvas, dx, dy, dw, dh);
  }

  // A rounded window the size of the clothing area, feathered so the edge melts into the photo.
  const mask = makeCanvas(canvas.width, canvas.height);
  const mctx = mask.getContext("2d");
  if (!mctx) throw new Error("unreadable");
  const radius = Math.min(box.w, box.h) * 0.12;
  const feather = Math.min(120, Math.max(5, featherPx));
  mctx.filter = "blur(" + feather.toFixed(1) + "px)";
  mctx.fillStyle = "#fff";
  roundRect(mctx, box.x, box.y, box.w, box.h, radius);
  mctx.fill();
  mctx.filter = "none";
  lctx.globalCompositeOperation = "destination-in";
  lctx.drawImage(mask, 0, 0);

  // Only the figure's own pixels take the cloth: the body's shape and the background stay as photographed.
  const shape = figureMask(person, box);
  if (shape) {
    lctx.globalCompositeOperation = "destination-in";
    lctx.drawImage(shape, 0, 0);
  }
  ctx.globalAlpha = blendAlpha(alpha);
  ctx.drawImage(layer, 0, 0);
  ctx.globalAlpha = 1;
  // The photo's own folds and shadows show through the cloth.
  if (shape) {
    const shade = makeCanvas(canvas.width, canvas.height);
    const sctx = shade.getContext("2d");
    if (sctx) {
      sctx.drawImage(person.canvas, 0, 0);
      sctx.globalCompositeOperation = "destination-in";
      sctx.drawImage(shape, 0, 0);
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.35;
      ctx.drawImage(shade, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
  }
  return canvas;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("unreadable"))), "image/png");
  });
}

/** The one-click colour entry: turns the garment's hues by `degrees` (0 leaves it as photographed). */
export function shiftHue(picture: Picture, degrees: number): Picture {
  if (!degrees) return picture;
  const canvas = document.createElement("canvas");
  canvas.width = picture.width; canvas.height = picture.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return picture;
  ctx.filter = `hue-rotate(${degrees}deg)`;
  ctx.drawImage(picture.canvas, 0, 0);
  return { canvas, width: picture.width, height: picture.height };
}


/** The whole job for two files: decode both, find the clothing area, fit the garment. */
export async function fitGarment(person: File, garment: File, opts: { scale: number; alpha: number; hue: number; rotation?: number; feather?: number; offsetY?: number }) {
  const p = await loadPicture(person, 1600);
  const g = await loadPicture(garment, 1600);
  const canvas = renderSwap(p, cutOutGarment(shiftHue(g, opts.hue)), locateClothing(p), opts.scale, opts.alpha, opts.rotation ?? 0, opts.feather ?? 30, opts.offsetY ?? 50);
  return { canvas, url: canvas.toDataURL("image/png") };
}
