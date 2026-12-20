import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NotifierService } from 'angular-notifier';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import type { AdminUser } from '@giftme/shared';
import { AdminService } from 'src/app/services/admin/admin.service';
import { AuthService } from 'src/app/services/auth-service/auth.service';
import { apiErrorMessage } from 'src/app/utils/api-error';
import { LoadingSpinnerComponent } from '../../../app/loading-spinner/loading-spinner.component';

@Component({
  selector: 'app-admin-users',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [DatePipe, DecimalPipe, FormsModule, LoadingSpinnerComponent],
  templateUrl: './admin-users.component.html',
  styleUrls: ['./admin-users.component.css'],
})
export class AdminUsersComponent implements OnInit, OnDestroy {
  private admin = inject(AdminService);
  private notifier = inject(NotifierService);
  readonly myId = inject(AuthService).getUserID();

  readonly columns = [
    { key: 'name', label: 'Name' },
    { key: 'email', label: 'Email' },
    { key: 'dateCreated', label: 'Joined' },
    { key: 'lastOnline', label: 'Last online' },
  ];
  readonly pageSize = 25;

  users: AdminUser[] = [];
  total = 0;
  page = 1;
  search = '';
  sort = 'dateCreated';
  dir: 'asc' | 'desc' = 'desc';
  loading = true;
  busyId: string | null = null;

  private search$ = new Subject<string>();
  private searchSub = this.search$.pipe(debounceTime(300), distinctUntilChanged()).subscribe(() => { this.page = 1; this.load(); });

  get pages() { return Math.max(1, Math.ceil(this.total / this.pageSize)); }

  ngOnInit() { this.load(); }
  ngOnDestroy() { this.searchSub.unsubscribe(); }

  onSearch(value: string) { this.search$.next(value.trim()); }

  sortBy(key: string) {
    if (this.sort === key) this.dir = this.dir === 'asc' ? 'desc' : 'asc';
    else { this.sort = key; this.dir = key === 'name' || key === 'email' ? 'asc' : 'desc'; }
    this.page = 1;
    this.load();
  }

  ariaSort(key: string) { return this.sort === key ? (this.dir === 'asc' ? 'ascending' : 'descending') : 'none'; }

  goTo(page: number) {
    this.page = Math.min(Math.max(1, page), this.pages);
    this.load();
  }

  load() {
    this.loading = true;
    this.admin.users({ page: this.page, pageSize: this.pageSize, search: this.search.trim(), sort: this.sort, dir: this.dir }).subscribe({
      next: result => { this.users = result.items; this.total = result.total; this.loading = false; },
      error: error => { this.loading = false; this.notifier.notify('error', apiErrorMessage(error)); },
    });
  }

  change(user: AdminUser, changes: { isAdmin?: boolean; disabled?: boolean }) {
    this.busyId = user._id;
    this.admin.updateUser(user._id, changes).subscribe({
      next: updated => {
        Object.assign(user, updated);
        this.busyId = null;
      },
      error: error => { this.busyId = null; this.notifier.notify('error', apiErrorMessage(error)); },
    });
  }

  toggleAdmin(user: AdminUser) {
    const next = !user.isAdmin;
    if (confirm(`${next ? 'Make' : 'Remove admin from'} ${user.name}${next ? ' an admin' : ''}?`)) this.change(user, { isAdmin: next });
  }

  toggleDisabled(user: AdminUser) {
    const next = !user.disabled;
    if (!next || confirm(`Disable ${user.name}? They won't be able to log in.`)) this.change(user, { disabled: next });
  }
}
