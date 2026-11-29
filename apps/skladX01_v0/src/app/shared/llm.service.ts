import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';

export type LlmState = 'local' | 'cloud' | 'internet' | 'offline' | 'disabled';

export interface ILlmChannel {
  enabled: boolean;
  available: boolean;
  baseUrl: string;
  model: string;
}

/** Ответ GET /api/llm/status — единый снимок для индикатора. */
export interface ILlmStatus {
  local: ILlmChannel;
  cloud: ILlmChannel;
  internet: boolean;
  state: LlmState;
  checkedAtUtc: string;
}

export interface ILlmLocalSettings {
  enabled: boolean;
  baseUrl: string;
  model: string;
  timeoutSeconds: number;
}

/** Сервис эмбеддингов: отдельный узел Ollama (bge-m3). */
export interface ILlmEmbeddingsSettings {
  enabled: boolean;
  baseUrl: string;
  model: string;
  timeoutSeconds: number;
  dimensions: number;
}

export type ILlmEmbeddingsUpdate = ILlmEmbeddingsSettings;

export interface ILlmCloudSettings {
  enabled: boolean;
  baseUrl: string;
  model: string;
  timeoutSeconds: number;
  hasApiKey: boolean;
}

export interface ILlmSettings {
  local: ILlmLocalSettings;
  embeddings: ILlmEmbeddingsSettings;
  cloud: ILlmCloudSettings;
}

export interface ILlmCloudUpdate extends Omit<ILlmCloudSettings, 'hasApiKey'> {
  /** null — не менять сохранённый ключ, '' — очистить, значение — записать. */
  apiKey: string | null;
}

export interface ILlmSettingsUpdate {
  local: ILlmLocalSettings;
  embeddings: ILlmEmbeddingsUpdate;
  cloud: ILlmCloudUpdate;
}

/** Запросы к /api/llm: статус для шапки и настройки для админки. */
@Injectable({ providedIn: 'root' })
export class LlmService {
  private readonly http = inject(HttpClient);

  status(force = false): Observable<ILlmStatus> {
    const params = force ? { force: 'true' } : undefined;

    return this.http.get<ILlmStatus>('/api/llm/status', { params });
  }

  settings(): Observable<ILlmSettings> {
    return this.http.get<ILlmSettings>('/api/llm/settings');
  }

  save(update: ILlmSettingsUpdate): Observable<ILlmSettings> {
    return this.http.put<ILlmSettings>('/api/llm/settings', update);
  }

  test(): Observable<ILlmStatus> {
    return this.http.post<ILlmStatus>('/api/llm/test', {});
  }
}
