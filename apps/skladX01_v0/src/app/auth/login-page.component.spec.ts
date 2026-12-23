import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { LoginPageComponent, safeReturnUrl } from './login-page.component';

describe('LoginPageComponent', () => {
  let fixture: ComponentFixture<LoginPageComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  function fill(login: string, password: string): void {
    const inputs = fixture.nativeElement.querySelectorAll(
      'input',
    ) as NodeListOf<HTMLInputElement>;
    inputs[0].value = login;
    inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = password;
    inputs[1].dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  it('отправляет логин и пароль и переходит в клиентов', () => {
    const router = TestBed.inject(Router);
    const navigate = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    fill('admin', 'secret');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = httpMock.expectOne({
      url: '/api/auth/login',
      method: 'POST',
    });
    expect(request.request.body).toEqual({ логин: 'admin', пароль: 'secret' });
    request.flush({
      id: 'u1',
      имя: 'Администратор',
      роли: ['Администратор'],
    });
    httpMock.expectOne('/api/counterparties/permissions').flush({});
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith('/clients');
  });

  it('показывает ошибку неверного пароля', () => {
    fill('admin', 'wrong');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    httpMock.expectOne('/api/auth/login').flush(
      { error: 'Неверный логин или пароль.' },
      { status: 401, statusText: 'Unauthorized' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Неверный логин или пароль',
    );
  });

  it('требует заполнить оба поля', () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Укажите логин и пароль');
  });

  it('принимает только безопасный внутренний returnUrl', () => {
    expect(safeReturnUrl('/stock?warehouseId=1')).toBe('/stock?warehouseId=1');
    expect(safeReturnUrl(null)).toBe('/clients');
    expect(safeReturnUrl('')).toBe('/clients');
    expect(safeReturnUrl('https://evil.example/')).toBe('/clients');
    expect(safeReturnUrl('//evil.example/')).toBe('/clients');
    expect(safeReturnUrl('/\\evil')).toBe('/clients');
    expect(safeReturnUrl('/login?returnUrl=/stock')).toBe('/clients');
  });
});
