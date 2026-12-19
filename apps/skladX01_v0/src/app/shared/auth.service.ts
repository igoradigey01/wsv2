import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable } from '@angular/core';
import { catchError, finalize, map, of, shareReplay, tap } from 'rxjs';
import type { Observable } from 'rxjs';

import { AuthStateService } from './auth-state.service';
import type { IAuthUser } from './auth-state.service';
import { CounterpartyAccessService } from './counterparty-access.service';

export type { IAuthUser } from './auth-state.service';

interface IAuthUserApi {
  id?: string;
  имя?: string;
  роли?: string[];
}

const ADMIN_ROLE = 'Администратор';

function mapUser(raw: IAuthUserApi): IAuthUser {
  return {
    id: raw.id ?? '',
    name: raw.имя ?? '',
    roles: raw.роли ?? [],
  };
}

/** Минимальный вход по cookie ASP.NET Identity (логин/пароль). */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly access = inject(CounterpartyAccessService);
  private readonly state = inject(AuthStateService);

  readonly user = this.state.user;
  readonly loaded = this.state.loaded;
  readonly isAdmin = computed(
    () => this.user()?.roles.includes(ADMIN_ROLE) ?? false,
  );

  private loadRequest?: Observable<IAuthUser | null>;

  /** Загружает /api/auth/me один раз; повторные вызовы ждут тот же запрос. */
  ensureLoaded(): Observable<IAuthUser | null> {
    if (this.loaded()) {
      return of(this.user());
    }

    if (!this.loadRequest) {
      this.loadRequest = this.http.get<IAuthUserApi>('/api/auth/me').pipe(
        map(mapUser),
        tap((user) => this.state.setUser(user)),
        catchError(() => {
          this.state.clear();
          return of<IAuthUser | null>(null);
        }),
        finalize(() => {
          this.loadRequest = undefined;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }

    return this.loadRequest;
  }

  loadCurrentUser(): void {
    this.ensureLoaded().subscribe();
  }

  login(login: string, password: string): Observable<IAuthUser> {
    return this.http
      .post<IAuthUserApi>('/api/auth/login', {
        логин: login,
        пароль: password,
      })
      .pipe(
        map(mapUser),
        tap((user) => {
          this.state.setUser(user);
          this.access.refresh();
        }),
      );
  }

  logout(): Observable<void> {
    return this.http.post('/api/auth/logout', {}).pipe(
      catchError(() => of(null)),
      tap(() => {
        this.state.clear();
        this.access.reset();
      }),
      map(() => undefined),
    );
  }
}
