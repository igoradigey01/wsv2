import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { IClientOperationsRegistryDocument } from '../print.models';

@Component({
  selector: 'app-client-operations-registry-print',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './client-operations-registry-print.component.html',
  styleUrl: './client-operations-registry-print.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientOperationsRegistryPrintComponent {
  readonly document = input.required<IClientOperationsRegistryDocument>();
}
