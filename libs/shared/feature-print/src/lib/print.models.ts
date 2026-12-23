/** Реквизиты поставщика, которые показываются в печатных формах. */
export interface IPrintSupplier {
  name: string;
  city: string | null;
  phone: string | null;
}

/** Клиент, которому печатается документ. */
export interface IPrintClient {
  /** Псевдоним или название клиента. */
  name: string;
  fullName: string | null;
  phone: string | null;
  city: string | null;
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

/** Расходная накладная / товарный чек для клиента. */
export interface IGoodsIssueDocument {
  kind: 'goods-issue';
  number: string;
  date: string;
  client: IPrintClient;
  deal: IPrintDeal;
  rows: IPrintReceiptRow[];
  total: number;
  isReturn: boolean;
}

/** Приходный кассовый ордер (или расходный при возврате) для клиента. */
export interface ICashReceiptDocument {
  kind: 'cash-receipt';
  number: string;
  date: string;
  client: IPrintClient;
  deal: IPrintDeal;
  amount: number;
  method: number;
  methodLabel: string;
  documentNumber: string | null;
  comment: string | null;
  isReturn: boolean;
}

/** Отгрузка товара клиенту в акте сверки. */
export interface IClientShipmentRecord {
  number: string;
  date: string;
  amount: number;
}

/** Акт сверки с клиентом по сделке. */
export interface IClientReconciliationDocument {
  kind: 'client-reconciliation';
  client: IPrintClient;
  deal: IPrintDeal;
  periodFrom: string | null;
  periodTo: string | null;
  shipped: number;
  paid: number;
  debt: number;
  shipments: IClientShipmentRecord[];
  payments: IReconciliationPayment[];
}

export type ClientRegistryOperationKind = 'shipment' | 'payment';

export interface IClientRegistryOperation {
  kind: ClientRegistryOperationKind;
  date: string;
  documentNumber: string;
  description: string;
  amount: number;
}

/** Реестр операций по сделке клиента. */
export interface IClientOperationsRegistryDocument {
  kind: 'client-operations-registry';
  client: IPrintClient;
  deal: IPrintDeal;
  periodFrom: string | null;
  periodTo: string | null;
  shipped: number;
  paid: number;
  debt: number;
  operations: IClientRegistryOperation[];
}

/** Строка печатной ведомости ревизии (факт и примечание заполняются ручкой). */
export interface IRevisionSheetRow {
  code: string | null;
  name: string;
  unit: string;
  accounting: number;
}

/** Ведомость ревизии для сверки на бумаге. */
export interface IRevisionSheetDocument {
  kind: 'revision-sheet';
  code: string;
  warehouse: string;
  dateStart: string;
  dateEnd: string;
  comment: string | null;
  rows: IRevisionSheetRow[];
}

export type PrintDocument =
  | IRevisionSheetDocument
  | IGoodsReceiptDocument
  | IPaymentOrderDocument
  | IReconciliationDocument
  | IOperationsRegistryDocument
  | IGoodsIssueDocument
  | ICashReceiptDocument
  | IClientReconciliationDocument
  | IClientOperationsRegistryDocument;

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
    case 'goods-issue':
      return document.isReturn
        ? 'Возвратная накладная'
        : 'Расходная накладная';
    case 'cash-receipt':
      return document.isReturn
        ? 'Расходный кассовый ордер'
        : 'Приходный кассовый ордер';
    case 'client-reconciliation':
      return 'Акт сверки с клиентом';
    case 'client-operations-registry':
      return 'Реестр операций';
    case 'revision-sheet':
      return 'Ведомость ревизии';
  }
}
