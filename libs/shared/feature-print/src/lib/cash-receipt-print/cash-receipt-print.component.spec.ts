import { TestBed } from '@angular/core/testing';

import { MOCK_CASH_RECEIPT } from '../print.fixtures';
import { CashReceiptPrintComponent } from './cash-receipt-print.component';

describe('CashReceiptPrintComponent', () => {
  async function render(
    document = MOCK_CASH_RECEIPT,
  ): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [CashReceiptPrintComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(CashReceiptPrintComponent);
    fixture.componentRef.setInput('document', document);
    fixture.detectChanges();

    return fixture.nativeElement as HTMLElement;
  }

  it('печатает приходный кассовый ордер с суммой прописью', async () => {
    const element = await render();
    const text = element.textContent as string;

    expect(text).toContain('Приходный кассовый ордер');
    expect(text).toContain('Квитанция о приёме денег');
    expect(text).toContain('ПКО-15');
    expect(text).toContain('ИП Кузнецов');
    expect(text).toContain('наличные');
    expect(text).toContain('5,000.00');
    expect(text).toContain('Пять тысяч рублей 00 копеек');
    expect(text).toContain('Кассир');
    expect(text).toContain('Плательщик');
  });

  it('подписывает расходный ордер при возврате клиенту', async () => {
    const element = await render({
      ...MOCK_CASH_RECEIPT,
      isReturn: true,
    });
    const text = element.textContent as string;

    expect(text).toContain('Расходный кассовый ордер');
    expect(text).toContain('Квитанция о выдаче денег');
    expect(text).toContain('Возврат клиенту');
    expect(text).toContain('Получатель');
  });
});
