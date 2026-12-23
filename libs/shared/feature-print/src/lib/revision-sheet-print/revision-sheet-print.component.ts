import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { IRevisionSheetDocument } from '../print.models';

@Component({
  selector: 'app-revision-sheet-print',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './revision-sheet-print.component.html',
  styleUrl: './revision-sheet-print.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RevisionSheetPrintComponent {
  readonly document = input.required<IRevisionSheetDocument>();
}
