/** Реквизиты поставщика, которые показываются в печатных формах. */
export interface IPrintSupplier {
  name: string;
  city: string | null;
  phone: string | null;
}

/** Сделка, по которой печатается документ. */
export interface IPrintDeal {
  id: string;
  number: string;
  comment: string | null;
}

/** Строка приходной накладной. */
export interface IPrintReceiptRow {
  name: string;
  unit: string | null;
  quantity: number;
  price: number;
  amount: number;
}

/** Приходная (или возвратная) накладная. */
export interface IGoodsReceiptDocument {
  kind: 'goods-receipt';
  number: string;
  date: string;
  supplier: IPrintSupplier;
  deal: IPrintDeal;
  rows: IPrintReceiptRow[];
  total: number;
  isReturn: boolean;
}

/** Расходный кассовый ордер / квитанция о выплате. */
export interface IPaymentOrderDocument {
  kind: 'payment-order';
  number: string;
  date: string;
  supplier: IPrintSupplier;
  deal: IPrintDeal;
  amount: number;
  method: number;
  methodLabel: string;
  documentNumber: string | null;
  comment: string | null;
  isReturn: boolean;
}

export interface IReconciliationReceipt {
  number: string;
  date: string;
  amount: number;
}

export interface IReconciliationPayment {
  date: string;
  documentNumber: string | null;
  methodLabel: string;
  amount: number;
  isReturn: boolean;
}

/** Акт сверки взаимных расчётов по сделке. */
export interface IReconciliationDocument {
  kind: 'reconciliation';
  supplier: IPrintSupplier;
  deal: IPrintDeal;
  periodFrom: string | null;
  periodTo: string | null;
  received: number;
  paid: number;
  debt: number;
  receipts: IReconciliationReceipt[];
  payments: IReconciliationPayment[];
}

export type RegistryOperationKind = 'receipt' | 'payment';

export interface IRegistryOperation {
  kind: RegistryOperationKind;
  date: string;
  documentNumber: string;
  description: string;
  amount: number;
}

/** Реестр операций по сделке: приходы и выплаты в хронологическом порядке. */
export interface IOperationsRegistryDocument {
  kind: 'operations-registry';
  supplier: IPrintSupplier;
  deal: IPrintDeal;
  periodFrom: string | null;
  periodTo: string | null;
  received: number;
  paid: number;
  debt: number;
  operations: IRegistryOperation[];
}

export type PrintDocument =
  | IGoodsReceiptDocument
  | IPaymentOrderDocument
  | IReconciliationDocument
  | IOperationsRegistryDocument;

export type PrintDocumentKind = PrintDocument['kind'];

/** Заголовок окна предпросмотра. */
export function printDocumentTitle(document: PrintDocument): string {
  switch (document.kind) {
    case 'goods-receipt':
      return document.isReturn
        ? 'Возвратная накладная'
        : 'Приходная накладная';
    case 'payment-order':
      return document.isReturn
        ? 'Приходный кассовый ордер'
        : 'Расходный кассовый ордер';
    case 'reconciliation':
      return 'Акт сверки по сделке';
    case 'operations-registry':
      return 'Реестр операций';
  }
}
