import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'fr.onlinecreation.evilcheck',
  appName: 'EvilCheck',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    /*
     * Route fetch/XHR through the native HTTP stack. Two reasons:
     * - the `User-Agent` header Open Food Facts asks every client to send is a
     *   forbidden header inside a WebView, but native requests can set it;
     * - it sidesteps CORS entirely, so a policy change on their side cannot
     *   break the app.
     */
    CapacitorHttp: {
      enabled: true,
    },
  },
};

export default config;
