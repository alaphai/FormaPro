import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../core/auth.service';
import { errorMessage } from '../core/api.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="login-page">
      <section class="login-visual" aria-hidden="true">
        <div class="brand">Forma<span>Pro</span></div>
        <h2>Pilotez les compétences de vos équipes.</h2>
        <p>Formations, évaluations, inscriptions, présences et certificats au même endroit.</p>
      </section>

      <section class="login-card">
        <div class="brand dark">Forma<span>Pro</span></div>
        <p class="eyebrow">PORTAIL RH</p>
        <h1>Bienvenue</h1>
        <p class="muted">Connectez-vous pour gérer les formations et les compétences.</p>

        @if (notice()) { <div class="alert info" role="status">{{ notice() }}</div> }

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <label for="email">Adresse e-mail</label>
          <input id="email" type="email" formControlName="email" autocomplete="username" autofocus
                 [attr.aria-invalid]="invalid('email')" placeholder="prenom.nom@entreprise.com">
          @if (invalid('email')) { <small class="field-error">Saisissez une adresse e-mail valide.</small> }

          <label for="password">Mot de passe</label>
          <div class="password-field">
            <input id="password" [type]="show() ? 'text' : 'password'" formControlName="password"
                   autocomplete="current-password" [attr.aria-invalid]="invalid('password')">
            <button type="button" class="ghost small" (click)="show.set(!show())"
                    [attr.aria-label]="show() ? 'Masquer le mot de passe' : 'Afficher le mot de passe'">
              {{ show() ? 'Masquer' : 'Afficher' }}
            </button>
          </div>
          @if (invalid('password')) { <small class="field-error">Le mot de passe est obligatoire.</small> }

          @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }

          <button class="primary wide" type="submit" [disabled]="loading()">
            {{ loading() ? 'Connexion...' : 'Se connecter' }}
          </button>
        </form>
      </section>
    </div>`
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly show = signal(false);
  readonly notice = signal(
    this.route.snapshot.queryParamMap.get('reason') === 'expired' ? 'Votre session a expiré. Reconnectez-vous.' : ''
  );

  readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] })
  });

  constructor() {
    if (this.auth.ensureValid() && this.auth.isLoggedIn()) this.router.navigateByUrl('/');
  }

  invalid(name: 'email' | 'password'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  submit(): void {
    if (this.loading()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    this.loading.set(true);
    this.error.set('');
    const { email, password } = this.form.getRawValue();
    this.auth.login(email.trim(), password).subscribe({
      next: () => this.router.navigateByUrl(this.target()),
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(err instanceof HttpErrorResponse && err.status === 401
          ? 'E-mail ou mot de passe incorrect.'
          : errorMessage(err));
      }
    });
  }

  /** Redirection après connexion : uniquement vers une page de l'application. */
  private target(): string {
    const redirect = this.route.snapshot.queryParamMap.get('redirect');
    return redirect && redirect.startsWith('/') && !redirect.startsWith('//') && !redirect.startsWith('/login')
      ? redirect : '/';
  }
}
