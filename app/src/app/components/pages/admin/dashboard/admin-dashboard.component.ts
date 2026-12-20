import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import type { AdminDayCount, AdminStats } from '@giftme/shared';
import { AdminService } from 'src/app/services/admin/admin.service';
import { LoadingSpinnerComponent } from '../../../app/loading-spinner/loading-spinner.component';

interface Tile { label: string; value: number; warn?: boolean }

@Component({
  selector: 'app-admin-dashboard',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [DecimalPipe, LoadingSpinnerComponent],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.css'],
})
export class AdminDashboardComponent implements OnInit {
  private admin = inject(AdminService);

  stats: AdminStats | null = null;
  tiles: Tile[] = [];
  loading = true;
  failed = false;

  ngOnInit() {
    this.admin.stats().subscribe({
      next: stats => {
        this.stats = stats;
        const { totals, active, errors } = stats;
        this.tiles = [
          { label: 'Users', value: totals.users },
          { label: 'Active (7 days)', value: active.last7Days },
          { label: 'Active (30 days)', value: active.last30Days },
          { label: 'Lists', value: totals.lists },
          { label: 'Shared via link', value: totals.sharedLists },
          { label: 'Gift items', value: totals.items },
          { label: 'Claimed', value: totals.claimed },
          { label: 'Purchased', value: totals.purchased },
          { label: 'Errors (24h)', value: errors.last24Hours, warn: errors.last24Hours > 0 },
          { label: 'Errors (7 days)', value: errors.last7Days, warn: errors.last7Days > 0 },
          { label: 'Warnings (7 days)', value: errors.warningsLast7Days },
          { label: 'Disabled users', value: totals.disabled },
        ];
        this.loading = false;
      },
      error: () => { this.failed = true; this.loading = false; },
    });
  }

  /** Bar height as a percentage of the busiest day in either series, so the two charts share a scale. */
  height(day: AdminDayCount): number {
    if (!this.stats) return 0;
    const max = Math.max(1, ...this.stats.growth.users.map(d => d.count), ...this.stats.growth.lists.map(d => d.count));
    return day.count ? Math.max(4, (day.count / max) * 100) : 0;
  }

  total(days: AdminDayCount[]): number {
    return days.reduce((sum, d) => sum + d.count, 0);
  }
}
