import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { AuthService } from '../shared/auth.service';
import { UserCreateDialogComponent } from './user-create-dialog.component';
import { UserResetPasswordDialogComponent } from './user-reset-password-dialog.component';
import { UsersAdminComponent } from './users-admin.component';

const USERS = [
  {
    id: 'u-admin',
    логин: 'admin',
    имя: 'Администратор',
    email: 'admin@example.test',
    роли: ['Администратор'],
    заблокирован: false,
    блокировкаДо: null,
    сотрудникId: 10,
    датаСоздания: '2026-12-18T10:00:00Z',
  },
  {
    id: 'u-keeper',
    логин: 'manager',
    имя: 'Кладовщик',
    email: null,
    роли: ['Кладовщик'],
    заблокирован: true,
    блокировкаДо: '2126-12-18T10:00:00Z',
    сотрудникId: 11,
    датаСоздания: '2026-12-18T10:00:00Z',
  },
];

describe('UsersAdminComponent', () => {
  let fixture: ComponentFixture<UsersAdminComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UsersAdminComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    TestBed.inject(AuthService).user.set({
      id: 'u-admin',
      name: 'Администратор',
      roles: ['Администратор'],
    });
    fixture = TestBed.createComponent(UsersAdminComponent);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  function flushUsers(users: unknown[] = USERS): void {
    httpMock.expectOne('/api/users').flush(users);
    fixture.detectChanges();
  }

  it('загружает и показывает таблицу пользователей с ролями и статусом', () => {
    flushUsers();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Пользователи');
    expect(text).toContain('admin');
    expect(text).toContain('manager');
    expect(text).toContain('(вы)');
    expect(text).toContain('Администратор');
    expect(text).toContain('Активен');
    expect(text).toContain('Заблокирован');
  });

  it('показывает отказ 403 для не-администратора', () => {
    httpMock.expectOne('/api/users').flush(
      { error: 'Управление пользователями доступно только администратору.' },
      { status: 403, statusText: 'Forbidden' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Управление пользователями доступно только администратору',
    );
  });

  it('создаёт пользователя через модальное окно', () => {
    flushUsers();

    (fixture.nativeElement.querySelector(
      '.users-admin__primary',
    ) as HTMLButtonElement).click();
    fixture.detectChanges();

    const dialog = fixture.debugElement
      .query(By.directive(UserCreateDialogComponent))
      .componentInstance as UserCreateDialogComponent;

    dialog.submitted.emit({
      login: 'klad1',
      email: 'klad1@example.test',
      password: 'pass',
      role: 'Кладовщик',
      name: 'Иван Кладовщик',
      employeeId: null,
    });
    fixture.detectChanges();

    const request = httpMock.expectOne('/api/users');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      логин: 'klad1',
      email: 'klad1@example.test',
      пароль: 'pass',
      роль: 'Кладовщик',
      фио: 'Иван Кладовщик',
      сотрудникId: null,
    });
    request.flush({
      id: 'u-new',
      логин: 'klad1',
      имя: 'Иван Кладовщик',
      email: 'klad1@example.test',
      роли: ['Кладовщик'],
      заблокирован: false,
      сотрудникId: 12,
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.createOpen()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('klad1');
  });

  it('показывает ошибку 409 в окне создания', () => {
    flushUsers();

    fixture.componentInstance.openCreateDialog();
    fixture.detectChanges();

    const dialog = fixture.debugElement
      .query(By.directive(UserCreateDialogComponent))
      .componentInstance as UserCreateDialogComponent;
    dialog.submitted.emit({
      login: 'admin',
      email: null,
      password: 'pass',
      role: 'Кладовщик',
      name: null,
      employeeId: null,
    });
    fixture.detectChanges();

    httpMock.expectOne('/api/users').flush(
      { error: 'Пользователь с логином «admin» уже существует.' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('уже существует');
    expect(fixture.componentInstance.createOpen()).toBe(true);
  });

  it('меняет роль через PUT и показывает ошибку 400', () => {
    flushUsers();

    const rows = fixture.nativeElement.querySelectorAll(
      '.users-admin__table tbody tr',
    ) as NodeListOf<HTMLTableRowElement>;
    const keeperRow = rows[1];
    const adminButton = keeperRow.querySelector(
      '.users-admin__role-btn',
    ) as HTMLButtonElement;
    expect(adminButton.disabled).toBe(false);

    adminButton.click();
    fixture.detectChanges();

    const request = httpMock.expectOne({
      url: '/api/users/u-keeper/role',
      method: 'PUT',
    });
    expect(request.request.body).toEqual({ роль: 'Администратор' });
    request.flush(
      { error: 'Нельзя снять роль администратора с последнего администратора.' },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Нельзя снять роль администратора с последнего администратора',
    );
    expect(fixture.componentInstance.actionError()).not.toBeNull();

    adminButton.click();
    fixture.detectChanges();
    httpMock.expectOne({ url: '/api/users/u-keeper/role', method: 'PUT' }).flush({
      ...USERS[1],
      роли: ['Администратор'],
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.users()[1].roles).toEqual([
      'Администратор',
    ]);
  });

  it('сбрасывает пароль через модальное окно', () => {
    flushUsers();

    const resetButtons = fixture.nativeElement.querySelectorAll(
      '.users-admin__reset',
    ) as NodeListOf<HTMLButtonElement>;
    resetButtons[1].click();
    fixture.detectChanges();

    const dialog = fixture.debugElement
      .query(By.directive(UserResetPasswordDialogComponent))
      .componentInstance as UserResetPasswordDialogComponent;

    dialog.submitted.emit('newpass');
    fixture.detectChanges();

    const request = httpMock.expectOne({
      url: '/api/users/u-keeper/reset-password',
      method: 'POST',
    });
    expect(request.request.body).toEqual({ новыйПароль: 'newpass' });
    request.flush(USERS[1]);
    fixture.detectChanges();

    expect(fixture.componentInstance.resetTarget()).toBeNull();
  });

  it('блокирует и разблокирует пользователя через PUT status', () => {
    flushUsers();

    const checkboxes = fixture.nativeElement.querySelectorAll(
      '.users-admin__switch input',
    ) as NodeListOf<HTMLInputElement>;
    expect(checkboxes[0].disabled).toBe(true);
    expect(checkboxes[1].disabled).toBe(false);
    expect(checkboxes[1].checked).toBe(false);

    checkboxes[1].click();
    fixture.detectChanges();

    const request = httpMock.expectOne({
      url: '/api/users/u-keeper/status',
      method: 'PUT',
    });
    expect(request.request.body).toEqual({ заблокирован: false });
    request.flush({ ...USERS[1], заблокирован: false, блокировкаДо: null });
    fixture.detectChanges();

    expect(fixture.componentInstance.users()[1].blocked).toBe(false);
  });

  it('блокирует действия над собственной ролью и статусом', () => {
    flushUsers();

    const rows = fixture.nativeElement.querySelectorAll(
      '.users-admin__table tbody tr',
    ) as NodeListOf<HTMLTableRowElement>;
    const selfRoleButtons = rows[0].querySelectorAll(
      '.users-admin__role-btn',
    ) as NodeListOf<HTMLButtonElement>;
    const selfCheckbox = rows[0].querySelector(
      '.users-admin__switch input',
    ) as HTMLInputElement;

    expect(Array.from(selfRoleButtons).every((button) => button.disabled)).toBe(
      true,
    );
    expect(selfCheckbox.disabled).toBe(true);
  });
});
