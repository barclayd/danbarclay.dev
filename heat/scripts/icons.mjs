// Renders the favicon and the PNG icons for Add to Home Screen. Run with `bun run icons`.
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const TICKS = 40;
const SWEEP = 300;
/** The ticks lit, as a share of the sweep: the heating's on, most of the way round. */
const LIT = 0.68;

/** The thermostat: a steel ring round an orange screen, ticked like the dial. */
const dial = (size, { radius = 0, scale = 1 } = {}) => {
  const c = size / 2;
  const ring = size * 0.4 * scale;
  const disc = size * 0.33 * scale;
  const ticks = Array.from({ length: TICKS }, (_, i) => {
    const f = (i + 0.5) / TICKS;
    const angle = -SWEEP / 2 + f * SWEEP;
    const lit = f < LIT;
    return `<line x1="${c}" y1="${c - disc * 0.9}" x2="${c}" y2="${c - disc * 0.72}" transform="rotate(${angle.toFixed(2)} ${c} ${c})" stroke-opacity="${lit ? 1 : 0.4}" stroke-width="${size * (lit ? 0.014 : 0.008) * scale}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f2f2f2"/><stop offset=".5" stop-color="#8a8a8a"/><stop offset="1" stop-color="#d4d4d4"/>
    </linearGradient>
    <radialGradient id="screen" cx=".5" cy=".38" r=".7">
      <stop offset="0" stop-color="#ff7a2a"/><stop offset="1" stop-color="#e14a04"/>
    </radialGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${radius}" fill="#000"/>
  <circle cx="${c}" cy="${c}" r="${ring}" fill="#0d0d0d" stroke="url(#steel)" stroke-width="${size * 0.035 * scale}"/>
  <circle cx="${c}" cy="${c}" r="${disc}" fill="url(#screen)"/>
  <g stroke="#fff" stroke-linecap="round">${ticks}</g>
</svg>`;
};

const out = new URL('../public/', import.meta.url).pathname;
const icons = [
  ['icon-192.png', dial(192, { radius: 42 })],
  ['icon-512.png', dial(512, { radius: 112 })],
  // Maskable icons get cropped to a circle or squircle, so keep the dial in the middle 80%.
  ['icon-maskable.png', dial(512, { scale: 0.8 })],
  // iOS rounds the corners itself.
  ['apple-touch-icon.png', dial(180)],
];

await writeFile(out + 'favicon.svg', dial(64, { radius: 15 }).replace(/ width="64" height="64"/, '') + '\n');
console.log('wrote favicon.svg');

for (const [name, svg] of icons) {
  await sharp(Buffer.from(svg)).png().toFile(out + name);
  console.log('wrote', name);
}
