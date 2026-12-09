import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { GuardService } from './guard.service';
import { AuthService } from '../auth.service';

describe('GuardService', () => {
  let loggedIn: boolean;
  const router = { navigateByUrl: vi.fn() };

  beforeEach(() => {
    loggedIn = false;
    router.navigateByUrl.mockClear();
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { isLoggedIn: () => loggedIn } },
        { provide: Router, useValue: router },
      ],
    });
  });

  it('allows navigation for a logged in user', () => {
    loggedIn = true;
    expect(TestBed.inject(GuardService).canActivate()).toBe(true);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('blocks and redirects home for an anonymous user', () => {
    expect(TestBed.inject(GuardService).canActivate()).toBe(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });
});
