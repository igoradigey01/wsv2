import type {
  ICashReceiptDocument,
  IClientOperationsRegistryDocument,
  IClientReconciliationDocument,
  IGoodsIssueDocument,
  IGoodsReceiptDocument,
  IOperationsRegistryDocument,
  IPaymentOrderDocument,
  IPrintClient,
  IPrintDeal,
  IPrintSupplier,
  IReconciliationDocument,
  IRevisionSheetDocument,
} from './print.models';

export const MOCK_PRINT_SUPPLIER: IPrintSupplier = {
  name: 'ООО «Вектор»',
  city: 'Смоленск',
  phone: '+7 (4812) 00-00-00',
};

export const MOCK_PRINT_CLIENT: IPrintClient = {
  name: 'ИП Кузнецов',
  fullName: 'Кузнецов Артём Сергеевич',
  phone: '+7 (918) 250-76-71',
  city: 'Родники',
};

export const MOCK_PRINT_DEAL: IPrintDeal = {
  id: 'd0000000-0000-0000-0000-000000000001',
  number: 'P-000151',
  comment: 'Поставка материалов',
};

export const MOCK_PRINT_CLIENT_DEAL: IPrintDeal = {
  id: 'd0000000-0000-0000-0000-000000000002',
  number: 'R-000151',
  comment: 'Продажа материалов',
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

export const MOCK_GOODS_ISSUE: IGoodsIssueDocument = {
  kind: 'goods-issue',
  number: 'О-5F3A1B',
  date: '2026-11-19T00:00:00',
  client: MOCK_PRINT_CLIENT,
  deal: MOCK_PRINT_CLIENT_DEAL,
  rows: [
    {
      name: 'МДФ шлифованное 2800 × 2070 × 16 мм',
      unit: 'лист',
      quantity: 2,
      price: 3050,
      amount: 6100,
    },
    {
      name: 'Кромка ПВХ 2 мм',
      unit: 'м',
      quantity: 20,
      price: 95,
      amount: 1900,
    },
  ],
  total: 8000,
  isReturn: false,
};

export const MOCK_CASH_RECEIPT: ICashReceiptDocument = {
  kind: 'cash-receipt',
  number: 'ПКО-15',
  date: '2026-11-20T00:00:00',
  client: MOCK_PRINT_CLIENT,
  deal: MOCK_PRINT_CLIENT_DEAL,
  amount: 5000,
  method: 1,
  methodLabel: 'наличные',
  documentNumber: 'ПКО-15',
  comment: 'Оплата по сделке R-000151',
  isReturn: false,
};

export const MOCK_CLIENT_RECONCILIATION: IClientReconciliationDocument = {
  kind: 'client-reconciliation',
  client: MOCK_PRINT_CLIENT,
  deal: MOCK_PRINT_CLIENT_DEAL,
  periodFrom: '2026-11-19T00:00:00',
  periodTo: '2026-11-20T00:00:00',
  shipped: 8000,
  paid: 5000,
  debt: 3000,
  shipments: [
    {
      number: 'О-5F3A1B',
      date: '2026-11-19T00:00:00',
      amount: 8000,
    },
  ],
  payments: [
    {
      date: '2026-11-20T00:00:00',
      documentNumber: 'ПКО-15',
      methodLabel: 'наличные',
      amount: 5000,
      isReturn: false,
    },
  ],
};

export const MOCK_CLIENT_OPERATIONS_REGISTRY: IClientOperationsRegistryDocument =
  {
    kind: 'client-operations-registry',
    client: MOCK_PRINT_CLIENT,
    deal: MOCK_PRINT_CLIENT_DEAL,
    periodFrom: '2026-11-19T00:00:00',
    periodTo: '2026-11-20T00:00:00',
    shipped: 8000,
    paid: 5000,
    debt: 3000,
    operations: [
      {
        kind: 'shipment',
        date: '2026-11-19T00:00:00',
        documentNumber: 'О-5F3A1B',
        description: 'Отгрузка товара',
        amount: 8000,
      },
      {
        kind: 'payment',
        date: '2026-11-20T00:00:00',
        documentNumber: 'ПКО-15',
        description: 'Оплата от клиента',
        amount: 5000,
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

export const MOCK_REVISION_SHEET: IRevisionSheetDocument = {
  kind: 'revision-sheet',
  code: 'REV-20261218-0001',
  warehouse: 'Основной',
  dateStart: '2026-12-18T00:00:00',
  dateEnd: '2026-12-18T00:00:00',
  comment: null,
  rows: [
    { code: 'НМ-00005', name: 'Винт цинк 4х35', unit: 'кг', accounting: 18.5 },
  ],
};
