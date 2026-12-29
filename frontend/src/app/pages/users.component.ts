import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService, UserPayload, errorMessage, fieldErrors } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { formatDateTime } from '../core/format';
import { Role, UserAccount } from '../core/models';
import { ToastService } from '../core/toast.service';
import { ConfirmDialogComponent } from '../shared/confirm-dialog.component';

const ROLES: { value: Role; label: string; help: string }[] = [
  { value: 'ADMIN', label: 'Administrateur', help: 'Gère aussi les comptes utilisateurs' },
  { value: 'MANAGER', label: 'Gestionnaire', help: 'Crée, modifie et supprime les données' },
  { value: 'EMPLOYEE', label: 'Lecture seule', help: 'Consulte uniquement' }
];

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [ReactiveFormsModule, ConfirmDialogComponent],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">ADMINISTRATION</p>
        <h1>Utilisateurs</h1>
        <p class="muted">Comptes qui peuvent se connecter à FormaPro et leurs droits.</p>
      </div>
      <button type="button" class="primary" (click)="openForm(null)">+ Ajouter un utilisateur</button>
    </header>

    <section class="panel">
      @if (loading()) {
        <div class="skeleton" aria-busy="true">@for (i of [1, 2, 3]; track i) { <div class="skeleton-row"></div> }</div>
      } @else if (error()) {
        <div class="state error-state" role="alert"><p>{{ error() }}</p><button type="button" class="primary" (click)="load()">Réessayer</button></div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead><tr><th>Nom</th><th>E-mail</th><th>Rôles</th><th>État</th><th>Dernière connexion</th><th><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              @for (u of users(); track u.id) {
                <tr>
                  <td>{{ u.fullName || '—' }}</td>
                  <td>{{ u.email }}</td>
                  <td>@for (r of u.roles; track r) { <span class="badge info">{{ roleLabel(r) }}</span> }</td>
                  <td><span class="badge" [class]="'badge ' + (u.enabled ? 'ok' : 'bad')">{{ u.enabled ? 'Actif' : 'Désactivé' }}</span></td>
                  <td>{{ date(u.lastLoginAt) }}</td>
                  <td class="actions">
                    <button type="button" class="link-btn" (click)="openForm(u)">Modifier</button>
                    @if (u.email !== auth.session()?.email) {
                      <button type="button" class="danger-btn" (click)="deleting.set(u)">Supprimer</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>

    @if (editing(); as current) {
      <div class="overlay">
        <div class="modal" role="dialog" aria-modal="true" [attr.aria-label]="current === 'new' ? 'Nouvel utilisateur' : 'Modifier l\\'utilisateur'">
          <h2>{{ current === 'new' ? 'Nouvel utilisateur' : 'Modifier l\\'utilisateur' }}</h2>
          <form [formGroup]="form" (ngSubmit)="save()" novalidate>
            <div class="form-grid">
              <div class="field">
                <label for="u-name">Nom complet</label>
                <input id="u-name" formControlName="fullName" maxlength="100">
              </div>
              <div class="field">
                <label for="u-email">E-mail <span class="req">*</span></label>
                <input id="u-email" type="email" formControlName="email" [attr.readonly]="current === 'new' ? null : ''">
                @if (err('email'); as m) { <small class="field-error">{{ m }}</small> }
              </div>
              <div class="field full">
                <label for="u-password">{{ current === 'new' ? 'Mot de passe' : 'Nouveau mot de passe (facultatif)' }}
                  @if (current === 'new') { <span class="req"> *</span> }</label>
                <input id="u-password" type="password" formControlName="password" autocomplete="new-password">
                <small class="field-help">10 caractères minimum, avec au moins une lettre et un chiffre.</small>
                @if (err('password'); as m) { <small class="field-error">{{ m }}</small> }
              </div>
              <fieldset class="field full">
                <legend>Rôles <span class="req">*</span></legend>
                @for (r of roles; track r.value) {
                  <label class="check"><input type="checkbox" [checked]="selected().includes(r.value)" (change)="toggleRole(r.value)">
                    <span><strong>{{ r.label }}</strong> <small>{{ r.help }}</small></span></label>
                }
                @if (rolesError()) { <small class="field-error">Choisissez au moins un rôle.</small> }
              </fieldset>
              @if (current !== 'new') {
                <label class="check full"><input type="checkbox" formControlName="enabled"> <span>Compte actif (décochez pour bloquer la connexion)</span></label>
              }
            </div>
            @if (formError()) { <div class="alert error" role="alert">{{ formError() }}</div> }
            <div class="modal-actions">
              <button type="button" class="ghost" (click)="closeForm()" [disabled]="saving()">Annuler</button>
              <button type="submit" class="primary" [disabled]="saving()">{{ saving() ? 'Enregistrement...' : 'Enregistrer' }}</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (deleting(); as user) {
      <app-confirm title="Supprimer cet utilisateur ?" [message]="'Le compte « ' + user.email + ' » sera supprimé définitivement.'"
                   confirmLabel="Supprimer" [busy]="deleteBusy()" (confirmed)="confirmDelete(user)" (cancelled)="deleting.set(null)" />
    }`
})
export class UsersComponent {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly roles = ROLES;
  readonly users = signal<UserAccount[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly editing = signal<UserAccount | 'new' | null>(null);
  readonly selected = signal<Role[]>([]);
  readonly rolesError = signal(false);
  readonly saving = signal(false);
  readonly formError = signal('');
  readonly deleting = signal<UserAccount | null>(null);
  readonly deleteBusy = signal(false);

  form = this.buildForm(null);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.users().subscribe({
      next: users => { this.users.set(users); this.loading.set(false); },
      error: err => { this.error.set(errorMessage(err)); this.loading.set(false); }
    });
  }

  roleLabel(role: string): string {
    return ROLES.find(r => r.value === role)?.label ?? role;
  }

  date(value: string | null): string {
    return formatDateTime(value);
  }

  private buildForm(user: UserAccount | null): FormGroup {
    return new FormGroup({
      fullName: new FormControl(user?.fullName ?? '', { nonNullable: true, validators: [Validators.maxLength(100)] }),
      email: new FormControl(user?.email ?? '', { nonNullable: true, validators: [Validators.required, Validators.email] }),
      password: new FormControl('', { nonNullable: true, validators: user ? [] : [Validators.required] }),
      enabled: new FormControl(user?.enabled ?? true, { nonNullable: true })
    });
  }

  openForm(user: UserAccount | null): void {
    this.form = this.buildForm(user);
    this.selected.set(user ? [...user.roles] : ['MANAGER']);
    this.rolesError.set(false);
    this.formError.set('');
    this.editing.set(user ?? 'new');
  }

  closeForm(): void {
    if (!this.saving()) this.editing.set(null);
  }

  toggleRole(role: Role): void {
    this.selected.update(list => list.includes(role) ? list.filter(r => r !== role) : [...list, role]);
    this.rolesError.set(false);
  }

  err(name: string): string {
    const control = this.form.get(name);
    if (!control || !(control.touched || control.dirty) || !control.errors) return '';
    if (control.errors['server']) return String(control.errors['server']);
    if (control.errors['required']) return 'Champ obligatoire';
    if (control.errors['email']) return 'Adresse e-mail invalide';
    return '';
  }

  save(): void {
    const current = this.editing();
    if (current === null || this.saving()) return;
    this.form.markAllAsTouched();
    this.rolesError.set(this.selected().length === 0);
    if (this.form.invalid || this.selected().length === 0) {
      this.formError.set('Corrigez les champs en erreur.');
      return;
    }

    const value = this.form.getRawValue() as { fullName: string; email: string; password: string; enabled: boolean };
    const payload: UserPayload = { fullName: value.fullName.trim(), roles: this.selected() };
    if (value.password) payload.password = value.password;

    this.saving.set(true);
    this.formError.set('');
    const request = current === 'new'
      ? this.api.createUser({ ...payload, email: value.email.trim() })
      : this.api.updateUser(current.id, { ...payload, enabled: value.enabled });

    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.editing.set(null);
        this.toast.success(current === 'new' ? 'Utilisateur créé.' : 'Utilisateur mis à jour.');
        this.load();
      },
      error: err => {
        this.saving.set(false);
        let matched = false;
        for (const [key, message] of Object.entries(fieldErrors(err))) {
          const control = this.form.get(key);
          if (control) { control.setErrors({ server: message }); control.markAsTouched(); matched = true; }
        }
        this.formError.set(matched ? 'Corrigez les champs en erreur.' : errorMessage(err));
      }
    });
  }

  confirmDelete(user: UserAccount): void {
    if (this.deleteBusy()) return;
    this.deleteBusy.set(true);
    this.api.deleteUser(user.id).subscribe({
      next: () => {
        this.deleteBusy.set(false);
        this.deleting.set(null);
        this.toast.success('Utilisateur supprimé.');
        this.load();
      },
      error: err => {
        this.deleteBusy.set(false);
        this.deleting.set(null);
        this.toast.error(errorMessage(err));
      }
    });
  }
}
