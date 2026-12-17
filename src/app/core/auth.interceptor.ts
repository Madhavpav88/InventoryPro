import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from './api.constants';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(API_BASE_URL)) return next(request);

  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.accessToken();
  const outgoingRequest = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;
  const isSessionCheck = request.method === 'GET' && request.url.endsWith('/auth/me');
  const isLoginOrSignup = request.url.endsWith('/auth/login') || request.url.endsWith('/auth/signup');

  return next(outgoingRequest).pipe(catchError((error: unknown) => {
    const isPublicAuthRequest = isLoginOrSignup || isSessionCheck;
    if (error instanceof HttpErrorResponse && error.status === 401 && !isPublicAuthRequest) {
      auth.handleUnauthorized();
      void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
    }
    return throwError(() => error);
  }));
};
