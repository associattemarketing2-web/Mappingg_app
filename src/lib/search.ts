import type { AreaBoundary, Pin } from '@/types/models';
import { fuzzyMatch, fuzzyScore, squash } from './fuzzy';
import { isInsidePolygon } from './geo';

// Map search, ported from the website's live map:
//  - suggestions come only from our own data (project names, locations,
//    configurations and the admin's localities) — never a geocoder;
//  - a project name shows that project; a known locality shows the projects
//    inside it (or says there are none yet); anything else filters pins;
//  - misspellings still find things (see lib/fuzzy): when nothing matches as
//    typed, the closest names are used instead.

export type Suggestion =
  | { type: 'Project'; label: string; pin: Pin }
  | { type: 'Location' | 'Developer' | 'Configuration'; label: string }
  | { type: 'Area'; label: string; area: AreaBoundary | null };

export const MUNDHWA = { lat: 18.5215, lng: 73.914, zoom: 15.5 };
const MUNDHWA_MATCH = ['mundhwa'];

export function buildSuggestions(pins: Pin[], areas: AreaBoundary[]): Suggestion[] {
  const seen = new Map<string, Suggestion>();
  for (const pin of pins) {
    if (pin.title) seen.set(pin.title.toLowerCase(), { type: 'Project', label: pin.title, pin });
    for (const place of [pin.locality, pin.location]) {
      const key = place?.trim().toLowerCase();
      if (key && !seen.has(key)) seen.set(key, { type: 'Location', label: place.trim() });
    }
    const dev = pin.developer?.trim();
    if (dev && !seen.has(dev.toLowerCase())) seen.set(dev.toLowerCase(), { type: 'Developer', label: dev });
    if (pin.configuration) {
      for (const cfg of pin.configuration.split(/[,/]/).map((s) => s.trim()).filter(Boolean)) {
        const key = cfg.toLowerCase();
        if (!seen.has(key)) seen.set(key, { type: 'Configuration', label: cfg });
      }
    }
  }
  for (const area of areas) {
    const key = area.label.toLowerCase();
    if (!seen.has(key)) seen.set(key, { type: 'Area', label: area.label, area });
  }
  if (!seen.has('mundhwa')) seen.set('mundhwa', { type: 'Area', label: 'Mundhwa', area: null });
  return [...seen.values()];
}

const TYPE_ORDER: Record<Suggestion['type'], number> = { Project: 0, Area: 1, Location: 2, Developer: 3, Configuration: 4 };

/** Suggestions for what's typed, best first; spelling slips allowed ("karadi" → Kharadi). */
export function matchSuggestions(all: Suggestion[], query: string, max = 8): Suggestion[] {
  const q = query.trim();
  if (!q) return [];
  const scored: { s: Suggestion; score: number }[] = [];
  for (const s of all) {
    const score = fuzzyScore(q, s.label);
    if (score !== null) scored.push({ s, score });
  }
  return scored
    .sort((a, b) => a.score - b.score || TYPE_ORDER[a.s.type] - TYPE_ORDER[b.s.type] || a.s.label.length - b.s.label.length)
    .slice(0, max)
    .map((x) => x.s);
}

const STOP_WORDS = new Set(['in', 'at', 'near', 'the', 'for', 'of', 'and', 'project', 'projects', 'flat', 'flats', 'property', 'properties', 'pune']);
/** The same words, folded like a query is (lib/fuzzy), for spelling-tolerant matching. */
const LOOSE_STOP_WORDS: ReadonlySet<string> = new Set([...STOP_WORDS].map(squash));
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const tokensOf = (q: string) => norm(q).split(' ').filter((t) => t && !STOP_WORDS.has(t));
const haystack = (p: Pin) => norm([p.title, p.location, p.locality, p.developer, p.configuration, p.sqft, p.whatsAvailable].filter(Boolean).join(' '));

/** The place a query names: Mundhwa (area null) or one of the admin's localities. */
function findArea(q: string, tokens: string[], areas: AreaBoundary[]): { area: AreaBoundary | null } | null {
  const sq = squash(q);
  const named = (aliases: string[]) =>
    aliases.some(
      (a) =>
        a &&
        (a === q ||
          (q.length >= 3 && a.startsWith(q)) ||
          (a.length >= 4 && tokens.length > 1 && tokens.includes(a)) ||
          // Misspelt place name on its own ("karadi", "hinjevadi").
          (tokens.length === 1 && sq.length >= 4 && fuzzyScore(sq, a) !== null && Math.abs(squash(a).length - sq.length) <= 2)),
    );
  const area = areas.find((a) => named([norm(a.label), ...a.match.map(norm)]));
  if (area) return { area };
  if (named(MUNDHWA_MATCH)) return { area: null };
  return null;
}

export type SearchOutcome =
  /** Empty query: every pin. */
  | { kind: 'all' }
  /** Matching projects (one of them named exactly when `project` is set). */
  | { kind: 'results'; pins: Pin[]; place: string | null; area: AreaBoundary | null | undefined; project: Pin | null }
  /** Nothing matches; `area` is set when the query names a known place (to show it anyway). */
  | { kind: 'none'; place: string | null; area: AreaBoundary | null | undefined };

/**
 * What a query does on the map. A project's name wins over a place name inside
 * it ("Mundhwa Heights" shows that project, not all of Mundhwa); a known
 * locality shows the projects inside it; anything else filters by text.
 */
export function searchMap(raw: string, pins: Pin[], areas: AreaBoundary[], mainBoundary: [number, number][] = []): SearchOutcome {
  const q = norm(raw);
  if (!q) return { kind: 'all' };
  const tokens = tokensOf(raw);
  if (!tokens.length) return { kind: 'results', pins, place: null, area: undefined, project: null };

  const exact = pins.find((p) => norm(p.title) === q);
  if (exact) return { kind: 'results', pins: [exact], place: null, area: undefined, project: exact };
  const byTitle = pins.filter((p) => norm(p.title).includes(q) || tokens.every((t) => norm(p.title).includes(t)));
  if (byTitle.length) return { kind: 'results', pins: byTitle, place: null, area: undefined, project: byTitle.length === 1 ? byTitle[0]! : null };

  const phrase = pins.filter((p) => haystack(p).includes(q));
  const exactText = phrase.length ? phrase : pins.filter((p) => tokens.every((t) => haystack(p).includes(t)));
  const found = findArea(q, tokens, areas);
  // Nothing as typed (and no place named): the closest project names, else close matches anywhere.
  const text = exactText.length || found ? exactText : closest(tokens.join(' '), pins);
  if (found) {
    const inside = found.area
      ? pinsInArea(found.area, pins, mainBoundary)
      : mainBoundary.length >= 3
        ? pins.filter((p) => isInsidePolygon(p.lat, p.lng, mainBoundary))
        : [];
    const ids = new Set([...inside, ...text].map((p) => p.id));
    const hits = pins.filter((p) => ids.has(p.id));
    const place = found.area ? found.area.label : 'Mundhwa';
    return hits.length
      ? { kind: 'results', pins: hits, place, area: found.area, project: null }
      : { kind: 'none', place, area: found.area };
  }
  return text.length
    ? { kind: 'results', pins: text, place: null, area: undefined, project: text.length === 1 ? text[0]! : null }
    : { kind: 'none', place: null, area: undefined };
}

/** Pins whose name (else any of their text) fits a misspelt query, best first. */
function closest(query: string, pins: Pin[]): Pin[] {
  // Too little left to guess from ("zzzz" folds to one letter).
  if (squash(query).replace(/ /g, '').length < 3) return [];
  const rank = (text: (p: Pin) => string) =>
    pins
      .map((p) => ({ p, score: fuzzyScore(query, text(p), LOOSE_STOP_WORDS) }))
      .filter((x): x is { p: Pin; score: number } => x.score !== null)
      .sort((a, b) => a.score - b.score)
      .map((x) => x.p);
  const byName = rank((p) => p.title);
  return byName.length ? byName : rank(haystack);
}

const FALLBACK_RADIUS = 0.03;

/** Pins inside an area: its drawn boundary, else a box around its fallback centre
 *  (never pins inside the main Mundhwa boundary). Same rule as the website. */
export function pinsInArea(area: AreaBoundary, pins: Pin[], mainBoundary: [number, number][]): Pin[] {
  if (area.boundary && area.boundary.length >= 3) return pins.filter((p) => isInsidePolygon(p.lat, p.lng, area.boundary));
  if (area.fallbackLat == null || area.fallbackLng == null) return [];
  const { fallbackLat, fallbackLng } = area;
  return pins.filter(
    (p) =>
      Math.abs(p.lat - fallbackLat) <= FALLBACK_RADIUS &&
      Math.abs(p.lng - fallbackLng) <= FALLBACK_RADIUS &&
      !isInsidePolygon(p.lat, p.lng, mainBoundary),
  );
}

const listText = (pin: Pin) => [pin.title, pin.location, pin.developer, pin.configuration, pin.type, pin.locality, String(pin.number)].filter(Boolean).join(' ');

/** Free-text filter for the Projects list, exactly as typed. */
export function matchesText(pin: Pin, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return listText(pin).toLowerCase().includes(q);
}

/** The same, forgiving spelling slips ("lodah opulus", "hinjevadi 2bhk"). */
export function matchesTextLoosely(pin: Pin, query: string): boolean {
  return matchesText(pin, query) || fuzzyMatch(query, listText(pin), LOOSE_STOP_WORDS);
}
