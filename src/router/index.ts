import { createRouter, createWebHistory } from '@ionic/vue-router';
import type { RouteRecordRaw } from 'vue-router';
import HomePage from '@/views/HomePage.vue';

const routes: Array<RouteRecordRaw> = [
  {
    path: '/',
    name: 'home',
    component: HomePage,
  },
  {
    path: '/scan',
    name: 'scan',
    component: () => import('@/views/ScanPage.vue'),
  },
  {
    path: '/product/:barcode',
    name: 'product',
    component: () => import('@/views/ProductPage.vue'),
  },
  // Older builds linked to /tabs/consult/:id; keep those deep links working.
  { path: '/tabs/consult/:barcode', redirect: (to) => `/product/${to.params.barcode}` },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

export default router;
