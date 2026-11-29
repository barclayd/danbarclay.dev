// Renders the PNG icons for Add to Home Screen. Run with `bun run icons`.
import sharp from 'sharp';

const dial = (size, { radius = 0, scale = 1 } = {}) => {
  const c = size / 2;
  const r = size * 0.28 * scale;
  const w = size * 0.085 * scale;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${radius}" fill="#FF8320"/>
  <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#A51200" stroke-opacity=".24" stroke-width="${w}"/>
  <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#A51200" stroke-width="${w}" stroke-linecap="round"
    pathLength="100" stroke-dasharray="70 100" transform="rotate(-90 ${c} ${c})"/>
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

for (const [name, svg] of icons) {
  await sharp(Buffer.from(svg)).png().toFile(out + name);
  console.log('wrote', name);
}
