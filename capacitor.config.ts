import type { CapacitorConfig } from '@capacitor/cli';

const isProdBuild = process.env.NODE_ENV === 'production';
const devServerUrl = isProdBuild
  ? ''
  : process.env.CAPACITOR_SERVER_URL?.trim().replace(/\/+$/, '');
const isLocalHttp = !isProdBuild && Boolean(devServerUrl?.startsWith('http://'));
const appId = process.env.NEXT_PUBLIC_ANDROID_PACKAGE_NAME?.trim() || 'com.nisvoice.app';

const config: CapacitorConfig = {
  appId,
  appName: 'NisVoice',
  webDir: 'out',
  // Bundle is loaded 100% locally from out/ by default for instant <200ms offline boot.
  // Only set CAPACITOR_SERVER_URL during live-reload debugging.
  ...(devServerUrl
    ? {
        server: {
          url: devServerUrl,
          cleartext: isLocalHttp,
          androidScheme: 'https',
          iosScheme: 'https',
        },
      }
    : {
        server: {
          androidScheme: 'https',
          iosScheme: 'https',
        },
      }),
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: !isProdBuild && process.env.CAPACITOR_DEBUG === 'true',
    backgroundColor: '#F4F5F6',
  },
  ios: {
    contentInset: 'automatic',
    scheme: 'NisVoice',
    backgroundColor: '#F4F5F6',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      launchAutoHide: true,
      launchFadeOutDuration: 200,
      backgroundColor: '#F4F5F6',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      overlaysWebView: true,
      style: 'DEFAULT',
    },
    LocalNotifications: {
      iconColor: '#007aff',
      presentationOptions: ['badge', 'sound', 'banner', 'list'],
    },
    PrivacyScreen: {
      enable: true,
      preventScreenshots: true,
    },
  },
};

export default config;
