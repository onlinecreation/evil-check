<template>
  <ion-app>
    <ion-router-outlet />
  </ion-app>
</template>

<script setup lang="ts">
import { IonApp, IonRouterOutlet } from '@ionic/vue';
</script>

<style>
@font-face {
  font-family: 'RubikGlitch';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src:
    url(@/assets/RubikGlitch-Regular.woff2) format('woff2'),
    url(@/assets/RubikGlitch-Regular.woff) format('woff'),
    url(@/assets/RubikGlitch-Regular.ttf) format('truetype');
}

/*
 * While the native camera preview runs it is rendered *behind* the WebView, so
 * every layer between the barcode and the user has to become see-through.
 */
body.scanner-active,
body.scanner-active ion-app,
body.scanner-active ion-router-outlet,
body.scanner-active ion-page,
body.scanner-active ion-content {
  --background: transparent !important;
  --ion-background-color: transparent !important;
  background: transparent !important;
}
</style>
