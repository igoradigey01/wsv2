import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export const ADMIN_ROLE = 'Администратор';
export const STOREKEEPER_ROLE = 'Кладовщик';

export interface IUserAccount {
  id: string;
  login: string;
  name: string;
  email: string | null;
  roles: string[];
  blocked: boolean;
  lockoutEnd: string | null;
  employeeId: number | null;
  createdAt: string | null;
}

interface IUserApi {
  id?: string;
  логин?: string;
  имя?: string;
  email?: string | null;
  роли?: string[];
  заблокирован?: boolean;
  блокировкаДо?: string | null;
  сотрудникId?: number | null;
  датаСоздания?: string | null;
}

export interface ICreateUserRequest {
  login: string;
  email: string | null;
  password: string;
  role: string;
  name: string | null;
  employeeId: number | null;
}

export function mapUserAccount(raw: IUserApi): IUserAccount {
  return {
    id: raw.id ?? '',
    login: raw.логин ?? '',
    name: raw.имя ?? raw.логин ?? '',
    email: raw.email ?? null,
    roles: raw.роли ?? [],
    blocked: raw.заблокирован === true,
    lockoutEnd: raw.блокировкаДо ?? null,
    employeeId: raw.сотрудникId ?? null,
    createdAt: raw.датаСоздания ?? null,
  };
}

/** Запросы раздела /admin/users (только администратор). */
@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly http = inject(HttpClient);

  list(): Observable<IUserAccount[]> {
    return this.http
      .get<IUserApi[]>('/api/users')
      .pipe(map((users) => users.map(mapUserAccount)));
  }

  create(body: ICreateUserRequest): Observable<IUserAccount> {
    return this.http
      .post<IUserApi>('/api/users', {
        логин: body.login,
        email: body.email,
        пароль: body.password,
        роль: body.role,
        фио: body.name,
        сотрудникId: body.employeeId,
      })
      .pipe(map(mapUserAccount));
  }

  changeRole(id: string, role: string): Observable<IUserAccount> {
    return this.http
      .put<IUserApi>(`/api/users/${encodeURIComponent(id)}/role`, {
        роль: role,
      })
      .pipe(map(mapUserAccount));
  }

  resetPassword(id: string, password: string): Observable<IUserAccount> {
    return this.http
      .post<IUserApi>(
        `/api/users/${encodeURIComponent(id)}/reset-password`,
        { новыйПароль: password },
      )
      .pipe(map(mapUserAccount));
  }

  setStatus(id: string, blocked: boolean): Observable<IUserAccount> {
    return this.http
      .put<IUserApi>(`/api/users/${encodeURIComponent(id)}/status`, {
        заблокирован: blocked,
      })
      .pipe(map(mapUserAccount));
  }
}
