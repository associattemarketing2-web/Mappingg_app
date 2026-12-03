// Marks hardware the app can use, but doesn't need, as optional (<uses-feature
// android:required="false">). Without this, Android treats the CAMERA permission
// (HR attendance selfie) as "needs a camera", and Google Play hides the app from
// every device without one — tablets, Chromebooks, cars, TVs. Libraries that
// declare NFC / Wi-Fi (payment SDK) are overridden the same way.
const { withAndroidManifest } = require('expo/config-plugins');

const OPTIONAL = [
  'android.hardware.camera',
  'android.hardware.camera.autofocus',
  'android.hardware.camera.front',
  'android.hardware.nfc',
  'android.hardware.wifi',
  'android.hardware.location',
  'android.hardware.location.gps',
  'android.hardware.location.network',
];

module.exports = function withOptionalHardware(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.$ = manifest.$ || {};
    manifest.$['xmlns:tools'] = manifest.$['xmlns:tools'] || 'http://schemas.android.com/tools';
    const features = (manifest['uses-feature'] = manifest['uses-feature'] || []);
    for (const name of OPTIONAL) {
      const existing = features.find((f) => f.$ && f.$['android:name'] === name);
      const attrs = { 'android:name': name, 'android:required': 'false', 'tools:replace': 'android:required' };
      if (existing) Object.assign(existing.$, attrs);
      else features.push({ $: attrs });
    }
    return cfg;
  });
};
