import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { catchError, map, of, tap } from 'rxjs';
import type { Observable } from 'rxjs';

import { CounterpartyAccessService } from './counterparty-access.service';

export interface IAuthUser {
  id: string;
  name: string;
  roles: string[];
}

interface IAuthUserApi {
  id?: string;
  имя?: string;
  роли?: string[];
}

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

  readonly user = signal<IAuthUser | null>(null);
  readonly loaded = signal(false);

  loadCurrentUser(): void {
    this.http
      .get<IAuthUserApi>('/api/auth/me')
      .pipe(
        map(mapUser),
        catchError(() => of<IAuthUser | null>(null)),
      )
      .subscribe((user) => {
        this.user.set(user);
        this.loaded.set(true);
      });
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
          this.user.set(user);
          this.loaded.set(true);
          this.access.refresh();
        }),
      );
  }

  logout(): void {
    this.http
      .post('/api/auth/logout', {})
      .pipe(catchError(() => of(null)))
      .subscribe(() => {
        this.user.set(null);
        this.loaded.set(true);
        this.access.refresh();
      });
  }
}
