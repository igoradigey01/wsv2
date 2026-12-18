import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { PrintService } from '@wsv2/shared-feature-print';

import { ToastService } from '../shared/toast.service';
import { RevisionPageComponent } from './revision-page.component';

const DETAIL = {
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
  lines: [
    {
      id: 7,
      номенклатураId: 5,
      код: 'НМ-00005',
      название: 'Винт',
      единица: 'кг',
      accountingValue: 18,
      actualValue: 18,
      delta: 0,
      comment: null,
    },
  ],
};

describe('RevisionPageComponent', () => {
  let fixture: ComponentFixture<RevisionPageComponent>;
  let httpMock: HttpTestingController;
  let printService: PrintService;
  let toast: ToastService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RevisionPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ code: 'REV-20261218-0001' }),
            },
          },
        },
      ],
    });

    fixture = TestBed.createComponent(RevisionPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
    printService = TestBed.inject(PrintService);
    toast = TestBed.inject(ToastService);
    fixture.detectChanges();
    httpMock.expectOne('/api/revisions/REV-20261218-0001').flush(DETAIL);
    fixture.detectChanges();
  });

  afterEach(() => {
    printService.close();
    httpMock.verify();
    jest.restoreAllMocks();
  });

  it('показывает ведомость и сохраняет факт', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Ревизия REV-20261218-0001');
    expect(text).toContain('Винт');

    const input = fixture.nativeElement.querySelector(
      'input.num-input',
    ) as HTMLInputElement;
    input.value = '19';
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const request = httpMock.expectOne('/api/revisions/REV-20261218-0001/lines/7');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ actualValue: 19, comment: null });
    request.flush({
      ...DETAIL.lines[0],
      actualValue: 19,
      delta: 1,
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.revision()?.lines[0].delta).toBe(1);
    expect(fixture.nativeElement.querySelector('tr.row--changed')).not.toBeNull();
  });

  it('открывает предпросмотр печати ведомости', () => {
    const printButton = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('Печать ведомости'));
    printButton?.click();
    fixture.detectChanges();

    expect(printService.job()?.kind).toBe('revision-sheet');
  });

  it('пересчитывает остатки по кнопке', () => {
    const show = jest.spyOn(toast, 'show').mockImplementation();
    const refreshButton = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('Пересчитать остатки'));
    refreshButton?.click();

    const request = httpMock.expectOne('/api/revisions/REV-20261218-0001/refresh');
    expect(request.request.method).toBe('POST');
    request.flush(DETAIL);
    fixture.detectChanges();

    expect(show).toHaveBeenCalledWith('Остатки пересчитаны.');
  });
});
