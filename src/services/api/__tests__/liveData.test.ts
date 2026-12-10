import { readFileSync } from 'node:fs';
import { findPinBySlug } from '@/hooks/usePublicData';
import { cityOf, findGroup, groupsOf, type GroupKind } from '@/lib/entities';
import { projectNumberFromSlug } from '@/lib/slug';
import { hasCoords, normalizePin, PIN_COLUMNS } from '@/services/publicData';
import type { Pin } from '@/types/models';

// Data integrity over a live copy of the public pins (DATABASE → API → app).
// Runs only through `npm run verify:data` (scripts/verify-live-data.mjs), which
// downloads the pins and sets MAPPINGG_PINS_FILE; a plain `npm test` skips it, so
// the regular suite never depends on the network or on today's data.

const file = process.env.MAPPINGG_PINS_FILE;
const describeLive = file ? describe : describe.skip;

type Row = Record<string, unknown>;

describeLive('live pins through the app’s own pipeline', () => {
  let raw: Row[] = [];
  let pins: Pin[] = [];

  beforeAll(() => {
    const body = JSON.parse(readFileSync(file!, 'utf8')) as { data?: unknown; error?: unknown };
    expect(body.error ?? null).toBeNull();
    expect(Array.isArray(body.data)).toBe(true);
    raw = body.data as Row[];
    pins = raw.map(normalizePin).filter((p): p is Pin => p !== null);
  });

  it('the API sends every column the app asks for (no silent schema drift)', () => {
    expect(raw.length).toBeGreaterThan(0);
    // brochure_url is replaced by the has_brochure_file flag on the server.
    const asked = PIN_COLUMNS.split(',').map((c) => (c === 'brochure_url' ? 'has_brochure_file' : c));
    const missing = asked.filter((c) => !raw.some((r) => c in r));
    expect(missing).toEqual([]);
  });

  it('every row is kept, ids and numbers are unique', () => {
    expect(pins).toHaveLength(raw.length);
    expect(new Set(pins.map((p) => p.id)).size).toBe(pins.length);
    expect(new Set(pins.map((p) => p.number)).size).toBe(pins.length);
  });

  it('identity, location, price, status and RERA are shown exactly as stored', () => {
    const wrong = pins
      .filter((p, i) => {
        const r = raw[i]!;
        return (
          p.id !== String(r.id) ||
          p.number !== Number(r.number) ||
          p.lat !== Number(r.lat) ||
          p.lng !== Number(r.lng) ||
          p.price !== String(r.price ?? '').trim() ||
          p.status !== String(r.status ?? '').trim().toLowerCase() ||
          p.reraNumber !== String(r.rera_number ?? '').trim() ||
          p.location !== String(r.location ?? '').trim()
        );
      })
      .map((p) => p.number);
    expect(wrong).toEqual([]);
  });

  it('only known statuses are stored', () => {
    const odd = pins.filter((p) => !['available', 'construction', 'under_construction', 'upcoming', 'sold'].includes(p.status));
    expect(odd.map((p) => `${p.number}:${p.status}`)).toEqual([]);
  });

  it('every pin has usable coordinates (no pins at 0,0 or missing)', () => {
    expect(pins.filter((p) => !hasCoords(p)).map((p) => p.number)).toEqual([]);
  });

  it('every project page slug is unique and opens that same project', () => {
    const seen = new Map<string, number>();
    const broken: string[] = [];
    for (const p of pins) {
      if (seen.has(p.slug)) broken.push(`duplicate ${p.slug}`);
      seen.set(p.slug, p.number);
      if (projectNumberFromSlug(p.slug) !== p.number) broken.push(`number ${p.slug}`);
      if (findPinBySlug(pins, p.slug)?.id !== p.id) broken.push(`resolves elsewhere ${p.slug}`);
    }
    expect(broken).toEqual([]);
  });

  it('every browse page (locality, developer, configuration, size, status, city) opens and counts add up', () => {
    const projects = pins.filter((p) => p.isProject);
    for (const kind of ['locality', 'developer', 'config', 'area', 'status', 'city'] as GroupKind[]) {
      const groups = groupsOf(kind, projects);
      for (const g of groups) {
        const again = findGroup(kind, g.slug, projects);
        expect({ kind, slug: g.slug, count: again?.count }).toEqual({ kind, slug: g.slug, count: g.count });
        expect(g.pins).toHaveLength(g.count);
      }
    }
  });

  it('city pages never list a project from another city', () => {
    const projects = pins.filter((p) => p.isProject);
    const wrong = groupsOf('city', projects).flatMap((g) => g.pins.filter((p) => cityOf(p) !== g.slug).map((p) => `${g.slug}:${p.number}`));
    expect(wrong).toEqual([]);
  });
});
