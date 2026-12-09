import {
  DestroyRef,
  Injectable,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';

import type {
  CartValidationItem,
  ShopProduct,
  ShopProductListItem,
} from './models';

export interface CartLine {
  productId: number;
  slug?: string | null;
  title: string;
  price: number;
  qty: number;
  photoUrl?: string | null;
  unit?: string | null;
  available: boolean;
}

const STORAGE_KEY = 'x01.cart.v1';
const MAX_QTY = 99;

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly _lines = signal<CartLine[]>(readCart());
  private readonly destroyRef = inject(DestroyRef);

  readonly lines = this._lines.asReadonly();
  readonly count = computed(() =>
    this._lines().reduce((total, line) => total + line.qty, 0),
  );
  readonly total = computed(() =>
    this._lines().reduce((sum, line) => sum + line.price * line.qty, 0),
  );
  readonly isEmpty = computed(() => this._lines().length === 0);
  readonly hasUnavailable = computed(() =>
    this._lines().some((line) => !line.available),
  );

  constructor() {
    effect(() => persistCart(this._lines()));

    if (typeof window === 'undefined') {
      return;
    }

    const onStorage = (event: StorageEvent): void => {
      if (event.key === STORAGE_KEY) {
        this._lines.set(readCart());
      }
    };

    window.addEventListener('storage', onStorage);
    this.destroyRef.onDestroy(() => window.removeEventListener('storage', onStorage));
  }

  add(product: ShopProduct, qty = 1): void {
    const quantity = clampQty(qty);

    this._lines.update((lines) => {
      const index = lines.findIndex((line) => line.productId === product.id);

      if (index === -1) {
        return [
          ...lines,
          {
            productId: product.id,
            slug: product.slug,
            title: product.title,
            price: product.price ?? 0,
            qty: quantity,
            photoUrl: product.photos.find((photo) => photo.isMain)?.url
              ?? product.photos[0]?.url
              ?? null,
            unit: product.unit,
            available: product.inStock,
          },
        ];
      }

      return lines.map((line, lineIndex) =>
        lineIndex === index
          ? { ...line, qty: clampQty(line.qty + quantity) }
          : line,
      );
    });
  }

  /** Добавить позицию из сетки каталога (без полной карточки). */
  addFromList(item: ShopProductListItem, qty = 1): void {
    this.add(
      {
        id: item.id,
        slug: item.slug,
        title: item.title,
        shortDescription: item.shortDescription,
        fullDescription: null,
        metaTitle: null,
        metaDescription: null,
        price: item.price,
        groupId: item.groupId,
        group: item.group,
        unit: item.unit,
        inStock: true,
        stock: 0,
        photos: item.photoUrl
          ? [{ id: null, url: item.photoUrl, alt: item.title, isMain: true, sortOrder: 0 }]
          : [],
        attributes: [],
      },
      qty,
    );
  }

  setQty(productId: number, qty: number): void {
    if (qty <= 0) {
      this.remove(productId);
      return;
    }

    const quantity = clampQty(qty);

    this._lines.update((lines) =>
      lines.map((line) =>
        line.productId === productId ? { ...line, qty: quantity } : line,
      ),
    );
  }

  increment(productId: number): void {
    const line = this._lines().find((item) => item.productId === productId);

    if (line) {
      this.setQty(productId, line.qty + 1);
    }
  }

  decrement(productId: number): void {
    const line = this._lines().find((item) => item.productId === productId);

    if (line) {
      this.setQty(productId, line.qty - 1);
    }
  }

  remove(productId: number): void {
    this._lines.update((lines) =>
      lines.filter((line) => line.productId !== productId),
    );
  }

  clear(): void {
    this._lines.set([]);
  }

  /** Заменить состояние (например, после слияния с сервером). */
  replace(lines: ReadonlyArray<CartLine>): void {
    this._lines.set(lines.map((line) => ({ ...line })));
  }

  /** Обновить цены, названия, фото и доступность по ответу ShopApi. */
  applyValidation(items: ReadonlyArray<CartValidationItem>): void {
    const byId = new Map(items.map((item) => [item.productId, item]));

    this._lines.update((lines) =>
      lines.map((line) => {
        const fresh = byId.get(line.productId);

        if (!fresh) {
          return { ...line, available: false };
        }

        return {
          ...line,
          title: fresh.title?.trim() || line.title,
          slug: fresh.slug ?? line.slug,
          price: fresh.price ?? line.price,
          photoUrl: fresh.photoUrl ?? line.photoUrl,
          available: fresh.available,
        };
      }),
    );
  }

  toValidationRequest(): Array<{ productId: number; quantity: number }> {
    return this._lines().map((line) => ({
      productId: line.productId,
      quantity: line.qty,
    }));
  }
}

function clampQty(value: number): number {
  if (!Number.isFinite(value)) {
    return 1;
  }

  return Math.min(MAX_QTY, Math.max(1, Math.trunc(value)));
}

function readCart(): CartLine[] {
  if (typeof localStorage === 'undefined') {
    return [];
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return [];
    }

    const byId = new Map<number, CartLine>();

    for (const item of parsed) {
      if (!isRecord(item)) {
        continue;
      }

      const productId = Number(item['productId']);
      const qty = Number(item['qty']);
      const price = Number(item['price']);

      if (!Number.isInteger(productId) || productId <= 0 || !Number.isFinite(qty)) {
        continue;
      }

      byId.set(productId, {
        productId,
        slug: typeof item['slug'] === 'string' ? item['slug'] : null,
        title: typeof item['title'] === 'string' && item['title'].trim()
          ? item['title']
          : `Товар #${productId}`,
        price: Number.isFinite(price) ? Math.max(0, price) : 0,
        qty: clampQty(qty),
        photoUrl: typeof item['photoUrl'] === 'string' ? item['photoUrl'] : null,
        unit: typeof item['unit'] === 'string' ? item['unit'] : null,
        available: item['available'] !== false,
      });
    }

    return [...byId.values()];
  } catch {
    return [];
  }
}

function persistCart(lines: ReadonlyArray<CartLine>): void {
  if (typeof localStorage === 'undefined') {
    return;
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // Приватный режим или переполнение — корзина продолжает жить в памяти.
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
