import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { NotifierModule } from 'angular-notifier';
import { importProvidersFrom } from '@angular/core';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection(),
    provideRouter(routes),
    provideHttpClient(withXhr()),
    importProvidersFrom(
      NotifierModule.withConfig({ position: { vertical: { position: 'bottom' } }, behaviour: { autoHide: 2000 } }),
    ),
  ],
};
