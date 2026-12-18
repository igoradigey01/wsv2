import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import type {
  ICompleteRevisionResult,
  ICreateRevisionLineRequest,
  ICreateRevisionsRequest,
  IRevision,
  IRevisionApi,
  IRevisionDetail,
  IRevisionDetailApi,
  IRevisionLine,
  IRevisionLineApi,
  IStockRow,
  IStockRowApi,
  IUpdateRevisionLineRequest,
} from './revision.models';
import {
  mapRevision,
  mapRevisionDetail,
  mapRevisionLine,
  mapStockRow,
} from './revision.models';

const REVISIONS_API = '/api/revisions';
const STOCK_API = '/api/stock';

@Injectable({ providedIn: 'root' })
export class RevisionService {
  private readonly http = inject(HttpClient);

  getRevisions(filters?: {
    warehouseId?: number | null;
    status?: number | null;
  }): Observable<IRevision[]> {
    let params = new HttpParams();

    if (filters?.warehouseId) {
      params = params.set('warehouseId', filters.warehouseId);
    }

    if (filters?.status) {
      params = params.set('status', filters.status);
    }

    return this.http
      .get<IRevisionApi[]>(REVISIONS_API, { params })
      .pipe(map((rows) => rows.map(mapRevision)));
  }

  getRevision(code: string): Observable<IRevisionDetail> {
    return this.http
      .get<IRevisionDetailApi>(`${REVISIONS_API}/${encodeURIComponent(code)}`)
      .pipe(map(mapRevisionDetail));
  }

  createRevisions(request: ICreateRevisionsRequest): Observable<IRevision[]> {
    return this.http
      .post<IRevisionApi[]>(REVISIONS_API, request)
      .pipe(map((rows) => rows.map(mapRevision)));
  }

  addLine(
    code: string,
    request: ICreateRevisionLineRequest,
  ): Observable<IRevisionLine> {
    return this.http
      .post<IRevisionLineApi>(
        `${REVISIONS_API}/${encodeURIComponent(code)}/lines`,
        request,
      )
      .pipe(map(mapRevisionLine));
  }

  updateLine(
    code: string,
    lineId: number,
    request: IUpdateRevisionLineRequest,
  ): Observable<IRevisionLine> {
    return this.http
      .patch<IRevisionLineApi>(
        `${REVISIONS_API}/${encodeURIComponent(code)}/lines/${lineId}`,
        request,
      )
      .pipe(map(mapRevisionLine));
  }

  deleteLine(code: string, lineId: number): Observable<void> {
    return this.http.delete<void>(
      `${REVISIONS_API}/${encodeURIComponent(code)}/lines/${lineId}`,
    );
  }

  refresh(code: string): Observable<IRevisionDetail> {
    return this.http
      .post<IRevisionDetailApi>(
        `${REVISIONS_API}/${encodeURIComponent(code)}/refresh`,
        {},
      )
      .pipe(map(mapRevisionDetail));
  }

  complete(code: string): Observable<ICompleteRevisionResult> {
    return this.http.post<ICompleteRevisionResult>(
      `${REVISIONS_API}/${encodeURIComponent(code)}/complete`,
      {},
    );
  }

  getStock(
    warehouseId: number,
    q?: string,
    includeZero = false,
  ): Observable<IStockRow[]> {
    let params = new HttpParams()
      .set('warehouseId', warehouseId)
      .set('includeZero', includeZero);

    if (q?.trim()) {
      params = params.set('q', q.trim());
    }

    return this.http
      .get<IStockRowApi[]>(STOCK_API, { params })
      .pipe(map((rows) => rows.map(mapStockRow)));
  }
}
