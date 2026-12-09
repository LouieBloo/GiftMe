import { Routes } from '@angular/router';
import { inject } from '@angular/core';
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
  { path: '', component: LandingPageComponent },
  { path: 'home', component: HomeComponent, canActivate: [requireLogin] },
  { path: 'wishlists', component: MyListsComponent },
  { path: 'wishlists/owner/:id', component: MyListsComponent },
  { path: 'wishlists/:id', component: ListPageComponent },
  { path: 'items/claimed', component: ClaimedItemsComponent, canActivate: [requireLogin] },
  { path: 'engagement/wishlists', component: RecentListsComponent, canActivate: [requireLogin] },
  { path: 'contact', component: ContactComponent },
  { path: 'reset-password/:token', component: ResetPasswordComponent },
  { path: '**', redirectTo: '' },
];
