import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { SpeechService } from './speech.service';
import { VoiceModeService } from './voice-mode.service';
import { WavRecorder } from './wav-recorder';

type MockRecognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: unknown) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: jest.Mock;
  stop: jest.Mock;
};

function installRecognition(): MockRecognition {
  const recognition: MockRecognition = {
    lang: '',
    interimResults: false,
    continuous: false,
    onresult: null,
    onerror: null,
    onend: null,
    start: jest.fn(),
    stop: jest.fn(),
  };

  (window as unknown as { webkitSpeechRecognition: unknown }).webkitSpeechRecognition =
    jest.fn(() => recognition);

  return recognition;
}

function removeRecognition(): void {
  delete (window as unknown as { webkitSpeechRecognition?: unknown })
    .webkitSpeechRecognition;
}

function wavBlob(): Blob {
  return new Blob([new Uint8Array(100)], { type: 'audio/wav' });
}

describe('SpeechService', () => {
  let service: SpeechService;
  let httpMock: HttpTestingController;
  let recognition: MockRecognition;

  beforeEach(() => {
    localStorage.clear();
    recognition = installRecognition();

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(SpeechService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    removeRecognition();
    localStorage.clear();
  });

  it('включает и выключает микрофон', () => {
    const onResult = jest.fn();

    service.toggle(onResult);
    expect(service.isListening()).toBe(true);
    expect(service.provider()).toBe('browser');
    expect(recognition.start).toHaveBeenCalled();

    service.toggle(onResult);
    expect(service.isListening()).toBe(false);
    expect(recognition.stop).toHaveBeenCalled();
  });

  it('передаёт финальный распознанный текст', () => {
    const onResult = jest.fn();

    service.start(onResult);

    recognition.onresult?.({
      resultIndex: 0,
      results: {
        0: { isFinal: true, 0: { transcript: ' шайба сто штук ' } },
        length: 1,
      },
    });

    expect(onResult).toHaveBeenCalledWith('шайба сто штук');
  });

  it('сообщает об отсутствии доступа к микрофону без фолбэка', () => {
    const recorder = TestBed.inject(WavRecorder);
    const startServer = jest.spyOn(recorder, 'start');

    service.start(jest.fn());
    recognition.onerror?.({ error: 'not-allowed' });

    expect(service.isListening()).toBe(false);
    expect(service.error()).toContain('Нет доступа к микрофону');
    expect(startServer).not.toHaveBeenCalled();
  });

  it('в режиме auto переключается на сервер при сетевой ошибке браузера', async () => {
    const recorder = TestBed.inject(WavRecorder);
    jest.spyOn(recorder, 'start').mockResolvedValue();

    service.start(jest.fn());
    recognition.onerror?.({ error: 'network' });

    await Promise.resolve();

    expect(service.provider()).toBe('server');
    expect(service.isListening()).toBe(true);
    expect(service.notice()).toContain('X-01 Whisper');
    expect(service.error()).toBeNull();
  });

  it('в режиме browser сетевая ошибка остаётся ошибкой', () => {
    TestBed.inject(VoiceModeService).setMode('browser');
    const recorder = TestBed.inject(WavRecorder);
    const startServer = jest.spyOn(recorder, 'start');

    service.start(jest.fn());
    recognition.onerror?.({ error: 'network' });

    expect(service.error()).toContain('Ошибка распознавания');
    expect(startServer).not.toHaveBeenCalled();
  });

  it('без Web Speech API в режиме auto сразу использует сервер', async () => {
    removeRecognition();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    const recorder = TestBed.inject(WavRecorder);
    jest.spyOn(recorder, 'start').mockResolvedValue();

    const fallback = TestBed.inject(SpeechService);

    fallback.start(jest.fn());
    await Promise.resolve();

    expect(fallback.provider()).toBe('server');
    expect(fallback.isListening()).toBe(true);
  });

  it('в серверном режиме отправляет WAV и дописывает текст', async () => {
    TestBed.inject(VoiceModeService).setMode('server');

    const recorder = TestBed.inject(WavRecorder);
    jest.spyOn(recorder, 'start').mockResolvedValue();
    jest.spyOn(recorder, 'stop').mockResolvedValue(wavBlob());
    jest.spyOn(recorder, 'active', 'get').mockReturnValue(true);

    const onResult = jest.fn();
    service.start(onResult);
    await Promise.resolve();

    expect(service.isListening()).toBe(true);

    service.stop();
    await Promise.resolve();
    await Promise.resolve();

    expect(service.isTranscribing()).toBe(true);

    const request = httpMock.expectOne('/api/recognition/transcribe');
    expect(request.request.method).toBe('POST');
    expect(request.request.body instanceof FormData).toBe(true);
    request.flush({ text: ' шайба сто штук ' });

    await Promise.resolve();

    expect(onResult).toHaveBeenCalledWith('шайба сто штук');
    expect(service.isTranscribing()).toBe(false);
  });

  it('объясняет выключенный сервер при ответе 503', async () => {
    TestBed.inject(VoiceModeService).setMode('server');

    const recorder = TestBed.inject(WavRecorder);
    jest.spyOn(recorder, 'start').mockResolvedValue();
    jest.spyOn(recorder, 'stop').mockResolvedValue(wavBlob());
    jest.spyOn(recorder, 'active', 'get').mockReturnValue(true);

    service.start(jest.fn());
    await Promise.resolve();

    service.stop();
    await Promise.resolve();
    await Promise.resolve();

    httpMock
      .expectOne('/api/recognition/transcribe')
      .flush({ error: 'нет сервера' }, { status: 503, statusText: 'Unavailable' });

    await Promise.resolve();

    expect(service.error()).toContain('X-01 Whisper выключен');
    expect(service.isTranscribing()).toBe(false);
  });
});
