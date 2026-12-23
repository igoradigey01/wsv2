import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { AuthStateService } from './auth-state.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let navigate: jest.Mock;
  let state: AuthStateService;

  beforeEach(() => {
    navigate = jest.fn();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        {
          provide: Router,
          useValue: { url: '/stock', navigate },
        },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    state = TestBed.inject(AuthStateService);
    state.setUser({ id: 'u1', name: 'Кладовщик', roles: ['Кладовщик'] });
  });

  afterEach(() => httpMock.verify());

  it('при 401 на защищённом API сбрасывает пользователя и ведёт на /login', () => {
    let status: number | undefined;

    http.get('/api/clients').subscribe({
      error: (error: { status?: number }) => {
        status = error.status;
      },
    });

    httpMock
      .expectOne('/api/clients')
      .flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe(401);
    expect(state.user()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/stock' },
    });
  });

  it('не редиректит на 401 от публичного permissions', () => {
    http
      .get('/api/counterparties/permissions')
      .subscribe({ error: () => undefined });

    httpMock
      .expectOne('/api/counterparties/permissions')
      .flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(state.user()).not.toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });
});
