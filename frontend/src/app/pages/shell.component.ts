import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { MODULES, MODULE_KEYS } from '../core/modules.config';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell" [class.menu-open]="menuOpen()">
      <aside class="sidebar" aria-label="Navigation principale">
        <a class="brand" routerLink="/">Forma<span>Pro</span></a>

        <p class="side-label">ESPACE DE TRAVAIL</p>
        <nav>
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
            <i>▦</i> Tableau de bord
          </a>
          @for (m of modules; track m.key) {
            <a [routerLink]="['/', m.key]" routerLinkActive="active"><i>{{ m.icon }}</i> {{ m.title }}</a>
          }
        </nav>

        @if (auth.isAdmin()) {
          <p class="side-label">ADMINISTRATION</p>
          <nav>
            <a routerLink="/users" routerLinkActive="active"><i>⚙</i> Utilisateurs</a>
          </nav>
        }

        <div class="side-bottom">
          <a routerLink="/profile" routerLinkActive="active" class="side-user">
            <strong>{{ auth.session()?.fullName }}</strong>
            <span>{{ auth.roleLabel() }}</span>
          </a>
          <button type="button" class="logout" (click)="auth.logout()">Déconnexion</button>
        </div>
      </aside>

      @if (menuOpen()) { <div class="scrim" (click)="menuOpen.set(false)"></div> }

      <main class="main">
        <header class="topbar">
          <button type="button" class="burger" aria-label="Ouvrir le menu" (click)="menuOpen.set(!menuOpen())">☰</button>
          <span class="topbar-title">Plateforme de gestion des talents</span>
          <a routerLink="/profile" class="user-pill">● {{ auth.session()?.fullName }} · {{ auth.roleLabel() }}</a>
        </header>
        <router-outlet />
      </main>
    </div>`
})
export class ShellComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly modules = MODULE_KEYS.map(key => MODULES[key]);
  readonly menuOpen = signal(false);

  constructor() {
    this.auth.refreshProfile();
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.menuOpen.set(false));
  }
}
