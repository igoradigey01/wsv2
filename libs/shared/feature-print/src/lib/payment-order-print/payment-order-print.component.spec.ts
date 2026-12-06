import { TestBed } from '@angular/core/testing';

import { MOCK_PAYMENT_ORDER } from '../print.fixtures';
import { PaymentOrderPrintComponent } from './payment-order-print.component';

describe('PaymentOrderPrintComponent', () => {
  it('печатает ордер и сумму прописью', async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentOrderPrintComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(PaymentOrderPrintComponent);
    fixture.componentRef.setInput('document', MOCK_PAYMENT_ORDER);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Расходный кассовый ордер');
    expect(text).toContain('Квитанция о выплате');
    expect(text).toContain('ПП-1042');
    expect(text).toContain('ООО «Вектор»');
    expect(text).toContain('наличные');
    expect(text).toContain('Одиннадцать тысяч триста семьдесят рублей');
    expect(text).toContain('Кассир');
    expect(text).toContain('Получатель');
  });

  it('для возврата печатает приходный ордер', async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentOrderPrintComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(PaymentOrderPrintComponent);
    fixture.componentRef.setInput('document', {
      ...MOCK_PAYMENT_ORDER,
      isReturn: true,
    });
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Приходный кассовый ордер');
    expect(text).toContain('Квитанция о приёме денег');
  });
});
