import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ApiService, errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';

function strongPassword(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '');
  if (!value) return null;
  if (value.length < 10) return { policy: 'Au moins 10 caractères.' };
  if (value.length > 72) return { policy: '72 caractères maximum.' };
  if (!/\p{L}/u.test(value) || !/\d/.test(value)) return { policy: 'Au moins une lettre et un chiffre.' };
  return null;
}

function sameAs(group: AbstractControl): ValidationErrors | null {
  return group.get('newPassword')?.value === group.get('confirm')?.value ? null : { mismatch: true };
}

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">MON COMPTE</p>
        <h1>{{ auth.session()?.fullName }}</h1>
        <p class="muted">{{ auth.session()?.email }} · {{ auth.roleLabel() }}</p>
      </div>
    </header>

    <section class="panel narrow">
      <h2>Changer mon mot de passe</h2>
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="field">
          <label for="p-current">Mot de passe actuel</label>
          <input id="p-current" type="password" formControlName="currentPassword" autocomplete="current-password">
          @if (touched('currentPassword') && form.controls.currentPassword.invalid) { <small class="field-error">Champ obligatoire</small> }
        </div>
        <div class="field">
          <label for="p-new">Nouveau mot de passe</label>
          <input id="p-new" type="password" formControlName="newPassword" autocomplete="new-password">
          <small class="field-help">10 caractères minimum, avec au moins une lettre et un chiffre.</small>
          @if (touched('newPassword') && form.controls.newPassword.errors?.['policy']; as p) { <small class="field-error">{{ p }}</small> }
        </div>
        <div class="field">
          <label for="p-confirm">Confirmer le nouveau mot de passe</label>
          <input id="p-confirm" type="password" formControlName="confirm" autocomplete="new-password">
          @if (touched('confirm') && form.errors?.['mismatch']) { <small class="field-error">Les deux mots de passe sont différents.</small> }
        </div>
        @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
        <button type="submit" class="primary" [disabled]="saving()">{{ saving() ? 'Enregistrement...' : 'Modifier le mot de passe' }}</button>
      </form>
    </section>`
})
export class ProfileComponent {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly saving = signal(false);
  readonly error = signal('');

  readonly form = new FormGroup({
    currentPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    newPassword: new FormControl('', { nonNullable: true, validators: [Validators.required, strongPassword] }),
    confirm: new FormControl('', { nonNullable: true, validators: [Validators.required] })
  }, { validators: [sameAs] });

  touched(name: 'currentPassword' | 'newPassword' | 'confirm'): boolean {
    const control = this.form.controls[name];
    return control.touched || control.dirty;
  }

  submit(): void {
    if (this.saving()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const { currentPassword, newPassword } = this.form.getRawValue();
    this.saving.set(true);
    this.error.set('');
    this.api.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.saving.set(false);
        this.form.reset({ currentPassword: '', newPassword: '', confirm: '' });
        this.toast.success('Mot de passe modifié.');
      },
      error: err => {
        this.saving.set(false);
        this.error.set(errorMessage(err));
      }
    });
  }
}
