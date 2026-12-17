import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { apiErrorMessage } from '../core/api-error';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe],
  template: `
    <section class="page">
      <header class="page-head">
        <span class="page-icon"><i class="bi bi-person"></i></span>
        <div><h1>My Profile</h1><p>Your account details.</p></div>
      </header>

      @if (error()) { <div class="auth-error" role="alert">{{ error() }}</div> }

      <form class="panel panel-pad" style="max-width: 640px" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="d-flex align-items-center gap-3 mb-4">
          <span class="avatar-lg">{{ auth.initials() }}</span>
          <div>
            <strong class="d-block">{{ auth.user()?.name }}</strong>
            <span class="text-muted">Member since {{ auth.user()?.createdAt | date: 'MMMM yyyy' }}</span>
          </div>
        </div>

        <div class="mb-3">
          <label class="form-label" for="pname">Full name</label>
          <input id="pname" class="form-control" formControlName="name" [class.is-invalid]="form.controls.name.invalid && form.controls.name.touched" />
          @if (form.controls.name.invalid && form.controls.name.touched) { <div class="field-error">Enter your full name (at least 2 characters).</div> }
        </div>
        <div class="mb-2">
          <label class="form-label" for="pemail">Email</label>
          <input id="pemail" class="form-control" [value]="auth.user()?.email" disabled />
          <div class="field-hint">Your email is your login and can't be changed here.</div>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary" [disabled]="form.pristine || saving()">{{ saving() ? 'Saving...' : 'Save changes' }}</button>
        </div>
      </form>
    </section>
  `,
  styles: `.avatar-lg { width: 56px; height: 56px; border-radius: 50%; background: var(--primary); color: #fff; font-weight: 650; font-size: 1.2rem; display: inline-flex; align-items: center; justify-content: center; }`,
})
export class ProfileComponent {
  auth = inject(AuthService);
  private toast = inject(ToastService);
  saving = signal(false);
  error = signal('');
  form = inject(FormBuilder).nonNullable.group({
    name: [this.auth.user()?.name ?? '', [Validators.required, Validators.minLength(2), Validators.maxLength(60)]],
  });

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.error.set('');
    this.saving.set(true);
    this.auth.updateName(this.form.controls.name.value).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.form.markAsPristine();
        this.toast.success('Profile updated.');
      },
      error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Could not update your profile.')),
    });
  }
}
