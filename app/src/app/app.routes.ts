import { Routes } from '@angular/router';
import { inject } from '@angular/core';
import { SEO_ROUTES } from '@giftme/shared';
import { GuardService } from './services/auth-service/guard/guard.service';
import { LandingPageComponent } from './components/pages/landing-page/landing-page.component';
import { HomeComponent } from './components/pages/home/home.component';
import { MyListsComponent } from './components/pages/my-lists/my-lists.component';
import { ListPageComponent } from './components/pages/list-page/list-page.component';
import { ClaimedItemsComponent } from './components/pages/claimed-items/claimed-items.component';
import { RecentListsComponent } from './components/pages/recent-lists/recent-lists.component';
import { ContactComponent } from './components/pages/contact/contact.component';
import { ResetPasswordComponent } from './components/pages/reset-password/reset-password.component';

const requireLogin = () => inject(GuardService).canActivate();

export const routes: Routes = [
  { path: '', component: LandingPageComponent, title: SEO_ROUTES.landing.title },
  { path: 'home', component: HomeComponent, canActivate: [requireLogin], title: SEO_ROUTES.home.title },
  // open to logged-out visitors: creating a list there prompts them to sign up first
  { path: 'wishlists', component: MyListsComponent, title: SEO_ROUTES.wishlists.title },
  // the owner's own list (editable), and the public view through a share link
  { path: 'wishlists/:id', component: ListPageComponent, canActivate: [requireLogin], title: SEO_ROUTES.myList.title },
  { path: 'l/:token', component: ListPageComponent, title: SEO_ROUTES.sharedList.title },
  { path: 'items/claimed', component: ClaimedItemsComponent, canActivate: [requireLogin], title: SEO_ROUTES.claimedItems.title },
  { path: 'engagement/wishlists', component: RecentListsComponent, canActivate: [requireLogin], title: SEO_ROUTES.recentLists.title },
  { path: 'contact', component: ContactComponent, title: SEO_ROUTES.contact.title },
  { path: 'reset-password/:token', component: ResetPasswordComponent, title: SEO_ROUTES.resetPassword.title },
  { path: '**', redirectTo: '' },
];
