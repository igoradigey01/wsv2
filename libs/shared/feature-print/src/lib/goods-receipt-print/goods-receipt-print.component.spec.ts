import { TestBed } from '@angular/core/testing';

import { MOCK_GOODS_RECEIPT } from '../print.fixtures';
import { GoodsReceiptPrintComponent } from './goods-receipt-print.component';

describe('GoodsReceiptPrintComponent', () => {
  it('печатает шапку, строки, итог и подписи', async () => {
    await TestBed.configureTestingModule({
      imports: [GoodsReceiptPrintComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(GoodsReceiptPrintComponent);
    fixture.componentRef.setInput('document', MOCK_GOODS_RECEIPT);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Приходная накладная');
    expect(text).toContain('П-D68EA2');
    expect(text).toContain('22.11.2026');
    expect(text).toContain('ООО «Вектор»');
    expect(text).toContain('P-000151');
    expect(text).toContain('МДФ шлифованное');
    expect(text).toContain('лист');
    expect(text).toContain('11,370.00');
    expect(text).toContain('Сдал');
    expect(text).toContain('Принял');
  });

  it('подписывает возвратную накладную', async () => {
    await TestBed.configureTestingModule({
      imports: [GoodsReceiptPrintComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(GoodsReceiptPrintComponent);
    fixture.componentRef.setInput('document', {
      ...MOCK_GOODS_RECEIPT,
      isReturn: true,
      number: 'ВП-ABC123',
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Возвратная накладная',
    );
  });
});
