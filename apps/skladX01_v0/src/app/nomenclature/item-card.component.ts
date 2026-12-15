import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, of, switchMap } from 'rxjs';

import { HelpIconComponent } from '../shared/help-icon.component';
import type { IHelpRow } from '../shared/help-icon.component';
import { HelpPanelComponent } from './help-panel.component';
import { NomenclatureAdminService } from './nomenclature-admin.service';
import type {
  INomenclatureCard,
  IReferences,
  IStorefrontPhoto,
  IStorefrontProduct,
  IUpdateNomenclatureCard,
  IUpdateStorefront,
} from './nomenclature-admin.service';
import { WebCategoriesService } from '../storefront/web-categories.service';
import type { IWebCategory } from '../storefront/web-categories.service';
import {
  NOMENCLATURE_GROUP_HELP,
  NOMENCLATURE_KIND_HELP,
} from './nomenclature-reference-help';

type TTabKey = 'general' | 'web' | 'photos' | 'attributes';

@Component({
  selector: 'app-item-card',
  templateUrl: './item-card.component.html',
  styleUrl: './item-card.component.scss',
  imports: [HelpIconComponent, HelpPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemCardComponent implements OnInit {
  private readonly admin = inject(NomenclatureAdminService);
  private readonly webCategories = inject(WebCategoriesService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly helpButton = viewChild<ElementRef<HTMLButtonElement>>('helpButton');

  readonly item = signal<INomenclatureCard | null>(null);
  readonly storefront = signal<IStorefrontProduct | null>(null);
  readonly refs = signal<IReferences | null>(null);
  readonly categoryOptions = signal<IWebCategory[]>([]);

  readonly categorySelectOptions = computed(() =>
    this.categoryOptions().map((category) => ({
      id: category.id,
      level: category.level,
      label: `${'\u00A0\u00A0\u00A0\u00A0'.repeat(category.level)}${category.name}`,
    })),
  );

  readonly activeTab = signal<TTabKey>('general');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly uploadingPhotos = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly helpOpen = signal(false);

  readonly groupHelpRows = NOMENCLATURE_GROUP_HELP;
  readonly kindHelpRows = NOMENCLATURE_KIND_HELP;
  readonly typeHelpRows = computed<IHelpRow[]>(() =>
    (this.refs()?.types ?? []).map((type) => ({
      label: type.name,
      description: type.description || 'Системный тип номенклатуры.',
    })),
  );

  readonly hasName = computed(() => (this.item()?.name ?? '').trim().length > 0);

  ngOnInit(): void {
    this.admin.references().subscribe({
      next: (refs) => this.refs.set(refs),
      error: () => this.error.set('Не удалось загрузить справочники.'),
    });

    this.webCategories.list().subscribe({
      next: (rows) => this.categoryOptions.set(rows),
      error: () => this.categoryOptions.set([]),
    });

    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.load());
  }

  selectTab(tab: TTabKey): void {
    this.activeTab.set(tab);
  }

  openHelp(): void {
    this.helpOpen.set(true);
  }

  closeHelp(): void {
    this.helpOpen.set(false);
    this.helpButton()?.nativeElement.focus();
  }

  goBack(): void {
    this.router.navigate(['/admin/card']);
  }

  cancel(): void {
    this.load();
  }

  save(): void {
    const card = this.item();

    if (!card) {
      return;
    }

    if (!card.name.trim()) {
      this.error.set('Название обязательно.');
      return;
    }

    const storefront = this.storefront();
    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);

    this.admin
      .saveCard(card.id, this.toCardRequest(card))
      .pipe(
        switchMap(() =>
          storefront
            ? this.admin.saveStorefront(card.id, this.toStorefrontRequest(storefront))
            : of(null),
        ),
      )
      .subscribe({
        next: (savedStorefront) => {
          if (savedStorefront) {
            this.storefront.set(savedStorefront);
          }

          this.saving.set(false);
          this.notice.set('Изменения сохранены.');
          this.refresh();
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.error.set(this.message(err));
        },
      });
  }

  deactivate(): void {
    const card = this.item();

    if (!card) {
      return;
    }

    if (!confirm(`Деактивировать позицию «${card.name}»?`)) {
      return;
    }

    this.admin.deactivate(card.id).subscribe({
      next: () => this.router.navigate(['/admin/card']),
      error: (err: unknown) => this.error.set(this.message(err)),
    });
  }

  onText(
    field: 'article' | 'name' | 'shortName' | 'country' | 'description',
    event: Event,
  ): void {
    this.patchItem({ [field]: value(event) });
  }

  onNumber(
    field:
      | 'purchasePrice'
      | 'salePrice'
      | 'wholesalePrice'
      | 'minStock'
      | 'maxStock'
      | 'shelfLifeDays',
    event: Event,
  ): void {
    this.patchItem({ [field]: numberOrNull(event) });
  }

  onSelect(
    field: 'groupId' | 'kindId' | 'unitId' | 'typeId',
    event: Event,
  ): void {
    const raw = (event.target as HTMLSelectElement).value;
    const parsed = raw === '' ? null : Number(raw);

    this.patchItem({ [field]: parsed });
  }

  onFlag(field: 'active' | 'showInShop', event: Event): void {
    this.patchItem({ [field]: (event.target as HTMLInputElement).checked });
  }

  onCharacteristicValue(index: number, event: Event): void {
    this.item.update((card) => {
      if (!card) {
        return card;
      }

      return {
        ...card,
        characteristics: card.characteristics.map((row, rowIndex) =>
          rowIndex === index ? { ...row, value: value(event) } : row,
        ),
      };
    });
  }

  onWebText(
    field:
      | 'webTitle'
      | 'slug'
      | 'shortDescription'
      | 'fullDescription'
      | 'metaTitle'
      | 'metaDescription',
    event: Event,
  ): void {
    this.patchStorefront({ [field]: value(event) || null });
  }

  onWebNumber(field: 'order' | 'markup', event: Event): void {
    this.patchStorefront({ [field]: numberOrNull(event) });
  }

  onPublished(event: Event): void {
    this.patchStorefront({ published: (event.target as HTMLInputElement).checked });
  }

  onWebCategory(event: Event): void {
    const raw = (event.target as HTMLSelectElement).value;

    this.patchStorefront({ categoryId: raw === '' ? null : Number(raw) });
  }

  bindAutoCategory(): void {
    const autoId = this.storefront()?.autoCategoryId;

    if (autoId != null) {
      this.patchStorefront({ categoryId: autoId });
    }
  }

  generateSlug(): void {
    const card = this.item();
    const storefront = this.storefront();

    if (!card) {
      return;
    }

    const title = storefront?.webTitle?.trim() || card.name;

    this.admin.suggestSlug(title, card.id).subscribe({
      next: (slug) => this.patchStorefront({ slug }),
      error: (err: unknown) => this.error.set(this.message(err)),
    });
  }

  onWarehousePhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const card = this.item();

    if (!file || !card) {
      return;
    }

    this.uploadingPhotos.set(true);

    this.admin.uploadWarehousePhoto(card.id, file).subscribe({
      next: ({ url }) => {
        this.patchItem({ photoUrl: url });
        this.patchStorefront({ warehousePhotoUrl: url });
        this.uploadingPhotos.set(false);
        this.notice.set('Складское фото обновлено.');
        input.value = '';
      },
      error: (err: unknown) => {
        this.uploadingPhotos.set(false);
        this.error.set(this.message(err));
        input.value = '';
      },
    });
  }

  removeWarehousePhoto(): void {
    const card = this.item();

    if (!card || !confirm('Удалить складское фото?')) {
      return;
    }

    this.admin.deleteWarehousePhoto(card.id).subscribe({
      next: () => {
        this.patchItem({ photoUrl: null });
        this.patchStorefront({ warehousePhotoUrl: null });
      },
      error: (err: unknown) => this.error.set(this.message(err)),
    });
  }

  onPhotosSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    const card = this.item();

    if (!card || files.length === 0) {
      return;
    }

    this.uploadingPhotos.set(true);

    this.admin.uploadStorefrontPhotos(card.id, files).subscribe({
      next: (photos) => {
        this.patchStorefront({ photos });
        this.uploadingPhotos.set(false);
        this.notice.set('Фото загружены.');
        input.value = '';
      },
      error: (err: unknown) => {
        this.uploadingPhotos.set(false);
        this.error.set(this.message(err));
        input.value = '';
      },
    });
  }

  makeMain(photo: IStorefrontPhoto): void {
    const card = this.item();

    if (!card) {
      return;
    }

    this.admin.patchStorefrontPhoto(photo.id, { isMain: true }).subscribe({
      next: () => {
        this.patchStorefront({
          photos: (this.storefront()?.photos ?? []).map((row) => ({
            ...row,
            isMain: row.id === photo.id,
          })),
        });
      },
      error: (err: unknown) => this.error.set(this.message(err)),
    });
  }

  movePhoto(photo: IStorefrontPhoto, direction: -1 | 1): void {
    const card = this.item();
    const storefront = this.storefront();

    if (!card || !storefront) {
      return;
    }

    const sorted = [...storefront.photos].sort((a, b) => a.order - b.order);
    const index = sorted.findIndex((row) => row.id === photo.id);
    const target = index + direction;

    if (index < 0 || target < 0 || target >= sorted.length) {
      return;
    }

    [sorted[index], sorted[target]] = [sorted[target], sorted[index]];

    const reordered = sorted.map((row, order) => ({ ...row, order }));
    const mainId = reordered.find((row) => row.isMain)?.id ?? null;

    this.admin
      .reorderStorefrontPhotos(
        card.id,
        reordered.map((row) => ({ id: row.id, order: row.order })),
        mainId,
      )
      .subscribe({
        next: () => this.patchStorefront({ photos: reordered }),
        error: (err: unknown) => this.error.set(this.message(err)),
      });
  }

  onPhotoAlt(photo: IStorefrontPhoto, event: Event): void {
    const alt = value(event);

    this.patchStorefront({
      photos: (this.storefront()?.photos ?? []).map((row) =>
        row.id === photo.id ? { ...row, alt } : row,
      ),
    });

    this.admin.patchStorefrontPhoto(photo.id, { alt }).subscribe({
      error: (err: unknown) => this.error.set(this.message(err)),
    });
  }

  deletePhoto(photo: IStorefrontPhoto): void {
    const card = this.item();

    if (!card || !confirm('Удалить фото?')) {
      return;
    }

    this.admin.deleteStorefrontPhoto(photo.id).subscribe({
      next: () => this.refresh(),
      error: (err: unknown) => this.error.set(this.message(err)),
    });
  }

  addAttribute(): void {
    this.patchStorefront({
      attributes: [
        ...(this.storefront()?.attributes ?? []),
        { name: '', value: '', order: this.storefront()?.attributes.length ?? 0 },
      ],
    });
  }

  removeAttribute(index: number): void {
    this.patchStorefront({
      attributes: (this.storefront()?.attributes ?? []).filter(
        (_, rowIndex) => rowIndex !== index,
      ),
    });
  }

  onAttributeName(index: number, event: Event): void {
    const name = value(event);

    this.patchStorefront({
      attributes: (this.storefront()?.attributes ?? []).map((row, rowIndex) =>
        rowIndex === index ? { ...row, name } : row,
      ),
    });
  }

  onAttributeValue(index: number, event: Event): void {
    const attributeValue = value(event);

    this.patchStorefront({
      attributes: (this.storefront()?.attributes ?? []).map((row, rowIndex) =>
        rowIndex === index ? { ...row, value: attributeValue } : row,
      ),
    });
  }

  private load(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    const selected = this.admin.selectedItem();
    const id = idParam ? Number(idParam) : selected?.id;

    if (!id) {
      this.loading.set(false);
      this.error.set('Выберите товар в списке номенклатуры.');
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      card: this.admin.getCard(id),
      storefront: this.admin.getStorefront(id).pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ card, storefront }) => {
        this.item.set(card);
        this.storefront.set(storefront);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(this.message(err));
      },
    });
  }

  private refresh(): void {
    const card = this.item();

    if (!card) {
      return;
    }

    this.admin.getCard(card.id).subscribe((fresh) => this.item.set(fresh));
    this.admin.getStorefront(card.id).subscribe({
      next: (fresh) => this.storefront.set(fresh),
      error: () => undefined,
    });
  }

  private patchItem(patch: Partial<INomenclatureCard>): void {
    this.item.update((card) => (card ? { ...card, ...patch } : card));
  }

  private patchStorefront(patch: Partial<IStorefrontProduct>): void {
    this.storefront.update((storefront) =>
      storefront ? { ...storefront, ...patch } : storefront,
    );
  }

  private toCardRequest(card: INomenclatureCard): IUpdateNomenclatureCard {
    return {
      article: card.article.trim() || null,
      name: card.name.trim(),
      shortName: card.shortName.trim() || null,
      groupId: card.groupId,
      typeId: card.typeId,
      kindId: card.kindId,
      unitId: card.unitId,
      purchasePrice: card.purchasePrice,
      salePrice: card.salePrice,
      wholesalePrice: card.wholesalePrice,
      minStock: card.minStock,
      maxStock: card.maxStock,
      shelfLifeDays: card.shelfLifeDays,
      country: card.country.trim() || null,
      description: card.description.trim() || null,
      active: card.active,
      showInShop: card.showInShop,
      characteristics: card.characteristics
        .filter((row) => row.value.trim().length > 0)
        .map((row) => ({
          characteristicId: row.characteristicId,
          value: row.value.trim(),
        })),
    };
  }

  private toStorefrontRequest(
    storefront: IStorefrontProduct,
  ): IUpdateStorefront {
    return {
      published: storefront.published,
      webTitle: storefront.webTitle?.trim() || null,
      slug: storefront.slug?.trim() || null,
      shortDescription: storefront.shortDescription?.trim() || null,
      fullDescription: storefront.fullDescription?.trim() || null,
      metaTitle: storefront.metaTitle?.trim() || null,
      metaDescription: storefront.metaDescription?.trim() || null,
      markup: storefront.markup,
      order: storefront.order,
      categoryId: storefront.categoryId,
      attributes: storefront.attributes
        .map((row, index) => ({
          name: row.name.trim(),
          value: row.value.trim(),
          order: index,
        }))
        .filter((row) => row.name.length > 0 && row.value.length > 0),
    };
  }

  private message(err: unknown): string {
    const anyErr = err as {
      error?: { error?: string } | string;
      status?: number;
    };

    if (typeof anyErr?.error === 'string') {
      return anyErr.error;
    }

    if (anyErr?.error && typeof anyErr.error === 'object' && anyErr.error.error) {
      return anyErr.error.error;
    }

    return `Ошибка запроса${anyErr?.status ? ` (${anyErr.status})` : ''}.`;
  }
}

function value(event: Event): string {
  return (event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value;
}

function numberOrNull(event: Event): number | null {
  const raw = (event.target as HTMLInputElement).value;

  if (raw === '') {
    return null;
  }

  const parsed = Number(raw);

  return Number.isFinite(parsed) ? parsed : null;
}
