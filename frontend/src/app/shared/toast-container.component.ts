import { Component, inject } from '@angular/core';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'app-toasts',
  standalone: true,
  template: `
    <div class="toasts" aria-live="polite">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast" [class]="'toast ' + toast.type" role="status">
          <span>{{ toast.text }}</span>
          <button type="button" class="toast-close" aria-label="Fermer" (click)="toasts.dismiss(toast.id)">×</button>
        </div>
      }
    </div>`
})
export class ToastContainerComponent {
  readonly toasts = inject(ToastService);
}
