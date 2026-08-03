<template>
  <div class="status" role="status">
    <img v-if="image" class="status__image" :src="image" alt="" />
    <ion-icon v-else-if="icon" class="status__icon" :icon="icon" aria-hidden="true" />

    <h2 class="status__title">{{ title }}</h2>
    <p v-if="body" class="status__body">{{ body }}</p>

    <div class="status__actions">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { IonIcon } from '@ionic/vue';

defineProps<{
  title: string;
  body?: string;
  /** Path to an illustration; takes precedence over `icon`. */
  image?: string;
  icon?: string;
}>();
</script>

<style scoped>
.status {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 8px;
  padding: 40px 24px;
  min-height: 60vh;
}

.status__image {
  width: 96px;
  height: 96px;
  object-fit: contain;
  margin-bottom: 4px;
}

.status__icon {
  font-size: 56px;
  color: var(--ion-color-medium);
  margin-bottom: 4px;
}

.status__title {
  margin: 0;
  font-family: 'RubikGlitch', var(--ion-font-family), sans-serif;
  font-size: 1.5rem;
  line-height: 1.2;
}

.status__body {
  margin: 0;
  max-width: 34ch;
  color: var(--ion-color-medium);
  line-height: 1.5;
}

.status__actions {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  margin-top: 16px;
  width: min(100%, 320px);
}

.status__actions:empty {
  display: none;
}
</style>
