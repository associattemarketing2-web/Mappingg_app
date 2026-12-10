import { useCallback, useEffect, useRef, useState } from 'react';

// Pull-to-refresh state for a list or screen.
//
// The spinner shows only while a refresh the person started by pulling is
// running. Background refreshes (the saved copy being replaced on launch, the
// app coming back to the foreground, stale data refetched on focus) stay
// silent: the data already on screen stays put and is swapped when the new copy
// arrives. Binding the spinner to React Query's `isRefetching` showed it for
// every background refresh too, which looked like the whole screen reloading.

export function usePullToRefresh(refresh: () => unknown) {
  const [refreshing, setRefreshing] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    let pending: Promise<unknown>;
    try {
      pending = Promise.resolve(refresh());
    } catch {
      pending = Promise.resolve();
    }
    void pending
      .catch(() => undefined)
      .finally(() => {
        if (alive.current) setRefreshing(false);
      });
  }, [refresh]);

  return { refreshing, onRefresh };
}
