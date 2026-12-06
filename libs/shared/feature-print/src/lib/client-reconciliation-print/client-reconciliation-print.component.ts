import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type {
  IClientReconciliationDocument,
  IReconciliationPayment,
} from '../print.models';

@Component({
  selector: 'app-client-reconciliation-print',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './client-reconciliation-print.component.html',
  styleUrl: './client-reconciliation-print.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientReconciliationPrintComponent {
  readonly document = input.required<IClientReconciliationDocument>();

  /** Возврат клиенту уменьшает сумму оплат. */
  signedPayment(payment: IReconciliationPayment): number {
    return payment.isReturn ? -payment.amount : payment.amount;
  }

  /** Отрицательное сальдо означает переплату клиента. */
  debtLabel(): string {
    return this.document().debt < 0 ? 'Переплата' : 'Долг';
  }

  debtAmount(): number {
    return Math.abs(this.document().debt);
  }
}
