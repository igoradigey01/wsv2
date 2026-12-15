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

import { ToastService } from '../shared/toast.service';
import { InvoicePageComponent } from './invoice-page.component';

const CLIENT = {
  id: 7,
  псевдоним: 'Тестовый клиент',
  фио: 'Иванов',
  телефон: '123',
  город: 'Туапсе',
  пределКредита: 1000,
  активен: true,
};

describe('InvoicePageComponent', () => {
  let fixture: ComponentFixture<InvoicePageComponent>;
  let httpMock: HttpTestingController;
  let router: Router;
  let toast: ToastService;

  function setup(dealId: string | null, mode?: string): void {
    TestBed.configureTestingModule({
      imports: [InvoicePageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: '7' }),
              queryParamMap: convertToParamMap({
                ...(dealId ? { dealId } : {}),
                ...(mode ? { mode } : {}),
              }),
            },
          },
        },
      ],
    });

    fixture = TestBed.createComponent(InvoicePageComponent);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    toast = TestBed.inject(ToastService);
    fixture.detectChanges();
  }

  function flushClientAndDeals(): void {
    httpMock.expectOne('/api/clients/7').flush(CLIENT);
    httpMock.expectOne('/api/clients/7/marks').flush([
      { id: 'd1', номер: 'R-000001', долг: 0 },
      { id: 'd2', номер: 'R-000002', долг: 0 },
    ]);

    fixture.detectChanges();
  }

  function saveButton(): HTMLButtonElement {
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll(
        'button.action',
      ) as NodeListOf<HTMLButtonElement>,
    );

    return buttons.find(
      (button) => button.textContent?.trim() === 'Сохранить',
    ) as HTMLButtonElement;
  }

  afterEach(() => {
    httpMock.verify();
  });

  it('показывает клиента и выбранную сделку', () => {
    setup('d2');
    flushClientAndDeals();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Тестовый клиент');
    expect(text).toContain('R-000002');
    expect(fixture.componentInstance.deal()?.id).toBe('d2');
  });

  it('предупреждает, если сделка не выбрана', () => {
    setup(null);
    flushClientAndDeals();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Сделка не выбрана');
  });

  it('считает итог по строке и добавляет новые строки', () => {
    setup('d1');
    flushClientAndDeals();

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

  function recognizedDocument(
    items: Array<{ name: string; qty: number; unit: string | null }>,
  ) {
    return {
      document_number: null,
      document_date: null,
      supplier_name: null,
      general_comment: null,
      items: items.map((item, index) => ({
        line_number: index + 1,
        article: null,
        name: item.name,
        unit: item.unit,
        price: null,
        qty_doc: item.qty,
        qty_fact: item.qty,
        is_extra: false,
        item_comment: null,
      })),
    };
  }

  it('распознаёт текст через общий разбор и подбирает кандидатов', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.voiceText.set('Цемент 20 мешков');
    fixture.detectChanges();

    component.parseVoice();

    const request = httpMock.expectOne({
      method: 'POST',
      url: '/api/recognition/parse',
    });
    const body = request.request.body as FormData;
    expect(body.get('text')).toBe('Цемент 20 мешков');
    expect(body.get('image')).toBeNull();

    request.flush(
      recognizedDocument([
        { name: 'Цемент', qty: 20, unit: 'мешков' },
        { name: 'Песок', qty: 3, unit: 'т' },
      ]),
    );

    // Обе строки не сопоставлены на сервере — кандидатов подбирает страница.
    const candidatesRequest = httpMock.expectOne(
      (candidate) => candidate.url === '/api/nomenclature/candidates/batch',
    );
    expect(candidatesRequest.request.body.queries).toEqual(['Цемент', 'Песок']);
    candidatesRequest.flush([
      {
        query: 'Цемент',
        candidates: [
          { id: 1, name: 'Цемент М-500 (50кг)', price: 480, score: 90, cosine: 0.9, lexical: 100 },
        ],
      },
      {
        query: 'Песок',
        candidates: [
          { id: 5, name: 'Песок строительный', price: 300, score: 71.2, cosine: 0.8, lexical: 60 },
        ],
      },
    ]);

    fixture.detectChanges();

    const rows = component.rows();
    expect(rows.length).toBe(2);
    expect(rows[0].name).toBe('Цемент');
    expect(rows[0].qty).toBe(20);
    expect(rows[0].productId).toBeNull();
    expect(rows[1].name).toBe('Песок');
    expect(rows[1].candidates.length).toBe(1);

    const select = fixture.nativeElement.querySelector(
      'select.candidates',
    ) as HTMLSelectElement;
    expect(select).toBeTruthy();

    select.value = '1';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const chosen = component.rows()[0];
    expect(chosen.productId).toBe(1);
    expect(chosen.name).toBe('Цемент М-500 (50кг)');
    expect(chosen.price).toBe(480);
  });

  it('дописывает распознанные позиции к уже введённым строкам', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.rows.update((rows) =>
      rows.map((row) =>
        row.id === 1
          ? { ...row, productId: 77, name: 'Гвозди 2,5х50', qty: 2, price: 50 }
          : row,
      ),
    );
    component.voiceText.set('шайба цинк 10, 10 штук; шайба цинк 10, 5 штук');
    fixture.detectChanges();

    component.parseVoice();

    httpMock
      .expectOne({ method: 'POST', url: '/api/recognition/parse' })
      .flush(
        recognizedDocument([
          { name: 'шайба цинк 10', qty: 10, unit: 'штук' },
          { name: 'шайба цинк 10', qty: 5, unit: 'штук' },
        ]),
      );

    // Одинаковые названия уходят двумя запросами в одном батче.
    httpMock
      .expectOne((request) => request.url === '/api/nomenclature/candidates/batch')
      .flush([
        {
          query: 'шайба цинк 10',
          candidates: [{ id: 141, name: 'Шайба Цинк_10', price: 280, score: 100 }],
        },
        {
          query: 'шайба цинк 10',
          candidates: [{ id: 141, name: 'Шайба Цинк_10', price: 280, score: 100 }],
        },
      ]);

    fixture.detectChanges();

    const rows = component.rows();
    expect(rows.length).toBe(3);
    expect(rows[0].name).toBe('Гвозди 2,5х50');
    expect(rows[0].productId).toBe(77);
    expect(rows[0].qty).toBe(2);
    expect(rows[1].productId).toBeNull();
    expect(rows[1].qty).toBe(10);
    expect(rows[1].candidates.length).toBe(1);
    expect(rows[2].productId).toBeNull();
    expect(rows[2].qty).toBe(5);
    expect(rows[2].candidates.length).toBe(1);
    expect(new Set(rows.map((row) => row.id)).size).toBe(3);
  });

  it('не оставляет пустых строк-заготовок после голосового разбора', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    // Пользователь уже ввёл товар и оставил пустую строку под следующий.
    component.rows.update((rows) => [
      { ...rows[0], productId: 77, name: 'Гвозди 70', qty: 1, price: 100 },
      { ...rows[0], id: 2 },
    ]);

    component.voiceText.set('Цемент 20 мешков');
    component.parseVoice();

    httpMock
      .expectOne({ method: 'POST', url: '/api/recognition/parse' })
      .flush(recognizedDocument([{ name: 'Цемент', qty: 20, unit: 'мешков' }]));

    httpMock
      .expectOne((request) => request.url === '/api/nomenclature/candidates/batch')
      .flush([
        {
          query: 'Цемент',
          candidates: [{ id: 1, name: 'Цемент М-500 (50кг)', price: 480, score: 90 }],
        },
      ]);

    fixture.detectChanges();

    const rows = component.rows();
    expect(rows.length).toBe(2);
    expect(rows.every((row) => row.name.trim().length > 0)).toBe(true);
    expect(rows[1].name).toBe('Цемент');
  });

  it('отбрасывает позицию без наименования из ответа модели', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.voiceText.set('Цемент 20 мешков');
    component.parseVoice();

    httpMock
      .expectOne({ method: 'POST', url: '/api/recognition/parse' })
      .flush(
        recognizedDocument([
          { name: 'Цемент', qty: 20, unit: 'мешков' },
          { name: '  ', qty: 1, unit: null },
        ]),
      );

    httpMock
      .expectOne((request) => request.url === '/api/nomenclature/candidates/batch')
      .flush([{ query: 'Цемент', candidates: [] }]);

    fixture.detectChanges();

    const rows = component.rows();
    expect(rows.length).toBe(1);
    expect(rows[0].name).toBe('Цемент');
  });

  it('ставит количество 1, если модель не назвала число', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.voiceText.set('мдф шлифованный');
    component.parseVoice();

    httpMock
      .expectOne({ method: 'POST', url: '/api/recognition/parse' })
      .flush(recognizedDocument([{ name: 'МДФ шлифованный', qty: 0, unit: null }]));

    httpMock
      .expectOne((request) => request.url === '/api/nomenclature/candidates/batch')
      .flush([{ query: 'МДФ шлифованный', candidates: [] }]);

    expect(component.rows()[0].qty).toBe(1);
  });

  it('показывает причину от сервера, если разбор недоступен', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.voiceText.set('мдф шлифованный');
    component.parseVoice();

    httpMock
      .expectOne({ method: 'POST', url: '/api/recognition/parse' })
      .flush(
        { error: 'Распознавание отключено в настройках ИИ.' },
        { status: 503, statusText: 'Service Unavailable' },
      );

    fixture.detectChanges();

    expect(component.parseError()).toBe(
      'Распознавание отключено в настройках ИИ.',
    );
  });

  it('показывает на десктопе вкладки голоса и фото, таблица остаётся ниже', () => {
    setup('d1');
    flushClientAndDeals();

    const labels = Array.from(
      fixture.nativeElement.querySelectorAll(
        '.tabs__tab',
      ) as NodeListOf<HTMLButtonElement>,
    ).map((button) => button.textContent?.trim());

    expect(labels).toEqual(['Голосовой ввод', 'Фото накладной']);
    expect(fixture.nativeElement.querySelector('table.grid')).toBeTruthy();
  });

  it('распознаёт накладную по фото и заполняет строки', () => {
    setup('d1');
    flushClientAndDeals();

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
          item_comment: null,
        },
      ],
    });

    const candidates = httpMock.match(
      (candidate) => candidate.url === '/api/nomenclature/candidates/batch',
    );
    expect(candidates.length).toBe(1);
    expect(candidates[0].request.body.queries).toEqual(['Шайба цинк 10']);
    candidates[0].flush([
      {
        query: 'Шайба цинк 10',
        candidates: [{ id: 141, name: 'Шайба Цинк_10', price: 280, score: 99.2 }],
      },
    ]);

    fixture.detectChanges();

    const rows = component.rows();
    expect(rows.length).toBe(1);
    expect(rows[0].name).toBe('Шайба цинк 10');
    expect(rows[0].qty).toBe(100);
    expect(rows[0].price).toBe(12.5);
    expect(component.comment()).toBe('№ 1042 от 19.11.2026');
    expect(component.recognizingPhoto()).toBe(false);
  });

  it('очищает выбранное фото и сбрасывает ошибку', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.imageFile.set(
      new File([new Uint8Array([0xff, 0xd8, 0xff])], 'invoice.jpg', {
        type: 'image/jpeg',
      }),
    );
    component.recognizeError.set('ошибка');
    fixture.detectChanges();

    component.clearPhoto();
    fixture.detectChanges();

    expect(component.imageFile()).toBeNull();
    expect(component.recognizeError()).toBeNull();
  });

  it('показывает ошибку, если сервер не принял формат фото', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.imageFile.set(
      new File([new Uint8Array([0xff, 0xd8, 0xff])], 'invoice.jpg', {
        type: 'image/jpeg',
      }),
    );
    component.recognizeByPhoto();

    httpMock
      .expectOne({ method: 'POST', url: '/api/recognition/parse' })
      .flush({ error: 'формат' }, { status: 415, statusText: 'Unsupported' });

    fixture.detectChanges();

    expect(component.recognizingPhoto()).toBe(false);
    expect(component.recognizeError()).toContain('JPEG/PNG/WebP');
  });

  it('ищет номенклатуру с клавиатуры через quick-search', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;

    jest.useFakeTimers();
    component.setRowName(1, {
      target: { value: 'Песок' },
    } as unknown as Event);
    fixture.detectChanges();

    jest.advanceTimersByTime(200);
    jest.useRealTimers();

    const quickRequest = httpMock.expectOne(
      (request) => request.url === '/api/nomenclature/quick-search',
    );
    expect(quickRequest.request.params.get('q')).toBe('Песок');
    quickRequest.flush([
      {
        id: 12,
        код: 'НМ-00012',
        артикул: null,
        название: 'Песок строительный',
        едИзм: 'т',
        ценаЗакупочная: 250,
        ценаПродажная: 300,
      },
    ]);

    fixture.detectChanges();

    const row = component.rows()[0];
    expect(row.suggestions.length).toBe(1);

    component.chooseSuggestion(1, row.suggestions[0]);
    fixture.detectChanges();

    const chosen = component.rows()[0];
    expect(chosen.productId).toBe(12);
    expect(chosen.name).toBe('Песок строительный');
    expect(chosen.unit).toBe('т');
    expect(chosen.price).toBe(300);
  });

  it('открывает модалку быстрого создания из строки «Создать новую»', () => {
    setup('d1');
    flushClientAndDeals();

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

  it('подставляет созданную позицию в строку накладной', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.openQuickCreate(1);

    component.onQuickCreated({
      id: 99,
      code: 'НМ-00099',
      article: '',
      name: 'Новая позиция',
      unit: 'шт',
      purchasePrice: 100,
      salePrice: 150,
    });

    fixture.detectChanges();

    const row = component.rows()[0];
    expect(component.quickCreateRowId()).toBeNull();
    expect(row.productId).toBe(99);
    expect(row.name).toBe('Новая позиция');
    expect(row.unit).toBe('шт');
    expect(row.price).toBe(150);
  });

  it('сохраняет накладную и возвращает на карточку клиента', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.rows.set([
      {
        ...component.rows()[0],
        productId: 139,
        name: 'Шайба Цинк_10',
        qty: 2,
        price: 350.5,
      },
    ]);
    component.setComment({
      target: { value: '  Отгрузка  ' },
    } as unknown as Event);
    fixture.detectChanges();

    const navigate = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const show = jest.spyOn(toast, 'show');

    saveButton().click();

    const request = httpMock.expectOne('/api/clients/marks/d1/products');

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      дата: component.date(),
      комментарий: 'Отгрузка',
      возврат: false,
      строки: [{ номенклатураId: 139, количество: 2, цена: 350.5 }],
    });

    request.flush({
      id: 501,
      номер: 'О-ABC123',
      дата: '2026-11-19T00:00:00',
      сумма: 701,
      сделкаId: 'd1',
      изменялась: false,
    });

    expect(show).toHaveBeenCalledWith('Накладная сохранена.');
    expect(navigate).toHaveBeenCalledWith(['/clients', 7]);
    expect(component.saving()).toBe(false);
  });

  it('открывает предпросмотр накладной после сохранения', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    const printService = TestBed.inject(PrintService);

    component.rows.set([
      {
        ...component.rows()[0],
        productId: 139,
        name: 'Шайба Цинк_10',
        unit: 'шт',
        qty: 2,
        price: 350.5,
      },
    ]);
    component.setPrintAfterSave({
      target: { checked: true },
    } as unknown as Event);
    fixture.detectChanges();

    jest.spyOn(router, 'navigate').mockResolvedValue(true);
    saveButton().click();

    httpMock.expectOne('/api/clients/marks/d1/products').flush({
      id: 501,
      номер: 'О-ABC123',
      дата: '2026-11-19T00:00:00',
      сумма: 701,
      сделкаId: 'd1',
      изменялась: false,
    });

    const document = printService.job();
    expect(document?.kind).toBe('goods-issue');

    if (document?.kind === 'goods-issue') {
      expect(document.number).toBe('О-ABC123');
      expect(document.rows[0].unit).toBe('шт');
      expect(document.total).toBe(701);
      expect(document.isReturn).toBe(false);
    }
  });

  it('не открывает предпросмотр без чекбокса', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    const printService = TestBed.inject(PrintService);

    component.rows.set([
      {
        ...component.rows()[0],
        productId: 139,
        name: 'Шайба Цинк_10',
        qty: 2,
        price: 350.5,
      },
    ]);
    fixture.detectChanges();

    jest.spyOn(router, 'navigate').mockResolvedValue(true);
    saveButton().click();

    httpMock.expectOne('/api/clients/marks/d1/products').flush({
      id: 501,
      номер: 'О-ABC123',
      дата: '2026-11-19T00:00:00',
      сумма: 701,
      сделкаId: 'd1',
      изменялась: false,
    });

    expect(printService.job()).toBeNull();
  });

  it('не отправляет строку без выбранного товара', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.rows.set([
      { ...component.rows()[0], name: 'Песок', qty: 1, price: 10 },
    ]);
    fixture.detectChanges();

    saveButton().click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Строка 1: выберите товар из номенклатуры.',
    );
    httpMock.expectNone('/api/clients/marks/d1/products');
  });

  it('показывает ошибку сервера при сохранении', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.rows.set([
      {
        ...component.rows()[0],
        productId: 139,
        name: 'Шайба Цинк_10',
        qty: 1,
        price: 10,
      },
    ]);
    fixture.detectChanges();

    saveButton().click();

    httpMock
      .expectOne('/api/clients/marks/d1/products')
      .flush(
        { error: 'Номенклатура 999 не найдена.' },
        { status: 400, statusText: 'Bad Request' },
      );

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Номенклатура 999 не найдена.',
    );
  });

  it('отключает сохранение без выбранной сделки', () => {
    setup(null);
    flushClientAndDeals();

    expect(saveButton().disabled).toBe(true);
  });

  it('в режиме возврата шлёт возврат=true и подписывает кнопку', () => {
    setup('d1', 'return');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.rows.set([
      {
        ...component.rows()[0],
        productId: 139,
        name: 'Шайба Цинк_10',
        qty: 2,
        price: 3900,
      },
    ]);
    fixture.detectChanges();

    expect(component.returnMode()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Возврат товара');

    const returnButton = Array.from(
      fixture.nativeElement.querySelectorAll(
        'button.action',
      ) as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.trim() === 'Оформить возврат');

    returnButton?.click();

    const request = httpMock.expectOne('/api/clients/marks/d1/products');
    expect(request.request.body).toEqual({
      дата: component.date(),
      комментарий: null,
      возврат: true,
      строки: [{ номенклатураId: 139, количество: 2, цена: 3900 }],
    });
  });
});
