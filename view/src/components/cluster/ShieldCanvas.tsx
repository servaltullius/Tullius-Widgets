import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import {
  faceDrawing, healthDrawing, looseDrawing, poolDrawing, RIM_WOOD, SHORT_POOLS, voiceDrawing,
  type FaceLook, type Fill, type Group,
} from '../../utils/shieldDrawing';
import { AILMENT_BOTTOM, ailmentDrawing } from '../../utils/shieldAilment';
import { SHIELD_SIZE, type Pool } from '../../utils/shieldGeometry';
import { isVoiceCooling } from '../../utils/shieldPresentation';
import { useShieldPart, type ShieldClock } from './useShieldFrame';

interface Box { left: number; top: number; width: number; height: number }

function gradientOf(ctx: CanvasRenderingContext2D, fill: Fill, mirrored: boolean): string | CanvasGradient {
  if (fill === 'light') {
    // Mirrored, the shield still takes its light from the upper left.
    const gradient = mirrored ? ctx.createLinearGradient(138, 14, 38, 162) : ctx.createLinearGradient(38, 14, 138, 162);
    gradient.addColorStop(0, 'rgba(255,255,255,.46)');
    gradient.addColorStop(0.42, 'rgba(255,255,255,.06)');
    gradient.addColorStop(0.6, 'rgba(0,0,0,.05)');
    gradient.addColorStop(1, 'rgba(0,0,0,.36)');
    return gradient;
  }
  if (fill === 'dome' || fill === 'gold') {
    const gradient = ctx.createRadialGradient(79.6, 76, 0, 79.6, 76, 46.8);
    const [near, middle, far] = fill === 'gold' ? ['#fff0b8', '#e0b04a', '#7a5313'] : ['#efe7d6', '#a39c8e', '#4c473f'];
    gradient.addColorStop(0, near);
    gradient.addColorStop(0.45, middle);
    gradient.addColorStop(1, far);
    return gradient;
  }
  return fill;
}

function paint(ctx: CanvasRenderingContext2D, drawing: readonly Group[], box: Box, scale: number, mirrored: boolean) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.miterLimit = 4;
  for (const { shapes, alpha = 1, move } of drawing) {
    ctx.setTransform(scale, 0, 0, scale, -box.left * scale, -box.top * scale);
    if (mirrored) ctx.transform(-1, 0, 0, 1, SHIELD_SIZE, 0);
    if (move) {
      const [x, y] = move.around;
      ctx.translate(move.x + x, move.y + y);
      ctx.rotate(move.turn * Math.PI / 180);
      ctx.translate(-x, -y);
    }
    ctx.globalAlpha = alpha;
    for (const { d, fill, stroke, width = 1, round } of shapes) {
      const path = new Path2D(d);
      if (fill) {
        ctx.fillStyle = gradientOf(ctx, fill, mirrored);
        ctx.fill(path);
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.lineJoin = round ? 'round' : 'miter';
        ctx.stroke(path);
      }
    }
  }
}

interface CanvasProps {
  drawing: readonly Group[];
  /** Where the canvas lies in the shield's square; the mirrored shield has it on the other side. */
  box: Box;
  mirrored?: boolean;
  /** Changes whenever the shield is drawn at another size. */
  fit: string;
}

/**
 * A drawing in the shield's coordinates, as sharp as the screen allows at the HUD's current size.
 * It is painted only when `drawing` is another object, so callers keep theirs in useMemo.
 */
export const ShieldCanvas = memo(function ShieldCanvas({ drawing, box, mirrored = false, fit }: CanvasProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scale = useRef(1);
  const area = useMemo(() => mirrored ? { ...box, left: SHIELD_SIZE - box.left - box.width } : box, [box, mirrored]);
  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element) return;
    scale.current = (element.getBoundingClientRect().width / area.width || 1) * window.devicePixelRatio;
    element.width = Math.ceil(area.width * scale.current);
    element.height = Math.ceil(area.height * scale.current);
  }, [area, fit]);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) paint(ctx, drawing, area, scale.current, mirrored);
  }, [drawing, area, mirrored, fit]);
  return <canvas ref={canvas} className="cluster-shield-art" style={area} aria-hidden="true" />;
});

const WHOLE_BOX: Box = { left: 0, top: 0, width: SHIELD_SIZE, height: SHIELD_SIZE };
const VOICE_BOX: Box = { left: 42, top: 20, width: 92, height: 48 };
const HEALTH_BOX: Box = { left: 4, top: 4, width: 84, height: 168 };
const POOL_BOXES: Record<Pool, Box> = { magicka: { left: 90, top: 4, width: 82, height: 82 }, stamina: { left: 90, top: 90, width: 82, height: 82 } };
/** Loose pieces fly past the shield's square. */
const LOOSE_BOX: Box = { left: -40, top: -40, width: 130, height: SHIELD_SIZE + 80 };

/** Flames reach the highest, frost the farthest to the sides. */
const AILMENT_BOX: Box = { left: -14, top: -30, width: SHIELD_SIZE + 28, height: AILMENT_BOTTOM + 30 };

/** Fire, frost and poison around the rim. They stand still while they last, so they are painted once. */
export const ShieldAilment = memo(function ShieldAilment({ clock, right, fit }: { clock: ShieldClock; right: boolean; fit: string }) {
  const ailments = useShieldPart(clock, frame => frame.ailments), strength = useShieldPart(clock, frame => frame.ailmentStrength);
  const drawing = useMemo(() => ailmentDrawing(ailments, strength), [ailments, strength]);
  return ailments.length > 0 && <span className="cluster-shield-ailment" data-ailment={ailments.join(' ')}>
    <ShieldCanvas drawing={drawing} box={AILMENT_BOX} mirrored={right} fit={fit} />
  </span>;
});

export const ShieldFace = memo(function ShieldFace({ fit, ...look }: FaceLook & { fit: string }) {
  const { engaged, sneaking, density, hurt, low, levelUp } = look;
  const face = useMemo(() => faceDrawing({ engaged, sneaking, density, hurt, low, levelUp }), [engaged, sneaking, density, hurt, low, levelUp]);
  return <ShieldCanvas drawing={face} box={WHOLE_BOX} fit={fit} />;
});

/** The voice cell filling up again. */
export const ShieldVoice = memo(function ShieldVoice({ clock, fit }: { clock: ShieldClock; fit: string }) {
  const recovered = useShieldPart(clock, ({ voice }) => isVoiceCooling(voice) ? Math.round(voice.recovered * 60) / 60 : 1);
  const glow = useShieldPart(clock, frame => frame.voiceGlow);
  const voice = useMemo(() => voiceDrawing(recovered, glow), [recovered, glow]);
  return <ShieldCanvas drawing={voice} box={VOICE_BOX} fit={fit} />;
});

interface RimProps {
  clock: ShieldClock;
  showResources: boolean;
  /** Of the health plates, and of the other strips while they are whole. */
  color: string;
  plain: string;
  sneaking: boolean;
  right: boolean;
  fit: string;
}

export const ShieldRim = memo(function ShieldRim({ clock, showResources, color, plain, sneaking, right, fit }: RimProps) {
  // Fixed iron; the pieces in flight are not part of it.
  const solid = useShieldPart(clock, frame => frame.solid);
  const flakes = useShieldPart(clock, frame => frame.flakes), flash = useShieldPart(clock, frame => frame.flash);
  const magicka = useShieldPart(clock, frame => frame.magicka), stamina = useShieldPart(clock, frame => frame.stamina);
  const plates = useMemo(() => healthDrawing(solid, color), [solid, color]);
  const upper = useMemo(() => poolDrawing('magicka', magicka, plain, showResources), [magicka, plain, showResources]);
  const lower = useMemo(() => poolDrawing('stamina', stamina, plain, showResources), [stamina, plain, showResources]);
  const loose = useMemo(() => looseDrawing(flakes, flash, color), [flakes, flash, color]);
  return <span className="cluster-shield-rim" data-sneaking={sneaking} data-solid={solid} data-flakes={flakes.length}>
    <ShieldCanvas drawing={RIM_WOOD} box={WHOLE_BOX} mirrored={right} fit={fit} />
    <ShieldCanvas drawing={plates} box={HEALTH_BOX} mirrored={right} fit={fit} />
    <ShieldCanvas drawing={upper} box={POOL_BOXES.magicka} mirrored={right} fit={fit} />
    <ShieldCanvas drawing={lower} box={POOL_BOXES.stamina} mirrored={right} fit={fit} />
    {/* Unseen until it blinks: an empty strip has no iron left to blink, and its number is only there in a fight. */}
    {showResources && (['magicka', 'stamina'] as const).map(pool => <span key={pool} className="cluster-shield-short" data-resource={pool}>
      <ShieldCanvas drawing={SHORT_POOLS[pool]} box={POOL_BOXES[pool]} mirrored={right} fit={fit} />
    </span>)}
    <ShieldCanvas drawing={loose} box={LOOSE_BOX} mirrored={right} fit={fit} />
  </span>;
});
