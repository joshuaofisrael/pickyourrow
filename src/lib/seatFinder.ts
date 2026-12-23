/**
 * Seat finder helpers. Matching and ranking use only cabin metadata already
 * stored on verified Pick Your Row schematics. Nothing here talks to an airline
 * inventory system.
 */
import type { AircraftConfig, CabinSection, FacilityMarker } from '../data/types';
import { aircraftTypeSlug, seatMapPath } from './relatedSeatMaps';
import { scoreSeats } from './scoring';

/** Aircraft types with the most published configs in this directory. */
export const PILOT_AIRCRAFT_TYPES = [
  'Boeing 777-300ER',
  'Boeing 787-9',
  'Airbus A320',
  'Airbus A321',
  'Boeing 737-800',
  'Airbus A350-900',
  'Airbus A321neo',
  'Airbus A320neo',
  'Airbus A330-300',
  'Boeing 787-8',
] as const;

export type FinderGoal = 'sleep' | 'exit' | 'window';

export interface FinderClues {
  lastRow?: number;
  rowCount?: number;
  exits: number[];
  layout?: string;
  letters?: string;
  lavs: number[];
  airlineSlug?: string;
  aircraftType?: string;
}

export interface FinderSeat {
  seatId: string;
  row: number;
  letter: string;
  cabinId: string;
  cabinClass: CabinSection['cabinClass'];
  blockIndex: number;
  indexInBlock: number;
  blockSize: number;
  window: boolean;
  aisle: boolean;
}

export interface FinderMatch {
  slug: string;
  airlineSlug: string;
  airlineName: string;
  aircraftType: string;
  name: string;
  score: number;
  reasons: string[];
  seatMapHref: string;
  typeHubHref: string;
  lastRow: number;
  rowCount: number;
  layout: string;
  letters: string;
  exitRows: number[];
  lavRows: number[];
}

export interface RankedCluster {
  seats: string[];
  score: number;
  goal: FinderGoal;
  notes: string[];
}

export interface FinderConfigPayload {
  slug: string;
  airlineSlug: string;
  airlineName: string;
  aircraftType: string;
  name: string;
  totalSeatsApprox: number;
  cabins: AircraftConfig['cabins'];
  exitRows: number[];
  facilities: FacilityMarker[];
  seatMapHref: string;
  typeHubHref: string;
}

export function isPilotConfig(config: AircraftConfig): boolean {
  return (PILOT_AIRCRAFT_TYPES as readonly string[]).includes(config.aircraftType);
}

export function mainEconomyCabin(config: AircraftConfig): CabinSection {
  const economy = config.cabins.filter((cabin) => cabin.cabinClass === 'economy');
  const pool = economy.length ? economy : config.cabins;
  return [...pool].sort((a, b) => {
    const span = b.endRow - b.startRow - (a.endRow - a.startRow);
    if (span !== 0) return span;
    return lettersInCabin(b).length - lettersInCabin(a).length;
  })[0];
}

export function layoutOf(cabin: CabinSection): string {
  return cabin.layout.map((block) => block.letters.length).join('-');
}

export function lettersInCabin(cabin: CabinSection): string[] {
  return cabin.layout.flatMap((block) => block.letters);
}

export function lastRowOf(config: AircraftConfig): number {
  return Math.max(...config.cabins.map((cabin) => cabin.endRow));
}

export function drawnRowCount(config: AircraftConfig): number {
  let count = 0;
  for (const cabin of config.cabins) {
    const missing = new Set(cabin.missingRows ?? []);
    for (let row = cabin.startRow; row <= cabin.endRow; row++) {
      if (!missing.has(row)) count += 1;
    }
  }
  return count;
}

export function lavRowsOf(config: AircraftConfig): number[] {
  return [...new Set(config.facilities.filter((item) => item.type === 'lav').map((item) => item.afterRow))].sort(
    (a, b) => a - b,
  );
}

export function cabinForRow(config: AircraftConfig, row: number): CabinSection | undefined {
  return config.cabins.find((cabin) => {
    if (row < cabin.startRow || row > cabin.endRow) return false;
    return !(cabin.missingRows ?? []).includes(row);
  });
}

export function seatsForConfig(config: AircraftConfig): FinderSeat[] {
  const seats: FinderSeat[] = [];
  for (const cabin of config.cabins) {
    const missing = new Set(cabin.missingRows ?? []);
    const letters = lettersInCabin(cabin);
    for (let row = cabin.startRow; row <= cabin.endRow; row++) {
      if (missing.has(row)) continue;
      cabin.layout.forEach((block, blockIndex) => {
        block.letters.forEach((letter, indexInBlock) => {
          seats.push({
            seatId: `${row}${letter}`,
            row,
            letter,
            cabinId: cabin.id,
            cabinClass: cabin.cabinClass,
            blockIndex,
            indexInBlock,
            blockSize: block.letters.length,
            window: letter === letters[0] || letter === letters[letters.length - 1],
            aisle: isAisleLetter(letter, cabin),
          });
        });
      });
    }
  }
  return seats;
}

function isAisleLetter(letter: string, cabin: CabinSection): boolean {
  const blocks = cabin.layout;
  if (blocks.length < 2) return false;
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (i === 0 && letter === block.letters[block.letters.length - 1]) return true;
    if (i === blocks.length - 1 && letter === block.letters[0]) return true;
    if (i > 0 && i < blocks.length - 1) {
      if (letter === block.letters[0] || letter === block.letters[block.letters.length - 1]) return true;
    }
  }
  return false;
}

function nearFacility(config: AircraftConfig, row: number, type: 'lav' | 'galley'): boolean {
  return config.facilities.some((item) => item.type === type && Math.abs(item.afterRow - row) <= 1);
}

function normalizeLetters(value: string): string {
  return value.toUpperCase().replace(/[^A-Z]/g, '');
}

function normalizeLayout(value: string): string {
  return value
    .trim()
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, '')
    .replace(/[^0-9-]/g, '');
}

function overlapCount(left: number[], right: number[]): number {
  const set = new Set(right);
  return left.filter((value) => set.has(value)).length;
}

export function matchConfigs(
  configs: FinderConfigPayload[],
  clues: FinderClues,
): FinderMatch[] {
  const scored: FinderMatch[] = [];
  const letterClue = clues.letters ? normalizeLetters(clues.letters) : '';
  const layoutClue = clues.layout ? normalizeLayout(clues.layout) : '';

  for (const config of configs) {
    if (clues.airlineSlug && config.airlineSlug !== clues.airlineSlug) continue;
    if (clues.aircraftType && config.aircraftType !== clues.aircraftType) continue;

    const asConfig = payloadAsConfig(config);
    const main = mainEconomyCabin(asConfig);
    const lastRow = lastRowOf(asConfig);
    const rowCount = drawnRowCount(asConfig);
    const layout = layoutOf(main);
    const letters = lettersInCabin(main).join('');
    const lavRows = lavRowsOf(asConfig);
    const reasons: string[] = [];
    let score = 0;
    let hardMiss = false;

    if (clues.lastRow) {
      if (lastRow === clues.lastRow) {
        score += 8;
        reasons.push(`Last row ${lastRow}`);
      } else if (Math.abs(lastRow - clues.lastRow) === 1) {
        score += 3;
        reasons.push(`Last row ${lastRow}, one off the clue`);
      } else {
        hardMiss = true;
      }
    }

    if (clues.rowCount) {
      if (rowCount === clues.rowCount) {
        score += 5;
        reasons.push(`${rowCount} drawn rows`);
      } else if (Math.abs(rowCount - clues.rowCount) <= 2) {
        score += 2;
        reasons.push(`${rowCount} drawn rows, close to the clue`);
      } else if (!clues.lastRow) {
        hardMiss = true;
      }
    }

    if (layoutClue) {
      if (layout === layoutClue) {
        score += 7;
        reasons.push(`Main cabin ${layout}`);
      } else {
        hardMiss = true;
      }
    }

    if (letterClue) {
      if (letters === letterClue) {
        score += 6;
        reasons.push(`Letters ${letters}`);
      } else if (letters.includes(letterClue) || letterClue.includes(letters)) {
        score += 2;
        reasons.push(`Letters close to ${letters}`);
      } else {
        hardMiss = true;
      }
    }

    if (clues.exits.length) {
      const hits = overlapCount(clues.exits, config.exitRows);
      if (hits === clues.exits.length && clues.exits.length === config.exitRows.length) {
        score += 8;
        reasons.push(`Exit rows ${config.exitRows.join(', ')}`);
      } else if (hits > 0) {
        score += hits * 2;
        reasons.push(`Exit rows overlap on ${hits}`);
      } else {
        hardMiss = true;
      }
    }

    if (clues.lavs.length) {
      const hits = overlapCount(clues.lavs, lavRows);
      if (hits === clues.lavs.length) {
        score += 5;
        reasons.push(`Lavatory rows ${lavRows.join(', ') || 'none marked'}`);
      } else if (hits > 0) {
        score += hits * 2;
        reasons.push(`Lavatory rows overlap on ${hits}`);
      } else if (lavRows.length) {
        score -= 1;
      }
    }

    if (hardMiss) continue;
    if (score === 0 && !clues.airlineSlug && !clues.aircraftType) continue;

    scored.push({
      slug: config.slug,
      airlineSlug: config.airlineSlug,
      airlineName: config.airlineName,
      aircraftType: config.aircraftType,
      name: config.name,
      score,
      reasons: reasons.length ? reasons : ['Airline or type filter only'],
      seatMapHref: config.seatMapHref,
      typeHubHref: config.typeHubHref,
      lastRow,
      rowCount,
      layout,
      letters,
      exitRows: config.exitRows,
      lavRows,
    });
  }

  return scored.sort((a, b) => b.score - a.score || a.airlineName.localeCompare(b.airlineName) || a.slug.localeCompare(b.slug));
}

function payloadAsConfig(config: FinderConfigPayload): AircraftConfig {
  return {
    slug: config.slug,
    airlineSlug: config.airlineSlug,
    aircraftType: config.aircraftType,
    aircraftFamily: '',
    name: config.name,
    configNote: '',
    totalSeatsApprox: config.totalSeatsApprox,
    cabins: config.cabins,
    exitRows: config.exitRows,
    facilities: config.facilities,
    notes: [],
  };
}

function seatGoalScore(
  config: AircraftConfig,
  seat: FinderSeat,
  goal: FinderGoal,
  editorial: Map<string, number>,
): number {
  const last = lastRowOf(config);
  const lav = nearFacility(config, seat.row, 'lav');
  const galley = nearFacility(config, seat.row, 'galley');
  const exit = config.exitRows.includes(seat.row);
  const rear = seat.row >= last - 1;
  const forward = seat.row <= Math.max(6, Math.round(last * 0.28));
  const mid = seat.row > last * 0.28 && seat.row < last * 0.72;
  let score = editorial.get(seat.seatId) ?? 6;

  if (goal === 'sleep') {
    if (seat.window) score += 2.2;
    if (seat.aisle) score += 0.2;
    if (!seat.window && !seat.aisle) score -= 0.8;
    if (lav) score -= 2.4;
    if (galley) score -= 1.4;
    if (rear) score -= 1.1;
    if (mid && !lav && !galley) score += 1.1;
    if (exit) score -= 0.3;
  } else if (goal === 'exit') {
    if (forward) score += 2.4;
    if (seat.aisle) score += 1.6;
    if (exit) score += 0.7;
    if (seat.window) score -= 0.2;
    if (rear) score -= 1.6;
    if (lav) score -= 0.4;
  } else {
    if (seat.window) score += 3;
    if (!seat.window && !seat.aisle) score -= 1;
    if (lav) score -= 1.2;
    if (galley) score -= 0.8;
    if (rear) score -= 0.6;
    if (mid) score += 0.4;
  }
  return score;
}

function clusterNotes(config: AircraftConfig, seats: FinderSeat[], goal: FinderGoal): string[] {
  const notes: string[] = [];
  const windows = seats.filter((seat) => seat.window).length;
  const lav = seats.some((seat) => nearFacility(config, seat.row, 'lav'));
  const galley = seats.some((seat) => nearFacility(config, seat.row, 'galley'));
  const exit = seats.some((seat) => config.exitRows.includes(seat.row));
  const rows = [...new Set(seats.map((seat) => seat.row))];
  if (windows) notes.push(`${windows} window seat${windows === 1 ? '' : 's'} in this group`);
  if (lav) notes.push('Near a lavatory on this schematic');
  if (galley) notes.push('Near a galley on this schematic');
  if (exit) notes.push('Includes an exit row. Check airline age and assist rules');
  if (rows.length > 1) notes.push(`Split across rows ${rows.join(' and ')}`);
  if (goal === 'sleep' && windows && !lav) notes.push('Quieter side of the cabin for rest');
  if (goal === 'exit' && seats.some((seat) => seat.aisle)) notes.push('Aisle access helps a faster walk off');
  if (goal === 'window' && windows === 0) notes.push('No window letter in this group');
  return notes;
}

function combinations<T>(items: T[], size: number): T[][] {
  if (size <= 0 || size > items.length) return [];
  const out: T[][] = [];
  const walk = (start: number, picked: T[]) => {
    if (picked.length === size) {
      out.push([...picked]);
      return;
    }
    for (let i = start; i < items.length; i++) {
      picked.push(items[i]);
      walk(i + 1, picked);
      picked.pop();
    }
  };
  walk(0, []);
  return out;
}

function connectedSameRow(seats: FinderSeat[]): boolean {
  if (seats.length <= 1) return true;
  const row = seats[0].row;
  if (seats.some((seat) => seat.row !== row)) return false;
  const ordered = [...seats].sort((a, b) => a.blockIndex - b.blockIndex || a.indexInBlock - b.indexInBlock);
  for (let i = 1; i < ordered.length; i++) {
    const prev = ordered[i - 1];
    const next = ordered[i];
    if (prev.blockIndex === next.blockIndex) {
      if (next.indexInBlock !== prev.indexInBlock + 1) return false;
    } else if (next.blockIndex === prev.blockIndex + 1) {
      // Across one aisle only when both seats sit on the facing aisle edges.
      if (prev.indexInBlock !== prev.blockSize - 1 || next.indexInBlock !== 0) return false;
    } else {
      return false;
    }
  }
  return true;
}

export function rankClusters(
  config: FinderConfigPayload,
  availableIds: string[],
  partySize: number,
  goal: FinderGoal,
  limit = 8,
): RankedCluster[] {
  const asConfig = payloadAsConfig(config);
  const available = new Set(availableIds);
  const seats = seatsForConfig(asConfig).filter((seat) => available.has(seat.seatId));
  if (partySize < 1 || partySize > 6 || seats.length < partySize) return [];

  const editorial = new Map(scoreSeats(asConfig).map((item) => [item.seatId, item.score]));
  const byRow = new Map<number, FinderSeat[]>();
  for (const seat of seats) {
    const list = byRow.get(seat.row) ?? [];
    list.push(seat);
    byRow.set(seat.row, list);
  }

  const candidates: FinderSeat[][] = [];
  const seen = new Set<string>();
  const remember = (group: FinderSeat[]) => {
    const key = group
      .map((seat) => seat.seatId)
      .sort()
      .join(',');
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push(group);
  };

  if (partySize === 1) {
    for (const seat of seats) remember([seat]);
  } else {
    for (const rowSeats of byRow.values()) {
      for (const group of combinations(rowSeats, partySize)) {
        if (connectedSameRow(group)) remember(group);
      }
    }

    const rows = [...byRow.keys()].sort((a, b) => a - b);
    for (let i = 0; i < rows.length - 1; i++) {
      const first = byRow.get(rows[i]) ?? [];
      const second = byRow.get(rows[i + 1]) ?? [];
      if (rows[i + 1] !== rows[i] + 1) continue;
      const pool = [...first, ...second];
      if (pool.length < partySize) continue;
      for (const group of combinations(pool, partySize)) {
        const rowSet = new Set(group.map((seat) => seat.row));
        if (rowSet.size !== 2) continue;
        const top = group.filter((seat) => seat.row === rows[i]);
        const bottom = group.filter((seat) => seat.row === rows[i + 1]);
        if (!connectedSameRow(top) || !connectedSameRow(bottom)) continue;
        const topLetters = new Set(top.map((seat) => seat.letter));
        const aligned = bottom.filter((seat) => topLetters.has(seat.letter)).length;
        if (aligned === 0) continue;
        remember(group);
      }
    }
  }

  return candidates
    .map((group) => {
      const score =
        group.reduce((sum, seat) => sum + seatGoalScore(asConfig, seat, goal, editorial), 0) / group.length;
      return {
        seats: group.map((seat) => seat.seatId),
        score: Math.round(score * 10) / 10,
        goal,
        notes: clusterNotes(asConfig, group, goal),
      };
    })
    .sort((a, b) => b.score - a.score || a.seats.join(',').localeCompare(b.seats.join(',')))
    .slice(0, limit);
}

const CABIN_FILL: Record<CabinSection['cabinClass'], string> = {
  first: '#1e3a5f',
  business: '#243b6b',
  premium: '#2f6f6a',
  economy: '#3d5a80',
};

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Interactive schematic. Geometry follows the same original SVG engine as the seat map pages. */
export function buildFinderSvg(
  config: FinderConfigPayload,
  opts?: { available?: Set<string>; selected?: Set<string> },
): string {
  const available = opts?.available ?? new Set<string>();
  const selected = opts?.selected ?? new Set<string>();
  const SEAT_W = 22;
  const SEAT_H = 18;
  const SEAT_GAP_X = 4;
  const SEAT_GAP_Y = 6;
  const AISLE_W = 18;
  const MARGIN_X = 48;
  const MARGIN_Y = 36;
  const FACILITY_H = 16;

  let maxSeatCols = 0;
  for (const cabin of config.cabins) {
    let cols = 0;
    for (let i = 0; i < cabin.layout.length; i++) {
      cols += cabin.layout[i].letters.length;
      if (i < cabin.layout.length - 1) cols += 1;
    }
    maxSeatCols = Math.max(maxSeatCols, cols);
  }

  const contentWidth = MARGIN_X + maxSeatCols * (SEAT_W + SEAT_GAP_X) + AISLE_W + MARGIN_X;
  const facilityByAfter = new Map<number, FacilityMarker[]>();
  for (const facility of config.facilities) {
    const list = facilityByAfter.get(facility.afterRow) ?? [];
    list.push(facility);
    facilityByAfter.set(facility.afterRow, list);
  }

  let y = MARGIN_Y + 8;
  const parts: string[] = [];

  const drawFacilityBand = (afterRow: number) => {
    const list = facilityByAfter.get(afterRow);
    if (!list || list.length === 0) return;
    for (const facility of list) {
      if (facility.type === 'bulkhead') {
        parts.push(
          `<rect x="${MARGIN_X - 8}" y="${y}" width="${contentWidth - 2 * MARGIN_X + 16}" height="3" fill="#475569" rx="1"/>`,
        );
        y += 8;
        continue;
      }
      const label = facility.type === 'lav' ? 'WC' : facility.type === 'galley' ? 'GY' : 'EXIT';
      const fill = facility.type === 'lav' ? '#94a3b8' : facility.type === 'galley' ? '#a8a29e' : '#f59e0b';
      const bandW = contentWidth - 2 * MARGIN_X;
      parts.push(`<rect x="${MARGIN_X}" y="${y}" width="${bandW}" height="${FACILITY_H}" fill="${fill}" opacity="0.35" rx="3"/>`);
      parts.push(
        `<text x="${contentWidth / 2}" y="${y + FACILITY_H - 4}" text-anchor="middle" font-size="9" font-family="system-ui,sans-serif" fill="#1e293b" font-weight="600">${label}</text>`,
      );
      y += FACILITY_H + 4;
    }
  };

  drawFacilityBand(0);

  for (const cabin of config.cabins) {
    const missing = new Set(cabin.missingRows ?? []);
    parts.push(
      `<text x="${MARGIN_X - 4}" y="${y + 4}" font-size="10" font-family="system-ui,sans-serif" fill="#64748b" font-weight="600">${escapeXml(cabin.label)}</text>`,
    );
    y += 14;

    for (let row = cabin.startRow; row <= cabin.endRow; row++) {
      if (missing.has(row)) continue;
      let x = MARGIN_X;
      for (let bi = 0; bi < cabin.layout.length; bi++) {
        const block = cabin.layout[bi];
        for (const letter of block.letters) {
          const seatId = `${row}${letter}`;
          const isExit = config.exitRows.includes(row);
          const isSelected = selected.has(seatId);
          const isAvailable = available.has(seatId);
          const fill = isSelected ? '#16a34a' : isAvailable ? '#ca8a04' : isExit ? '#0ea5e9' : CABIN_FILL[cabin.cabinClass];
          parts.push(
            `<rect class="finder-seat" data-seat="${seatId}" x="${x}" y="${y}" width="${SEAT_W}" height="${SEAT_H}" rx="3" fill="${fill}" stroke="#0f172a" stroke-width="0.8" tabindex="0" role="button" aria-pressed="${isAvailable ? 'true' : 'false'}" aria-label="Seat ${seatId}${isAvailable ? ', marked open' : ''}"/>`,
          );
          parts.push(
            `<text x="${x + SEAT_W / 2}" y="${y + SEAT_H / 2 + 3.5}" text-anchor="middle" font-size="8" font-family="system-ui,sans-serif" fill="#f8fafc" pointer-events="none">${letter}</text>`,
          );
          x += SEAT_W + SEAT_GAP_X;
        }
        if (bi < cabin.layout.length - 1) x += AISLE_W - SEAT_GAP_X;
      }
      parts.push(
        `<text x="${MARGIN_X - 10}" y="${y + SEAT_H / 2 + 3}" text-anchor="end" font-size="9" font-family="system-ui,sans-serif" fill="#475569">${row}</text>`,
      );
      y += SEAT_H + SEAT_GAP_Y;
      drawFacilityBand(row);
    }
    y += 6;
  }

  const height = y + MARGIN_Y;
  const width = Math.max(contentWidth, 280);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="${escapeXml(config.name)} seat finder schematic">
  <title>${escapeXml(config.name)}. Original Pick Your Row schematic</title>
  <rect width="${width}" height="${height}" fill="#f1f5f9"/>
  <rect x="${MARGIN_X - 16}" y="${MARGIN_Y - 20}" width="${width - 2 * (MARGIN_X - 16)}" height="${height - MARGIN_Y}" fill="none" stroke="#94a3b8" stroke-width="2" rx="40"/>
  <text x="${width / 2}" y="18" text-anchor="middle" font-size="11" font-family="system-ui,sans-serif" fill="#334155" font-weight="600">FRONT / NOSE</text>
  ${parts.join('\n  ')}
  <text x="${width / 2}" y="${height - 10}" text-anchor="middle" font-size="9" font-family="system-ui,sans-serif" fill="#64748b">Original Pick Your Row schematic. Not a live inventory.</text>
</svg>`;
}

export function toFinderPayload(
  config: AircraftConfig,
  airlineName: string,
): FinderConfigPayload {
  return {
    slug: config.slug,
    airlineSlug: config.airlineSlug,
    airlineName,
    aircraftType: config.aircraftType,
    name: config.name,
    totalSeatsApprox: config.totalSeatsApprox,
    cabins: config.cabins,
    exitRows: config.exitRows,
    facilities: config.facilities,
    seatMapHref: seatMapPath(config),
    typeHubHref: `/aircraft/${aircraftTypeSlug(config.aircraftType)}/`,
  };
}

export function parseNumberList(value: string): number[] {
  return value
    .split(/[,\s]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => Number(part))
    .filter((num) => Number.isInteger(num) && num >= 0);
}

export function shareSummary(options: {
  match: FinderMatch;
  partySize: number;
  goal: FinderGoal;
  seats: string[];
  url: string;
}): string {
  const goalLabel = options.goal === 'sleep' ? 'sleep' : options.goal === 'exit' ? 'quick exit' : 'window';
  return [
    'Pick Your Row seat bank',
    `${options.match.airlineName} ${options.match.aircraftType} typical schematic`,
    `Party of ${options.partySize}, ranked for ${goalLabel}`,
    `Seats: ${options.seats.join(' ')}`,
    'These are seats marked on a planning drawing. Confirm the live map with the airline. This is not a reservation.',
    options.url,
  ].join('\n');
}
