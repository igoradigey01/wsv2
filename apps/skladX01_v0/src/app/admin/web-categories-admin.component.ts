import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';

import { NomenclatureAdminService } from '../nomenclature/nomenclature-admin.service';
import type { IReference } from '../nomenclature/nomenclature-admin.service';
import { WebCategoriesService } from '../storefront/web-categories.service';
import type { IWebCategory, IWebCategoryInput } from '../storefront/web-categories.service';

/**
 * Админка витринного дерева категорий: плоский список в порядке дерева,
 * форма создания/редактирования, видимость, сортировка и обложки.
 */
@Component({
  selector: 'app-web-categories-admin',
  templateUrl: './web-categories-admin.component.html',
  styleUrl: './web-categories-admin.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WebCategoriesAdminComponent implements OnInit {
  private readonly service = inject(WebCategoriesService);
  private readonly references = inject(NomenclatureAdminService);

  readonly rows = signal<IWebCategory[]>([]);
  readonly groups = signal<IReference[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);

  readonly editingId = signal<number | null>(null);
  readonly formParentId = signal<number | null>(null);
  readonly formName = signal('');
  readonly formSlug = signal('');
  readonly formGroupId = signal<number | null>(null);
  readonly formVisible = signal(true);
  readonly formMetaTitle = signal('');
  readonly formMetaDescription = signal('');
  readonly formCoverUrl = signal<string | null>(null);
  readonly pendingCover = signal<File | null>(null);

  readonly formOpen = signal(false);
  readonly formTitle = computed(() => {
    if (this.editingId() === null) {
      return this.formParentId() === null
        ? 'Новая корневая категория'
        : 'Новая подкатегория';
    }

    return 'Редактирование категории';
  });

  readonly parentOptions = computed(() => {
    const editing = this.editingId();
    const excluded = new Set<number>();

    if (editing !== null) {
      excluded.add(editing);

      for (const row of this.rows()) {
        if (row.parentId !== null && excluded.has(row.parentId)) {
          excluded.add(row.id);
        }
      }
    }

    return this.rows().filter((row) => !excluded.has(row.id));
  });

  ngOnInit(): void {
    this.load();

    this.references.references().subscribe({
      next: (refs) => this.groups.set(refs.groups),
      error: () => this.groups.set([]),
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.service.list().subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(this.message(err));
        this.loading.set(false);
      },
    });
  }

  openCreate(parentId: number | null): void {
    this.resetForm();
    this.formParentId.set(parentId);
    this.formOpen.set(true);
  }

  openEdit(row: IWebCategory): void {
    this.editingId.set(row.id);
    this.formParentId.set(row.parentId);
    this.formName.set(row.name);
    this.formSlug.set(row.slug);
    this.formGroupId.set(row.stockGroupId);
    this.formVisible.set(row.isVisible);
    this.formMetaTitle.set(row.metaTitle ?? '');
    this.formMetaDescription.set(row.metaDescription ?? '');
    this.formCoverUrl.set(row.coverUrl);
    this.pendingCover.set(null);
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.resetForm();
  }

  cancel(): void {
    this.closeForm();
  }

  onName(event: Event): void {
    this.formName.set(text(event));
  }

  onSlug(event: Event): void {
    this.formSlug.set(text(event));
  }

  onParent(event: Event): void {
    const raw = text(event);
    this.formParentId.set(raw === '' ? null : Number(raw));
  }

  onGroup(event: Event): void {
    const raw = text(event);
    this.formGroupId.set(raw === '' ? null : Number(raw));
  }

  onVisible(event: Event): void {
    this.formVisible.set((event.target as HTMLInputElement).checked);
  }

  onMetaTitle(event: Event): void {
    this.formMetaTitle.set(text(event));
  }

  onMetaDescription(event: Event): void {
    this.formMetaDescription.set(text(event));
  }

  onCover(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.pendingCover.set(input.files?.[0] ?? null);
  }

  clearCover(): void {
    const id = this.editingId();

    if (id === null) {
      this.pendingCover.set(null);
      this.formCoverUrl.set(null);
      return;
    }

    this.service.deleteImage(id).subscribe({
      next: () => {
        this.formCoverUrl.set(null);
        this.load();
      },
      error: (err) => this.error.set(this.message(err)),
    });
  }

  suggestSlug(): void {
    const name = this.formName().trim();

    if (!name) {
      this.error.set('Сначала введите название.');
      return;
    }

    this.service.suggestSlug(name, this.editingId()).subscribe({
      next: (slug) => this.formSlug.set(slug),
      error: (err) => this.error.set(this.message(err)),
    });
  }

  save(): void {
    const name = this.formName().trim();

    if (!name) {
      this.error.set('Название категории обязательно.');
      return;
    }

    const input: IWebCategoryInput = {
      name,
      slug: this.formSlug().trim() || null,
      parentId: this.formParentId(),
      stockGroupId: this.formGroupId(),
      isVisible: this.formVisible(),
      metaTitle: this.formMetaTitle().trim() || null,
      metaDescription: this.formMetaDescription().trim() || null,
    };

    const id = this.editingId();
    const request = id === null
      ? this.service.create(input)
      : this.service.update(id, input);

    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);

    request.subscribe({
      next: (saved) => {
        const cover = this.pendingCover();

        if (!cover) {
          this.afterSave(id === null ? 'Категория создана.' : 'Изменения сохранены.');
          return;
        }

        this.service.uploadImage(saved.id, cover).subscribe({
          next: () => this.afterSave('Категория сохранена, обложка загружена.'),
          error: (err) => {
            this.saving.set(false);
            this.error.set(this.message(err));
          },
        });
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(this.message(err));
      },
    });
  }

  toggleVisibility(row: IWebCategory): void {
    this.service.setVisibility(row.id, !row.isVisible).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(this.message(err)),
    });
  }

  move(row: IWebCategory, direction: 'up' | 'down'): void {
    this.service.move(row.id, direction).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(this.message(err)),
    });
  }

  remove(row: IWebCategory): void {
    const warning =
      `Удалить категорию «${row.name}»?\n\n` +
      'Удаление возможно только без дочерних категорий и товаров.';

    if (!confirm(warning)) {
      return;
    }

    this.service.remove(row.id).subscribe({
      next: () => {
        this.notice.set('Категория удалена.');
        this.load();
      },
      error: (err) => this.error.set(this.message(err)),
    });
  }

  private afterSave(message: string): void {
    this.saving.set(false);
    this.notice.set(message);
    this.closeForm();
    this.load();
  }

  private resetForm(): void {
    this.editingId.set(null);
    this.formParentId.set(null);
    this.formName.set('');
    this.formSlug.set('');
    this.formGroupId.set(null);
    this.formVisible.set(true);
    this.formMetaTitle.set('');
    this.formMetaDescription.set('');
    this.formCoverUrl.set(null);
    this.pendingCover.set(null);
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

function text(event: Event): string {
  return (event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement)
    .value;
}
