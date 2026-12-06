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
import { SupplierPaymentPageComponent } from './payment-page.component';

const SUPPLIER = {
  id: 7,
  название: 'Тестовый поставщик',
  город: 'Туапсе',
  телефон: '123',
};

const DEALS = [
  { id: 'd1', номер: 'P-000001', долг: 1500 },
  { id: 'd2', номер: 'P-000002', долг: 0 },
];

describe('SupplierPaymentPageComponent', () => {
  let fixture: ComponentFixture<SupplierPaymentPageComponent>;
  let httpMock: HttpTestingController;
  let router: Router;
  let toast: ToastService;

  function setup(dealId: string | null, mode?: string): void {
    TestBed.configureTestingModule({
      imports: [SupplierPaymentPageComponent],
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

    fixture = TestBed.createComponent(SupplierPaymentPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    toast = TestBed.inject(ToastService);
    fixture.detectChanges();
  }

  function flushSupplierAndDeals(): void {
    httpMock.expectOne('/api/suppliers/7').flush(SUPPLIER);
    httpMock.expectOne('/api/suppliers/7/deals').flush(DEALS);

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

  it('показывает поставщика, сделку и долг', () => {
    setup('d1');
    flushSupplierAndDeals();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Тестовый поставщик');
    expect(text).toContain('P-000001');
    expect(text).toContain('1,500.00');
    expect(fixture.componentInstance.deal()?.id).toBe('d1');
  });

  it('предупреждает и блокирует сохранение без сделки', () => {
    setup(null);
    flushSupplierAndDeals();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Сделка не выбрана');
    expect(buttonByText('Выплатить').disabled).toBe(true);
  });

  it('подставляет весь долг в сумму', () => {
    setup('d1');
    flushSupplierAndDeals();

    buttonByText('Внести весь долг').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.amount()).toBe('1500.00');
  });

  it('не отправляет нулевую сумму', () => {
    setup('d1');
    flushSupplierAndDeals();

    buttonByText('Выплатить').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.saveError()).toBe(
      'Сумма должна быть больше нуля.',
    );
    httpMock.expectNone('/api/suppliers/deals/d1/payments');
  });

  it('отправляет выплату и возвращает в карточку поставщика', () => {
    setup('d1');
    flushSupplierAndDeals();

    const component = fixture.componentInstance;
    component.setAmount({ target: { value: '1250,50' } } as unknown as Event);
    component.setPaymentMethod({ target: { value: '2' } } as unknown as Event);
    component.setDocumentNumber({
      target: { value: '  ПП-15  ' },
    } as unknown as Event);
    component.setComment({
      target: { value: '  Оплата по счёту  ' },
    } as unknown as Event);
    fixture.detectChanges();

    const navigate = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const show = jest.spyOn(toast, 'show');

    buttonByText('Выплатить').click();

    const request = httpMock.expectOne('/api/suppliers/deals/d1/payments');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      дата: component.date(),
      сумма: 1250.5,
      способОплаты: 2,
      номерДокумента: 'ПП-15',
      комментарий: 'Оплата по счёту',
      возврат: false,
    });

    request.flush({
      id: 130,
      дата: '2026-11-19T00:00:00',
      сумма: 1250.5,
      сделкаId: 'd1',
      способОплаты: 2,
      номерДокумента: 'ПП-15',
      комментарий: 'Оплата по счёту',
      операцияТип: 2,
    });

    expect(show).toHaveBeenCalledWith('Деньги выплачены.');
    expect(navigate).toHaveBeenCalledWith(['/suppliers', 7]);
    expect(component.saving()).toBe(false);
  });

  it('открывает предпросмотр ордера после сохранения', () => {
    setup('d1');
    flushSupplierAndDeals();

    const component = fixture.componentInstance;
    const printService = TestBed.inject(PrintService);
    jest.spyOn(router, 'navigate').mockResolvedValue(true);

    component.setAmount({ target: { value: '1250,50' } } as unknown as Event);
    component.setDocumentNumber({
      target: { value: 'ПП-15' },
    } as unknown as Event);

    const checkbox = fixture.nativeElement.querySelector(
      '.print-after input',
    ) as HTMLInputElement;
    checkbox.click();
    fixture.detectChanges();

    expect(component.printAfterSave()).toBe(true);

    buttonByText('Выплатить').click();

    httpMock.expectOne('/api/suppliers/deals/d1/payments').flush({
      id: 130,
      дата: '2026-11-19T00:00:00',
      сумма: 1250.5,
      сделкаId: 'd1',
      способОплаты: 1,
      номерДокумента: 'ПП-15',
      комментарий: null,
      операцияТип: 2,
    });
    fixture.detectChanges();

    const job = printService.job();
    expect(job?.kind).toBe('payment-order');
    if (job?.kind === 'payment-order') {
      expect(job.number).toBe('ПП-15');
      expect(job.amount).toBe(1250.5);
      expect(job.deal.number).toBe('P-000001');
      expect(job.isReturn).toBe(false);
    }
  });

  it('показывает текст ошибки сервера', () => {
    setup('d1');
    flushSupplierAndDeals();

    const component = fixture.componentInstance;
    component.setAmount({ target: { value: '100' } } as unknown as Event);
    fixture.detectChanges();

    buttonByText('Выплатить').click();

    httpMock
      .expectOne('/api/suppliers/deals/d1/payments')
      .flush(
        { error: 'Номер документа длиннее 30 символов.' },
        { status: 400, statusText: 'Bad Request' },
      );

    expect(component.saveError()).toBe('Номер документа длиннее 30 символов.');
  });

  it('возвращает к поставщику по кнопке «Отмена» без сохранения', () => {
    setup('d1');
    flushSupplierAndDeals();

    const navigate = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    buttonByText('Отмена').click();

    expect(navigate).toHaveBeenCalledWith(['/suppliers', 7]);
    httpMock.expectNone('/api/suppliers/deals/d1/payments');
  });

  it('в режиме возврата шлёт возврат=true и подписывает кнопку', () => {
    setup('d1', 'return');
    flushSupplierAndDeals();

    const component = fixture.componentInstance;
    component.setAmount({ target: { value: '3000' } } as unknown as Event);
    fixture.detectChanges();

    expect(component.returnMode()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(
      'Возврат от поставщика',
    );

    buttonByText('Принять возврат').click();

    const request = httpMock.expectOne('/api/suppliers/deals/d1/payments');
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
