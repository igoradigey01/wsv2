import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { StockPageComponent } from './stock-page.component';

describe('StockPageComponent', () => {
  let fixture: ComponentFixture<StockPageComponent>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [StockPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });

    fixture = TestBed.createComponent(StockPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('загружает склады и остатки первого склада', () => {
    httpMock.expectOne('/api/warehouses').flush([
      { id: 1, название: 'Основной', псевдоним: 'осн' },
    ]);
    fixture.detectChanges();

    const stock = httpMock.expectOne(
      (request) =>
        request.url === '/api/stock' &&
        request.params.get('warehouseId') === '1' &&
        request.params.get('includeZero') === 'false',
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
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('НМ-00005');
    expect(text).toContain('Винт');
    expect(text).toContain('18.000');
  });

  it('показывает требование входа при 401 на остатках', () => {
    httpMock.expectOne('/api/warehouses').flush([
      { id: 1, название: 'Основной', псевдоним: 'осн' },
    ]);
    fixture.detectChanges();

    httpMock
      .expectOne(
        (request) =>
          request.url === '/api/stock' &&
          request.params.get('warehouseId') === '1',
      )
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Требуется вход (роль Администратор или Кладовщик)',
    );
  });
});
