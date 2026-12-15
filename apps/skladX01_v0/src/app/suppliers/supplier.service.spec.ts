import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { SupplierService } from './supplier.service';

describe('SupplierService', () => {
  let service: SupplierService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        SupplierService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(SupplierService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('создаёт сделку поставщика и переводит ответ в модель', () => {
    let deal: unknown = null;

    service
      .createDeal(3, { номер: 'ДОГ-2026-01', комментарий: 'Новая поставка' })
      .subscribe((value) => (deal = value));

    const request = httpMock.expectOne('/api/suppliers/3/deals');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      номер: 'ДОГ-2026-01',
      комментарий: 'Новая поставка',
    });

    request.flush({
      id: 'p1',
      номер: 'ДОГ-2026-01',
      долг: 0,
      комментарий: 'Новая поставка',
    });

    expect(deal).toEqual({
      id: 'p1',
      number: 'ДОГ-2026-01',
      debt: 0,
      comment: 'Новая поставка',
    });
  });
});
