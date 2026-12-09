import { Component, OnInit, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { NotifierService } from 'angular-notifier';
import { UserService } from 'src/app/services/user/user.service';
import { EventService } from 'src/app/services/event/event.service';
import { FieldErrorComponent } from '../../app/field-error/field-error.component';

@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, FieldErrorComponent],
  templateUrl: './reset-password.component.html',
  styleUrls: ['./reset-password.component.css'],
})
export class ResetPasswordComponent implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private userService = inject(UserService);
  private notifierService = inject(NotifierService);
  private eventService = inject(EventService);
  private titleService = inject(Title);

  formData = inject(NonNullableFormBuilder).group({
    password: ['', [Validators.required]],
  });
  token: string;
  error: any;

  get password() { return this.formData.controls.password; }

  ngOnInit() {
    this.titleService.setTitle('Reset Password');
    this.token = this.route.snapshot.paramMap.get('token');
  }

  onSubmit(form: { password: string }) {
    this.error = null;
    this.userService.changePassword(this.token, form.password).subscribe({
      next: () => {
        this.notifierService.notify('success', 'Password Reset Successfully!');
        this.router.navigateByUrl('/');
        this.eventService.loginModalEvent.next({ callback: null, showRegister: false });
      },
      error: err => this.error = err.error?.error,
    });
  }
}
