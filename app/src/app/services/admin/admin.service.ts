import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map, shareReplay } from 'rxjs/operators';
import type { AdminLogEntry, AdminPage, AdminStats, AdminUser } from '@giftme/shared';
import { AuthService } from '../auth-service/auth.service';

export interface UserQuery { page: number; pageSize: number; search?: string; sort?: string; dir?: 'asc' | 'desc' }
export interface LogQuery { page: number; pageSize: number; level?: string; source?: string; search?: string; from?: string; to?: string }

/** Drops empty values so they aren't sent as `?search=`. */
const clean = (params: object) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));

@Injectable({ providedIn: 'root' })
export class AdminService {
  private auth = inject(AuthService);
  private check$?: Observable<boolean>;
  private checkedFor?: string | null;

  /** Whether the logged-in user is an admin. Asked of the server (the token doesn't carry it) and cached per user. */
  isAdmin(): Observable<boolean> {
    const userId = this.auth.getUserID();
    if (!userId) return of(false);
    if (!this.check$ || this.checkedFor !== userId) {
      this.checkedFor = userId;
      this.check$ = this.auth.request('get', '/admin/check').pipe(
        map(() => true),
        catchError(() => of(false)),
        shareReplay(1)
      );
    }
    return this.check$;
  }

  stats(days = 30): Observable<AdminStats> {
    return this.auth.request('get', '/admin/stats', { days });
  }

  users(query: UserQuery): Observable<AdminPage<AdminUser>> {
    return this.auth.request('get', '/admin/users', clean(query));
  }

  updateUser(id: string, changes: { isAdmin?: boolean; disabled?: boolean }): Observable<AdminUser> {
    return this.auth.request('patch', `/admin/users/${id}`, changes);
  }

  logs(query: LogQuery): Observable<AdminPage<AdminLogEntry> & { sources: string[] }> {
    return this.auth.request('get', '/admin/logs', clean(query));
  }

  deleteLogs(olderThanDays: number): Observable<{ deleted: number }> {
    return this.auth.request('delete', `/admin/logs?olderThanDays=${olderThanDays}`);
  }
}
