import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { accessErrorMessage, apiErrorMessage } from '../shared/api-error';
import { formatDay } from '../shared/date-format';
import { SupplierService } from '../suppliers/supplier.service';
import type { IWarehouse } from '../suppliers/supplier.models';
import type { IRevision } from './revision.models';
import { revisionStatusLabel } from './revision.models';
import { RevisionService } from './revision.service';

@Component({
  selector: 'app-revisions-page',
  imports: [FormsModule, RouterModule],
  templateUrl: './revisions-page.component.html',
  styleUrl: './revisions-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RevisionsPageComponent implements OnInit {
  private readonly revisionService = inject(RevisionService);
  private readonly supplierService = inject(SupplierService);
  private readonly router = inject(Router);

  readonly revisions = signal<IRevision[]>([]);
  readonly warehouses = signal<IWarehouse[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly creating = signal(false);
  readonly saving = signal(false);
  readonly createError = signal<string | null>(null);
  readonly selectedWarehouses = signal<number[]>([]);

  warehouseFilter: number | null = null;
  statusFilter: number | null = null;
  dateEnd = new Date().toISOString().slice(0, 10);
  comment = '';

  ngOnInit(): void {
    this.supplierService.getWarehouses().subscribe({
      next: (warehouses) => this.warehouses.set(warehouses),
      error: () => this.warehouses.set([]),
    });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.revisionService
      .getRevisions({
        warehouseId: this.warehouseFilter,
        status: this.statusFilter,
      })
      .subscribe({
        next: (revisions) => {
          this.revisions.set(revisions);
          this.loading.set(false);
        },
        error: (error) => {
          this.error.set(
            accessErrorMessage(
              error,
              'Не удалось загрузить ревизии. Проверьте, что SkladApi запущен.',
            ),
          );
          this.loading.set(false);
        },
      });
  }

  onWarehouseFilter(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.warehouseFilter = value ? Number(value) : null;
    this.load();
  }

  onStatusFilter(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.statusFilter = value ? Number(value) : null;
    this.load();
  }

  openCreate(): void {
    this.creating.set(true);
    this.createError.set(null);
    this.selectedWarehouses.set([]);
    this.dateEnd = new Date().toISOString().slice(0, 10);
    this.comment = '';
  }

  cancelCreate(): void {
    this.creating.set(false);
    this.createError.set(null);
  }

  isWarehouseSelected(id: number): boolean {
    return this.selectedWarehouses().includes(id);
  }

  toggleWarehouse(id: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const current = this.selectedWarehouses();

    this.selectedWarehouses.set(
      checked ? [...current, id] : current.filter((value) => value !== id),
    );
  }

  submitCreate(): void {
    if (this.saving()) {
      return;
    }

    const ids = this.selectedWarehouses();
    if (ids.length === 0) {
      this.createError.set('Выберите хотя бы один склад.');
      return;
    }

    this.saving.set(true);
    this.createError.set(null);

    this.revisionService
      .createRevisions({
        warehouseIds: ids,
        dateEnd: this.dateEnd || null,
        comment: this.comment.trim() || null,
      })
      .subscribe({
        next: (created) => {
          this.saving.set(false);
          this.creating.set(false);

          if (created.length === 1) {
            void this.router.navigate(['/revisions', created[0].code]);
          } else {
            this.load();
          }
        },
        error: (error) => {
          this.saving.set(false);
          this.createError.set(
            accessErrorMessage(error, 'Не удалось создать ревизию.'),
          );
        },
      });
  }

  open(revision: IRevision): void {
    void this.router.navigate(['/revisions', revision.code]);
  }

  readonly statusLabel = revisionStatusLabel;
  readonly formatDay = formatDay;
}
