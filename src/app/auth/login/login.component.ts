import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { apiErrorMessage } from '../../core/api-error';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);

  showPassword = signal(false);
  error = signal('');
  loading = signal(false);
  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    remember: [false],
  });

  invalid(name: 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) return;
    const { email, password, remember } = this.form.getRawValue();
    this.error.set('');
    this.loading.set(true);
    this.auth.login(email, password, remember).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (user) => {
        this.toast.success(`Welcome back, ${user.name.split(' ')[0]}.`);
        this.router.navigateByUrl(this.route.snapshot.queryParamMap.get('returnUrl') || '/products');
      },
      error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Could not log in.')),
    });
  }
}
