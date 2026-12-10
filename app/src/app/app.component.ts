import { ApplicationRef, ChangeDetectionStrategy, Component, DestroyRef, createComponent, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { NotifierContainerComponent } from 'angular-notifier';
import { MenuComponent } from './components/app/menu/menu.component';
import { ProfileDisplayComponent } from './components/users/profile-display/profile-display.component';
import { SeoService } from './services/seo/seo.service';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterOutlet, MatSidenavModule, MenuComponent, ProfileDisplayComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
})
export class AppComponent {
  constructor() {
    inject(SeoService).init();

    // The container is created from the root injector rather than imported through NotifierModule: importing the
    // module into a standalone component gives it private copies of the notifier services, so it would never see
    // the toasts the rest of the app sends.
    const appRef = inject(ApplicationRef);
    const container = createComponent(NotifierContainerComponent, { environmentInjector: appRef.injector });
    appRef.attachView(container.hostView);
    document.body.appendChild(container.location.nativeElement);
    inject(DestroyRef).onDestroy(() => container.destroy());
  }
}
