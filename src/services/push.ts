import ExpoConstants from 'expo-constants';
import type { Href } from 'expo-router';
import { Platform } from 'react-native';
import { apiRequest } from './api/client';
import { isPhysicalDevice, Notifications } from './notifications';
import { appRouteForSitePath } from './subscriptions';

// Push notifications in the app (9 Dec 2026). The website decides who is told what
// (website lib/push.ts + lib/notify.ts): the Mappingg team gets the same alerts as on
// the website (new leads, WhatsApp messages, opened share links), and every account
// gets its own news (project / land approved or not, account verified…). This file
// registers the phone's Expo push token with the website (POST /api/push) after
// sign-in, removes it at sign-out, and turns a tapped notification's website link
// into the matching app screen.

export type PushState = 'on' | 'off' | 'blocked' | 'unsupported';

const CHANNEL = 'default'; // the website sends with channelId "default"

let configured = false;
/** Banner + sound while the app is open, and the Android channel. Safe to call often. */
export async function configurePush(): Promise<void> {
  if (configured || !Notifications) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Mappingg updates',
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: '#0f5c47',
    }).catch(() => undefined);
  }
}

const projectId = (): string | undefined =>
  (ExpoConstants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId || ExpoConstants.easConfig?.projectId || undefined;

/** Current permission, without asking. */
export async function pushPermission(): Promise<PushState> {
  if (!Notifications || !isPhysicalDevice()) return 'unsupported';
  const p = await Notifications.getPermissionsAsync().catch(() => null);
  if (!p) return 'unsupported';
  if (p.granted) return 'on';
  return p.canAskAgain ? 'off' : 'blocked';
}

let registered: string | null = null;

/**
 * Asks once (the system prompt; never again after "Don't allow"), then sends this
 * phone's token to the website for the signed-in account. Never throws: without
 * Firebase set up for Android (google-services.json) the token can't be made, and
 * the app simply works without push.
 */
export async function registerPush(ask: boolean): Promise<PushState> {
  try {
    if (!Notifications || !isPhysicalDevice()) return 'unsupported';
    await configurePush();
    let p = await Notifications.getPermissionsAsync();
    if (!p.granted && ask && p.canAskAgain) p = await Notifications.requestPermissionsAsync();
    if (!p.granted) return p.canAskAgain ? 'off' : 'blocked';
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: projectId() });
    await apiRequest('/api/push', { method: 'POST', auth: true, body: { action: 'app_register', token, platform: Platform.OS === 'ios' ? 'ios' : 'android' } });
    registered = token;
    return 'on';
  } catch (e) {
    if (__DEV__) console.warn('[push] not registered:', (e as Error).message);
    return 'unsupported';
  }
}

/** Sign-out: this phone stops getting that account's notifications. Never throws. */
export async function unregisterPush(): Promise<void> {
  const token = registered;
  registered = null;
  if (!token) return;
  await apiRequest('/api/push', { method: 'POST', body: { action: 'app_unregister', token } }).catch(() => undefined);
}

/**
 * The screen for a notification's website link (website paths, as in its emails).
 * `panel`: the account has a website panel (staff / approved developer).
 */
export function routeForPushUrl(url: unknown, panel: boolean): Href | null {
  if (typeof url !== 'string' || !url.startsWith('/')) return null;
  let u: URL;
  try {
    u = new URL(url, 'https://www.mappingg.com');
  } catch {
    return null;
  }
  const path = u.pathname.replace(/\/+$/, '') || '/';
  const own = appRouteForSitePath(path);
  if (own) return own;
  if (path === '/map') {
    const pin = u.searchParams.get('pin');
    return pin ? { pathname: '/map', params: { pin } } : '/map';
  }
  const project = /^\/projects\/([^/]+)$/.exec(path);
  if (project) return { pathname: '/project/[slug]', params: { slug: decodeURIComponent(project[1]!) } };
  if (path === '/dashboard/agent/land') return '/my-land';
  if (path === '/dashboard/agent/projects') return '/cp-projects';
  if (path.startsWith('/dashboard')) return panel ? '/panel' : '/account';
  return null;
}
