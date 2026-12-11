import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { map } from 'rxjs/operators';
import type { Observable } from 'rxjs';

export interface IReference {
  id: number;
  name: string;
}

export interface IType {
  id: number;
  name: string;
  description: string;
}

export interface IReferences {
  groups: IReference[];
  kinds: IReference[];
  types: IType[];
  units: IReference[];
}

export interface IAdminItem {
  id: number;
  code: string;
  article: string;
  name: string;
  typeId: number;
  type: string;
  groupId: number | null;
  group: string;
  kindId: number | null;
  kind: string;
  unitId: number | null;
  unit: string;
  purchasePrice: number | null;
  salePrice: number | null;
  showInShop: boolean;
  published: boolean;
  slug: string | null;
  hasPhoto: boolean;
  hasShortDescription: boolean;
  createdAt: string;
}

export type StorefrontStatus =
  | 'published'
  | 'draft'
  | 'no-photo'
  | 'incomplete';

export interface ICharacteristicValue {
  id?: number | null;
  characteristicId: number;
  name?: string | null;
  value: string;
}

export interface INomenclatureCard {
  id: number;
  code: string;
  article: string;
  name: string;
  shortName: string;
  groupId: number | null;
  group: string;
  typeId: number;
  type: string;
  kindId: number | null;
  kind: string;
  unitId: number | null;
  unit: string;
  purchasePrice: number | null;
  salePrice: number | null;
  wholesalePrice: number | null;
  minStock: number | null;
  maxStock: number | null;
  shelfLifeDays: number | null;
  country: string;
  description: string;
  active: boolean;
  showInShop: boolean;
  photoUrl: string | null;
  characteristics: ICharacteristicValue[];
  createdAt: string;
  updatedAt: string | null;
}

export interface IUpdateNomenclatureCard {
  article: string | null;
  name: string;
  shortName: string | null;
  groupId: number | null;
  typeId: number;
  kindId: number | null;
  unitId: number | null;
  purchasePrice: number | null;
  salePrice: number | null;
  wholesalePrice: number | null;
  minStock: number | null;
  maxStock: number | null;
  shelfLifeDays: number | null;
  country: string | null;
  description: string | null;
  active: boolean;
  showInShop: boolean;
  characteristics: Array<{ characteristicId: number; value: string }>;
}

export interface IStorefrontAttribute {
  id?: number | null;
  name: string;
  code?: string | null;
  value: string;
  order: number;
}

export interface IStorefrontPhoto {
  id: number;
  url: string;
  originalName: string | null;
  alt: string | null;
  isMain: boolean;
  order: number;
}

export interface IStorefrontProduct {
  nomenclatureId: number;
  published: boolean;
  webTitle: string | null;
  slug: string | null;
  shortDescription: string | null;
  fullDescription: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  markup: number | null;
  order: number;

  /** Явная привязка к категории сайта; null — по складской группе. */
  categoryId: number | null;

  /** Категория, в которую товар попадает по складской группе. */
  autoCategoryId: number | null;
  autoCategoryName: string | null;

  /** Итоговая категория на сайте (явная или по группе). */
  effectiveCategoryName: string | null;

  warehousePhotoUrl: string | null;
  photos: IStorefrontPhoto[];
  attributes: IStorefrontAttribute[];
}

export interface IUpdateStorefront {
  published: boolean;
  webTitle: string | null;
  slug: string | null;
  shortDescription: string | null;
  fullDescription: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  markup: number | null;
  order: number;
  categoryId: number | null;
  attributes: Array<{ name: string; value: string; order: number }>;
}

export interface IAdminFilters {
  q?: string;
  typeId?: number | null;
  groupId?: number | null;
  kindId?: number | null;
  единицаId?: number | null;
  датаС?: string;
  датаПо?: string;
  статусВитрины?: StorefrontStatus | null;
  limit?: number;
}

export interface IUpdateNomenclature {
  name?: string;
  shortName?: string;
  article?: string;
  groupId?: number;
  typeId?: number;
  kindId?: number;
  purchasePrice?: number;
  salePrice?: number;
  активен?: boolean;
}

export type ReferenceKind = 'types' | 'groups' | 'kinds';

interface IReferenceApi {
  id: number;
  название: string;
}

interface ITypeApi {
  id: number;
  название: string;
  описание?: string | null;
}

interface IReferencesApi {
  группы: IReferenceApi[];
  виды: IReferenceApi[];
  типы: ITypeApi[];
  единицы: IReferenceApi[];
}

interface IAdminItemApi {
  id: number;
  код: string;
  артикул?: string | null;
  название: string;
  типId: number;
  тип?: string | null;
  группаId?: number | null;
  группа?: string | null;
  видId?: number | null;
  вид?: string | null;
  базоваяЕдИзмId?: number | null;
  едИзм?: string | null;
  ценаЗакупочная?: number | null;
  ценаПродажная?: number | null;
  показыватьВМагазине?: boolean;
  опубликован?: boolean;
  slug?: string | null;
  естьФото?: boolean;
  естьКраткоеОписание?: boolean;
  датаСоздания: string;
}

interface ICharacteristicValueApi {
  id?: number | null;
  характеристикаId: number;
  название?: string | null;
  значение: string;
}

interface INomenclatureCardApi {
  id: number;
  код: string;
  артикул?: string | null;
  название: string;
  краткоеНазвание?: string | null;
  группаId?: number | null;
  группа?: string | null;
  типId: number;
  тип?: string | null;
  видНоменклатурыId?: number | null;
  вид?: string | null;
  базоваяЕдИзмId?: number | null;
  едИзм?: string | null;
  ценаЗакупочная?: number | null;
  ценаПродажная?: number | null;
  ценаОптовая?: number | null;
  минимальныйОстаток?: number | null;
  максимальныйОстаток?: number | null;
  срокГодности?: number | null;
  странаПроисхождения?: string | null;
  описание?: string | null;
  активен: boolean;
  показыватьВМагазине: boolean;
  фотоУрл?: string | null;
  характеристики?: ICharacteristicValueApi[];
  датаСоздания: string;
  датаИзменения?: string | null;
}

interface IStorefrontAttributeApi {
  id?: number | null;
  название: string;
  код?: string | null;
  значение: string;
  порядок: number;
}

interface IStorefrontPhotoApi {
  id: number;
  url: string;
  оригинальноеИмя?: string | null;
  alt?: string | null;
  этоГлавное: boolean;
  порядок: number;
}

interface IStorefrontProductApi {
  номенклатураId: number;
  опубликован: boolean;
  названиеВитрины?: string | null;
  slug?: string | null;
  краткоеОписание?: string | null;
  полноеОписание?: string | null;
  metaTitle?: string | null;
  seoОписание?: string | null;
  наценка?: number | null;
  порядок: number;
  категорияСайтаId?: number | null;
  автоКатегорияId?: number | null;
  автоКатегорияНазвание?: string | null;
  эффективнаяКатегорияНазвание?: string | null;
  складскоеФотоУрл?: string | null;
  фотографии?: IStorefrontPhotoApi[];
  атрибуты?: IStorefrontAttributeApi[];
}

function mapRef(raw: IReferenceApi): IReference {
  return { id: raw.id, name: raw.название };
}

@Injectable({ providedIn: 'root' })
export class NomenclatureAdminService {
  private readonly http = inject(HttpClient);

  /** Позиция, выбранная в списке админки и открываемая в карточке товара. */
  readonly selectedItem = signal<IAdminItem | null>(null);

  selectItem(item: IAdminItem | null): void {
    this.selectedItem.set(item);
  }

  references(): Observable<IReferences> {
    return this.http.get<IReferencesApi>('/api/nomenclature/references').pipe(
      map((raw) => ({
        groups: raw.группы.map(mapRef),
        kinds: raw.виды.map(mapRef),
        types: raw.типы.map((t) => ({
          id: t.id,
          name: t.название,
          description: t.описание ?? '',
        })),
        units: raw.единицы.map(mapRef),
      })),
    );
  }

  adminSearch(filters: IAdminFilters): Observable<IAdminItem[]> {
    let params = new HttpParams();
    if (filters.q?.trim()) {
      params = params.set('q', filters.q.trim());
    }
    if (filters.typeId) {
      params = params.set('типId', filters.typeId);
    }
    if (filters.groupId) {
      params = params.set('группаId', filters.groupId);
    }
    if (filters.kindId) {
      params = params.set('видId', filters.kindId);
    }
    if (filters.единицаId) {
      params = params.set('единицаId', filters.единицаId);
    }
    if (filters.датаС) {
      params = params.set('датаС', filters.датаС);
    }
    if (filters.датаПо) {
      params = params.set('датаПо', filters.датаПо);
    }
    if (filters.статусВитрины) {
      params = params.set('статусВитрины', filters.статусВитрины);
    }
    params = params.set('limit', filters.limit ?? 200);

    return this.http
      .get<IAdminItemApi[]>('/api/nomenclature/admin', { params })
      .pipe(
        map((rows) =>
          rows.map((r) => ({
            id: r.id,
            code: r.код,
            article: r.артикул ?? '',
            name: r.название,
            typeId: r.типId,
            type: r.тип ?? '',
            groupId: r.группаId ?? null,
            group: r.группа ?? '',
            kindId: r.видId ?? null,
            kind: r.вид ?? '',
            unitId: r.базоваяЕдИзмId ?? null,
            unit: r.едИзм ?? '',
            purchasePrice: r.ценаЗакупочная ?? null,
            salePrice: r.ценаПродажная ?? null,
            showInShop: r.показыватьВМагазине ?? false,
            published: r.опубликован ?? false,
            slug: r.slug ?? null,
            hasPhoto: r.естьФото ?? false,
            hasShortDescription: r.естьКраткоеОписание ?? false,
            createdAt: r.датаСоздания,
          })),
        ),
      );
  }

  update(id: number, dto: IUpdateNomenclature): Observable<void> {
    const body = {
      название: dto.name ?? null,
      краткоеНазвание: dto.shortName ?? null,
      артикул: dto.article ?? null,
      группаId: dto.groupId ?? null,
      типId: dto.typeId ?? null,
      видНоменклатурыId: dto.kindId ?? null,
      ценаЗакупочная: dto.purchasePrice ?? null,
      ценаПродажная: dto.salePrice ?? null,
      активен: dto.активен ?? null,
    };

    return this.http.patch<void>(`/api/nomenclature/${id}`, body);
  }

  /** Мягкое удаление: позиция остаётся в БД, но скрывается из выбора. */
  deactivate(id: number): Observable<void> {
    return this.http.patch<void>(`/api/nomenclature/${id}`, { активен: false });
  }

  getCard(id: number): Observable<INomenclatureCard> {
    return this.http
      .get<INomenclatureCardApi>(`/api/nomenclature/${id}`)
      .pipe(
        map((raw) => ({
          id: raw.id,
          code: raw.код,
          article: raw.артикул ?? '',
          name: raw.название,
          shortName: raw.краткоеНазвание ?? '',
          groupId: raw.группаId ?? null,
          group: raw.группа ?? '',
          typeId: raw.типId,
          type: raw.тип ?? '',
          kindId: raw.видНоменклатурыId ?? null,
          kind: raw.вид ?? '',
          unitId: raw.базоваяЕдИзмId ?? null,
          unit: raw.едИзм ?? '',
          purchasePrice: raw.ценаЗакупочная ?? null,
          salePrice: raw.ценаПродажная ?? null,
          wholesalePrice: raw.ценаОптовая ?? null,
          minStock: raw.минимальныйОстаток ?? null,
          maxStock: raw.максимальныйОстаток ?? null,
          shelfLifeDays: raw.срокГодности ?? null,
          country: raw.странаПроисхождения ?? '',
          description: raw.описание ?? '',
          active: raw.активен,
          showInShop: raw.показыватьВМагазине,
          photoUrl: raw.фотоУрл ?? null,
          characteristics: (raw.характеристики ?? []).map((item) => ({
            id: item.id ?? null,
            characteristicId: item.характеристикаId,
            name: item.название ?? null,
            value: item.значение,
          })),
          createdAt: raw.датаСоздания,
          updatedAt: raw.датаИзменения ?? null,
        })),
      );
  }

  saveCard(id: number, dto: IUpdateNomenclatureCard): Observable<void> {
    const body = {
      артикул: dto.article,
      название: dto.name,
      краткоеНазвание: dto.shortName,
      группаId: dto.groupId,
      типId: dto.typeId,
      видНоменклатурыId: dto.kindId,
      базоваяЕдИзмId: dto.unitId,
      ценаЗакупочная: dto.purchasePrice,
      ценаПродажная: dto.salePrice,
      ценаОптовая: dto.wholesalePrice,
      минимальныйОстаток: dto.minStock,
      максимальныйОстаток: dto.maxStock,
      срокГодности: dto.shelfLifeDays,
      странаПроисхождения: dto.country,
      описание: dto.description,
      активен: dto.active,
      показыватьВМагазине: dto.showInShop,
      характеристики: dto.characteristics.map((item) => ({
        характеристикаId: item.characteristicId,
        значение: item.value,
      })),
    };

    return this.http.put<void>(`/api/nomenclature/${id}`, body);
  }

  uploadWarehousePhoto(id: number, file: File): Observable<{ url: string }> {
    const formData = new FormData();
    formData.append('file', file);

    return this.http.post<{ url: string }>(
      `/api/nomenclature/${id}/photo`,
      formData,
    );
  }

  deleteWarehousePhoto(id: number): Observable<void> {
    return this.http.delete<void>(`/api/nomenclature/${id}/photo`);
  }

  getStorefront(id: number): Observable<IStorefrontProduct> {
    return this.http
      .get<IStorefrontProductApi>(`/api/storefront/products/${id}`)
      .pipe(map((raw) => this.mapStorefront(raw)));
  }

  saveStorefront(id: number, dto: IUpdateStorefront): Observable<IStorefrontProduct> {
    const body = {
      опубликован: dto.published,
      названиеВитрины: dto.webTitle,
      slug: dto.slug,
      краткоеОписание: dto.shortDescription,
      полноеОписание: dto.fullDescription,
      metaTitle: dto.metaTitle,
      seoОписание: dto.metaDescription,
      наценка: dto.markup,
      порядок: dto.order,
      категорияСайтаId: dto.categoryId,
      атрибуты: dto.attributes.map((item) => ({
        название: item.name,
        значение: item.value,
        порядок: item.order,
      })),
    };

    return this.http
      .put<IStorefrontProductApi>(`/api/storefront/products/${id}`, body)
      .pipe(map((raw) => this.mapStorefront(raw)));
  }

  suggestSlug(title: string, excludeId?: number): Observable<string> {
    let params = new HttpParams().set('title', title);

    if (excludeId != null) {
      params = params.set('excludeId', String(excludeId));
    }

    return this.http
      .get<{ slug: string }>('/api/storefront/slug-suggestion', { params })
      .pipe(map((response) => response.slug));
  }

  uploadStorefrontPhotos(id: number, files: File[]): Observable<IStorefrontPhoto[]> {
    const formData = new FormData();

    for (const file of files) {
      formData.append('files', file);
    }

    return this.http
      .post<IStorefrontPhotoApi[]>(
        `/api/storefront/products/${id}/photos`,
        formData,
      )
      .pipe(map((rows) => rows.map((row) => this.mapPhoto(row))));
  }

  reorderStorefrontPhotos(
    id: number,
    items: Array<{ id: number; order: number }>,
    mainId: number | null,
  ): Observable<void> {
    return this.http.put<void>(`/api/storefront/products/${id}/photos/order`, {
      items: items.map((item) => ({ id: item.id, порядок: item.order })),
      главноеId: mainId,
    });
  }

  patchStorefrontPhoto(
    photoId: number,
    dto: { alt?: string | null; isMain?: boolean | null; order?: number | null },
  ): Observable<void> {
    return this.http.patch<void>(`/api/storefront/photos/${photoId}`, {
      alt: dto.alt,
      этоГлавное: dto.isMain,
      порядок: dto.order,
    });
  }

  deleteStorefrontPhoto(photoId: number): Observable<void> {
    return this.http.delete<void>(`/api/storefront/photos/${photoId}`);
  }

  private mapStorefront(raw: IStorefrontProductApi): IStorefrontProduct {
    return {
      nomenclatureId: raw.номенклатураId,
      published: raw.опубликован,
      webTitle: raw.названиеВитрины ?? null,
      slug: raw.slug ?? null,
      shortDescription: raw.краткоеОписание ?? null,
      fullDescription: raw.полноеОписание ?? null,
      metaTitle: raw.metaTitle ?? null,
      metaDescription: raw.seoОписание ?? null,
      markup: raw.наценка ?? null,
      order: raw.порядок,
      categoryId: raw.категорияСайтаId ?? null,
      autoCategoryId: raw.автоКатегорияId ?? null,
      autoCategoryName: raw.автоКатегорияНазвание ?? null,
      effectiveCategoryName: raw.эффективнаяКатегорияНазвание ?? null,
      warehousePhotoUrl: raw.складскоеФотоУрл ?? null,
      photos: (raw.фотографии ?? []).map((photo) => this.mapPhoto(photo)),
      attributes: (raw.атрибуты ?? []).map((attribute) => ({
        id: attribute.id ?? null,
        name: attribute.название,
        code: attribute.код ?? null,
        value: attribute.значение,
        order: attribute.порядок,
      })),
    };
  }

  private mapPhoto(raw: IStorefrontPhotoApi): IStorefrontPhoto {
    return {
      id: raw.id,
      url: raw.url,
      originalName: raw.оригинальноеИмя ?? null,
      alt: raw.alt ?? null,
      isMain: raw.этоГлавное,
      order: raw.порядок,
    };
  }

  list(kind: ReferenceKind): Observable<IType[]> {
    if (kind === 'types') {
      return this.http
        .get<ITypeApi[]>('/api/references/types')
        .pipe(
          map((rows) =>
            rows.map((r) => ({
              id: r.id,
              name: r.название,
              description: r.описание ?? '',
            })),
          ),
        );
    }

    return this.http
      .get<IReferenceApi[]>(`/api/references/${kind}`)
      .pipe(
        map((rows) =>
          rows.map((r) => ({ id: r.id, name: r.название, description: '' })),
        ),
      );
  }

  create(kind: ReferenceKind, name: string, description?: string): Observable<unknown> {
    const path =
      kind === 'types' ? 'types' : kind === 'groups' ? 'groups' : 'kinds';
    const body =
      kind === 'types'
        ? { название: name, описание: description ?? null }
        : kind === 'groups'
          ? { название: name }
          : { название: name, описание: description ?? null };

    return this.http.post(`/api/references/${path}`, body);
  }

  rename(
    kind: ReferenceKind,
    id: number,
    name: string,
    description?: string,
  ): Observable<unknown> {
    const path =
      kind === 'types' ? 'types' : kind === 'groups' ? 'groups' : 'kinds';
    const body =
      kind === 'types'
        ? { название: name, описание: description ?? null }
        : kind === 'groups'
          ? { название: name }
          : { название: name, описание: description ?? null };

    return this.http.patch(`/api/references/${path}/${id}`, body);
  }

  remove(kind: ReferenceKind, id: number): Observable<unknown> {
    const path =
      kind === 'types' ? 'types' : kind === 'groups' ? 'groups' : 'kinds';

    return this.http.delete(`/api/references/${path}/${id}`);
  }
}
