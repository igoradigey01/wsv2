import type {
  IReceivedGood,
  ISupplier,
  ISupplierDeal,
  ISupplierPayment,
} from './supplier.models';
import {
  paymentMethodLabel,
  toGoodsReceiptDocument,
  toOperationsRegistryDocument,
  toPaymentOrderDocument,
  toReconciliationDocument,
} from './supplier-print.mapper';

const SUPPLIER: ISupplier = {
  id: 2,
  name: 'ООО «Вектор»',
  city: 'Смоленск',
  phone: '+7 4812 00-00-00',
};

const DEAL: ISupplierDeal = {
  id: 'd1',
  number: 'P-000151',
  debt: 1370,
  comment: null,
};

const PRODUCTS: IReceivedGood[] = [
  {
    id: 'r1',
    number: 'П-D68EA2',
    date: '2026-11-22T00:00:00',
    amount: 11370,
    dealId: 'd1',
    auditId: 1,
    edited: false,
  },
  {
    id: 'r2',
    number: 'ВП-ABC123',
    date: '2026-11-23T00:00:00',
    amount: -500,
    dealId: 'd1',
    auditId: 2,
    edited: false,
  },
];

const PAYMENTS: ISupplierPayment[] = [
  {
    id: 20,
    date: '2026-11-24T00:00:00',
    amount: 10000,
    dealId: 'd1',
    paymentMethod: 2,
    documentNumber: 'ПП-1042',
    comment: null,
    operationType: 2,
    edited: false,
  },
  {
    id: 21,
    date: '2026-11-25T00:00:00',
    amount: 300,
    dealId: 'd1',
    paymentMethod: 1,
    documentNumber: null,
    comment: null,
    operationType: 1,
    edited: false,
  },
];

describe('supplier print mapper', () => {
  it('подписывает способы оплаты', () => {
    expect(paymentMethodLabel(1)).toBe('наличные');
    expect(paymentMethodLabel(2)).toBe('безнал');
    expect(paymentMethodLabel(3)).toBe('карта');
    expect(paymentMethodLabel(99)).toBe('наличные');
  });

  it('собирает приходную накладную', () => {
    const document = toGoodsReceiptDocument(
      SUPPLIER,
      DEAL,
      {
        number: 'П-D68EA2',
        date: '2026-11-22T00:00:00',
        isReturn: false,
      },
      [
        {
          name: 'ДСП 16 мм',
          unit: 'лист',
          quantity: 3,
          price: 100,
          amount: 300,
        },
      ],
    );

    expect(document.kind).toBe('goods-receipt');
    expect(document.supplier.name).toBe('ООО «Вектор»');
    expect(document.deal.number).toBe('P-000151');
    expect(document.total).toBe(300);
    expect(document.rows[0].unit).toBe('лист');
  });

  it('собирает кассовый ордер', () => {
    const document = toPaymentOrderDocument(
      SUPPLIER,
      DEAL,
      PAYMENTS[0],
    );

    expect(document.kind).toBe('payment-order');
    expect(document.number).toBe('ПП-1042');
    expect(document.methodLabel).toBe('безнал');
    expect(document.isReturn).toBe(false);
  });

  it('считает итоги акта и период по операциям', () => {
    const document = toReconciliationDocument(
      SUPPLIER,
      DEAL,
      PRODUCTS,
      PAYMENTS,
    );

    expect(document.received).toBe(10870);
    expect(document.paid).toBe(9700);
    expect(document.debt).toBe(1370);
    expect(document.periodFrom).toBe('2026-11-22T00:00:00');
    expect(document.periodTo).toBe('2026-11-25T00:00:00');
    expect(document.payments[1].isReturn).toBe(true);
  });

  it('сортирует реестр операций по дате и подписывает возвраты', () => {
    const document = toOperationsRegistryDocument(
      SUPPLIER,
      DEAL,
      PRODUCTS,
      PAYMENTS,
    );

    expect(document.operations.map((operation) => operation.kind)).toEqual([
      'receipt',
      'receipt',
      'payment',
      'payment',
    ]);
    expect(document.operations[1].description).toBe('Возврат поставщику');
    expect(document.operations[3].description).toBe(
      'Возврат от поставщика',
    );
    expect(document.operations[3].amount).toBe(-300);
  });
});
