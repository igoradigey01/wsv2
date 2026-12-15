import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { IGoodsIssueDocument } from '../print.models';

@Component({
  selector: 'app-goods-issue-print',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './goods-issue-print.component.html',
  styleUrl: './goods-issue-print.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GoodsIssuePrintComponent {
  readonly document = input.required<IGoodsIssueDocument>();
}
