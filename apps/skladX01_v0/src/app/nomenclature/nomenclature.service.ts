import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

// Сырые ответы API — camelCase с кириллицей (System.Text.Json).
// В шаблонах кириллица недопустима (NG5002), сервис приводит к латинице.

export interface INomenclatureQuickApi {
  id: number;
  код: string;
  артикул?: string | null;
  название: string;
  едИзм?: string | null;
  ценаЗакупочная?: number | null;
  ценаПродажная?: number | null;
}

export interface IReferenceApi {
  id: number;
  название: string;
}

export interface IReferencesApi {
  группы: IReferenceApi[];
  виды: IReferenceApi[];
  типы: IReferenceApi[];
  единицы: IReferenceApi[];
}

export interface ICharacteristicApi {
  id: number;
  название: string;
  типЗначения: string;
  обязательный: boolean;
  минимум?: number | null;
  максимум?: number | null;
  максимальнаяДлина?: number | null;
  списокЗначений: string[];
}

export interface INomenclatureQuick {
  id: number;
  code: string;
  article: string;
  name: string;
  unit: string;
  purchasePrice: number | null;
  salePrice: number | null;
}

export interface IReference {
  id: number;
  name: string;
}

export interface INomenclatureReferences {
  groups: IReference[];
  kinds: IReference[];
  types: IReference[];
  units: IReference[];
}

export interface ICharacteristic {
  id: number;
  name: string;
  valueType: string;
  required: boolean;
  min: number | null;
  max: number | null;
  maxLength: number | null;
  listValues: string[];
}

export interface ICharacteristicValueRequest {
  characteristicId: number;
  value: string;
}

export interface ICreateNomenclatureRequest {
  code: string;
  article: string;
  name: string;
  shortName: string;
  groupId: number | null;
  typeId: number;
  kindId: number | null;
  unitId: number | null;
  purchasePrice: number | null;
  salePrice: number | null;
  characteristics: ICharacteristicValueRequest[];
}

export interface ICreateNomenclatureResult {
  id: number;
  code: string;
  name: string;
}

/** Ответ GET /api/nomenclature/candidates: гибрид косинуса и Левенштейна. */
export interface ICandidate {
  id: number;
  name: string;
  price: number | null;
  score: number;
}

/** Кандидаты по одной позиции документа (ответ POST candidates/batch). */
export interface ICandidatesBatchItem {
  query: string;
  candidates: ICandidate[];
}

function mapQuick(raw: INomenclatureQuickApi): INomenclatureQuick {
  return {
    id: raw.id,
    code: raw.код,
    article: raw.артикул ?? '',
    name: raw.название,
    unit: raw.едИзм ?? '',
    purchasePrice: raw.ценаЗакупочная ?? null,
    salePrice: raw.ценаПродажная ?? null,
  };
}

function mapReference(raw: IReferenceApi): IReference {
  return { id: raw.id, name: raw.название };
}

function mapCharacteristic(raw: ICharacteristicApi): ICharacteristic {
  return {
    id: raw.id,
    name: raw.название,
    valueType: raw.типЗначения,
    required: raw.обязательный,
    min: raw.минимум ?? null,
    max: raw.максимум ?? null,
    maxLength: raw.максимальнаяДлина ?? null,
    listValues: raw.списокЗначений ?? [],
  };
}

/**
 * Два разных способа поиска номенклатуры:
 *  • quickSearch — ввод с клавиатуры: SQL LIKE по Код/Артикул/Название, быстро;
 *  • candidates — распознанный текст/фото: вектор Ollama + Левенштейн.
 */
export interface IEmbeddingsStatus {
  enabled: boolean;
  baseUrl: string;
  model: string;
  dimensions: number;
  nodeAvailable: boolean;
  total: number;
  withVector: number;
  stale: number;
}

export interface IEmbeddingsRebuildResult {
  pending: number;
  updated: number;
  failed: number;
  dimensions: number;
}

/** Последняя закупочная цена: приход у своего/другого поставщика или карточка. */
export interface ILastPurchasePrice {
  price: number | null;
  date: string | null;
  receiptNumber: string | null;
  supplierId: number | null;
  supplierName: string | null;
  source: 'receipt' | 'card' | 'none';
}

@Injectable({ providedIn: 'root' })
export class NomenclatureService {
  private readonly http = inject(HttpClient);

  /** Состояние сервиса эмбеддингов: узел, размерность, покрытие векторами. */
  embeddingsStatus(): Observable<IEmbeddingsStatus> {
    return this.http.get<IEmbeddingsStatus>('/api/nomenclature/embeddings/status');
  }

  /** Пересобирает векторы номенклатуры (может занять время). */
  rebuildEmbeddings(): Observable<IEmbeddingsRebuildResult> {
    return this.http.post<IEmbeddingsRebuildResult>(
      '/api/nomenclature/embeddings/rebuild',
      {},
    );
  }

  quickSearch(query: string, limit = 15): Observable<INomenclatureQuick[]> {
    const params = new HttpParams().set('q', query).set('limit', limit);

    return this.http
      .get<INomenclatureQuickApi[]>('/api/nomenclature/quick-search', { params })
      .pipe(map((rows) => rows.map(mapQuick)));
  }

  /** Последняя закупочная цена: свой поставщик → любой → карточка товара. */
  lastPrice(id: number, supplierId: number | null): Observable<ILastPurchasePrice> {
    const params =
      supplierId === null
        ? undefined
        : new HttpParams().set('supplierId', supplierId);

    return this.http.get<ILastPurchasePrice>(
      `/api/nomenclature/${id}/last-price`,
      { params },
    );
  }

  /** Векторные кандидаты для ручного выбора товара. */
  candidates(query: string, limit = 5): Observable<ICandidate[]> {
    const params = new HttpParams().set('q', query).set('limit', limit);

    return this.http.get<ICandidate[]>('/api/nomenclature/candidates', { params });
  }

  /**
   * Кандидаты сразу для нескольких позиций: один запрос к API и один вызов
   * эмбеддингов вместо N. Ответ — в том же порядке, что и запросы.
   */
  candidatesBatch(queries: string[], limit = 5): Observable<ICandidatesBatchItem[]> {
    return this.http.post<ICandidatesBatchItem[]>(
      '/api/nomenclature/candidates/batch',
      { queries, limit },
    );
  }

  /** Следующий свободный код вида НМ-00042. */
  nextCode(): Observable<string> {
    return this.http
      .get<{ код: string }>('/api/nomenclature/next-code')
      .pipe(map((response) => response.код));
  }

  getReferences(): Observable<INomenclatureReferences> {
    return this.http
      .get<IReferencesApi>('/api/nomenclature/references')
      .pipe(
        map((raw) => ({
          groups: raw.группы.map(mapReference),
          kinds: raw.виды.map(mapReference),
          types: raw.типы.map(mapReference),
          units: raw.единицы.map(mapReference),
        })),
      );
  }

  getCharacteristics(kindId: number): Observable<ICharacteristic[]> {
    return this.http
      .get<ICharacteristicApi[]>(
        `/api/nomenclature/kinds/${kindId}/characteristics`,
      )
      .pipe(map((rows) => rows.map(mapCharacteristic)));
  }

  create(request: ICreateNomenclatureRequest): Observable<ICreateNomenclatureResult> {
    const body = {
      код: request.code,
      артикул: request.article || null,
      название: request.name,
      краткоеНазвание: request.shortName || null,
      группаId: request.groupId,
      типId: request.typeId,
      видНоменклатурыId: request.kindId,
      базоваяЕдИзмId: request.unitId,
      ценаЗакупочная: request.purchasePrice,
      ценаПродажная: request.salePrice,
      характеристики: request.characteristics.map((item) => ({
        характеристикаId: item.characteristicId,
        значение: item.value,
      })),
    };

    return this.http
      .post<{ id: number; код: string; название: string }>(
        '/api/nomenclature',
        body,
      )
      .pipe(
        map((raw) => ({
          id: raw.id,
          code: raw.код,
          name: raw.название,
        })),
      );
  }
}
