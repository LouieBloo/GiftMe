import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';
import { EventService } from '../event/event.service';
import { environment } from '../../../environments/environment';

function makeToken(payload: object): string {
  return `header.${window.btoa(JSON.stringify(payload))}.signature`;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

describe('AuthService', () => {
  let http: HttpTestingController;
  let eventService: EventService;

  function create(): AuthService {
    return TestBed.inject(AuthService);
  }

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigateByUrl: vi.fn(), url: '/' } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    eventService = TestBed.inject(EventService);
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  describe('session state', () => {
    it('is logged out with no stored token', () => {
      const auth = create();
      expect(auth.getUserDetails()).toBeNull();
      expect(auth.isLoggedIn()).toBe(false);
      expect(auth.getUserID()).toBeNull();
    });

    it('decodes user details from a stored token', () => {
      const payload = { _id: 'u1', email: 'a@b.com', name: 'Ann', exp: nowSeconds() + 3600, iat: nowSeconds() };
      localStorage.setItem('jwtToken', makeToken(payload));
      localStorage.setItem('_id', 'u1');
      const auth = create();

      expect(auth.getUserDetails()).toEqual(payload);
      expect(auth.isLoggedIn()).toBe(true);
      expect(auth.getUserID()).toBe('u1');
    });

    it('treats an expired token as logged out and hides the user id', () => {
      localStorage.setItem('jwtToken', makeToken({ _id: 'u1', exp: nowSeconds() - 10 }));
      localStorage.setItem('_id', 'u1');
      const auth = create();

      expect(auth.isLoggedIn()).toBe(false);
      expect(auth.getUserID()).toBeNull();
    });

    it('logout clears the token and notifies subscribers', () => {
      localStorage.setItem('jwtToken', makeToken({ _id: 'u1', exp: nowSeconds() + 3600 }));
      const auth = create();
      const emissions: any[] = [];
      auth.userDetailsSubject.subscribe(v => emissions.push(v));

      auth.logout();

      expect(localStorage.getItem('jwtToken')).toBeNull();
      expect(auth.isLoggedIn()).toBe(false);
      expect(emissions.at(-1)).toBeNull();
    });
  });

  describe('request', () => {
    it('prefixes the api url and sends JSON + bearer headers', () => {
      const stored = makeToken({ exp: nowSeconds() + 3600 });
      localStorage.setItem('jwtToken', stored);
      const auth = create();

      auth.request('post', '/things', { a: 1 }).subscribe();

      const req = http.expectOne(environment.apiUrl + '/things');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ a: 1 });
      expect(req.request.headers.get('Content-Type')).toBe('application/json');
      expect(req.request.headers.get('Authorization')).toBe(`Bearer ${stored}`);
      req.flush({});
    });

    it('sends the guest token only once one exists, and creates a stable random one on demand', () => {
      localStorage.removeItem('guestToken');
      const auth = create();
      auth.request('get', '/a').subscribe();
      const first = http.expectOne(environment.apiUrl + '/a');
      expect(first.request.headers.has('X-Guest-Token')).toBe(false);
      first.flush({});

      const token = auth.ensureGuestToken();
      expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);
      expect(auth.ensureGuestToken()).toBe(token);

      auth.request('get', '/b').subscribe();
      const second = http.expectOne(environment.apiUrl + '/b');
      expect(second.request.headers.get('X-Guest-Token')).toBe(token);
      second.flush({});
      localStorage.removeItem('guestToken');
    });

    it.each([
      ['get', 'GET'],
      ['post', 'POST'],
      ['patch', 'PATCH'],
      ['delete', 'DELETE'],
    ] as const)('maps %s to the matching http verb', (method, verb) => {
      const auth = create();
      auth.request(method, '/x').subscribe();
      const req = http.expectOne(environment.apiUrl + '/x');
      expect(req.request.method).toBe(verb);
      req.flush({});
    });

    it('sends params as query string for GET', () => {
      const auth = create();
      auth.request('get', '/items', { owner: 'o1' }).subscribe();
      const req = http.expectOne(r => r.url === environment.apiUrl + '/items');
      expect(req.request.params.get('owner')).toBe('o1');
      req.flush({});
    });

    it('persists a token returned by the server and emits new user details', () => {
      const auth = create();
      const token = makeToken({ _id: 'u9', exp: nowSeconds() + 3600 });
      const emissions: any[] = [];
      auth.userDetailsSubject.subscribe(v => emissions.push(v));

      auth.request('post', '/users/login', {}).subscribe();
      http.expectOne(environment.apiUrl + '/users/login').flush({ token, _id: 'u9' });

      expect(localStorage.getItem('jwtToken')).toBe(token);
      expect(localStorage.getItem('_id')).toBe('u9');
      expect(emissions.at(-1)).toMatchObject({ _id: 'u9' });
      expect(auth.isLoggedIn()).toBe(true);
      expect(auth.getUserID()).toBe('u9');
    });

    it('does not touch storage when the response has no token', () => {
      const auth = create();
      auth.request('get', '/ping').subscribe();
      http.expectOne(environment.apiUrl + '/ping').flush({ ok: true });
      expect(localStorage.getItem('jwtToken')).toBeNull();
    });
  });

  describe('login / register', () => {
    it('login posts credentials to /users/login', () => {
      const auth = create();
      auth.login({ email: 'a@b.com', password: 'pw' }).subscribe();
      const req = http.expectOne(environment.apiUrl + '/users/login');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ email: 'a@b.com', password: 'pw' });
      req.flush({});
    });

    it('register posts details to /users/register', () => {
      const auth = create();
      const details = { name: 'Ann', email: 'a@b.com', password: 'pw' };
      auth.register(details).subscribe();
      const req = http.expectOne(environment.apiUrl + '/users/register');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(details);
      req.flush({});
    });
  });

  describe('stale token check', () => {
    const WEEK_AND_HALF = 1000 * 60 * 60 * 24 * 7.5;

    it('prompts the login modal when the check fails for a user holding a token', () => {
      vi.useFakeTimers();
      localStorage.setItem('jwtToken', makeToken({ exp: nowSeconds() + 3600 }));
      create();
      const events: any[] = [];
      eventService.loginModalEvent.subscribe(e => events.push(e));

      vi.advanceTimersByTime(WEEK_AND_HALF);
      http.expectOne(environment.apiUrl + '/users/tokenCheck').flush({}, { status: 401, statusText: 'Unauthorized' });

      expect(events).toEqual([{ showRegister: false, callback: null }]);
    });

    it('stays quiet when the check succeeds', () => {
      vi.useFakeTimers();
      create();
      const events: any[] = [];
      eventService.loginModalEvent.subscribe(e => events.push(e));

      vi.advanceTimersByTime(WEEK_AND_HALF);
      http.expectOne(environment.apiUrl + '/users/tokenCheck').flush({});

      expect(events).toEqual([]);
    });

    it('does not prompt when there is no token', () => {
      vi.useFakeTimers();
      create();
      const events: any[] = [];
      eventService.loginModalEvent.subscribe(e => events.push(e));

      vi.advanceTimersByTime(WEEK_AND_HALF);
      http.expectOne(environment.apiUrl + '/users/tokenCheck').flush({}, { status: 401, statusText: 'Unauthorized' });

      expect(events).toEqual([]);
    });
  });
});
