import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { RevisionService } from './revision.service';

describe('RevisionService', () => {
  let service: RevisionService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        RevisionService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(RevisionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('передаёт фильтры списка и переводит ответ', () => {
    let result: unknown[] = [];

    service
      .getRevisions({ warehouseId: 1, status: 1 })
      .subscribe((rows) => (result = rows));

    const req = httpMock.expectOne(
      (request) =>
        request.url === '/api/revisions' &&
        request.params.get('warehouseId') === '1' &&
        request.params.get('status') === '1',
    );
    expect(req.request.method).toBe('GET');

    req.flush([
      {
        code: 'REV-20261218-0001',
        type: 4,
        status: 1,
        складId: 1,
        склад: 'Основной',
        dateStart: '2026-12-18T00:00:00',
        dateEnd: '2026-12-18T00:00:00',
        comment: null,
        uetr: 'u1',
        linesCount: 2,
        nonZeroLines: 1,
      },
    ]);

    expect(result).toEqual([
      {
        code: 'REV-20261218-0001',
        type: 4,
        status: 1,
        warehouseId: 1,
        warehouse: 'Основной',
        dateStart: '2026-12-18T00:00:00',
        dateEnd: '2026-12-18T00:00:00',
        comment: null,
        uetr: 'u1',
        linesCount: 2,
        nonZeroLines: 1,
      },
    ]);
  });

  it('создаёт черновик и отправляет список складов', () => {
    service
      .createRevisions({ warehouseIds: [1, 2], dateEnd: '2026-12-18', comment: null })
      .subscribe();

    const req = httpMock.expectOne('/api/revisions');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      warehouseIds: [1, 2],
      dateEnd: '2026-12-18',
      comment: null,
    });
    req.flush([]);
  });

  it('переводит строку ревизии и обновляет факт', () => {
    let line: unknown;

    service
      .updateLine('REV-1', 7, { actualValue: 19, comment: 'проверено' })
      .subscribe((updated) => (line = updated));

    const req = httpMock.expectOne('/api/revisions/REV-1/lines/7');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ actualValue: 19, comment: 'проверено' });
    req.flush({
      id: 7,
      номенклатураId: 5,
      код: 'НМ-00005',
      название: 'Винт',
      единица: 'кг',
      accountingValue: 18,
      actualValue: 19,
      delta: 1,
      comment: 'проверено',
    });

    expect(line).toEqual({
      id: 7,
      nomenclatureId: 5,
      code: 'НМ-00005',
      name: 'Винт',
      unit: 'кг',
      accountingValue: 18,
      actualValue: 19,
      delta: 1,
      comment: 'проверено',
    });
  });

  it('завершает ревизию и запрашивает остатки', () => {
    service.complete('REV-1').subscribe();
    const complete = httpMock.expectOne('/api/revisions/REV-1/complete');
    expect(complete.request.method).toBe('POST');
    complete.flush({
      code: 'REV-1',
      status: 3,
      receiptsCreated: 1,
      issuesCreated: 0,
      zeroDeltaLines: 2,
    });

    let rows: unknown[] = [];
    service
      .getStock(1, 'винт', true)
      .subscribe((value) => (rows = value));

    const stock = httpMock.expectOne(
      (request) =>
        request.url === '/api/stock' &&
        request.params.get('warehouseId') === '1' &&
        request.params.get('q') === 'винт' &&
        request.params.get('includeZero') === 'true',
    );
    stock.flush([
      {
        складId: 1,
        номенклатураId: 5,
        код: 'НМ-00005',
        название: 'Винт',
        единица: 'кг',
        остаток: 18,
      },
    ]);

    expect(rows).toEqual([
      {
        warehouseId: 1,
        nomenclatureId: 5,
        code: 'НМ-00005',
        name: 'Винт',
        unit: 'кг',
        balance: 18,
      },
    ]);
  });
});
