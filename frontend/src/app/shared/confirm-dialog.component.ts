import { Component, HostListener, input, output } from '@angular/core';

@Component({
  selector: 'app-confirm',
  standalone: true,
  template: `
    <div class="overlay" (click)="cancelled.emit()">
      <div class="dialog" role="alertdialog" aria-modal="true" [attr.aria-label]="title()" (click)="$event.stopPropagation()">
        <h2>{{ title() }}</h2>
        <p>{{ message() }}</p>
        @if (detail()) { <p class="muted">{{ detail() }}</p> }
        <div class="dialog-actions">
          <button type="button" class="ghost" (click)="cancelled.emit()" [disabled]="busy()">Annuler</button>
          <button type="button" [class]="danger() ? 'danger' : 'primary'" (click)="confirmed.emit()" [disabled]="busy()">
            {{ busy() ? 'Patientez...' : confirmLabel() }}
          </button>
        </div>
      </div>
    </div>`
})
export class ConfirmDialogComponent {
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly detail = input<string>('');
  readonly confirmLabel = input<string>('Confirmer');
  readonly danger = input<boolean>(true);
  readonly busy = input<boolean>(false);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.busy()) this.cancelled.emit();
  }
}
