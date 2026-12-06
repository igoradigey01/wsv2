import type {
  IGoodsReceiptDocument,
  IOperationsRegistryDocument,
  IPaymentOrderDocument,
  IPrintDeal,
  IPrintReceiptRow,
  IPrintSupplier,
  IReconciliationDocument,
  IRegistryOperation,
} from '@wsv2/shared-feature-print';

import type {
  IReceivedGood,
  ISupplier,
  ISupplierDeal,
  ISupplierPayment,
} from './supplier.models';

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

function toPrintSupplier(supplier: ISupplier): IPrintSupplier {
  return {
    name: supplier.name,
    city: supplier.city || null,
    phone: supplier.phone || null,
  };
}

function toPrintDeal(deal: ISupplierDeal): IPrintDeal {
  return {
    id: deal.id,
    number: deal.number,
    comment: deal.comment,
  };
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

function receivedTotal(products: readonly IReceivedGood[]): number {
  return products.reduce((sum, product) => sum + product.amount, 0);
}

function signedPayment(payment: ISupplierPayment): number {
  return payment.operationType === 1 ? -payment.amount : payment.amount;
}

function paidTotal(payments: readonly ISupplierPayment[]): number {
  return payments.reduce(
    (sum, payment) => sum + signedPayment(payment),
    0,
  );
}

export function toGoodsReceiptDocument(
  supplier: ISupplier,
  deal: ISupplierDeal,
  header: { number: string; date: string; isReturn: boolean },
  rows: readonly IPrintReceiptRow[],
): IGoodsReceiptDocument {
  const total = rows.reduce((sum, row) => sum + row.amount, 0);

  return {
    kind: 'goods-receipt',
    number: header.number,
    date: header.date,
    supplier: toPrintSupplier(supplier),
    deal: toPrintDeal(deal),
    rows: [...rows],
    total,
    isReturn: header.isReturn,
  };
}

export function toPaymentOrderDocument(
  supplier: ISupplier,
  deal: ISupplierDeal,
  payment: ISupplierPayment,
): IPaymentOrderDocument {
  return {
    kind: 'payment-order',
    number: payment.documentNumber || String(payment.id),
    date: payment.date,
    supplier: toPrintSupplier(supplier),
    deal: toPrintDeal(deal),
    amount: payment.amount,
    method: payment.paymentMethod,
    methodLabel: paymentMethodLabel(payment.paymentMethod),
    documentNumber: payment.documentNumber,
    comment: payment.comment,
    isReturn: payment.operationType === 1,
  };
}

export function toReconciliationDocument(
  supplier: ISupplier,
  deal: ISupplierDeal,
  products: readonly IReceivedGood[],
  payments: readonly ISupplierPayment[],
): IReconciliationDocument {
  const period = periodOf([
    ...products.map((product) => product.date),
    ...payments.map((payment) => payment.date),
  ]);

  return {
    kind: 'reconciliation',
    supplier: toPrintSupplier(supplier),
    deal: toPrintDeal(deal),
    periodFrom: period.from,
    periodTo: period.to,
    received: receivedTotal(products),
    paid: paidTotal(payments),
    debt: deal.debt,
    receipts: products.map((product) => ({
      number: product.number,
      date: product.date,
      amount: product.amount,
    })),
    payments: payments.map((payment) => ({
      date: payment.date,
      documentNumber: payment.documentNumber,
      methodLabel: paymentMethodLabel(payment.paymentMethod),
      amount: payment.amount,
      isReturn: payment.operationType === 1,
    })),
  };
}

export function toOperationsRegistryDocument(
  supplier: ISupplier,
  deal: ISupplierDeal,
  products: readonly IReceivedGood[],
  payments: readonly ISupplierPayment[],
): IOperationsRegistryDocument {
  const operations: IRegistryOperation[] = [
    ...products.map((product) => ({
      kind: 'receipt' as const,
      date: product.date,
      documentNumber: product.number,
      description: product.amount < 0 ? 'Возврат поставщику' : 'Приход товара',
      amount: product.amount,
    })),
    ...payments.map((payment) => ({
      kind: 'payment' as const,
      date: payment.date,
      documentNumber: payment.documentNumber || String(payment.id),
      description:
        payment.operationType === 1
          ? 'Возврат от поставщика'
          : 'Выплата поставщику',
      amount: signedPayment(payment),
    })),
  ].sort((left, right) => left.date.localeCompare(right.date));

  const period = periodOf(operations.map((operation) => operation.date));

  return {
    kind: 'operations-registry',
    supplier: toPrintSupplier(supplier),
    deal: toPrintDeal(deal),
    periodFrom: period.from,
    periodTo: period.to,
    received: receivedTotal(products),
    paid: paidTotal(payments),
    debt: deal.debt,
    operations,
  };
}
