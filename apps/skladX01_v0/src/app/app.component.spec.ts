import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AppComponent } from './app.component';
import { appRoutes } from './app.routes';

const STATUS = {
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

describe('AppComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter(appRoutes),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('создаётся и показывает индикатор LLM', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    httpMock
      .expectOne((request) => request.url.endsWith('/api/llm/status'))
      .flush(STATUS);

    fixture.detectChanges();

    const indicator = (fixture.nativeElement as HTMLElement).querySelector(
      'app-llm-status-indicator',
    );

    expect(fixture.componentInstance).toBeTruthy();
    expect(indicator).not.toBeNull();
  });

  it('держит хост предпросмотра печати рядом с роутером', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    httpMock
      .expectOne((request) => request.url.endsWith('/api/llm/status'))
      .flush(STATUS);

    const host = (fixture.nativeElement as HTMLElement).querySelector(
      'app-print-preview',
    );

    expect(host).not.toBeNull();
  });
});
