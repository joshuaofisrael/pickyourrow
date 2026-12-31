import type { Airline, AircraftConfig } from '../data/types';
import { layoutString } from '../data';
import { topSeats } from './scoring';

/** Title text before the site suffix. Google shows roughly this many characters. */
const TITLE_LIMIT = 60;
const DESC_MIN = 140;
const DESC_MAX = 160;

const HONESTY = 'Original illustrative schematic. Configs vary. Not affiliated.';

/** Manufacturer words are not part of how people search a type ("A319", "787-9"). */
export function shortAircraftType(aircraftType: string): string {
  return aircraftType.replace(/^(?:Boeing|Airbus)\s+/i, '');
}

/**
 * Prose dashes become commas, or "to" inside a numeric range.
 * Model codes (737-800) and layouts (3-3) have no spaces, so they stay.
 */
export function softenProseDashes(text: string): string {
  return text
    .replace(/(\d)\s*[–—]\s*(\d)/g, '$1 to $2')
    .replace(/\s*[–—]\s*/g, ', ')
    .replace(/\s+-\s+/g, ', ')
    .replace(/\s+,/g, ',')
    .replace(/,\s*,+/g, ',')
    .replace(/^,\s*/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function listAnd(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

/** Official figures used only where the airline page was checked for this pass. */
const LEAF_OVERRIDES: Record<
  string,
  { title: string; description: string; heading: string; lede: string; sourceLabel: string; sourceUrl: string }
> = {
  'southwest-737-max-7': {
    // Front load Boeing for the GSC query "boeing 737 max 7 seat map" (pos ~14.8).
    title: 'Boeing 737 MAX 7 Southwest Seat Map, 150 Seats',
    description:
      'Boeing 737 MAX 7 seat map for Southwest. Southwest lists 150 seats, six across, and seat 7A has no window. Open the seating chart, then confirm your flight.',
    heading: 'Boeing 737 MAX 7 Southwest seat map',
    lede: 'Southwest lists the Boeing 737 MAX 7 at 150 seats in one economy cabin, six across, with Extra Legroom seats up front and at the exit rows, Preferred seats near the front, and Standard seats toward the back. Seat 7A has no window. These figures come from Southwest airplane seat specifications, checked 31 December 2026. This page is the Southwest row drawing; the airline comparison lives on the Boeing 737 MAX 7 seating layout page.',
    sourceLabel: 'Southwest airplane seat specifications',
    sourceUrl: 'https://support.southwest.com/helpcenter/article/airplane-specifications',
  },
  'delta-a321': {
    title: 'Delta Airbus A321 seat map, 191 seats',
    description:
      'Delta Airbus A321 seat map. Delta lists 191 seats: 20 Delta First, 35 Delta Comfort and 136 Delta Main. Open the seating chart, then confirm your flight.',
    heading: 'Delta Airbus A321 seat map',
    lede: 'Delta lists 191 seats on the Airbus A321-200: 20 Delta First, 35 Delta Comfort and 136 Delta Main. A seat number is a row plus a letter. This drawing is illustrative, so match the row on the Delta map for your flight.',
    sourceLabel: 'Delta Airbus A321-200 aircraft page',
    sourceUrl: 'https://www.delta.com/us/en/aircraft/airbus/a321',
  },
  'delta-a330-300': {
    title: 'Delta Airbus A330-300 seat map, 282 seats',
    description:
      'Delta Airbus A330-300 seat map. Delta lists 282 seats, with Delta Main in rows 33 to 59. Open the seating chart and seat numbers, then confirm your flight.',
    heading: 'Delta Airbus A330-300 seat map',
    lede: 'Delta lists 282 seats on the Airbus A330-300: 34 Delta One, 21 Premium Select, 24 Delta Comfort and 203 Delta Main. On the Delta map, Delta Main runs from row 33 to row 59. This drawing uses simplified row numbers, so use the Delta chart for the seat you buy.',
    sourceLabel: 'Delta Airbus A330-300 aircraft page',
    sourceUrl: 'https://www.delta.com/us/en/aircraft/airbus/a330-300',
  },
};

export function leafHeading(airline: Airline, config: AircraftConfig): string {
  return LEAF_OVERRIDES[config.slug]?.heading ?? `${airline.name} ${config.aircraftType} seat map`;
}

export function leafTitle(airline: Airline, config: AircraftConfig): string {
  const override = LEAF_OVERRIDES[config.slug];
  if (override) return override.title;

  const type = shortAircraftType(config.aircraftType);
  const withMaker = `${airline.name} ${config.aircraftType} seat map`;
  const withAnd = `${airline.name} ${type} seat map and seating plan`;
  const withComma = `${airline.name} ${type} seat map, seating plan`;
  const seatMapOnly = `${airline.name} ${type} seat map`;
  const lead =
    withMaker.length <= TITLE_LIMIT && /^(?:Boeing|Airbus)\s+/i.test(config.aircraftType)
      ? withMaker
      : withAnd.length <= TITLE_LIMIT
        ? withAnd
        : withComma.length <= TITLE_LIMIT
          ? withComma
          : seatMapOnly;

  const hooks = [`${config.totalSeatsApprox} seats`, `layout ${layoutString(config)}`];
  for (const hook of hooks) {
    const candidate = `${lead}, ${hook}`;
    if (candidate.length <= TITLE_LIMIT) return candidate;
  }
  return lead;
}

export function leafLede(config: AircraftConfig): string | null {
  return LEAF_OVERRIDES[config.slug]?.lede ?? null;
}

export function leafSource(config: AircraftConfig): { label: string; url: string } | null {
  const override = LEAF_OVERRIDES[config.slug];
  if (!override) return null;
  return { label: override.sourceLabel, url: override.sourceUrl };
}

function cabinSentences(config: AircraftConfig): string[] {
  const labels = config.cabins.map((cabin) => cabin.label);
  const count = labels.length === 1 ? '1 cabin.' : `${labels.length} cabins.`;
  if (labels.length === 1) return [count, `Cabin: ${labels[0]}.`];
  if (labels.length === 2) return [count, `Cabins: ${labels[0]} and ${labels[1]}.`];
  return [count, `Cabins: ${listAnd(labels)}.`];
}

function pickSentences(config: AircraftConfig): string[] {
  const ids = topSeats(config, 3).map((seat) => seat.seatId);
  const sentences: string[] = [];
  if (ids.length >= 3) sentences.push(`Editorial picks ${ids[0]}, ${ids[1]}, and ${ids[2]}.`);
  if (ids.length >= 2) sentences.push(`Editorial picks ${ids[0]} and ${ids[1]}.`);
  if (ids.length >= 1) sentences.push(`Editorial pick ${ids[0]}.`);
  return sentences;
}

function exitSentences(exitRows: number[]): string[] {
  if (exitRows.length === 0) return [];
  if (exitRows.length === 1) return [`Exit row ${exitRows[0]}.`];
  return [`Exit rows ${listAnd(exitRows.map(String))}.`];
}

/** Higher tuples win. Editorial picks come first, then honesty and cabin detail. */
function descriptionRank(text: string, typical: boolean): number[] {
  const namedCabins = text.includes('Cabin:') || text.includes('Cabins:');
  return [
    text.includes('Editorial pick') ? 1 : 0,
    typical ? 1 : 0,
    namedCabins ? 1 : 0,
    text.includes('Editorial picks') ? 1 : 0,
    /\d+ cabins?\./.test(text) ? 1 : 0,
    text.includes('Exit row') ? 1 : 0,
    -Math.abs(text.length - 152),
  ];
}

function rankBetter(left: number[], right: number[]): boolean {
  for (let i = 0; i < left.length; i++) {
    if (left[i] !== right[i]) return left[i] > right[i];
  }
  return false;
}

export function leafDescription(airline: Airline, config: AircraftConfig): string {
  const override = LEAF_OVERRIDES[config.slug];
  if (override) return override.description;

  const type = shortAircraftType(config.aircraftType);
  const layout = layoutString(config);
  const seats = config.totalSeatsApprox;
  const bases: { text: string; typical: boolean }[] = [
    {
      text: `Typical ${airline.name} ${type} seating chart, about ${seats} seats, layout ${layout}.`,
      typical: true,
    },
    {
      text: `${airline.name} ${type} seating chart, about ${seats} seats, layout ${layout}.`,
      typical: false,
    },
  ];
  const groups = [cabinSentences(config), pickSentences(config), exitSentences(config.exitRows)];

  let best: string | null = null;
  let bestRank: number[] | null = null;

  for (const base of bases) {
    const choices: string[][] = [[]];
    for (const group of groups) {
      const next: string[][] = [];
      for (const choice of choices) {
        next.push(choice);
        for (const sentence of group) next.push([...choice, sentence]);
      }
      choices.splice(0, choices.length, ...next);
    }
    for (const extra of choices) {
      const text = [base.text, ...extra, HONESTY].join(' ');
      if (text.length < DESC_MIN || text.length > DESC_MAX) continue;
      const rank = descriptionRank(text, base.typical);
      if (!bestRank || rankBetter(rank, bestRank)) {
        best = text;
        bestRank = rank;
      }
    }
  }

  if (!best) {
    throw new Error(`No 140 to 160 character description for ${config.slug}`);
  }
  return best;
}

export function assertLeafMeta(airlines: Airline[], configs: AircraftConfig[]): void {
  const seen = new Map<string, string>();
  for (const config of configs) {
    const airline = airlines.find((item) => item.slug === config.airlineSlug);
    if (!airline) throw new Error(`Missing airline for ${config.slug}`);
    const title = leafTitle(airline, config);
    const description = leafDescription(airline, config);
    if (/[–—]/.test(title) || /[–—]/.test(description)) {
      throw new Error(`Leaf title or description contains an em or en dash (${config.slug})`);
    }
    if (title.length > TITLE_LIMIT) {
      throw new Error(`Leaf title is ${title.length} characters (${config.slug}): ${title}`);
    }
    if (description.length < DESC_MIN || description.length > DESC_MAX) {
      throw new Error(`Leaf description is ${description.length} characters (${config.slug}): ${description}`);
    }
    const previous = seen.get(title);
    if (previous) {
      throw new Error(`Duplicate leaf title "${title}" on ${config.slug} and ${previous}`);
    }
    seen.set(title, config.slug);
  }
}
