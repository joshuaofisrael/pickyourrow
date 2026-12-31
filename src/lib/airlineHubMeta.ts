import type { AircraftConfig, Airline } from '../data/types';
const TITLE_LIMIT = 60;

export interface AirlineHubCopy {
  title: string;
  description: string;
  heading: string;
  intro: string;
}

function listAnd(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function typeList(configs: AircraftConfig[]): string {
  return listAnd(configs.map((config) => config.aircraftType));
}

function fitTitle(candidates: string[]): string {
  for (const candidate of candidates) {
    if (candidate.length <= TITLE_LIMIT) return candidate;
  }
  return candidates[candidates.length - 1];
}

/** Search titles, H1s, and opening lines for airline hubs. */
export function airlineHubCopy(airline: Airline, configs: AircraftConfig[]): AirlineHubCopy {
  const override = HUB_OVERRIDES[airline.slug];
  if (override) return override;

  const count = configs.length;
  const types = typeList(configs);
  const seatMapWord = count === 1 ? 'seat map' : 'seat maps';
  const title = fitTitle([
    count === 0 ? `${airline.name} seat map` : `${airline.name} ${seatMapWord}: ${types}`,
    count === 0 ? `${airline.name} seat map` : `${airline.name} ${seatMapWord}`,
    `${airline.name} seat map`,
  ]);
  const description =
    count === 0
      ? `No illustrative ${airline.name} seat map is published here yet. Confirm any seat with ${airline.name}.`
      : `${airline.name} ${seatMapWord} for ${types}. Match the aircraft on your ticket, then open that seating chart. Confirm the live map with ${airline.name}.`;
  const heading = count === 1 ? `${airline.name} seat map` : `${airline.name} seat maps`;
  const intro =
    count === 0
      ? `No ${airline.name} seat map is drawn here yet. Confirm the aircraft and the live seat map with ${airline.name}.`
      : `These ${airline.name} seat maps cover ${types}. Match the aircraft on your ticket, then open that seat map. The drawings are illustrative, and ${airline.name} sets the live cabin.`;

  return { title, description, heading, intro };
}

const HUB_OVERRIDES: Record<string, AirlineHubCopy> = {
  'air-india': {
    title: 'Air India seat map: A320neo, 787 and 777',
    description:
      'Air India seat map for the Airbus A320neo, Boeing 787-8 and Boeing 777-300ER. Match the aircraft on your ticket, then open that seating chart.',
    heading: 'Air India seat map',
    intro:
      'Air India seat maps on this page cover the Airbus A320neo, Boeing 787-8 and Boeing 777-300ER. Match the aircraft on your ticket, then open that seat map. These drawings are illustrative. Air India can fly more than one cabin on the same type, so confirm the live map before you pay for a seat.',
  },
  'philippine-airlines': {
    title: 'Philippine Airlines seat map: A321neo, A330, A350',
    description:
      'Philippine Airlines seat map for the Airbus A321neo, Airbus A330-300 and Airbus A350-900. Match the aircraft on your ticket, then open that seating chart.',
    heading: 'Philippine Airlines seat map',
    intro:
      'Philippine Airlines seat maps on this page cover the Airbus A321neo, Airbus A330-300 and Airbus A350-900. Match the aircraft on your ticket, then open that seat map. PAL publishes more than one cabin for some of these types, so confirm the live map before you choose a row.',
  },
  delta: {
    title: 'Delta Air Lines seat map and seating chart',
    description:
      'Delta seat map and seating chart with seat numbers for the Airbus A321, Airbus A330-300, Airbus A350-900, Airbus A220-100, Boeing 737-900ER and Boeing 757-200.',
    heading: 'Delta Air Lines seat map',
    intro:
      'A Delta seat number is a row plus a letter. This Delta Air Lines seat map hub covers the Airbus A321, Airbus A330-300, Airbus A350-900, Airbus A220-100, Boeing 737-900ER and Boeing 757-200. Match the aircraft on your ticket, then open that seating chart for the row and letter.',
  },
  easyjet: {
    title: 'easyJet seat map and seat selection',
    description:
      'easyJet seat map and seat selection for the A319, A320, A320neo and A321neo. Match the aircraft on your ticket, then open that seating chart before you pay.',
    heading: 'easyJet seat map',
    intro:
      'easyJet seat selection starts with the aircraft. This hub covers the Airbus A319, A320, A320neo and A321neo. Match the type on your booking, then open that seat map. Paid seats and free allocation are set by easyJet, so confirm the live map before you pay.',
  },
  'ethiopian-airlines': {
    title: 'Ethiopian Airlines seat map and seat selection',
    description:
      'Ethiopian Airlines seat map and seat selection for the Boeing 787-8, Boeing 787-9 and Airbus A350-900. Match the aircraft on your ticket, then open that chart.',
    heading: 'Ethiopian Airlines seat map',
    intro:
      'Ethiopian Airlines seat selection depends on the aircraft. This hub covers the Boeing 787-8, Boeing 787-9 and Airbus A350-900. Match the type on your ticket, then open that seat map. Confirm the live cabin with Ethiopian Airlines before you pay for a seat.',
  },
  southwest: {
    title: 'Southwest Airlines seat map: 737 and MAX',
    description:
      'Southwest Airlines seat map for the Boeing 737-700, Boeing 737-800, Boeing 737 MAX 7 and Boeing 737-8. Match the aircraft on your ticket, then open that chart.',
    heading: 'Southwest Airlines seat map',
    intro:
      'Southwest Airlines seat maps on this page cover the Boeing 737-700, Boeing 737-800, Boeing 737 MAX 7 and Boeing 737-8. Match the aircraft on your ticket, then open that seat map. Southwest lists 150 seats on the 737 MAX 7. Confirm the live map before you choose a row.',
  },
};
