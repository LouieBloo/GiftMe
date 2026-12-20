import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { map } from 'rxjs/operators';
import { GuardService } from '../auth-service/guard/guard.service';
import { AdminService } from './admin.service';

/** Requires login, then an admin account (checked on the server). Everyone else is sent home. */
export const requireAdmin = () => {
  if (!inject(GuardService).canActivate()) return false;
  const router = inject(Router);
  return inject(AdminService).isAdmin().pipe(map(ok => ok || router.parseUrl('/home')));
};
