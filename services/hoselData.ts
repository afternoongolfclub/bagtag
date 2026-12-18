import { Club, ClubType } from '../types.ts';

// Hosel adjustment charts, ported from the Hosel Charts site
// (github.com/afternoongolfclub/golf, hoseladjustmentchart.netlify.app),
// which sources each chart from the manufacturer's published settings.
//
// Sign conventions:
//   loft  + = more loft
//   lie   + = more upright, − = flatter
//   face  + = more closed, − = more open
//   spin  + = more spin (rpm), manufacturer estimate

export const HOSEL_CHART_SITE = 'https://hoseladjustmentchart.netlify.app';

export interface HoselPosition {
  code: string;
  loft: number;
  lie: number;
  face?: number;
  faceApprox?: boolean;
  spin?: number;
}

export interface HoselSystem {
  name: string;
  tagline: string;
  neutral: string;
  positions: HoselPosition[];
  lieApprox?: boolean; // brand only publishes neutral/flat or neutral/draw, not degrees
  howTo: string;
  handNote: string;
  source: { label: string; url: string };
}

// Titleist SureFit: ring (A–D) and sleeve (1–4). Face follows loft; A1 sits 0.5° open.
const SUREFIT_FACE: Record<string, number> = { '-0.75': -1.5, '0': -0.5, '0.75': 0.5, '1.5': 1.5 };
const SUREFIT: [string, number, number][] = [
  ['A1', 0, 0], ['A2', 0, 1.5], ['A3', 1.5, 1.5], ['A4', 1.5, 0],
  ['B1', 0, -0.75], ['B2', 0, 0.75], ['B3', 1.5, 0.75], ['B4', 1.5, -0.75],
  ['C1', -0.75, -0.75], ['C2', -0.75, 0.75], ['C3', 0.75, 0.75], ['C4', 0.75, -0.75],
  ['D1', -0.75, 0], ['D2', -0.75, 1.5], ['D3', 0.75, 1.5], ['D4', 0.75, 0],
];

// TaylorMade 4° Loft Sleeve (drivers, fairways, mini drivers): 12 clicks.
const TM4: [string, number, number, number, number][] = [
  ['STD', 0, 0, 0, 0], ['+0.75', 0.75, 0.5, 1.5, 150], ['+1.5', 1.5, 1.25, 3, 300],
  ['HIGHER', 2, 2, 4, 400], ['+1.5 up', 1.5, 2.75, 3, 300], ['+0.75 up', 0.75, 3.5, 1.5, 150],
  ['UPRT', 0, 4, 0, 0], ['−0.75 up', -0.75, 3.5, -1.5, -150], ['−1.5 up', -1.5, 2.75, -3, -300],
  ['LOWER', -2, 2, -4, -400], ['−1.5', -1.5, 1.25, -3, -300], ['−0.75', -0.75, 0.5, -1.5, -150],
];

// TaylorMade 3° Loft Sleeve (rescues): 12 clicks, 0.5° per click.
const TM3: [string, number, number][] = [
  ['STD', 0, 0], ['+0.5', 0.5, 0.5], ['+1', 1, 1], ['HIGHER', 1.5, 1.5],
  ['+1 up', 1, 2], ['+0.5 up', 0.5, 2.5], ['UPRT', 0, 3], ['−0.5 up', -0.5, 2.5],
  ['−1 up', -1, 2], ['LOWER', -1.5, 1.5], ['−1', -1, 1], ['−0.5', -0.5, 0.5],
];

// PING Trajectory Tuning 2.0 (G410/G425/G430): five neutral-lie, three flat.
const PING8: [string, number, number][] = [
  ['O', 0, 0], ['+', 1, 0], ['+ (large)', 1.5, 0], ['−', -1, 0], ['− (long)', -1.5, 0],
  ['F', 0, -3], ['F−', -1, -3], ['F+', 1, -3],
];

// Callaway OptiFit: loft cog × lie cog. D (draw) lie value is an estimate.
const OPTIFIT: [string, number, number][] = [];
([['−1', -1], ['S', 0], ['+1', 1], ['+2', 2]] as [string, number][]).forEach(([loftLabel, loft]) => {
  ([['N', 0], ['D', 2]] as [string, number][]).forEach(([lieLabel, lie]) => {
    OPTIFIT.push([`${loftLabel} · ${lieLabel}`, loft, lie]);
  });
});

// Cobra FutureFit33: 33 distinct loft/lie points from Cobra's RH chart.
const FF33: [string, number, number][] = [
  ['C7', 2, 0], ['C8', 1.7, 0.7], ['B7', 1.7, -0.7],
  ['D8', 1.4, 1.4], ['D6', 1.4, 0], ['B6', 1.4, -1.4],
  ['C1', 1, 1], ['A7', 1, -1],
  ['D1', 0.7, 1.7], ['B1', 0.7, 0.3], ['A8', 0.7, -0.3], ['A6', 0.7, -1.7],
  ['C2', 0.3, 0.7], ['C4', 0.3, -0.7],
  ['E1', 0, 2], ['D2', 0, 1.4], ['A1', 0, 0], ['B4', 0, -1.4], ['A5', 0, -2],
  ['D3', -0.3, 0.7], ['B3', -0.3, -0.7],
  ['F1', -0.7, 1.7], ['H1', -0.7, 0.3], ['A2', -0.7, -0.3], ['A4', -0.7, -1.7],
  ['G1', -1, 1], ['A3', -1, -1],
  ['F2', -1.4, 1.4], ['F4', -1.4, 0], ['H4', -1.4, -1.4],
  ['F3', -1.7, 0.7], ['G4', -1.7, -0.7],
  ['G3', -2, 0],
];

// Tour Edge Exotics: 8 settings; the U settings trade loft for upright lie.
const TOUREDGE8: [string, number, number][] = [
  ['O', 0, 0], ['O−', -1, 0.5], ['−−', -2, 1], ['U−', -1, 2],
  ['UO', 0, 3], ['U+', 1, 2.5], ['++', 2, 1.5], ['O+', 1, 0.5],
];

const simple = (rows: [string, number, number][]): HoselPosition[] =>
  rows.map(([code, loft, lie]) => ({ code, loft, lie }));

export const HOSEL_SYSTEMS: Record<string, HoselSystem> = {
  surefit: {
    name: 'Titleist SureFit',
    tagline: '16 positions — loft ring (A–D) and lie sleeve (1–4)',
    neutral: 'A1',
    positions: SUREFIT.map(([code, loft, lie]) => ({ code, loft, lie, face: SUREFIT_FACE[String(loft)] })),
    howTo: 'Loosen the hosel screw with the SureFit wrench, set the ring (A–D) and the sleeve (1–4), then tighten until the wrench clicks.',
    handNote: 'Right-handed chart. Left-handed SureFit clubs are neutral at D4 and use Titleist’s left-handed chart.',
    source: { label: 'PGA TOUR Superstore — Titleist SureFit chart', url: 'https://www.pgatoursuperstore.com/learning-center/adjusting-titleist-surefit-hosel.html' },
  },
  tm4: {
    name: 'TaylorMade 4° Loft Sleeve',
    tagline: '12 clicks — loft ±2°, lie up to 4° upright',
    neutral: 'STD',
    positions: TM4.map(([code, loft, lie, face, spin]) => ({ code, loft, lie, face, spin })),
    howTo: 'Loosen the heel screw until the head comes off, line the setting on the sleeve up with the mark on the hosel, then tighten until it clicks.',
    handNote: 'Sleeves are handed: a right-handed sleeve belongs on a right-handed head.',
    source: { label: 'TaylorMade — Custom Component Booklet', url: 'https://www.taylormadegolf.com/on/demandware.static/-/Sites-TMaG-Library/en_US/v1657426197528/manuals/Custom_Components_Jan.pdf' },
  },
  tm3: {
    name: 'TaylorMade 3° Loft Sleeve (rescue)',
    tagline: '12 clicks — loft ±1.5°, 0.5° per click',
    neutral: 'STD',
    positions: TM3.map(([code, loft, lie]) => ({ code, loft, lie, face: loft / 0.5, faceApprox: true })),
    howTo: 'Loosen the heel screw until the head comes off, line the setting on the sleeve up with the mark on the hosel, then tighten until it clicks.',
    handNote: 'Sleeves are handed: a right-handed sleeve belongs on a right-handed head.',
    source: { label: 'TaylorMade — Custom Component Booklet (Rescue Loft Sleeve)', url: 'https://www.taylormadegolf.com/on/demandware.static/-/Sites-TMaG-Library/en_US/v1657426197528/manuals/Custom_Components_Jan.pdf' },
  },
  ping8: {
    name: 'PING Trajectory Tuning 2.0',
    tagline: '8 positions — five neutral-lie, three flat',
    neutral: 'O',
    positions: simple(PING8),
    lieApprox: true,
    howTo: 'Loosen the screw with the PING wrench, turn the sleeve so your setting lines up with the triangle on the heel, then tighten until it clicks.',
    handNote: 'Sleeves are handed. The G440 uses a different adapter and is not covered.',
    source: { label: 'PING — G430 hosel setting chart', url: 'https://ping.com/en-us/clubs/drivers/g430-max' },
  },
  optifit: {
    name: 'Callaway OptiFit',
    tagline: '8 combinations — loft cog (−1, S, +1, +2) × lie cog (N, D)',
    neutral: 'S · N',
    positions: simple(OPTIFIT),
    lieApprox: true,
    howTo: 'Loosen the heel screw. The upper cog sets loft, the lower cog sets lie; turn each to your marking, then tighten until it seats.',
    handNote: 'Callaway lists the lie cog only as Neutral and Draw; the upright value shown for D is an estimate.',
    source: { label: 'Callaway — OptiFit instructions', url: 'https://www.callawaygolf.com/optifitinstructions' },
  },
  futurefit33: {
    name: 'Cobra FutureFit33',
    tagline: '33 settings — loft and lie each ±2°, independently',
    neutral: 'A1',
    positions: simple(FF33),
    howTo: 'Loosen the screw with the Cobra wrench, line up the letter and number for your setting, then tighten until it clicks.',
    handNote: 'Right-handed chart. On Cobra’s left-handed chart the lie direction mirrors; A1 is still neutral.',
    source: { label: 'Cobra — FutureFit33 fitting chart', url: 'https://www.cobragolf.com/pages/futurefit33' },
  },
  touredge8: {
    name: 'Tour Edge Exotics hosel',
    tagline: '8 settings — loft ±2°, lie standard to 3° upright',
    neutral: 'O',
    positions: simple(TOUREDGE8),
    howTo: 'Loosen the screw until the head comes off, line your marking up with the mark on the hosel, then tighten.',
    handNote: 'Lie values are for drivers; fairways and hybrids use their own lie angles.',
    source: { label: 'Tour Edge — Exotics adjustable hosel settings', url: 'https://www.touredge.com/products/exotics-max-2-0-driver' },
  },
};

const WOODS = [ClubType.DRIVER, ClubType.WOOD];

// Which hosel a club uses, from brand + model. Only families the chart site
// has sourced are matched; everything else can be picked by hand.
const RULES: { brand: RegExp; model: RegExp; types: ClubType[]; system: string }[] = [
  { brand: /titleist/i, model: /\b(GTS?\d?|TSR\d?|TSi\d?|TS\d|91[03579]|910F?d?)\b/i, types: WOODS, system: 'surefit' },
  { brand: /taylor\s*made/i, model: /\b(M[1-6]|SIM\s*2?|Stealth|Qi\s*\d*)\b/i, types: [ClubType.HYBRID], system: 'tm3' },
  { brand: /taylor\s*made/i, model: /\b(M[1-6]|SIM\s*2?|SIM\s*Max|Stealth|Qi\s*\d*|BRNR|Original\s*One)\b/i, types: WOODS, system: 'tm4' },
  { brand: /ping/i, model: /\bG\s*4(10|25|30)\b/i, types: WOODS, system: 'ping8' },
  { brand: /callaway/i, model: /\b(Rogue|Epic|Mavrik|Paradym|Ai\s*Smoke)\b/i, types: WOODS, system: 'optifit' },
  { brand: /cobra/i, model: /\b(OPTM|DS[-\s]?ADAPT)\b/i, types: WOODS, system: 'futurefit33' },
  { brand: /tour\s*edge/i, model: /\b(Exotics|[CE]72[2-5])\b/i, types: [ClubType.DRIVER], system: 'touredge8' },
];

export const canHaveHosel = (type: ClubType) =>
  type === ClubType.DRIVER || type === ClubType.WOOD || type === ClubType.HYBRID;

export const detectHoselSystem = (club: Pick<Club, 'brand' | 'model' | 'type'>): string | undefined =>
  RULES.find(r => r.types.includes(club.type) && r.brand.test(club.brand) && r.model.test(club.model))?.system;

// A saved choice wins ('none' = not adjustable); otherwise auto-detect.
export const getHoselSystemKey = (club: Club): string | undefined => {
  if (!canHaveHosel(club.type)) return undefined;
  if (club.hoselSystem === 'none') return undefined;
  if (club.hoselSystem && HOSEL_SYSTEMS[club.hoselSystem]) return club.hoselSystem;
  return detectHoselSystem(club);
};

const MINUS = '−';
const trim = (n: number) => Math.abs(n).toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
const signed = (n: number) => (n > 0 ? '+' : n < 0 ? MINUS : '±') + trim(n);

export const fmtLoftChange = (d: number) => (d === 0 ? 'Std' : `${signed(d)}°`);
export const fmtLie = (d: number) => (d === 0 ? 'Std' : `${trim(d)}° ${d > 0 ? 'up' : 'flat'}`);
export const fmtFace = (f?: number, approx?: boolean) => {
  if (f === undefined) return '—';
  if (f === 0) return 'Square';
  return `${approx ? '≈' : ''}${trim(f)}° ${f > 0 ? 'closed' : 'open'}`;
};
export const fmtLoft = (n: number) => `${(Math.round(n * 100) / 100).toString()}°`;
