import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { BreakpointObserver } from '@angular/cdk/layout';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { of } from 'rxjs';
import { PrintService } from '@wsv2/shared-feature-print';

import { ClientDetailComponent } from './client-detail.component';
import { ClientFormDialogComponent } from './client-form-dialog.component';
import { DealCreateDialogComponent } from '../shared/deal-create-dialog.component';

describe('ClientDetailComponent', () => {
  let fixture: ComponentFixture<ClientDetailComponent>;
  let httpMock: HttpTestingController;

  function setup(
    clientId: string,
    narrow = false,
    permissions: Record<string, boolean> = {
      администратор: true,
      можноРедактироватьКлиентов: true,
    },
  ): void {
    TestBed.configureTestingModule({
      imports: [ClientDetailComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: clientId })) },
        },
        {
          provide: BreakpointObserver,
          useValue: { observe: () => of({ matches: narrow, breakpoints: {} }) },
        },
      ],
    });

    fixture = TestBed.createComponent(ClientDetailComponent);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    httpMock.expectOne('/api/counterparties/permissions').flush(permissions);
    fixture.detectChanges();
  }

  afterEach(() => {
    httpMock.verify();
  });

  it('загружает клиента, метки и данные первой метки', () => {
    setup('7');

    httpMock.expectOne('/api/clients/7').flush({
      id: 7,
      псевдоним: 'Тестовый клиент',
      фио: 'Иванов',
      телефон: '123',
      город: 'Туапсе',
      пределКредита: 1000,
      активен: true,
    });

    httpMock.expectOne('/api/clients/7/summary').flush({
      клиентId: 7,
      псевдоним: 'Тестовый клиент',
      пределКредита: 1000,
      активен: true,
      сделок: 2,
      активныхСделок: 1,
      отгружено: 500,
      оплачено: 300,
      долг: 200,
      переплата: 0,
      превышенЛимит: false,
    });

    httpMock
      .expectOne('/api/clients/7/marks')
      .flush([
        { id: 'd1', номер: 'R-000001', долг: 200 },
        { id: 'd2', номер: 'R-000002', долг: 0 },
      ]);

    httpMock.expectOne('/api/clients/marks/d2/products').flush([
      {
        id: 10,
        номер: '5',
        дата: '2023-10-23T00:00:00',
        сумма: 100,
        сделкаId: 'd2',
      },
      {
        id: 11,
        номер: '6',
        дата: '2024-05-01T00:00:00',
        сумма: 200,
        сделкаId: 'd2',
      },
    ]);

    httpMock.expectOne('/api/clients/marks/d2/payments').flush([
      { id: 20, дата: '2024-06-01T00:00:00', сумма: 300, сделкаId: 'd2' },
    ]);

    fixture.detectChanges();

    expect(fixture.componentInstance.selectedMarkId()).toBe('d2');
    expect(fixture.componentInstance.productsTotal()).toBe(300);

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Тестовый клиент');
    expect(text).toContain('R-000002');
    expect(text).toContain('23.10.2023');
    expect(text).toContain('Итого:');
    expect(text).toContain('Отгружено');
    expect(text).toContain('Оплачено');
    expect(text).toContain('500.00');
    expect(text).toContain('300.00');
  });

  it('фильтрует товары и деньги по дате «начиная»', () => {
    setup('7');

    httpMock.expectOne('/api/clients/7').flush({
      id: 7,
      псевдоним: 'Тестовый клиент',
      фио: 'Иванов',
      телефон: '123',
      город: 'Туапсе',
      пределКредита: 1000,
      активен: true,
    });

    httpMock.expectOne('/api/clients/7/summary').flush({});

    httpMock
      .expectOne('/api/clients/7/marks')
      .flush([{ id: 'd1', номер: 'R-000001', долг: 200 }]);

    httpMock.expectOne('/api/clients/marks/d1/products').flush([
      {
        id: 10,
        номер: '5',
        дата: '2023-10-23T00:00:00',
        сумма: 100,
        сделкаId: 'd1',
      },
      {
        id: 11,
        номер: '6',
        дата: '2024-05-01T00:00:00',
        сумма: 200,
        сделкаId: 'd1',
      },
    ]);

    httpMock.expectOne('/api/clients/marks/d1/payments').flush([
      { id: 20, дата: '2023-12-01T00:00:00', сумма: 300, сделкаId: 'd1' },
      { id: 21, дата: '2024-06-01T00:00:00', сумма: 400, сделкаId: 'd1' },
    ]);

    fixture.componentInstance.fromDate.set('2024-01-01');
    fixture.detectChanges();

    expect(fixture.componentInstance.filteredProducts().length).toBe(1);
    expect(fixture.componentInstance.productsTotal()).toBe(200);
    expect(fixture.componentInstance.filteredPayments().length).toBe(1);
    expect(fixture.componentInstance.paymentsTotal()).toBe(400);

    const text = fixture.nativeElement.textContent as string;
    expect(text).not.toContain('23.10.2023');
  });

  it('показывает «Клиент не найден» при 404', () => {
    setup('99');

    httpMock.expectOne('/api/clients/99/summary').flush({});
    httpMock.expectOne('/api/clients/99/marks').flush([]);
    httpMock
      .expectOne('/api/clients/99')
      .flush('', { status: 404, statusText: 'Not Found' });

    fixture.detectChanges();

    expect(fixture.componentInstance.notFound()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Клиент не найден');
  });

  it('блок «КодСделки» свернут и показывает последнюю сделку', () => {
    setup('7');

    httpMock.expectOne('/api/clients/7').flush({
      id: 7,
      псевдоним: 'Тестовый клиент',
      фио: 'Иванов',
      телефон: '123',
      город: 'Туапсе',
      пределКредита: 1000,
      активен: true,
    });
    httpMock.expectOne('/api/clients/7/summary').flush({});
    httpMock.expectOne('/api/clients/7/marks').flush([
      { id: 'd1', номер: 'R-000001', долг: 200 },
      {
        id: 'd2',
        номер: 'R-000002',
        долг: 0,
        комментарий: 'Оплачено полностью',
      },
    ]);
    httpMock.expectOne('/api/clients/marks/d2/products').flush([]);
    httpMock.expectOne('/api/clients/marks/d2/payments').flush([]);

    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('КодСделки');
    expect(text).toContain('№R-000002');
    expect(fixture.componentInstance.dealsOpen()).toBe(false);
    expect(fixture.nativeElement.querySelector('.grid--selectable')).toBeNull();

    const head = fixture.nativeElement.querySelector(
      '.block__head',
    ) as HTMLElement;
    head.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.dealsOpen()).toBe(true);
    expect(fixture.nativeElement.querySelector('.grid--selectable')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Оплачено полностью');
  });

  it('создаёт сделку через POST и выбирает её', () => {
    setup('7');

    httpMock.expectOne('/api/clients/7').flush({
      id: 7,
      псевдоним: 'Тестовый клиент',
      фио: 'Иванов',
      телефон: '123',
      город: 'Туапсе',
      пределКредита: 1000,
      активен: true,
    });
    httpMock.expectOne('/api/clients/7/summary').flush({});
    httpMock
      .expectOne('/api/clients/7/marks')
      .flush([{ id: 'd1', номер: 'R-000001', долг: 200 }]);
    httpMock.expectOne('/api/clients/marks/d1/products').flush([]);
    httpMock.expectOne('/api/clients/marks/d1/payments').flush([]);

    fixture.componentInstance.toggleDeals();
    fixture.componentInstance.openDealDialog();
    fixture.detectChanges();

    const dialog = fixture.debugElement.query(
      By.directive(DealCreateDialogComponent),
    )?.componentInstance as DealCreateDialogComponent | undefined;

    expect(dialog).toBeTruthy();
    dialog?.submitted.emit({ number: null, comment: 'тест' });

    const request = httpMock.expectOne({
      method: 'POST',
      url: '/api/clients/7/marks',
    });
    expect(request.request.body).toEqual({ комментарий: 'тест' });
    request.flush({ id: 'd2', номер: 'R-000002', долг: 0 });
    httpMock.expectOne('/api/clients/marks/d2/products').flush([]);
    httpMock.expectOne('/api/clients/marks/d2/payments').flush([]);
    httpMock.expectOne('/api/clients/7/summary').flush({});

    fixture.detectChanges();

    expect(fixture.componentInstance.marks().length).toBe(2);
    expect(fixture.componentInstance.selectedMarkId()).toBe('d2');
    expect(fixture.componentInstance.dealDialogOpen()).toBe(false);
  });

  it('при пустом списке предлагает создать первую сделку', () => {
    setup('7');

    httpMock.expectOne('/api/clients/7').flush({
      id: 7,
      псевдоним: 'Тестовый клиент',
      фио: 'Иванов',
      телефон: '123',
      город: 'Туапсе',
      пределКредита: 1000,
      активен: true,
    });
    httpMock.expectOne('/api/clients/7/summary').flush({});
    httpMock.expectOne('/api/clients/7/marks').flush([]);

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

  it('подсвечивает отрицательный долг', () => {
    setup('7');

    httpMock.expectOne('/api/clients/7').flush({
      id: 7,
      псевдоним: 'Тестовый клиент',
      фио: 'Иванов',
      телефон: '123',
      город: 'Туапсе',
      пределКредита: 1000,
      активен: true,
    });
    httpMock.expectOne('/api/clients/7/summary').flush({});
    httpMock
      .expectOne('/api/clients/7/marks')
      .flush([{ id: 'd1', номер: 'R-000002', долг: -10300 }]);
    httpMock.expectOne('/api/clients/marks/d1/products').flush([]);
    httpMock.expectOne('/api/clients/marks/d1/payments').flush([]);

    fixture.componentInstance.toggleDeals();
    fixture.detectChanges();

    const negative = fixture.nativeElement.querySelectorAll('td.num--negative');
    expect(negative.length).toBe(1);
  });

  it('на узком экране прячет блоки «Отпущенный товар» и «Принятые деньги» во вкладки', () => {
    setup('7', true);

    httpMock.expectOne('/api/clients/7').flush({
      id: 7,
      псевдоним: 'Тестовый клиент',
      фио: 'Иванов',
      телефон: '123',
      город: 'Туапсе',
      пределКредита: 1000,
      активен: true,
    });
    httpMock.expectOne('/api/clients/7/summary').flush({});
    httpMock
      .expectOne('/api/clients/7/marks')
      .flush([{ id: 'd1', номер: 'R-000001', долг: 200 }]);
    httpMock.expectOne('/api/clients/marks/d1/products').flush([]);
    httpMock.expectOne('/api/clients/marks/d1/payments').flush([]);

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const tabs = element.querySelectorAll('app-tabs [role="tab"]');

    expect(tabs.length).toBe(2);
    expect(tabs[0].textContent).toContain('Отпущенный товар');
    expect(tabs[1].textContent).toContain('Принятые деньги');

    // Внутри панели вкладок — ровно один блок, снаружи остаётся только «КодСделки».
    expect(element.querySelectorAll('.tabs__panel section.block').length).toBe(1);
    expect(
      element.querySelectorAll('.blocks > section.block').length,
    ).toBe(1);
  });

  it('оставляет табличную раскладку: шапка сверху, без подписей data-label', () => {
    setup('7', true);
    flushBase();

    fixture.componentInstance.toggleDeals();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const tables = element.querySelectorAll('table.grid');

    expect(tables.length).toBeGreaterThan(0);

    tables.forEach((table) => {
      expect(table.querySelector('thead th')).not.toBeNull();
      expect(table.parentElement?.classList).toContain('table-scroll');
      expect(table.querySelector('[data-label]')).toBeNull();
    });
  });

  it('на широком экране показывает оба блока без вкладок', () => {    setup('7');

    httpMock.expectOne('/api/clients/7').flush({
      id: 7,
      псевдоним: 'Тестовый клиент',
      фио: 'Иванов',
      телефон: '123',
      город: 'Туапсе',
      пределКредита: 1000,
      активен: true,
    });
    httpMock.expectOne('/api/clients/7/summary').flush({});
    httpMock
      .expectOne('/api/clients/7/marks')
      .flush([{ id: 'd1', номер: 'R-000001', долг: 200 }]);
    httpMock.expectOne('/api/clients/marks/d1/products').flush([]);
    httpMock.expectOne('/api/clients/marks/d1/payments').flush([]);

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('app-tabs')).toBeNull();
    expect(
      element.querySelectorAll('.blocks > section.block').length,
    ).toBe(3);
  });

  function flushBase(): void {
    httpMock.expectOne('/api/clients/7').flush({
      id: 7,
      псевдоним: 'Тестовый клиент',
      фио: 'Иванов',
      телефон: '123',
      город: 'Туапсе',
      пределКредита: 1000,
      активен: true,
    });
    httpMock.expectOne('/api/clients/7/summary').flush({
      клиентId: 7,
      псевдоним: 'Тестовый клиент',
      пределКредита: 1000,
      активен: true,
      сделок: 1,
      активныхСделок: 1,
      отгружено: 100,
      оплачено: 300,
      долг: -200,
      переплата: 200,
      превышенЛимит: false,
    });
    httpMock
      .expectOne('/api/clients/7/marks')
      .flush([{ id: 'd1', номер: 'R-000001', долг: -200 }]);
    httpMock.expectOne('/api/clients/marks/d1/products').flush([
      {
        id: 10,
        номер: '5',
        дата: '2023-10-23T00:00:00',
        сумма: 100,
        сделкаId: 'd1',
        изменялась: true,
      },
    ]);
    httpMock.expectOne('/api/clients/marks/d1/payments').flush([
      {
        id: 20,
        дата: '2023-12-01T00:00:00',
        сумма: 300,
        сделкаId: 'd1',
        изменялась: true,
      },
    ]);

    fixture.detectChanges();
  }

  it('выбирает строку кликом и открывает окно редактирования двойным кликом', () => {
    setup('7');
    flushBase();

    const element = fixture.nativeElement as HTMLElement;
    const rows = element
      .querySelectorAll('table.grid')[0]
      .querySelectorAll('tbody tr');
    const firstRow = rows[0] as HTMLElement;

    firstRow.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedProductId()).toBe(10);
    expect(firstRow.classList).toContain('grid__row--active');

    firstRow.dispatchEvent(new MouseEvent('dblclick'));
    fixture.detectChanges();

    expect(fixture.componentInstance.editing()).toEqual({
      kind: 'product',
      dealId: 'd1',
      id: 10,
      title: 'Накладная №5',
      amount: 100,
    });

    httpMock.expectOne('/api/clients/marks/d1/products/10/rows').flush([]);
    httpMock.expectOne('/api/audit/invoice/10?limit=50').flush([]);
    fixture.detectChanges();

    expect(element.querySelector('app-record-edit-dialog')).not.toBeNull();
  });

  it('подсвечивает строки, которые правились', () => {
    setup('7');
    flushBase();

    const tables = (fixture.nativeElement as HTMLElement).querySelectorAll(
      'table.grid',
    );
    const productRow = tables[0].querySelector('tbody tr') as HTMLElement;
    const paymentRow = tables[1].querySelector('tbody tr') as HTMLElement;

    expect(productRow.classList).toContain('grid__row--edited');
    expect(paymentRow.classList).toContain('grid__row--edited');
    expect(productRow.getAttribute('title')).toBe('Данные изменялись');
  });

  it('показывает дату платежа в заголовке окна', () => {
    setup('7');
    flushBase();

    const tables = (fixture.nativeElement as HTMLElement).querySelectorAll(
      'table.grid',
    );
    const paymentRow = tables[1].querySelector('tbody tr') as HTMLElement;

    paymentRow.dispatchEvent(new MouseEvent('dblclick'));
    fixture.detectChanges();

    expect(fixture.componentInstance.editing()?.title).toBe(
      'Принятые деньги (01.12.2023)',
    );

    httpMock.expectOne('/api/audit/payment/20?limit=50').flush([]);
  });

  it('после сохранения обновляет сумму и перечитывает долг', () => {
    setup('7');
    flushBase();

    fixture.componentInstance.applySaved({
      kind: 'payment',
      id: 20,
      amount: 450,
    });

    httpMock.expectOne('/api/clients/7/summary').flush({
      клиентId: 7,
      псевдоним: 'Тестовый клиент',
      пределКредита: 1000,
      активен: true,
      сделок: 1,
      активныхСделок: 1,
      отгружено: 100,
      оплачено: 450,
      долг: -350,
      переплата: 350,
      превышенЛимит: false,
    });
    httpMock
      .expectOne('/api/clients/7/marks')
      .flush([{ id: 'd1', номер: 'R-000001', долг: -350 }]);

    fixture.detectChanges();

    expect(fixture.componentInstance.payments()[0].amount).toBe(450);
    expect(fixture.componentInstance.paymentsTotal()).toBe(450);
    expect(fixture.componentInstance.summary()?.debt).toBe(-350);
  });

  it('показывает возвраты со знаком минус и вторичные кнопки', () => {
    setup('7');

    httpMock.expectOne('/api/clients/7').flush({
      id: 7,
      псевдоним: 'Тестовый клиент',
      фио: 'Иванов',
      телефон: '123',
      город: 'Туапсе',
      пределКредита: 1000,
      активен: true,
    });
    httpMock.expectOne('/api/clients/7/summary').flush({});
    httpMock
      .expectOne('/api/clients/7/marks')
      .flush([{ id: 'd1', номер: 'R-000001', долг: 0 }]);
    httpMock.expectOne('/api/clients/marks/d1/products').flush([
      {
        id: 10,
        номер: 'О-1',
        дата: '2026-11-01T00:00:00',
        сумма: 10000,
        сделкаId: 'd1',
      },
      {
        id: 11,
        номер: 'В-1',
        дата: '2026-11-02T00:00:00',
        сумма: -2000,
        сделкаId: 'd1',
      },
    ]);
    httpMock.expectOne('/api/clients/marks/d1/payments').flush([
      {
        id: 20,
        дата: '2026-11-01T00:00:00',
        сумма: 1000,
        сделкаId: 'd1',
        операцияТип: 1,
      },
      {
        id: 21,
        дата: '2026-11-02T00:00:00',
        сумма: 300,
        сделкаId: 'd1',
        операцияТип: 2,
      },
    ]);

    fixture.detectChanges();

    const component = fixture.componentInstance;

    expect(component.productsTotal()).toBe(8000);
    expect(component.paymentsTotal()).toBe(700);
    expect(component.signedPaymentAmount(component.payments()[1])).toBe(-300);

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Оформить возврат');
    expect(text).toContain('Вернуть деньги');

    const negative = fixture.nativeElement.querySelectorAll('td.num--negative');
    expect(negative.length).toBeGreaterThanOrEqual(2);
  });

  it('после удаления убирает строку из списка', () => {
    setup('7');
    flushBase();

    fixture.componentInstance.applyDeleted({ kind: 'payment', id: 20 });

    httpMock.expectOne('/api/clients/7/summary').flush({});
    httpMock.expectOne('/api/clients/7/marks').flush([]);

    fixture.detectChanges();

    expect(fixture.componentInstance.payments()).toHaveLength(0);
  });

  it('печатает накладную по кнопке в строке товара', () => {
    setup('7');
    flushBase();

    const printService = TestBed.inject(PrintService);
    const component = fixture.componentInstance;

    component.printInvoice(component.products()[0]);

    httpMock
      .expectOne('/api/clients/marks/d1/products/10/rows')
      .flush([
        {
          id: 1,
          номенклатураId: 5,
          номенклатура: 'ДСП 16 мм',
          единица: 'лист',
          количество: 2,
          цена: 50,
          сумма: 100,
        },
      ]);

    const document = printService.job();
    expect(document?.kind).toBe('goods-issue');
    expect(document?.client.name).toBe('Тестовый клиент');

    if (document?.kind === 'goods-issue') {
      expect(document.rows[0].unit).toBe('лист');
      expect(document.total).toBe(100);
      expect(document.isReturn).toBe(false);
    }
  });

  it('печатает кассовый ордер по строке платежа', () => {
    setup('7');
    flushBase();

    const printService = TestBed.inject(PrintService);
    const component = fixture.componentInstance;

    component.printPayment(component.payments()[0]);

    const document = printService.job();
    expect(document?.kind).toBe('cash-receipt');

    if (document?.kind === 'cash-receipt') {
      expect(document.client.name).toBe('Тестовый клиент');
      expect(document.isReturn).toBe(false);
    }
  });

  it('открывает акт сверки и реестр операций по сделке', () => {
    setup('7');
    flushBase();

    const printService = TestBed.inject(PrintService);
    const component = fixture.componentInstance;

    component.printReconciliation();
    expect(printService.job()?.kind).toBe('client-reconciliation');

    component.printRegistry();
    expect(printService.job()?.kind).toBe('client-operations-registry');
  });

  it('печатает документ, выбранный в окне редактирования', () => {
    setup('7');
    flushBase();

    const printService = TestBed.inject(PrintService);
    const component = fixture.componentInstance;

    component.printFromEditor({ kind: 'payment', id: 20 });

    expect(printService.job()?.kind).toBe('cash-receipt');
  });

  it('двойной клик по кнопке печати не открывает редактор', () => {
    setup('7');
    flushBase();

    const button = fixture.nativeElement.querySelector(
      '.print-icon-btn',
    ) as HTMLButtonElement;

    button.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.editing()).toBeNull();
  });

  it('открывает накладную по кнопке редактирования в строке товара', () => {
    setup('7');
    flushBase();

    const button = fixture.nativeElement.querySelector(
      'table.grid tbody button.edit-icon-btn',
    ) as HTMLButtonElement;

    expect(button).toBeTruthy();
    expect(button.getAttribute('title')).toBe('Редактировать');

    button.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.editing()).toEqual({
      kind: 'product',
      dealId: 'd1',
      id: 10,
      title: 'Накладная №5',
      amount: 100,
    });

    httpMock.expectOne('/api/clients/marks/d1/products/10/rows').flush([]);
    httpMock.expectOne('/api/audit/invoice/10?limit=50').flush([]);
  });

  it('открывает платёж по кнопке редактирования в строке денег', () => {
    setup('7');
    flushBase();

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

    httpMock.expectOne('/api/audit/payment/20?limit=50').flush([]);
  });

  it('держит в ячейке действий две кнопки — редактирование и печать', () => {
    setup('7');
    flushBase();

    const cell = fixture.nativeElement.querySelector(
      'table.grid tbody td.actions-col',
    ) as HTMLElement;

    expect(cell.querySelectorAll('button').length).toBe(2);
    expect(cell.querySelector('button.edit-icon-btn')).not.toBeNull();
    expect(cell.querySelector('button.print-icon-btn')).not.toBeNull();
  });

  it('двойной клик по ячейке действий не открывает редактор', () => {
    setup('7');
    flushBase();

    const cell = fixture.nativeElement.querySelector(
      'table.grid tbody td.actions-col',
    ) as HTMLElement;

    cell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.editing()).toBeNull();
  });

  it('администратор редактирует карточку клиента через PUT', () => {
    setup('7');
    flushBase();

    const button = fixture.nativeElement.querySelector(
      '.edit-card-btn',
    ) as HTMLButtonElement;
    expect(button).not.toBeNull();
    button.click();
    fixture.detectChanges();

    const dialog = fixture.debugElement
      .query(By.directive(ClientFormDialogComponent))
      .componentInstance as ClientFormDialogComponent;
    dialog.submitted.emit({
      alias: 'Новый псевдоним',
      fullName: 'Иванов Иван',
      phone: '123',
      city: 'Туапсе',
      creditLimit: 1000,
      active: true,
    });
    fixture.detectChanges();

    const request = httpMock.expectOne({ url: '/api/clients/7', method: 'PUT' });
    expect(request.request.body).toEqual({
      псевдоним: 'Новый псевдоним',
      фио: 'Иванов Иван',
      телефон: '123',
      город: 'Туапсе',
      пределКредита: 1000,
      активен: true,
    });
    request.flush({
      id: 7,
      псевдоним: 'Новый псевдоним',
      фио: 'Иванов Иван',
      телефон: '123',
      город: 'Туапсе',
      пределКредита: 1000,
      активен: true,
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.editOpen()).toBe(false);
    expect(fixture.componentInstance.client()?.alias).toBe('Новый псевдоним');
    expect(fixture.nativeElement.textContent).toContain('Новый псевдоним');
  });

  it('скрывает кнопку редактирования без права', () => {
    setup('7', false, {
      администратор: false,
      можноРедактироватьКлиентов: false,
    });
    flushBase();

    expect(fixture.nativeElement.querySelector('.edit-card-btn')).toBeNull();
  });
});
