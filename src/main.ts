import { createApp } from 'vue';
import { IonicVue } from '@ionic/vue';
import { Device } from '@capacitor/device';

import App from './App.vue';
import router from './router';
import i18n, { resolveLocale, setLocale } from './i18n';

/* Core CSS required for Ionic components to work properly */
import '@ionic/vue/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/vue/css/normalize.css';
import '@ionic/vue/css/structure.css';
import '@ionic/vue/css/typography.css';

/* Optional CSS utils */
import '@ionic/vue/css/padding.css';
import '@ionic/vue/css/float-elements.css';
import '@ionic/vue/css/text-alignment.css';
import '@ionic/vue/css/text-transformation.css';
import '@ionic/vue/css/flex-utils.css';
import '@ionic/vue/css/display.css';

/* Ionic 8 dark mode: opt in explicitly and follow the system setting */
import '@ionic/vue/css/palettes/dark.system.css';

/* Theme variables */
import './theme/variables.css';

const app = createApp(App).use(IonicVue).use(router).use(i18n);

/**
 * Pick the UI language from the device. `getLanguageTag` gives us a full BCP-47
 * tag (`fr-CA`), which `resolveLocale` narrows to a catalogue we actually ship;
 * a failure here must never stop the app from mounting.
 */
async function applyDeviceLocale(): Promise<void> {
  try {
    const { value } = await Device.getLanguageTag();
    setLocale(resolveLocale(value));
  } catch {
    setLocale(resolveLocale(typeof navigator !== 'undefined' ? navigator.language : null));
  }
}

void applyDeviceLocale();

router.isReady().then(() => {
  app.mount('#app');
});
