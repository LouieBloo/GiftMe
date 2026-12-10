import { Injectable, inject } from '@angular/core';
import { AuthService } from '../auth-service/auth.service';

const CACHE_TTL_MS = 60000;

@Injectable({
  providedIn: 'root'
})
export class IconsService {
  private auth = inject(AuthService);

  lastSyncDate: Date;
  savedIcons: any;
  allIcons: string[] | null = null;
  waitingForCache: boolean = false;
  callbacks: any[] = [];

  public get(callback: (icons: string[]) => void) {
    if (this.waitingForCache) {
      this.callbacks.push(callback);
      return;
    }
    if (this.lastSyncDate && Date.now() - this.lastSyncDate.getTime() < CACHE_TTL_MS) {
      callback(this.savedIcons);
      return;
    }

    this.waitingForCache = true;
    this.callbacks.push(callback);
    this.auth.request('get', '/wishlist/item/icons').subscribe({
      next: result => {
        this.lastSyncDate = new Date();
        this.savedIcons = result;
        this.flushCallbacks();
      },
      // Without this the service stays "waiting" forever and the icon picker never loads.
      error: () => {
        this.savedIcons = [];
        this.flushCallbacks();
      }
    });
  }

  /** Every available icon (large list), fetched once on demand. */
  public getAll(callback: (icons: string[]) => void) {
    if (this.allIcons) {
      callback(this.allIcons);
      return;
    }
    this.auth.request('get', '/wishlist/item/icons/all').subscribe({
      next: result => {
        this.allIcons = result as string[];
        callback(this.allIcons);
      },
      error: () => callback([])
    });
  }

  private flushCallbacks() {
    const pending = this.callbacks;
    this.waitingForCache = false;
    this.callbacks = [];
    pending.forEach(callback => callback(this.savedIcons));
  }
}
