import { inject } from '@angular/core';
import { Router } from '@angular/router';
import type { CanActivateFn, UrlTree } from '@angular/router';
import { map } from 'rxjs';
import type { Observable } from 'rxjs';

import { AuthService } from './auth.service';
import type { IAuthUser } from './auth.service';

const ADMIN_ROLE = 'Администратор';

function loginTree(router: Router, returnUrl: string): UrlTree {
  return router.createUrlTree(['/login'], {
    queryParams: { returnUrl },
  });
}

function isAdmin(user: IAuthUser): boolean {
  return user.roles.includes(ADMIN_ROLE);
}

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const check = (user: IAuthUser | null): boolean | UrlTree =>
    user ? true : loginTree(router, state.url);

  if (auth.loaded()) {
    return check(auth.user());
  }

  return auth.ensureLoaded().pipe(map(check));
};

export const adminGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const check = (user: IAuthUser | null): boolean | UrlTree => {
    if (!user) {
      return loginTree(router, state.url);
    }

    return isAdmin(user) ? true : router.createUrlTree(['/clients']);
  };

  if (auth.loaded()) {
    return check(auth.user());
  }

  return auth.ensureLoaded().pipe(
    map(check),
  ) as Observable<boolean | UrlTree>;
};
