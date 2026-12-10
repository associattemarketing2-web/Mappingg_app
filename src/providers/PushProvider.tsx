import { useRouter } from 'expo-router';
import type { NotificationResponse } from 'expo-notifications';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Linking } from 'react-native';
import { panelOf, useAuth } from '@/providers/AuthProvider';
import { Notifications } from '@/services/notifications';
import { configurePush, pushPermission, registerPush, routeForPushUrl, unregisterPush, type PushState } from '@/services/push';

// Push notifications for the signed-in account (src/services/push.ts):
//   • signed in  → this phone is registered for that account (asks once for permission);
//   • signed out → it is removed, so the next person on the phone gets nothing of theirs;
//   • a tapped notification opens its screen — also when it started the app.

interface PushCtx {
  state: PushState | null;
  /** "Turn on notifications": asks again, or opens Settings when the phone won't ask. */
  enable(): void;
}
const Ctx = createContext<PushCtx>({ state: null, enable: () => undefined });
export const usePush = () => useContext(Ctx);

export function PushProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { status, user } = useAuth();
  const [state, setState] = useState<PushState | null>(null);
  const forUser = useRef<string | null>(null);
  const panel = !!panelOf(user);

  // Register once per signed-in account; remove on sign-out.
  useEffect(() => {
    if (status === 'signedIn' && user) {
      const key = `${user.id || user.email}`;
      if (forUser.current === key) return;
      forUser.current = key;
      void registerPush(true).then(setState);
    } else if (status === 'signedOut' && forUser.current) {
      forUser.current = null;
      void unregisterPush();
      void pushPermission().then(setState);
    }
  }, [status, user]);

  // Opening a notification → its screen. Waits until the account is known, so a
  // staff link lands in the panel, not on the sign-in screen.
  const handled = useRef<string | null>(null);
  const open = useCallback(
    (r: NotificationResponse | null) => {
      if (!r || status === 'loading') return;
      const id = r.notification.request.identifier;
      if (handled.current === id) return;
      handled.current = id;
      const to = routeForPushUrl((r.notification.request.content.data as { url?: unknown } | undefined)?.url, panel);
      if (to) router.push(to);
    },
    [panel, router, status],
  );
  // Without push in this build (Expo Go / an older dev build) there is nothing to listen to.
  useEffect(() => {
    if (!Notifications) return;
    void configurePush();
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [open]);

  const enable = useCallback(() => {
    if (state === 'blocked') void Linking.openSettings().catch(() => undefined);
    else void registerPush(true).then(setState);
  }, [state]);

  const value = useMemo(() => ({ state, enable }), [state, enable]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
