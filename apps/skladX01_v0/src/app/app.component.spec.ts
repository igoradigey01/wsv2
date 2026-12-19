import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AppComponent } from './app.component';
import { appRoutes } from './app.routes';

const STATUS = {
  local: {
    enabled: true,
    available: true,
    baseUrl: 'http://10.42.0.100:11434',
    model: 'gemma4:e4b',
  },
  cloud: {
    enabled: false,
    available: false,
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-flash',
  },
  internet: true,
  state: 'local',
  checkedAtUtc: '2026-11-28T10:00:00Z',
};

describe('AppComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter(appRoutes),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function flushStartup(
    user: Record<string, unknown> | null = null,
    permissions: Record<string, boolean> = {},
  ): void {
    if (user) {
      httpMock.expectOne('/api/auth/me').flush(user);
    } else {
      httpMock
        .expectOne('/api/auth/me')
        .flush(null, { status: 401, statusText: 'Unauthorized' });
    }

    if (Object.keys(permissions).length > 0) {
      httpMock.expectOne('/api/counterparties/permissions').flush(permissions);
    } else {
      httpMock
        .expectOne('/api/counterparties/permissions')
        .flush(null, { status: 401, statusText: 'Unauthorized' });
    }

    httpMock
      .expectOne((request) => request.url.endsWith('/api/llm/status'))
      .flush(STATUS);
  }

  it('создаётся и показывает индикатор LLM', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    flushStartup();
    fixture.detectChanges();

    const indicator = (fixture.nativeElement as HTMLElement).querySelector(
      'app-llm-status-indicator',
    );

    expect(fixture.componentInstance).toBeTruthy();
    expect(indicator).not.toBeNull();
  });

  it('держит хост предпросмотра печати рядом с роутером', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    flushStartup();

    const host = (fixture.nativeElement as HTMLElement).querySelector(
      'app-print-preview',
    );

    expect(host).not.toBeNull();
  });

  it('показывает имя пользователя и пункт «Контрагенты» администратору', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    flushStartup(
      { id: 'u1', имя: 'Админ Тестовый', роли: ['Администратор'] },
      { администратор: true },
    );
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Админ Тестовый');
    expect(text).toContain('Выйти');
    expect(text).toContain('Контрагенты');
    expect(text).toContain('Пользователи');
  });

  it('показывает кладовщику рабочие разделы, но не меню «Админ»', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    flushStartup(
      { id: 'u2', имя: 'Кладовщик Тестовый', роли: ['Кладовщик'] },
      { кладовщик: true },
    );
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Кладовщик Тестовый');
    expect(text).toContain('Клиенты');
    expect(text).toContain('Поставщики');
    expect(text).toContain('Ревизии');
    expect(text).toContain('Остатки');
    expect(text).toContain('Справка');
    expect(text).not.toContain('Админ');
    expect(text).not.toContain('Пользователи');
    expect(text).not.toContain('Контрагенты');
  });

  it('не показывает рабочие ссылки и админ-меню без входа', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    flushStartup(null, {});
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Войти');
    expect(text).toContain('Справка');
    expect(text).not.toContain('Клиенты');
    expect(text).not.toContain('Пользователи');
    expect(text).not.toContain('Админ');
  });
});
