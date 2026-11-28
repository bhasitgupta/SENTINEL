import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Native Android / iOS app for Sentinel.
 *
 * The whole interface is bundled inside the app (static export in mobile/dist, built by
 * `npm run mobile:build`). Only the AI calls go to the Sentinel API, so every API key stays on the
 * server and nothing secret ships in the APK or IPA.
 */
const config: CapacitorConfig = {
  appId: 'app.sentinel.pehlepoocho',
  appName: 'Sentinel',
  webDir: 'mobile/dist',
  backgroundColor: '#000000',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: 'never',
    scrollEnabled: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1000,
      launchAutoHide: true,
      backgroundColor: '#000000',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#000000',
      overlaysWebView: false,
    },
  },
};

export default config;
