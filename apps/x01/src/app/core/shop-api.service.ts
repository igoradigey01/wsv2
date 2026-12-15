import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';

import { EnvironmentService } from '@wsv2/app-config';

import type {
  CartValidationItem,
  ShopAttribute,
  ShopCategory,
  ShopCategoryPage,
  ShopPhoto,
  ShopProduct,
  ShopProductListItem,
  ShopWebCategory,
} from './models';

interface RawGroup {
  id: number;
  название: string;
  родительId?: number | null;
  дети?: RawGroup[];
}

interface RawCatalog {
  группы?: RawGroup[];
}

interface RawWebCategory {
  id: number;
  родительId?: number | null;
  название: string;
  slug: string;
  обложкаУрл?: string | null;
  порядок: number;
  количествоТоваров: number;
  дети?: RawWebCategory[];
}

interface RawCategoryTree {
  категории?: RawWebCategory[];
}

interface RawCategoryBreadcrumb {
  id: number;
  название: string;
  slug: string;
}

interface RawCategoryPage {
  категория: RawWebCategory;
  хлебныеКрошки?: RawCategoryBreadcrumb[];
}

interface RawListItem {
  id: number;
  slug?: string | null;
  название: string;
  краткоеОписание?: string | null;
  цена?: number | null;
  группаId?: number | null;
  группа?: string | null;
  едИзм?: string | null;
  естьФото: boolean;
  фотоУрл?: string | null;
}

interface RawProduct extends RawListItem {
  полноеОписание?: string | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  категорияId?: number | null;
  категория?: string | null;
  категорияSlug?: string | null;
  вНаличии: boolean;
  остаток: number;
  фотографии?: RawPhoto[];
  атрибуты?: RawAttribute[];
}

interface RawPhoto {
  id?: number | null;
  url: string;
  alt?: string | null;
  этоГлавное: boolean;
  порядок: number;
}

interface RawAttribute {
  название: string;
  значение: string;
  порядок: number;
}

interface RawCartItem {
  productId: number;
  название?: string | null;
  slug?: string | null;
  цена?: number | null;
  фотоУрл?: string | null;
  вНаличии: boolean;
  остаток?: number | null;
}

interface RawCartResponse {
  items?: RawCartItem[];
}

@Injectable({ providedIn: 'root' })
export class ShopApiService {
  constructor(
    private readonly http: HttpClient,
    private readonly environment: EnvironmentService,
  ) {}

  get shopUrl(): string {
    return (this.environment.shopUri ?? 'http://localhost:5250/').replace(/\/+$/, '');
  }

  getCategories(): Observable<ShopCategory[]> {
    return this.http.get<RawCatalog>(this.url('categories')).pipe(
      map((data) => (data.группы ?? []).map((group) => this.mapCategory(group))),
      catchError(() => of([])),
    );
  }

  /** Публичное дерево витринных категорий (только видимые). */
  getWebCategories(): Observable<ShopWebCategory[]> {
    return this.http.get<RawCategoryTree>(this.url('categories')).pipe(
      map((data) =>
        (data.категории ?? []).map((category) => this.mapWebCategory(category)),
      ),
      catchError(() => of([])),
    );
  }

  /** Категория по slug или числовому id: узел, дети и крошки. */
  getWebCategory(value: string): Observable<ShopCategoryPage | null> {
    const key = value.trim();

    if (!key) {
      return of(null);
    }

    return this.http
      .get<RawCategoryPage>(this.url(`categories/${encodeURIComponent(key)}`))
      .pipe(
        map((raw) => ({
          category: this.mapWebCategory(raw.категория),
          breadcrumbs: (raw.хлебныеКрошки ?? []).map((crumb) => ({
            id: crumb.id,
            name: crumb.название,
            slug: crumb.slug,
          })),
        })),
        catchError(() => of(null)),
      );
  }

  /** Опубликованные товары категории и её подкатегорий. */
  getProductsByCategory(
    value: string,
    limit = 200,
    offset = 0,
  ): Observable<ShopProductListItem[]> {
    const key = value.trim();
    const id = Number(key);

    let params = new HttpParams()
      .set('limit', String(limit))
      .set('offset', String(offset));

    if (Number.isInteger(id) && id > 0) {
      params = params.set('categoryId', String(id));
    } else {
      params = params.set('categorySlug', key);
    }

    return this.http
      .get<RawListItem[]>(this.url('products'), { params })
      .pipe(
        map((items) => (items ?? []).map((item) => this.mapListItem(item))),
        catchError(() => of([])),
      );
  }

  getProducts(
    groupId?: number | null,
    q?: string | null,
    limit = 50,
    offset = 0,
  ): Observable<ShopProductListItem[]> {
    let params = new HttpParams()
      .set('limit', String(limit))
      .set('offset', String(offset));

    if (groupId != null) {
      params = params.set('groupId', String(groupId));
    }

    if (q?.trim()) {
      params = params.set('q', q.trim());
    }

    return this.http
      .get<RawListItem[]>(this.url('products'), { params })
      .pipe(
        map((items) => (items ?? []).map((item) => this.mapListItem(item))),
        catchError(() => of([])),
      );
  }

  getProductBySlug(slug: string): Observable<ShopProduct | null> {
    return this.http
      .get<RawProduct>(this.url(`products/by-slug/${encodeURIComponent(slug)}`))
      .pipe(
        map((item) => this.mapProduct(item)),
        catchError(() => of(null)),
      );
  }

  getProductById(id: number): Observable<ShopProduct | null> {
    return this.http.get<RawProduct>(this.url(`products/${id}`)).pipe(
      map((item) => this.mapProduct(item)),
      catchError(() => of(null)),
    );
  }

  /** slug или числовой id — удобно для старых ссылок. */
  getProduct(value: string): Observable<ShopProduct | null> {
    const id = Number(value);

    return Number.isInteger(id) && id > 0
      ? this.getProductById(id)
      : this.getProductBySlug(value);
  }

  validateCart(
    lines: ReadonlyArray<{ productId: number; quantity: number }>,
  ): Observable<CartValidationItem[] | null> {
    if (lines.length === 0) {
      return of([]);
    }

    return this.http
      .post<RawCartResponse>(this.url('cart/validate'), {
        items: lines.map((line) => ({
          productId: line.productId,
          quantity: line.quantity,
        })),
      })
      .pipe(
        map((response) =>
          (response.items ?? []).map((item) => this.mapCartItem(item)),
        ),
        catchError(() => of(null)),
      );
  }

  absolutePhotoUrl(path?: string | null): string | undefined {
    if (!path) {
      return undefined;
    }

    if (/^https?:\/\//i.test(path)) {
      return path;
    }

    return `${this.shopUrl}${path.startsWith('/') ? '' : '/'}${path}`;
  }

  private url(path: string): string {
    return `${this.shopUrl}/api/shop/${path}`;
  }

  private mapCategory(raw: RawGroup): ShopCategory {
    return {
      id: raw.id,
      name: raw.название,
      parentId: raw.родительId ?? null,
      children: (raw.дети ?? []).map((child) => this.mapCategory(child)),
    };
  }

  private mapWebCategory(raw: RawWebCategory): ShopWebCategory {
    return {
      id: raw.id,
      parentId: raw.родительId ?? null,
      name: raw.название,
      slug: raw.slug,
      coverUrl: this.absolutePhotoUrl(raw.обложкаУрл) ?? null,
      productCount: raw.количествоТоваров ?? 0,
      children: (raw.дети ?? []).map((child) => this.mapWebCategory(child)),
    };
  }

  private mapListItem(raw: RawListItem): ShopProductListItem {
    return {
      id: raw.id,
      slug: raw.slug ?? null,
      title: raw.название,
      shortDescription: raw.краткоеОписание ?? null,
      price: raw.цена ?? null,
      groupId: raw.группаId ?? null,
      group: raw.группа ?? null,
      unit: raw.едИзм ?? null,
      hasPhoto: raw.естьФото,
      photoUrl: this.absolutePhotoUrl(raw.фотоУрл) ?? null,
    };
  }

  private mapProduct(raw: RawProduct): ShopProduct {
    return {
      id: raw.id,
      slug: raw.slug ?? null,
      title: raw.название,
      shortDescription: raw.краткоеОписание ?? null,
      fullDescription: raw.полноеОписание ?? null,
      metaTitle: raw.metaTitle ?? null,
      metaDescription: raw.metaDescription ?? null,
      price: raw.цена ?? null,
      groupId: raw.группаId ?? null,
      group: raw.группа ?? null,
      categoryId: raw.категорияId ?? null,
      category: raw.категория ?? null,
      categorySlug: raw.категорияSlug ?? null,
      unit: raw.едИзм ?? null,
      inStock: raw.вНаличии,
      stock: raw.остаток,
      photos: (raw.фотографии ?? []).map((photo) => this.mapPhoto(photo)),
      attributes: (raw.атрибуты ?? []).map((attribute) => this.mapAttribute(attribute)),
    };
  }

  private mapPhoto(raw: RawPhoto): ShopPhoto {
    return {
      id: raw.id ?? null,
      url: this.absolutePhotoUrl(raw.url) ?? raw.url,
      alt: raw.alt ?? null,
      isMain: raw.этоГлавное,
      sortOrder: raw.порядок,
    };
  }

  private mapAttribute(raw: RawAttribute): ShopAttribute {
    return {
      name: raw.название,
      value: raw.значение,
      sortOrder: raw.порядок,
    };
  }

  private mapCartItem(raw: RawCartItem): CartValidationItem {
    return {
      productId: raw.productId,
      title: raw.название ?? null,
      slug: raw.slug ?? null,
      price: raw.цена ?? null,
      photoUrl: this.absolutePhotoUrl(raw.фотоУрл) ?? null,
      available: raw.вНаличии,
      stock: raw.остаток ?? null,
    };
  }
}
