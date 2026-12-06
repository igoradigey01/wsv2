import { TestBed } from '@angular/core/testing';

import { MOCK_RECONCILIATION } from '../print.fixtures';
import { ReconciliationActPrintComponent } from './reconciliation-act-print.component';

describe('ReconciliationActPrintComponent', () => {
  it('печатает сводку, приходы, выплаты и подписи', async () => {
    await TestBed.configureTestingModule({
      imports: [ReconciliationActPrintComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ReconciliationActPrintComponent);
    fixture.componentRef.setInput('document', MOCK_RECONCILIATION);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Акт сверки взаимных расчётов');
    expect(text).toContain('по сделке № P-000151');
    expect(text).toContain('Получено');
    expect(text).toContain('Отдано');
    expect(text).toContain('Долг');
    expect(text).toContain('Приходы товара');
    expect(text).toContain('Выплаты и возвраты');
    expect(text).toContain('П-D68EA2');
    expect(text).toContain('ПП-1042');
    expect(text).toContain('Поставщик');
    expect(text).toContain('Склад');
  });

  it('показывает возврат со знаком минус', async () => {
    await TestBed.configureTestingModule({
      imports: [ReconciliationActPrintComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ReconciliationActPrintComponent);
    fixture.componentRef.setInput('document', {
      ...MOCK_RECONCILIATION,
      payments: [
        {
          date: '2026-11-26T00:00:00',
          documentNumber: 'ВП-1',
          methodLabel: 'наличные',
          amount: 100,
          isReturn: true,
        },
      ],
    });
    fixture.detectChanges();

    expect(
      fixture.componentInstance.signedPayment(
        fixture.componentInstance.document().payments[0],
      ),
    ).toBe(-100);
  });
});
