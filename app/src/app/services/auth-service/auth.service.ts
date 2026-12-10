import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { map } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import { UserDetails, TokenResponse, RegisterDetails, LoginModel } from '../../models/auth';
import { EventService } from '../event/event.service';

type HttpMethod = 'post' | 'get' | 'patch' | 'delete' | 'put';

const TOKEN_KEY = 'jwtToken';
const USER_ID_KEY = '_id';
const GUEST_TOKEN_KEY = 'guestToken';
/** How often a long-lived session re-validates its token (7.5 days). */
const STALE_CHECK_INTERVAL_MS = 1000 * 60 * 60 * 24 * 7.5;

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private eventService = inject(EventService);

  private token: string;
  private _id: string;
  /** Decoded payload for `decodedToken`, so templates calling isLoggedIn() don't re-parse the JWT every change detection. */
  private decodedToken: string;
  private decodedPayload: UserDetails = null;
  private checkStaleTokenTimer: any;

  public userDetailsSubject: BehaviorSubject<UserDetails> = new BehaviorSubject(this.getUserDetails());

  constructor() {
    this.resetStaleTimer();
  }

  private resetStaleTimer() {
    clearTimeout(this.checkStaleTokenTimer);
    this.checkStaleTokenTimer = setTimeout(this.checkIfTokenIsStale, STALE_CHECK_INTERVAL_MS);
  }

  private checkIfTokenIsStale = () => {
    this.request('get', '/users/tokenCheck').subscribe({
      next: () => this.resetStaleTimer(),
      error: () => {
        if (this.getToken()) {
          this.eventService.loginModalEvent.next({ showRegister: false, callback: null });
        }
        this.resetStaleTimer();
      }
    });
  }

  private saveToken(token: string, _id: string): void {
    localStorage.setItem(TOKEN_KEY, token);
    this.token = token;

    localStorage.setItem(USER_ID_KEY, _id);
    this._id = _id;
    this.userDetailsSubject.next(this.getUserDetails());
  }

  private getToken(): string {
    if (!this.token) {
      this.token = localStorage.getItem(TOKEN_KEY);
    }
    return this.token;
  }

  public getUserID(): string {
    if (!this._id) {
      this._id = localStorage.getItem(USER_ID_KEY);
    }
    return this._id && this.isLoggedIn() ? this._id : null;
  }

  /** The random token that lets this browser manage gift claims it made without an account (null until one is made). */
  public getGuestToken(): string | null {
    return localStorage.getItem(GUEST_TOKEN_KEY);
  }

  /** Returns this browser's guest token, creating it the first time a guest claims something. */
  public ensureGuestToken(): string {
    let token = this.getGuestToken();
    if (!token) {
      const bytes = crypto.getRandomValues(new Uint8Array(24));
      token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      localStorage.setItem(GUEST_TOKEN_KEY, token);
    }
    return token;
  }

  public logout(): void {
    this.token = '';
    this._id = null;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_ID_KEY);
    this.userDetailsSubject.next(this.getUserDetails());
  }

  public getUserDetails(): UserDetails {
    const token = this.getToken();
    if (!token) { return null; }
    if (token !== this.decodedToken) {
      this.decodedToken = token;
      this.decodedPayload = this.decodePayload(token);
    }
    return this.decodedPayload;
  }

  private decodePayload(token: string): UserDetails {
    try {
      return JSON.parse(window.atob(token.split('.')[1]));
    } catch {
      // A corrupt token in storage should behave as "logged out", not crash the app.
      return null;
    }
  }

  public isLoggedIn(): boolean {
    const user = this.getUserDetails();
    return !!user && user.exp > Date.now() / 1000;
  }

  public request(method: HttpMethod, url: string, params?: any): Observable<any> {
    let headers = new HttpHeaders()
      .set('Content-Type', 'application/json')
      .set('Authorization', `Bearer ${this.getToken()}`);
    const guestToken = this.getGuestToken();
    if (guestToken) headers = headers.set('X-Guest-Token', guestToken);

    // GET sends params as a query string, writes send a JSON body, DELETE sends neither.
    const options = method === 'get' ? { headers, params }
      : method === 'delete' ? { headers }
      : { headers, body: params };

    return this.http.request(method.toUpperCase(), environment.apiUrl + url, options).pipe(
      map((data: TokenResponse) => {
        if (data?.token) {
          this.saveToken(data.token, data._id);
        }
        return data;
      })
    );
  }

  public login(user: LoginModel): Observable<any> {
    return this.request('post', '/users/login', user);
  }

  public register(registerDetails: RegisterDetails): Observable<any> {
    return this.request('post', '/users/register', registerDetails);
  }
}
