import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { apiErrorMessage } from '../api-error';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);
  return auth.restoreSession().pipe(
    map((loggedIn) => loggedIn
      ? true
      : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } })),
    catchError((error: unknown) => {
      toast.error(apiErrorMessage(error, 'Could not verify your session.'));
      return of(router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } }));
    }),
  );
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);
  return auth.restoreSession().pipe(
    map((loggedIn) => loggedIn ? router.createUrlTree(['/products']) : true),
    catchError((error: unknown) => {
      toast.error(apiErrorMessage(error, 'Could not verify your session.'));
      return of(true);
    }),
  );
};
