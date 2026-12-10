import { QueryClient } from '@tanstack/react-query';
import { clearAccountQueries, isPublicQuery } from '@/services/accountCache';
import { subKeys } from '@/services/subscriptions';

// Sign-out / sign-in must not leave one account's data in the cache for the next
// person on the same phone (previously only ['me', …] was removed, so CRM leads,
// subscription, invoices and portfolio of the last account stayed for 30 minutes).

// Every key the app uses (src: grep "queryKey").
const PRIVATE_KEYS = [
  ['me', 'notifications'],
  ['me', 'lands'],
  ['me', 'cp-projects'],
  ['me', 'projects'],
  ['me', 'profile'],
  ['me', 'mandates'],
  ['me', 'sourcing', 937],
  ['me', 'compare'],
  ['me', 'favorites'],
  ['cp', 'leads', false],
  ['cp', 'leads', true],
  ['cp', 'future-price'],
  subKeys.current,
  subKeys.history,
  subKeys.invoices,
  subKeys.notices,
  ['sub', 'invoice', 'inv_1'],
  ['buyer', 'services'],
  ['buyer', 'portfolio'],
  ['quickview', 937],
];
const PUBLIC_KEYS = [['pins'], ['mapData'], ['mapGreen'], ['developerDirectory'], ['sub', 'plans'], ['auth', 'otp']];

describe('clearAccountQueries', () => {
  it('drops every account query and keeps the public map / project data', () => {
    const client = new QueryClient();
    for (const key of [...PRIVATE_KEYS, ...PUBLIC_KEYS]) client.setQueryData(key, { owner: 'previous account' });

    clearAccountQueries(client);

    for (const key of PRIVATE_KEYS) expect({ key, data: client.getQueryData(key) }).toEqual({ key, data: undefined });
    for (const key of PUBLIC_KEYS) expect(client.getQueryData(key)).toEqual({ owner: 'previous account' });
  });

  it('treats unknown keys as private (a new account screen is cleared by default)', () => {
    expect(isPublicQuery(['some-new-account-feature'])).toBe(false);
    expect(isPublicQuery(['sub', 'current'])).toBe(false);
    expect(isPublicQuery(['sub'])).toBe(false);
    expect(isPublicQuery(['pinsSomething'])).toBe(false);
  });

  it('keeps sub-keys of public data', () => {
    expect(isPublicQuery(['pins'])).toBe(true);
    expect(isPublicQuery(['sub', 'plans', 'buyer'])).toBe(true);
  });
});
