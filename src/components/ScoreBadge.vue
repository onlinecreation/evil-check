<template>
  <figure class="score">
    <img :src="source" :alt="alt" loading="lazy" />
    <figcaption>{{ caption }}</figcaption>
  </figure>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Grade } from '@/services/analysis';

import ecoA from '@/assets/ecoscore-a.svg';
import ecoB from '@/assets/ecoscore-b.svg';
import ecoC from '@/assets/ecoscore-c.svg';
import ecoD from '@/assets/ecoscore-d.svg';
import ecoE from '@/assets/ecoscore-e.svg';
import ecoUnknown from '@/assets/ecoscore-unknown.svg';
import nutriA from '@/assets/nutriscore-a.svg';
import nutriB from '@/assets/nutriscore-b.svg';
import nutriC from '@/assets/nutriscore-c.svg';
import nutriD from '@/assets/nutriscore-d.svg';
import nutriE from '@/assets/nutriscore-e.svg';
import nutriUnknown from '@/assets/nutriscore-unknown.svg';

const props = defineProps<{ kind: 'nutriscore' | 'ecoscore'; grade: Grade | null }>();

const { t } = useI18n();

const IMAGES = {
  nutriscore: { a: nutriA, b: nutriB, c: nutriC, d: nutriD, e: nutriE, unknown: nutriUnknown },
  ecoscore: { a: ecoA, b: ecoB, c: ecoC, d: ecoD, e: ecoE, unknown: ecoUnknown },
} as const;

const source = computed(() => IMAGES[props.kind][props.grade ?? 'unknown']);

const caption = computed(() => t(`product.${props.kind}`));

const alt = computed(() =>
  props.grade ? `${caption.value} ${props.grade.toUpperCase()}` : `${caption.value} — ${t('product.scoreUnknown')}`,
);
</script>

<style scoped>
.score {
  margin: 0;
  text-align: center;
}

.score img {
  height: 52px;
  width: auto;
  max-width: 100%;
}

.score figcaption {
  margin-top: 6px;
  font-size: 0.75rem;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--ion-color-medium);
}
</style>
