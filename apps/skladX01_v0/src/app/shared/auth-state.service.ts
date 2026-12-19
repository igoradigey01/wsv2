import { Injectable, signal } from '@angular/core';

export interface IAuthUser {
  id: string;
  name: string;
  roles: string[];
}

/**
 * Состояние сессии без HttpClient: доступно guard'ам и HTTP-интерцептору
 * без циклической зависимости с AuthService.
 */
@Injectable({ providedIn: 'root' })
export class AuthStateService {
  readonly user = signal<IAuthUser | null>(null);
  readonly loaded = signal(false);

  setUser(user: IAuthUser): void {
    this.user.set(user);
    this.loaded.set(true);
  }

  clear(): void {
    this.user.set(null);
    this.loaded.set(true);
  }
}
