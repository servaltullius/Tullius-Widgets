/**
 * The path of a ring gauge: clockwise from the top of the circle, `percent` of the way round.
 * It is a line of its own length because Prisma UI keeps a stroke-dasharray for the strokes it draws
 * afterwards, so a dashed circle takes the track of its own ring, or of another one, with it.
 */
export function ringArc(center: number, radius: number, percent: number) {
  // An arc needs two different ends: next to nothing still draws the dot, next to everything closes the ring.
  const share = Math.min(Math.max(percent, 0.1), 99.9);
  const angle = share / 50 * Math.PI;
  const x = center + radius * Math.sin(angle);
  const y = center - radius * Math.cos(angle);
  return `M${center} ${center - radius}A${radius} ${radius} 0 ${share > 50 ? 1 : 0} 1 ${x.toFixed(3)} ${y.toFixed(3)}`;
}
