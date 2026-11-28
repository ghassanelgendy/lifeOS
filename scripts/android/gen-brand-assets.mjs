#!/usr/bin/env node
/**
 * Generates crisp, 1:1 non-stretched Android launcher icons and Android 12+ splash icon
 * directly from the exact iOS AppIcon (`ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`).
 *
 * Also cleans up all legacy stretched full-screen splash.png images so Android
 * uses our proper Android 12+ Theme.SplashScreen + XML layer-list fallback + animated LifeLoader.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const RES = path.join(ROOT, 'android/app/src/main/res');
const IOS_ICON_SRC = path.join(ROOT, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');

const ICON_BG = { r: 35, g: 35, b: 37, alpha: 1 }; // #232325 matches outer edge of iOS AppIcon

const MIPMAP_DENSITIES = [
  { dir: 'mipmap-mdpi', legacy: 48, adaptive: 108 },
  { dir: 'mipmap-hdpi', legacy: 72, adaptive: 162 },
  { dir: 'mipmap-xhdpi', legacy: 96, adaptive: 216 },
  { dir: 'mipmap-xxhdpi', legacy: 144, adaptive: 324 },
  { dir: 'mipmap-xxxhdpi', legacy: 192, adaptive: 432 },
];

async function generateIcons() {
  if (!fs.existsSync(IOS_ICON_SRC)) {
    throw new Error(`Missing iOS source icon: ${IOS_ICON_SRC}`);
  }

  for (const { dir, legacy, adaptive } of MIPMAP_DENSITIES) {
    const outDir = path.join(RES, dir);
    fs.mkdirSync(outDir, { recursive: true });

    // 1. Legacy launcher icon (exact 1:1 iOS icon with subtle rounded corners)
    const rr = Math.round(legacy * 0.22);
    const roundedMask = Buffer.from(
      `<svg width="${legacy}" height="${legacy}"><rect width="${legacy}" height="${legacy}" rx="${rr}" ry="${rr}" fill="#fff"/></svg>`
    );
    await sharp(IOS_ICON_SRC)
      .resize(legacy, legacy, { fit: 'cover' })
      .ensureAlpha()
      .composite([{ input: roundedMask, blend: 'dest-in' }])
      .png()
      .toFile(path.join(outDir, 'ic_launcher.png'));

    // 2. Round launcher icon (exact 1:1 iOS icon cropped cleanly to circle)
    const circleMask = Buffer.from(
      `<svg width="${legacy}" height="${legacy}"><circle cx="${legacy / 2}" cy="${legacy / 2}" r="${legacy / 2}" fill="#fff"/></svg>`
    );
    await sharp(IOS_ICON_SRC)
      .resize(legacy, legacy, { fit: 'cover' })
      .ensureAlpha()
      .composite([{ input: circleMask, blend: 'dest-in' }])
      .png()
      .toFile(path.join(outDir, 'ic_launcher_round.png'));

    // 3. Adaptive icon foreground (exact 1:1 iOS icon scaled to 72% centered inside 108dp safe zone
    // on matching full-bleed matte dark background so launcher masks NEVER clip or stretch it)
    const inner = Math.round(adaptive * 0.72);
    const innerBuf = await sharp(IOS_ICON_SRC)
      .resize(inner, inner, { fit: 'contain' })
      .png()
      .toBuffer();

    await sharp({
      create: { width: adaptive, height: adaptive, channels: 4, background: ICON_BG },
    })
      .composite([{ input: innerBuf, gravity: 'center' }])
      .png()
      .toFile(path.join(outDir, 'ic_launcher_foreground.png'));
  }

  // 4. Android 12+ SplashScreen API icon (1080x1080 square transparent canvas, exact 1:1 rounded
  // iOS icon centered at 44% width inside Android 12's 160dp/288dp circular safe zone — ZERO stretching)
  const nodpiDir = path.join(RES, 'drawable-nodpi');
  fs.mkdirSync(nodpiDir, { recursive: true });
  const canvasSize = 1080;
  const tileSize = 468; // ~43% of 1080px, comfortably inside Android 12's 600px safe circle
  const tileRadius = Math.round(tileSize * 0.22);
  const tileMask = Buffer.from(
    `<svg width="${tileSize}" height="${tileSize}"><rect width="${tileSize}" height="${tileSize}" rx="${tileRadius}" ry="${tileRadius}" fill="#fff"/></svg>`
  );
  const roundedTile = await sharp(IOS_ICON_SRC)
    .resize(tileSize, tileSize, { fit: 'cover' })
    .ensureAlpha()
    .composite([{ input: tileMask, blend: 'dest-in' }])
    .png()
    .toBuffer();

  await sharp({
    create: { width: canvasSize, height: canvasSize, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: roundedTile, gravity: 'center' }])
    .png()
    .toFile(path.join(nodpiDir, 'ic_splash_icon.png'));

  // 5. Raster PNG icon for Android Recents TaskDescription (TaskDescription decodes via
  // BitmapFactory, which returns null on <adaptive-icon> XML resources like R.mipmap.ic_launcher).
  const recentsSize = 192;
  const recentsRadius = Math.round(recentsSize * 0.22);
  const recentsMask = Buffer.from(
    `<svg width="${recentsSize}" height="${recentsSize}"><rect width="${recentsSize}" height="${recentsSize}" rx="${recentsRadius}" ry="${recentsRadius}" fill="#fff"/></svg>`
  );
  await sharp(IOS_ICON_SRC)
    .resize(recentsSize, recentsSize, { fit: 'cover' })
    .ensureAlpha()
    .composite([{ input: recentsMask, blend: 'dest-in' }])
    .png()
    .toFile(path.join(nodpiDir, 'ic_recents_icon.png'));
}

function removeStaleSplashPngs() {
  const dirs = [
    'drawable',
    'drawable-port-mdpi',
    'drawable-port-hdpi',
    'drawable-port-xhdpi',
    'drawable-port-xxhdpi',
    'drawable-port-xxxhdpi',
    'drawable-land-mdpi',
    'drawable-land-hdpi',
    'drawable-land-xhdpi',
    'drawable-land-xxhdpi',
    'drawable-land-xxxhdpi',
  ];
  for (const d of dirs) {
    const p = path.join(RES, d, 'splash.png');
    if (fs.existsSync(p)) {
      fs.unlinkSync(p);
      console.log(`Removed legacy stretched splash PNG: ${path.relative(ROOT, p)}`);
    }
  }
  const oldFiles = [
    path.join(RES, 'drawable/ic_splash_logo.xml'),
    path.join(RES, 'drawable-v24/ic_launcher_foreground.xml'),
    path.join(RES, 'drawable/ic_launcher_background.xml'),
  ];
  for (const f of oldFiles) {
    if (fs.existsSync(f)) {
      fs.unlinkSync(f);
      console.log(`Removed stale drawable: ${path.relative(ROOT, f)}`);
    }
  }
}

async function main() {
  await generateIcons();
  removeStaleSplashPngs();
  console.log('Generated exact 1:1 iOS-matched Android icons and non-stretched splash icon.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
