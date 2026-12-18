import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { catchError, of } from 'rxjs';

import { apiErrorMessage } from '../shared/api-error';
import { CounterpartyAccessService } from '../shared/counterparty-access.service';

interface ISettingsApi {
  разрешитьКлиентов?: boolean;
  разрешитьПоставщиков?: boolean;
}

const API = '/api/counterparties/settings';

/**
 * Админ → Доступ к контрагентам: два флага разрешают кладовщику создавать
 * новых клиентов/поставщиков. Администратор всегда может создавать и
 * редактировать карточки; редактирование кладовщику недоступно.
 */
@Component({
  selector: 'app-counterparty-settings',
  imports: [RouterModule],
  templateUrl: './counterparty-settings.component.html',
  styleUrl: './counterparty-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CounterpartySettingsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly access = inject(CounterpartyAccessService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly saved = signal(false);
  readonly allowClients = signal(true);
  readonly allowSuppliers = signal(true);

  ngOnInit(): void {
    this.load();
  }

  setAllowClients(event: Event): void {
    this.allowClients.set((event.target as HTMLInputElement).checked);
    this.saved.set(false);
  }

  setAllowSuppliers(event: Event): void {
    this.allowSuppliers.set((event.target as HTMLInputElement).checked);
    this.saved.set(false);
  }

  save(): void {
    if (this.saving()) {
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    this.saved.set(false);

    this.http
      .put<ISettingsApi>(API, {
        разрешитьКлиентов: this.allowClients(),
        разрешитьПоставщиков: this.allowSuppliers(),
      })
      .subscribe({
        next: (settings) => {
          this.saving.set(false);
          this.applySettings(settings);
          this.saved.set(true);
          this.access.refresh();
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.error.set(
            this.describeError(error, 'Не удалось сохранить настройки.'),
          );
        },
      });
  }

  retry(): void {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.http
      .get<ISettingsApi>(API)
      .pipe(
        catchError((error: unknown) => {
          this.error.set(
            this.describeError(error, 'Не удалось загрузить настройки.'),
          );
          return of(null);
        }),
      )
      .subscribe((settings) => {
        if (settings) {
          this.applySettings(settings);
        }

        this.loading.set(false);
      });
  }

  private applySettings(settings: ISettingsApi): void {
    this.allowClients.set(settings.разрешитьКлиентов !== false);
    this.allowSuppliers.set(settings.разрешитьПоставщиков !== false);
  }

  private describeError(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) {
        return 'Требуется вход администратора.';
      }

      if (error.status === 403) {
        return 'Настройки доступны только администратору.';
      }
    }

    return apiErrorMessage(error, fallback);
  }
}
