import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { LlmStatusIndicatorComponent } from './llm-status-indicator.component';
import type { ILlmStatus, LlmState } from './llm.service';

const STATES: LlmState[] = ['local', 'cloud', 'internet', 'offline', 'disabled'];

function status(state: LlmState): ILlmStatus {
  return {
    local: {
      enabled: state !== 'disabled',
      available: state === 'local',
      baseUrl: 'http://10.42.0.100:11434',
      model: 'gemma4:e4b',
    },
    cloud: {
      enabled: state === 'cloud',
      available: state === 'cloud',
      baseUrl: 'https://api.deepseek.com',
      model: 'deepseek-flash',
    },
    internet: state !== 'offline',
    state,
    checkedAtUtc: '2026-11-28T10:00:00Z',
  };
}

describe('LlmStatusIndicatorComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [LlmStatusIndicatorComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it.each(STATES)('показывает состояние %s', (state) => {
    const fixture = TestBed.createComponent(LlmStatusIndicatorComponent);
    fixture.detectChanges();

    httpMock
      .expectOne((request) => request.url.endsWith('/api/llm/status'))
      .flush(status(state));

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const link = element.querySelector('a.llm');

    expect(link?.getAttribute('data-state')).toBe(state);
    expect(link?.textContent).toContain(labelOf(state));
    expect(link?.getAttribute('href')).toBe('/admin/llm');
  });

  it('показывает «—», если API не отвечает', () => {
    const fixture = TestBed.createComponent(LlmStatusIndicatorComponent);
    fixture.detectChanges();

    httpMock
      .expectOne((request) => request.url.endsWith('/api/llm/status'))
      .flush({ error: 'нет связи' }, { status: 503, statusText: 'Service Unavailable' });

    fixture.detectChanges();

    const link = (fixture.nativeElement as HTMLElement).querySelector('a.llm');

    expect(link?.getAttribute('data-state')).toBe('unknown');
    expect(link?.textContent).toContain('LLM: —');
  });
});

function labelOf(state: LlmState): string {
  switch (state) {
    case 'local':
      return 'LLM: локальная';
    case 'cloud':
      return 'LLM: облако';
    case 'internet':
      return 'LLM: интернет';
    case 'offline':
      return 'LLM: офлайн';
    default:
      return 'LLM: выкл';
  }
}
