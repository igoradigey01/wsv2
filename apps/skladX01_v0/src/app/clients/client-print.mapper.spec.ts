import type {
  IClient,
  IInvoiceRow,
  IMark,
  IPayment,
  IShippedGood,
} from './client.models';
import {
  paymentMethodLabel,
  toCashReceiptDocument,
  toClientOperationsRegistryDocument,
  toClientReconciliationDocument,
  toGoodsIssueDocument,
  toPrintIssueRow,
} from './client-print.mapper';

const CLIENT: IClient = {
  id: 7,
  alias: 'ИП Кузнецов',
  fullName: 'Кузнецов Артём Сергеевич',
  phone: '+7 918 250-76-71',
  city: 'Родники',
  creditLimit: 10000,
  active: true,
};

const DEAL: IMark = {
  id: 'd1',
  number: 'R-000151',
  debt: 2800,
  comment: null,
};

const PRODUCTS: IShippedGood[] = [
  {
    id: 10,
    number: 'О-5F3A1B',
    date: '2026-11-19T00:00:00',
    amount: 8000,
    dealId: 'd1',
    edited: false,
  },
  {
    id: 11,
    number: 'В-ABC123',
    date: '2026-11-21T00:00:00',
    amount: -500,
    dealId: 'd1',
    edited: false,
  },
];

const PAYMENTS: IPayment[] = [
  {
    id: 20,
    date: '2026-11-20T00:00:00',
    amount: 5000,
    dealId: 'd1',
    paymentMethod: 2,
    documentNumber: 'ПКО-15',
    comment: null,
    operationType: 1,
    edited: false,
  },
  {
    id: 21,
    date: '2026-11-22T00:00:00',
    amount: 300,
    dealId: 'd1',
    paymentMethod: 1,
    documentNumber: null,
    comment: null,
    operationType: 2,
    edited: false,
  },
];

describe('client print mapper', () => {
  it('подписывает способы оплаты', () => {
    expect(paymentMethodLabel(1)).toBe('наличные');
    expect(paymentMethodLabel(2)).toBe('безнал');
    expect(paymentMethodLabel(3)).toBe('карта');
    expect(paymentMethodLabel(99)).toBe('наличные');
  });

  it('переводит строку накладной в печатную', () => {
    const row: IInvoiceRow = {
      id: 3753,
      nomenclatureId: 171,
      name: 'Фанера 3 мм',
      unit: 'лист',
      quantity: 15,
      price: 330,
      amount: 4950,
    };

    expect(toPrintIssueRow(row)).toEqual({
      name: 'Фанера 3 мм',
      unit: 'лист',
      quantity: 15,
      price: 330,
      amount: 4950,
    });
  });

  it('собирает расходную накладную', () => {
    const document = toGoodsIssueDocument(
      CLIENT,
      DEAL,
      {
        number: 'О-5F3A1B',
        date: '2026-11-19T00:00:00',
        isReturn: false,
      },
      [{ name: 'ДСП 16 мм', unit: 'лист', quantity: 3, price: 100, amount: 300 }],
    );

    expect(document.kind).toBe('goods-issue');
    expect(document.client.name).toBe('ИП Кузнецов');
    expect(document.client.fullName).toBe('Кузнецов Артём Сергеевич');
    expect(document.deal.number).toBe('R-000151');
    expect(document.total).toBe(300);
    expect(document.rows[0].unit).toBe('лист');
    expect(document.isReturn).toBe(false);
  });

  it('собирает приходный кассовый ордер и различает возврат', () => {
    const receipt = toCashReceiptDocument(CLIENT, DEAL, PAYMENTS[0]);
    const refund = toCashReceiptDocument(CLIENT, DEAL, PAYMENTS[1]);

    expect(receipt.kind).toBe('cash-receipt');
    expect(receipt.number).toBe('ПКО-15');
    expect(receipt.methodLabel).toBe('безнал');
    expect(receipt.isReturn).toBe(false);

    expect(refund.number).toBe('21');
    expect(refund.isReturn).toBe(true);
  });

  it('считает итоги акта и период по операциям', () => {
    const document = toClientReconciliationDocument(
      CLIENT,
      DEAL,
      PRODUCTS,
      PAYMENTS,
    );

    expect(document.shipped).toBe(7500);
    expect(document.paid).toBe(4700);
    expect(document.debt).toBe(2800);
    expect(document.periodFrom).toBe('2026-11-19T00:00:00');
    expect(document.periodTo).toBe('2026-11-22T00:00:00');
    expect(document.payments[1].isReturn).toBe(true);
    expect(document.payments[1].amount).toBe(300);
  });

  it('сортирует реестр операций по дате и подписывает возвраты', () => {
    const document = toClientOperationsRegistryDocument(
      CLIENT,
      DEAL,
      PRODUCTS,
      PAYMENTS,
    );

    expect(document.operations.map((operation) => operation.kind)).toEqual([
      'shipment',
      'payment',
      'shipment',
      'payment',
    ]);
    expect(document.operations[0].description).toBe('Отгрузка товара');
    expect(document.operations[1].description).toBe('Оплата от клиента');
    expect(document.operations[2].description).toBe('Возврат товара от клиента');
    expect(document.operations[3].description).toBe('Возврат клиенту');
    expect(document.operations[3].amount).toBe(-300);
  });
});
