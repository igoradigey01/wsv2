import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { BreakpointObserver } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { PrintService } from '@wsv2/shared-feature-print';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { map } from 'rxjs/operators';

import { QuickCreateItemComponent } from '../nomenclature/quick-create-item.component';
import { NomenclatureService } from '../nomenclature/nomenclature.service';
import type {
  ICandidate,
  ILastPurchasePrice,
  INomenclatureQuick,
} from '../nomenclature/nomenclature.service';
import { formatDay } from '../shared/date-format';
import { compressImage } from '../shared/image-compress';
import { RecognitionService } from '../shared/recognition.service';
import type { IRecognizedDocument } from '../shared/recognition.models';
import { SpeechService } from '../shared/speech.service';
import { TabsComponent } from '../shared/tabs.component';
import { ToastService } from '../shared/toast.service';
import { SupplierService } from './supplier.service';
import type {
  ICreatedReceiptApi,
  ICreateReceiptRow,
} from './supplier.service';
import type {
  ISupplier,
  ISupplierDeal,
  IWarehouse,
} from './supplier.models';
import { toGoodsReceiptDocument } from './supplier-print.mapper';

export interface IReceiptRow {
  id: number;
  productId: number | null;
  name: string;
  /** Артикул из накладной — пригодится при создании новой позиции. */
  article: string | null;
  unit: string | null;
  qty: number;
  price: number;
  /** Откуда взялась цена: накладная, приход, карточка или ручной ввод. */
  priceSource: 'document' | 'receipt' | 'receipt-other' | 'card' | 'manual' | null;
  /** Подсказка под ценой: «приёмка П-123 от 12.11.2026» и т.п. */
  priceHint: string | null;
  priceHintTitle: string | null;
  /** Расхождение или комментарий приёмщика по позиции. */
  comment: string | null;
  suggestions: INomenclatureQuick[];
  suggestionsLoading: boolean;
  suggestionsOpen: boolean;
  activeIndex: number;
  /** Векторные кандидаты для распознанной позиции. */
  candidates: ICandidate[];
  candidatesLoading: boolean;
}

/** Клавиатурный поиск: SQL LIKE, дебаунс на ввод. */
const QUICK_SEARCH_DEBOUNCE_MS = 200;

@Component({
  selector: 'app-receipt-page',
  imports: [DecimalPipe, NgTemplateOutlet, RouterModule, QuickCreateItemComponent, TabsComponent],
  templateUrl: './receipt-page.component.html',
  styleUrl: './receipt-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReceiptPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly supplierService = inject(SupplierService);
  private readonly printService = inject(PrintService);
  private readonly toast = inject(ToastService);
  private readonly nomenclatureService = inject(NomenclatureService);
  private readonly recognition = inject(RecognitionService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly breakpoints = inject(BreakpointObserver);
  readonly speech = inject(SpeechService);

  /** Узкий экран: блоки идут вкладками. */
  readonly isNarrow = toSignal(
    this.breakpoints
      .observe('(max-width: 767.98px)')
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  readonly supplierId = signal<number | null>(null);
  readonly supplier = signal<ISupplier | null>(null);
  readonly deal = signal<ISupplierDeal | null>(null);
  readonly warehouses = signal<IWarehouse[]>([]);
  readonly warehouseId = signal<number | null>(null);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly date = signal(new Date().toISOString().slice(0, 10));
  readonly comment = signal('');

  /** Сделка поставщика (Guid из query), в которую пишется приход. */
  readonly dealId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly saveError = signal<string | null>(null);

  /** Открыть предпросмотр накладной сразу после успешного сохранения. */
  readonly printAfterSave = signal(false);

  /** true — форма оформляет возврат товара поставщику (строки уйдут с минусом). */
  readonly returnMode = signal(false);

  readonly rows = signal<IReceiptRow[]>([this.createRow(1)]);
  private readonly lastRowId = signal(1);

  /** Распознавание по фото и тексту приёмщика. */
  readonly imageFile = signal<File | null>(null);
  readonly voiceText = signal('');
  readonly recognizingPhoto = signal(false);
  readonly recognizingText = signal(false);
  readonly recognizeError = signal<string | null>(null);
  readonly recognized = signal<IRecognizedDocument | null>(null);

  private readonly photoInput = viewChild<ElementRef<HTMLInputElement>>('photoInput');

  /** Строка, для которой открыта модалка быстрого создания. */
  readonly quickCreateRowId = signal<number | null>(null);
  readonly quickCreateName = signal('');
  readonly quickCreateArticle = signal('');
  readonly quickCreateUnit = signal('');
  readonly quickCreatePrice = signal<number | null>(null);

  private readonly searchTimers = new Map<number, ReturnType<typeof setTimeout>>();

  readonly total = computed(() =>
    this.rows().reduce((sum, row) => sum + row.qty * row.price, 0),
  );

  ngOnInit(): void {
    const supplierId = Number(this.route.snapshot.paramMap.get('id'));

    if (!Number.isFinite(supplierId)) {
      this.loading.set(false);
      this.error.set('Некорректный поставщик.');
      return;
    }

    this.supplierId.set(supplierId);
    this.dealId.set(this.route.snapshot.queryParamMap.get('dealId'));
    this.returnMode.set(
      this.route.snapshot.queryParamMap.get('mode') === 'return',
    );

    forkJoin({
      supplier: this.supplierService.getSupplier(supplierId),
      warehouses: this.supplierService.getWarehouses(),
      deals: this.supplierService
        .getDeals(supplierId)
        .pipe(catchError(() => of([]))),
    })
      .pipe(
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
          this.warehouses.set(result.warehouses);
          this.warehouseId.set(result.warehouses[0]?.id ?? null);

          const dealId = this.dealId();
          this.deal.set(
            dealId
              ? result.deals.find((deal) => deal.id === dealId) ?? null
              : null,
          );
        }
      });
  }

  /** Возврат в карточку поставщика без сохранения. */
  cancel(): void {
    const supplierId = this.supplierId();

    if (supplierId !== null) {
      void this.router.navigate(['/suppliers', supplierId]);
    }
  }

  /** Сохраняет приход поставщика: строки пишутся в dbo.Приход. */
  save(): void {
    if (this.saving()) {
      return;
    }

    const dealId = this.dealId();

    this.saveError.set(null);

    if (!dealId) {
      this.saveError.set(
        'Сделка не выбрана. Откройте приход из карточки поставщика.',
      );
      return;
    }

    const rows = this.pruneEmptyRows(this.rows());

    if (rows.length === 0) {
      this.saveError.set('Добавьте хотя бы одну позицию.');
      return;
    }

    const строки: ICreateReceiptRow[] = [];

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

    this.supplierService
      .createReceipt(dealId, {
        дата: this.date() || null,
        комментарий: this.comment().trim() || null,
        строки,
        возврат: this.returnMode(),
      })
      .pipe(
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (created) => {
          this.openPrintPreview(created, rows);
          this.toast.show(
            this.returnMode() ? 'Возврат оформлен.' : 'Приход сохранён.',
          );
          void this.router.navigate(['/suppliers', this.supplierId()]);
        },
        error: (error: unknown) => {
          this.saveError.set(this.describeSaveError(error));
        },
      });
  }

  /** После сохранения: при включённом чекбоксе открываем предпросмотр. */
  private openPrintPreview(
    created: ICreatedReceiptApi,
    rows: IReceiptRow[],
  ): void {
    if (!this.printAfterSave()) {
      return;
    }

    const supplier = this.supplier();
    const deal = this.deal();

    if (!supplier || !deal) {
      return;
    }

    this.printService.open(
      toGoodsReceiptDocument(
        supplier,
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
    this.printAfterSave.set(
      (event.target as HTMLInputElement).checked,
    );
  }

  private describeSaveError(error: unknown): string {
    if (
      error instanceof HttpErrorResponse &&
      typeof error.error?.error === 'string'
    ) {
      return error.error.error;
    }

    return 'Не удалось сохранить приход. Проверьте SkladApi.';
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

  setDate(event: Event): void {
    this.date.set((event.target as HTMLInputElement).value);
  }

  setComment(event: Event): void {
    this.comment.set((event.target as HTMLTextAreaElement).value);
  }

  setWarehouse(event: Event): void {
    const raw = (event.target as HTMLSelectElement).value;

    this.warehouseId.set(raw === '' ? null : Number(raw));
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

  /** Текст приёмщика: что фактически приняли (необязательно). */
  setVoiceText(event: Event): void {
    this.voiceText.set((event.target as HTMLTextAreaElement).value);
  }

  /** Голосовой ввод: распознанный текст дописывается к уже введённому. */
  toggleSpeech(): void {
    this.speech.toggle((text) => {
      this.voiceText.update((current) =>
        current.trim().length > 0 ? `${current.trim()} ${text}` : text,
      );
    });
  }

  /** «Заполнить по тексту»: отправляет только текст приёмщика. */
  parseVoice(): void {
    const text = this.voiceText().trim();

    if (text.length === 0 || this.recognizingText()) {
      return;
    }

    this.sendByText(text);
  }

  /** «Распознать по фото»: отправляет только фото накладной. */
  recognizeByPhoto(): void {
    const image = this.imageFile();

    if (!image || this.recognizingPhoto()) {
      return;
    }

    this.sendByPhoto(image);
  }

  /** Очищает введённый текст и ошибку распознавания. */
  clearVoice(): void {
    if (this.recognizingText()) {
      return;
    }

    this.voiceText.set('');
    this.recognizeError.set(null);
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

  private sendByPhoto(image: File): void {
    this.recognizingPhoto.set(true);
    this.recognizeError.set(null);

    this.recognition
      .parse(image)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (document) => {
          this.recognizingPhoto.set(false);
          this.recognized.set(document);
          this.applyRecognized(document);
        },
        error: (error: { status?: number }) => {
          this.recognizingPhoto.set(false);
          this.recognizeError.set(this.describeError(error));
        },
      });
  }

  private sendByText(text: string): void {
    this.recognizingText.set(true);
    this.recognizeError.set(null);

    this.recognition
      .parse(text)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (document) => {
          this.recognizingText.set(false);
          this.recognized.set(document);
          this.applyRecognized(document);
        },
        error: (error: { status?: number }) => {
          this.recognizingText.set(false);
          this.recognizeError.set(this.describeError(error));
        },
      });
  }

  addRow(): void {
    const id = this.lastRowId() + 1;
    this.lastRowId.set(id);
    this.rows.update((rows) => [...rows, this.createRow(id)]);
  }

  removeRow(id: number): void {
    if (this.rows().length <= 1) {
      return;
    }

    this.clearTimer(id);
    this.rows.update((rows) => rows.filter((row) => row.id !== id));
  }

  /** Ввод в поле наименования — клавиатурный поиск (SQL LIKE), не вектор. */
  setRowName(id: number, event: Event): void {
    const name = (event.target as HTMLInputElement).value;

    this.rows.update((rows) =>
      rows.map((row) =>
        row.id === id
          ? {
              ...row,
              name,
              productId: null,
              unit: null,
              suggestions: [],
              suggestionsOpen: name.trim().length >= 2,
              suggestionsLoading: name.trim().length >= 2,
              activeIndex: 0,
              candidates: [],
              candidatesLoading: false,
            }
          : row,
      ),
    );

    this.clearTimer(id);

    const query = name.trim();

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
          this.closeSuggestions(id);
        }
        break;
    }
  }

  chooseSuggestion(rowId: number, suggestion: INomenclatureQuick): void {
    this.rows.update((rows) =>
      rows.map((row) =>
        row.id === rowId
          ? {
              ...row,
              productId: suggestion.id,
              name: suggestion.name,
              unit: suggestion.unit,
              suggestions: [],
              suggestionsOpen: false,
              suggestionsLoading: false,
              activeIndex: 0,
              candidates: [],
              candidatesLoading: false,
            }
          : row,
      ),
    );

    // Цена из накладной/ручная не перезаписывается; пустую заполняем
    // последней закупкой, а при её отсутствии — ценой из карточки.
    this.fillPrice(rowId, suggestion.id, suggestion.purchasePrice ?? null);
  }

  /** Выбор товара из векторных кандидатов (цена из накладной не меняется). */
  chooseCandidate(rowId: number, event: Event): void {
    const raw = (event.target as HTMLSelectElement).value;
    const candidateId = raw === '' ? null : Number(raw);
    const row = this.rows().find((item) => item.id === rowId);
    const candidate = row?.candidates.find((item) => item.id === candidateId);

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
              candidates: [],
              candidatesLoading: false,
            }
          : item,
      ),
    );

    this.fillPrice(rowId, candidate.id);
  }

  openQuickCreate(rowId: number): void {
    const row = this.rows().find((item) => item.id === rowId);

    this.quickCreateName.set(row?.name ?? '');
    this.quickCreateArticle.set(row?.article ?? '');
    this.quickCreateUnit.set(row?.unit ?? '');
    this.quickCreatePrice.set(row && row.price > 0 ? row.price : null);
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
      rows.map((row) =>
        row.id === id
          ? {
              ...row,
              price,
              priceSource: 'manual',
              priceHint: null,
              priceHintTitle: null,
            }
          : row,
      ),
    );
  }

  /**
   * Подставляет последнюю закупочную цену, только если в строке ещё 0.
   * Приоритет на сервере: свой поставщик → любой → карточка товара.
   */
  private fillPrice(
    rowId: number,
    productId: number,
    cardPrice: number | null = null,
  ): void {
    const row = this.rows().find((item) => item.id === rowId);

    if (!row || row.price > 0) {
      return;
    }

    this.nomenclatureService
      .lastPrice(productId, this.supplierId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (price) => this.applyLastPrice(rowId, productId, price, cardPrice),
        error: () => this.applyCardPrice(rowId, productId, cardPrice),
      });
  }

  private applyLastPrice(
    rowId: number,
    productId: number,
    result: ILastPurchasePrice,
    cardPrice: number | null,
  ): void {
    const row = this.rows().find((item) => item.id === rowId);

    // Пока шёл запрос, пользователь мог выбрать другой товар или ввести цену.
    if (!row || row.productId !== productId || row.price > 0) {
      return;
    }

    const price = result.price;

    if (price !== null && price > 0) {
      const other =
        result.source === 'receipt' && result.supplierId !== this.supplierId();
      const hint = this.priceHint(result, other);

      this.rows.update((rows) =>
        rows.map((item) =>
          item.id === rowId
            ? {
                ...item,
                price,
                priceSource:
                  result.source === 'card'
                    ? 'card'
                    : other
                      ? 'receipt-other'
                      : 'receipt',
                priceHint: hint?.text ?? null,
                priceHintTitle: hint?.title ?? null,
              }
            : item,
        ),
      );

      return;
    }

    this.applyCardPrice(rowId, productId, cardPrice);
  }

  private applyCardPrice(
    rowId: number,
    productId: number,
    cardPrice: number | null,
  ): void {
    if (cardPrice === null || cardPrice <= 0) {
      return;
    }

    const row = this.rows().find((item) => item.id === rowId);

    if (!row || row.productId !== productId || row.price > 0) {
      return;
    }

    this.rows.update((rows) =>
      rows.map((item) =>
        item.id === rowId
          ? {
              ...item,
              price: cardPrice,
              priceSource: 'card',
              priceHint: 'из карточки товара',
              priceHintTitle: 'Закупочная цена из карточки номенклатуры',
            }
          : item,
      ),
    );
  }

  /** Текст и title подсказки под ценой; другой поставщик помечается ⚠. */
  private priceHint(
    result: ILastPurchasePrice,
    otherSupplier: boolean,
  ): { text: string; title: string } | null {
    if (result.source === 'card') {
      return {
        text: 'из карточки товара',
        title: 'Закупочная цена из карточки номенклатуры',
      };
    }

    if (result.source !== 'receipt') {
      return null;
    }

    const date = formatDay(result.date);
    const receipt = [result.receiptNumber, date ? `от ${date}` : '']
      .filter((part): part is string => Boolean(part))
      .join(' ');

    if (!receipt) {
      return null;
    }

    const base = `приёмка ${receipt}`;

    if (!otherSupplier) {
      return {
        text: base,
        title: `Последняя приёмка у этого поставщика: ${receipt}`,
      };
    }

    const supplier = result.supplierName ? ` — ${result.supplierName}` : '';

    return {
      text: `⚠ ${base}`,
      title: `Внимание: цена из приёмки другого поставщика${supplier} (${receipt})`,
    };
  }

  /**
   * Переносит распознанные позиции в таблицу: количество берём фактическое
   * (его назвал приёмщик), а если он позицию не упоминал — по документу.
   */
  private applyRecognized(document: IRecognizedDocument): void {
    // Позиция без наименования — это не товар, а мусор распознавания:
    // такая строка выглядела бы пустой заготовкой с кол-вом 1 и ценой 0.
    const items = (document.items ?? []).filter(
      (item) => item.name.trim().length > 0,
    );

    if (items.length === 0) {
      this.recognizeError.set(
        'Позиции не распознаны. Попробуйте более чёткое фото накладной.',
      );
      return;
    }

    let nextId = this.lastRowId();

    const parsedRows: IReceiptRow[] = items.map((item) => ({
      ...this.createRow(++nextId),
      name: item.name,
      article: item.article,
      unit: item.unit,
      qty: item.qtyFact > 0 ? item.qtyFact : item.qtyDoc,
      price: item.price ?? 0,
      priceSource: item.price !== null && item.price > 0 ? 'document' : null,
      comment: item.comment,
    }));

    this.lastRowId.set(nextId);

    this.rows.update((rows) => [
      ...this.pruneEmptyRows(rows),
      ...parsedRows,
    ]);

    this.loadCandidatesForUnmatched(parsedRows);

    if (!this.comment().trim()) {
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

  private describeError(error: { status?: number }): string {
    switch (error.status) {
      case 415:
        return 'Сервер не принял файл: фото должно быть JPEG/PNG/WebP.';
      case 413:
        return 'Файл слишком большой: фото до 15 МБ.';
      case 502:
      case 504:
        return 'Модель не ответила. Проверьте настройки локальной модели или повторите позже.';
      case 503:
        return 'Распознавание отключено в настройках ИИ. Включите локальную модель или облако. Данные можно ввести вручную.';
      default:
        return 'Не удалось распознать накладную. Проверьте, что SkladApi запущен на http://localhost:5240.';
    }
  }

  /** Строка-заготовка: товар не выбран и наименование не введено. */
  private isEmptyRow(row: IReceiptRow): boolean {
    return row.productId === null && row.name.trim().length === 0;
  }

  /** Убирает из таблицы пустые строки-заготовки. */
  private pruneEmptyRows(rows: IReceiptRow[]): IReceiptRow[] {
    return rows.filter((row) => !this.isEmptyRow(row));
  }

  private createRow(id: number): IReceiptRow {
    return {
      id,
      productId: null,
      name: '',
      article: null,
      unit: null,
      qty: 1,
      price: 0,
      priceSource: null,
      priceHint: null,
      priceHintTitle: null,
      comment: null,
      suggestions: [],
      suggestionsLoading: false,
      suggestionsOpen: false,
      activeIndex: 0,
      candidates: [],
      candidatesLoading: false,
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

  private closeSuggestions(id: number): void {
    this.rows.update((rows) =>
      rows.map((row) =>
        row.id === id ? { ...row, suggestionsOpen: false } : row,
      ),
    );
  }

  private clearTimer(id: number): void {
    const timer = this.searchTimers.get(id);

    if (timer !== undefined) {
      clearTimeout(timer);
      this.searchTimers.delete(id);
    }
  }

  /** Для распознанных строк, где товар ещё не выбран, подбираем векторных кандидатов. */
  private loadCandidatesForUnmatched(rows: IReceiptRow[]): void {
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

    // API принимает не больше 100 позиций: крупный приход шлём пачками.
    for (let index = 0; index < queries.length; index += 100) {
      chunks.push(queries.slice(index, index + 100));
    }

    forkJoin(chunks.map((chunk) => this.nomenclatureService.candidatesBatch(chunk)))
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
      rows.map((row) =>
        row.id === rowId ? { ...row, candidatesLoading: true } : row,
      ),
    );

    this.nomenclatureService
      .candidates(query)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (candidates) => {
          this.rows.update((rows) =>
            rows.map((row) =>
              row.id === rowId
                ? { ...row, candidates, candidatesLoading: false }
                : row,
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
