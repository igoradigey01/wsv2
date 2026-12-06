import { TestBed } from '@angular/core/testing';

import { MOCK_GOODS_RECEIPT } from './print.fixtures';
import { PRINT_PREVIEW_BODY_CLASS, PrintService } from './print.service';

describe('PrintService', () => {
  let service: PrintService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(PrintService);
  });

  afterEach(() => {
    service.close();
    jest.restoreAllMocks();
  });

  it('открывает и закрывает предпросмотр', () => {
    service.open(MOCK_GOODS_RECEIPT);

    expect(service.job()).toBe(MOCK_GOODS_RECEIPT);
    expect(
      document.body.classList.contains(PRINT_PREVIEW_BODY_CLASS),
    ).toBe(true);

    service.close();

    expect(service.job()).toBeNull();
    expect(
      document.body.classList.contains(PRINT_PREVIEW_BODY_CLASS),
    ).toBe(false);
  });

  it('вызывает системную печать', () => {
    const print = jest.spyOn(window, 'print').mockImplementation();

    service.print();

    expect(print).toHaveBeenCalledTimes(1);
  });
});
