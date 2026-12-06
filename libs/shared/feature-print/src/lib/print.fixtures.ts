import type {
  IGoodsReceiptDocument,
  IOperationsRegistryDocument,
  IPaymentOrderDocument,
  IPrintDeal,
  IPrintSupplier,
  IReconciliationDocument,
} from './print.models';

export const MOCK_PRINT_SUPPLIER: IPrintSupplier = {
  name: 'ООО «Вектор»',
  city: 'Смоленск',
  phone: '+7 (4812) 00-00-00',
};

export const MOCK_PRINT_DEAL: IPrintDeal = {
  id: 'd0000000-0000-0000-0000-000000000001',
  number: 'P-000151',
  comment: 'Поставка материалов',
};

export const MOCK_GOODS_RECEIPT: IGoodsReceiptDocument = {
  kind: 'goods-receipt',
  number: 'П-D68EA2',
  date: '2026-11-22T00:00:00',
  supplier: MOCK_PRINT_SUPPLIER,
  deal: MOCK_PRINT_DEAL,
  rows: [
    {
      name: 'МДФ шлифованное 2800 × 2070 × 16 мм',
      unit: 'лист',
      quantity: 3,
      price: 3050,
      amount: 9150,
    },
    {
      name: 'Кромка ПВХ 2 мм',
      unit: 'м',
      quantity: 120,
      price: 18.5,
      amount: 2220,
    },
  ],
  total: 11370,
  isReturn: false,
};

export const MOCK_PAYMENT_ORDER: IPaymentOrderDocument = {
  kind: 'payment-order',
  number: 'ПП-1042',
  date: '2026-11-25T00:00:00',
  supplier: MOCK_PRINT_SUPPLIER,
  deal: MOCK_PRINT_DEAL,
  amount: 11370,
  method: 1,
  methodLabel: 'наличные',
  documentNumber: 'ПП-1042',
  comment: 'Оплата по сделке P-000151',
  isReturn: false,
};

export const MOCK_RECONCILIATION: IReconciliationDocument = {
  kind: 'reconciliation',
  supplier: MOCK_PRINT_SUPPLIER,
  deal: MOCK_PRINT_DEAL,
  periodFrom: '2026-11-22T00:00:00',
  periodTo: '2026-11-25T00:00:00',
  received: 11370,
  paid: 10000,
  debt: 1370,
  receipts: [
    {
      number: 'П-D68EA2',
      date: '2026-11-22T00:00:00',
      amount: 11370,
    },
  ],
  payments: [
    {
      date: '2026-11-25T00:00:00',
      documentNumber: 'ПП-1042',
      methodLabel: 'наличные',
      amount: 10000,
      isReturn: false,
    },
  ],
};

export const MOCK_OPERATIONS_REGISTRY: IOperationsRegistryDocument = {
  kind: 'operations-registry',
  supplier: MOCK_PRINT_SUPPLIER,
  deal: MOCK_PRINT_DEAL,
  periodFrom: '2026-11-22T00:00:00',
  periodTo: '2026-11-25T00:00:00',
  received: 11370,
  paid: 10000,
  debt: 1370,
  operations: [
    {
      kind: 'receipt',
      date: '2026-11-22T00:00:00',
      documentNumber: 'П-D68EA2',
      description: 'Приход товара',
      amount: 11370,
    },
    {
      kind: 'payment',
      date: '2026-11-25T00:00:00',
      documentNumber: 'ПП-1042',
      description: 'Выплата поставщику',
      amount: 10000,
    },
  ],
};
