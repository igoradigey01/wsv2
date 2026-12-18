import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  ViewChild,
  input,
  output,
  signal,
} from '@angular/core';

import { ADMIN_ROLE, STOREKEEPER_ROLE } from './users.service';
import type { ICreateUserRequest } from './users.service';

/** Окно создания пользователя в /admin/users. HTTP-запрос делает страница. */
@Component({
  selector: 'app-user-create-dialog',
  templateUrl: './user-create-dialog.component.html',
  styleUrl: '../shared/counterparty-form-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserCreateDialogComponent implements AfterViewInit {
  readonly saving = input(false);
  readonly error = input<string | null>(null);

  readonly submitted = output<ICreateUserRequest>();
  readonly cancelled = output<void>();

  @ViewChild('loginInput')
  private loginInput?: ElementRef<HTMLInputElement>;

  readonly login = signal('');
  readonly name = signal('');
  readonly email = signal('');
  readonly password = signal('');
  readonly role = signal<string>(STOREKEEPER_ROLE);
  readonly employeeId = signal('');
  readonly localError = signal<string | null>(null);

  readonly roles = [ADMIN_ROLE, STOREKEEPER_ROLE];

  ngAfterViewInit(): void {
    this.loginInput?.nativeElement.focus();
  }

  setLogin(event: Event): void {
    this.login.set((event.target as HTMLInputElement).value);
  }

  setName(event: Event): void {
    this.name.set((event.target as HTMLInputElement).value);
  }

  setEmail(event: Event): void {
    this.email.set((event.target as HTMLInputElement).value);
  }

  setPassword(event: Event): void {
    this.password.set((event.target as HTMLInputElement).value);
  }

  setRole(event: Event): void {
    this.role.set((event.target as HTMLSelectElement).value);
  }

  setEmployeeId(event: Event): void {
    this.employeeId.set((event.target as HTMLInputElement).value);
  }

  submit(event: Event): void {
    event.preventDefault();

    if (this.saving()) {
      return;
    }

    const login = this.login().trim();
    const name = this.name().trim();
    const email = this.email().trim();
    const password = this.password();
    const role = this.role();
    const employeeRaw = this.employeeId().trim();

    if (!login) {
      this.localError.set('Укажите логин.');
      return;
    }

    if (password.length < 4) {
      this.localError.set('Пароль должен содержать не менее 4 символов.');
      return;
    }

    if (role !== ADMIN_ROLE && role !== STOREKEEPER_ROLE) {
      this.localError.set('Выберите роль.');
      return;
    }

    let employeeId: number | null = null;
    if (employeeRaw) {
      const parsed = Number(employeeRaw);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        this.localError.set('ID сотрудника должен быть положительным числом.');
        return;
      }
      employeeId = parsed;
    }

    this.localError.set(null);

    this.submitted.emit({
      login,
      email: email || null,
      password,
      role,
      name: name || null,
      employeeId,
    });
  }

  cancel(): void {
    if (this.saving()) {
      return;
    }

    this.cancelled.emit();
  }

  onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cancel();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.cancel();
  }
}
