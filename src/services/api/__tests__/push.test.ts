import { registerPush, routeForPushUrl, unregisterPush } from '@/services/push';
import { setSessionBridge } from '../client';

// Push notifications (9 Dec 2026): the links the website puts in notifications
// (website lib/notify.ts and lib/push.ts) open the matching app screens, and the
// phone registers / unregisters its token through /api/push.

jest.mock('expo-device', () => ({ isDevice: true }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  AndroidImportance: { HIGH: 4 },
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  getExpoPushTokenAsync: jest.fn(async () => ({ type: 'expo', data: 'ExponentPushToken[testPhone0000000001]' })),
}));
// The test runner has no native modules; use the mock above as if the build had push.
jest.mock('@/services/notifications', () => ({ Notifications: jest.requireMock('expo-notifications'), isPhysicalDevice: () => true }));

type FetchArgs = [string, RequestInit];
const respond = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('notification links → app screens', () => {
  it.each([
    ['/map', '/map'],
    ['/map?pin=abc', { pathname: '/map', params: { pin: 'abc' } }],
    ['/projects/kolte-patil-life-republic-pune-12', { pathname: '/project/[slug]', params: { slug: 'kolte-patil-life-republic-pune-12' } }],
    ['/dashboard/agent/land', '/my-land'],
    ['/dashboard/agent/projects', '/cp-projects'],
    ['/dashboard/buyer/subscription', '/subscription'],
    ['/dashboard/agent/favorites', '/favorites'],
  ])('%s', (url, to) => expect(routeForPushUrl(url, false)).toEqual(to));

  it('dashboards: the panel for staff / developers, else the Account tab', () => {
    expect(routeForPushUrl('/dashboard/s-admin?tab=whatsapp', true)).toBe('/panel');
    expect(routeForPushUrl('/dashboard', false)).toBe('/account');
  });

  it('ignores anything that is not a site path', () => {
    for (const u of [undefined, '', 'https://evil.example/x', '//evil.example', 42, '/blog/some-post']) expect(routeForPushUrl(u, false)).toBeNull();
  });
});

describe('register / unregister', () => {
  const fetchMock = jest.fn<Promise<Response>, FetchArgs>();
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    setSessionBridge({ getToken: () => 'tok', onToken: jest.fn(), onUnauthorized: jest.fn() });
  });
  afterAll(() => setSessionBridge(null));

  it('sends the token with the session, then removes it on sign-out', async () => {
    fetchMock.mockReturnValue(respond(200, { data: { ok: true } }));
    await expect(registerPush(true)).resolves.toBe('on');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toMatch(/\/api\/push$/);
    expect(JSON.parse(String(init.body))).toMatchObject({ action: 'app_register', token: 'ExponentPushToken[testPhone0000000001]' });
    expect((init.headers as Record<string, string>).Cookie).toBe('mg_session=tok');

    await unregisterPush();
    const [, init2] = fetchMock.mock.calls[1]!;
    expect(JSON.parse(String(init2.body))).toEqual({ action: 'app_unregister', token: 'ExponentPushToken[testPhone0000000001]' });
  });

  it('never throws: a server error just means no push', async () => {
    fetchMock.mockReturnValue(respond(500, { error: { message: 'down' } }));
    await expect(registerPush(true)).resolves.toBe('unsupported');
  });
});
