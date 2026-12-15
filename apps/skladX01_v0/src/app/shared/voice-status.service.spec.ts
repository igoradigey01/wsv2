import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { VoiceStatusService } from './voice-status.service';

describe('VoiceStatusService', () => {
  let service: VoiceStatusService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    (window as unknown as { webkitSpeechRecognition: unknown }).webkitSpeechRecognition =
      jest.fn();

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(VoiceStatusService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();

    delete (window as unknown as { webkitSpeechRecognition?: unknown })
      .webkitSpeechRecognition;
  });

  it('определяет поддержку Web Speech API', () => {
    expect(service.browserSupported()).toBe(true);
  });

  it('читает статус Whisper из /api/health', () => {
    service.refresh();

    httpMock.expectOne('/api/health').flush({
      whisper: {
        configured: true,
        available: true,
        model: 'Systran/faster-whisper-small',
        endpoint: 'http://127.0.0.1:8010',
      },
    });

    expect(service.serverReady()).toBe(true);
    expect(service.server()?.model).toBe('Systran/faster-whisper-small');
    expect(service.checkedAt()).not.toBeNull();
    expect(service.error()).toBeNull();
  });

  it('считает сервер недоступным при ошибке API', () => {
    service.refresh();

    httpMock
      .expectOne('/api/health')
      .flush({}, { status: 500, statusText: 'Server Error' });

    expect(service.serverReady()).toBe(false);
    expect(service.error()).toContain('SkladApi не отвечает');
  });

  it('не считает пустой блок whisper готовым', () => {
    service.refresh();
    httpMock.expectOne('/api/health').flush({});

    expect(service.serverReady()).toBe(false);
    expect(service.server()?.configured).toBe(false);
  });
});
