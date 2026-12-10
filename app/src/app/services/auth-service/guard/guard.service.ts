import { Injectable, inject } from '@angular/core';
import { AuthService } from '../auth.service';
import { Router } from '@angular/router';
import { EventService } from '../../event/event.service';

@Injectable({
  providedIn: 'root'
})
export class GuardService {
  private auth = inject(AuthService);
  private router = inject(Router);
  private eventService = inject(EventService);

  canActivate() {
    if (!this.auth.isLoggedIn()) {
      this.router.navigateByUrl('/');
      // Without this, a logged-out click on a protected link appears to do nothing
      this.eventService.loginModalEvent.next({ showRegister: false, callback: null });
      return false;
    }

    return true;
  }
}
