import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const isApi = req.url.startsWith(environment.apiUrl);
  const token = auth.token();
  const request = isApi && token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      // Session expirée ou jeton refusé : retour à la page de connexion (sauf pour la connexion elle-même)
      if (error.status === 401 && isApi && !req.url.endsWith('/auth/login') && auth.session()) {
        auth.logout('expired');
      }
      return throwError(() => error);
    })
  );
};
