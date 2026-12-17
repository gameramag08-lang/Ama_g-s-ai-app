import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const publicDir = path.resolve(process.cwd(), 'public');
const iconSvg = fs.readFileSync(path.join(publicDir, 'icon.svg'));
const maskableSvg = fs.readFileSync(path.join(publicDir, 'icon-maskable.svg'));

const splashSvg = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1170 2532" width="1170" height="2532">
  <defs>
    <radialGradient id="bgGlow" cx="50%" cy="44%" r="55%">
      <stop offset="0%" stop-color="#1f1f23" />
      <stop offset="55%" stop-color="#09090b" />
      <stop offset="100%" stop-color="#030304" />
    </radialGradient>
    <linearGradient id="silverSplash" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="40%" stop-color="#e4e4e7" />
      <stop offset="75%" stop-color="#a1a1aa" />
      <stop offset="100%" stop-color="#f4f4f5" />
    </linearGradient>
  </defs>
  <rect width="1170" height="2532" fill="url(#bgGlow)" />
  <g transform="translate(585, 1120)">
    <path d="M 0 -138 L 122 98 L 78 98 L 50 42 L -50 42 L -78 98 L -122 98 Z M 0 -54 L -32 12 L 32 12 Z" fill="url(#silverSplash)" />
    <line x1="0" y1="-138" x2="0" y2="-160" stroke="#e4e4e7" stroke-width="5" stroke-linecap="round" />
    <circle cx="0" cy="-168" r="9" fill="#ffffff" />
    <line x1="-68" y1="-6" x2="-108" y2="-30" stroke="#d4d4d8" stroke-width="4" stroke-linecap="round" />
    <circle cx="-116" cy="-34" r="7" fill="#e4e4e7" />
    <line x1="68" y1="-6" x2="108" y2="-30" stroke="#d4d4d8" stroke-width="4" stroke-linecap="round" />
    <circle cx="116" cy="-34" r="7" fill="#e4e4e7" />
  </g>
  <text x="585" y="1335" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="84" font-weight="800" letter-spacing="8" fill="url(#silverSplash)">AMA_G AI</text>
  <text x="585" y="1395" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="28" font-weight="500" letter-spacing="4" fill="#a1a1aa">TEACHING &amp; ASSESSMENT SUITE</text>
</svg>
`);

async function main() {
  // Standard PNG icons for Windows, Chrome, Edge, Android
  await sharp(iconSvg).resize(192, 192).png().toFile(path.join(publicDir, 'pwa-192x192.png'));
  await sharp(iconSvg).resize(512, 512).png().toFile(path.join(publicDir, 'pwa-512x512.png'));
  await sharp(iconSvg).resize(32, 32).png().toFile(path.join(publicDir, 'favicon-32x32.png'));

  // Padded maskable PNG icon for Android launchers
  await sharp(maskableSvg).resize(512, 512).png().toFile(path.join(publicDir, 'pwa-maskable-512x512.png'));

  // iOS Safari Apple Touch Icon (180x180 opaque PNG with no rounded mask gap)
  await sharp(maskableSvg).resize(180, 180).png().toFile(path.join(publicDir, 'apple-touch-icon.png'));

  // iOS & PWA Splash Screen
  await sharp(splashSvg).resize(1170, 2532).png().toFile(path.join(publicDir, 'splash-1170x2532.png'));

  console.log('Generated all AMA_G AI PNG icons and splash screen.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
