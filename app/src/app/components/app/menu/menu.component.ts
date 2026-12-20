import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { AsyncPipe } from '@angular/common';
import { AdminService } from 'src/app/services/admin/admin.service';
import { AuthService } from 'src/app/services/auth-service/auth.service';

@Component({
  selector: 'app-menu',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [AsyncPipe, RouterLink, MatListModule, MatIconModule],
  templateUrl: './menu.component.html',
  styleUrls: ['./menu.component.css'],
})
export class MenuComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  private admin = inject(AdminService);
  get isAdmin$() { return this.admin.isAdmin(); }

  logout() {
    this.auth.logout();
    this.router.navigateByUrl('/');
  }
}
