import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Native Android / iOS shell for Sentinel.
 *
 * The app loads the live Sentinel web app, so every API key stays on the server (nothing secret
 * is ever bundled into the APK or IPA). Set SENTINEL_APP_URL at `cap sync` time to point the app
 * at your own deployment; `mobile/www` holds the offline screen shown when it cannot be reached.
 */
const appUrl = process.env.SENTINEL_APP_URL?.trim() || 'https://sentinel-bhasitguptas-projects.vercel.app';
const host = new URL(appUrl).host;

const config: CapacitorConfig = {
  appId: 'app.sentinel.pehlepoocho',
  appName: 'Sentinel',
  webDir: 'mobile/www',
  backgroundColor: '#000000',
  server: {
    url: appUrl,
    cleartext: false,
    allowNavigation: [host],
    errorPath: 'error.html',
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: 'never',
    limitsNavigationsToAppBoundDomains: false,
    scrollEnabled: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: '#000000',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: false,
      splashImmersive: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#000000',
      overlaysWebView: false,
    },
  },
};

export default config;
