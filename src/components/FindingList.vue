<template>
  <section v-if="findings.length" class="findings">
    <h2 class="findings__title">{{ title }}</h2>
    <ul class="findings__list">
      <li v-for="finding in findings" :key="finding.id" class="finding" :class="`finding--${tone}`">
        <ion-icon aria-hidden="true" :icon="tone === 'sin' ? closeCircle : checkmarkCircle" />
        <span>{{ t(`findings.${finding.id}`) }}</span>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { IonIcon } from '@ionic/vue';
import { checkmarkCircle, closeCircle } from 'ionicons/icons';
import { useI18n } from 'vue-i18n';
import type { Finding } from '@/services/analysis';

defineProps<{ findings: Finding[]; tone: 'sin' | 'blessing'; title: string }>();

const { t } = useI18n();
</script>

<style scoped>
.findings {
  margin-top: 20px;
}

.findings__title {
  margin: 0 0 10px;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ion-color-medium);
}

.findings__list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.finding {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 999px;
  font-size: 0.85rem;
  line-height: 1.2;
  border: 1px solid transparent;
}

.finding ion-icon {
  font-size: 1rem;
  flex: 0 0 auto;
}

.finding--sin {
  color: var(--ion-color-danger);
  background: var(--ec-danger-soft);
  border-color: var(--ec-danger-border);
}

.finding--blessing {
  color: var(--ion-color-success-shade);
  background: var(--ec-success-soft);
  border-color: var(--ec-success-border);
}
</style>
