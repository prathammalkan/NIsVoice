import fs from 'node:fs';
import sharp from 'sharp';

fs.mkdirSync('assets', { recursive: true });
fs.mkdirSync('public', { recursive: true });

const iconSvg = Buffer.from(fs.readFileSync('public/icon.svg', 'utf8'));

const fgSvg = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <linearGradient id="nvWave" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8" />
      <stop offset="55%" stop-color="#0a84ff" />
      <stop offset="100%" stop-color="#6366f1" />
    </linearGradient>
  </defs>
  <g transform="translate(256, 256)" fill="url(#nvWave)">
    <rect x="122" y="218" width="32" height="76" rx="16" opacity="0.8" />
    <rect x="180" y="166" width="32" height="180" rx="16" opacity="0.92" />
    <rect x="238" y="114" width="36" height="284" rx="18" />
    <rect x="300" y="168" width="32" height="176" rx="16" opacity="0.92" />
    <rect x="358" y="216" width="32" height="80" rx="16" opacity="0.8" />
    <circle cx="384" cy="128" r="18" fill="#38bdf8" />
  </g>
</svg>
`);

const bgSvg = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <rect width="1024" height="1024" fill="#0b1020" />
</svg>
`);

const makeSplash = (bg, labelColor) =>
  Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2732 2732" width="2732" height="2732">
  <rect width="2732" height="2732" fill="${bg}" />
  <g transform="translate(1110, 1080)">
    <rect width="512" height="512" rx="116" fill="#0b1020" />
    <rect x="16" y="16" width="480" height="480" rx="102" fill="none" stroke="rgba(56,189,248,0.28)" stroke-width="6" />
    <rect x="122" y="218" width="32" height="76" rx="16" fill="#38bdf8" opacity="0.75" />
    <rect x="180" y="166" width="32" height="180" rx="16" fill="#0a84ff" opacity="0.9" />
    <rect x="238" y="114" width="36" height="284" rx="18" fill="#0a84ff" />
    <rect x="300" y="168" width="32" height="176" rx="16" fill="#38bdf8" opacity="0.9" />
    <rect x="358" y="216" width="32" height="80" rx="16" fill="#6366f1" opacity="0.75" />
    <circle cx="384" cy="128" r="18" fill="#38bdf8" />
  </g>
  <text x="1366" y="1720" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="84" font-weight="700" fill="${labelColor}" letter-spacing="-1">NisVoice</text>
</svg>
`);

await Promise.all([
  sharp(iconSvg).resize(1024, 1024).png().toFile('assets/icon-only.png'),
  sharp(fgSvg).resize(1024, 1024).png().toFile('assets/icon-foreground.png'),
  sharp(bgSvg).resize(1024, 1024).png().toFile('assets/icon-background.png'),
  sharp(makeSplash('#f5f5f7', '#111827')).resize(2732, 2732).png().toFile('assets/splash.png'),
  sharp(makeSplash('#000000', '#f9fafb')).resize(2732, 2732).png().toFile('assets/splash-dark.png'),
  sharp(iconSvg).resize(192, 192).png().toFile('public/icon-192.png'),
  sharp(iconSvg).resize(512, 512).png().toFile('public/icon-512.png'),
  sharp(iconSvg).resize(180, 180).png().toFile('public/apple-touch-icon.png'),
  sharp(iconSvg).resize(48, 48).png().toFile('public/favicon.ico'),
]);

console.log('Generated NisVoice mobile + PWA assets successfully');
