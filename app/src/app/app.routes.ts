import { Routes } from '@angular/router';
import { inject } from '@angular/core';
import { SEO_ROUTES } from '@giftme/shared';
import { requireAdmin } from './services/admin/admin.guard';
import { GuardService } from './services/auth-service/guard/guard.service';
import { LandingPageComponent } from './components/pages/landing-page/landing-page.component';

const requireLogin = () => inject(GuardService).canActivate();

export const routes: Routes = [
  { path: '', component: LandingPageComponent, title: SEO_ROUTES.landing.title },
  { path: 'home', loadComponent: () => import('./components/pages/home/home.component').then((m) => m.HomeComponent), canActivate: [requireLogin], title: SEO_ROUTES.home.title },
  // open to logged-out visitors: creating a list there prompts them to sign up first
  { path: 'wishlists', loadComponent: () => import('./components/pages/my-lists/my-lists.component').then((m) => m.MyListsComponent), title: SEO_ROUTES.wishlists.title },
  // the owner's own list (editable), and the public view through a share link
  { path: 'wishlists/:id', loadComponent: () => import('./components/pages/list-page/list-page.component').then((m) => m.ListPageComponent), canActivate: [requireLogin], title: SEO_ROUTES.myList.title },
  { path: 'l/:token', loadComponent: () => import('./components/pages/list-page/list-page.component').then((m) => m.ListPageComponent), title: SEO_ROUTES.sharedList.title },
  { path: 'items/claimed', loadComponent: () => import('./components/pages/claimed-items/claimed-items.component').then((m) => m.ClaimedItemsComponent), canActivate: [requireLogin], title: SEO_ROUTES.claimedItems.title },
  { path: 'engagement/wishlists', loadComponent: () => import('./components/pages/recent-lists/recent-lists.component').then((m) => m.RecentListsComponent), canActivate: [requireLogin], title: SEO_ROUTES.recentLists.title },
  { path: 'contact', loadComponent: () => import('./components/pages/contact/contact.component').then((m) => m.ContactComponent), title: SEO_ROUTES.contact.title },
  { path: 'reset-password/:token', loadComponent: () => import('./components/pages/reset-password/reset-password.component').then((m) => m.ResetPasswordComponent), title: SEO_ROUTES.resetPassword.title },
  {
    path: 'admin',
    loadComponent: () => import('./components/pages/admin/layout/admin-layout.component').then((m) => m.AdminLayoutComponent),
    canActivate: [requireAdmin],
    title: 'Admin',
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./components/pages/admin/dashboard/admin-dashboard.component').then((m) => m.AdminDashboardComponent), title: 'Admin dashboard' },
      { path: 'users', loadComponent: () => import('./components/pages/admin/users/admin-users.component').then((m) => m.AdminUsersComponent), title: 'Admin users' },
      { path: 'logs', loadComponent: () => import('./components/pages/admin/logs/admin-logs.component').then((m) => m.AdminLogsComponent), title: 'Admin logs' },
    ],
  },
  { path: '**', redirectTo: '' },
];
