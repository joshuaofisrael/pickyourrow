import type { AircraftConfig, CabinSection } from '../data/types';
import { cautionSeats, topSeats } from './scoring';

function listAnd(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function proseLabel(label: string): string {
  return label.replace(/[-–—]/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

function blocksPhrase(cabin: CabinSection): string {
  const parts = cabin.layout.map((block) => String(block.letters.length));
  if (parts.length === 1) return `a single block of ${parts[0]}`;
  if (parts.length === 2) return `blocks of ${parts[0]} and ${parts[1]}`;
  return `blocks of ${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}

function isSingleSeatStub(cabin: CabinSection, cabins: CabinSection[]): boolean {
  if (cabin.startRow !== cabin.endRow) return false;
  if (!cabin.layout.every((block) => block.letters.length === 1)) return false;
  return cabins.some(
    (other) =>
      other !== cabin &&
      other.cabinClass === cabin.cabinClass &&
      drawnRows(other) > drawnRows(cabin),
  );
}

function cabinSentence(cabin: CabinSection, cabins: CabinSection[]): string {
  if (isSingleSeatStub(cabin, cabins)) {
    return `${proseLabel(cabin.label)} also has a shortened last row, row ${cabin.startRow}, drawn as single seats. That row is not the cabin cross section.`;
  }
  const span =
    cabin.startRow === cabin.endRow ? `row ${cabin.startRow}` : `rows ${cabin.startRow} to ${cabin.endRow}`;
  const missing = cabin.missingRows?.length
    ? ` Rows skipped in that span: ${listAnd(cabin.missingRows.map(String))}.`
    : '';
  const rows = drawnRows(cabin);
  return `${proseLabel(cabin.label)} is ${span}, ${blocksPhrase(cabin)}, ${rows} ${rows === 1 ? 'row' : 'rows'} drawn.${missing}`;
}

function drawnRows(cabin: CabinSection): number {
  const missing = new Set(cabin.missingRows ?? []);
  let rows = 0;
  for (let row = cabin.startRow; row <= cabin.endRow; row++) {
    if (!missing.has(row)) rows++;
  }
  return rows;
}

function sidePhrase(side: string | undefined): string {
  if (side === 'left') return ' on the left';
  if (side === 'right') return ' on the right';
  if (side === 'center') return ' in the center';
  if (side === 'both') return ' on both sides';
  return '';
}

/** Configuration specific best seats copy. Facts come from the drawn cabin only. */
export function bestSeatReasoning(config: AircraftConfig): string[] {
  const paragraphs: string[] = [];

  const cabinBits = config.cabins.map((cabin) => cabinSentence(cabin, config.cabins));
  paragraphs.push(cabinBits.join(' '));

  if (config.exitRows.length === 0) {
    paragraphs.push(
      'This drawing does not mark an exit row. If the airline sells extra legroom, it is not shown as a door row here.',
    );
  } else {
    const placed = config.exitRows.map((row) => {
      const cabin = config.cabins.find(
        (item) => row >= item.startRow && row <= item.endRow && !(item.missingRows ?? []).includes(row),
      );
      return cabin ? `Row ${row} is in ${proseLabel(cabin.label)}` : `Row ${row} is marked`;
    });
    const listed = listAnd(config.exitRows.map(String));
    paragraphs.push(
      `Exit ${config.exitRows.length === 1 ? 'row' : 'rows'} on this drawing: ${listed}. ${placed.join('. ')}.`,
    );
  }

  const markers = config.facilities.filter(
    (facility) => facility.type === 'lav' || facility.type === 'galley' || facility.type === 'bulkhead',
  );
  if (markers.length > 0) {
    const bits = markers.map((facility) => {
      const where = facility.afterRow === 0 ? 'ahead of the first row' : `after row ${facility.afterRow}`;
      const kind =
        facility.type === 'lav' ? 'A lavatory is marked' : facility.type === 'galley' ? 'A galley is marked' : 'A bulkhead is marked';
      return `${kind} ${where}${sidePhrase(facility.side)}`;
    });
    paragraphs.push(`${bits.join('. ')}.`);
  }

  const tops = topSeats(config, 5);
  const exits = tops.filter((seat) => seat.tags.includes('exit')).map((seat) => seat.seatId);
  const bulkheads = tops
    .filter((seat) => seat.tags.includes('bulkhead') && !seat.tags.includes('exit'))
    .map((seat) => seat.seatId);
  const cautions = cautionSeats(config, 4);
  const nearLav = cautions.filter((seat) => seat.tags.includes('near-lav')).map((seat) => seat.seatId);
  const nearGalley = cautions
    .filter((seat) => seat.tags.includes('near-galley') && !seat.tags.includes('near-lav'))
    .map((seat) => seat.seatId);
  const why: string[] = [];
  if (exits.length > 0) {
    why.push(
      `${listAnd(exits)} ${exits.length === 1 ? 'is an exit row seat' : 'are exit row seats'} on this drawing, which is why the heuristic ranks ${exits.length === 1 ? 'it' : 'them'} highly.`,
    );
  }
  if (bulkheads.length > 0) {
    why.push(
      `${listAnd(bulkheads)} ${bulkheads.length === 1 ? 'sits' : 'sit'} at a bulkhead on this drawing.`,
    );
  }
  if (nearLav.length > 0) {
    why.push(
      `${listAnd(nearLav)} ${nearLav.length === 1 ? 'is' : 'are'} among the lowest scores because a lavatory marker sits within one row.`,
    );
  }
  if (nearGalley.length > 0) {
    why.push(
      `${listAnd(nearGalley)} ${nearGalley.length === 1 ? 'is' : 'are'} among the lowest scores because a galley marker sits within one row.`,
    );
  }
  if (why.length > 0) paragraphs.push(why.join(' '));

  paragraphs.push(
    'These notes describe this schematic only. Exit eligibility, fees, and the live row numbers belong to the airline. Confirm the aircraft on your ticket before you pay for a row.',
  );

  return paragraphs;
}
