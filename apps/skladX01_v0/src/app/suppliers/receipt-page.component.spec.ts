import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { PrintService } from '@wsv2/shared-feature-print';

import { ReceiptPageComponent } from './receipt-page.component';
import { ToastService } from '../shared/toast.service';

const SUPPLIER = {
  id: 1,
  название: 'Смоленск',
  город: 'Смоленск',
  телефон: null,
};

const WAREHOUSES = [
  { id: 1, название: 'Основной', псевдоним: 'осн' },
  { id: 2, название: 'Ангар', псевдоним: 'анг' },
];

const DEALS = [
  { id: 'd-1', номер: 'P-000001', долг: 0 },
  { id: 'd-2', номер: 'P-000002', долг: 0 },
];

describe('ReceiptPageComponent', () => {
  let fixture: ComponentFixture<ReceiptPageComponent>;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReceiptPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: '1' }),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ReceiptPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  function flushHeader(): void {
    httpMock.expectOne('/api/suppliers/1').flush(SUPPLIER);
    httpMock.expectOne('/api/warehouses').flush(WAREHOUSES);
    httpMock.expectOne('/api/suppliers/1/deals').flush(DEALS);
    fixture.detectChanges();
  }

  /** На десктопе голос и фото живут во вкладках: открываем нужную. */
  function openTab(label: string): void {
    const tabs = Array.from(
      fixture.nativeElement.querySelectorAll(
        '.tabs__tab',
      ) as NodeListOf<HTMLButtonElement>,
    );
    const tab = tabs.find((button) => button.textContent?.trim() === label);

    expect(tab).toBeTruthy();
    tab?.click();
    fixture.detectChanges();
  }

  afterEach(() => {
    httpMock.verify();
  });

  it('показывает поставщика и склады', () => {
    flushHeader();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Приход товара');
    expect(text).toContain('Смоленск');
    expect(fixture.componentInstance.warehouses().length).toBe(2);
    expect(fixture.componentInstance.warehouseId()).toBe(1);
  });

  it('считает итог и добавляет/удаляет строки', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.setRowQty(1, { target: { value: '3' } } as unknown as Event);
    component.setRowPrice(1, { target: { value: '100' } } as unknown as Event);
    fixture.detectChanges();

    expect(component.total()).toBe(300);

    component.addRow();
    fixture.detectChanges();
    expect(component.rows().length).toBe(2);

    component.removeRow(component.rows()[1].id);
    fixture.detectChanges();
    expect(component.rows().length).toBe(1);
  });

  it('ищет номенклатуру с клавиатуры и подставляет цену', () => {
    flushHeader();

    const component = fixture.componentInstance;

    jest.useFakeTimers();
    component.setRowName(1, {
      target: { value: 'Цемент' },
    } as unknown as Event);
    fixture.detectChanges();

    jest.advanceTimersByTime(200);
    jest.useRealTimers();

    const quickRequest = httpMock.expectOne(
      (request) => request.url === '/api/nomenclature/quick-search',
    );
    expect(quickRequest.request.params.get('q')).toBe('Цемент');
    quickRequest.flush([
      {
        id: 5,
        код: 'НМ-00005',
        артикул: 'CEM500',
        название: 'Цемент М500',
        едИзм: 'кг',
        ценаЗакупочная: 450,
        ценаПродажная: 600,
      },
    ]);

    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll(
      '.suggest__table tbody tr',
    ) as NodeListOf<HTMLElement>;
    expect(rows.length).toBe(1);

    rows[0].click();
    fixture.detectChanges();

    const lastPrice = httpMock.expectOne(
      (request) => request.url === '/api/nomenclature/5/last-price',
    );
    expect(lastPrice.request.params.get('supplierId')).toBe('1');
    lastPrice.flush({
      price: 450,
      date: null,
      receiptNumber: null,
      supplierId: null,
      supplierName: null,
      source: 'card',
    });
    fixture.detectChanges();

    const row = component.rows()[0];
    expect(row.productId).toBe(5);
    expect(row.name).toBe('Цемент М500');
    expect(row.unit).toBe('кг');
    expect(row.price).toBe(450);
    expect(row.priceHint).toBe('из карточки товара');
    expect(row.suggestionsOpen).toBe(false);
  });


  it('распознаёт накладную по фото и заполняет строки', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.imageFile.set(
      new File([new Uint8Array([0xff, 0xd8, 0xff])], 'invoice.jpg', {
        type: 'image/jpeg',
      }),
    );
    component.recognizeByPhoto();

    const request = httpMock.expectOne({
      method: 'POST',
      url: '/api/recognition/parse',
    });
    const body = request.request.body as FormData;
    expect(body.get('image')).toBeTruthy();
    expect(body.get('text')).toBeNull();
    expect(body.get('audio')).toBeNull();

    request.flush({
      document_number: '1042',
      document_date: '19.11.2026',
      supplier_name: 'ООО "СтройБаза"',
      general_comment: null,
      items: [
        {
          line_number: 1,
          article: null,
          name: 'Шайба цинк 10',
          unit: 'шт',
          price: 12.5,
          qty_doc: 10,
          qty_fact: 100,
          is_extra: false,
          item_comment: 'приняли сто штук',
        },
        {
          line_number: null,
          article: null,
          name: 'плёнка',
          unit: 'рулон',
          price: null,
          qty_doc: 0,
          qty_fact: 5,
          is_extra: true,
          item_comment: null,
        },
      ],
    });

    // Все распознанные строки уходят одним батчем.
    const candidates = httpMock.match(
      (candidate) => candidate.url === '/api/nomenclature/candidates/batch',
    );
    expect(candidates.length).toBe(1);
    expect(candidates[0].request.body.queries).toEqual(['Шайба цинк 10', 'плёнка']);
    candidates[0].flush([
      {
        query: 'Шайба цинк 10',
        candidates: [{ id: 141, name: 'Шайба Цинк_10', price: 280, score: 99.2 }],
      },
      { query: 'плёнка', candidates: [] },
    ]);

    fixture.detectChanges();

    const rows = component.rows();
    expect(rows.length).toBe(2);

    // Количество берём фактическое — то, что назвал приёмщик.
    expect(rows[0].name).toBe('Шайба цинк 10');
    expect(rows[0].qty).toBe(100);
    expect(rows[0].price).toBe(12.5);
    expect(rows[0].comment).toBe('приняли сто штук');
    expect(rows[0].candidates.length).toBe(1);

    expect(rows[1].productId).toBeNull();
    expect(rows[1].qty).toBe(5);
    expect(rows[1].price).toBe(0);
    expect(rows[1].candidates.length).toBe(0);

    expect(component.comment()).toBe('№ 1042 от 19.11.2026');

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('не сопоставлено');
    expect(text).toContain('Создать новую');

    // Итог распознавания показан в блоке фото, а он открыт вкладкой.
    openTab('Фото накладной');
    expect(fixture.nativeElement.textContent as string).toContain(
      'Распознано: 1042',
    );
  });

  it('подставляет товар из векторного кандидата, не меняя цену документа', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.rows.update((rows) =>
      rows.map((row) =>
        row.id === 1
          ? {
              ...row,
              name: 'шайба цинк 10',
              price: 12.5,
              candidates: [
                { id: 141, name: 'Шайба Цинк_10', price: 280, score: 99.2 },
              ],
            }
          : row,
      ),
    );
    fixture.detectChanges();

    const select = fixture.nativeElement.querySelector(
      'select.candidates',
    ) as HTMLSelectElement;
    expect(select).toBeTruthy();
    expect(fixture.nativeElement.textContent as string).toContain(
      'не сопоставлено',
    );

    select.value = '141';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const row = component.rows()[0];
    expect(row.productId).toBe(141);
    expect(row.name).toBe('Шайба Цинк_10');
    expect(row.price).toBe(12.5);
    expect(row.candidates.length).toBe(0);
    expect(fixture.nativeElement.textContent as string).not.toContain(
      'не сопоставлено',
    );
    // Цена из накладной не перезаписывается — запрос last-price не нужен.
    httpMock.expectNone((request) => request.url.includes('/last-price'));
  });

  it('заполняет цену из прошлой приёмки своего поставщика', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.rows.update((rows) =>
      rows.map((row) =>
        row.id === 1
          ? {
              ...row,
              name: 'шайба цинк 10',
              price: 0,
              candidates: [
                { id: 141, name: 'Шайба Цинк_10', price: 280, score: 99.2 },
              ],
            }
          : row,
      ),
    );
    fixture.detectChanges();

    const select = fixture.nativeElement.querySelector(
      'select.candidates',
    ) as HTMLSelectElement;
    select.value = '141';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const request = httpMock.expectOne(
      (candidate) => candidate.url === '/api/nomenclature/141/last-price',
    );
    expect(request.request.params.get('supplierId')).toBe('1');
    request.flush({
      price: 3050,
      date: '2026-11-22T00:00:00',
      receiptNumber: 'П-ABC123',
      supplierId: 1,
      supplierName: 'Смоленск',
      source: 'receipt',
    });
    fixture.detectChanges();

    const row = component.rows()[0];
    expect(row.price).toBe(3050);
    expect(row.priceSource).toBe('receipt');
    expect(row.priceHint).toBe('приёмка П-ABC123 от 22.11.2026');
    expect(row.priceHintTitle).toBe(
      'Последняя приёмка у этого поставщика: П-ABC123 от 22.11.2026',
    );

    const hint = fixture.nativeElement.querySelector(
      '.price-hint',
    ) as HTMLElement;
    expect(hint.textContent?.trim()).toBe('приёмка П-ABC123 от 22.11.2026');
    expect(hint.getAttribute('title')).toBe(
      'Последняя приёмка у этого поставщика: П-ABC123 от 22.11.2026',
    );

    // Ручной ввод цены убирает подсказку источника.
    component.setRowPrice(1, {
      target: { value: '3100' },
    } as unknown as Event);
    expect(component.rows()[0].price).toBe(3100);
    expect(component.rows()[0].priceSource).toBe('manual');
    expect(component.rows()[0].priceHint).toBeNull();
  });

  it('помечает цену из приёмки другого поставщика', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.rows.update((rows) =>
      rows.map((row) =>
        row.id === 1
          ? {
              ...row,
              name: 'шайба цинк 10',
              price: 0,
              candidates: [
                { id: 141, name: 'Шайба Цинк_10', price: 280, score: 99.2 },
              ],
            }
          : row,
      ),
    );
    fixture.detectChanges();

    const select = fixture.nativeElement.querySelector(
      'select.candidates',
    ) as HTMLSelectElement;
    select.value = '141';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    httpMock
      .expectOne((candidate) => candidate.url === '/api/nomenclature/141/last-price')
      .flush({
        price: 2800,
        date: '2026-11-22T00:00:00',
        receiptNumber: 'П-ABC123',
        supplierId: 6,
        supplierName: 'ООО «Вектор»',
        source: 'receipt',
      });
    fixture.detectChanges();

    const row = component.rows()[0];
    expect(row.price).toBe(2800);
    expect(row.priceSource).toBe('receipt-other');
    expect(row.priceHint).toBe('⚠ приёмка П-ABC123 от 22.11.2026');
    expect(row.priceHintTitle).toBe(
      'Внимание: цена из приёмки другого поставщика — ООО «Вектор» (П-ABC123 от 22.11.2026)',
    );

    const hint = fixture.nativeElement.querySelector(
      '.price-hint',
    ) as HTMLElement;
    expect(hint.classList).toContain('price-hint--other');
  });

  it('подставляет цену из карточки, если приходов не было', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.rows.update((rows) =>
      rows.map((row) =>
        row.id === 1
          ? {
              ...row,
              name: 'шайба цинк 10',
              price: 0,
              candidates: [
                { id: 141, name: 'Шайба Цинк_10', price: 280, score: 99.2 },
              ],
            }
          : row,
      ),
    );
    fixture.detectChanges();

    const select = fixture.nativeElement.querySelector(
      'select.candidates',
    ) as HTMLSelectElement;
    select.value = '141';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    httpMock
      .expectOne((candidate) => candidate.url === '/api/nomenclature/141/last-price')
      .flush({
        price: 450,
        date: null,
        receiptNumber: null,
        supplierId: null,
        supplierName: null,
        source: 'card',
      });
    fixture.detectChanges();

    const row = component.rows()[0];
    expect(row.price).toBe(450);
    expect(row.priceSource).toBe('card');
    expect(row.priceHint).toBe('из карточки товара');
    expect(row.priceHintTitle).toBe(
      'Закупочная цена из карточки номенклатуры',
    );
  });

  it('не добавляет строку из позиции без наименования', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.imageFile.set(
      new File([new Uint8Array([0xff, 0xd8, 0xff])], 'invoice.jpg', {
        type: 'image/jpeg',
      }),
    );
    component.recognizeByPhoto();

    httpMock.expectOne({ method: 'POST', url: '/api/recognition/parse' }).flush({
      document_number: null,
      document_date: null,
      supplier_name: null,
      general_comment: null,
      items: [
        {
          line_number: 1,
          article: null,
          name: 'Шайба цинк 10',
          unit: 'шт',
          price: 12.5,
          qty_doc: 10,
          qty_fact: 10,
          is_extra: false,
          item_comment: null,
        },
        {
          line_number: null,
          article: null,
          name: '',
          unit: null,
          price: null,
          qty_doc: 1,
          qty_fact: 1,
          is_extra: false,
          item_comment: null,
        },
      ],
    });

    fixture.detectChanges();

    httpMock
      .match((request) => request.url === '/api/nomenclature/candidates/batch')
      .forEach((request) => request.flush([]));

    const rows = component.rows();
    expect(rows.length).toBe(1);
    expect(rows[0].name).toBe('Шайба цинк 10');
  });

  it('объясняет отказ 415 по формату фото', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.imageFile.set(new File([new Uint8Array([1])], 'i.png', { type: 'image/png' }));
    component.recognizeByPhoto();

    httpMock
      .expectOne({ method: 'POST', url: '/api/recognition/parse' })
      .flush({ error: 'не картинка' }, { status: 415, statusText: 'Unsupported Media Type' });

    expect(component.recognizeError()).toContain('JPEG/PNG/WebP');
  });

  it('отправляет только фото, если текст не заполнен', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.imageFile.set(
      new File([new Uint8Array([0xff, 0xd8, 0xff])], 'invoice.jpg', {
        type: 'image/jpeg',
      }),
    );
    component.voiceText.set('   ');
    component.recognizeByPhoto();

    const request = httpMock.expectOne({
      method: 'POST',
      url: '/api/recognition/parse',
    });
    const body = request.request.body as FormData;

    expect(body.get('image')).toBeTruthy();
    expect(body.get('text')).toBeNull();

    request.flush({
      document_number: null,
      document_date: null,
      supplier_name: null,
      general_comment: null,
      items: [],
    });
  });

  it('не отправляет запрос без фото', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.recognizeByPhoto();

    httpMock.expectNone('/api/recognition/parse');
  });

  it('отправляет только текст, если фото не выбрано', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.voiceText.set('  шайба цинк 10 — сто штук  ');
    component.parseVoice();

    const request = httpMock.expectOne({
      method: 'POST',
      url: '/api/recognition/parse',
    });
    const body = request.request.body as FormData;

    expect(body.get('image')).toBeNull();
    expect(body.get('text')).toBe('шайба цинк 10 — сто штук');

    request.flush({
      document_number: null,
      document_date: null,
      supplier_name: null,
      general_comment: null,
      items: [],
    });
  });

  it('не отправляет запрос без текста', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.parseVoice();

    httpMock.expectNone('/api/recognition/parse');
  });

  it('не смешивает состояния кнопок «Распознать по фото» и «Заполнить по тексту»', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.voiceText.set('шайба сто штук');
    component.imageFile.set(
      new File([new Uint8Array([0xff, 0xd8, 0xff])], 'invoice.jpg', {
        type: 'image/jpeg',
      }),
    );
    fixture.detectChanges();

    component.recognizeByPhoto();
    fixture.detectChanges();

    const request = httpMock.expectOne({
      method: 'POST',
      url: '/api/recognition/parse',
    });

    // Блок фото открыт вкладкой: кнопка занята, а текстовая осталась свободной.
    openTab('Фото накладной');
    const photoButtons = Array.from(
      fixture.nativeElement.querySelectorAll(
        'button.action',
      ) as NodeListOf<HTMLButtonElement>,
    );
    const photoButton = photoButtons.find((button) =>
      button.textContent?.includes('Распознаём'),
    );

    openTab('Голосовой ввод');
    const voiceButtons = Array.from(
      fixture.nativeElement.querySelectorAll(
        'button.action',
      ) as NodeListOf<HTMLButtonElement>,
    );
    const textButton = voiceButtons.find((button) =>
      button.textContent?.includes('Заполнить по тексту'),
    );

    expect(photoButton).toBeTruthy();
    expect(textButton).toBeTruthy();
    expect(textButton?.disabled).toBe(false);
    expect(component.recognizingPhoto()).toBe(true);
    expect(component.recognizingText()).toBe(false);

    request.flush({
      document_number: null,
      document_date: null,
      supplier_name: null,
      general_comment: null,
      items: [],
    });
  });

  it('очищает выбранное фото', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.imageFile.set(
      new File([new Uint8Array([0xff, 0xd8, 0xff])], 'invoice.jpg', {
        type: 'image/jpeg',
      }),
    );
    fixture.detectChanges();

    component.clearPhoto();
    fixture.detectChanges();

    expect(component.imageFile()).toBeNull();
    expect(component.recognizingPhoto()).toBe(false);
  });

  it('выбирает первую подсказку по Enter', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.rows.update((rows) =>
      rows.map((row) =>
        row.id === 1
          ? {
              ...row,
              suggestionsOpen: true,
              suggestions: [
                {
                  id: 9,
                  code: 'НМ-00009',
                  article: '',
                  name: 'Песок',
                  unit: 'т',
                  purchasePrice: 300,
                  salePrice: 400,
                },
              ],
            }
          : row,
      ),
    );
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector(
      'tbody input[type="text"]',
    ) as HTMLInputElement;

    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
    fixture.detectChanges();

    httpMock
      .expectOne((request) => request.url === '/api/nomenclature/9/last-price')
      .flush({
        price: 300,
        date: null,
        receiptNumber: null,
        supplierId: null,
        supplierName: null,
        source: 'card',
      });

    const row = component.rows()[0];
    expect(row.productId).toBe(9);
    expect(row.unit).toBe('т');
    expect(row.price).toBe(300);
  });

  it('открывает модалку быстрого создания из строки «Создать новую»', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.rows.update((rows) =>
      rows.map((row) =>
        row.id === 1 ? { ...row, name: 'Несуществующая позиция' } : row,
      ),
    );
    component.openQuickCreate(1);
    fixture.detectChanges();

    expect(component.quickCreateRowId()).toBe(1);
    expect(component.quickCreateName()).toBe('Несуществующая позиция');

    httpMock.expectOne('/api/nomenclature/references').flush({
      группы: [],
      виды: [],
      типы: [],
      единицы: [{ id: 3, название: 'шт' }],
    });
    httpMock.expectOne('/api/nomenclature/next-code').flush({ код: 'НМ-00042' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-quick-create-item')).toBeTruthy();
  });

  it('возвращает к поставщику по кнопке «Отмена»', () => {
    flushHeader();

    const navigate = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const cancel = Array.from(
      fixture.nativeElement.querySelectorAll(
        'button.action',
      ) as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.trim() === 'Отмена');

    expect(cancel).toBeTruthy();
    cancel?.click();

    expect(navigate).toHaveBeenCalledWith(['/suppliers', 1]);
  });

  it('не сохраняет приход без сделки', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.save();

    expect(component.saveError()).toContain('Сделка не выбрана');
    httpMock.expectNone('/api/suppliers/deals/d-1/receipts');
  });

  it('предупреждает, если нет позиций', () => {
    flushHeader();

    const component = fixture.componentInstance;
    component.dealId.set('d-1');
    component.save();

    expect(component.saveError()).toBe('Добавьте хотя бы одну позицию.');
  });

  it('отправляет приход и возвращает к поставщику', () => {
    flushHeader();

    const component = fixture.componentInstance;
    const toast = TestBed.inject(ToastService);
    const navigate = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const show = jest.spyOn(toast, 'show');

    component.dealId.set('d-1');
    component.rows.update((rows) =>
      rows.map((row) => ({ ...row, productId: 49, qty: 2, price: 500 })),
    );

    component.save();

    const request = httpMock.expectOne('/api/suppliers/deals/d-1/receipts');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      дата: component.date(),
      комментарий: null,
      строки: [{ номенклатураId: 49, количество: 2, цена: 500 }],
      возврат: false,
    });

    request.flush({
      id: 'r1',
      номер: 'П-ABC123',
      дата: '2026-11-22T00:00:00',
      сумма: 1000,
      сделкаId: 'd-1',
      auditId: 0,
      изменялась: false,
    });

    expect(show).toHaveBeenCalledWith('Приход сохранён.');
    expect(navigate).toHaveBeenCalledWith(['/suppliers', 1]);
  });

  it('открывает предпросмотр накладной после сохранения', () => {
    flushHeader();

    const component = fixture.componentInstance;
    const printService = TestBed.inject(PrintService);
    jest.spyOn(router, 'navigate').mockResolvedValue(true);

    component.dealId.set('d-1');
    component.deal.set({
      id: 'd-1',
      number: 'P-000001',
      debt: 0,
      comment: null,
    });
    component.rows.update((rows) =>
      rows.map((row) => ({
        ...row,
        productId: 49,
        name: 'Цемент М500',
        unit: 'кг',
        qty: 2,
        price: 500,
      })),
    );

    const checkbox = fixture.nativeElement.querySelector(
      '.print-after input',
    ) as HTMLInputElement;
    checkbox.click();
    fixture.detectChanges();

    expect(component.printAfterSave()).toBe(true);

    component.save();

    httpMock.expectOne('/api/suppliers/deals/d-1/receipts').flush({
      id: 'r1',
      номер: 'П-ABC123',
      дата: '2026-11-22T00:00:00',
      сумма: 1000,
      сделкаId: 'd-1',
      auditId: 0,
      изменялась: false,
    });
    fixture.detectChanges();

    const job = printService.job();
    expect(job?.kind).toBe('goods-receipt');
    if (job?.kind === 'goods-receipt') {
      expect(job.number).toBe('П-ABC123');
      expect(job.deal.number).toBe('P-000001');
      expect(job.rows[0].unit).toBe('кг');
      expect(job.total).toBe(1000);
    }
  });
});

describe('ReceiptPageComponent в режиме возврата', () => {
  let fixture: ComponentFixture<ReceiptPageComponent>;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReceiptPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: '1' }),
              queryParamMap: convertToParamMap({
                dealId: 'd-1',
                mode: 'return',
              }),
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ReceiptPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture.detectChanges();

    httpMock.expectOne('/api/suppliers/1').flush(SUPPLIER);
    httpMock.expectOne('/api/warehouses').flush(WAREHOUSES);
    httpMock.expectOne('/api/suppliers/1/deals').flush(DEALS);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('подписывает страницу и отправляет возврат', () => {
    const component = fixture.componentInstance;
    const toast = TestBed.inject(ToastService);
    const show = jest.spyOn(toast, 'show');
    jest.spyOn(router, 'navigate').mockResolvedValue(true);

    expect(component.returnMode()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Возврат поставщику');

    component.rows.update((rows) =>
      rows.map((row) => ({ ...row, productId: 49, qty: 2, price: 500 })),
    );

    component.save();

    const request = httpMock.expectOne('/api/suppliers/deals/d-1/receipts');
    expect(request.request.body).toEqual({
      дата: component.date(),
      комментарий: null,
      строки: [{ номенклатураId: 49, количество: 2, цена: 500 }],
      возврат: true,
    });

    request.flush({
      id: 'r1',
      номер: 'ВП-ABC123',
      дата: '2026-11-22T00:00:00',
      сумма: -1000,
      сделкаId: 'd-1',
      auditId: 0,
      изменялась: false,
    });

    expect(show).toHaveBeenCalledWith('Возврат оформлен.');
  });
});
