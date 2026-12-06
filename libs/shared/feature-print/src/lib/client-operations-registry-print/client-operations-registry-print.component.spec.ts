import { TestBed } from '@angular/core/testing';

import { MOCK_CLIENT_OPERATIONS_REGISTRY } from '../print.fixtures';
import { ClientOperationsRegistryPrintComponent } from './client-operations-registry-print.component';

describe('ClientOperationsRegistryPrintComponent', () => {
  async function render(
    document = MOCK_CLIENT_OPERATIONS_REGISTRY,
  ): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [ClientOperationsRegistryPrintComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(
      ClientOperationsRegistryPrintComponent,
    );
    fixture.componentRef.setInput('document', document);
    fixture.detectChanges();

    return fixture.nativeElement as HTMLElement;
  }

  it('печатает операции и итоги по сделке', async () => {
    const element = await render();
    const text = element.textContent as string;

    expect(text).toContain('Реестр операций');
    expect(text).toContain('ИП Кузнецов');
    expect(text).toContain('R-000151');
    expect(text).toContain('Отгрузка товара');
    expect(text).toContain('Оплата от клиента');
    expect(text).toContain('О-5F3A1B');
    expect(text).toContain('ПКО-15');
    expect(text).toContain('Отпущено');
    expect(text).toContain('Оплачено');
    expect(text).toContain('Сальдо');
    expect(text).toContain('Сформировал');
  });

  it('сообщает об отсутствии операций', async () => {
    const element = await render({
      ...MOCK_CLIENT_OPERATIONS_REGISTRY,
      operations: [],
      shipped: 0,
      paid: 0,
      debt: 0,
    });

    expect(element.textContent).toContain('Операций по сделке нет.');
  });
});
