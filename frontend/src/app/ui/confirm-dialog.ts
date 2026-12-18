import { Component, inject } from '@angular/core';
import { ConfirmService } from '../core/notify';

@Component({
  selector: 'app-confirm-dialog',
  host: { '(document:keydown.escape)': 'confirm.answer(false)' },
  template: `
    @if (confirm.request(); as req) {
      <div class="dialog-backdrop" (click)="confirm.answer(false)">
        <div
          class="dialog"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="dlg-title"
          aria-describedby="dlg-msg"
          (click)="$event.stopPropagation()"
        >
          <h2 id="dlg-title">{{ req.title }}</h2>
          <p id="dlg-msg">{{ req.message }}</p>
          <div class="dialog-actions">
            <button type="button" class="btn btn-outline-secondary" (click)="confirm.answer(false)">Keep it</button>
            <button
              type="button"
              class="btn"
              [class.btn-danger]="req.danger"
              [class.btn-primary]="!req.danger"
              (click)="confirm.answer(true)"
              autofocus
            >
              {{ req.confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialog {
  protected readonly confirm = inject(ConfirmService);
}
