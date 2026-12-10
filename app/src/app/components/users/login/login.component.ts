import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { NotifierService } from 'angular-notifier';
import { AuthService } from 'src/app/services/auth-service/auth.service';
import { UserService } from 'src/app/services/user/user.service';
import { FieldErrorComponent } from '../../app/field-error/field-error.component';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ReactiveFormsModule, FieldErrorComponent],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css'],
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  private userService = inject(UserService);
  private notifierService = inject(NotifierService);

  readonly finished = output<void>();

  formData = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });
  error: any;
  /** The same form doubles as "forgot password", where only the email is needed. */
  showingPassword = true;
  successMessage = '';

  get email() { return this.formData.controls.email; }
  get password() { return this.formData.controls.password; }
  get submitButtonText() { return this.showingPassword ? 'Login' : 'Reset Password'; }
  get canSubmit() { return this.email.valid && (!this.showingPassword || this.password.valid); }

  onSubmit(form: { email: string; password?: string }) {
    this.error = null;
    if (this.showingPassword) {
      this.login(form as { email: string; password: string });
    } else {
      this.resetPassword(form.email);
    }
  }

  resetPasswordClicked() {
    this.showingPassword = false;
    this.error = null;
  }

  private login(form: { email: string; password: string }) {
    this.auth.login(form).subscribe({
      next: result => {
        if (!result.token) { return; }
        this.finished.emit();
        this.notifierService.notify('success', 'Welcome back!');
        if (this.router.url == '/') {
          this.router.navigateByUrl('/home');
        }
      },
      error: err => this.error = err.error?.error,
    });
  }

  private resetPassword(email: string) {
    this.userService.resetPassword(email).subscribe({
      next: () => this.successMessage = 'Check your email for a link to reset your password. You can close this window.',
      error: () => this.error = { email: { msg: 'Error resetting password' } },
    });
  }
}
