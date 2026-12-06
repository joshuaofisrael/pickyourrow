import airlinesJson from './airlines.json';
import aircraftJson from './aircraft.json';
import type { Airline, AircraftConfig, CabinSection } from './types';

export const airlines = airlinesJson as Airline[];
export const aircraftConfigs = aircraftJson as AircraftConfig[];

export function getAirline(slug: string): Airline | undefined {
  return airlines.find((a) => a.slug === slug);
}

export function getAircraft(slug: string): AircraftConfig | undefined {
  return aircraftConfigs.find((a) => a.slug === slug);
}

export function getAircraftByAirline(airlineSlug: string): AircraftConfig[] {
  return aircraftConfigs.filter((a) => a.airlineSlug === airlineSlug);
}

export function getAircraftByType(typeSlug: string): AircraftConfig[] {
  // typeSlug like "737-900er" or "a320" — match aircraftType slugified-ish
  const norm = typeSlug.toLowerCase().replace(/\s+/g, '-');
  return aircraftConfigs.filter((a) => {
    const t = a.aircraftType.toLowerCase().replace(/\s+/g, '-');
    const fam = a.aircraftFamily.toLowerCase();
    return t === norm || t.includes(norm) || fam === norm || a.slug.endsWith(`-${norm}`);
  });
}

/** Unique aircraft type pages: keyed by a URL-friendly type slug */
export function getUniqueAircraftTypes(): { typeSlug: string; label: string; configs: AircraftConfig[] }[] {
  const map = new Map<string, { label: string; configs: AircraftConfig[] }>();
  for (const c of aircraftConfigs) {
    const typeSlug = c.aircraftType
      .toLowerCase()
      .replace(/boeing\s+/i, '')
      .replace(/airbus\s+/i, '')
      .replace(/\s+/g, '-');
    const existing = map.get(typeSlug);
    if (existing) {
      existing.configs.push(c);
    } else {
      map.set(typeSlug, { label: c.aircraftType, configs: [c] });
    }
  }
  return Array.from(map.entries()).map(([typeSlug, v]) => ({ typeSlug, ...v }));
}

function sectionSeatCount(cabin: CabinSection): number {
  const missing = new Set(
    (cabin.missingRows ?? []).filter((row) => row >= cabin.startRow && row <= cabin.endRow),
  );
  let rows = 0;
  for (let row = cabin.startRow; row <= cabin.endRow; row++) {
    if (!missing.has(row)) rows++;
  }
  const perRow = cabin.layout.reduce((sum, block) => sum + block.letters.length, 0);
  return rows * perRow;
}

function layoutCode(cabin: CabinSection): string {
  return cabin.layout.map((block) => block.letters.length).join('-');
}

/** Economy section with the most seats. A one row tail cannot define the cabin. */
export function dominantEconomyCabin(config: AircraftConfig): CabinSection {
  const economy = config.cabins.filter((cabin) => cabin.cabinClass === 'economy');
  const pool = economy.length > 0 ? economy : config.cabins;
  let best = pool[0];
  let bestCount = -1;
  for (const cabin of pool) {
    const count = sectionSeatCount(cabin);
    if (count > bestCount) {
      best = cabin;
      bestCount = count;
    }
  }
  return best;
}

export function layoutString(config: AircraftConfig): string {
  return layoutCode(dominantEconomyCabin(config));
}

/**
 * The published economy layout is the dominant section, never a shorter tail.
 * A tail of single seats must not be reported as the cabin cross section.
 */
export function assertDominantLayouts(configs: AircraftConfig[]): void {
  for (const config of configs) {
    const economy = config.cabins.filter((cabin) => cabin.cabinClass === 'economy');
    const dominant = dominantEconomyCabin(config);
    const published = layoutString(config);
    const dominantCode = layoutCode(dominant);
    if (published !== dominantCode) {
      throw new Error(`${config.slug} publishes ${published}, but the dominant section is ${dominantCode}`);
    }
    if (economy.length === 0) continue;
    const tail = economy[economy.length - 1];
    const tailCode = layoutCode(tail);
    const tailSeats = sectionSeatCount(tail);
    const dominantSeats = sectionSeatCount(dominant);
    if (tail !== dominant && tailSeats < dominantSeats && published === tailCode) {
      throw new Error(`${config.slug} published the shorter tail layout ${tailCode}`);
    }
    if (published.split('-').every((part) => part === '1') && dominantSeats > tailSeats) {
      throw new Error(`${config.slug} still publishes a single seat stub as the economy layout`);
    }
  }
}
