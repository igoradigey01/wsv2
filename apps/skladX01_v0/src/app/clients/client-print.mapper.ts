import type {
  ICashReceiptDocument,
  IClientOperationsRegistryDocument,
  IClientReconciliationDocument,
  IClientRegistryOperation,
  IGoodsIssueDocument,
  IPrintClient,
  IPrintDeal,
  IPrintReceiptRow,
  IReconciliationPayment,
} from '@wsv2/shared-feature-print';

import type {
  IClient,
  IInvoiceRow,
  IMark,
  IPayment,
  IShippedGood,
} from './client.models';

/** Подпись способа оплаты: в БД лежит код 1–3. */
export function paymentMethodLabel(method: number): string {
  switch (method) {
    case 2:
      return 'безнал';
    case 3:
      return 'карта';
    default:
      return 'наличные';
  }
}

function toPrintClient(client: IClient): IPrintClient {
  return {
    name: client.alias,
    fullName: client.fullName || null,
    phone: client.phone || null,
    city: client.city || null,
  };
}

function toPrintDeal(deal: IMark): IPrintDeal {
  return {
    id: deal.id,
    number: deal.number,
    comment: deal.comment,
  };
}

/** Строка накладной в виде, который ждут печатные формы. */
export function toPrintIssueRow(row: IInvoiceRow): IPrintReceiptRow {
  return {
    name: row.name,
    unit: row.unit,
    quantity: row.quantity,
    price: row.price,
    amount: row.amount,
  };
}

/** Возврат клиенту (OperationType = 2) уменьшает сумму оплат. */
function signedPayment(payment: IPayment): number {
  return payment.operationType === 2 ? -payment.amount : payment.amount;
}

function paidTotal(payments: readonly IPayment[]): number {
  return payments.reduce((sum, payment) => sum + signedPayment(payment), 0);
}

function shippedTotal(products: readonly IShippedGood[]): number {
  return products.reduce((sum, product) => sum + product.amount, 0);
}

function periodOf(dates: readonly string[]): {
  from: string | null;
  to: string | null;
} {
  const valid = dates.filter((date) => Boolean(date)).sort();

  return valid.length > 0
    ? { from: valid[0], to: valid[valid.length - 1] }
    : { from: null, to: null };
}

export function toGoodsIssueDocument(
  client: IClient,
  deal: IMark,
  header: { number: string; date: string; isReturn: boolean },
  rows: readonly IPrintReceiptRow[],
): IGoodsIssueDocument {
  const total = rows.reduce((sum, row) => sum + row.amount, 0);

  return {
    kind: 'goods-issue',
    number: header.number,
    date: header.date,
    client: toPrintClient(client),
    deal: toPrintDeal(deal),
    rows: [...rows],
    total,
    isReturn: header.isReturn,
  };
}

export function toCashReceiptDocument(
  client: IClient,
  deal: IMark,
  payment: IPayment,
): ICashReceiptDocument {
  return {
    kind: 'cash-receipt',
    number: payment.documentNumber || String(payment.id),
    date: payment.date,
    client: toPrintClient(client),
    deal: toPrintDeal(deal),
    amount: payment.amount,
    method: payment.paymentMethod,
    methodLabel: paymentMethodLabel(payment.paymentMethod),
    documentNumber: payment.documentNumber,
    comment: payment.comment,
    isReturn: payment.operationType === 2,
  };
}

export function toClientReconciliationDocument(
  client: IClient,
  deal: IMark,
  products: readonly IShippedGood[],
  payments: readonly IPayment[],
): IClientReconciliationDocument {
  const period = periodOf([
    ...products.map((product) => product.date),
    ...payments.map((payment) => payment.date),
  ]);

  return {
    kind: 'client-reconciliation',
    client: toPrintClient(client),
    deal: toPrintDeal(deal),
    periodFrom: period.from,
    periodTo: period.to,
    shipped: shippedTotal(products),
    paid: paidTotal(payments),
    debt: deal.debt,
    shipments: products.map((product) => ({
      number: product.number,
      date: product.date,
      amount: product.amount,
    })),
    payments: payments.map(
      (payment): IReconciliationPayment => ({
        date: payment.date,
        documentNumber: payment.documentNumber,
        methodLabel: paymentMethodLabel(payment.paymentMethod),
        amount: payment.amount,
        isReturn: payment.operationType === 2,
      }),
    ),
  };
}

export function toClientOperationsRegistryDocument(
  client: IClient,
  deal: IMark,
  products: readonly IShippedGood[],
  payments: readonly IPayment[],
): IClientOperationsRegistryDocument {
  const operations: IClientRegistryOperation[] = [
    ...products.map((product) => ({
      kind: 'shipment' as const,
      date: product.date,
      documentNumber: product.number,
      description:
        product.amount < 0 ? 'Возврат товара от клиента' : 'Отгрузка товара',
      amount: product.amount,
    })),
    ...payments.map((payment) => ({
      kind: 'payment' as const,
      date: payment.date,
      documentNumber: payment.documentNumber || String(payment.id),
      description:
        payment.operationType === 2 ? 'Возврат клиенту' : 'Оплата от клиента',
      amount: signedPayment(payment),
    })),
  ].sort((left, right) => left.date.localeCompare(right.date));

  const period = periodOf(operations.map((operation) => operation.date));

  return {
    kind: 'client-operations-registry',
    client: toPrintClient(client),
    deal: toPrintDeal(deal),
    periodFrom: period.from,
    periodTo: period.to,
    shipped: shippedTotal(products),
    paid: paidTotal(payments),
    debt: deal.debt,
    operations,
  };
}
