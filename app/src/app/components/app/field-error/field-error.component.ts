import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AbstractControl } from '@angular/forms';

/** Validation feedback for one form control: client-side errors once touched, plus any message the server returned. */
@Component({
  selector: 'app-field-error',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (control().dirty && control().errors?.['required']) {
      <div class="alert alert-danger" role="alert">{{ label() }} is required.</div>
    }
    @if (control().dirty && control().errors?.['email']) {
      <div class="alert alert-danger" role="alert">Enter a valid email address.</div>
    }
    @if (serverError()) {
      <div class="alert alert-danger" role="alert">{{ serverError() }}</div>
    }
  `,
})
export class FieldErrorComponent {
  readonly control = input.required<AbstractControl>();
  readonly label = input.required<string>();
  readonly serverError = input<string>();
}
