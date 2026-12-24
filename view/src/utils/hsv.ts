/** Hue in degrees (0–360), saturation and brightness in percent. */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const channel = (offset: number) => {
    const sector = (offset + h / 60) % 6;
    const drop = (s / 100) * Math.max(0, Math.min(sector, 4 - sector, 1));
    return Math.round((v / 100) * (1 - drop) * 255).toString(16).padStart(2, '0');
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`;
}

/** Takes a `#rrggbb` colour. A grey has no hue and black no saturation either; those read 0. */
export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16));
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  let sector = 0;
  if (range > 0) {
    if (max === r) sector = ((g - b) / range + 6) % 6;
    else if (max === g) sector = (b - r) / range + 2;
    else sector = (r - g) / range + 4;
  }
  return { h: sector * 60, s: max > 0 ? (range / max) * 100 : 0, v: (max / 255) * 100 };
}
