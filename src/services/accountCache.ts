import type { QueryClient, QueryKey } from '@tanstack/react-query';

// What may stay in the query cache when the account changes (sign-in, sign-up,
// sign-out). Only public data that is the same for every visitor is kept; every
// other query belongs to the account that loaded it — CRM leads, subscription
// and invoices, portfolio, profile, details opened on the account's plan — and
// must never be shown to the next person who signs in on the same phone.
// An allow-list, so a new account query is cleared without anyone adding it here.

const PUBLIC: readonly QueryKey[] = [['pins'], ['mapData'], ['mapGreen'], ['developerDirectory'], ['sub', 'plans'], ['auth', 'otp']];

export function isPublicQuery(key: QueryKey): boolean {
  return PUBLIC.some((p) => p.length <= key.length && p.every((part, i) => part === key[i]));
}

/** Drops every cached query that belongs to an account (in memory only; the server keeps the data). */
export function clearAccountQueries(client: QueryClient): void {
  client.removeQueries({ predicate: (q) => !isPublicQuery(q.queryKey) });
}
