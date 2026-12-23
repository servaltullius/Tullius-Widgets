// Every transparency is part of the colour itself. A canvas takes it that way, and in SVG Prisma UI
// ignores the stroke-opacity and fill-opacity attributes.

export const SOOT = '#0c0b0a';
export const INK = '#17140f';
export const BONE = '#ece4d0';
/** Iron at rest and iron in a fight. */
export const IRON = '#a39c8e';
export const STEEL = '#cbc3b3';

const channels = (color: string) => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));

/** Both colours are #rrggbb. */
export function mix(from: string, to: string, amount: number): string {
  const end = channels(to);
  return '#' + channels(from).map((value, i) => Math.round(value * (1 - amount) + end[i] * amount).toString(16).padStart(2, '0')).join('');
}

/** A #rrggbb colour with some transparency. */
export function fade(color: string, alpha: number): string {
  return `rgba(${channels(color).join(',')},${Math.round(alpha * 1000) / 1000})`;
}
