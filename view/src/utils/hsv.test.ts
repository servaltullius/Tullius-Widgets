import { expect, it } from 'vitest';
import { hexToHsv, hsvToHex } from './hsv';

it('reads and writes known colours', () => {
  const known = [
    ['#ff0000', 0, 100, 100], ['#ffff00', 60, 100, 100], ['#00ff00', 120, 100, 100], ['#00ffff', 180, 100, 100],
    ['#0000ff', 240, 100, 100], ['#ff00ff', 300, 100, 100], ['#6699cc', 210, 50, 80], ['#ffffff', 0, 0, 100], ['#000000', 0, 0, 0],
  ] as const;
  for (const [hex, h, s, v] of known) {
    expect(hsvToHex({ h, s, v })).toBe(hex);
    const read = hexToHsv(hex);
    expect([read.h, read.s, read.v].map(Math.round), hex).toEqual([h, s, v]);
  }
  expect(hsvToHex({ h: 360, s: 100, v: 100 })).toBe('#ff0000');
});

it('gives every colour back unchanged', () => {
  const changed: string[] = [];
  // A prime step reaches all values of all three channels.
  for (let rgb = 0; rgb <= 0xffffff; rgb += 1009) {
    const hex = `#${rgb.toString(16).padStart(6, '0')}`;
    if (hsvToHex(hexToHsv(hex)) !== hex) changed.push(hex);
  }
  expect(changed).toEqual([]);
});

it('writes a full colour for every slider position', () => {
  const broken: string[] = [];
  for (let h = 0; h <= 360; h += 1) {
    for (let s = 0; s <= 100; s += 5) {
      for (let v = 0; v <= 100; v += 5) {
        const hex = hsvToHex({ h, s, v });
        if (!/^#[0-9a-f]{6}$/.test(hex)) broken.push(hex);
      }
    }
  }
  expect(broken).toEqual([]);
});
