import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { BreakpointObserver } from '@angular/cdk/layout';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { PrintService } from '@wsv2/shared-feature-print';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { of } from 'rxjs';

import { SupplierDetailComponent } from './supplier-detail.component';
import { SupplierFormDialogComponent } from './supplier-form-dialog.component';
import { DealCreateDialogComponent } from '../shared/deal-create-dialog.component';
import type {
  ISupplierDealApi,
  ISupplierSummaryApi,
} from './supplier.models';

const SUPPLIER = {
  id: 2,
  название: 'Брянск',
  город: 'Брянск',
  телефон: '89180000000',
};

const SUMMARY = {
  поставщикId: 2,
  название: 'Брянск',
  город: 'Брянск',
  телефон: '89180000000',
  сделок: 2,
  получено: 1000,
  отдано: 400,
  долг: 600,
  переплата: 0,
};

const DEALS = [
  { id: 'd1', номер: 'P-000001', долг: 200 },
  { id: 'd2', номер: 'P-000002', долг: 0, комментарий: 'Оплачено полностью' },
];

const PRODUCTS = [
  {
    id: 'a1',
    номер: 'П-000005',
    дата: '2023-10-23T00:00:00',
    сумма: 100,
    сделкаId: 'd2',
    auditId: 11,
    изменялась: true,
  },
  {
    id: 'a2',
    номер: 'П-000006',
    дата: '2024-05-01T00:00:00',
    сумма: 200,
    сделкаId: 'd2',
    auditId: 12,
    изменялась: false,
  },
];

const PAYMENTS = [
  {
    id: 20,
    дата: '2024-06-01T00:00:00',
    сумма: 300,
    сделкаId: 'd2',
    изменялась: true,
  },
];

describe('SupplierDetailComponent', () => {
  let fixture: ComponentFixture<SupplierDetailComponent>;
  let httpMock: HttpTestingController;

  function setup(
    id: string,
    narrow = false,
    permissions: Record<string, boolean> = {
      администратор: true,
      можноРедактироватьПоставщиков: true,
    },
  ): void {
    TestBed.configureTestingModule({
      imports: [SupplierDetailComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id })) },
        },
        {
          provide: BreakpointObserver,
          useValue: { observe: () => of({ matches: narrow, breakpoints: {} }) },
        },
      ],
    });

    fixture = TestBed.createComponent(SupplierDetailComponent);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    httpMock.expectOne('/api/counterparties/permissions').flush(permissions);
    fixture.detectChanges();
  }

  afterEach(() => {
    httpMock.verify();
  });

  function flushSupplier(
    summary: ISupplierSummaryApi = SUMMARY,
    deals: ISupplierDealApi[] = DEALS,
  ): void {
    httpMock.expectOne('/api/suppliers/2').flush(SUPPLIER);
    httpMock.expectOne('/api/suppliers/2/summary').flush(summary);
    httpMock.expectOne('/api/suppliers/2/deals').flush(deals);
    fixture.detectChanges();
  }

  function flushLatestDealData(): void {
    httpMock.expectOne('/api/suppliers/deals/d2/products').flush(PRODUCTS);
    httpMock.expectOne('/api/suppliers/deals/d2/payments').flush(PAYMENTS);
    fixture.detectChanges();
  }

  it('показывает шапку, сводку и данные последней сделки', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Брянск');
    expect(text).toContain('89180000000');
    expect(text).toContain('Получено');
    expect(text).toContain('1,000.00');
    expect(text).toContain('P-000002');
    expect(text).toContain('23.10.2023');
    expect(text).toContain('Итого:');

    expect(fixture.componentInstance.selectedDealId()).toBe('d2');
    expect(fixture.componentInstance.productsTotal()).toBe(300);
    expect(fixture.componentInstance.paymentsTotal()).toBe(300);

    // Кнопки «Принять товар»/«Выплатить» живут в блоках сделки, а не в шапке.
    expect(
      fixture.nativeElement.querySelector('header.card .toolbar'),
    ).toBeNull();

    const receiptLink = fixture.nativeElement.querySelector(
      'a[href="/suppliers/2/receipt/new?dealId=d2"]',
    );
    expect(receiptLink).toBeTruthy();
  });

  it('двойной клик по приходу открывает окно редактирования', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    const row = fixture.nativeElement.querySelector(
      'table.grid tbody tr',
    ) as HTMLElement;
    row.dispatchEvent(new MouseEvent('dblclick'));
    fixture.detectChanges();

    const editing = fixture.componentInstance.editing();
    expect(editing?.kind).toBe('product');
    expect(editing?.dealId).toBe('d2');
    expect(editing?.id).toBe('a1');
    expect(editing?.auditId).toBe(11);

    httpMock.expectOne('/api/suppliers/deals/d2/receipts/a1/rows').flush([]);
    httpMock.expectOne('/api/audit/supplier-invoice/11?limit=50').flush([]);
  });

  it('подсвечивает только строки, которые правились', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    const tables = (fixture.nativeElement as HTMLElement).querySelectorAll(
      'table.grid',
    );
    const productRows = tables[0].querySelectorAll('tbody tr');
    const paymentRow = tables[1].querySelector('tbody tr') as HTMLElement;

    expect((productRows[0] as HTMLElement).classList).toContain(
      'grid__row--edited',
    );
    expect((productRows[1] as HTMLElement).classList).not.toContain(
      'grid__row--edited',
    );
    expect(paymentRow.classList).toContain('grid__row--edited');
  });

  it('показывает дату выплаты в заголовке окна', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    const tables = (fixture.nativeElement as HTMLElement).querySelectorAll(
      'table.grid',
    );
    const paymentRow = tables[1].querySelector('tbody tr') as HTMLElement;

    paymentRow.dispatchEvent(new MouseEvent('dblclick'));
    fixture.detectChanges();

    expect(fixture.componentInstance.editing()?.title).toBe(
      'Отданные деньги (01.06.2024)',
    );

    httpMock.expectOne('/api/audit/supplier-payment/20?limit=50').flush([]);
  });

  it('фильтрует принятый товар и отданные деньги по дате «начиная»', () => {    setup('2');
    flushSupplier();
    flushLatestDealData();

    fixture.componentInstance.fromDate.set('2024-01-01');
    fixture.detectChanges();

    expect(fixture.componentInstance.filteredProducts().length).toBe(1);
    expect(fixture.componentInstance.productsTotal()).toBe(200);
    expect(fixture.componentInstance.filteredPayments().length).toBe(1);
    expect(fixture.componentInstance.paymentsTotal()).toBe(300);

    const text = fixture.nativeElement.textContent as string;
    expect(text).not.toContain('23.10.2023');
  });

  it('блок «КодСделки» свернут и показывает последнюю сделку', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('КодСделки');
    expect(text).toContain('№P-000002');
    expect(fixture.componentInstance.dealsOpen()).toBe(false);
    expect(fixture.nativeElement.querySelector('.grid--selectable')).toBeNull();

    const head = fixture.nativeElement.querySelector(
      '.block__head',
    ) as HTMLElement;
    head.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.dealsOpen()).toBe(true);
    expect(
      fixture.nativeElement.querySelector('.grid--selectable'),
    ).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Оплачено полностью');
  });

  it('выбор сделки загружает её товар и деньги', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    fixture.componentInstance.toggleDeals();
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll(
      '.grid--selectable tbody tr',
    ) as NodeListOf<HTMLElement>;
    expect(rows.length).toBe(2);
    rows[0].click();

    httpMock.expectOne('/api/suppliers/deals/d1/products').flush([
      {
        id: 'a9',
        номер: 'П-000009',
        дата: '2023-11-10T00:00:00',
        сумма: 200,
        сделкаId: 'd1',
      },
    ]);
    httpMock.expectOne('/api/suppliers/deals/d1/payments').flush([]);
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedDealId()).toBe('d1');
    expect(fixture.componentInstance.productsTotal()).toBe(200);
    expect(fixture.nativeElement.textContent).toContain('П-000009');
    expect(fixture.nativeElement.textContent).toContain('Нет отданных денег.');
  });

  it('создаёт сделку через модальное окно и выбирает её', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    fixture.componentInstance.toggleDeals();
    fixture.componentInstance.openDealDialog();
    fixture.detectChanges();

    const dialog = fixture.debugElement.query(
      By.directive(DealCreateDialogComponent),
    )?.componentInstance as DealCreateDialogComponent | undefined;

    expect(dialog).toBeTruthy();
    dialog?.submitted.emit({ number: 'ДОГ-2026-01', comment: 'Новая поставка' });

    const request = httpMock.expectOne({
      method: 'POST',
      url: '/api/suppliers/2/deals',
    });
    expect(request.request.body).toEqual({
      номер: 'ДОГ-2026-01',
      комментарий: 'Новая поставка',
    });
    request.flush({
      id: 'd3',
      номер: 'ДОГ-2026-01',
      долг: 0,
      комментарий: 'Новая поставка',
    });

    httpMock.expectOne('/api/suppliers/deals/d3/products').flush([]);
    httpMock.expectOne('/api/suppliers/deals/d3/payments').flush([]);
    httpMock.expectOne('/api/suppliers/2/summary').flush(SUMMARY);
    fixture.detectChanges();

    expect(fixture.componentInstance.deals().length).toBe(3);
    expect(fixture.componentInstance.selectedDealId()).toBe('d3');
    expect(fixture.componentInstance.dealDialogOpen()).toBe(false);
  });

  it('при пустом списке предлагает создать первую сделку', () => {
    setup('2');
    flushSupplier(SUMMARY, []);

    fixture.componentInstance.toggleDeals();
    fixture.detectChanges();

    const button = Array.from(
      fixture.nativeElement.querySelectorAll(
        'button',
      ) as NodeListOf<HTMLButtonElement>,
    ).find((item) => item.textContent?.includes('Создать первую сделку'));

    expect(button).toBeTruthy();
    button?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.dealDialogOpen()).toBe(true);
  });

  it('на узком экране объединяет блоки во вкладки', () => {
    setup('2', true);
    flushSupplier();
    flushLatestDealData();

    const element = fixture.nativeElement as HTMLElement;
    const tabs = element.querySelectorAll('app-tabs [role="tab"]');

    expect(tabs.length).toBe(2);
    expect(tabs[0].textContent).toContain('Принятый товар');
    expect(tabs[1].textContent).toContain('Отданные деньги');
    expect(element.querySelectorAll('.tabs__panel section.block').length).toBe(
      1,
    );
    expect(element.querySelectorAll('.blocks > section.block').length).toBe(1);
  });

  it('на широком экране показывает все три блока одновременно', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('app-tabs')).toBeNull();
    expect(element.querySelectorAll('.blocks > section.block').length).toBe(3);
  });

  it('показывает возврат от поставщика со знаком минус', () => {
    setup('2');
    flushSupplier();

    httpMock.expectOne('/api/suppliers/deals/d2/products').flush(PRODUCTS);
    httpMock.expectOne('/api/suppliers/deals/d2/payments').flush([
      {
        id: 20,
        дата: '2024-06-01T00:00:00',
        сумма: 300,
        сделкаId: 'd2',
        операцияТип: 1,
      },
      {
        id: 21,
        дата: '2024-06-02T00:00:00',
        сумма: 100,
        сделкаId: 'd2',
        операцияТип: 2,
      },
    ]);
    fixture.detectChanges();

    const component = fixture.componentInstance;

    expect(component.signedPaymentAmount(component.payments()[0])).toBe(-300);
    expect(component.paymentsTotal()).toBe(-200);
    expect(fixture.nativeElement.textContent).toContain('-300.00');
  });

  it('после удаления убирает строку и перечитывает итоги', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    fixture.componentInstance.applyDeleted({ kind: 'product', id: 'a1' });

    expect(
      fixture.componentInstance.products().map((product) => product.id),
    ).toEqual(['a2']);

    httpMock.expectOne('/api/suppliers/2/summary').flush(SUMMARY);
    httpMock.expectOne('/api/suppliers/2/deals').flush(DEALS);
  });

  it('показывает «Поставщик не найден» при 404', () => {
    setup('2');

    httpMock.expectOne('/api/suppliers/2/summary').flush({});
    httpMock.expectOne('/api/suppliers/2/deals').flush([]);
    httpMock
      .expectOne('/api/suppliers/2')
      .flush('', { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(fixture.componentInstance.notFound()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Поставщик не найден');
  });

  it('печатает приход по кнопке в строке и не открывает редактор', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    const printService = TestBed.inject(PrintService);
    const button = fixture.nativeElement.querySelector(
      'table.grid tbody button.print-icon-btn',
    ) as HTMLButtonElement;

    expect(button).toBeTruthy();
    button.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.editing()).toBeNull();

    httpMock
      .expectOne('/api/suppliers/deals/d2/receipts/a1/rows')
      .flush([
        {
          id: 1,
          номенклатураId: 5,
          номенклатура: 'ДСП 16 мм',
          единица: 'лист',
          количество: 3,
          цена: 100,
          сумма: 300,
        },
      ]);
    fixture.detectChanges();

    const job = printService.job();
    expect(job?.kind).toBe('goods-receipt');
    if (job?.kind === 'goods-receipt') {
      expect(job.number).toBe('П-000005');
      expect(job.rows[0].unit).toBe('лист');
      expect(job.total).toBe(300);
    }

    // Двойной клик по кнопке не должен всплывать до строки.
    button.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.editing()).toBeNull();
  });

  it('печатает кассовый ордер по выплате', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    const printService = TestBed.inject(PrintService);
    const buttons = fixture.nativeElement.querySelectorAll(
      'table.grid tbody button.print-icon-btn',
    ) as NodeListOf<HTMLButtonElement>;

    // Первая кнопка — приход, вторая таблица — выплата.
    const paymentButton = Array.from(buttons).find((button) =>
      button.getAttribute('aria-label')?.includes('кассового ордера'),
    );

    paymentButton?.click();
    fixture.detectChanges();

    const job = printService.job();
    expect(job?.kind).toBe('payment-order');
    if (job?.kind === 'payment-order') {
      expect(job.amount).toBe(300);
      expect(job.number).toBe('20');
    }
    expect(fixture.componentInstance.editing()).toBeNull();
  });

  it('открывает акт сверки и реестр операций из меню «Печать»', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    const printService = TestBed.inject(PrintService);
    const component = fixture.componentInstance;

    component.toggleDeals();
    fixture.detectChanges();

    component.printReconciliation();
    expect(printService.job()?.kind).toBe('reconciliation');

    component.printRegistry();
    expect(printService.job()?.kind).toBe('operations-registry');
  });

  it('открывает приход по кнопке редактирования в строке товара', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    const button = fixture.nativeElement.querySelector(
      'table.grid tbody button.edit-icon-btn',
    ) as HTMLButtonElement;

    expect(button).toBeTruthy();
    expect(button.getAttribute('title')).toBe('Редактировать');

    button.click();
    fixture.detectChanges();

    const editing = fixture.componentInstance.editing();
    expect(editing?.kind).toBe('product');
    expect(editing?.dealId).toBe('d2');
    expect(editing?.id).toBe('a1');
    expect(editing?.auditId).toBe(11);

    httpMock.expectOne('/api/suppliers/deals/d2/receipts/a1/rows').flush([]);
    httpMock.expectOne('/api/audit/supplier-invoice/11?limit=50').flush([]);
  });

  it('открывает выплату по кнопке редактирования в строке денег', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    const buttons = fixture.nativeElement.querySelectorAll(
      'table.grid tbody button.edit-icon-btn',
    ) as NodeListOf<HTMLButtonElement>;

    const paymentButton = Array.from(buttons).find((button) =>
      button.getAttribute('aria-label')?.includes('платёж'),
    );

    expect(paymentButton).toBeTruthy();
    paymentButton?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.editing()?.kind).toBe('payment');
    expect(fixture.componentInstance.editing()?.id).toBe(20);

    httpMock.expectOne('/api/audit/supplier-payment/20?limit=50').flush([]);
  });

  it('держит в ячейке действий две кнопки — редактирование и печать', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    const cell = fixture.nativeElement.querySelector(
      'table.grid tbody td.actions-col',
    ) as HTMLElement;

    expect(cell.querySelectorAll('button').length).toBe(2);
    expect(cell.querySelector('button.edit-icon-btn')).not.toBeNull();
    expect(cell.querySelector('button.print-icon-btn')).not.toBeNull();
  });

  it('двойной клик по ячейке действий не открывает редактор', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    const cell = fixture.nativeElement.querySelector(
      'table.grid tbody td.actions-col',
    ) as HTMLElement;

    cell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.editing()).toBeNull();
  });

  it('администратор редактирует карточку поставщика через PUT', () => {
    setup('2');
    flushSupplier();
    flushLatestDealData();

    const button = fixture.nativeElement.querySelector(
      '.edit-card-btn',
    ) as HTMLButtonElement;
    expect(button).not.toBeNull();
    button.click();
    fixture.detectChanges();

    const dialog = fixture.debugElement
      .query(By.directive(SupplierFormDialogComponent))
      .componentInstance as SupplierFormDialogComponent;
    dialog.submitted.emit({
      name: 'Брянск-2',
      city: 'Брянск',
      phone: '89180000000',
    });
    fixture.detectChanges();

    const request = httpMock.expectOne({
      url: '/api/suppliers/2',
      method: 'PUT',
    });
    expect(request.request.body).toEqual({
      название: 'Брянск-2',
      город: 'Брянск',
      телефон: '89180000000',
    });
    request.flush({
      id: 2,
      название: 'Брянск-2',
      город: 'Брянск',
      телефон: '89180000000',
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.editOpen()).toBe(false);
    expect(fixture.componentInstance.supplier()?.name).toBe('Брянск-2');
    expect(fixture.nativeElement.textContent).toContain('Брянск-2');
  });

  it('скрывает кнопку редактирования без права', () => {
    setup('2', false, {
      администратор: false,
      можноРедактироватьПоставщиков: false,
    });
    flushSupplier();
    flushLatestDealData();

    expect(fixture.nativeElement.querySelector('.edit-card-btn')).toBeNull();
  });
});
