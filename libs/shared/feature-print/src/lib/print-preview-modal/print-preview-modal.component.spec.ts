import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import {
  MOCK_CASH_RECEIPT,
  MOCK_CLIENT_OPERATIONS_REGISTRY,
  MOCK_CLIENT_RECONCILIATION,
  MOCK_GOODS_ISSUE,
  MOCK_GOODS_RECEIPT,
  MOCK_OPERATIONS_REGISTRY,
  MOCK_PAYMENT_ORDER,
  MOCK_RECONCILIATION,
  MOCK_REVISION_SHEET,
} from '../print.fixtures';
import { PrintService } from '../print.service';
import { PrintPreviewModalComponent } from './print-preview-modal.component';

describe('PrintPreviewModalComponent', () => {
  let fixture: ComponentFixture<PrintPreviewModalComponent>;
  let service: PrintService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PrintPreviewModalComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(PrintPreviewModalComponent);
    service = TestBed.inject(PrintService);
  });

  afterEach(() => {
    service.close();
    jest.restoreAllMocks();
  });

  function render(document: Parameters<PrintService['open']>[0]): void {
    service.open(document);
    fixture.detectChanges();
  }

  it('рендерит приходную накладную', () => {
    render(MOCK_GOODS_RECEIPT);

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Приходная накладная');
    expect(
      fixture.nativeElement.querySelector('app-goods-receipt-print'),
    ).not.toBeNull();
  });

  it('переключает шаблоны по виду документа', () => {
    render(MOCK_PAYMENT_ORDER);
    expect(
      fixture.nativeElement.querySelector('app-payment-order-print'),
    ).not.toBeNull();

    render(MOCK_RECONCILIATION);
    expect(
      fixture.nativeElement.querySelector('app-reconciliation-act-print'),
    ).not.toBeNull();

    render(MOCK_OPERATIONS_REGISTRY);
    expect(
      fixture.nativeElement.querySelector('app-operations-registry-print'),
    ).not.toBeNull();
  });

  it('переключает шаблоны документов клиента', () => {
    render(MOCK_GOODS_ISSUE);
    expect(
      fixture.nativeElement.querySelector('app-goods-issue-print'),
    ).not.toBeNull();

    render(MOCK_CASH_RECEIPT);
    expect(
      fixture.nativeElement.querySelector('app-cash-receipt-print'),
    ).not.toBeNull();

    render(MOCK_CLIENT_RECONCILIATION);
    expect(
      fixture.nativeElement.querySelector('app-client-reconciliation-print'),
    ).not.toBeNull();

    render(MOCK_CLIENT_OPERATIONS_REGISTRY);
    expect(
      fixture.nativeElement.querySelector(
        'app-client-operations-registry-print',
      ),
    ).not.toBeNull();

    render(MOCK_REVISION_SHEET);
    expect(
      fixture.nativeElement.querySelector('app-revision-sheet-print'),
    ).not.toBeNull();
  });

  it('вызывает печать и закрывается', () => {
    const print = jest.spyOn(window, 'print').mockImplementation();
    render(MOCK_GOODS_RECEIPT);

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll(
        'button',
      ) as NodeListOf<HTMLButtonElement>,
    );

    buttons
      .find((button) => button.textContent?.includes('Печать'))
      ?.click();

    expect(print).toHaveBeenCalledTimes(1);

    buttons
      .find((button) => button.textContent?.trim() === 'Закрыть')
      ?.click();

    expect(service.job()).toBeNull();
  });

  it('закрывается по клику на подложку', () => {
    render(MOCK_GOODS_RECEIPT);

    const overlay = fixture.nativeElement.querySelector(
      '.print-overlay',
    ) as HTMLElement;

    overlay.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    fixture.detectChanges();

    expect(service.job()).toBeNull();
  });
});
