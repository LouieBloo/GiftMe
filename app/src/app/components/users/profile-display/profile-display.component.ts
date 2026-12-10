import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, ViewChild, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { MatSidenav } from '@angular/material/sidenav';
import { AuthService } from 'src/app/services/auth-service/auth.service';
import { EventService } from 'src/app/services/event/event.service';
import { LoginSignupModalComponent } from '../../modals/login-signup-modal/login-signup-modal.component';
import { WelcomeModalComponent } from '../../modals/welcome-modal/welcome-modal.component';

const VIEWED_APP_STORAGE_KEY = 'hasViewedApp';

@Component({
  selector: 'app-profile-display',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [LoginSignupModalComponent, WelcomeModalComponent],
  templateUrl: './profile-display.component.html',
  styleUrls: ['./profile-display.component.css'],
})
export class ProfileDisplayComponent implements OnInit {
  auth = inject(AuthService);
  router = inject(Router);
  private eventService = inject(EventService);
  private modalService = inject(NgbModal);
  private destroyRef = inject(DestroyRef);

  /** First time visitors are nudged to register rather than log in. */
  firstTimeLoad = !localStorage.getItem(VIEWED_APP_STORAGE_KEY);
  /** Runs once after the next login/register, e.g. to finish claiming an item. */
  private afterLogin: (() => void) | null = null;

  @ViewChild('appLoginComponent', { static: true }) appLoginComponent: LoginSignupModalComponent;
  @ViewChild('welcomeModalComponent', { static: true }) welcomeModalComponent: WelcomeModalComponent;

  @Input() sidenav: MatSidenav;

  ngOnInit() {
    localStorage.setItem(VIEWED_APP_STORAGE_KEY, 'true');

    this.auth.userDetailsSubject.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const callback = this.afterLogin;
      this.afterLogin = null;
      callback?.();
    });

    // Lets any component open the login or register modal.
    this.eventService.loginModalEvent.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(event => {
      this.modalService.dismissAll();
      this.afterLogin = event.callback;
      this.openMenuOrAuth(event.showRegister);
    });

    this.eventService.welcomeModalEvent.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.welcomeModalComponent.open();
    });
  }

  openMenuOrAuth(showRegister: boolean) {
    if (this.auth.isLoggedIn()) {
      this.sidenav.toggle();
    } else {
      this.appLoginComponent.open(showRegister ? 'registerTab' : 'loginTab');
    }
  }
}
