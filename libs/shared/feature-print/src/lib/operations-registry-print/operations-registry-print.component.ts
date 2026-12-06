import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { IOperationsRegistryDocument } from '../print.models';

@Component({
  selector: 'app-operations-registry-print',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './operations-registry-print.component.html',
  styleUrl: './operations-registry-print.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OperationsRegistryPrintComponent {
  readonly document = input.required<IOperationsRegistryDocument>();
}
