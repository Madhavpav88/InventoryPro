import { Component, inject } from '@angular/core';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-toasts',
  standalone: true,
  template: `
    <div class="toast-stack" aria-live="polite">
      @for (t of toasts.toasts(); track t.id) {
        <div class="toast-item" [class]="'toast-item ' + t.type" role="status">
          <i class="bi" [class]="t.type === 'success' ? 'bi-check-circle-fill' : t.type === 'error' ? 'bi-exclamation-triangle-fill' : 'bi-info-circle-fill'"></i>
          <span>{{ t.message }}</span>
          <button type="button" class="toast-close" aria-label="Dismiss" (click)="toasts.dismiss(t.id)"><i class="bi bi-x-lg"></i></button>
        </div>
      }
    </div>
  `,
})
export class ToastsComponent {
  toasts = inject(ToastService);
}
