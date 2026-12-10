import { apiRequest } from './api/client';
import { isApiError } from './api/errors';

// Channel-partner (agent) and developer features the website added 29 Nov – 8 Dec 2026.
// Same server routes as the website; the server decides who may see or do what.

// ---- live map / project details ------------------------------------------------

/**
 * Mandate (sales) company per pin id (GET /api/map/mandates). Only channel
 * partners, developers and staff get an answer — buyers and visitors never ask
 * (the website: patch-map-mandate-not-buyers, 8 Dec 2026).
 */
export async function fetchMandates(signal?: AbortSignal): Promise<Record<string, string>> {
  try {
    const r = await apiRequest<{ data?: unknown }>('/api/map/mandates', { auth: true, signal });
    const out: Record<string, string> = {};
    if (r?.data && typeof r.data === 'object' && !Array.isArray(r.data)) {
      for (const [k, v] of Object.entries(r.data as Record<string, unknown>)) if (typeof v === 'string' && v.trim()) out[k] = v.trim();
    }
    return out;
  } catch (e) {
    if (isApiError(e, 'forbidden') || isApiError(e, 'unauthorized')) return {};
    throw e;
  }
}

export interface SourcingContact {
  name: string;
  phone: string;
}

/**
 * The project's site sourcing manager (GET /api/sourcing-contact?n=<pin number>) —
 * approved channel partners only. null when the project has none, the account
 * isn't allowed, or the plan's project limit is reached (the server's 402).
 */
export async function fetchSourcingContact(number: number, signal?: AbortSignal): Promise<SourcingContact | null> {
  try {
    const r = await apiRequest<{ data?: { name?: unknown; phone?: unknown } | null }>('/api/sourcing-contact', { auth: true, query: { n: number }, signal });
    const name = typeof r?.data?.name === 'string' ? r.data.name.trim() : '';
    const phone = typeof r?.data?.phone === 'string' ? r.data.phone.trim() : '';
    return name || phone ? { name, phone } : null;
  } catch (e) {
    if (isApiError(e, 'forbidden') || isApiError(e, 'unauthorized') || isApiError(e, 'not_found') || isApiError(e, 'payment_required')) return null;
    throw e;
  }
}

// ---- channel partners: "Add a missing project" (/api/my/cp-projects) -----------

export type CpProjectReview = 'pending' | 'rejected' | 'live';
export interface CpProject {
  id: string;
  number: number | null;
  title: string;
  developer: string;
  location: string;
  status: string;
  rera_number: string;
  price: string;
  configuration: string;
  review: CpProjectReview;
  review_note: string;
  created_at: string;
}
export interface CpProjectInput {
  title: string;
  developer: string;
  location: string;
  status: string;
  rera_number: string;
  configuration: string;
  price: string;
  description: string;
  lat?: number;
  lng?: number;
}

export async function getCpProjects(): Promise<CpProject[]> {
  const r = await apiRequest<{ data?: CpProject[] }>('/api/my/cp-projects', { auth: true });
  return Array.isArray(r.data) ? r.data : [];
}
/** Sent once; it waits for the super admin. Partners can't edit or delete it afterwards. */
export async function addCpProject(input: CpProjectInput): Promise<{ id: string; number: number }> {
  const r = await apiRequest<{ data: { id: string; number: number } }>('/api/my/cp-projects', { method: 'POST', auth: true, body: input });
  return r.data;
}

// ---- channel partners: "My land" (/api/my/lands) -------------------------------

// Same choices as the website's land form (components/lands/LandForm.tsx, lib/lands.ts).
export const LAND_TYPES = ['Land for JV', 'Land for Sale'] as const;
export const LAND_LOGOS: Record<string, string> = { 'Land for JV': '/land/land-for-jv.webp', 'Land for Sale': '/land/land-for-sale.webp' };
export const AREA_UNITS = ['acre', 'guntha', 'hectare', 'sq ft', 'sq m'] as const;
export const TITLE_STATUS = ['Clear title', 'Under process', 'Not known'] as const;

export type LandStatus = 'pending' | 'approved' | 'rejected';
export interface LandFields {
  title: string;
  location: string;
  city: string;
  land_type: string;
  area: string;
  area_unit: string;
  price: string;
  deal_type: string;
  survey_no: string;
  title_status: string;
  zone: string;
  road_access: string;
  maps_link: string;
  description: string;
}
export interface Land extends LandFields {
  id: string;
  lat: number | null;
  lng: number | null;
  status: LandStatus;
  review_note?: string;
  delete_requested_at?: string;
  created_at: string;
  updated_at: string;
}
export interface MyLands {
  lands: Land[];
  /** The super admin has switched "Can add land" on for this partner. */
  canAdd: boolean;
  reason: string;
}

export const EMPTY_LAND: LandFields = {
  title: '', location: '', city: '', land_type: '', area: '', area_unit: 'acre', price: '', deal_type: '',
  survey_no: '', title_status: '', zone: '', road_access: '', maps_link: '', description: '',
};
export const landFieldsOf = (l: Land): LandFields => ({
  title: l.title || '', location: l.location || '', city: l.city || '', land_type: l.land_type || '', area: l.area || '',
  area_unit: l.area_unit || 'acre', price: l.price || '', deal_type: l.deal_type || '', survey_no: l.survey_no || '',
  title_status: l.title_status || '', zone: l.zone || '', road_access: l.road_access || '', maps_link: l.maps_link || '',
  description: l.description || '',
});
export const landArea = (l: Pick<Land, 'area' | 'area_unit'>) => (l.area ? `${l.area} ${l.area_unit || ''}`.trim() : '');
export const landMapsHref = (l: Pick<Land, 'maps_link' | 'lat' | 'lng'>) =>
  l.maps_link && /^https?:\/\//i.test(l.maps_link) ? l.maps_link : l.lat != null && l.lng != null ? `https://www.google.com/maps?q=${l.lat},${l.lng}` : '';

/** A channel partner's own land and whether they may add land (developers use the panel's Land tab). */
export async function getMyLands(): Promise<MyLands> {
  const r = await apiRequest<{ data?: Land[]; can_add?: boolean; reason?: string }>('/api/my/lands', { auth: true });
  return { lands: Array.isArray(r.data) ? r.data : [], canAdd: r.can_add === true, reason: typeof r.reason === 'string' ? r.reason : '' };
}
export async function addLand(f: LandFields): Promise<Land> {
  const r = await apiRequest<{ data: Land }>('/api/my/lands', { method: 'POST', auth: true, body: f });
  return r.data;
}
/** Any edit goes back to the team for approval (off the live map until approved again). */
export async function updateLand(id: string, f: LandFields): Promise<Land> {
  const r = await apiRequest<{ data: Land }>('/api/my/lands', { method: 'PUT', auth: true, body: { id, ...f } });
  return r.data;
}
/** Partners can't delete: this asks the super admin, who deletes it or keeps it. */
export async function requestLandDelete(id: string): Promise<void> {
  await apiRequest('/api/my/lands', { method: 'DELETE', auth: true, query: { id } });
}
