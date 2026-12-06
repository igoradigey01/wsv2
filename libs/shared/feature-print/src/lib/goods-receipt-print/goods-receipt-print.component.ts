import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { IGoodsReceiptDocument } from '../print.models';

@Component({
  selector: 'app-goods-receipt-print',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './goods-receipt-print.component.html',
  styleUrl: './goods-receipt-print.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GoodsReceiptPrintComponent {
  readonly document = input.required<IGoodsReceiptDocument>();
}
