import { createRouter, createWebHistory } from 'vue-router';
import LandingView from '../views/LandingView.vue';
import HomeView from '../views/HomeView.vue';
import LineDetailView from '../views/LineDetailView.vue';
import ScannerView from '../views/ScannerView.vue';
import AdminView from '../views/AdminView.vue';
import LoginView from '../views/LoginView.vue';
import ChemicalSearchView from '../views/ChemicalSearchView.vue';
import NotificationsView from '../views/NotificationsView.vue';
import ChemicalDetailView from '../views/ChemicalDetailView.vue';
import { isAdmin, initAuth } from '../lib/auth';

const routes = [
  {
    path: '/',
    name: 'landing',
    component: LandingView,
    meta: { title: 'Sistem Informasi ADIS Q-SDS' }
  },
  {
    path: '/search',
    name: 'chemical-search',
    component: ChemicalSearchView,
    meta: { title: 'Pencarian Bahan Kimia' }
  },
  {
    path: '/chemical/:id',
    name: 'chemical-detail',
    component: ChemicalDetailView,
    meta: { title: 'Detail Bahan Kimia' }
  },
  {
    path: '/notifications',
    name: 'notifications',
    component: NotificationsView,
    meta: { title: 'Notifikasi Sistem' }
  },
  {
    path: '/dashboard',
    alias: ['/lines', '/app'],
    name: 'dashboard',
    component: HomeView,
    meta: { title: 'Dashboard Bagian Produksi' }
  },
  {
    path: '/line/:slug',
    name: 'line-detail',
    component: LineDetailView,
    meta: { title: 'Detail Bagian Produksi' }
  },
  {
    path: '/scanner',
    name: 'scanner',
    component: ScannerView,
    meta: { title: 'Scan QR Code' }
  },
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { title: 'Login Administrator' }
  },
  {
    path: '/admin',
    name: 'admin',
    component: AdminView,
    meta: { title: 'Panel Admin', requiresAdmin: true }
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

// Navigation guard untuk proteksi halaman admin
router.beforeEach((to, from, next) => {
  if (to.meta.requiresAdmin) {
    if (!isAdmin.value) {
      return next({
        path: '/login',
        query: { redirect: to.fullPath }
      });
    }
  }

  // Jika sudah login dan mencoba ke /login, arahkan ke /admin
  if (to.name === 'login' && isAdmin.value) {
    return next({ path: '/admin' });
  }

  next();
});

router.afterEach((to) => {
  if (to.meta && to.meta.title) {
    document.title = `${to.meta.title} | ADIS Q-SDS`;
  }
});

export default router;
