import { normalizePin } from '@/services/publicData';
import type { Pin } from '@/types/models';
import { amenitiesOf } from '../amenities';
import { amenityGroups, areaGroups, configGroups, developerGroups, findGroup, localityGroups, relatedProjects, statusGroups } from '../entities';
import { isFieldOn, reraNumbers, shown, teaserLine, uspPoints } from '../fieldVisibility';
import { editDistance, fuzzyMatch, squash } from '../fuzzy';
import { buildSuggestions, matchesText, matchesTextLoosely, matchSuggestions, pinsInArea, searchMap } from '../search';

// Rows shaped exactly like www.mappingg.com /api/db responses.
const raw = {
  id: '490b59f7',
  lat: 18.5324886761722,
  lng: 73.9287292957306,
  size: 'large',
  type: 'Residential',
  image: '/api/media/pins/490b59f7?f=image&v=af734ef2ce3e',
  price: '₹ 1.95 Cr Onwards',
  title: 'Jhamtani Ace Abundance',
  number: 17,
  status: 'construction',
  location: 'Mundhwa, Pune',
  developer: 'JHAMTANI GROUP',
  highlighted: true,
  rera_number: 'PR1260002500852',
  custom_fields: [{ id: 'a', label: 'Amenities', value: 'Pool', visible: true }, { id: 'b', label: 'Hidden', value: 'x', visible: false }],
  field_visibility: { price: false, rera: true },
  youtube_video_url: 'https://youtu.be/vDaC1ud3-LE',
  key_usp: 'River view • Near metro | 3 BHK',
  configuration: '3, 4 BHK',
};

const make = (over: Record<string, unknown>) => normalizePin({ ...raw, ...over }) as Pin;

describe('normalizePin', () => {
  const p = make({});
  it('normalises the row and derives slug / locality', () => {
    expect(p.slug).toBe('jhamtani-ace-abundance-mundhwa-17');
    expect(p.locality).toBe('Mundhwa');
    expect(p.developer).toBe('Jhamtani Group');
    expect(p.size).toBe('large');
    expect(p.isProject).toBe(true);
    expect(p.image).toMatch(/^https?:\/\/.+\/api\/media\/pins\/490b59f7\?f=image/);
  });
  it('drops rows without an id and inline data: images', () => {
    expect(normalizePin({ title: 'x' })).toBeNull();
    expect(make({ image: 'data:image/png;base64,AAA' }).image).toBeNull();
  });
  it('accepts coordinates stored as strings', () => {
    const s = make({ lat: '18.5', lng: '73.9' });
    expect(s.lat).toBe(18.5);
    expect(s.lng).toBe(73.9);
  });
});

describe('field visibility (admin "Public Card Visibility")', () => {
  const p = make({});
  it('hides fields switched off, shows the rest', () => {
    expect(isFieldOn(p, 'price')).toBe(false);
    expect(shown(p, 'price', p.price)).toBe('');
    expect(isFieldOn(p, 'developer')).toBe(true);
    expect(isFieldOn(make({ field_visibility: null }), 'price')).toBe(true);
  });
  it('splits USP points and finds RERA numbers', () => {
    expect(uspPoints(p)).toEqual(['River view', 'Near metro', '3 BHK']);
    expect(reraNumbers(p)).toEqual(['PR1260002500852']);
    expect(reraNumbers(make({ field_visibility: { rera: false } }))).toEqual([]);
  });
  it('builds the teaser line by status', () => {
    expect(teaserLine(make({ status: 'sold' }))).toBe('This project has been sold out.');
    expect(teaserLine(make({ status: 'upcoming', configuration: '', launch_date: 'Dec 2026' }))).toBe('Launching: Dec 2026');
  });
});

describe('groups (website hub pages)', () => {
  const pins = [
    make({}),
    make({ id: '2', number: 2, title: 'Two', location: 'Kharadi, Pune', developer: 'Other', status: 'available', lat: 18.55, lng: 73.94 }),
    make({ id: '3', number: 3, title: 'Three', location: 'Mundhwa / Kharadi', status: 'upcoming' }),
  ];
  it('groups by developer, locality and status', () => {
    expect(developerGroups(pins).map((g) => [g.slug, g.count])).toEqual([['jhamtani-group', 2], ['other', 1]]);
    const loc = localityGroups(pins);
    expect(loc.find((g) => g.slug === 'mundhwa')?.count).toBe(2);
    expect(loc.find((g) => g.slug === 'kharadi')?.count).toBe(2);
    expect(statusGroups(pins).map((g) => g.slug)).toEqual(['upcoming', 'under-construction', 'ready-to-move']);
  });
  it('finds a group and rejects unknown cities', () => {
    expect(findGroup('developer', 'other', pins)?.count).toBe(1);
    expect(findGroup('city', 'atlantis', pins)).toBeNull();
    expect(findGroup('city', 'pune', pins)?.count).toBe(3);
  });
  it('lists related projects from the same locality first', () => {
    expect(relatedProjects(pins[0]!, pins).map((p) => p.number)).toEqual([3]);
  });
});

describe('explore by configuration and amenity', () => {
  const a = make({ id: 'a', configuration: '2 / 3 BHK', key_usp: 'Clubhouse with swimming pool', description: '' });
  const b = make({ id: 'b', configuration: '3 BHK / Penthouse', key_usp: 'Open space, landscaped gardens', description: 'Large office space nearby' });
  const c = make({ id: 'c', configuration: 'Plot', key_usp: 'IT park view', description: '' });
  it('groups configurations, BHK sizes first', () => {
    expect(configGroups([a, b, c]).map((g) => [g.label, g.count])).toEqual([['2 BHK', 1], ['3 BHK', 2], ['Penthouses', 1], ['Plots', 1]]);
  });
  it('groups by size band, a range landing in every band it spans', () => {
    const small = make({ id: 's', sqft: '450 – 650 sq ft carpet' });
    const mid = make({ id: 'm', sqft: '1,138 sq ft carpet' });
    const hidden = make({ id: 'h', sqft: '1,200 sq ft', field_visibility: { configuration: false } });
    const noUnit = make({ id: 'n', sqft: '1200' });
    expect(areaGroups([small, mid, hidden, noUnit]).map((g) => [g.slug, g.pins.map((p) => p.id)])).toEqual([
      ['under-600', ['s']],
      ['600-1000', ['s']],
      ['1000-1500', ['m']],
    ]);
  });
  it('reads amenities from whole words only', () => {
    expect(amenitiesOf(a).map((x) => x.slug)).toEqual(['clubhouse', 'swimming-pool']);
    // "space" is not a spa, an "IT park" is not a garden.
    expect(amenitiesOf(b).map((x) => x.slug)).toEqual(['garden']);
    expect(amenitiesOf(c)).toEqual([]);
    expect(amenityGroups([a, b, c]).map((g) => g.slug).sort()).toEqual(['clubhouse', 'garden', 'swimming-pool']);
    expect(findGroup('amenity', 'swimming-pool', [a, b, c])?.pins.map((p) => p.id)).toEqual(['a']);
  });
});

describe('map search', () => {
  const pins = [make({}), make({ id: '2', number: 2, title: 'Kharadi Heights', location: 'Kharadi, Pune', lat: 18.551, lng: 73.943 })];
  const areas = [{ id: 'kharadi', label: 'Kharadi, Pune', match: ['kharadi'], boundary: null, fallbackLat: 18.5515, fallbackLng: 73.943, fallbackZoom: 14.5 }];
  it('suggests our own data only', () => {
    const all = buildSuggestions(pins, areas);
    expect(matchSuggestions(all, 'jham').map((s) => s.type)).toEqual(['Project', 'Developer']);
    expect(matchSuggestions(all, '4 bhk').map((s) => s.label)).toEqual(['4 BHK']);
    expect(all.some((s) => s.label === 'Mundhwa')).toBe(true);
  });
  const ids = (o: ReturnType<typeof searchMap>) => (o.kind === 'results' ? o.pins.map((p) => p.id) : []);
  it('shows the projects of a place, or a single named project', () => {
    expect(searchMap('', pins, areas)).toEqual({ kind: 'all' });
    expect(ids(searchMap('kharadi', pins, areas))).toEqual(['2']);
    expect(ids(searchMap('flats in Kharadi', pins, areas))).toEqual(['2']);
    expect(ids(searchMap('mundhwa', pins, areas))).toEqual(['490b59f7']);
    const one = searchMap('jhamtani ace abundance', pins, areas);
    expect(one.kind === 'results' && one.project?.id).toBe('490b59f7');
    // A project named after a place shows that project, not the whole place.
    const named = searchMap('Kharadi Heights', pins, areas);
    expect(named.kind === 'results' && named.project?.id).toBe('2');
  });
  it('says when a place or query has no projects', () => {
    const empty = [{ ...areas[0]!, id: 'baner', label: 'Baner', match: ['baner'], fallbackLat: 18.56, fallbackLng: 73.78 }];
    const o = searchMap('baner', pins, empty);
    expect(o.kind).toBe('none');
    expect(o.kind === 'none' && o.place).toBe('Baner');
    expect(searchMap('zzzz', pins, areas)).toEqual({ kind: 'none', place: null, area: undefined });
  });
  it('forgives spelling mistakes', () => {
    const all = buildSuggestions(pins, areas);
    expect(matchSuggestions(all, 'karadi')[0]?.label).toBe('Kharadi Heights');
    expect(matchSuggestions(all, 'jamtani').map((s) => s.label)).toContain('Jhamtani Group');
    expect(matchSuggestions(all, 'mundva').some((s) => s.label === 'Mundhwa')).toBe(true);
    const typo = searchMap('kharadhi heigts', pins, areas);
    expect(typo.kind === 'results' && typo.project?.id).toBe('2');
    expect(ids(searchMap('jamtani ace abundence', pins, areas))).toEqual(['490b59f7']);
    // A misspelt locality is still recognised as that place.
    const place = searchMap('karadi', pins, areas);
    expect(place.kind === 'results' && place.place).toBe('Kharadi, Pune');
    expect(ids(place)).toContain('2');
    expect(searchMap('qwxzvb', pins, areas).kind).toBe('none');
  });
  it('finds pins near an area fallback centre, excluding the main Mundhwa boundary', () => {
    // The live map_settings boundary (www.mappingg.com, Oct 2026).
    const mundhwa: [number, number][] = [
      [18.520385344893487, 73.93436257057168], [18.51855749407333, 73.9155525225804], [18.528197838512952, 73.91644067038726],
      [18.528847957555477, 73.90933269396025], [18.540204325819783, 73.9107370376587], [18.539838132789164, 73.91361236572267],
      [18.53605409218087, 73.93815994262697],
    ];
    expect(pinsInArea(areas[0]!, pins, []).map((p) => p.id)).toEqual(['490b59f7', '2']);
    expect(pinsInArea(areas[0]!, pins, mundhwa).map((p) => p.id)).toEqual(['2']);
  });
});

describe('fuzzy matching', () => {
  it('folds look-alike spellings', () => {
    expect(squash('Kharadi')).toBe(squash('Karadi'));
    expect(squash('Wakad')).toBe(squash('Vakad'));
    expect(squash('Baaner')).toBe(squash('Baner'));
  });
  it('allows a few typos, more in longer words', () => {
    expect(editDistance('abundance', 'abundence')).toBe(1);
    expect(editDistance('lodha', 'lodah')).toBe(1);
    expect(fuzzyMatch('hinjevadi', 'Hinjawadi Phase 2')).toBe(true);
    expect(fuzzyMatch('opulus', 'Lodha Opulus')).toBe(true);
    expect(fuzzyMatch('bnr', 'Baner')).toBe(false);
    expect(fuzzyMatch('kharadi', 'Mundhwa')).toBe(false);
  });
  it('filters the projects list loosely only when asked', () => {
    const pin = normalizePin({ id: 'x', number: 9, title: 'Lodha Opulus', location: 'Kharadi, Pune', developer: 'Lodha', lat: 18.55, lng: 73.94 })!;
    expect(matchesText(pin, 'lodah')).toBe(false);
    expect(matchesTextLoosely(pin, 'lodah opulus')).toBe(true);
    expect(matchesTextLoosely(pin, 'karadi')).toBe(true);
    expect(matchesTextLoosely(pin, 'baner')).toBe(false);
  });
});
