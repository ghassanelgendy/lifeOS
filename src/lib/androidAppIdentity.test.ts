// @vitest-environment node
// Guards the Android app identity resources, which no TypeScript build would otherwise check.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(resolve(process.cwd(), file), 'utf8');
const res = (file: string) => read(`android/app/src/main/res/${file}`);
const pathData = (xml: string) => [...xml.matchAll(/android:pathData="([^"]+)"/g)].map((m) => m[1]);

describe('Android app identity', () => {
  const mark = pathData(res('drawable/ic_launcher_foreground.xml'));

  it.each(['ic_launcher', 'ic_launcher_round'])('%s has all three adaptive layers', (name) => {
    const icon = res(`mipmap-anydpi-v26/${name}.xml`);
    expect(icon).toContain('<background android:drawable="@color/lifeos_brand"');
    expect(icon).toContain('<foreground android:drawable="@drawable/ic_launcher_foreground"');
    expect(icon).toContain('<monochrome android:drawable="@drawable/ic_launcher_foreground"');
  });

  it('draws the same mark in the status icon and the pre-Android 8 icons', () => {
    expect(mark).toHaveLength(2);
    expect(pathData(res('drawable/ic_stat_lifeos.xml'))).toEqual(mark);
    // The first path of a legacy icon is its tile.
    expect(pathData(res('mipmap-anydpi/ic_launcher.xml')).slice(1)).toEqual(mark);
    expect(pathData(res('mipmap-anydpi/ic_launcher_round.xml')).slice(1)).toEqual(mark);
  });

  it('uses the brand tile colours', () => {
    const tile = read('public/brand/lifeos-mark-tile.svg').toLowerCase();
    const colours = [...res('values/brand.xml').matchAll(/>(#[0-9A-F]{6})</gi)].map((m) => m[1].toLowerCase());
    expect(colours).toHaveLength(2);
    for (const colour of colours) expect(tile).toContain(colour);
  });

  it('launches through the SplashScreen theme, installed before super.onCreate', () => {
    expect(res('values/styles.xml')).toContain('<item name="windowSplashScreenBackground">@color/lifeos_brand</item>');
    const activity = read('android/app/src/main/java/com/ghassanelgendy/lifeos/MainActivity.java');
    const install = activity.indexOf('SplashScreen.installSplashScreen(this);');
    expect(install).toBeGreaterThan(-1);
    expect(install).toBeLessThan(activity.indexOf('super.onCreate('));
    expect(existsSync(resolve(process.cwd(), 'android/app/src/main/res/drawable/splash.png'))).toBe(false);
  });

  it('takes the name and version from the project', () => {
    expect(res('values/strings.xml')).toContain('<string name="app_name">lifeOS</string>');
    const gradle = read('android/app/build.gradle');
    expect(gradle).toContain("rootProject.file('../package.json')");
    expect(gradle).toContain('versionCode appVersionCode');
    expect(gradle).toContain('versionName appVersionName');
    // The format build.gradle accepts; a release that breaks it should fail here, not in Gradle.
    const { version } = JSON.parse(read('package.json')) as { version: string };
    expect(version).toMatch(/^\d+\.\d{1,2}\.\d{1,2}([-+].*)?$/);
  });
});
