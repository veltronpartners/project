// Generates app icon/splash assets from the approved Veltron Partners logo
// (../../public/veltron-logo.png in the web portal repo), cropping the mark
// out of the full icon+wordmark lockup and compositing it at each required
// size/background per platform convention.
const { createCanvas, loadImage } = require('canvas');
const fs = require('fs');
const path = require('path');

const CHARCOAL = '#34331F';
const WHITE = '#FFFFFF';
const ASSETS_DIR = path.join(__dirname, '..', 'assets');
const SOURCE_LOGO = path.join(__dirname, '..', '..', 'public', 'veltron-logo.png');

function isInk(data, w, x, y) {
  const i = (y * w + x) * 4;
  const a = data[i + 3];
  if (a < 20) return false;
  const r = data[i], g = data[i + 1], b = data[i + 2];
  if (r > 245 && g > 245 && b > 245) return false;
  return true;
}

function boundingBox(data, w, h, x0, x1) {
  let minX = x1, maxX = x0, minY = h, maxY = 0;
  for (let x = x0; x < x1; x++) {
    for (let y = 0; y < h; y++) {
      if (isInk(data, w, x, y)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

// Finds the gap column range between the icon mark and the wordmark text,
// so the mark alone can be cropped out of the full horizontal lockup.
function findMarkWordmarkGap(data, w, h) {
  const colHasInk = [];
  for (let x = 0; x < w; x++) {
    let found = false;
    for (let y = 0; y < h; y++) {
      if (isInk(data, w, x, y)) { found = true; break; }
    }
    colHasInk.push(found);
  }
  let seenInk = false;
  let gapStart = -1;
  for (let x = 0; x < w; x++) {
    if (colHasInk[x]) {
      if (seenInk && gapStart >= 0 && x - gapStart > 15) return gapStart;
      seenInk = true;
      gapStart = -1;
    } else if (seenInk && gapStart < 0) {
      gapStart = x;
    }
  }
  return w;
}

function boxBlur(src, w, h, radius) {
  const out = new Float32Array(w * h);
  const tmp = new Float32Array(w * h);
  const size = radius * 2 + 1;

  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = -radius; x <= radius; x++) sum += src[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = sum / size;
      const add = src[y * w + Math.min(w - 1, x + radius + 1)];
      const remove = src[y * w + Math.max(0, x - radius)];
      sum += add - remove;
    }
  }

  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -radius; y <= radius; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / size;
      const add = tmp[Math.min(h - 1, y + radius + 1) * w + x];
      const remove = tmp[Math.max(0, y - radius) * w + x];
      sum += add - remove;
    }
  }

  return out;
}

function cropToCanvas(sourceCanvas, box) {
  const cropped = createCanvas(box.width, box.height);
  cropped.getContext('2d').drawImage(
    sourceCanvas,
    box.x, box.y, box.width, box.height,
    0, 0, box.width, box.height
  );
  return cropped;
}

// Composites a cropped mark/lockup canvas onto a square (or given size)
// output at `safeZoneRatio` of the canvas, optionally flattened to a solid
// white silhouette (for Android monochrome/notification icons) or onto a
// flat background colour.
function composite(filename, sourceCanvas, { size, background, monochrome, safeZoneRatio }) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, size, size);
  }

  const targetBox = size * safeZoneRatio;
  const scale = Math.min(targetBox / sourceCanvas.width, targetBox / sourceCanvas.height);
  const drawWidth = sourceCanvas.width * scale;
  const drawHeight = sourceCanvas.height * scale;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sourceCanvas, (size - drawWidth) / 2, (size - drawHeight) / 2, drawWidth, drawHeight);

  if (monochrome) {
    // Binarizing alpha directly leaves tiny holes where the source art's
    // internal shading/anti-aliasing dips below the cutoff (small dark
    // speckles inside the bars). Blur-then-rethreshold closes those holes
    // while leaving the overall silhouette edges intact.
    const imageData = ctx.getImageData(0, 0, size, size);
    const d = imageData.data;
    const n = size * size;
    let mask = new Float32Array(n);
    for (let i = 0; i < n; i++) mask[i] = d[i * 4 + 3] > 5 ? 255 : 0;

    const radius = Math.round(size * 0.01);
    mask = boxBlur(mask, size, size, radius);
    mask = boxBlur(mask, size, size, radius);

    for (let i = 0; i < n; i++) {
      const solid = mask[i] > 128;
      d[i * 4] = 255; d[i * 4 + 1] = 255; d[i * 4 + 2] = 255;
      d[i * 4 + 3] = solid ? 255 : 0;
    }
    ctx.putImageData(imageData, 0, 0);
  }

  fs.writeFileSync(path.join(ASSETS_DIR, filename), canvas.toBuffer('image/png'));
  console.log('wrote', filename);
}

function flatFill(filename, { size, background }) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, size, size);
  fs.writeFileSync(path.join(ASSETS_DIR, filename), canvas.toBuffer('image/png'));
  console.log('wrote', filename);
}

function splash(lockupCanvas) {
  const width = 1284;
  const height = 2778;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = CHARCOAL;
  ctx.fillRect(0, 0, width, height);

  const targetWidth = width * 0.7;
  const scale = targetWidth / lockupCanvas.width;
  const drawWidth = lockupCanvas.width * scale;
  const drawHeight = lockupCanvas.height * scale;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(lockupCanvas, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);

  fs.writeFileSync(path.join(ASSETS_DIR, 'splash.png'), canvas.toBuffer('image/png'));
  console.log('wrote splash.png');
}

async function main() {
  fs.mkdirSync(ASSETS_DIR, { recursive: true });

  const logoImg = await loadImage(SOURCE_LOGO);
  const fullCanvas = createCanvas(logoImg.width, logoImg.height);
  const fullCtx = fullCanvas.getContext('2d');
  fullCtx.drawImage(logoImg, 0, 0);
  const data = fullCtx.getImageData(0, 0, logoImg.width, logoImg.height).data;

  const markEndX = findMarkWordmarkGap(data, logoImg.width, logoImg.height);
  const markBox = boundingBox(data, logoImg.width, logoImg.height, 0, markEndX);
  const lockupBox = boundingBox(data, logoImg.width, logoImg.height, 0, logoImg.width);

  const markCanvas = cropToCanvas(fullCanvas, markBox);
  const lockupCanvas = cropToCanvas(fullCanvas, lockupBox);

  // Main app icon — full-colour mark on white, so the approved gold/charcoal
  // treatment stays legible (a charcoal background would swallow the mark's
  // charcoal chevron outline).
  composite('icon.png', markCanvas, { size: 1024, background: WHITE, monochrome: false, safeZoneRatio: 0.72 });

  // Android adaptive icon layers.
  composite('android-icon-foreground.png', markCanvas, { size: 1024, background: null, monochrome: false, safeZoneRatio: 0.66 });
  flatFill('android-icon-background.png', { size: 1024, background: WHITE });
  composite('android-icon-monochrome.png', markCanvas, { size: 1024, background: null, monochrome: true, safeZoneRatio: 0.66 });

  // Notification icon — must be a plain white silhouette per Android guidelines.
  composite('notification-icon.png', markCanvas, { size: 96, background: null, monochrome: true, safeZoneRatio: 0.8 });

  // Web favicon.
  composite('favicon.png', markCanvas, { size: 48, background: WHITE, monochrome: false, safeZoneRatio: 0.8 });

  splash(lockupCanvas);

  console.log('Done. Generated from the approved logo at', SOURCE_LOGO);
}

main();
