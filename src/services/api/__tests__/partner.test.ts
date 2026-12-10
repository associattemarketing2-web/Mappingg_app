import { brochurePath, getQuickView } from '@/services/account';
import {
  fetchMandates,
  fetchSourcingContact,
  getMyLands,
  landArea,
  landFieldsOf,
  landMapsHref,
  requestLandDelete,
  type Land,
} from '@/services/partner';
import { fetchIpArea } from '@/services/publicData';
import { setSessionBridge } from '../client';

// Website changes of 29 Nov – 9 Dec 2026 (mandate company, sourcing manager,
// payment plans, land, view-only brochures), with the website's own response shapes.

type FetchArgs = [string, RequestInit];
const respond = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('website sync 9 Dec 2026', () => {
  const fetchMock = jest.fn<Promise<Response>, FetchArgs>();
  const bridge = { getToken: jest.fn(() => 'tok'), onToken: jest.fn(), onUnauthorized: jest.fn() };

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    setSessionBridge(bridge);
  });
  afterAll(() => setSessionBridge(null));

  it('mandate companies: keeps non-empty names; a 403 (buyer / visitor) is just "none"', async () => {
    fetchMock.mockReturnValueOnce(respond(200, { data: { a1: ' Acme Sales ', a2: '', a3: 5 } }));
    await expect(fetchMandates()).resolves.toEqual({ a1: 'Acme Sales' });
    expect(fetchMock.mock.calls[0]![0]).toMatch(/\/api\/map\/mandates$/);
    fetchMock.mockReturnValueOnce(respond(403, { data: {}, error: { message: 'Not available for this account' } }));
    await expect(fetchMandates()).resolves.toEqual({});
  });

  it('sourcing manager: asks by pin number; 403 / 402 / no contact → null', async () => {
    fetchMock.mockReturnValueOnce(respond(200, { data: { name: 'Ravi', phone: '+91 98765 43210' } }));
    await expect(fetchSourcingContact(42)).resolves.toEqual({ name: 'Ravi', phone: '+91 98765 43210' });
    expect(fetchMock.mock.calls[0]![0]).toMatch(/\/api\/sourcing-contact\?n=42$/);
    fetchMock.mockReturnValueOnce(respond(403, { data: null, error: { message: 'For channel partners only' } }));
    await expect(fetchSourcingContact(42)).resolves.toBeNull();
    fetchMock.mockReturnValueOnce(respond(402, { error: { message: 'Limit reached', code: 'limit_reached' } }));
    await expect(fetchSourcingContact(42)).resolves.toBeNull();
    fetchMock.mockReturnValueOnce(respond(200, { data: null }));
    await expect(fetchSourcingContact(42)).resolves.toBeNull();
  });

  it('quick view: payment plans and their types; older servers without them still parse', async () => {
    fetchMock.mockReturnValueOnce(
      respond(200, {
        paymentPlans: [{ type: '20:80', details: '20% now', image: '/api/partners/storage?x=1' }, { type: '', details: '', image: '' }],
        paymentPlanTypes: ['20:80'],
        cpLadder: [],
      }),
    );
    const qv = await getQuickView(7);
    expect(qv?.paymentPlans).toEqual([{ type: '20:80', details: '20% now', image: '/api/partners/storage?x=1' }]);
    expect(qv?.paymentPlanTypes).toEqual(['20:80']);
    fetchMock.mockReturnValueOnce(respond(200, { paymentPlan: '' }));
    const old = await getQuickView(7);
    expect(old?.paymentPlans).toEqual([]);
    expect(old?.paymentPlanTypes).toEqual([]);
  });

  it('brochures are view only: no download query', () => {
    expect(brochurePath('ab c')).toBe('/api/brochure/ab%20c');
  });

  it('my land: list + can_add; delete is a request by id', async () => {
    fetchMock.mockReturnValueOnce(respond(200, { data: [{ id: 'l1', title: 'Plot' }], can_add: false, reason: 'Ask the team' }));
    const r = await getMyLands();
    expect(r.canAdd).toBe(false);
    expect(r.reason).toBe('Ask the team');
    expect(r.lands).toHaveLength(1);
    fetchMock.mockReturnValueOnce(respond(200, { data: { delete_requested: true } }));
    await requestLandDelete('l1');
    const [url, init] = fetchMock.mock.calls[1]!;
    expect(url).toMatch(/\/api\/my\/lands\?id=l1$/);
    expect(init.method).toBe('DELETE');
  });

  it('land helpers match the website (LandForm.tsx)', () => {
    const l = { maps_link: '', lat: 18.5, lng: 73.9, area: '5', area_unit: 'acre', title: 'T' } as unknown as Land;
    expect(landMapsHref(l)).toBe('https://www.google.com/maps?q=18.5,73.9');
    expect(landMapsHref({ maps_link: 'https://maps.app.goo.gl/x', lat: null, lng: null })).toBe('https://maps.app.goo.gl/x');
    expect(landArea(l)).toBe('5 acre');
    expect(landArea({ area: '', area_unit: 'acre' })).toBe('');
    expect(landFieldsOf({ ...l, area_unit: '' } as Land).area_unit).toBe('acre');
  });

  it('IP area (location not allowed): parses the website answer; unknown / errors → null', async () => {
    fetchMock.mockReturnValueOnce(respond(200, { data: { source: 'vercel', approximate: true, city: 'Nashik', lat: 19.997, lng: 73.79, accuracy_km: 25 } }));
    await expect(fetchIpArea()).resolves.toEqual({ lat: 19.997, lng: 73.79, city: 'Nashik', accuracyKm: 25 });
    expect(fetchMock.mock.calls[0]![0]).toMatch(/\/api\/geo\/ip$/);
    fetchMock.mockReturnValueOnce(respond(200, { data: null }));
    await expect(fetchIpArea()).resolves.toBeNull();
    fetchMock.mockReturnValueOnce(respond(200, { data: { city: 'Delhi', lat: null, lng: null } }));
    await expect(fetchIpArea()).resolves.toBeNull();
    fetchMock.mockReturnValueOnce(respond(429, { error: { message: 'Too many' } }));
    await expect(fetchIpArea()).resolves.toBeNull();
  });
});
