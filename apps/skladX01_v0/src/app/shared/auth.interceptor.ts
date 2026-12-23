import { HttpErrorResponse } from '@angular/common/http';
import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { AuthStateService } from './auth-state.service';

const EXEMPT_PREFIXES = [
  '/api/auth/',
  '/api/counterparties/permissions',
  '/api/llm/status',
];

function isExempt(url: string): boolean {
  return EXEMPT_PREFIXES.some((prefix) => url.startsWith(prefix));
}

/**
 * При 401 на защищённом API сбрасывает состояние пользователя и ведёт на
 * /login с returnUrl. Публичные запросы и permissions исключены, чтобы
 * загрузка приложения и страница входа не зацикливались.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const router = inject(Router);
  const session = inject(AuthStateService);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !isExempt(request.url)
      ) {
        session.clear();

        const returnUrl = router.url;

        if (!returnUrl.startsWith('/login')) {
          void router.navigate(['/login'], {
            queryParams:
              returnUrl && returnUrl !== '/'
                ? { returnUrl }
                : undefined,
          });
        }
      }

      return throwError(() => error);
    }),
  );
};
