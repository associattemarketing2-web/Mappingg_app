import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

// expo-notifications (and expo-device), or null when this app binary doesn't include its native code
// (Expo Go, or a development build made before push was added). Importing the
// package directly would crash the whole app at start-up in that case; with this,
// the app simply runs without push until it is rebuilt.

type NotificationsModule = typeof import('expo-notifications');

function load(): NotificationsModule | null {
  if (Platform.OS !== 'web' && !requireOptionalNativeModule('ExpoPushTokenManager')) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as NotificationsModule;
  } catch {
    return null;
  }
}

export const Notifications = load();

/** A real phone (push doesn't work on emulators). False when expo-device isn't in this build. */
export function isPhysicalDevice(): boolean {
  if (!Notifications || !requireOptionalNativeModule('ExpoDevice')) return false;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('expo-device') as typeof import('expo-device')).isDevice;
  } catch {
    return false;
  }
}
