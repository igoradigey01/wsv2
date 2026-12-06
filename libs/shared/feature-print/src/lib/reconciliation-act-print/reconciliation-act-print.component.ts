import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type {
  IReconciliationDocument,
  IReconciliationPayment,
} from '../print.models';

@Component({
  selector: 'app-reconciliation-act-print',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './reconciliation-act-print.component.html',
  styleUrl: './reconciliation-act-print.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReconciliationActPrintComponent {
  readonly document = input.required<IReconciliationDocument>();

  /** Возврат от поставщика уменьшает сумму выплат. */
  signedPayment(payment: IReconciliationPayment): number {
    return payment.isReturn ? -payment.amount : payment.amount;
  }
}
