import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { RevisionsPageComponent } from './revisions-page.component';

const REVISIONS = [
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
    linesCount: 1,
    nonZeroLines: 0,
  },
];

describe('RevisionsPageComponent', () => {
  let fixture: ComponentFixture<RevisionsPageComponent>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RevisionsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });

    fixture = TestBed.createComponent(RevisionsPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('загружает список ревизий и показывает кнопку создания', () => {
    httpMock.expectOne('/api/warehouses').flush([
      { id: 1, название: 'Основной', псевдоним: 'осн' },
    ]);
    httpMock.expectOne('/api/revisions').flush(REVISIONS);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('REV-20261218-0001');
    expect(text).toContain('Новая ревизия');
  });

  it('показывает требование входа при 401', () => {
    httpMock.expectOne('/api/warehouses').flush([]);
    httpMock
      .expectOne('/api/revisions')
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Требуется вход (роль Администратор или Кладовщик)',
    );
  });
});
