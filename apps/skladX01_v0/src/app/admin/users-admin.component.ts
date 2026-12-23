import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterModule } from '@angular/router';

import { apiErrorMessage } from '../shared/api-error';
import { AuthService } from '../shared/auth.service';
import { ToastService } from '../shared/toast.service';
import { UserCreateDialogComponent } from './user-create-dialog.component';
import { UserResetPasswordDialogComponent } from './user-reset-password-dialog.component';
import { ADMIN_ROLE, STOREKEEPER_ROLE, UsersService } from './users.service';
import type { ICreateUserRequest, IUserAccount } from './users.service';

/**
 * Админ → Пользователи: список учётных записей HRDB, создание, смена роли,
 * сброс пароля и блокировка. Доступно только администратору (проверяет сервер).
 */
@Component({
  selector: 'app-users-admin',
  imports: [
    RouterModule,
    UserCreateDialogComponent,
    UserResetPasswordDialogComponent,
  ],
  templateUrl: './users-admin.component.html',
  styleUrl: './users-admin.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersAdminComponent implements OnInit {
  private readonly usersService = inject(UsersService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly users = signal<IUserAccount[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly rowSavingId = signal<string | null>(null);

  readonly createOpen = signal(false);
  readonly createSaving = signal(false);
  readonly createError = signal<string | null>(null);

  readonly resetTarget = signal<IUserAccount | null>(null);
  readonly resetSaving = signal(false);
  readonly resetError = signal<string | null>(null);

  readonly roles = [ADMIN_ROLE, STOREKEEPER_ROLE];

  readonly currentUserId = computed(() => this.auth.user()?.id ?? null);
  readonly adminCount = computed(
    () => this.users().filter((user) => user.roles.includes(ADMIN_ROLE)).length,
  );

  ngOnInit(): void {
    this.load();
  }

  retry(): void {
    this.load();
  }

  openCreateDialog(): void {
    this.createError.set(null);
    this.createOpen.set(true);
  }

  closeCreateDialog(): void {
    if (this.createSaving()) {
      return;
    }

    this.createOpen.set(false);
    this.createError.set(null);
  }

  submitCreate(payload: ICreateUserRequest): void {
    if (this.createSaving()) {
      return;
    }

    this.createSaving.set(true);
    this.createError.set(null);

    this.usersService.create(payload).subscribe({
      next: (created) => {
        this.createSaving.set(false);
        this.createOpen.set(false);
        this.users.update((users) => [...users, created]);
        this.toast.show(`Пользователь ${created.login} создан.`);
      },
      error: (error: unknown) => {
        this.createSaving.set(false);
        this.createError.set(
          this.describeError(error, 'Не удалось создать пользователя.'),
        );
      },
    });
  }

  openResetDialog(user: IUserAccount): void {
    this.resetError.set(null);
    this.resetTarget.set(user);
  }

  closeResetDialog(): void {
    if (this.resetSaving()) {
      return;
    }

    this.resetTarget.set(null);
    this.resetError.set(null);
  }

  submitReset(password: string): void {
    const target = this.resetTarget();

    if (target === null || this.resetSaving()) {
      return;
    }

    this.resetSaving.set(true);
    this.resetError.set(null);

    this.usersService.resetPassword(target.id, password).subscribe({
      next: () => {
        this.resetSaving.set(false);
        this.resetTarget.set(null);
        this.toast.show(`Пароль пользователя ${target.login} изменён.`);
      },
      error: (error: unknown) => {
        this.resetSaving.set(false);
        this.resetError.set(
          this.describeError(error, 'Не удалось сбросить пароль.'),
        );
      },
    });
  }

  isSelf(user: IUserAccount): boolean {
    return this.currentUserId() === user.id;
  }

  isRoleLocked(user: IUserAccount, role: string): boolean {
    if (this.isSelf(user)) {
      return true;
    }

    if (
      role !== ADMIN_ROLE &&
      user.roles.includes(ADMIN_ROLE) &&
      this.adminCount() <= 1
    ) {
      return true;
    }

    return false;
  }

  changeRole(user: IUserAccount, role: string): void {
    if (
      user.roles.includes(role) ||
      this.rowSavingId() !== null ||
      this.isRoleLocked(user, role)
    ) {
      return;
    }

    this.rowSavingId.set(user.id);
    this.actionError.set(null);

    this.usersService.changeRole(user.id, role).subscribe({
      next: (updated) => {
        this.rowSavingId.set(null);
        this.replaceUser(updated);
        this.toast.show(`Роль пользователя ${updated.login} изменена.`);
      },
      error: (error: unknown) => {
        this.rowSavingId.set(null);
        this.actionError.set(
          this.describeError(error, 'Не удалось изменить роль.'),
        );
      },
    });
  }

  changeStatus(user: IUserAccount, event: Event): void {
    const input = event.target as HTMLInputElement;
    const blocked = !input.checked;

    if (this.isSelf(user) || this.rowSavingId() !== null) {
      input.checked = !input.checked;
      return;
    }

    this.rowSavingId.set(user.id);
    this.actionError.set(null);

    this.usersService.setStatus(user.id, blocked).subscribe({
      next: (updated) => {
        this.rowSavingId.set(null);
        this.replaceUser(updated);
        this.toast.show(
          updated.blocked
            ? `Пользователь ${updated.login} заблокирован.`
            : `Пользователь ${updated.login} разблокирован.`,
        );
      },
      error: (error: unknown) => {
        this.rowSavingId.set(null);
        input.checked = !input.checked;
        this.actionError.set(
          this.describeError(error, 'Не удалось изменить статус.'),
        );
      },
    });
  }

  private replaceUser(updated: IUserAccount): void {
    this.users.update((users) =>
      users.map((user) => (user.id === updated.id ? updated : user)),
    );
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.actionError.set(null);

    this.usersService.list().subscribe({
      next: (users) => {
        this.users.set(users);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(
          this.describeError(
            error,
            'Не удалось загрузить пользователей. Проверьте SkladApi.',
          ),
        );
      },
    });
  }

  private describeError(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) {
        return 'Требуется вход администратора.';
      }

      if (error.status === 403) {
        return 'Управление пользователями доступно только администратору.';
      }
    }

    return apiErrorMessage(error, fallback);
  }
}
