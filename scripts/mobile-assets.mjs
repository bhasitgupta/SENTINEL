// Renders the Sentinel mark into the source images @capacitor/assets needs, then generates every
// Android / iOS icon and splash size. Usage: node scripts/mobile-assets.mjs
import { mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import sharp from 'sharp';

const MARK = `
  <defs>
    <linearGradient id="g" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="#b0153d"/><stop offset="1" stop-color="#6d001a"/>
    </linearGradient>
  </defs>
  <path d="M24 3 41 9.2V22c0 10.6-7.2 18.6-17 22.6C14.2 40.6 7 32.6 7 22V9.2L24 3Z" fill="url(#g)" stroke="#e4566f" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M24 6.6 37.6 11.6V22c0 8.6-5.7 15.3-13.6 18.9C16.1 37.3 10.4 30.6 10.4 22V11.6L24 6.6Z" fill="none" stroke="#fff" stroke-opacity="0.18" stroke-width="1"/>
  <g fill="#fff">
    <rect x="13.5" y="20" width="3" height="6" rx="1.5"/><rect x="18" y="16.5" width="3" height="13" rx="1.5"/>
    <rect x="22.5" y="12.5" width="3" height="21" rx="1.5"/><rect x="27" y="16.5" width="3" height="13" rx="1.5"/>
    <rect x="31.5" y="20" width="3" height="6" rx="1.5"/>
  </g>`;

/** SVG canvas of `size` px with the mark scaled to `scale` of the canvas, on an optional background. */
function svg(size, scale, background) {
  const mark = size * scale;
  const offset = (size - mark) / 2;
  const bg = background
    ? `<rect width="${size}" height="${size}" fill="${background}"/>
       <rect width="${size}" height="${size}" fill="url(#glow)"/>`
    : '';
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <defs><radialGradient id="glow" cx="0.5" cy="0.38" r="0.6">
      <stop offset="0" stop-color="#2a0510"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
    </radialGradient></defs>
    ${bg}
    <svg x="${offset}" y="${offset}" width="${mark}" height="${mark}" viewBox="0 0 48 48">${MARK}</svg>
  </svg>`);
}

mkdirSync('assets', { recursive: true });
const out = [
  ['assets/icon-only.png', svg(1024, 0.72, '#000000')],
  // Android adaptive icon: keep the mark inside the 66% safe zone.
  ['assets/icon-foreground.png', svg(1024, 0.56)],
  ['assets/icon-background.png', svg(1024, 0, '#000000')],
  ['assets/splash.png', svg(2732, 0.2, '#000000')],
  ['assets/splash-dark.png', svg(2732, 0.2, '#000000')],
];
for (const [file, buf] of out) {
  await sharp(buf).png().toFile(file);
  console.log('wrote', file);
}

execSync(
  'npx capacitor-assets generate --android --ios --iconBackgroundColor "#000000" --iconBackgroundColorDark "#000000" --splashBackgroundColor "#000000" --splashBackgroundColorDark "#000000"',
  {
    stdio: 'inherit',
  },
);
