import { STATUS_ROUTES } from '@/constants/status';
import type { Pin } from '@/types/models';
import { amenitiesOf } from './amenities';
import { cityFrom, CITY_LABELS, hasCityHub, isCityKey, type CityKey } from './city';
import { isFieldOn } from './fieldVisibility';
import { parseAreaSqft } from './insights';
import { displayPlaceName } from './developerName';
import { localitiesOf } from './locality';
import { slugify } from './slug';
import { bhkSizes, unitKinds } from './unitKinds';

// Groupings derived from the public projects, exactly like the website's
// developer / locality / city / status / property-type pages (lib/seo/entities.ts).
// Nothing is invented: every group has real projects behind it.

export type GroupKind = 'developer' | 'locality' | 'city' | 'status' | 'type' | 'config' | 'amenity' | 'area';

export interface Group {
  kind: GroupKind;
  slug: string;
  label: string;
  count: number;
  pins: Pin[];
}

export const cityOf = (p: Pin): CityKey => cityFrom(p.location, p.lat, p.lng);

export function typeLabel(type?: string): string {
  const t = (type || '').trim();
  if (!t) return 'Property';
  return t.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function sortGroups(groups: Group[]): Group[] {
  return groups.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function groupBy(kind: GroupKind, pins: Pin[], keyFn: (p: Pin) => { slug: string; label: string }[]): Group[] {
  const map = new Map<string, Group>();
  for (const p of pins) {
    for (const k of keyFn(p)) {
      if (!k.slug) continue;
      const g = map.get(k.slug) || { kind, slug: k.slug, label: k.label, count: 0, pins: [] };
      g.count += 1;
      g.pins.push(p);
      map.set(k.slug, g);
    }
  }
  return sortGroups([...map.values()]);
}

export const developerGroups = (pins: Pin[]) =>
  groupBy('developer', pins, (p) => (p.developer ? [{ slug: slugify(p.developer), label: p.developer }] : []));

/** A project can appear under several localities it names. */
export const localityGroups = (pins: Pin[]) =>
  groupBy('locality', pins, (p) => localitiesOf(p.location).map((l) => ({ slug: slugify(l), label: displayPlaceName(l) || l })));

export const cityGroups = (pins: Pin[]) =>
  groupBy('city', pins, (p) => {
    const key = cityOf(p);
    return hasCityHub(key) ? [{ slug: key, label: CITY_LABELS[key] }] : [];
  });

export const typeGroups = (pins: Pin[]) =>
  groupBy('type', pins, (p) => (p.type ? [{ slug: slugify(p.type), label: typeLabel(p.type) }] : []));

/** "2 / 3 BHK" → 2 BHK and 3 BHK; plots, villas, offices… by their own name. BHK first, smallest up. */
export function configGroups(pins: Pin[]): Group[] {
  const groups = groupBy('config', pins, (p) => [
    ...bhkSizes(p.configuration).map((n) => ({ slug: slugify(`${n} bhk`), label: `${n} BHK` })),
    ...unitKinds(p.configuration).map((k) => ({ slug: slugify(k.label), label: k.title })),
  ]);
  const bhk = (g: Group) => (/^\d/.test(g.label) ? parseFloat(g.label) : Infinity);
  return groups.sort((a, b) => bhk(a) - bhk(b) || b.count - a.count || a.label.localeCompare(b.label));
}

/** Amenities named in the projects' own descriptions (lib/amenities). */
export const amenityGroups = (pins: Pin[]) => groupBy('amenity', pins, (p) => amenitiesOf(p).map((a) => ({ slug: a.slug, label: a.label })));

/** Carpet-area bands for "By Sq Ft", smallest first. */
export const AREA_BANDS = [
  { slug: 'under-600', label: 'Under 600 sq ft', min: 0, max: 600 },
  { slug: '600-1000', label: '600 – 1,000 sq ft', min: 600, max: 1000 },
  { slug: '1000-1500', label: '1,000 – 1,500 sq ft', min: 1000, max: 1500 },
  { slug: '1500-2000', label: '1,500 – 2,000 sq ft', min: 1500, max: 2000 },
  { slug: '2000-3000', label: '2,000 – 3,000 sq ft', min: 2000, max: 3000 },
  { slug: '3000-plus', label: '3,000 sq ft and above', min: 3000, max: Infinity },
] as const;

/** Projects by unit size. A project whose sizes span several bands ("729 – 1,024 sq ft")
 *  appears in each of them; sizes the admin hides (with the configuration) don't count. */
export function areaGroups(pins: Pin[]): Group[] {
  const out: Group[] = [];
  for (const band of AREA_BANDS) {
    const matched = pins.filter((p) => {
      const area = isFieldOn(p, 'configuration') ? parseAreaSqft(p.sqft) : null;
      return !!area && area.min < band.max && area.max >= band.min;
    });
    if (matched.length) out.push({ kind: 'area', slug: band.slug, label: band.label, count: matched.length, pins: matched });
  }
  return out;
}

export function statusGroups(pins: Pin[]): Group[] {
  const out: Group[] = [];
  for (const route of STATUS_ROUTES) {
    const matched = pins.filter((p) => (route.match as readonly string[]).includes((p.status || '').toLowerCase()));
    if (matched.length) out.push({ kind: 'status', slug: route.slug, label: route.label, count: matched.length, pins: matched });
  }
  return out;
}

const BUILDERS: Record<GroupKind, (pins: Pin[]) => Group[]> = {
  developer: developerGroups,
  locality: localityGroups,
  city: cityGroups,
  status: statusGroups,
  type: typeGroups,
  config: configGroups,
  amenity: amenityGroups,
  area: areaGroups,
};

export function groupsOf(kind: GroupKind, pins: Pin[]): Group[] {
  return BUILDERS[kind](pins);
}

export function findGroup(kind: GroupKind, slug: string, pins: Pin[]): Group | null {
  if (kind === 'city' && !isCityKey(slug)) return null;
  return groupsOf(kind, pins).find((g) => g.slug === slug) || null;
}

export const isGroupKind = (v: string): v is GroupKind => v in BUILDERS;

export const KIND_TITLES: Record<GroupKind, string> = {
  developer: 'Developer',
  locality: 'Locality',
  city: 'City',
  status: 'Status',
  type: 'Property type',
  config: 'Configuration',
  amenity: 'Amenity',
  area: 'Size (sq ft)',
};

/** Related projects for a project page: same locality first, then same developer. */
export function relatedProjects(pin: Pin, all: Pin[], max = 6): Pin[] {
  const nearby = all.filter((p) => p.number !== pin.number && p.locality && p.locality === pin.locality).slice(0, max);
  const byDev = pin.developer
    ? all.filter((p) => p.number !== pin.number && p.developer === pin.developer && p.locality !== pin.locality).slice(0, 3)
    : [];
  return [...nearby, ...byDev].slice(0, max);
}
