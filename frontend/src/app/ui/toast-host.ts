import { Component, inject } from '@angular/core';
import { ToastService } from '../core/notify';

@Component({
  selector: 'app-toast-host',
  template: `
    <div class="toast-stack" aria-live="polite">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast-item" [class.toast-error]="toast.kind === 'error'" role="status">
          <span>{{ toast.text }}</span>
          <button type="button" class="toast-close" aria-label="Dismiss" (click)="toasts.dismiss(toast.id)">×</button>
        </div>
      }
    </div>
  `,
})
export class ToastHost {
  protected readonly toasts = inject(ToastService);
}
