import { TestBed } from '@angular/core/testing';

import { MOCK_OPERATIONS_REGISTRY } from '../print.fixtures';
import { OperationsRegistryPrintComponent } from './operations-registry-print.component';

describe('OperationsRegistryPrintComponent', () => {
  it('печатает реестр операций и итоги', async () => {
    await TestBed.configureTestingModule({
      imports: [OperationsRegistryPrintComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(OperationsRegistryPrintComponent);
    fixture.componentRef.setInput('document', MOCK_OPERATIONS_REGISTRY);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Реестр операций');
    expect(text).toContain('P-000151');
    expect(text).toContain('Приход товара');
    expect(text).toContain('Выплата поставщику');
    expect(text).toContain('Получено');
    expect(text).toContain('Отдано');
    expect(text).toContain('Сформировал');
  });
});
