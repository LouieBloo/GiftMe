import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AdminService } from './admin.service';
import { AuthService } from '../auth-service/auth.service';

describe('AdminService', () => {
  const auth = { getUserID: vi.fn(), request: vi.fn() };
  let service: AdminService;

  beforeEach(() => {
    auth.getUserID.mockReset().mockReturnValue('u1');
    auth.request.mockReset();
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: auth }] });
    service = TestBed.inject(AdminService);
  });

  it('is false without a request when logged out', () => {
    auth.getUserID.mockReturnValue(null);
    let result: boolean | undefined;
    service.isAdmin().subscribe(r => (result = r));
    expect(result).toBe(false);
    expect(auth.request).not.toHaveBeenCalled();
  });

  it('asks the server once per user and treats an error as not admin', () => {
    auth.request.mockReturnValue(throwError(() => ({ status: 403 })));
    const results: boolean[] = [];
    service.isAdmin().subscribe(r => results.push(r));
    service.isAdmin().subscribe(r => results.push(r));
    expect(results).toEqual([false, false]);
    expect(auth.request).toHaveBeenCalledTimes(1);
  });

  it('asks again for a different user', () => {
    auth.request.mockReturnValue(of({ isAdmin: true }));
    service.isAdmin().subscribe();
    auth.getUserID.mockReturnValue('u2');
    service.isAdmin().subscribe();
    expect(auth.request).toHaveBeenCalledTimes(2);
  });

  it('omits empty query values', () => {
    auth.request.mockReturnValue(of({}));
    service.users({ page: 1, pageSize: 25, search: '' }).subscribe();
    expect(auth.request).toHaveBeenCalledWith('get', '/admin/users', { page: 1, pageSize: 25 });
  });
});
