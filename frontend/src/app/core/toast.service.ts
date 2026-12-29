import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  readonly toasts = signal<Toast[]>([]);

  success(text: string): void { this.push('success', text, 4000); }
  info(text: string): void { this.push('info', text, 4000); }
  error(text: string): void { this.push('error', text, 7000); }

  dismiss(id: number): void {
    this.toasts.update(list => list.filter(toast => toast.id !== id));
  }

  private push(type: Toast['type'], text: string, duration: number): void {
    const id = this.nextId++;
    this.toasts.update(list => [...list.slice(-3), { id, type, text }]);
    setTimeout(() => this.dismiss(id), duration);
  }
}
