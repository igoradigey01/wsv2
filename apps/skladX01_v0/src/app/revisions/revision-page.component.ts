import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { PrintService } from '@wsv2/shared-feature-print';

import { NomenclatureService } from '../nomenclature/nomenclature.service';
import type { INomenclatureQuick } from '../nomenclature/nomenclature.service';
import { accessErrorMessage, apiErrorMessage } from '../shared/api-error';
import { AuthService } from '../shared/auth.service';
import { formatDay } from '../shared/date-format';
import { ToastService } from '../shared/toast.service';
import type { IRevisionDetail, IRevisionLine } from './revision.models';
import { isRevisionEditable, revisionStatusLabel } from './revision.models';
import { toRevisionSheetDocument } from './revision-print.mapper';
import { RevisionService } from './revision.service';

const SEARCH_DEBOUNCE_MS = 200;
const ADMIN_ROLE = 'Администратор';

@Component({
  selector: 'app-revision-page',
  imports: [DecimalPipe, RouterModule],
  templateUrl: './revision-page.component.html',
  styleUrl: './revision-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RevisionPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly revisionService = inject(RevisionService);
  private readonly nomenclatureService = inject(NomenclatureService);
  private readonly printService = inject(PrintService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly completeDeniedHint =
    'Завершение ревизии и закрытие периода доступно только администратору';

  readonly isAdmin = computed(
    () => this.auth.user()?.roles.includes(ADMIN_ROLE) ?? false,
  );

  readonly code = signal('');
  readonly revision = signal<IRevisionDetail | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly savingLineId = signal<number | null>(null);

  readonly lineQuery = signal('');
  readonly lineSuggestions = signal<INomenclatureQuick[]>([]);
  readonly searchingLine = signal(false);

  readonly editable = computed(() => {
    const revision = this.revision();
    return revision ? isRevisionEditable(revision.status) : false;
  });

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      if (this.searchTimer !== null) {
        clearTimeout(this.searchTimer);
        this.searchTimer = null;
      }
    });

    const code = this.route.snapshot.paramMap.get('code');

    if (!code) {
      this.loading.set(false);
      this.error.set('Не указан код ревизии.');
      return;
    }

    this.code.set(code);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.loadDetail();
  }

  private loadDetail(): void {
    this.revisionService
      .getRevision(this.code())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (revision) => {
          this.revision.set(revision);
          this.loading.set(false);
        },
        error: (error) => {
          this.loading.set(false);
          this.error.set(
            accessErrorMessage(error, 'Не удалось загрузить ревизию.'),
          );
        },
      });
  }

  private replaceLine(updated: IRevisionLine): void {
    this.revision.update((revision) =>
      revision
        ? {
            ...revision,
            lines: revision.lines.map((line) =>
              line.id === updated.id ? updated : line,
            ),
            nonZeroLines: revision.lines.filter((line) =>
              line.id === updated.id ? updated.delta !== 0 : line.delta !== 0,
            ).length,
          }
        : revision,
    );
  }

  onActualChange(line: IRevisionLine, event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);

    if (!Number.isFinite(value)) {
      this.actionError.set('Некорректное фактическое количество.');
      this.refreshLinesArray();
      return;
    }

    if (value === line.actualValue) {
      return;
    }

    this.saveLine(line, value, line.comment);
  }

  onCommentChange(line: IRevisionLine, event: Event): void {
    const raw = (event.target as HTMLInputElement).value.trim();
    const comment = raw.length > 0 ? raw : null;

    if (comment === line.comment) {
      return;
    }

    this.saveLine(line, line.actualValue, comment);
  }

  private saveLine(
    line: IRevisionLine,
    actualValue: number,
    comment: string | null,
  ): void {
    if (this.savingLineId() !== null) {
      return;
    }

    this.savingLineId.set(line.id);
    this.actionError.set(null);

    this.revisionService
      .updateLine(this.code(), line.id, { actualValue, comment })
      .subscribe({
        next: (updated) => {
          this.savingLineId.set(null);
          this.replaceLine(updated);
        },
        error: (error) => {
          this.savingLineId.set(null);
          this.actionError.set(
            apiErrorMessage(error, 'Не удалось сохранить строку.'),
          );
          this.refreshLinesArray();
        },
      });
  }

  private refreshLinesArray(): void {
    this.revision.update((revision) =>
      revision ? { ...revision, lines: [...revision.lines] } : revision,
    );
  }

  onLineQueryInput(event: Event): void {
    const query = (event.target as HTMLInputElement).value;
    this.lineQuery.set(query);

    if (this.searchTimer !== null) {
      clearTimeout(this.searchTimer);
      this.searchTimer = null;
    }

    const term = query.trim();
    if (term.length < 2) {
      this.lineSuggestions.set([]);
      this.searchingLine.set(false);
      return;
    }

    this.searchTimer = setTimeout(() => {
      this.searchingLine.set(true);
      this.nomenclatureService.quickSearch(term, 10).subscribe({
        next: (items) => {
          this.lineSuggestions.set(items);
          this.searchingLine.set(false);
        },
        error: () => {
          this.lineSuggestions.set([]);
          this.searchingLine.set(false);
        },
      });
    }, SEARCH_DEBOUNCE_MS);
  }

  chooseSuggestion(item: INomenclatureQuick): void {
    if (this.saving()) {
      return;
    }

    this.saving.set(true);
    this.actionError.set(null);

    this.revisionService.addLine(this.code(), { номенклатураId: item.id }).subscribe({
      next: (line) => {
        this.saving.set(false);
        this.lineQuery.set('');
        this.lineSuggestions.set([]);
        this.revision.update((revision) =>
          revision
            ? {
                ...revision,
                lines: [...revision.lines, line].sort((a, b) =>
                  a.name.localeCompare(b.name, 'ru'),
                ),
                linesCount: revision.linesCount + 1,
              }
            : revision,
        );
      },
      error: (error) => {
        this.saving.set(false);
        this.actionError.set(
          apiErrorMessage(error, 'Не удалось добавить строку.'),
        );
      },
    });
  }

  deleteLine(line: IRevisionLine): void {
    if (this.saving()) {
      return;
    }

    this.saving.set(true);
    this.actionError.set(null);

    this.revisionService.deleteLine(this.code(), line.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.revision.update((revision) =>
          revision
            ? {
                ...revision,
                lines: revision.lines.filter((row) => row.id !== line.id),
                linesCount: Math.max(0, revision.linesCount - 1),
                nonZeroLines: revision.lines.filter(
                  (row) => row.id !== line.id && row.delta !== 0,
                ).length,
              }
            : revision,
        );
      },
      error: (error) => {
        this.saving.set(false);
        this.actionError.set(
          apiErrorMessage(error, 'Не удалось удалить строку.'),
        );
      },
    });
  }

  refresh(): void {
    if (this.saving()) {
      return;
    }

    this.saving.set(true);
    this.actionError.set(null);

    this.revisionService.refresh(this.code()).subscribe({
      next: (revision) => {
        this.saving.set(false);
        this.revision.set(revision);
        this.toast.show('Остатки пересчитаны.');
      },
      error: (error) => {
        this.saving.set(false);
        this.actionError.set(
          apiErrorMessage(error, 'Не удалось пересчитать остатки.'),
        );
      },
    });
  }

  complete(): void {
    if (this.saving()) {
      return;
    }

    if (!this.isAdmin()) {
      this.actionError.set(`${this.completeDeniedHint}.`);
      return;
    }

    if (!window.confirm('Завершить ревизию и создать корректирующие проводки?')) {
      return;
    }

    this.saving.set(true);
    this.actionError.set(null);

    this.revisionService.complete(this.code()).subscribe({
      next: (result) => {
        this.saving.set(false);
        this.toast.show(
          `Ревизия завершена: приходов ${result.receiptsCreated}, расходов ${result.issuesCreated}.`,
        );
        this.loadDetail();
      },
      error: (error) => {
        this.saving.set(false);
        this.actionError.set(
          apiErrorMessage(error, 'Не удалось завершить ревизию.'),
        );
      },
    });
  }

  print(): void {
    const revision = this.revision();
    if (!revision) {
      return;
    }

    this.printService.open(toRevisionSheetDocument(revision));
  }

  readonly statusLabel = revisionStatusLabel;
  readonly formatDay = formatDay;
}
