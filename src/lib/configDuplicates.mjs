/**
 * Same type, same drawn cabin. One shortlist stays. The others redirect to the
 * aircraft page so identical best seats URLs are not published twice.
 * Seat maps stay reachable. Copies point their canonical URL at the aircraft page.
 */
import aircraft from '../data/aircraft.json' with { type: 'json' };
import airlines from '../data/airlines.json' with { type: 'json' };
import reviews from '../data/seat-reviews.json' with { type: 'json' };

const reviewSlugs = new Set(reviews.map((review) => review.slug));
const airlineNameBySlug = new Map(airlines.map((airline) => [airline.slug, airline.name]));

export function typeSlugFor(aircraftType) {
  return aircraftType
    .toLowerCase()
    .replace(/boeing\s+/i, '')
    .replace(/airbus\s+/i, '')
    .replace(/\s+/g, '-');
}

export function aircraftParam(config) {
  const prefix = `${config.airlineSlug}-`;
  return config.slug.startsWith(prefix) ? config.slug.slice(prefix.length) : config.slug;
}

function airlineName(slug) {
  return airlineNameBySlug.get(slug) ?? slug;
}

function geometryKey(config) {
  return JSON.stringify({
    cabins: config.cabins.map((cabin) => ({
      cabinClass: cabin.cabinClass,
      label: cabin.label,
      startRow: cabin.startRow,
      endRow: cabin.endRow,
      missingRows: cabin.missingRows ?? [],
      layout: cabin.layout.map((block) => block.letters),
    })),
    exitRows: config.exitRows,
    facilities: config.facilities.map((facility) => [
      facility.afterRow,
      facility.type,
      facility.side ?? '',
      facility.note ?? '',
    ]),
  });
}

function keeperOf(group) {
  const withReview = group.filter((config) => reviewSlugs.has(config.slug));
  const pool = withReview.length > 0 ? withReview : group;
  return [...pool].sort(
    (a, b) => airlineName(a.airlineSlug).localeCompare(airlineName(b.airlineSlug)) || a.slug.localeCompare(b.slug),
  )[0];
}

function memberOf(config, keeperSlug) {
  const param = aircraftParam(config);
  return {
    slug: config.slug,
    airlineSlug: config.airlineSlug,
    airlineName: airlineName(config.airlineSlug),
    aircraftType: config.aircraftType,
    param,
    keeper: config.slug === keeperSlug,
    bestSeatsPath: `/best-seats/${config.airlineSlug}/${param}/`,
    seatMapPath: `/airlines/${config.airlineSlug}/${param}/seat-map/`,
  };
}

let cachedGroups;

function sameTypeGroups() {
  if (cachedGroups) return cachedGroups;
  const map = new Map();
  for (const config of aircraft) {
    const key = `${config.aircraftType}\0${geometryKey(config)}`;
    const list = map.get(key);
    if (list) list.push(config);
    else map.set(key, [config]);
  }
  cachedGroups = [...map.values()]
    .filter((group) => group.length > 1)
    .map((group) => {
      const keep = keeperOf(group);
      return {
        aircraftType: keep.aircraftType,
        typeSlug: typeSlugFor(keep.aircraftType),
        keeperSlug: keep.slug,
        keeperAirline: airlineName(keep.airlineSlug),
        keeperBestSeatsPath: `/best-seats/${keep.airlineSlug}/${aircraftParam(keep)}/`,
        members: group.map((config) => memberOf(config, keep.slug)),
      };
    });
  return cachedGroups;
}

export function sharedCabinGroups() {
  return sameTypeGroups();
}

export function lookupShared(slug) {
  for (const group of sameTypeGroups()) {
    const member = group.members.find((item) => item.slug === slug);
    if (member) return { group, member };
  }
  return null;
}

/** Old best seats URL to the aircraft page that now holds the comparison. */
export function retiredBestSeatRedirects() {
  const redirects = {};
  for (const group of sameTypeGroups()) {
    for (const member of group.members) {
      if (member.keeper) continue;
      redirects[member.bestSeatsPath] = `/aircraft/${group.typeSlug}/`;
    }
  }
  return redirects;
}

export function nonCanonicalSeatMapPaths() {
  const paths = [];
  for (const group of sameTypeGroups()) {
    for (const member of group.members) {
      if (!member.keeper) paths.push(member.seatMapPath);
    }
  }
  return paths;
}

/**
 * Where to send a best seats click.
 * Retired copies go to the shortlist we kept, which is one real page, not a second copy.
 */
export function bestSeatsLink(config) {
  const shared = lookupShared(config.slug);
  if (shared && !shared.member.keeper) {
    return {
      href: shared.group.keeperBestSeatsPath,
      label: 'Same shortlist',
      retired: true,
    };
  }
  return {
    href: `/best-seats/${config.airlineSlug}/${aircraftParam(config)}/`,
    label: 'Best seats',
    retired: false,
  };
}

/**
 * Other aircraft types that reuse this exact drawing.
 * Returned so a type page can name them without inventing a layout.
 */
export function crossTypeShares(aircraftType) {
  const here = aircraft.filter((config) => config.aircraftType === aircraftType);
  const shares = [];
  const seen = new Set();
  for (const config of here) {
    const key = geometryKey(config);
    const twins = aircraft.filter(
      (other) => other.aircraftType !== aircraftType && geometryKey(other) === key,
    );
    if (twins.length === 0) continue;
    const byType = new Map();
    for (const twin of twins) {
      const list = byType.get(twin.aircraftType);
      if (list) list.push(airlineName(twin.airlineSlug));
      else byType.set(twin.aircraftType, [airlineName(twin.airlineSlug)]);
    }
    for (const [otherType, names] of byType) {
      const id = `${otherType}\0${names.join('|')}`;
      if (seen.has(id)) continue;
      seen.add(id);
      shares.push({
        otherType,
        airlines: [...new Set(names)].sort((a, b) => a.localeCompare(b)),
        here: airlineName(config.airlineSlug),
      });
    }
  }
  return shares;
}
