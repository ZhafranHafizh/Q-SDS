import { createRouter, createWebHistory } from 'vue-router';
import HomeView from '../views/HomeView.vue';
import LineDetailView from '../views/LineDetailView.vue';
import ScannerView from '../views/ScannerView.vue';
import AdminView from '../views/AdminView.vue';

const routes = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: { title: 'Lini Produksi' }
  },
  {
    path: '/line/:slug',
    name: 'line-detail',
    component: LineDetailView,
    meta: { title: 'Detail Lini Produksi' }
  },
  {
    path: '/scanner',
    name: 'scanner',
    component: ScannerView,
    meta: { title: 'Scan QR Code' }
  },
  {
    path: '/admin',
    name: 'admin',
    component: AdminView,
    meta: { title: 'Panel Admin' }
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition;
    }
    return { top: 0 };
  }
});

router.afterEach((to) => {
  if (to.meta && to.meta.title) {
    document.title = `${to.meta.title} | MSDSIS`;
  }
});

export default router;
