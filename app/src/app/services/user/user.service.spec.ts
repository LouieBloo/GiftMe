import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { UserService } from './user.service';
import { AuthService } from '../auth-service/auth.service';

describe('UserService', () => {
  let service: UserService;
  let request: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    request = vi.fn().mockReturnValue(of({}));
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { request } }] });
    service = TestBed.inject(UserService);
  });

  it('get fetches a user by id', () => {
    service.get('u1');
    expect(request).toHaveBeenCalledWith('get', '/users/u1');
  });

  it('resetPassword posts the email', () => {
    service.resetPassword('a@b.com');
    expect(request).toHaveBeenCalledWith('post', '/users/reset-password', { email: 'a@b.com' });
  });

  it('changePassword posts token and new password', () => {
    service.changePassword('tok', 'newpw');
    expect(request).toHaveBeenCalledWith('post', '/users/change-password', { token: 'tok', password: 'newpw' });
  });
});
