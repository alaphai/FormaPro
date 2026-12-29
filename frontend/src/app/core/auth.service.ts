import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { Role, Session } from './models';

const STORAGE_KEY = 'forma_pro_session';

interface LoginResponse {
  token: string;
  email: string;
  fullName: string;
  roles: Role[];
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly state = signal<Session | null>(this.restore());

  readonly session = this.state.asReadonly();
  readonly isLoggedIn = computed(() => {
    const session = this.state();
    return session !== null && !this.isExpired(session.token);
  });
  readonly isAdmin = computed(() => this.state()?.roles.includes('ADMIN') ?? false);
  readonly canWrite = computed(() => {
    const roles = this.state()?.roles ?? [];
    return roles.includes('ADMIN') || roles.includes('MANAGER');
  });
  readonly roleLabel = computed(() => {
    const roles = this.state()?.roles ?? [];
    if (roles.includes('ADMIN')) return 'Administrateur';
    if (roles.includes('MANAGER')) return 'Gestionnaire';
    return 'Lecture seule';
  });

  token(): string | null {
    return this.state()?.token ?? null;
  }

  login(email: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${environment.apiUrl}/auth/login`, { email, password })
      .pipe(tap(response => this.save({
        token: response.token,
        email: response.email,
        fullName: response.fullName,
        roles: response.roles
      })));
  }

  /** Met à jour le nom et les rôles depuis le serveur (un administrateur a pu les modifier). */
  refreshProfile(): void {
    const current = this.state();
    if (!current) return;
    this.http
      .get<{ email: string; fullName: string; roles: Role[] }>(`${environment.apiUrl}/auth/me`)
      .subscribe({
        next: profile => this.save({ ...current, email: profile.email, fullName: profile.fullName, roles: profile.roles }),
        error: () => { /* 401 : l'intercepteur ferme la session ; autre erreur : on garde la session */ }
      });
  }

  logout(reason?: 'expired'): void {
    localStorage.removeItem(STORAGE_KEY);
    this.state.set(null);
    this.router.navigate(['/login'], reason ? { queryParams: { reason } } : {});
  }

  /** À appeler au démarrage d'une page protégée : nettoie une session expirée. */
  ensureValid(): boolean {
    const session = this.state();
    if (session && this.isExpired(session.token)) {
      localStorage.removeItem(STORAGE_KEY);
      this.state.set(null);
    }
    return this.state() !== null;
  }

  private save(session: Session): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    this.state.set(session);
  }

  private restore(): Session | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw) as Partial<Session>;
      const valid = typeof data.token === 'string' && typeof data.email === 'string'
        && typeof data.fullName === 'string' && Array.isArray(data.roles);
      return valid ? (data as Session) : null;
    } catch {
      return null;
    }
  }

  private isExpired(token: string): boolean {
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now() + 5000;
    } catch {
      return true;
    }
  }
}
