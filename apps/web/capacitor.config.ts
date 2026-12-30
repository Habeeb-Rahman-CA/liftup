import type { CapacitorConfig } from '@capacitor/cli';

const liveServerUrl = process.env.CAPACITOR_SERVER_URL?.trim();

const config: CapacitorConfig = {
  appId: 'com.bilet.liftup',
  appName: 'LiftUp',
  webDir: 'out',
  ...(liveServerUrl
    ? {
        server: {
          url: liveServerUrl,
          cleartext: liveServerUrl.startsWith('http://'),
        },
      }
    : {
        server: {
          androidScheme: 'https',
        },
      }),
  android: {
    backgroundColor: '#09090b',
    allowMixedContent: false,
  },
  ios: {
    backgroundColor: '#09090b',
    contentInset: 'never',
    preferredContentMode: 'mobile',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 400,
      launchAutoHide: true,
      backgroundColor: '#09090b',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#09090b',
    },
    LocalNotifications: {
      iconColor: '#10b981',
    },
  },
};

export default config;
