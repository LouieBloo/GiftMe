import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe, JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NotifierService } from 'angular-notifier';
import type { AdminLogEntry } from '@giftme/shared';
import { AdminService } from 'src/app/services/admin/admin.service';
import { apiErrorMessage } from 'src/app/utils/api-error';
import { LoadingSpinnerComponent } from '../../../app/loading-spinner/loading-spinner.component';

@Component({
  selector: 'app-admin-logs',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [DatePipe, DecimalPipe, JsonPipe, FormsModule, LoadingSpinnerComponent],
  templateUrl: './admin-logs.component.html',
  styleUrls: ['./admin-logs.component.css'],
})
export class AdminLogsComponent implements OnInit {
  private admin = inject(AdminService);
  private notifier = inject(NotifierService);

  readonly pageSize = 25;
  readonly purgeOptions = [
    { days: 7, label: 'older than 7 days' },
    { days: 1, label: 'older than 1 day' },
    { days: 0, label: 'all entries' },
  ];

  logs: AdminLogEntry[] = [];
  sources: string[] = [];
  total = 0;
  page = 1;
  level = '';
  source = '';
  search = '';
  /** yyyy-MM-dd from the date inputs (local days). */
  from = '';
  to = '';
  loading = true;
  expandedId: string | null = null;
  purgeDays = 7;

  get pages() { return Math.max(1, Math.ceil(this.total / this.pageSize)); }

  ngOnInit() { this.load(); }

  applyFilters() { this.page = 1; this.load(); }

  clearFilters() {
    this.level = this.source = this.search = this.from = this.to = '';
    this.applyFilters();
  }

  goTo(page: number) {
    this.page = Math.min(Math.max(1, page), this.pages);
    this.load();
  }

  toggle(log: AdminLogEntry) { this.expandedId = this.expandedId === log._id ? null : log._id; }

  load() {
    this.loading = true;
    this.expandedId = null;
    this.admin.logs({
      page: this.page,
      pageSize: this.pageSize,
      level: this.level,
      source: this.source,
      search: this.search.trim(),
      // local-day bounds so "to" includes the whole chosen day
      from: this.from ? new Date(`${this.from}T00:00:00`).toISOString() : '',
      to: this.to ? new Date(`${this.to}T23:59:59.999`).toISOString() : '',
    }).subscribe({
      next: result => { this.logs = result.items; this.total = result.total; this.sources = result.sources; this.loading = false; },
      error: error => { this.loading = false; this.notifier.notify('error', apiErrorMessage(error)); },
    });
  }

  purge() {
    const option = this.purgeOptions.find(o => o.days === +this.purgeDays);
    if (!option || !confirm(`Permanently delete log entries ${option.label}?`)) return;
    this.admin.deleteLogs(option.days).subscribe({
      next: ({ deleted }) => { this.notifier.notify('success', `Deleted ${deleted} log entries`); this.page = 1; this.load(); },
      error: error => this.notifier.notify('error', apiErrorMessage(error)),
    });
  }
}
