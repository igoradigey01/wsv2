import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { BreakpointObserver } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterModule } from '@angular/router';
import {
  PrintIconComponent,
  PrintService,
} from '@wsv2/shared-feature-print';
import { forkJoin, of } from 'rxjs';
import type { Subscription } from 'rxjs';
import {
  catchError,
  distinctUntilChanged,
  finalize,
  map,
} from 'rxjs/operators';

import { TabsComponent } from '../shared/tabs.component';
import { formatDay } from '../shared/date-format';
import { ToastService } from '../shared/toast.service';
import { EditIconComponent } from '../shared/edit-icon.component';
import { apiErrorMessage } from '../shared/api-error';
import {
  DealCreateDialogComponent,
  type IDealCreatePayload,
} from '../shared/deal-create-dialog.component';
import { RecordEditDialogComponent } from '../clients/record-edit-dialog.component';
import type {
  EditableRecordKind,
  IRecordDeleted,
  IRecordSaved,
} from '../clients/record-edit-dialog.component';
import { SupplierService } from './supplier.service';
import { SupplierFormDialogComponent } from './supplier-form-dialog.component';
import { CounterpartyAccessService } from '../shared/counterparty-access.service';
import {
  paymentMethodLabel,
  toGoodsReceiptDocument,
  toOperationsRegistryDocument,
  toPaymentOrderDocument,
  toReconciliationDocument,
} from './supplier-print.mapper';
import type {
  IReceivedGood,
  ISupplier,
  ISupplierDeal,
  ISupplierPayment,
  ISupplierSave,
  ISupplierSummary,
} from './supplier.models';

interface ISupplierLoadResult {
  supplier: ISupplier;
  summary: ISupplierSummary | null;
  deals: ISupplierDeal[];
}

/** Открытое окно редактирования записи поставщика. */
interface IEditingRecord {
  kind: EditableRecordKind;
  dealId: string;
  id: number | string;
  auditId: number | null;
  title: string;
  amount: number;
}

function statusOf(error: unknown): number | null {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as { status?: unknown }).status;
    return typeof status === 'number' ? status : null;
  }

  return null;
}

@Component({
  selector: 'app-supplier-detail',
  imports: [
    DatePipe,
    DecimalPipe,
    NgTemplateOutlet,
    RouterModule,
    TabsComponent,
    RecordEditDialogComponent,
    PrintIconComponent,
    EditIconComponent,
    DealCreateDialogComponent,
    SupplierFormDialogComponent,
  ],
  templateUrl: './supplier-detail.component.html',
  styleUrl: './supplier-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupplierDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly supplierService = inject(SupplierService);
  private readonly printService = inject(PrintService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly access = inject(CounterpartyAccessService);

  /** Узкий экран: блоки «Принятый товар» и «Отданные деньги» идут вкладками. */
  readonly isNarrow = toSignal(
    this.breakpoints
      .observe('(max-width: 767.98px)')
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  readonly supplier = signal<ISupplier | null>(null);
  readonly summary = signal<ISupplierSummary | null>(null);
  readonly deals = signal<ISupplierDeal[]>([]);
  readonly selectedDealId = signal<string | null>(null);

  readonly selectedProductId = signal<string | null>(null);
  readonly selectedPaymentId = signal<number | null>(null);
  readonly editing = signal<IEditingRecord | null>(null);

  readonly products = signal<IReceivedGood[]>([]);
  readonly payments = signal<ISupplierPayment[]>([]);

  readonly loading = signal(true);
  readonly notFound = signal(false);
  readonly error = signal<string | null>(null);

  readonly productsLoading = signal(false);
  readonly productsError = signal<string | null>(null);
  readonly paymentsLoading = signal(false);
  readonly paymentsError = signal<string | null>(null);

  readonly fromDate = signal('');
  readonly dealsOpen = signal(false);

  readonly dealDialogOpen = signal(false);
  readonly dealSaving = signal(false);
  readonly dealError = signal<string | null>(null);

  readonly canEdit = computed(
    () => this.access.permissions().canEditSuppliers,
  );
  readonly editOpen = signal(false);
  readonly editSaving = signal(false);
  readonly editError = signal<string | null>(null);

  /** UETR прихода, строки которого сейчас загружаются для печати. */
  readonly printingReceiptId = signal<string | null>(null);

  readonly paymentMethodLabel = paymentMethodLabel;

  readonly selectedDeal = computed(
    () =>
      this.deals().find((deal) => deal.id === this.selectedDealId()) ?? null,
  );

  // API отдаёт сделки по возрастанию номера, поэтому «последняя» — хвост массива.
  readonly lastDeal = computed<ISupplierDeal | null>(() => {
    const deals = this.deals();

    return deals.length > 0 ? deals[deals.length - 1] : null;
  });

  readonly dealsDebt = computed(() =>
    this.deals().reduce((total, deal) => total + deal.debt, 0),
  );

  readonly filteredProducts = computed(() => {
    const from = this.fromDate();
    if (!from) {
      return this.products();
    }

    return this.products().filter(
      (product) => product.date.slice(0, 10) >= from,
    );
  });

  readonly filteredPayments = computed(() => {
    const from = this.fromDate();
    if (!from) {
      return this.payments();
    }

    return this.payments().filter((payment) => payment.date.slice(0, 10) >= from);
  });

  readonly productsTotal = computed(() =>
    this.filteredProducts().reduce((total, product) => total + product.amount, 0),
  );

  readonly paymentsTotal = computed(() =>
    this.filteredPayments().reduce(
      (total, payment) => total + this.signedPaymentAmount(payment),
      0,
    ),
  );

  /**
   * Сумма выплаты со знаком: возврат от поставщика (OperationType = 1)
   * показывается и учитывается в итоге как отрицательный.
   */
  signedPaymentAmount(payment: ISupplierPayment): number {
    return payment.operationType === 1 ? -payment.amount : payment.amount;
  }

  /** Печать приходной накладной: строки подгружаем с сервера. */
  printReceipt(product: IReceivedGood): void {
    const supplier = this.supplier();
    const deal = this.selectedDeal();

    if (
      !supplier ||
      !deal ||
      this.printingReceiptId() === product.id
    ) {
      return;
    }

    this.printingReceiptId.set(product.id);

    this.supplierService
      .getReceiptRows(deal.id, product.id)
      .pipe(
        finalize(() => this.printingReceiptId.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (rows) => {
          this.printService.open(
            toGoodsReceiptDocument(
              supplier,
              deal,
              {
                number: product.number,
                date: product.date,
                isReturn: product.number.startsWith('ВП-') || product.amount < 0,
              },
              rows.map((row) => ({
                name: row.name,
                unit: row.unit || null,
                quantity: row.quantity,
                price: row.price,
                amount: row.amount,
              })),
            ),
          );
        },
        error: () => {
          this.toast.show(
            'Не удалось загрузить строки прихода для печати.',
          );
        },
      });
  }

  /** Печать кассового ордера по существующей выплате. */
  printPayment(payment: ISupplierPayment): void {
    const supplier = this.supplier();
    const deal = this.selectedDeal();

    if (!supplier || !deal) {
      return;
    }

    this.printService.open(
      toPaymentOrderDocument(supplier, deal, payment),
    );
  }

  /** Акт сверки по выбранной сделке. */
  printReconciliation(): void {
    const supplier = this.supplier();
    const deal = this.selectedDeal();

    if (!supplier || !deal) {
      this.toast.show('Сначала выберите сделку.');
      return;
    }

    this.printService.open(
      toReconciliationDocument(
        supplier,
        deal,
        this.products(),
        this.payments(),
      ),
    );
  }

  /** Реестр операций по выбранной сделке. */
  printRegistry(): void {
    const supplier = this.supplier();
    const deal = this.selectedDeal();

    if (!supplier || !deal) {
      this.toast.show('Сначала выберите сделку.');
      return;
    }

    this.printService.open(
      toOperationsRegistryDocument(
        supplier,
        deal,
        this.products(),
        this.payments(),
      ),
    );
  }

  /** Печать из окна редактирования: ищем запись в уже загруженных списках. */
  printFromEditor(event: {
    kind: EditableRecordKind;
    id: number | string;
  }): void {
    if (event.kind === 'product') {
      const product = this.products().find(
        (item) => String(item.id) === String(event.id),
      );

      if (product) {
        this.printReceipt(product);
      }

      return;
    }

    const payment = this.payments().find(
      (item) => String(item.id) === String(event.id),
    );

    if (payment) {
      this.printPayment(payment);
    }
  }

  private currentId: number | null = null;
  private supplierSub: Subscription | null = null;
  private productsSub: Subscription | null = null;
  private paymentsSub: Subscription | null = null;

  ngOnInit(): void {
    this.access.ensureLoaded();

    this.route.paramMap
      .pipe(
        map((params) => Number(params.get('id'))),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((supplierId) => {
        if (!Number.isFinite(supplierId)) {
          this.loading.set(false);
          this.notFound.set(true);
          return;
        }

        this.currentId = supplierId;
        this.startLoad(supplierId);
      });
  }

  selectDeal(deal: ISupplierDeal): void {
    this.selectedDealId.set(deal.id);
    this.loadProducts(deal.id);
    this.loadPayments(deal.id);
  }

  selectProduct(product: IReceivedGood): void {
    this.selectedProductId.set(product.id);
  }

  selectPayment(payment: ISupplierPayment): void {
    this.selectedPaymentId.set(payment.id);
  }

  /** Двойной клик по строке открывает окно редактирования. */
  editProduct(product: IReceivedGood): void {
    const deal = this.selectedDeal();
    if (!deal) {
      return;
    }

    this.selectedProductId.set(product.id);
    this.editing.set({
      kind: 'product',
      dealId: deal.id,
      id: product.id,
      auditId: product.auditId,
      title: `Приход №${product.number}`,
      amount: product.amount,
    });
  }

  editPayment(payment: ISupplierPayment): void {
    const deal = this.selectedDeal();
    if (!deal) {
      return;
    }

    const day = formatDay(payment.date);

    this.selectedPaymentId.set(payment.id);
    this.editing.set({
      kind: 'payment',
      dealId: deal.id,
      id: payment.id,
      auditId: null,
      title: day ? `Отданные деньги (${day})` : 'Отданные деньги',
      amount: payment.amount,
    });
  }

  closeEditor(): void {
    this.editing.set(null);
  }

  /** После сохранения обновляем суммы в списках и сводку поставщика. */
  applySaved(saved: IRecordSaved): void {
    if (saved.kind === 'product') {
      this.products.update((products) =>
        products.map((product) =>
          product.id === saved.id
            ? { ...product, amount: saved.amount }
            : product,
        ),
      );
    } else {
      this.payments.update((payments) =>
        payments.map((payment) =>
          payment.id === saved.id
            ? { ...payment, amount: saved.amount }
            : payment,
        ),
      );
    }

    this.refreshTotals();
  }

  /** После удаления убираем строку из списка и перечитываем итоги. */
  applyDeleted(deleted: IRecordDeleted): void {
    if (deleted.kind === 'product') {
      this.products.update((products) =>
        products.filter((product) => String(product.id) !== String(deleted.id)),
      );
    } else {
      this.payments.update((payments) =>
        payments.filter((payment) => String(payment.id) !== String(deleted.id)),
      );
    }

    this.refreshTotals();
  }

  toggleDeals(): void {
    this.dealsOpen.update((open) => !open);
  }

  openDealDialog(): void {
    this.dealError.set(null);
    this.dealDialogOpen.set(true);
  }

  closeDealDialog(): void {
    if (this.dealSaving()) {
      return;
    }

    this.dealDialogOpen.set(false);
    this.dealError.set(null);
  }

  openEditDialog(): void {
    if (!this.canEdit()) {
      return;
    }

    this.editError.set(null);
    this.editOpen.set(true);
  }

  closeEditDialog(): void {
    if (this.editSaving()) {
      return;
    }

    this.editOpen.set(false);
    this.editError.set(null);
  }

  submitEdit(payload: ISupplierSave): void {
    if (this.currentId === null || this.editSaving()) {
      return;
    }

    this.editSaving.set(true);
    this.editError.set(null);

    this.supplierService
      .updateSupplier(this.currentId, payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (supplier) => {
          this.editSaving.set(false);
          this.editOpen.set(false);
          this.supplier.set(supplier);
          this.toast.show('Карточка поставщика сохранена.');
        },
        error: (error: unknown) => {
          this.editSaving.set(false);
          this.editError.set(
            apiErrorMessage(error, 'Не удалось сохранить поставщика.'),
          );
        },
      });
  }

  submitDeal(payload: IDealCreatePayload): void {
    if (this.currentId === null || this.dealSaving()) {
      return;
    }

    this.dealSaving.set(true);
    this.dealError.set(null);

    this.supplierService
      .createDeal(this.currentId, {
        номер: payload.number ?? undefined,
        комментарий: payload.comment ?? undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (deal) => {
          this.dealSaving.set(false);
          this.dealDialogOpen.set(false);
          this.dealsOpen.set(true);
          this.deals.update((deals) => [...deals, deal]);
          this.selectDeal(deal);
          this.refreshSummary();
        },
        error: (error: unknown) => {
          this.dealSaving.set(false);
          this.dealError.set(
            apiErrorMessage(
              error,
              'Не удалось создать сделку. Проверьте SkladApi.',
            ),
          );
        },
      });
  }

  setFromDate(event: Event): void {
    this.fromDate.set((event.target as HTMLInputElement).value);
  }

  retry(): void {
    if (this.currentId !== null) {
      this.startLoad(this.currentId);
    }
  }

  retryProducts(): void {
    const deal = this.selectedDeal();
    if (deal) {
      this.loadProducts(deal.id);
    }
  }

  retryPayments(): void {
    const deal = this.selectedDeal();
    if (deal) {
      this.loadPayments(deal.id);
    }
  }

  private startLoad(supplierId: number): void {
    this.supplierSub?.unsubscribe();
    this.resetDetails();

    this.loading.set(true);
    this.error.set(null);
    this.notFound.set(false);
    this.supplier.set(null);
    this.summary.set(null);
    this.deals.set([]);

    this.supplierSub = forkJoin({
      supplier: this.supplierService.getSupplier(supplierId),
      summary: this.supplierService
        .getSummary(supplierId)
        .pipe(catchError(() => of(null))),
      deals: this.supplierService.getDeals(supplierId),
    })
      .pipe(
        catchError((error: unknown) => {
          this.loading.set(false);

          if (statusOf(error) === 404) {
            this.notFound.set(true);
          } else {
            this.error.set(
              'Не удалось загрузить карточку поставщика. Проверьте, что SkladApi запущен на http://localhost:5240.',
            );
          }

          return of(null);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => this.applySupplier(result));
  }

  private applySupplier(result: ISupplierLoadResult | null): void {
    this.loading.set(false);

    if (result === null) {
      return;
    }

    this.supplier.set(result.supplier);
    this.summary.set(result.summary);
    this.deals.set(result.deals);

    const latest = this.lastDeal();
    if (latest) {
      this.selectDeal(latest);
    }
  }

  private loadProducts(dealId: string): void {
    this.productsSub?.unsubscribe();
    this.products.set([]);
    this.productsError.set(null);
    this.productsLoading.set(true);

    this.productsSub = this.supplierService
      .getDealProducts(dealId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (products) => {
          if (this.selectedDealId() !== dealId) {
            return;
          }

          this.products.set(products);
          this.productsLoading.set(false);
        },
        error: () => {
          this.productsLoading.set(false);
          this.productsError.set('Не удалось загрузить принятый товар.');
        },
      });
  }

  private loadPayments(dealId: string): void {
    this.paymentsSub?.unsubscribe();
    this.payments.set([]);
    this.paymentsError.set(null);
    this.paymentsLoading.set(true);

    this.paymentsSub = this.supplierService
      .getDealPayments(dealId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (payments) => {
          if (this.selectedDealId() !== dealId) {
            return;
          }

          this.payments.set(payments);
          this.paymentsLoading.set(false);
        },
        error: () => {
          this.paymentsLoading.set(false);
          this.paymentsError.set('Не удалось загрузить отданные деньги.');
        },
      });
  }

  /** После создания сделки обновляем счётчик «Сделок» в шапке. */
  private refreshSummary(): void {
    if (this.currentId === null) {
      return;
    }

    this.supplierService
      .getSummary(this.currentId)
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((summary) => {
        if (summary) {
          this.summary.set(summary);
        }
      });
  }

  /** Долг и суммы сделок пересчитываются на сервере — перечитываем их. */
  private refreshTotals(): void {
    if (this.currentId === null) {
      return;
    }

    forkJoin({
      summary: this.supplierService
        .getSummary(this.currentId)
        .pipe(catchError(() => of(null))),
      deals: this.supplierService
        .getDeals(this.currentId)
        .pipe(catchError(() => of([]))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (result.summary) {
          this.summary.set(result.summary);
        }

        if (result.deals.length > 0) {
          this.deals.set(result.deals);
        }
      });
  }

  private resetDetails(): void {
    this.productsSub?.unsubscribe();
    this.paymentsSub?.unsubscribe();
    this.selectedDealId.set(null);
    this.selectedProductId.set(null);
    this.selectedPaymentId.set(null);
    this.editing.set(null);
    this.products.set([]);
    this.payments.set([]);
    this.productsLoading.set(false);
    this.paymentsLoading.set(false);
    this.productsError.set(null);
    this.paymentsError.set(null);
    this.fromDate.set('');
    this.dealsOpen.set(false);
  }
}
