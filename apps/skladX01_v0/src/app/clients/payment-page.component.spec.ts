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
import { PaymentPageComponent } from './payment-page.component';

const CLIENT = {
  id: 7,
  псевдоним: 'Тестовый клиент',
  фио: 'Иванов',
  телефон: '123',
  город: 'Туапсе',
  пределКредита: 1000,
  активен: true,
};

describe('PaymentPageComponent', () => {
  let fixture: ComponentFixture<PaymentPageComponent>;
  let httpMock: HttpTestingController;
  let router: Router;
  let toast: ToastService;

  function setup(dealId: string | null, mode?: string): void {
    TestBed.configureTestingModule({
      imports: [PaymentPageComponent],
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

    fixture = TestBed.createComponent(PaymentPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    toast = TestBed.inject(ToastService);
    fixture.detectChanges();
  }

  function flushClientAndDeals(): void {
    httpMock.expectOne('/api/clients/7').flush(CLIENT);
    httpMock.expectOne('/api/clients/7/marks').flush([
      { id: 'd1', номер: 'R-000001', долг: 1500 },
      { id: 'd2', номер: 'R-000002', долг: 0 },
    ]);

    fixture.detectChanges();
  }

  function buttonByText(text: string): HTMLButtonElement {
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll(
        'button.action',
      ) as NodeListOf<HTMLButtonElement>,
    );

    return buttons.find(
      (button) => button.textContent?.trim() === text,
    ) as HTMLButtonElement;
  }

  afterEach(() => {
    httpMock.verify();
  });

  it('показывает клиента, сделку и долг', () => {
    setup('d1');
    flushClientAndDeals();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Тестовый клиент');
    expect(text).toContain('R-000001');
    expect(text).toContain('1,500.00');
    expect(fixture.componentInstance.deal()?.id).toBe('d1');
  });

  it('предупреждает и блокирует сохранение без сделки', () => {
    setup(null);
    flushClientAndDeals();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Сделка не выбрана');
    expect(buttonByText('Принять деньги').disabled).toBe(true);
  });

  it('подставляет весь долг в сумму', () => {
    setup('d1');
    flushClientAndDeals();

    buttonByText('Внести весь долг').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.amount()).toBe('1500.00');
  });

  it('не отправляет нулевую сумму', () => {
    setup('d1');
    flushClientAndDeals();

    buttonByText('Принять деньги').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.saveError()).toBe(
      'Сумма должна быть больше нуля.',
    );
    httpMock.expectNone('/api/clients/marks/d1/payments');
  });

  it('отправляет платёж и возвращает в карточку клиента', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.setAmount({ target: { value: '1250,50' } } as unknown as Event);
    component.setPaymentMethod({ target: { value: '2' } } as unknown as Event);
    component.setDocumentNumber({
      target: { value: '  ПКО-15  ' },
    } as unknown as Event);
    component.setComment({
      target: { value: '  Оплата по счёту  ' },
    } as unknown as Event);
    fixture.detectChanges();

    const navigate = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const show = jest.spyOn(toast, 'show');

    buttonByText('Принять деньги').click();

    const request = httpMock.expectOne('/api/clients/marks/d1/payments');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      дата: component.date(),
      сумма: 1250.5,
      способОплаты: 2,
      номерДокумента: 'ПКО-15',
      комментарий: 'Оплата по счёту',
      возврат: false,
    });

    request.flush({
      id: 130,
      дата: '2026-11-19T00:00:00',
      сумма: 1250.5,
      сделкаId: 'd1',
      способОплаты: 2,
      номерДокумента: 'ПКО-15',
      комментарий: 'Оплата по счёту',
    });

    expect(show).toHaveBeenCalledWith('Деньги приняты.');
    expect(navigate).toHaveBeenCalledWith(['/clients', 7]);
    expect(component.saving()).toBe(false);
  });

  it('открывает предпросмотр кассового ордера после сохранения', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    const printService = TestBed.inject(PrintService);

    component.setAmount({ target: { value: '1250,50' } } as unknown as Event);
    component.setPrintAfterSave({
      target: { checked: true },
    } as unknown as Event);
    fixture.detectChanges();

    jest.spyOn(router, 'navigate').mockResolvedValue(true);
    buttonByText('Принять деньги').click();

    httpMock.expectOne('/api/clients/marks/d1/payments').flush({
      id: 130,
      дата: '2026-11-19T00:00:00',
      сумма: 1250.5,
      сделкаId: 'd1',
      способОплаты: 1,
      номерДокумента: 'ПКО-15',
      операцияТип: 1,
    });

    const document = printService.job();
    expect(document?.kind).toBe('cash-receipt');

    if (document?.kind === 'cash-receipt') {
      expect(document.number).toBe('ПКО-15');
      expect(document.amount).toBe(1250.5);
      expect(document.methodLabel).toBe('наличные');
      expect(document.isReturn).toBe(false);
    }
  });

  it('печатает расходный ордер при возврате денег', () => {
    setup('d1', 'return');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    const printService = TestBed.inject(PrintService);

    component.setAmount({ target: { value: '300' } } as unknown as Event);
    component.setPrintAfterSave({
      target: { checked: true },
    } as unknown as Event);
    fixture.detectChanges();

    jest.spyOn(router, 'navigate').mockResolvedValue(true);
    buttonByText('Вернуть деньги').click();

    httpMock.expectOne('/api/clients/marks/d1/payments').flush({
      id: 131,
      дата: '2026-11-19T00:00:00',
      сумма: 300,
      сделкаId: 'd1',
      способОплаты: 1,
      операцияТип: 2,
    });

    const document = printService.job();
    expect(document?.kind).toBe('cash-receipt');

    if (document?.kind === 'cash-receipt') {
      expect(document.isReturn).toBe(true);
      expect(document.amount).toBe(300);
    }
  });

  it('не открывает предпросмотр без чекбокса', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    const printService = TestBed.inject(PrintService);

    component.setAmount({ target: { value: '100' } } as unknown as Event);
    fixture.detectChanges();

    jest.spyOn(router, 'navigate').mockResolvedValue(true);
    buttonByText('Принять деньги').click();

    httpMock.expectOne('/api/clients/marks/d1/payments').flush({
      id: 132,
      дата: '2026-11-19T00:00:00',
      сумма: 100,
      сделкаId: 'd1',
    });

    expect(printService.job()).toBeNull();
  });

  it('показывает текст ошибки сервера', () => {
    setup('d1');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.setAmount({ target: { value: '100' } } as unknown as Event);
    fixture.detectChanges();

    buttonByText('Принять деньги').click();

    httpMock
      .expectOne('/api/clients/marks/d1/payments')
      .flush(
        { error: 'Номер документа длиннее 30 символов.' },
        { status: 400, statusText: 'Bad Request' },
      );

    expect(component.saveError()).toBe('Номер документа длиннее 30 символов.');
  });

  it('возвращает к клиенту по кнопке «Отмена» без сохранения', () => {
    setup('d1');
    flushClientAndDeals();

    const navigate = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    buttonByText('Отмена').click();

    expect(navigate).toHaveBeenCalledWith(['/clients', 7]);
    httpMock.expectNone('/api/clients/marks/d1/payments');
  });

  it('в режиме возврата шлёт возврат=true и подписывает кнопку', () => {
    setup('d1', 'return');
    flushClientAndDeals();

    const component = fixture.componentInstance;
    component.setAmount({ target: { value: '3000' } } as unknown as Event);
    fixture.detectChanges();

    expect(component.returnMode()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Возврат денег');

    buttonByText('Вернуть деньги').click();

    const request = httpMock.expectOne('/api/clients/marks/d1/payments');
    expect(request.request.body).toEqual({
      дата: component.date(),
      сумма: 3000,
      способОплаты: 1,
      номерДокумента: null,
      комментарий: null,
      возврат: true,
    });
  });
});
