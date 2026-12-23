import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterModule } from '@angular/router';

import { accessErrorMessage, apiErrorMessage } from '../shared/api-error';
import { ToastService } from '../shared/toast.service';
import { SupplierService } from '../suppliers/supplier.service';
import type { IWarehouse } from '../suppliers/supplier.models';
import type { IStockRow } from '../revisions/revision.models';
import { RevisionService } from '../revisions/revision.service';

const SEARCH_DEBOUNCE_MS = 300;

@Component({
  selector: 'app-stock-page',
  imports: [DecimalPipe, RouterModule],
  templateUrl: './stock-page.component.html',
  styleUrl: './stock-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StockPageComponent implements OnInit {
  private readonly revisionService = inject(RevisionService);
  private readonly supplierService = inject(SupplierService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly warehouses = signal<IWarehouse[]>([]);
  readonly warehouseId = signal<number | null>(null);
  readonly rows = signal<IStockRow[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  query = '';
  includeZero = false;

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      if (this.searchTimer !== null) {
        clearTimeout(this.searchTimer);
        this.searchTimer = null;
      }
    });

    this.supplierService
      .getWarehouses()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (warehouses) => {
          this.warehouses.set(warehouses);
          const first = warehouses[0]?.id ?? null;
          this.warehouseId.set(first);
          if (first !== null) {
            this.load();
          }
        },
        error: (error) => {
          this.error.set(
            apiErrorMessage(error, 'Не удалось загрузить склады.'),
          );
        },
      });
  }

  onWarehouseChange(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    this.warehouseId.set(Number.isFinite(value) && value > 0 ? value : null);
    this.load();
  }

  onSearchInput(event: Event): void {
    this.query = (event.target as HTMLInputElement).value;

    if (this.searchTimer !== null) {
      clearTimeout(this.searchTimer);
    }

    this.searchTimer = setTimeout(() => this.load(), SEARCH_DEBOUNCE_MS);
  }

  onIncludeZeroChange(event: Event): void {
    this.includeZero = (event.target as HTMLInputElement).checked;
    this.load();
  }

  load(): void {
    const warehouseId = this.warehouseId();
    if (warehouseId === null) {
      this.rows.set([]);
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    this.revisionService
      .getStock(warehouseId, this.query, this.includeZero)
      .subscribe({
        next: (rows) => {
          this.rows.set(rows);
          this.loading.set(false);
        },
        error: (error) => {
          this.loading.set(false);
          this.error.set(
            accessErrorMessage(error, 'Не удалось загрузить остатки.'),
          );
          this.toast.show('Не удалось загрузить остатки.');
        },
      });
  }
}
