import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { Observable, of } from 'rxjs';
import { requireAdmin } from './admin.guard';
import { AdminService } from './admin.service';
import { GuardService } from '../auth-service/guard/guard.service';

describe('requireAdmin', () => {
  const guard = { canActivate: vi.fn() };
  const admin = { isAdmin: vi.fn() };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: GuardService, useValue: guard }, { provide: AdminService, useValue: admin }],
    });
  });

  const run = () => TestBed.runInInjectionContext(requireAdmin) as boolean | Observable<boolean | UrlTree>;

  it('blocks logged-out visitors without asking the server', () => {
    guard.canActivate.mockReturnValue(false);
    expect(run()).toBe(false);
    expect(admin.isAdmin).not.toHaveBeenCalled();
  });

  it('lets admins in', () => {
    guard.canActivate.mockReturnValue(true);
    admin.isAdmin.mockReturnValue(of(true));
    let result: unknown;
    (run() as Observable<boolean | UrlTree>).subscribe(r => (result = r));
    expect(result).toBe(true);
  });

  it('sends non-admins home', () => {
    guard.canActivate.mockReturnValue(true);
    admin.isAdmin.mockReturnValue(of(false));
    let result: unknown;
    (run() as Observable<boolean | UrlTree>).subscribe(r => (result = r));
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/home');
  });
});
