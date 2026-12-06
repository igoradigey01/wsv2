import { TestBed } from '@angular/core/testing';

import { MOCK_GOODS_ISSUE } from '../print.fixtures';
import { GoodsIssuePrintComponent } from './goods-issue-print.component';

describe('GoodsIssuePrintComponent', () => {
  async function render(
    document = MOCK_GOODS_ISSUE,
  ): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [GoodsIssuePrintComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(GoodsIssuePrintComponent);
    fixture.componentRef.setInput('document', document);
    fixture.detectChanges();

    return fixture.nativeElement as HTMLElement;
  }

  it('печатает шапку, строки, единицы, итог и подписи', async () => {
    const element = await render();
    const text = element.textContent as string;

    expect(text).toContain('Расходная накладная');
    expect(text).toContain('Товарный чек');
    expect(text).toContain('О-5F3A1B');
    expect(text).toContain('19.11.2026');
    expect(text).toContain('ИП Кузнецов');
    expect(text).toContain('R-000151');
    expect(text).toContain('МДФ шлифованное');
    expect(text).toContain('лист');
    expect(text).toContain('8,000.00');
    expect(text).toContain('Отпустил');
    expect(text).toContain('Получил');
  });

  it('подписывает возвратную накладную', async () => {
    const element = await render({
      ...MOCK_GOODS_ISSUE,
      isReturn: true,
    });
    const text = element.textContent as string;

    expect(text).toContain('Возвратная накладная');
    expect(text).toContain('Возврат от клиента');
  });
});
