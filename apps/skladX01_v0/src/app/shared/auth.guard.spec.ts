import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import type {
  ActivatedRouteSnapshot,
  CanActivateFn,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Observable } from 'rxjs';

import { adminGuard, authGuard } from './auth.guard';
import { AuthStateService } from './auth-state.service';

type GuardValue = boolean | UrlTree | Observable<boolean | UrlTree>;

describe('auth guards', () => {
  let state: AuthStateService;
  let router: Router;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });

    state = TestBed.inject(AuthStateService);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function runGuard(guard: CanActivateFn, url = '/stock'): GuardValue {
    return TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    ) as GuardValue;
  }

  function serialize(result: GuardValue): string {
    expect(result instanceof Object).toBe(true);
    return router.serializeUrl(result as UrlTree);
  }

  it('ведёт анонима на /login с returnUrl', () => {
    state.clear();

    expect(serialize(runGuard(authGuard, '/stock?warehouseId=1'))).toBe(
      '/login?returnUrl=%2Fstock%3FwarehouseId%3D1',
    );
    expect(serialize(runGuard(adminGuard, '/admin/users'))).toBe(
      '/login?returnUrl=%2Fadmin%2Fusers',
    );
  });

  it('пускает кладовщика в рабочие разделы, но не в админку', () => {
    state.setUser({
      id: 'u2',
      name: 'Кладовщик',
      roles: ['Кладовщик'],
    });

    expect(runGuard(authGuard, '/revisions')).toBe(true);
    expect(serialize(runGuard(adminGuard, '/admin/users'))).toBe('/clients');
  });

  it('пускает администратора в админку', () => {
    state.setUser({
      id: 'u1',
      name: 'Администратор',
      roles: ['Администратор'],
    });

    expect(runGuard(authGuard, '/admin/users')).toBe(true);
    expect(runGuard(adminGuard, '/admin/users')).toBe(true);
  });

  it('ждёт однократную загрузку /api/auth/me при параллельных guard', async () => {
    const first = firstValueFrom(
      runGuard(authGuard, '/clients') as Observable<boolean | UrlTree>,
    );
    const second = firstValueFrom(
      runGuard(adminGuard, '/admin/users') as Observable<boolean | UrlTree>,
    );

    httpMock.expectOne('/api/auth/me').flush({
      id: 'u1',
      имя: 'Администратор',
      роли: ['Администратор'],
    });

    await expect(Promise.all([first, second])).resolves.toEqual([true, true]);
  });
});
