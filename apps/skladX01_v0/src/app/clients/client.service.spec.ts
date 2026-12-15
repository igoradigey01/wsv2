import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ClientService } from './client.service';
import type { IClient } from './client.models';

describe('ClientService', () => {
  let service: ClientService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ClientService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(ClientService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('передаёт q, sort и dir в запрос списка', () => {
    service.getClients({ q: 'Туапсе', sort: 'phone', dir: 'desc' }).subscribe();

    const req = httpMock.expectOne(
      (request) =>
        request.url === '/api/clients' &&
        request.params.get('q') === 'Туапсе' &&
        request.params.get('sort') === 'phone' &&
        request.params.get('dir') === 'desc',
    );

    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('переводит кириллические ключи API в поля модели', () => {
    let clients: IClient[] = [];

    service
      .getClients({ sort: 'alias', dir: 'asc' })
      .subscribe((value) => (clients = value));

    const req = httpMock.expectOne((request) => request.url === '/api/clients');

    req.flush([
      {
        id: 3,
        псевдоним: 'левый',
        фио: 'none',
        телефон: '7777777',
        город: 'none',
        пределКредита: 0,
        активен: true,
      },
    ]);

    expect(clients).toEqual([
      {
        id: 3,
        alias: 'левый',
        fullName: 'none',
        phone: '7777777',
        city: 'none',
        creditLimit: 0,
        active: true,
      },
    ]);
  });

  it('запрашивает карточку клиента', () => {
    service.getSummary(14).subscribe();

    const req = httpMock.expectOne('/api/clients/14/summary');
    expect(req.request.method).toBe('GET');
    req.flush({});
  });

  it('запрашивает клиента по id', () => {
    service.getClient(14).subscribe();

    const req = httpMock.expectOne('/api/clients/14');
    expect(req.request.method).toBe('GET');
    req.flush({});
  });

  it('переводит метки расчёта в модель', () => {
    let marks: unknown[] = [];

    service.getMarks(14).subscribe((value) => (marks = value));

    const req = httpMock.expectOne('/api/clients/14/marks');
    req.flush([
      { id: 'd4', номер: 'R-000002', долг: -10300, комментарий: 'Аванс' },
    ]);

    expect(marks).toEqual([
      { id: 'd4', number: 'R-000002', debt: -10300, comment: 'Аванс' },
    ]);
  });

  it('переводит отгруженные товары в модель', () => {
    let products: unknown[] = [];

    service.getProducts('d4').subscribe((value) => (products = value));

    const req = httpMock.expectOne('/api/clients/marks/d4/products');
    req.flush([
      {
        id: 124,
        номер: '33',
        дата: '2023-10-23T00:00:00',
        сумма: 12750,
        сделкаId: 'd4',
      },
    ]);

    expect(products).toEqual([
      {
        id: 124,
        number: '33',
        date: '2023-10-23T00:00:00',
        amount: 12750,
        dealId: 'd4',
        edited: false,
      },
    ]);
  });

  it('переводит принятые деньги в модель', () => {
    let payments: unknown[] = [];

    service.getPayments('d4').subscribe((value) => (payments = value));

    const req = httpMock.expectOne('/api/clients/marks/d4/payments');
    req.flush([
      { id: 121, дата: '2023-10-23T00:00:00', сумма: 20000, сделкаId: 'd4' },
    ]);

    expect(payments).toEqual([
      {
        id: 121,
        date: '2023-10-23T00:00:00',
        amount: 20000,
        dealId: 'd4',
        paymentMethod: 1,
        documentNumber: null,
        comment: null,
        operationType: 1,
        edited: false,
      },
    ]);
  });

  it('ищет клиента по голосовому тексту', () => {    let candidates: unknown[] = [];

    service.voiceSearch('алишер из родников').subscribe((value) => (candidates = value));

    const request = httpMock.expectOne('/api/clients/voice-search');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ rawText: 'алишер из родников' });

    const candidate = {
      id: 33,
      alias: 'Алишер  Белоречка',
      fullName: 'none',
      phone: '89182507671',
      city: 'Родники',
      score: 95,
      matchedField: 'city',
    };

    request.flush([candidate]);

    expect(candidates).toEqual([candidate]);
  });

  it('читает строки накладной и переводит кириллические ключи', () => {
    let rows: unknown[] = [];

    service
      .getInvoiceRows('d4', 1201)
      .subscribe((value) => (rows = value));

    const request = httpMock.expectOne(
      '/api/clients/marks/d4/products/1201/rows',
    );
    expect(request.request.method).toBe('GET');

    request.flush([
      {
        id: 3753,
        номенклатураId: 171,
        номенклатура: 'Фанера 3 мм',
        единица: 'лист',
        количество: 15,
        цена: 330,
        сумма: 4950,
      },
    ]);

    expect(rows).toEqual([
      {
        id: 3753,
        nomenclatureId: 171,
        name: 'Фанера 3 мм',
        unit: 'лист',
        quantity: 15,
        price: 330,
        amount: 4950,
      },
    ]);
  });

  it('отправляет строки накладной кириллическими ключами', () => {
    service
      .updateInvoiceRows('d4', 1201, [
        { id: 3753, quantity: 16, price: 330 },
      ])
      .subscribe();

    const request = httpMock.expectOne('/api/clients/marks/d4/products/1201');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      строки: [{ id: 3753, количество: 16, цена: 330 }],
    });

    request.flush([]);
  });

  it('меняет только сумму платежа', () => {
    let payment: unknown = null;

    service
      .updatePayment('d4', 121, 10700)
      .subscribe((value) => (payment = value));

    const request = httpMock.expectOne('/api/clients/marks/d4/payments/121');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ сумма: 10700 });

    request.flush({
      id: 121,
      дата: '2023-10-23T00:00:00',
      сумма: 10700,
      сделкаId: 'd4',
    });

    expect(payment).toEqual({
      id: 121,
      date: '2023-10-23T00:00:00',
      amount: 10700,
      dealId: 'd4',
      paymentMethod: 1,
      documentNumber: null,
      comment: null,
      operationType: 1,
      edited: false,
    });
  });

  it('создаёт сделку клиента и переводит ответ в модель', () => {
    let mark: unknown = null;

    service
      .createMark(14, { номер: 'ДОГ-2026-01', комментарий: 'Первая сделка' })
      .subscribe((value) => (mark = value));

    const request = httpMock.expectOne('/api/clients/14/marks');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      номер: 'ДОГ-2026-01',
      комментарий: 'Первая сделка',
    });

    request.flush({
      id: 'd5',
      номер: 'ДОГ-2026-01',
      долг: 0,
      комментарий: 'Первая сделка',
    });

    expect(mark).toEqual({
      id: 'd5',
      number: 'ДОГ-2026-01',
      debt: 0,
      comment: 'Первая сделка',
    });
  });

  it('принимает деньги по сделке', () => {
    let payment: unknown = null;

    service
      .createPayment('d4', {
        дата: '2026-11-19',
        сумма: 1500,
        способОплаты: 2,
        номерДокумента: 'ПКО-1',
        комментарий: 'Оплата по счёту',
        возврат: false,
      })
      .subscribe((value) => (payment = value));

    const request = httpMock.expectOne('/api/clients/marks/d4/payments');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      дата: '2026-11-19',
      сумма: 1500,
      способОплаты: 2,
      номерДокумента: 'ПКО-1',
      комментарий: 'Оплата по счёту',
      возврат: false,
    });

    request.flush({
      id: 130,
      дата: '2026-11-19T00:00:00',
      сумма: 1500,
      сделкаId: 'd4',
      способОплаты: 2,
      номерДокумента: 'ПКО-1',
      комментарий: 'Оплата по счёту',
    });

    expect(payment).toEqual({
      id: 130,
      date: '2026-11-19T00:00:00',
      amount: 1500,
      dealId: 'd4',
      paymentMethod: 2,
      documentNumber: 'ПКО-1',
      comment: 'Оплата по счёту',
      operationType: 1,
      edited: false,
    });
  });
});
