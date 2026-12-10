import { useQuery } from '@tanstack/react-query';
import { awaitingApproval, isAgent, isDeveloper, isStaff, useAuth } from '@/providers/AuthProvider';
import { fetchMandates, fetchSourcingContact } from '@/services/partner';

/**
 * The project's mandate company, for channel partners, developers and staff only
 * (website 8 Dec 2026: hidden from buyers and visitors, who never ask the server).
 * One request for every pin, cached 5 minutes — like the green certifications.
 */
export function useMandate(pinId: string | undefined): string {
  const { user, status } = useAuth();
  const allowed = status === 'signedIn' && (isAgent(user) || isDeveloper(user) || isStaff(user));
  const q = useQuery({
    queryKey: ['me', 'mandates'],
    queryFn: ({ signal }) => fetchMandates(signal),
    enabled: allowed,
    staleTime: 5 * 60_000,
    retry: 1,
  });
  return allowed && pinId ? q.data?.[pinId] || '' : '';
}

/** The site sourcing manager (name + phone) — approved channel partners only (website 1–2 Dec 2026). */
export function useSourcingContact(number: number | undefined) {
  const { user, status } = useAuth();
  const allowed = status === 'signedIn' && isAgent(user) && !awaitingApproval(user);
  const q = useQuery({
    queryKey: ['me', 'sourcing', number],
    queryFn: ({ signal }) => fetchSourcingContact(number!, signal),
    enabled: allowed && !!number && number > 0,
    staleTime: 5 * 60_000,
    retry: 1,
  });
  return allowed ? q.data || null : null;
}
