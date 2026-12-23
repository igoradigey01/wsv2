import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { ClientsPageComponent } from './clients-page.component';
import { ClientFormDialogComponent } from './client-form-dialog.component';

@Component({ template: '' })
class DummyRouteComponent {}

const CLIENTS = [
  { id: 1, псевдоним: 'Ромашка', фио: 'Иванов', телефон: '123', город: 'Туапсе', пределКредита: 1000, активен: true },
];

describe('ClientsPageComponent', () => {
  let fixture: ComponentFixture<ClientsPageComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClientsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'clients/:id', component: DummyRouteComponent },
        ]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ClientsPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  function flushPermissions(canCreateClients = true): void {
    httpMock.expectOne('/api/counterparties/permissions').flush({
      можноСоздаватьКлиентов: canCreateClients,
    });
    fixture.detectChanges();
  }

  it('показывает кнопку «Новый клиент» и создаёт клиента', () => {
    flushPermissions();
    httpMock.expectOne('/api/clients?sort=alias&dir=asc').flush(CLIENTS);

    const button = fixture.nativeElement.querySelector(
      '.create-btn',
    ) as HTMLButtonElement;
    expect(button.textContent).toContain('Новый клиент');
    button.click();
    fixture.detectChanges();

    const dialog = fixture.debugElement
      .query(By.directive(ClientFormDialogComponent))
      .componentInstance as ClientFormDialogComponent;

    dialog.submitted.emit({
      alias: 'Лютик',
      fullName: 'Петров Пётр',
      phone: '89180000000',
      city: 'Туапсе',
      creditLimit: 5000,
      active: true,
    });
    fixture.detectChanges();

    const request = httpMock.expectOne({ url: '/api/clients', method: 'POST' });
    expect(request.request.body).toEqual({
      псевдоним: 'Лютик',
      фио: 'Петров Пётр',
      телефон: '89180000000',
      город: 'Туапсе',
      пределКредита: 5000,
      активен: true,
    });
    request.flush({
      id: 2,
      псевдоним: 'Лютик',
      фио: 'Петров Пётр',
      телефон: '89180000000',
      город: 'Туапсе',
      пределКредита: 5000,
      активен: true,
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.formOpen()).toBe(false);
  });

  it('скрывает кнопку «Новый клиент» без права', () => {
    flushPermissions(false);
    httpMock.expectOne('/api/clients?sort=alias&dir=asc').flush(CLIENTS);

    expect(fixture.nativeElement.querySelector('.create-btn')).toBeNull();
  });

  it('показывает ошибку сервера при создании дубля', () => {
    flushPermissions();
    httpMock.expectOne('/api/clients?sort=alias&dir=asc').flush(CLIENTS);

    (fixture.nativeElement.querySelector('.create-btn') as HTMLButtonElement).click();
    fixture.detectChanges();

    const dialog = fixture.debugElement
      .query(By.directive(ClientFormDialogComponent))
      .componentInstance as ClientFormDialogComponent;
    dialog.submitted.emit({
      alias: 'ромашка',
      fullName: 'Иванов',
      phone: '123',
      city: 'Туапсе',
      creditLimit: 1000,
      active: true,
    });
    fixture.detectChanges();

    httpMock.expectOne({ url: '/api/clients', method: 'POST' }).flush(
      { error: 'Клиент с псевдонимом «ромашка» уже существует.' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('уже существует');
    expect(fixture.componentInstance.formOpen()).toBe(true);
  });
});
