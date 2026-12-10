import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from 'src/app/services/auth-service/auth.service';
import { EventService } from 'src/app/services/event/event.service';
import { FieldErrorComponent } from '../../app/field-error/field-error.component';

@Component({
  selector: 'app-register',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ReactiveFormsModule, FieldErrorComponent],
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.css'],
})
export class RegisterComponent {
  private auth = inject(AuthService);
  private eventService = inject(EventService);

  readonly finished = output<void>();

  formData = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    name: ['', [Validators.required]],
  });
  error: any;

  get email() { return this.formData.controls.email; }
  get password() { return this.formData.controls.password; }
  get name() { return this.formData.controls.name; }

  onSubmit(form: { email: string; password: string; name: string }) {
    this.error = null;
    this.auth.register(form).subscribe({
      next: result => {
        if (result.token) {
          this.finished.emit();
          this.eventService.welcomeModalEvent.next();
        }
      },
      error: err => this.error = err.error?.error,
    });
  }
}
