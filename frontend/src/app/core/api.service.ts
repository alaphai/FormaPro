import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { DashboardStats, ModuleKey, Role, Row, UserAccount } from './models';

export interface UserPayload {
  email?: string;
  fullName?: string;
  password?: string;
  roles?: Role[];
  enabled?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  list(module: ModuleKey): Observable<Row[]> {
    return this.http.get<Row[]>(`${this.base}/${module}`);
  }
  create(module: ModuleKey, data: Record<string, unknown>): Observable<Row> {
    return this.http.post<Row>(`${this.base}/${module}`, data);
  }
  update(module: ModuleKey, id: string, data: Record<string, unknown>): Observable<Row> {
    return this.http.put<Row>(`${this.base}/${module}/${id}`, data);
  }
  remove(module: ModuleKey, id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.base}/${module}/${id}`);
  }
  dashboard(): Observable<DashboardStats> {
    return this.http.get<DashboardStats>(`${this.base}/dashboard`);
  }

  users(): Observable<UserAccount[]> {
    return this.http.get<UserAccount[]>(`${this.base}/users`);
  }
  createUser(data: UserPayload): Observable<UserAccount> {
    return this.http.post<UserAccount>(`${this.base}/users`, data);
  }
  updateUser(id: string, data: UserPayload): Observable<UserAccount> {
    return this.http.put<UserAccount>(`${this.base}/users/${id}`, data);
  }
  deleteUser(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.base}/users/${id}`);
  }

  changePassword(currentPassword: string, newPassword: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.base}/auth/change-password`, { currentPassword, newPassword });
  }
}

/** Message lisible pour l'utilisateur à partir d'une erreur HTTP. */
export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'Serveur injoignable. Vérifiez que le backend est démarré.';
    const message = (error.error as { message?: unknown } | null)?.message;
    if (typeof message === 'string' && message) return message;
    if (error.status === 403) return 'Accès refusé : droits insuffisants.';
    if (error.status === 404) return 'Élément introuvable.';
    if (error.status >= 500) return 'Erreur du serveur. Réessayez plus tard.';
  }
  return 'Une erreur est survenue.';
}

/** Erreurs de validation par champ renvoyées par l'API (HTTP 400). */
export function fieldErrors(error: unknown): Record<string, string> {
  if (error instanceof HttpErrorResponse) {
    const errors = (error.error as { errors?: unknown } | null)?.errors;
    if (errors && typeof errors === 'object') return errors as Record<string, string>;
  }
  return {};
}
