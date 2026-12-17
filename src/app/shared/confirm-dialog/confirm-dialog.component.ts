import { Component, ElementRef, HostListener, effect, inject, viewChild } from '@angular/core';
import { ConfirmService } from '../../services/confirm.service';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  template: `
    @if (confirm.pending(); as c) {
      <div class="dialog-backdrop" (click)="confirm.answer(false)">
        <div class="dialog-box" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" aria-describedby="dlg-msg" (click)="$event.stopPropagation()">
          <h2 id="dlg-title">{{ c.title }}</h2>
          <p id="dlg-msg">{{ c.message }}</p>
          <div class="dialog-actions">
            <button #cancelBtn type="button" class="btn btn-outline" (click)="confirm.answer(false)">Cancel</button>
            <button type="button" class="btn" [class.btn-danger]="c.danger" [class.btn-primary]="!c.danger" (click)="confirm.answer(true)">{{ c.confirmText }}</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  confirm = inject(ConfirmService);
  private cancelBtn = viewChild<ElementRef<HTMLButtonElement>>('cancelBtn');

  constructor() {
    effect(() => {
      if (this.confirm.pending()) setTimeout(() => this.cancelBtn()?.nativeElement.focus());
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.confirm.pending()) this.confirm.answer(false);
  }
}
