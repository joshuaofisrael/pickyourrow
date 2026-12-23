import {
  buildFinderSvg,
  matchConfigs,
  parseNumberList,
  rankClusters,
  shareSummary,
  type FinderClues,
  type FinderConfigPayload,
  type FinderGoal,
  type FinderMatch,
  type RankedCluster,
} from '../lib/seatFinder';

interface PageData {
  configs: FinderConfigPayload[];
  airlines: { slug: string; name: string }[];
  types: string[];
}

function readData(): PageData {
  const node = document.getElementById('seat-finder-data');
  if (!node?.textContent) throw new Error('Seat finder data is missing');
  return JSON.parse(node.textContent) as PageData;
}

function $(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node;
}

function input(id: string): HTMLInputElement | HTMLSelectElement {
  return $(id) as HTMLInputElement | HTMLSelectElement;
}

function selectedGoal(): FinderGoal {
  const checked = document.querySelector<HTMLInputElement>('input[name="goal"]:checked');
  const value = checked?.value;
  if (value === 'exit' || value === 'window' || value === 'sleep') return value;
  return 'sleep';
}

function partySize(): number {
  const value = Number(input('party-size').value);
  if (!Number.isInteger(value) || value < 1) return 1;
  return Math.min(6, value);
}

function currentClues(): FinderClues {
  const lastRow = Number(input('clue-last-row').value);
  const rowCount = Number(input('clue-row-count').value);
  return {
    lastRow: Number.isInteger(lastRow) && lastRow > 0 ? lastRow : undefined,
    rowCount: Number.isInteger(rowCount) && rowCount > 0 ? rowCount : undefined,
    exits: parseNumberList(input('clue-exits').value),
    layout: input('clue-layout').value.trim() || undefined,
    letters: input('clue-letters').value.trim() || undefined,
    lavs: parseNumberList(input('clue-lavs').value),
    airlineSlug: input('clue-airline').value || undefined,
    aircraftType: input('clue-type').value || undefined,
  };
}

function hasAnyClue(clues: FinderClues): boolean {
  return Boolean(
    clues.lastRow ||
      clues.rowCount ||
      clues.exits.length ||
      clues.layout ||
      clues.letters ||
      clues.lavs.length ||
      clues.airlineSlug ||
      clues.aircraftType,
  );
}

export function startSeatFinder(): void {
  const data = readData();
  const configBySlug = new Map(data.configs.map((config) => [config.slug, config]));
  let matches: FinderMatch[] = [];
  let active: FinderMatch | null = null;
  let available = new Set<string>();
  let ranked: RankedCluster[] = [];
  let selectedSeats: string[] = [];

  const matchList = $('match-list');
  const matchStatus = $('match-status');
  const mapHost = $('finder-map');
  const clusterList = $('cluster-list');
  const clusterStatus = $('cluster-status');
  const exportBox = $('export-box') as HTMLTextAreaElement;
  const shareStatus = $('share-status');

  function writeUrl(): void {
    const clues = currentClues();
    const params = new URLSearchParams();
    if (clues.lastRow) params.set('last', String(clues.lastRow));
    if (clues.rowCount) params.set('rows', String(clues.rowCount));
    if (clues.exits.length) params.set('exits', clues.exits.join(','));
    if (clues.layout) params.set('layout', clues.layout);
    if (clues.letters) params.set('letters', clues.letters);
    if (clues.lavs.length) params.set('lavs', clues.lavs.join(','));
    if (clues.airlineSlug) params.set('airline', clues.airlineSlug);
    if (clues.aircraftType) params.set('type', clues.aircraftType);
    params.set('party', String(partySize()));
    params.set('goal', selectedGoal());
    if (active) params.set('config', active.slug);
    if (available.size) params.set('open', [...available].sort().join(','));
    if (selectedSeats.length) params.set('pick', selectedSeats.join(','));
    const query = params.toString();
    const next = query ? `${location.pathname}?${query}` : location.pathname;
    history.replaceState(null, '', next);
  }

  function renderMatches(): void {
    matchList.replaceChildren();
    if (!matches.length) {
      matchStatus.textContent = hasAnyClue(currentClues())
        ? 'No pilot drawing matches those clues. Try fewer fields, or open the aircraft index for types outside this pilot.'
        : 'Enter the clues you can see on the booking map, then match.';
      return;
    }
    matchStatus.textContent =
      matches.length === 1
        ? 'One typical drawing matches. Confirm the live map with the airline.'
        : `${matches.length} typical drawings match. Pick the one closest to the live map.`;
    for (const match of matches) {
      const item = document.createElement('article');
      item.className = 'card finder-match';
      if (active?.slug === match.slug) item.classList.add('is-active');
      item.innerHTML = `
        <h3>${match.airlineName} ${match.aircraftType}</h3>
        <p>${match.name}. Last row ${match.lastRow}. Main cabin ${match.layout}. Exits ${match.exitRows.join(', ') || 'none marked'}.</p>
        <p class="muted">${match.reasons.join('. ')}.</p>
        <p class="btn-row">
          <button type="button" class="btn" data-pick-config="${match.slug}">Use this drawing</button>
          <a class="btn secondary" href="${match.seatMapHref}">Seat map</a>
        </p>
      `;
      matchList.append(item);
    }
  }

  function renderMap(): void {
    const config = active ? configBySlug.get(active.slug) : undefined;
    if (!config) {
      mapHost.innerHTML = '<p class="muted">Choose a matching drawing to mark seats that look open on your booking map.</p>';
      return;
    }
    mapHost.innerHTML = buildFinderSvg(config, {
      available,
      selected: new Set(selectedSeats),
    });
  }

  function renderClusters(): void {
    clusterList.replaceChildren();
    if (!active) {
      clusterStatus.textContent = 'Match a drawing first.';
      return;
    }
    if (!available.size) {
      clusterStatus.textContent = 'Mark the seats that look open on the airline map. Rankings use only those seats.';
      return;
    }
    if (!ranked.length) {
      clusterStatus.textContent = `No adjacent group of ${partySize()} sits inside the seats you marked. Mark more open seats, or lower the party size.`;
      return;
    }
    clusterStatus.textContent = `Ranked groups from seats you marked. None of these seats are held.`;
    ranked.forEach((cluster, index) => {
      const item = document.createElement('article');
      item.className = 'card';
      item.innerHTML = `
        <h3>${index + 1}. ${cluster.seats.join(', ')}</h3>
        <p>Planning score ${cluster.score}. ${cluster.notes.join('. ') || 'Adjacent seats on this schematic.'}</p>
        <p class="btn-row">
          <button type="button" class="btn" data-pick-cluster="${cluster.seats.join(',')}">Select this group</button>
        </p>
      `;
      clusterList.append(item);
    });
  }

  function refreshRank(): void {
    const config = active ? configBySlug.get(active.slug) : undefined;
    ranked = config ? rankClusters(config, [...available], partySize(), selectedGoal()) : [];
    if (selectedSeats.length && !selectedSeats.every((seat) => available.has(seat))) {
      selectedSeats = [];
    }
    renderClusters();
    renderMap();
    writeUrl();
    fillExport();
  }

  function fillExport(): void {
    if (!active || !selectedSeats.length) {
      exportBox.value = '';
      return;
    }
    exportBox.value = shareSummary({
      match: active,
      partySize: partySize(),
      goal: selectedGoal(),
      seats: selectedSeats,
      url: location.href,
    });
  }

  function applyMatch(slug: string): void {
    active = matches.find((match) => match.slug === slug) ?? null;
    available = new Set();
    selectedSeats = [];
    ranked = [];
    renderMatches();
    refreshRank();
    $('map-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function runMatch(): void {
    matches = matchConfigs(data.configs, currentClues());
    if (active && !matches.some((match) => match.slug === active?.slug)) {
      active = null;
      available = new Set();
      selectedSeats = [];
    }
    renderMatches();
    refreshRank();
  }

  function restoreFromUrl(): void {
    const params = new URLSearchParams(location.search);
    if (params.get('last')) input('clue-last-row').value = params.get('last') ?? '';
    if (params.get('rows')) input('clue-row-count').value = params.get('rows') ?? '';
    if (params.get('exits')) input('clue-exits').value = params.get('exits') ?? '';
    if (params.get('layout')) input('clue-layout').value = params.get('layout') ?? '';
    if (params.get('letters')) input('clue-letters').value = params.get('letters') ?? '';
    if (params.get('lavs')) input('clue-lavs').value = params.get('lavs') ?? '';
    if (params.get('airline')) input('clue-airline').value = params.get('airline') ?? '';
    if (params.get('type')) input('clue-type').value = params.get('type') ?? '';
    if (params.get('party')) input('party-size').value = params.get('party') ?? '4';
    const goal = params.get('goal');
    if (goal === 'sleep' || goal === 'exit' || goal === 'window') {
      const radio = document.querySelector<HTMLInputElement>(`input[name="goal"][value="${goal}"]`);
      if (radio) radio.checked = true;
    }
    if (![...params.keys()].length) return;
    matches = matchConfigs(data.configs, currentClues());
    const slug = params.get('config');
    active = (slug && matches.find((match) => match.slug === slug)) || matches[0] || null;
    available = new Set((params.get('open') ?? '').split(',').filter(Boolean));
    selectedSeats = (params.get('pick') ?? '').split(',').filter(Boolean);
    renderMatches();
    refreshRank();
    if (selectedSeats.length) {
      renderMap();
      fillExport();
    }
  }

  $('clue-form').addEventListener('submit', (event) => {
    event.preventDefault();
    runMatch();
  });

  matchList.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-pick-config]');
    if (!button) return;
    applyMatch(button.dataset.pickConfig ?? '');
  });

  mapHost.addEventListener('click', (event) => {
    const seat = (event.target as HTMLElement).closest<SVGElement>('[data-seat]');
    const seatId = seat?.getAttribute('data-seat');
    if (!seatId) return;
    if (available.has(seatId)) available.delete(seatId);
    else available.add(seatId);
    selectedSeats = [];
    refreshRank();
  });

  mapHost.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const seat = (event.target as HTMLElement).closest<SVGElement>('[data-seat]');
    const seatId = seat?.getAttribute('data-seat');
    if (!seatId) return;
    event.preventDefault();
    if (available.has(seatId)) available.delete(seatId);
    else available.add(seatId);
    selectedSeats = [];
    refreshRank();
  });

  clusterList.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-pick-cluster]');
    if (!button) return;
    selectedSeats = (button.dataset.pickCluster ?? '').split(',').filter(Boolean);
    renderMap();
    fillExport();
    writeUrl();
  });

  input('party-size').addEventListener('change', () => {
    if (selectedSeats.length !== partySize()) selectedSeats = [];
    refreshRank();
  });
  document.querySelectorAll('input[name="goal"]').forEach((node) => {
    node.addEventListener('change', () => {
      refreshRank();
    });
  });

  $('copy-link').addEventListener('click', async () => {
    writeUrl();
    fillExport();
    try {
      await navigator.clipboard.writeText(location.href);
      shareStatus.textContent = 'Share link copied.';
    } catch {
      shareStatus.textContent = 'Copy the address bar if the browser blocked clipboard access.';
    }
  });

  $('copy-bank').addEventListener('click', async () => {
    fillExport();
    if (!exportBox.value) {
      shareStatus.textContent = 'Select a ranked group before exporting.';
      return;
    }
    try {
      await navigator.clipboard.writeText(exportBox.value);
      shareStatus.textContent = 'Seat bank copied.';
    } catch {
      exportBox.select();
      shareStatus.textContent = 'Select the text and copy it.';
    }
  });

  restoreFromUrl();
  if (!matches.length) renderMatches();
}
