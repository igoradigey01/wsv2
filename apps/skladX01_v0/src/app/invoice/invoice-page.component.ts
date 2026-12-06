import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { BreakpointObserver } from '@angular/cdk/layout';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  DestroyRef,
  HostListener,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { PrintService } from '@wsv2/shared-feature-print';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { map } from 'rxjs/operators';

import { ClientService } from '../clients/client.service';
import type { IClient, IMark } from '../clients/client.models';
import { toGoodsIssueDocument } from '../clients/client-print.mapper';
import { QuickCreateItemComponent } from '../nomenclature/quick-create-item.component';
import { NomenclatureService } from '../nomenclature/nomenclature.service';
import type { INomenclatureQuick } from '../nomenclature/nomenclature.service';
import { compressImage } from '../shared/image-compress';
import { RecognitionService } from '../shared/recognition.service';
import type { IRecognizedDocument } from '../shared/recognition.models';
import { TabsComponent } from '../shared/tabs.component';
import { ToastService } from '../shared/toast.service';
import { SpeechService } from '../shared/speech.service';
import { InvoiceService } from './invoice.service';
import type {
  ICandidate,
  ICreateInvoiceRow,
  ICreatedInvoiceApi,
} from './invoice.service';

export interface IInvoiceRow {
  id: number;
  productId: number | null;
  name: string;
  qty: number;
  unit: string | null;
  price: number;
  /** Голос: вектор + Левенштейн (только для распознанного текста). */
  candidates: ICandidate[];
  candidatesLoading: boolean;
  /** Клавиатура: SQL LIKE по коду/артикулу/названию. */
  suggestions: INomenclatureQuick[];
  suggestionsOpen: boolean;
  suggestionsLoading: boolean;
  activeIndex: number;
}

/** Клавиатурный поиск: SQL LIKE, дебаунс на ввод. */
const QUICK_SEARCH_DEBOUNCE_MS = 200;

@Component({
  selector: 'app-invoice-page',
  imports: [DecimalPipe, NgTemplateOutlet, RouterModule, QuickCreateItemComponent, TabsComponent],
  templateUrl: './invoice-page.component.html',
  styleUrl: './invoice-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoicePageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly clientService = inject(ClientService);
  private readonly invoiceService = inject(InvoiceService);
  private readonly nomenclatureService = inject(NomenclatureService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly printService = inject(PrintService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly recognition = inject(RecognitionService);
  private readonly breakpoints = inject(BreakpointObserver);
  readonly speech = inject(SpeechService);

  /** Узкий экран: блоки идут вкладками. */
  readonly isNarrow = toSignal(
    this.breakpoints
      .observe('(max-width: 767.98px)')
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  readonly clientId = signal<number | null>(null);
  readonly client = signal<IClient | null>(null);
  readonly deal = signal<IMark | null>(null);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly date = signal(new Date().toISOString().slice(0, 10));
  readonly comment = signal('');
  readonly voiceText = signal('');

  /** true — форма оформляет возврат товара (строки уйдут с минусом). */
  readonly returnMode = signal(false);

  readonly parsing = signal(false);
  readonly parseError = signal<string | null>(null);

  /** Распознавание по фото. */
  readonly imageFile = signal<File | null>(null);
  readonly recognizingPhoto = signal(false);
  readonly recognizeError = signal<string | null>(null);
  private readonly photoInput = viewChild<ElementRef<HTMLInputElement>>('photoInput');

  readonly saving = signal(false);
  readonly saveError = signal<string | null>(null);

  /** Открыть предпросмотр накладной сразу после успешного сохранения. */
  readonly printAfterSave = signal(false);

  readonly rows = signal<IInvoiceRow[]>([this.createRow(1)]);
  private readonly lastRowId = signal(1);

  /** Строка, для которой открыта модалка быстрого создания. */
  readonly quickCreateRowId = signal<number | null>(null);
  readonly quickCreateName = signal('');

  private readonly searchTimers = new Map<number, ReturnType<typeof setTimeout>>();

  readonly total = computed(() =>
    this.rows().reduce((sum, row) => sum + row.qty * row.price, 0),
  );

  ngOnInit(): void {
    const rawId = this.route.snapshot.paramMap.get('id');
    const clientId = Number(rawId);
    const dealId = this.route.snapshot.queryParamMap.get('dealId');
    const mode = this.route.snapshot.queryParamMap.get('mode');

    this.returnMode.set(mode === 'return');

    if (!Number.isFinite(clientId)) {
      this.loading.set(false);
      this.error.set('Некорректный клиент.');
      return;
    }

    this.clientId.set(clientId);

    forkJoin({
      client: this.clientService.getClient(clientId),
      marks: this.clientService.getMarks(clientId),
    })
      .pipe(
        map(({ client, marks }) => ({
          client,
          deal: dealId ? marks.find((mark) => mark.id === dealId) ?? null : null,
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
          this.client.set(result.client);
          this.deal.set(result.deal);
        }
      });
  }

  @HostListener('document:click', ['$event.target'])
  closeListsOnOutsideClick(target: EventTarget | null): void {
    const element = target as HTMLElement | null;

    if (element?.closest('[data-suggest]')) {
      return;
    }

    this.rows.update((rows) =>
      rows.map((row) =>
        row.suggestionsOpen ? { ...row, suggestionsOpen: false } : row,
      ),
    );
  }

  /** Текст разбирает тот же роутер, что и фото: локальная модель или облако. */
  parseVoice(): void {
    const text = this.voiceText().trim();

    if (text.length === 0 || this.parsing()) {
      return;
    }

    this.parsing.set(true);
    this.parseError.set(null);

    this.recognition
      .parse(text)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (document) => {
          this.parsing.set(false);
          this.applyRecognized(document, 'text');
        },
        error: (error: unknown) => {
          this.parsing.set(false);
          this.parseError.set(this.describeRecognitionError(error));
        },
      });
  }

  /** Сохраняет накладную: шапку и строки создаёт SkladApi. */
  save(): void {
    if (this.saving()) {
      return;
    }

    const deal = this.deal();

    if (!deal) {
      return;
    }

    this.saveError.set(null);

    const rows = this.pruneEmptyRows(this.rows());

    if (rows.length === 0) {
      this.saveError.set('Добавьте хотя бы одну позицию.');
      return;
    }

    const строки: ICreateInvoiceRow[] = [];

    for (const [index, row] of rows.entries()) {
      const productId = row.productId;

      if (productId === null) {
        this.saveError.set(
          `Строка ${index + 1}: выберите товар из номенклатуры.`,
        );
        return;
      }

      if (row.qty <= 0) {
        this.saveError.set(
          `Строка ${index + 1}: количество должно быть больше нуля.`,
        );
        return;
      }

      if (row.price < 0) {
        this.saveError.set(
          `Строка ${index + 1}: цена не может быть отрицательной.`,
        );
        return;
      }

      строки.push({
        номенклатураId: productId,
        количество: row.qty,
        цена: row.price,
      });
    }

    this.saving.set(true);

    this.invoiceService
      .createInvoice(deal.id, {
        дата: this.date(),
        комментарий: this.comment().trim() || null,
        возврат: this.returnMode(),
        строки,
      })
      .pipe(
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (created) => {
          this.openPrintPreview(created, rows);
          this.toast.show(
            this.returnMode() ? 'Возврат оформлен.' : 'Накладная сохранена.',
          );
          void this.router.navigate(['/clients', this.clientId()]);
        },
        error: (error: unknown) => {
          this.saveError.set(this.describeSaveError(error));
        },
      });
  }

  /** После сохранения: при включённом чекбоксе открываем предпросмотр. */
  private openPrintPreview(
    created: ICreatedInvoiceApi,
    rows: IInvoiceRow[],
  ): void {
    if (!this.printAfterSave()) {
      return;
    }

    const client = this.client();
    const deal = this.deal();

    if (!client || !deal) {
      return;
    }

    this.printService.open(
      toGoodsIssueDocument(
        client,
        deal,
        {
          number: created.номер,
          date: created.дата,
          isReturn: this.returnMode(),
        },
        rows.map((row) => ({
          name: row.name,
          unit: row.unit,
          quantity: row.qty,
          price: row.price,
          amount: row.qty * row.price,
        })),
      ),
    );
  }

  setPrintAfterSave(event: Event): void {
    this.printAfterSave.set((event.target as HTMLInputElement).checked);
  }

  addRow(): void {
    const id = this.lastRowId() + 1;
    this.lastRowId.set(id);
    this.rows.update((rows) => [...rows, this.createRow(id)]);
  }

  /** Голос: выбор из векторных кандидатов. */
  chooseCandidate(rowId: number, event: Event): void {
    const id = Number((event.target as HTMLSelectElement).value);
    const row = this.rows().find((item) => item.id === rowId);
    const candidate = row?.candidates.find((item) => item.id === id);

    if (!candidate) {
      return;
    }

    this.rows.update((rows) =>
      rows.map((item) =>
        item.id === rowId
          ? {
              ...item,
              productId: candidate.id,
              name: candidate.name,
              price: candidate.price ?? item.price,
              candidates: [],
              suggestions: [],
              suggestionsOpen: false,
            }
          : item,
      ),
    );
  }

  /** Клавиатура: выбор из быстрого SQL-поиска. */
  chooseSuggestion(rowId: number, suggestion: INomenclatureQuick): void {
    this.rows.update((rows) =>
      rows.map((row) =>
        row.id === rowId
          ? {
              ...row,
              productId: suggestion.id,
              name: suggestion.name,
              unit: suggestion.unit,
              price: suggestion.salePrice ?? row.price,
              candidates: [],
              suggestions: [],
              suggestionsOpen: false,
              suggestionsLoading: false,
              activeIndex: 0,
            }
          : row,
      ),
    );
  }

  openQuickCreate(rowId: number): void {
    const row = this.rows().find((item) => item.id === rowId);

    this.quickCreateName.set(row?.name ?? '');
    this.quickCreateRowId.set(rowId);
  }

  onQuickCreated(item: INomenclatureQuick): void {
    const rowId = this.quickCreateRowId();

    this.quickCreateRowId.set(null);

    if (rowId === null) {
      return;
    }

    this.chooseSuggestion(rowId, item);
  }

  closeQuickCreate(): void {
    this.quickCreateRowId.set(null);
  }

  onRowKeydown(id: number, event: KeyboardEvent): void {
    const row = this.rows().find((item) => item.id === id);

    if (!row) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        if (row.suggestions.length === 0) {
          return;
        }
        event.preventDefault();
        this.moveActive(id, 1);
        break;
      case 'ArrowUp':
        if (row.suggestions.length === 0) {
          return;
        }
        event.preventDefault();
        this.moveActive(id, -1);
        break;
      case 'Enter':
        if (!row.suggestionsOpen || row.suggestions.length === 0) {
          return;
        }
        event.preventDefault();
        this.chooseSuggestion(id, row.suggestions[row.activeIndex]);
        break;
      case 'Escape':
        if (row.suggestionsOpen) {
          event.stopPropagation();
          this.rows.update((rows) =>
            rows.map((item) =>
              item.id === id ? { ...item, suggestionsOpen: false } : item,
            ),
          );
        }
        break;
    }
  }

  private loadCandidatesForUnmatched(rows: IInvoiceRow[]): void {
    const pendingRows = rows.filter(
      (row) => row.productId === null && row.name.trim().length > 0,
    );

    if (pendingRows.length === 0) {
      return;
    }

    const pendingIds = new Set(pendingRows.map((row) => row.id));

    this.rows.update((all) =>
      all.map((row) =>
        pendingIds.has(row.id) ? { ...row, candidatesLoading: true } : row,
      ),
    );

    const queries = pendingRows.map((row) => row.name.trim());
    const chunks: string[][] = [];

    // API принимает не больше 100 позиций: крупную накладную шлём пачками.
    for (let index = 0; index < queries.length; index += 100) {
      chunks.push(queries.slice(index, index + 100));
    }

    forkJoin(chunks.map((chunk) => this.invoiceService.candidatesBatch(chunk)))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (parts) => {
          const byQuery = new Map<string, ICandidate[]>();

          for (const part of parts) {
            for (const item of part) {
              byQuery.set(item.query, item.candidates);
            }
          }

          this.rows.update((all) =>
            all.map((row) =>
              pendingIds.has(row.id)
                ? {
                    ...row,
                    candidates: byQuery.get(row.name.trim()) ?? [],
                    candidatesLoading: false,
                  }
                : row,
            ),
          );
        },
        error: () => {
          this.rows.update((all) =>
            all.map((row) =>
              pendingIds.has(row.id) ? { ...row, candidatesLoading: false } : row,
            ),
          );
        },
      });
  }

  private loadCandidates(rowId: number, query: string): void {
    this.rows.update((rows) =>
      rows.map((row) => (row.id === rowId ? { ...row, candidatesLoading: true } : row)),
    );

    this.invoiceService
      .candidates(query)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (candidates) => {
          this.rows.update((rows) =>
            rows.map((row) =>
              row.id === rowId ? { ...row, candidates, candidatesLoading: false } : row,
            ),
          );
        },
        error: () => {
          this.rows.update((rows) =>
            rows.map((row) =>
              row.id === rowId ? { ...row, candidatesLoading: false } : row,
            ),
          );
        },
      });
  }

  removeRow(id: number): void {
    if (this.rows().length <= 1) {
      return;
    }

    this.clearTimer(id);
    this.rows.update((rows) => rows.filter((row) => row.id !== id));
  }

  setDate(event: Event): void {
    this.date.set((event.target as HTMLInputElement).value);
  }

  setComment(event: Event): void {
    this.comment.set((event.target as HTMLTextAreaElement).value);
  }

  setVoiceText(event: Event): void {
    this.voiceText.set((event.target as HTMLTextAreaElement).value);
  }

  /** Диктовка: распознанный текст дописывается к тому, что уже введено. */
  toggleSpeech(): void {
    this.speech.toggle((text) => {
      this.voiceText.update((current) =>
        current.trim().length > 0 ? `${current.trim()} ${text}` : text,
      );
    });
  }

  clearVoice(): void {
    if (this.parsing()) {
      return;
    }

    this.voiceText.set('');
    this.parseError.set(null);
  }

  /** Фото накладной: камера телефона или файл. */
  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (file) {
      this.imageFile.set(file);
      this.recognizeError.set(null);

      void compressImage(file).then((compressed) => {
        // Не перетираем, если пользователь уже выбрал другое фото.
        if (compressed !== file && this.imageFile() === file) {
          this.imageFile.set(compressed);
        }
      });
    }
  }

  /** «Распознать по фото»: отправляет только фото в SkladApi. */
  recognizeByPhoto(): void {
    const image = this.imageFile();

    if (!image || this.recognizingPhoto()) {
      return;
    }

    this.recognizingPhoto.set(true);
    this.recognizeError.set(null);

    this.recognition
      .parse(image)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (document) => {
          this.recognizingPhoto.set(false);
          this.applyRecognized(document);
        },
        error: (error: { status?: number }) => {
          this.recognizingPhoto.set(false);
          this.recognizeError.set(this.describePhotoError(error));
        },
      });
  }

  /** Очищает выбранное фото и сбрасывает нативный input. */
  clearPhoto(): void {
    if (this.recognizingPhoto()) {
      return;
    }

    this.imageFile.set(null);
    this.recognizeError.set(null);

    const input = this.photoInput()?.nativeElement;

    if (input) {
      input.value = '';
    }
  }

  /** Ввод с клавиатуры — быстрый SQL-поиск (не вектор и не Ollama). */
  setRowName(id: number, event: Event): void {
    const name = (event.target as HTMLInputElement).value;
    const query = name.trim();

    this.rows.update((rows) =>
      rows.map((row) =>
        row.id === id
          ? {
              ...row,
              name,
              productId: null,
              suggestions: [],
              suggestionsOpen: query.length >= 2,
              suggestionsLoading: query.length >= 2,
              activeIndex: 0,
            }
          : row,
      ),
    );

    this.clearTimer(id);

    if (query.length < 2) {
      this.rows.update((rows) =>
        rows.map((row) =>
          row.id === id ? { ...row, suggestions: [], suggestionsLoading: false } : row,
        ),
      );
      return;
    }

    this.searchTimers.set(
      id,
      setTimeout(() => this.loadSuggestions(id, query), QUICK_SEARCH_DEBOUNCE_MS),
    );
  }

  setRowQty(id: number, event: Event): void {
    const qty = Number((event.target as HTMLInputElement).value);
    if (!Number.isFinite(qty) || qty < 0) {
      return;
    }

    this.rows.update((rows) =>
      rows.map((row) => (row.id === id ? { ...row, qty } : row)),
    );
  }

  setRowPrice(id: number, event: Event): void {
    const price = Number((event.target as HTMLInputElement).value);
    if (!Number.isFinite(price) || price < 0) {
      return;
    }

    this.rows.update((rows) =>
      rows.map((row) => (row.id === id ? { ...row, price } : row)),
    );
  }

  private describeSaveError(error: unknown): string {
    if (
      error instanceof HttpErrorResponse &&
      typeof error.error?.error === 'string'
    ) {
      return error.error.error;
    }

    return 'Не удалось сохранить накладную. Проверьте SkladApi.';
  }

  /** Переносит распознанные позиции в таблицу. */
  private applyRecognized(
    document: IRecognizedDocument,
    source: 'photo' | 'text' = 'photo',
  ): void {
    const items = (document.items ?? []).filter(
      (item) => item.name.trim().length > 0,
    );

    if (items.length === 0) {
      const message =
        source === 'text'
          ? 'В тексте не нашлось ни одной позиции.'
          : 'Позиции не распознаны. Попробуйте более чёткое фото накладной.';

      (source === 'text' ? this.parseError : this.recognizeError).set(message);
      return;
    }

    let nextId = this.lastRowId();

    const parsedRows: IInvoiceRow[] = items.map((item) => ({
      ...this.createRow(++nextId),
      name: item.name,
      unit: item.unit,
      // Для текста количество может не прозвучать — ставим 1, иначе строку
      // нельзя сохранить (qty 0 запрещён).
      qty: item.qtyFact > 0 ? item.qtyFact : item.qtyDoc > 0 ? item.qtyDoc : 1,
      price: item.price ?? 0,
    }));

    this.lastRowId.set(nextId);

    this.rows.update((rows) => [...this.pruneEmptyRows(rows), ...parsedRows]);

    this.loadCandidatesForUnmatched(parsedRows);

    if (source === 'photo' && !this.comment().trim()) {
      const header = [
        document.number ? `№ ${document.number}` : '',
        document.date ? `от ${document.date}` : '',
      ]
        .filter((part) => part.length > 0)
        .join(' ');

      if (header) {
        this.comment.set(header);
      }
    }
  }

  private describePhotoError(error: unknown): string {
    const status = (error as { status?: number } | null)?.status;

    if (status === 415) {
      return 'Сервер не принял файл: фото должно быть JPEG/PNG/WebP.';
    }

    if (status === 413) {
      return 'Файл слишком большой: фото до 15 МБ.';
    }

    const server = this.serverMessage(error);

    if (server) {
      return server;
    }

    switch (status) {
      case 502:
      case 504:
        return 'Модель не ответила. Проверьте настройки локальной модели или облака и повторите позже.';
      case 503:
        return 'Распознавание отключено в настройках ИИ. Включите локальную модель или облако. Данные можно ввести вручную.';
      default:
        return 'Не удалось распознать накладную. Проверьте, что SkladApi запущен на http://localhost:5240.';
    }
  }

  /** Текст: сначала показываем причину от сервера, иначе — по коду ответа. */
  private describeRecognitionError(error: unknown): string {
    const server = this.serverMessage(error);

    if (server) {
      return server;
    }

    const status = (error as { status?: number } | null)?.status;

    switch (status) {
      case 502:
      case 504:
        return 'Модель не ответила. Проверьте настройки локальной модели или облака и повторите позже.';
      case 503:
        return 'Распознавание отключено в настройках ИИ. Включите локальную модель или облако.';
      default:
        return 'Не удалось разобрать текст. Проверьте, что SkladApi запущен на http://localhost:5240.';
    }
  }

  private serverMessage(error: unknown): string | null {
    return error instanceof HttpErrorResponse &&
      typeof error.error?.error === 'string'
      ? error.error.error
      : null;
  }

  /** Строка-заготовка: товар не выбран и наименование не введено. */
  private isEmptyRow(row: IInvoiceRow): boolean {
    return row.productId === null && row.name.trim().length === 0;
  }

  /** Убирает из таблицы пустые строки-заготовки. */
  private pruneEmptyRows(rows: IInvoiceRow[]): IInvoiceRow[] {
    return rows.filter((row) => !this.isEmptyRow(row));
  }

  private createRow(id: number): IInvoiceRow {
    return {
      id,
      productId: null,
      name: '',
      qty: 1,
      unit: null,
      price: 0,
      candidates: [],
      candidatesLoading: false,
      suggestions: [],
      suggestionsOpen: false,
      suggestionsLoading: false,
      activeIndex: 0,
    };
  }

  private moveActive(id: number, delta: number): void {
    this.rows.update((rows) =>
      rows.map((row) => {
        if (row.id !== id || row.suggestions.length === 0) {
          return row;
        }

        const count = row.suggestions.length;
        const activeIndex = (row.activeIndex + delta + count) % count;

        return { ...row, activeIndex, suggestionsOpen: true };
      }),
    );
  }

  private clearTimer(id: number): void {
    const timer = this.searchTimers.get(id);

    if (timer !== undefined) {
      clearTimeout(timer);
      this.searchTimers.delete(id);
    }
  }

  private loadSuggestions(rowId: number, query: string): void {
    this.nomenclatureService
      .quickSearch(query)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (suggestions) => {
          this.rows.update((rows) =>
            rows.map((row) =>
              row.id === rowId
                ? {
                    ...row,
                    suggestions,
                    suggestionsLoading: false,
                    activeIndex: 0,
                  }
                : row,
            ),
          );
        },
        error: () => {
          this.rows.update((rows) =>
            rows.map((row) =>
              row.id === rowId
                ? { ...row, suggestions: [], suggestionsLoading: false }
                : row,
            ),
          );
        },
      });
  }
}
