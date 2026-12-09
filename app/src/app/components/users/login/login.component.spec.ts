import { TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { NotifierService } from 'angular-notifier';
import { LoginComponent } from './login.component';
import { AuthService } from 'src/app/services/auth-service/auth.service';
import { UserService } from 'src/app/services/user/user.service';

describe('LoginComponent', () => {
  let component: LoginComponent;
  const auth = { login: vi.fn() };
  const userService = { resetPassword: vi.fn() };
  const notifier = { notify: vi.fn() };
  const router = { url: '/', navigateByUrl: vi.fn() };

  beforeEach(() => {
    vi.resetAllMocks();
    router.url = '/';
    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      providers: [
        LoginComponent,
        { provide: AuthService, useValue: auth },
        { provide: UserService, useValue: userService },
        { provide: NotifierService, useValue: notifier },
        { provide: Router, useValue: router },
      ],
    });
    component = TestBed.inject(LoginComponent);
  });

  it('requires both email and password', () => {
    expect(component.formData.valid).toBe(false);
    component.formData.setValue({ email: 'a@b.com', password: '' });
    expect(component.formData.valid).toBe(false);
    component.formData.setValue({ email: 'a@b.com', password: 'pw' });
    expect(component.formData.valid).toBe(true);
  });

  it('on successful login emits finish, notifies and goes home from the landing page', () => {
    auth.login.mockReturnValue(of({ token: 't' }));
    const finished = vi.fn();
    component.finishCallback.subscribe(finished);

    component.onSubmit({ email: 'a@b.com', password: 'pw' });

    expect(auth.login).toHaveBeenCalledWith({ email: 'a@b.com', password: 'pw' });
    expect(finished).toHaveBeenCalledTimes(1);
    expect(notifier.notify).toHaveBeenCalledWith('success', 'Welcome back!');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/home');
  });

  it('does not redirect when already on another page', () => {
    router.url = '/wishlists';
    auth.login.mockReturnValue(of({ token: 't' }));

    component.onSubmit({ email: 'a@b.com', password: 'pw' });

    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('does nothing when the response carries no token', () => {
    auth.login.mockReturnValue(of({}));
    const finished = vi.fn();
    component.finishCallback.subscribe(finished);

    component.onSubmit({ email: 'a@b.com', password: 'pw' });

    expect(finished).not.toHaveBeenCalled();
    expect(notifier.notify).not.toHaveBeenCalled();
  });

  it('surfaces the server error on failed login', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    auth.login.mockReturnValue(throwError(() => ({ error: { error: { password: { msg: 'Wrong' } } } })));

    component.onSubmit({ email: 'a@b.com', password: 'bad' });

    expect(component.error).toEqual({ password: { msg: 'Wrong' } });
  });

  it('switches to reset-password mode and requests a reset email', () => {
    userService.resetPassword.mockReturnValue(of({}));

    component.resetPasswordClicked();
    expect(component.showingPassword).toBe(false);
    expect(component.submitButtonText).toBe('Reset Password');

    component.onSubmit({ email: 'a@b.com' });

    expect(userService.resetPassword).toHaveBeenCalledWith('a@b.com');
    expect(auth.login).not.toHaveBeenCalled();
    expect(component.successMessage).toContain('Password Reset');
  });

  it('reports a reset failure', () => {
    userService.resetPassword.mockReturnValue(throwError(() => new Error('x')));
    component.resetPasswordClicked();

    component.onSubmit({ email: 'a@b.com' });

    expect(component.error).toEqual({ email: { msg: 'Error Resetting Password' } });
  });
});
