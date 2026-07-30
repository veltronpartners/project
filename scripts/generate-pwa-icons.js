// Generates PWA/web manifest icons from the approved Veltron Partners logo
// (public/veltron-logo.png), cropping the mark out of the full icon+wordmark
// lockup and compositing it at each size/background a web manifest and iOS
// home-screen icon need. Mirrors the approach used in veltron-app/scripts/generate-assets.js.
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const LOGO_PATH = path.join(__dirname, '..', 'public', 'veltron-logo.png');
const ICONS_DIR = path.join(__dirname, '..', 'public', 'icons');
const WHITE = '#ffffff';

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
  return { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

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

async function composite(filename, markBuffer, markBox, { size, safeZoneRatio, background }) {
  const targetBox = size * safeZoneRatio;
  const scale = Math.min(targetBox / markBox.width, targetBox / markBox.height);
  const resized = await sharp(markBuffer)
    .resize(Math.round(markBox.width * scale), Math.round(markBox.height * scale))
    .toBuffer();

  const out = await sharp({
    create: { width: size, height: size, channels: 4, background },
  })
    .composite([{ input: resized, gravity: 'center' }])
    .png()
    .toBuffer();

  fs.writeFileSync(path.join(ICONS_DIR, filename), out);
  console.log('wrote', filename);
}

async function main() {
  fs.mkdirSync(ICONS_DIR, { recursive: true });

  const { data, info } = await sharp(LOGO_PATH).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;

  const markEndX = findMarkWordmarkGap(data, width, height);
  const markBox = boundingBox(data, width, height, 0, markEndX);
  const markBuffer = await sharp(LOGO_PATH).extract(markBox).toBuffer();

  await composite('icon-192.png', markBuffer, markBox, { size: 192, safeZoneRatio: 0.78, background: WHITE });
  await composite('icon-512.png', markBuffer, markBox, { size: 512, safeZoneRatio: 0.78, background: WHITE });
  await composite('icon-maskable-512.png', markBuffer, markBox, { size: 512, safeZoneRatio: 0.6, background: WHITE });

  // apple-touch-icon must live at the public root, not /icons, per iOS convention.
  const appleSize = 180;
  const appleScale = Math.min((appleSize * 0.75) / markBox.width, (appleSize * 0.75) / markBox.height);
  const appleMark = await sharp(markBuffer)
    .resize(Math.round(markBox.width * appleScale), Math.round(markBox.height * appleScale))
    .toBuffer();
  const appleTouchIcon = await sharp({
    create: { width: appleSize, height: appleSize, channels: 4, background: WHITE },
  })
    .composite([{ input: appleMark, gravity: 'center' }])
    .png()
    .toBuffer();
  fs.writeFileSync(path.join(__dirname, '..', 'app', 'apple-icon.png'), appleTouchIcon);
  console.log('wrote app/apple-icon.png');

  // Transparent, tightly-cropped mark for inline UI use (headers, sidebars) —
  // the icon-*.png variants above all have solid backgrounds baked in for
  // home-screen icon requirements, which looks wrong inline on a colored bar.
  fs.writeFileSync(path.join(__dirname, '..', 'public', 'veltron-mark.png'), markBuffer);
  console.log('wrote public/veltron-mark.png');

  console.log('Done.');
}

main();
