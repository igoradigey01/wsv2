import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';

import { GoodsReceiptPrintComponent } from '../goods-receipt-print/goods-receipt-print.component';
import { OperationsRegistryPrintComponent } from '../operations-registry-print/operations-registry-print.component';
import { PaymentOrderPrintComponent } from '../payment-order-print/payment-order-print.component';
import { printDocumentTitle } from '../print.models';
import { PrintService } from '../print.service';
import { ReconciliationActPrintComponent } from '../reconciliation-act-print/reconciliation-act-print.component';

@Component({
  selector: 'app-print-preview',
  imports: [
    GoodsReceiptPrintComponent,
    OperationsRegistryPrintComponent,
    PaymentOrderPrintComponent,
    ReconciliationActPrintComponent,
  ],
  templateUrl: './print-preview-modal.component.html',
  styleUrl: './print-preview-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrintPreviewModalComponent {
  private readonly printService = inject(PrintService);

  readonly job = this.printService.job;
  readonly title = computed(() => {
    const document = this.job();

    return document ? printDocumentTitle(document) : '';
  });

  print(): void {
    this.printService.print();
  }

  close(): void {
    this.printService.close();
  }

  /** Клик по подложке закрывает окно, клик по листу — нет. */
  onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }
}
