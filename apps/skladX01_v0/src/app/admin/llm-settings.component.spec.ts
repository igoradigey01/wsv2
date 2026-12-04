import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { LlmSettingsComponent } from './llm-settings.component';
import type { ILlmSettings, ILlmStatus } from '../shared/llm.service';
import type { IEmbeddingsStatus } from '../nomenclature/nomenclature.service';

const SETTINGS: ILlmSettings = {
  local: {
    enabled: true,
    baseUrl: 'http://10.42.0.100:11434',
    model: 'gemma4:e4b',
    timeoutSeconds: 90,
  },
  embeddings: {
    enabled: true,
    baseUrl: 'http://bge-m3:11434',
    model: 'bge-m3',
    timeoutSeconds: 30,
    dimensions: 1024,
  },
  cloud: {
    enabled: false,
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-flash',
    timeoutSeconds: 60,
    hasApiKey: true,
  },
};

const STATUS: ILlmStatus = {
  local: {
    enabled: true,
    available: true,
    baseUrl: 'http://10.42.0.100:11434',
    model: 'gemma4:e4b',
  },
  cloud: {
    enabled: false,
    available: false,
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-flash',
  },
  internet: true,
  state: 'local',
  checkedAtUtc: '2026-11-28T10:00:00Z',
};

const EMBEDDINGS_STATUS: IEmbeddingsStatus = {
  enabled: true,
  baseUrl: 'http://bge-m3:11434',
  model: 'bge-m3',
  dimensions: 1024,
  nodeAvailable: true,
  total: 120,
  withVector: 100,
  stale: 20,
};

describe('LlmSettingsComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [LlmSettingsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function flushEmbeddingsStatus(): void {
    httpMock
      .expectOne((request) => request.url.endsWith('/api/nomenclature/embeddings/status'))
      .flush(EMBEDDINGS_STATUS);
  }

  function create(): LlmSettingsComponent {
    const fixture = TestBed.createComponent(LlmSettingsComponent);
    fixture.detectChanges();

    httpMock
      .expectOne((request) => request.url.endsWith('/api/llm/settings'))
      .flush(SETTINGS);
    httpMock
      .expectOne((request) => request.url.endsWith('/api/llm/test'))
      .flush(STATUS);
    flushEmbeddingsStatus();

    fixture.detectChanges();

    return fixture.componentInstance;
  }

  it('загружает настройки и показывает статус', () => {
    const component = create();

    expect(component.localEnabled()).toBe(true);
    expect(component.localBaseUrl()).toBe('http://10.42.0.100:11434');
    expect(component.embeddingsModel()).toBe('bge-m3');
    expect(component.embeddingsDimensions()).toBe(1024);
    expect(component.embeddingsStatus()?.withVector).toBe(100);
    expect(component.cloudEnabled()).toBe(false);
    expect(component.hasApiKey()).toBe(true);
    expect(component.stateText()).toContain('локальная');
  });

  it('сохраняет настройки без изменения ключа', () => {
    const component = create();

    component.onLocalEnabled(fakeCheckbox(false));
    component.save();

    const request = httpMock.expectOne(
      (item) => item.url.endsWith('/api/llm/settings') && item.method === 'PUT',
    );

    expect(request.request.body.local.enabled).toBe(false);
    expect(request.request.body.embeddings.model).toBe('bge-m3');
    expect(request.request.body.embeddings.dimensions).toBe(1024);
    expect(request.request.body.local.embeddingModel).toBeUndefined();
    expect(request.request.body.cloud.apiKey).toBeNull();

    request.flush(SETTINGS);

    // После сохранения страница принудительно обновляет статус.
    httpMock
      .expectOne((item) => item.url.endsWith('/api/llm/test'))
      .flush(STATUS);
    flushEmbeddingsStatus();
  });

  it('записывает новый API-ключ', () => {
    const component = create();

    component.onApiKey(fakeInput('new-key'));
    component.save();

    const request = httpMock.expectOne(
      (item) => item.url.endsWith('/api/llm/settings') && item.method === 'PUT',
    );

    expect(request.request.body.cloud.apiKey).toBe('new-key');

    request.flush(SETTINGS);
    httpMock
      .expectOne((item) => item.url.endsWith('/api/llm/test'))
      .flush(STATUS);
    flushEmbeddingsStatus();
  });

  it('очищает API-ключ пустой строкой', () => {
    const component = create();

    component.clearApiKey();

    const request = httpMock.expectOne(
      (item) => item.url.endsWith('/api/llm/settings') && item.method === 'PUT',
    );

    expect(request.request.body.cloud.apiKey).toBe('');

    request.flush({ ...SETTINGS, cloud: { ...SETTINGS.cloud, hasApiKey: false } });
    httpMock
      .expectOne((item) => item.url.endsWith('/api/llm/test'))
      .flush(STATUS);
    flushEmbeddingsStatus();
  });

  it('пересобирает векторы и обновляет покрытие', () => {
    const component = create();

    component.rebuildEmbeddings();

    expect(component.rebuilding()).toBe(true);

    const request = httpMock.expectOne(
      (item) =>
        item.url.endsWith('/api/nomenclature/embeddings/rebuild') &&
        item.method === 'POST',
    );

    request.flush({ pending: 20, updated: 20, failed: 0, dimensions: 1024 });
    flushEmbeddingsStatus();

    expect(component.rebuilding()).toBe(false);
  });
});

function fakeInput(value: string): Event {
  return { target: { value } } as unknown as Event;
}

function fakeCheckbox(checked: boolean): Event {
  return { target: { checked } } as unknown as Event;
}
