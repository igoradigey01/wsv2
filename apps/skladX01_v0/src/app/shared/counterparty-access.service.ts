import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { catchError, of } from 'rxjs';

export interface ICounterpartyPermissions {
  isAdmin: boolean;
  isStorekeeper: boolean;
  canCreateClients: boolean;
  canCreateSuppliers: boolean;
  canEditClients: boolean;
  canEditSuppliers: boolean;
}

interface ICounterpartyPermissionsApi {
  администратор?: boolean;
  кладовщик?: boolean;
  можноСоздаватьКлиентов?: boolean;
  можноСоздаватьПоставщиков?: boolean;
  можноРедактироватьКлиентов?: boolean;
  можноРедактироватьПоставщиков?: boolean;
}

const EMPTY: ICounterpartyPermissions = {
  isAdmin: false,
  isStorekeeper: false,
  canCreateClients: false,
  canCreateSuppliers: false,
  canEditClients: false,
  canEditSuppliers: false,
};

export function mapPermissions(
  raw: ICounterpartyPermissionsApi,
): ICounterpartyPermissions {
  return {
    isAdmin: raw.администратор === true,
    isStorekeeper: raw.кладовщик === true,
    canCreateClients: raw.можноСоздаватьКлиентов === true,
    canCreateSuppliers: raw.можноСоздаватьПоставщиков === true,
    canEditClients: raw.можноРедактироватьКлиентов === true,
    canEditSuppliers: raw.можноРедактироватьПоставщиков === true,
  };
}

/**
 * Эффективные права текущего пользователя на контрагентов.
 * Запросы без входа (401) и ошибки трактуются как отсутствие прав —
 * интерфейс просто не показывает кнопки создания/редактирования.
 */
@Injectable({ providedIn: 'root' })
export class CounterpartyAccessService {
  private readonly http = inject(HttpClient);

  readonly permissions = signal<ICounterpartyPermissions>(EMPTY);
  readonly loaded = signal(false);

  private inFlight = false;
  private version = 0;

  ensureLoaded(): void {
    if (this.loaded() || this.inFlight) {
      return;
    }

    this.load();
  }

  refresh(): void {
    this.loaded.set(false);
    this.load();
  }

  reset(): void {
    this.version += 1;
    this.inFlight = false;
    this.permissions.set(EMPTY);
    this.loaded.set(false);
  }

  private load(): void {
    const version = ++this.version;
    this.inFlight = true;

    this.http
      .get<ICounterpartyPermissionsApi>('/api/counterparties/permissions')
      .pipe(catchError(() => of<ICounterpartyPermissionsApi>({})))
      .subscribe((raw) => {
        if (version !== this.version) {
          return;
        }

        this.inFlight = false;
        this.permissions.set(mapPermissions(raw));
        this.loaded.set(true);
      });
  }
}
