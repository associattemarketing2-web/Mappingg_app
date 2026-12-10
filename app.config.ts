import { existsSync } from 'node:fs';
import type { ConfigContext, ExpoConfig } from 'expo/config';

// Dynamic Expo config for the Mappingg mobile app.
//
// APP_VARIANT picks the build flavour (set per profile in eas.json):
//   development → dev client, may talk to a local http:// API
//   preview     → installable APK for testers, production API
//   production  → Play Store AAB, production API
//
// Only EXPO_PUBLIC_* values reach the JavaScript bundle, and everything in the
// bundle is readable by anyone who downloads the app. Never put secrets here.

type Variant = 'development' | 'preview' | 'production';

const variant: Variant = ((): Variant => {
  const v = process.env.APP_VARIANT;
  return v === 'preview' || v === 'production' ? v : 'development';
})();

const apiBaseUrl = (process.env.EXPO_PUBLIC_API_BASE_URL || '').trim();

// Release builds must use HTTPS. Plain http:// is only allowed for a
// development build pointed at a local `next dev` server.
if (variant !== 'development' && apiBaseUrl && !apiBaseUrl.startsWith('https://')) {
  throw new Error(`EXPO_PUBLIC_API_BASE_URL must use https:// for the "${variant}" build (got "${apiBaseUrl}").`);
}
const allowCleartext = variant === 'development' && apiBaseUrl.startsWith('http://');

// Store builds must load satellite imagery from a licensed provider, not Esri's
// public endpoint (see src/constants/mapTiles.ts). Set the provider and its key
// as EAS environment variables for "production". ALLOW_UNLICENSED_SATELLITE=1
// skips this check for a one-off build; don't ship such a build to the store.
// Checked only on the EAS build server (EAS_BUILD=true): that is where the store
// build is made and where the EAS variables are loaded. EAS CLI also reads this
// file on your PC before uploading, without those variables.
if (variant === 'production' && process.env.EAS_BUILD === 'true' && process.env.ALLOW_UNLICENSED_SATELLITE !== '1') {
  const sat = (process.env.EXPO_PUBLIC_MAP_SATELLITE_TILES || '').trim().toLowerCase();
  const keyFor: Record<string, string | undefined> = {
    arcgis: process.env.EXPO_PUBLIC_ARCGIS_BASEMAP_KEY,
    maptiler: process.env.EXPO_PUBLIC_MAPTILER_KEY,
  };
  if (!(sat in keyFor) || !(keyFor[sat] || '').trim()) {
    throw new Error(
      'Production builds need licensed satellite tiles: set EXPO_PUBLIC_MAP_SATELLITE_TILES to "arcgis" (with ' +
        'EXPO_PUBLIC_ARCGIS_BASEMAP_KEY) or "maptiler" (with EXPO_PUBLIC_MAPTILER_KEY). See docs/BUILD.md → Map tiles.',
    );
  }
}

const IDS: Record<Variant, { name: string; androidPackage: string; iosBundle: string }> = {
  development: { name: 'Mappingg (Dev)', androidPackage: 'com.mappingg.app.dev', iosBundle: 'com.mappingg.app.dev' },
  preview: { name: 'Mappingg (Preview)', androidPackage: 'com.mappingg.app.preview', iosBundle: 'com.mappingg.app.preview' },
  // Android package for the Play Console app created in Dec 2026 (com.mappingg.app is used by the earlier listing).
  production: { name: 'Mappingg', androidPackage: 'app.mappingg.realestate', iosBundle: 'com.mappingg.app' },
};
const ids = IDS[variant];

// The EAS project id is public (not a secret). `npx eas-cli@latest init` prints it
// once; because this config is dynamic, EAS can't write it here itself — paste it
// between the quotes below (docs/BUILD.md). It must be in this file, not only in a
// local environment variable, because the EAS build server reads this file too.
const EAS_PROJECT_ID_FROM_INIT = '59d3c446-47b1-4e3b-8c5a-8b055051d277'; // @mappingg/mappingg
const EAS_OWNER = 'mappingg';
const EAS_PROJECT_ID = (EAS_PROJECT_ID_FROM_INIT || process.env.EAS_PROJECT_ID || '').trim();

const LOCATION_REASON = 'Mappingg uses your location to show real estate projects near you on the map.';
// HR & Attendance (website 26 Nov 2026): staff check in with a selfie in the panel. The camera is
// only opened by that page, after the person taps check-in; nothing is recorded in the background.
const CAMERA_REASON = 'Mappingg uses the camera only when you take the attendance selfie for HR check-in.';
// Push notifications on Android go through Firebase Cloud Messaging: the build needs the
// Firebase project's google-services.json (docs/PUSH-NOTIFICATIONS.md). On EAS, upload it
// as a file environment variable GOOGLE_SERVICES_JSON; locally, put it next to this file.
// Without it the app still builds and runs — it just can't receive push on Android.
const GOOGLE_SERVICES = process.env.GOOGLE_SERVICES_JSON || (existsSync('./google-services.json') ? './google-services.json' : undefined);

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: ids.name,
  slug: 'mappingg',
  owner: EAS_OWNER,
  scheme: 'mappingg',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  backgroundColor: '#ffffff',
  ios: {
    bundleIdentifier: ids.iosBundle,
    supportsTablet: true,
    infoPlist: {
      NSLocationWhenInUseUsageDescription: LOCATION_REASON,
      NSCameraUsageDescription: CAMERA_REASON,
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: ids.androidPackage,
    // versionCode is managed by EAS (eas.json: appVersionSource "remote" + autoIncrement).
    adaptiveIcon: {
      backgroundColor: '#ffffff',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    // Foreground location only ("Near me", HR check-in). No background location.
    // Camera: the HR attendance selfie in the staff panel (asked only when that page opens it).
    permissions: ['android.permission.ACCESS_COARSE_LOCATION', 'android.permission.ACCESS_FINE_LOCATION', 'android.permission.CAMERA'],
    // Template defaults the app never uses. "Draw over other apps" is kept only in
    // development builds (React Native dev tools); release builds don't ask for it.
    blockedPermissions: [
      'android.permission.ACCESS_BACKGROUND_LOCATION',
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      ...(variant === 'development' ? [] : ['android.permission.SYSTEM_ALERT_WINDOW']),
    ],
    predictiveBackGestureEnabled: false,
    ...(GOOGLE_SERVICES ? { googleServicesFile: GOOGLE_SERVICES } : {}),
  },
  // Native app only (the website is the web version), so the dev server never
  // tries to build a web bundle — react-native-web is intentionally not installed.
  platforms: ['android', 'ios'],
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-font',
    'expo-image',
    'expo-video',
    'expo-web-browser',
    'expo-sharing',
    'expo-status-bar',
    ['expo-location', { locationWhenInUsePermission: LOCATION_REASON, isAndroidBackgroundLocationEnabled: false }],
    [
      'expo-splash-screen',
      { image: './assets/splash-icon.png', imageWidth: 160, resizeMode: 'contain', backgroundColor: '#ffffff' },
    ],
    '@maplibre/maplibre-react-native',
    // Push notifications (project / land / account news; team alerts for staff). Android 13+
    // asks for the notification permission once, after sign-in.
    ['expo-notifications', { icon: './assets/android-icon-monochrome.png', color: '#0f5c47', defaultChannel: 'default' }],
    // Camera / NFC / Wi-Fi are optional, so Play still offers the app to devices without them.
    './plugins/withOptionalHardware',
    [
      'expo-build-properties',
      {
        android: {
          usesCleartextTraffic: allowCleartext,
        },
      },
    ],
  ],
  experiments: { typedRoutes: true },
  extra: {
    ...(config.extra || {}),
    appVariant: variant,
    ...(EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {}),
  },
});
