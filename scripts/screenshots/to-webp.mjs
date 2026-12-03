#!/usr/bin/env node
// Converts PNG screenshots to lossy WebP with the Chromium bundled with Playwright.
// Usage: node scripts/screenshots/to-webp.mjs [--quality 85] [--keep] [--force] <file-or-dir>...
// The .webp is written next to each .png. PNGs are removed only after every file converted,
// unless --keep is set. Existing .webp files are left alone unless --force is set.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const MAX_SIDE = 16383; // WebP format limit

const usage = () => {
  console.error(
    'Usage: to-webp.mjs [--quality 1-100] [--keep] [--force] <file-or-dir>...',
  );
  process.exit(1);
};

const args = process.argv.slice(2);
let quality = 85;
let keep = false;
let force = false;
const targets = [];
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--quality') quality = Number(args[++i]);
  else if (arg.startsWith('--quality='))
    quality = Number(arg.slice('--quality='.length));
  else if (arg === '--keep') keep = true;
  else if (arg === '--force') force = true;
  else if (arg.startsWith('--')) usage();
  else targets.push(arg);
}
if (!targets.length || !(quality > 0 && quality <= 100)) usage();

function collect(target) {
  if (!fs.existsSync(target)) {
    console.error(`Not found: ${target}`);
    process.exit(1);
  }
  const stat = fs.lstatSync(target);
  if (stat.isSymbolicLink()) return [];
  if (stat.isFile()) return /\.png$/i.test(target) ? [target] : [];
  return fs
    .readdirSync(target)
    .flatMap((entry) => collect(path.join(target, entry)));
}

const require = createRequire(
  new URL('../../apps/frontend/package.json', import.meta.url),
);
const { chromium } = require('playwright');

const files = targets.flatMap(collect);
const converted = [];
const skipped = [];
let before = 0;
let after = 0;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const file of files) {
    const out = file.replace(/\.png$/i, '.webp');
    if (!force && fs.existsSync(out)) {
      skipped.push(
        `${file}: ${path.basename(out)} already exists (use --force)`,
      );
      continue;
    }
    const data = fs.readFileSync(file).toString('base64');
    let webp;
    try {
      webp = await page.evaluate(
        async ({ data, quality, maxSide }) => {
          const img = new Image();
          img.src = `data:image/png;base64,${data}`;
          await img.decode();
          if (img.width > maxSide || img.height > maxSide)
            return { tooLarge: `${img.width}x${img.height}` };
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          canvas.getContext('2d').drawImage(img, 0, 0);
          const blob = await new Promise((resolve) =>
            canvas.toBlob(resolve, 'image/webp', quality / 100),
          );
          if (!blob || blob.type !== 'image/webp')
            return { failed: `${img.width}x${img.height}` };
          const bytes = new Uint8Array(await blob.arrayBuffer());
          let binary = '';
          for (let i = 0; i < bytes.length; i += 0x8000)
            binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
          return { base64: btoa(binary) };
        },
        { data, quality, maxSide: MAX_SIDE },
      );
    } catch (error) {
      skipped.push(`${file}: ${error.message.split('\n')[0]}`);
      continue;
    }
    if (webp.tooLarge)
      skipped.push(
        `${file}: ${webp.tooLarge} exceeds the WebP limit of ${MAX_SIDE}px`,
      );
    else if (webp.failed)
      skipped.push(`${file}: WebP encoding failed for ${webp.failed}`);
    else {
      const bytes = Buffer.from(webp.base64, 'base64');
      fs.writeFileSync(out, bytes);
      before += fs.statSync(file).size;
      after += bytes.length;
      converted.push(file);
    }
  }
} finally {
  await browser.close();
}

if (!keep) for (const file of converted) fs.unlinkSync(file);
for (const message of skipped) console.warn(`SKIPPED ${message}`);
console.log(
  `${converted.length} converted, ${skipped.length} skipped: ${(before / 1048576).toFixed(1)} MB -> ${(after / 1048576).toFixed(1)} MB`,
);
process.exit(skipped.length ? 2 : 0);
