import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { apiErrorMessage } from '../../core/api-error';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { EMAIL_PATTERN } from '../login/login.component';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const pw = group.get('password')?.value;
  const confirm = group.get('confirm')?.value;
  return pw && confirm && pw !== confirm ? { mismatch: true } : null;
}

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './signup.component.html',
})
export class SignupComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  showPassword = signal(false);
  error = signal('');
  loading = signal(false);
  form = this.fb.nonNullable.group(
    {
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60)]],
      email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN), Validators.maxLength(120)]],
      password: ['', [Validators.required, Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).{8,128}$/)]],
      confirm: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );

  invalid(name: 'name' | 'email' | 'password' | 'confirm'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  get mismatch(): boolean {
    const c = this.form.controls.confirm;
    return this.form.hasError('mismatch') && (c.touched || c.dirty);
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) return;
    const { name, email, password } = this.form.getRawValue();
    this.error.set('');
    this.loading.set(true);
    this.auth.signup(name, email, password).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: () => {
        this.toast.success('Your account has been created.');
        this.router.navigateByUrl('/products');
      },
      error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Could not create your account.')),
    });
  }
}
