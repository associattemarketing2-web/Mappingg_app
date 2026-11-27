// Green certification (IGBC, LEED, GRIHA, EDGE) on the map's project card —
// the same rules as the website's live map (public-map pinGreen / textGreen /
// cardGreen, 20 Nov 2026): first a public custom field on the pin, then a
// certification named in the pin's own text, then the Projects Intake record
// (GET /api/map/green, one small map of pin number → label).

import type { Pin } from '@/types/models';
import { visibleCustomFields } from './fieldVisibility';

const GREEN_LABEL = /certif|igbc|leed|griha|green\s*(building|rating)/i;

/** Certification the admin added on the pin as a (public, switched-on) custom field. */
export function pinGreen(pin: Pick<Pin, 'customFields'>): string {
  const cf = visibleCustomFields(pin).find((x) => x.label && x.value && (GREEN_LABEL.test(x.label) || GREEN_LABEL.test(x.value)));
  if (!cf) return '';
  const v = String(cf.value || '').trim();
  return /^(yes|y|true)$/i.test(v) ? String(cf.label || '').trim() : v;
}

/** Certification named in the project's own text, e.g. "IGBC Gold rated" → "IGBC Gold Certified". */
export function textGreen(...texts: (string | null | undefined)[]): string {
  const t = texts.filter(Boolean).join(' ');
  const m = /\b(IGBC|LEED|GRIHA)\b|\bEDGE\b(?=[\s-]*(certif|rated|green))/i.exec(t);
  if (!m) return '';
  const name = (m[1] || 'EDGE').toUpperCase();
  const level = /\b(platinum|gold|silver)\b/i.exec(t.slice(m.index, m.index + 60));
  return `${name} ${level ? `${level[1]![0]!.toUpperCase()}${level[1]!.slice(1).toLowerCase()} ` : ''}Certified`;
}

/** What the pin card shows; `byNumber` is /api/map/green (may still be loading). */
export function cardGreen(pin: Pick<Pin, 'customFields' | 'description' | 'keyUsp' | 'whatsAvailable' | 'number'>, byNumber?: Record<string, string> | null): string {
  return pinGreen(pin) || textGreen(pin.description, pin.keyUsp, pin.whatsAvailable) || (byNumber && pin.number ? byNumber[String(pin.number)] || '' : '');
}
