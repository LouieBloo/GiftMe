import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-admin-layout',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="container mt-3">
      <h1 class="text-center primaryFontColor">Admin</h1>
      <ul class="nav nav-pills justify-content-center my-3" aria-label="Admin sections">
        <li class="nav-item"><a class="nav-link" routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Dashboard</a></li>
        <li class="nav-item"><a class="nav-link" routerLink="/admin/users" routerLinkActive="active">Users</a></li>
        <li class="nav-item"><a class="nav-link" routerLink="/admin/logs" routerLinkActive="active">Logs</a></li>
      </ul>
      <router-outlet />
    </div>
  `,
})
export class AdminLayoutComponent {}
