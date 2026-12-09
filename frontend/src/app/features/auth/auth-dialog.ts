import { CommonModule } from '@angular/common';
import { Component, effect, inject, input, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Credentials } from '../../app.model';

@Component({ selector: 'mitspur-auth-dialog', imports: [CommonModule, ReactiveFormsModule], templateUrl: './auth-dialog.html' })
export class AuthDialog {
  private readonly fb = inject(NonNullableFormBuilder);
  readonly open = input(false);
  readonly busy = input(false);
  readonly demo = input(false);
  readonly activeError = input('');
  readonly register = input(false);
  readonly credentials = input.required<Credentials>();
  readonly registerChange = output<boolean>();
  readonly credentialsChange = output<Credentials>();
  readonly close = output<void>();
  readonly authenticate = output<void>();
  readonly demoLogin = output<string>();
  readonly form = this.fb.group({
    name: ['', [Validators.minLength(2), Validators.maxLength(60)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(128)]],
  });

  constructor() {
    effect(() => {
      const credentials = this.credentials();
      this.form.patchValue(credentials, { emitEvent: false });
      const name = this.form.controls.name;
      if (this.register()) name.addValidators(Validators.required);
      else name.removeValidators(Validators.required);
      name.updateValueAndValidity({ emitEvent: false });
      this.form.controls.password.setValidators([
        Validators.required,
        ...(this.register() ? [Validators.minLength(10)] : []),
        Validators.maxLength(128),
      ]);
      this.form.controls.password.updateValueAndValidity({ emitEvent: false });
    });
    this.form.valueChanges.subscribe(value => this.credentialsChange.emit({
      name: value.name ?? '', email: value.email ?? '', password: value.password ?? '',
    }));
  }

  updateCredential(field: keyof Credentials, value: string) {
    this.credentialsChange.emit({ ...this.credentials(), [field]: value });
  }

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.authenticate.emit();
  }
}
