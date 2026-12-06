import { TestBed } from '@angular/core/testing';

import { MOCK_CLIENT_RECONCILIATION } from '../print.fixtures';
import { ClientReconciliationPrintComponent } from './client-reconciliation-print.component';

describe('ClientReconciliationPrintComponent', () => {
  async function render(
    document = MOCK_CLIENT_RECONCILIATION,
  ): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [ClientReconciliationPrintComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ClientReconciliationPrintComponent);
    fixture.componentRef.setInput('document', document);
    fixture.detectChanges();

    return fixture.nativeElement as HTMLElement;
  }

  it('печатает реквизиты, сводку и таблицы отгрузок и оплат', async () => {
    const element = await render();
    const text = element.textContent as string;

    expect(text).toContain('Акт сверки с клиентом');
    expect(text).toContain('ИП Кузнецов');
    expect(text).toContain('R-000151');
    expect(text).toContain('Отпущено');
    expect(text).toContain('Оплачено');
    expect(text).toContain('Долг');
    expect(text).toContain('Отгрузки товара');
    expect(text).toContain('О-5F3A1B');
    expect(text).toContain('Оплаты и возвраты');
    expect(text).toContain('ПКО-15');
    expect(text).toContain('Клиент');
    expect(text).toContain('Склад');
  });

  it('показывает переплату при отрицательном сальдо', async () => {
    const element = await render({
      ...MOCK_CLIENT_RECONCILIATION,
      debt: -1500,
    });
    const text = element.textContent as string;

    expect(text).toContain('Переплата');
    expect(text).toContain('1,500.00');
  });
});
