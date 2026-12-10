import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { withTimeout } from '@/lib/async';
import { fetchIpArea, type IpArea } from '@/services/publicData';

// The visitor's position for "near you" lists. Asks once on first use; a
// recent last-known fix is used straight away, otherwise a fresh one (a GPS fix
// can wait forever indoors, so it gives up after a while).
// Not allowed (denied, blocked in settings, unavailable or timed out)? Then
// `approx` holds the approximate area of the phone's network (website: same
// fallback, /api/geo/ip) — city-level only, never shown as an exact position.

export type LocationState = 'locating' | 'ok' | 'denied' | 'blocked' | 'error';

const FIX_TIMEOUT_MS = 15_000;

export function useUserLocation() {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [state, setState] = useState<LocationState>('locating');
  const [approx, setApprox] = useState<IpArea | null>(null);
  const busy = useRef(false);

  const locate = useCallback(async (ask: boolean) => {
    if (busy.current) return;
    busy.current = true;
    try {
      let perm = await Location.getForegroundPermissionsAsync();
      if (perm.status !== 'granted' && ask && perm.canAskAgain) perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setState(perm.canAskAgain ? 'denied' : 'blocked');
        setApprox(await fetchIpArea());
        return;
      }
      const pos =
        (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 })) ||
        (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), FIX_TIMEOUT_MS));
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setApprox(null);
      setState('ok');
    } catch {
      setState('error');
      setApprox(await fetchIpArea());
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    // locate is async: it sets state only after awaiting the location permission.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void locate(true);
  }, [locate]);

  /** "Use my location": asks again, or opens Settings when the phone won't ask. */
  const retry = useCallback(() => {
    if (state === 'blocked') void Linking.openSettings().catch(() => undefined);
    else {
      setState('locating');
      void locate(true);
    }
  }, [locate, state]);

  /** Pull-to-refresh: a fresh fix without asking again. */
  const refresh = useCallback(() => void locate(false), [locate]);

  return { coords, approx, state, retry, refresh };
}
