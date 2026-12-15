import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { AmountInWordsPipe } from '../amount-in-words.pipe';
import type { ICashReceiptDocument } from '../print.models';

@Component({
  selector: 'app-cash-receipt-print',
  imports: [AmountInWordsPipe, DatePipe, DecimalPipe],
  templateUrl: './cash-receipt-print.component.html',
  styleUrl: './cash-receipt-print.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CashReceiptPrintComponent {
  readonly document = input.required<ICashReceiptDocument>();
}
