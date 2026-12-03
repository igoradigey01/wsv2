import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';

import type { ICandidate, ICandidatesBatchItem } from '../nomenclature/nomenclature.service';

/** Ответ GET /api/nomenclature/candidates: гибрид косинуса и Левенштейна. */
export type { ICandidate, ICandidatesBatchItem };

/** Строка новой накладной для POST /api/clients/marks/{dealId}/products. */
export interface ICreateInvoiceRow {
  номенклатураId: number;
  количество: number;
  цена: number;
}

export interface ICreateInvoiceRequest {
  дата: string | null;
  комментарий: string | null;
  /** true — накладная возврата: строки пишутся с отрицательными Quantity/Sum. */
  возврат: boolean;
  строки: ICreateInvoiceRow[];
}

/** Ответ POST: созданная шапка накладной (ОтпущенныйТоварDto). */
export interface ICreatedInvoiceApi {
  id: number;
  номер: string;
  дата: string;
  сумма: number;
  сделкаId: string;
  изменялась: boolean;
}

@Injectable({ providedIn: 'root' })
export class InvoiceService {
  private readonly http = inject(HttpClient);

  /** Кандидаты номенклатуры для ручного выбора, отсортированные по гибридному скору. */
  candidates(q: string, limit = 5): Observable<ICandidate[]> {
    return this.http.get<ICandidate[]>('/api/nomenclature/candidates', {
      params: { q, limit },
    });
  }

  /** Кандидаты для всех позиций накладной одним запросом. */
  candidatesBatch(queries: string[], limit = 5): Observable<ICandidatesBatchItem[]> {
    return this.http.post<ICandidatesBatchItem[]>(
      '/api/nomenclature/candidates/batch',
      { queries, limit },
    );
  }

  /** Создаёт накладную клиента: шапку и строки на сервере. */
  createInvoice(
    dealId: string,
    body: ICreateInvoiceRequest,
  ): Observable<ICreatedInvoiceApi> {
    return this.http.post<ICreatedInvoiceApi>(
      `/api/clients/marks/${dealId}/products`,
      body,
    );
  }
}
