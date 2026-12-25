type ClusterIconLicense = 'CC BY 3.0' | 'CC0';

interface ClusterIconCredit {
  name: string;
  file: string;
  sourceName: string;
  author: string;
  sourceUrl: string;
  license: ClusterIconLicense;
  /** Styling is a transparent background and a currentColor fill. */
  modified: 'styling' | 'styling and shape';
}

const CONTRIBUTORS = {
  'carl-olsen': { author: 'Carl Olsen', license: 'CC BY 3.0' },
  'caro-asercion': { author: 'Caro Asercion', license: 'CC BY 3.0' },
  delapouite: { author: 'Delapouite', license: 'CC BY 3.0' },
  lorc: { author: 'Lorc', license: 'CC BY 3.0' },
  priorblue: { author: 'PriorBlue', license: 'CC BY 3.0' },
  sbed: { author: 'sbed', license: 'CC BY 3.0' },
  skoll: { author: 'Skoll', license: 'CC BY 3.0' },
  zeromancer: { author: 'Zeromancer', license: 'CC0' },
} as const satisfies Record<string, { author: string; license: ClusterIconLicense }>;

// Each key here names an SVG file. Shared lookup keys are listed below.
const ICON_SOURCES = {
  fire: ['carl-olsen', 'flame'],
  frost: ['lorc', 'snowflake-2'],
  shock: ['sbed', 'electric'],
  magic: ['lorc', 'magic-swirl'],
  poison: ['sbed', 'death-skull'],
  disease: ['lorc', 'biohazard'],
  armor: ['delapouite', 'chest-armor'],
  damageReduce: ['lorc', 'checked-shield'],
  rightHand: ['lorc', 'crossed-swords'],
  leftHand: ['delapouite', 'sword-brandish'],
  rightHandEquipped: ['lorc', 'mailed-fist'],
  leftHandEquipped: ['delapouite', 'gauntlet'],
  crit: ['skoll', 'bullseye'],
  speed: ['lorc', 'run'],
  level: ['delapouite', 'star-medal'],
  gold: ['delapouite', 'two-coins'],
  weight: ['lorc', 'swap-bag'],
  health: ['zeromancer', 'heart-plus'],
  magicka: ['sbed', 'water-drop'],
  stamina: ['priorblue', 'battery-100'],
  voice: ['lorc', 'shouting'],
  potion: ['lorc', 'standing-potion'],
  gameTime: ['lorc', 'sundial'],
  realTime: ['delapouite', 'alarm-clock'],
  weather: ['delapouite', 'sun-cloud'],
  playtime: ['lorc', 'stopwatch'],
  daysPassed: ['delapouite', 'calendar'],
  weatherClear: ['lorc', 'sun'],
  weatherCloudy: ['lorc', 'fluffy-cloud'],
  weatherRain: ['lorc', 'raining'],
  weatherSnow: ['lorc', 'snowing'],
  weatherIndoor: ['delapouite', 'house'],

  empty: ['sbed', 'hand'],
  unarmed: ['lorc', 'fist'],
  sword: ['skoll', 'gladius'],
  dagger: ['lorc', 'sacrificial-dagger'],
  waraxe: ['delapouite', 'war-axe'],
  mace: ['lorc', 'spiked-mace'],
  greatsword: ['lorc', 'broadsword'],
  battleaxe: ['delapouite', 'sharp-axe'],
  warhammer: ['lorc', 'flat-hammer'],
  bow: ['lorc', 'bowman'],
  crossbow: ['carl-olsen', 'crossbow'],
  staff: ['lorc', 'wizard-staff'],
  spell: ['lorc', 'fairy-wand'],
  destruction: ['lorc', 'burning-meteor'],
  restoration: ['delapouite', 'heart-beats'],
  alteration: ['delapouite', 'transform'],
  illusion: ['lorc', 'crystal-ball'],
  conjuration: ['lorc', 'magic-portal'],
  shield: ['sbed', 'shield'],
  torch: ['delapouite', 'torch'],
  other: ['sbed', 'help'],
  'potion-health': ['delapouite', 'health-potion'],
  'potion-magicka': ['caro-asercion', 'round-potion'],
  'potion-stamina': ['lorc', 'bottled-bolt'],

  // Timed effects use their category keys. Fire damage, lost health and lost stamina have separate silhouettes.
  'effect-fire': ['lorc', 'burning-embers'],
  'effect-wound': ['zeromancer', 'heart-plus'],
  'effect-tired': ['priorblue', 'battery-100'],
  water: ['lorc', 'water-splash'],
  invisibility: ['delapouite', 'invisible-face'],
  paralysis: ['delapouite', 'plain-padlock'],
  vision: ['lorc', 'semi-closed-eye'],
  cloak: ['skoll', 'orbit'],
  time: ['lorc', 'hourglass'],
  ethereal: ['lorc', 'ghost'],
  skill: ['delapouite', 'book-cover'],
} as const satisfies Record<string, readonly [keyof typeof CONTRIBUTORS, string]>;

type IconFileName = keyof typeof ICON_SOURCES;

/** The heart without its plus and broken in two, and the battery with one bar left. */
const RESHAPED: ReadonlySet<IconFileName> = new Set(['effect-wound', 'effect-tired']);

const ICON_ALIASES = {
  rightHandDamage: 'rightHand',
  leftHandDamage: 'leftHand',
  weatherUnknown: 'weather',
  'potion-other': 'potion',
} as const satisfies Record<string, IconFileName>;

function iconCredit(name: string, fileName: IconFileName): ClusterIconCredit {
  const [contributor, sourceName] = ICON_SOURCES[fileName];
  return {
    name,
    file: `${fileName}.svg`,
    sourceName,
    ...CONTRIBUTORS[contributor],
    sourceUrl: `https://game-icons.net/1x1/${contributor}/${sourceName}.html`,
    modified: RESHAPED.has(fileName) ? 'styling and shape' : 'styling',
  };
}

const iconFileNames = Object.keys(ICON_SOURCES) as IconFileName[];

export const CLUSTER_ICON_CREDITS: readonly ClusterIconCredit[] = [
  ...iconFileNames.map(name => iconCredit(name, name)),
  ...Object.entries(ICON_ALIASES).map(([name, fileName]) => iconCredit(name, fileName)),
];

const svgFiles = import.meta.glob<string>('../assets/cluster-icons/*.svg', {
  eager: true,
  import: 'default',
  query: '?raw',
});
const iconsByName = new Map(CLUSTER_ICON_CREDITS.map(({ name, file }) => [
  name,
  svgFiles[`../assets/cluster-icons/${file}`],
]));

/** Returns the inline SVG markup so the icon can inherit the HUD text color. */
export function getClusterIcon(name: string): string | undefined {
  return iconsByName.get(name);
}
