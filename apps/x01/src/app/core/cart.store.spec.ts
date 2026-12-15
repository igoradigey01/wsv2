import { TestBed } from '@angular/core/testing';

import { CartStore } from './cart.store';
import type { ShopProductListItem } from './models';

describe('CartStore', () => {
  const storageKey = 'x01.cart.v1';

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
  });

  it('adds a product and merges repeated adds', () => {
    const store = TestBed.inject(CartStore);

    store.addFromList(item(1), 2);
    store.addFromList(item(1), 3);

    expect(store.count()).toBe(5);
    expect(store.lines()).toHaveLength(1);
    expect(store.total()).toBe(500);
  });

  it('persists the cart and restores it from localStorage', () => {
    const store = TestBed.inject(CartStore);

    store.addFromList(item(1), 2);
    TestBed.flushEffects();

    expect(localStorage.getItem(storageKey)).toContain('"productId":1');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});

    const restored = TestBed.inject(CartStore);

    expect(restored.count()).toBe(2);
    expect(restored.lines()[0].title).toBe('Товар 1');
  });

  it('clamps quantity and removes a line at zero', () => {
    const store = TestBed.inject(CartStore);

    store.addFromList(item(1));
    store.setQty(1, 1000);
    expect(store.lines()[0].qty).toBe(99);

    store.setQty(1, 0);
    expect(store.isEmpty()).toBe(true);
  });

  it('ignores broken storage', () => {
    localStorage.setItem(storageKey, '{not-json');

    const store = TestBed.inject(CartStore);

    expect(store.isEmpty()).toBe(true);
  });

  it('applies validation and marks missing products unavailable', () => {
    const store = TestBed.inject(CartStore);

    store.addFromList(item(1));
    store.addFromList(item(2));

    store.applyValidation([
      {
        productId: 1,
        title: 'Обновлённый товар',
        slug: 'updated',
        price: 999,
        photoUrl: 'https://example.com/photo.jpg',
        available: false,
        stock: 0,
      },
    ]);

    const updated = store.lines().find((line) => line.productId === 1);
    const missing = store.lines().find((line) => line.productId === 2);

    expect(updated?.title).toBe('Обновлённый товар');
    expect(updated?.price).toBe(999);
    expect(updated?.available).toBe(false);
    expect(missing?.available).toBe(false);
    expect(store.hasUnavailable()).toBe(true);
  });
});

function item(id: number): ShopProductListItem {
  return {
    id,
    slug: `product-${id}`,
    title: `Товар ${id}`,
    shortDescription: null,
    price: 100,
    groupId: 1,
    group: 'Раздел',
    unit: 'шт',
    hasPhoto: false,
    photoUrl: null,
  };
}
