import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

export interface IWebCategory {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  coverUrl: string | null;
  sortOrder: number;
  isVisible: boolean;
  stockGroupId: number | null;
  stockGroupName: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  productCount: number;
  childCount: number;
  level: number;
}

export interface IWebCategoryInput {
  name: string;
  slug: string | null;
  parentId: number | null;
  stockGroupId: number | null;
  isVisible: boolean;
  metaTitle: string | null;
  metaDescription: string | null;
}

interface IRawWebCategory {
  id: number;
  родительId?: number | null;
  название: string;
  slug: string;
  обложкаУрл?: string | null;
  порядок: number;
  показывать: boolean;
  складскаяГруппаId?: number | null;
  складскаяГруппа?: string | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  количествоТоваров: number;
  количествоДетей: number;
  уровень: number;
}

function mapCategory(raw: IRawWebCategory): IWebCategory {
  return {
    id: raw.id,
    parentId: raw.родительId ?? null,
    name: raw.название,
    slug: raw.slug,
    coverUrl: raw.обложкаУрл ?? null,
    sortOrder: raw.порядок,
    isVisible: raw.показывать,
    stockGroupId: raw.складскаяГруппаId ?? null,
    stockGroupName: raw.складскаяГруппа ?? null,
    metaTitle: raw.metaTitle ?? null,
    metaDescription: raw.metaDescription ?? null,
    productCount: raw.количествоТоваров,
    childCount: raw.количествоДетей,
    level: raw.уровень,
  };
}

@Injectable({ providedIn: 'root' })
export class WebCategoriesService {
  private readonly http = inject(HttpClient);

  list(): Observable<IWebCategory[]> {
    return this.http
      .get<IRawWebCategory[]>('/api/storefront/categories')
      .pipe(map((rows) => (rows ?? []).map(mapCategory)));
  }

  get(id: number): Observable<IWebCategory> {
    return this.http
      .get<IRawWebCategory>(`/api/storefront/categories/${id}`)
      .pipe(map(mapCategory));
  }

  create(input: IWebCategoryInput): Observable<IWebCategory> {
    return this.http
      .post<IRawWebCategory>('/api/storefront/categories', this.toBody(input))
      .pipe(map(mapCategory));
  }

  update(id: number, input: IWebCategoryInput): Observable<IWebCategory> {
    return this.http
      .put<IRawWebCategory>(
        `/api/storefront/categories/${id}`,
        this.toBody(input),
      )
      .pipe(map(mapCategory));
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`/api/storefront/categories/${id}`);
  }

  setVisibility(id: number, isVisible: boolean): Observable<void> {
    return this.http.patch<void>(`/api/storefront/categories/${id}/visibility`, {
      показывать: isVisible,
    });
  }

  move(id: number, direction: 'up' | 'down'): Observable<void> {
    return this.http.patch<void>(`/api/storefront/categories/${id}/move`, {
      направление: direction === 'up' ? 'вверх' : 'вниз',
    });
  }

  uploadImage(id: number, file: File): Observable<{ url: string }> {
    const formData = new FormData();
    formData.append('file', file);

    return this.http.post<{ url: string }>(
      `/api/storefront/categories/${id}/image`,
      formData,
    );
  }

  deleteImage(id: number): Observable<void> {
    return this.http.delete<void>(`/api/storefront/categories/${id}/image`);
  }

  suggestSlug(title: string, excludeId?: number | null): Observable<string> {
    const params: Record<string, string> = { title };

    if (excludeId != null) {
      params['excludeId'] = String(excludeId);
    }

    return this.http
      .get<{ slug: string }>('/api/storefront/categories/slug-suggestion', {
        params,
      })
      .pipe(map((response) => response.slug));
  }

  private toBody(input: IWebCategoryInput) {
    return {
      название: input.name,
      slug: input.slug,
      родительId: input.parentId,
      складскаяГруппаId: input.stockGroupId,
      показывать: input.isVisible,
      metaTitle: input.metaTitle,
      metaDescription: input.metaDescription,
    };
  }
}
