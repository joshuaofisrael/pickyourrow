/** Types for baggage, lounge, and train content packs. */

import type { AircraftConfig } from './types';

export interface BaggageSource {
  label: string;
  url: string;
  note?: string;
}

export interface BaggageRule {
  /** Fare brand or cabin product name from the airline page. */
  fareOrCabin: string;
  /** What the airline includes for this product. */
  allowance: string;
  /** Optional fee text copied from the airline page. */
  fee?: string;
  /** Optional size limit as printed by the airline. */
  size?: string;
  /** Optional weight limit as printed by the airline. */
  weight?: string;
  notes?: string;
}

export interface BaggageAirline {
  airlineSlug: string;
  /** ISO date YYYY-MM-DD when official pages were opened. */
  lastChecked: string;
  /** Visible date label, no en/em dashes. */
  lastCheckedLabel: string;
  /** One sentence scope note for the page lede. */
  scope: string;
  /** Short caveats (route exceptions, partner flights, etc.). */
  notes: string[];
  carryOn: BaggageRule[];
  checked: BaggageRule[];
  sources: BaggageSource[];
}

export interface LoungeAccessRule {
  /** Who may enter, in the airline or airport's own terms. */
  rule: string;
}

export interface LoungeEntry {
  name: string;
  /** Terminal or concourse location as published. */
  location: string;
  access: LoungeAccessRule[];
  notes?: string;
  /** Optional official lounge page. */
  sourceUrl?: string;
}

export interface LoungeAirport {
  slug: string;
  name: string;
  iata: string;
  city: string;
  country: string;
  lastChecked: string;
  lastCheckedLabel: string;
  summary: string;
  lounges: LoungeEntry[];
  sources: BaggageSource[];
}

export interface TrainOperator {
  slug: string;
  name: string;
  region: string;
  blurb: string;
  sources?: BaggageSource[];
}

/** Same cabin schematic shape as aircraft, keyed by train operator. */
export type TrainConfig = Omit<AircraftConfig, 'airlineSlug'> & {
  operatorSlug: string;
  trainType: string;
};
