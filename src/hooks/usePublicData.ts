import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { getQuickView } from '@/services/account';
import { fetchDeveloperDirectory, fetchGreenByNumber, fetchMapData, fetchPins } from '@/services/publicData';
import { projectNumberFromSlug, slugify } from '@/lib/slug';
import type { Pin } from '@/types/models';

// Public data is cached for a few minutes; the server caches it too.

export function usePins() {
  return useQuery({
    queryKey: ['pins'],
    queryFn: ({ signal }) => fetchPins(signal),
    staleTime: 3 * 60_000,
  });
}

/** Only property projects (offices / land parcels stay on the map but aren't listed). */
export function useProjects() {
  const q = usePins();
  const projects = useMemo(() => (q.data || []).filter((p) => p.isProject), [q.data]);
  return { ...q, projects };
}

export function useMapData() {
  return useQuery({
    queryKey: ['mapData'],
    queryFn: ({ signal }) => fetchMapData(signal),
    staleTime: 10 * 60_000,
  });
}

/**
 * Green certifications for the map's project card (website: /api/map/green,
 * loaded when the first card opens — so `enabled` is set by the caller).
 */
export function useMapGreen(enabled: boolean) {
  return useQuery({
    queryKey: ['mapGreen'],
    queryFn: ({ signal }) => fetchGreenByNumber(signal),
    enabled,
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

export function useDeveloperDirectory() {
  return useQuery({
    queryKey: ['developerDirectory'],
    queryFn: ({ signal }) => fetchDeveloperDirectory(signal),
    staleTime: 30 * 60_000,
  });
}

/** Developer name (slug) → logo URL. */
export function useDeveloperLogos(): Map<string, string> {
  const { data } = useDeveloperDirectory();
  return useMemo(() => {
    const m = new Map<string, string>();
    for (const d of data || []) if (d.logo) m.set(slugify(d.name), d.logo);
    return m;
  }, [data]);
}

/**
 * A project by its slug (any title prefix matches; the trailing number decides).
 * When two projects share a number by mistake, the one whose own slug is this
 * slug wins, so each keeps its page (same as the website's getPinBySlug).
 */
export function findPinBySlug(pins: Pin[] | undefined, slug: string): Pin | null {
  const n = projectNumberFromSlug(slug);
  if (n == null || !pins) return null;
  const same = pins.filter((p) => p.number === n && p.isProject);
  if (!same.length) return pins.find((p) => p.number === n) || null;
  return same.find((p) => p.slug === slug) || same[0]!;
}

/**
 * The project's full public details (website: the map's details panel after
 * "Know more") — photos, project size, unit-type table, brochure, floor plans,
 * payment plan, 360° tour. null when the server has no extra details.
 */
export function useQuickView(number: number | undefined) {
  return useQuery({
    queryKey: ['quickview', number],
    queryFn: () => getQuickView(number!),
    enabled: !!number && number > 0,
    // The website sends this uncached (19 Nov 2026) so an admin's "Publish update"
    // (new unit rows, prices…) shows on the next open: the last copy is shown at
    // once and refreshed in the background every time the project is opened.
    staleTime: 0,
    retry: 1,
  });
}
