import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { PrintService } from '@wsv2/shared-feature-print';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { map } from 'rxjs/operators';

import { SupplierService } from './supplier.service';
import type {
  ISupplier,
  ISupplierDeal,
  ISupplierPayment,
} from './supplier.models';
import { toPaymentOrderDocument } from './supplier-print.mapper';
import { ToastService } from '../shared/toast.service';

interface IPaymentMethodOption {
  id: number;
  label: string;
}

const PAYMENT_METHODS: IPaymentMethodOption[] = [
  { id: 1, label: 'Наличные' },
  { id: 2, label: 'Безналичный расчёт' },
  { id: 3, label: 'Банковская карта' },
];

@Component({
  selector: 'app-supplier-payment-page',
  imports: [DecimalPipe, RouterModule],
  templateUrl: './payment-page.component.html',
  styleUrl: './payment-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupplierPaymentPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly supplierService = inject(SupplierService);
  private readonly printService = inject(PrintService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly supplierId = signal<number | null>(null);
  readonly supplier = signal<ISupplier | null>(null);
  readonly deal = signal<ISupplierDeal | null>(null);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly date = signal(new Date().toISOString().slice(0, 10));
  readonly amount = signal('');
  readonly paymentMethod = signal(1);
  readonly documentNumber = signal('');
  readonly comment = signal('');

  /** true — форма оформляет возврат денег от поставщика (OperationType = 1). */
  readonly returnMode = signal(false);

  readonly saving = signal(false);
  readonly saveError = signal<string | null>(null);

  /** Открыть предпросмотр ордера сразу после успешного сохранения. */
  readonly printAfterSave = signal(false);

  readonly methods = PAYMENT_METHODS;

  /** Долг по сделке; отрицательный означает переплату и для кнопки не нужен. */
  readonly debt = computed(() => Math.max(this.deal()?.debt ?? 0, 0));

  readonly amountValue = computed(() => {
    const value = Number(this.amount().replace(',', '.').trim());

    return Number.isFinite(value) ? value : 0;
  });

  ngOnInit(): void {
    const supplierId = Number(this.route.snapshot.paramMap.get('id'));
    const dealId = this.route.snapshot.queryParamMap.get('dealId');
    const mode = this.route.snapshot.queryParamMap.get('mode');

    this.returnMode.set(mode === 'return');

    if (!Number.isFinite(supplierId)) {
      this.loading.set(false);
      this.error.set('Некорректный поставщик.');
      return;
    }

    this.supplierId.set(supplierId);

    forkJoin({
      supplier: this.supplierService.getSupplier(supplierId),
      deals: this.supplierService.getDeals(supplierId),
    })
      .pipe(
        map(({ supplier, deals }) => ({
          supplier,
          deal: dealId
            ? deals.find((deal) => deal.id === dealId) ?? null
            : null,
        })),
        catchError(() => {
          this.loading.set(false);
          this.error.set(
            'Не удалось загрузить данные. Проверьте, что SkladApi запущен на http://localhost:5240.',
          );

          return of(null);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        this.loading.set(false);

        if (result) {
          this.supplier.set(result.supplier);
          this.deal.set(result.deal);
        }
      });
  }

  setDate(event: Event): void {
    this.date.set((event.target as HTMLInputElement).value);
  }

  setAmount(event: Event): void {
    this.amount.set((event.target as HTMLInputElement).value);
  }

  setPaymentMethod(event: Event): void {
    const method = Number((event.target as HTMLSelectElement).value);

    if (this.methods.some((item) => item.id === method)) {
      this.paymentMethod.set(method);
    }
  }

  setDocumentNumber(event: Event): void {
    this.documentNumber.set((event.target as HTMLInputElement).value);
  }

  setComment(event: Event): void {
    this.comment.set((event.target as HTMLInputElement).value);
  }

  /** Возврат в карточку поставщика без сохранения. */
  cancel(): void {
    const supplierId = this.supplierId();

    if (supplierId !== null) {
      void this.router.navigate(['/suppliers', supplierId]);
    }
  }

  /** Подставляет весь долг сделки в сумму выплаты. */
  fillDebt(): void {
    if (this.debt() > 0) {
      this.amount.set(this.debt().toFixed(2));
    }
  }

  save(): void {
    const deal = this.deal();
    const supplierId = this.supplierId();

    if (!deal || supplierId === null || this.saving()) {
      return;
    }

    const amount = this.amountValue();

    if (amount <= 0) {
      this.saveError.set('Сумма должна быть больше нуля.');
      return;
    }

    const documentNumber = this.documentNumber().trim();

    if (documentNumber.length > 30) {
      this.saveError.set('Номер документа длиннее 30 символов.');
      return;
    }

    const comment = this.comment().trim();

    if (comment.length > 500) {
      this.saveError.set('Комментарий длиннее 500 символов.');
      return;
    }

    this.saving.set(true);
    this.saveError.set(null);

    this.supplierService
      .createPayment(deal.id, {
        дата: this.date(),
        сумма: amount,
        способОплаты: this.paymentMethod(),
        номерДокумента: documentNumber || null,
        комментарий: comment || null,
        возврат: this.returnMode(),
      })
      .pipe(
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (payment) => {
          this.openPrintPreview(payment);
          this.toast.show(
            this.returnMode()
              ? 'Возврат от поставщика принят.'
              : 'Деньги выплачены.',
          );
          void this.router.navigate(['/suppliers', supplierId]);
        },
        error: (error: unknown) => {
          this.saveError.set(this.describeSaveError(error));
        },
      });
  }

  private openPrintPreview(payment: ISupplierPayment): void {
    if (!this.printAfterSave()) {
      return;
    }

    const supplier = this.supplier();
    const deal = this.deal();

    if (!supplier || !deal) {
      return;
    }

    this.printService.open(
      toPaymentOrderDocument(supplier, deal, payment),
    );
  }

  setPrintAfterSave(event: Event): void {
    this.printAfterSave.set(
      (event.target as HTMLInputElement).checked,
    );
  }

  private describeSaveError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (typeof error.error?.error === 'string') {
        return error.error.error;
      }

      if (error.status === 404) {
        return 'Сделка не найдена.';
      }

      if (error.status === 503) {
        return 'База данных недоступна: проверьте SQL Server.';
      }
    }

    return 'Не удалось сохранить выплату. Проверьте SkladApi.';
  }
}
