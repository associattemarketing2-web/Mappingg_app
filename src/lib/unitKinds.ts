// Unit types other than BHK flats, and the area unit — ported unchanged from
// the website (lib/home/finder.ts unitKinds / configLabel / bhkSizes, and
// lib/area.ts withSqft, 18–20 Nov 2026). Display only; the stored values are
// never changed.

/** BHK sizes offered, e.g. "2 / 2.5 / 3 BHK" → [2, 2.5, 3]. Only numbers tied to "BHK" count. */
export function bhkSizes(configuration?: string | null): number[] {
  const t = configuration || '';
  const out = new Set<number>();
  for (const m of t.matchAll(/((?:\d(?:\.\d)?\s*(?:\/|,|&|and)\s*)*\d(?:\.\d)?)\s*\+?\s*bhk/gi)) {
    for (const n of m[1]!.match(/\d(?:\.\d)?/g) || []) {
      const v = parseFloat(n);
      if (v >= 1 && v <= 10) out.add(v);
    }
  }
  return [...out].sort((a, b) => a - b);
}

export interface UnitKind {
  label: string;
  plural: string;
  title: string;
}

/** Penthouses, villas, office spaces… (the Projects Intake options, plus common wording). */
const UNIT_KINDS: readonly (UnitKind & { re: RegExp })[] = [
  { label: 'Studio', plural: 'studio apartments', title: 'Studios', re: /\bstudios?\b|\b1\s*rk\b/i },
  { label: 'Penthouse', plural: 'penthouses', title: 'Penthouses', re: /\bpent\s*-?\s*house(s)?\b/i },
  { label: 'Duplex', plural: 'duplexes', title: 'Duplexes', re: /\bduplex(es)?\b/i },
  { label: 'Villa', plural: 'villas', title: 'Villas', re: /\bvillas?\b|\bbungalows?\b/i },
  { label: 'Row House', plural: 'row houses', title: 'Row Houses', re: /\brow\s*-?\s*houses?\b/i },
  { label: 'Plot', plural: 'plots', title: 'Plots', re: /\bplots?\b|\bplotted\b/i },
  { label: 'Office', plural: 'office spaces', title: 'Office Spaces', re: /\boffices?\b/i },
  { label: 'Shop', plural: 'shops', title: 'Shops', re: /\bshops?\b|\bretail\b/i },
  { label: 'Showroom', plural: 'showrooms', title: 'Showrooms', re: /\bshow\s*-?\s*rooms?\b/i },
  { label: 'Co-working', plural: 'co-working spaces', title: 'Co-working Spaces', re: /\bco\s*-?\s*working\b/i },
  { label: 'Warehouse', plural: 'warehouses', title: 'Warehouses', re: /\bware\s*-?\s*houses?\b|\bgodowns?\b/i },
];

// Words that only restate "flat" or describe a size/price — never a unit type of their own.
const FILLER =
  /^(?:flats?|ap+art?ments?|appts?|apts?|homes?|bare\s*shell|bareshell|warm\s*shell|furnished|semi|units?|residences?|residential|commercial|spaces?|bhk|rk|bed(?:room)?s?|and|with|onwards?|available|types?|configurations?|new|luxury|premium|spacious|only|etc)$/i;
const SIZE_OR_PRICE = /₹|\brs\.?\b|\binr\b|\bcr(?:ore)?s?\b|\blakhs?\b|\blacs?\b|\bsq\.?\s*(?:ft|m|yd)\b|\bsqft\b|\bacres?\b|\d{3,}|%/i;
// Status / phase notes, extra rooms of a flat ("3 BHK + Study") and lease-only notes.
const NOT_A_TYPE =
  /\b(?:launch(?:ed|ing)?|phase|tower|wing|block|ready|possession|sold|rera|booking|price|request|carpet|area|leas(?:e|ing)|rent(?:al)?|study|servant|utility|pooja|puja|store\s*room)\b/i;

/** "jodi flats" → "Jodi Flats" (words already in capitals, like "EWS", stay as typed). */
const titleCase = (s: string) => s.replace(/\b([a-z])([a-z]*)/g, (_m, a: string, b: string) => a.toUpperCase() + b);

/**
 * Every non-BHK unit type the configuration names. Known types come first in
 * their own wording; any other word typed ("Jodi", "Sky Villa", "Simplex") is
 * kept as typed. Sizes, prices and filler ("2 BHK flats") are left out.
 */
export function unitKinds(configuration?: string | null): UnitKind[] {
  const t = (configuration || '').replace(/\s+/g, ' ').trim();
  if (!t) return [];
  const known = UNIT_KINDS.filter((k) => k.re.test(t));
  const out: UnitKind[] = known.map(({ label, plural, title }) => ({ label, plural, title }));
  const seen = new Set(out.map((k) => k.label.toLowerCase()));
  for (const raw of t.split(/\s*(?:[/,&|+;\n•·]|\band\b|\bwith\b)\s*/i)) {
    if (!raw || SIZE_OR_PRICE.test(raw) || NOT_A_TYPE.test(raw)) continue;
    const rest = raw.replace(/\d(?:\.\d)?\s*\+?\s*(?:bhk|rk)\b/gi, ' ').replace(/\bbhk\b/gi, ' ');
    const words = rest.replace(/[()[\]{}"'.:]+/g, ' ').split(' ').filter(Boolean);
    let core = words.join(' ');
    for (const k of known) core = core.replace(new RegExp(k.re.source, 'gi'), ' ');
    if (!core.split(' ').some((w) => w && !FILLER.test(w) && /[a-z]/i.test(w))) continue;
    while (words.length && FILLER.test(words[0]!) && !/^flats?$|^apartments?$|^homes?$/i.test(words[0]!)) words.shift();
    while (words.length && /^(?:and|with|onwards?|available|only|etc)$/i.test(words[words.length - 1]!)) words.pop();
    const name = words.join(' ').trim();
    if (name.length < 2 || name.length > 30 || /^\d/.test(name)) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const title = titleCase(name);
    out.push({ label: title, plural: title, title });
  }
  return out.slice(0, 8);
}

/** "2, 3 BHK · Penthouse · Office" — BHK sizes and other unit types, for cards and key facts. */
export function configLabel(configuration?: string | null): string {
  const sizes = bhkSizes(configuration);
  return [sizes.length ? `${sizes.join(', ')} BHK` : '', ...unitKinds(configuration).map((k) => k.label)].filter(Boolean).join(' · ');
}

// "sq ft", "sqm", "acres"… — a unit already typed (it may follow the digits directly: "1200sqft").
const AREA_UNIT = /(?:^|[^a-z])(?:sq\.?\s*(?:ft|feet|mt?r?s?|m|yd|yards?)|sqft|sqm|sft|square|acres?|hectares?|guntha)(?![a-z])|ft²|m²/i;

/** Area as typed on a pin ("1166 – 2345", "2 acres") with the unit shown once: " sq.ft" only when none is named. */
export function withSqft(area: unknown): string {
  const v = typeof area === 'string' ? area.trim() : typeof area === 'number' && Number.isFinite(area) ? String(area) : '';
  if (!v) return '';
  return AREA_UNIT.test(v) || !/\d/.test(v) ? v : `${v} sq.ft`;
}
