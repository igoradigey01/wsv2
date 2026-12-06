import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { AmountInWordsPipe } from '../amount-in-words.pipe';
import type { IPaymentOrderDocument } from '../print.models';

@Component({
  selector: 'app-payment-order-print',
  imports: [AmountInWordsPipe, DatePipe, DecimalPipe],
  templateUrl: './payment-order-print.component.html',
  styleUrl: './payment-order-print.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentOrderPrintComponent {
  readonly document = input.required<IPaymentOrderDocument>();
}
