import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { VoiceModeService } from './voice-mode.service';
import type { VoiceProvider } from './voice-mode.service';
import { VoiceTranscriptionService } from './voice-transcription.service';
import { WavRecorder } from './wav-recorder';

interface ISpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}

interface ISpeechRecognitionErrorEvent {
  error: string;
}

interface ISpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: ISpeechRecognitionEvent) => void) | null;
  onerror: ((event: ISpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionConstructor = new () => ISpeechRecognitionInstance;

/** Размер пустого WAV-контейнера: RIFF-заголовок без сэмплов. */
const EMPTY_WAV_BYTES = 44;

/**
 * Голосовой ввод с двумя провайдерами:
 *
 * - `browser` — Web Speech API (Chrome/Edge): живой текст, но аудио уходит
 *   в облако браузера;
 * - `server` — запись WAV через `WavRecorder` и расшифровка локальным
 *   X-01 Whisper через SkladApi: текст появляется после остановки записи.
 *
 * Режим выбирается в Админ → Голосовой ввод (`VoiceModeService`).
 * В режиме `auto` приоритет у браузера; при отсутствии Web Speech API или
 * ошибках `network` / `service-not-allowed` ввод автоматически переходит
 * на локальный сервер. Ошибка доступа `not-allowed` фолбэком не считается.
 */
@Injectable({ providedIn: 'root' })
export class SpeechService {
  private readonly voiceMode = inject(VoiceModeService);
  private readonly recorder = inject(WavRecorder);
  private readonly transcription = inject(VoiceTranscriptionService);

  readonly isListening = signal(false);
  readonly isTranscribing = signal(false);
  readonly provider = signal<VoiceProvider | null>(null);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);

  private readonly recognition: ISpeechRecognitionInstance | null;
  private onResultCallback: ((text: string) => void) | null = null;

  constructor() {
    const globals = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRecognitionCtor =
      globals.SpeechRecognition ?? globals.webkitSpeechRecognition;

    if (SpeechRecognitionCtor) {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'ru-RU';
      recognition.interimResults = false;
      recognition.continuous = true;

      recognition.onresult = (event) => this.handleResult(event);
      recognition.onerror = (event) => this.handleError(event);
      recognition.onend = () => {
        if (this.provider() === 'browser') {
          this.isListening.set(false);
        }
      };

      this.recognition = recognition;
    } else {
      this.recognition = null;
    }
  }

  toggle(onResult: (text: string) => void): void {
    if (this.isTranscribing()) {
      return;
    }

    if (this.isListening()) {
      this.stop();
      return;
    }

    this.start(onResult);
  }

  start(onResult: (text: string) => void): void {
    if (this.isListening() || this.isTranscribing()) {
      return;
    }

    this.onResultCallback = onResult;
    this.error.set(null);
    this.notice.set(null);

    if (this.resolveProvider() === 'server') {
      void this.startServer();
      return;
    }

    this.startBrowser();
  }

  stop(): void {
    if (this.provider() === 'server') {
      void this.stopServer();
      return;
    }

    if (!this.recognition || !this.isListening()) {
      return;
    }

    this.recognition.stop();
    this.isListening.set(false);
  }

  /** В режиме auto браузер в приоритете; без Web Speech API — сразу сервер. */
  private resolveProvider(): VoiceProvider {
    const mode = this.voiceMode.mode();

    if (mode === 'browser') {
      return 'browser';
    }

    if (mode === 'server') {
      return 'server';
    }

    return this.recognition ? 'browser' : 'server';
  }

  private startBrowser(): void {
    if (!this.recognition) {
      this.isListening.set(false);
      this.error.set('Голосовой ввод не поддерживается этим браузером.');
      return;
    }

    this.provider.set('browser');

    try {
      this.recognition.start();
      this.isListening.set(true);
    } catch {
      this.isListening.set(false);
      this.error.set('Не удалось запустить микрофон.');
    }
  }

  private async startServer(): Promise<void> {
    this.provider.set('server');

    try {
      await this.recorder.start(() => this.stop());
      this.isListening.set(true);
    } catch (exception) {
      this.isListening.set(false);
      this.error.set(recorderMessage(exception));
    }
  }

  private async stopServer(): Promise<void> {
    if (!this.recorder.active) {
      this.isListening.set(false);
      return;
    }

    this.isListening.set(false);

    const audio = await this.recorder.stop();

    if (audio.size <= EMPTY_WAV_BYTES) {
      this.error.set('Запись пустая: микрофон не передал звук. Попробуйте ещё раз.');
      return;
    }

    this.isTranscribing.set(true);

    try {
      const text = await firstValueFrom(this.transcription.transcribe(audio));

      if (!text) {
        this.error.set('Речь не распознана. Попробуйте ещё раз.');
        return;
      }

      this.onResultCallback?.(text);
    } catch (exception) {
      this.error.set(transcriptionMessage(exception));
    } finally {
      this.isTranscribing.set(false);
    }
  }

  private handleResult(event: ISpeechRecognitionEvent): void {
    let text = '';

    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];

      if (result.isFinal) {
        text += result[0].transcript;
      }
    }

    const trimmed = text.trim();

    if (trimmed && this.onResultCallback) {
      this.onResultCallback(trimmed);
    }
  }

  private handleError(event: ISpeechRecognitionErrorEvent): void {
    this.isListening.set(false);

    if (event.error === 'not-allowed' || event.error === 'permission-denied') {
      this.error.set('Нет доступа к микрофону: разрешите его в браузере.');
      return;
    }

    if (event.error === 'no-speech') {
      this.error.set('Речь не распознана. Попробуйте ещё раз.');
      return;
    }

    if (
      this.voiceMode.mode() === 'auto' &&
      (event.error === 'network' || event.error === 'service-not-allowed')
    ) {
      this.notice.set(
        'Браузерное распознавание недоступно — включаю локальный X-01 Whisper. ' +
          'Текст появится после остановки записи.',
      );
      void this.startServer();
      return;
    }

    this.error.set('Ошибка распознавания речи. Попробуйте ещё раз.');
  }
}

function recorderMessage(exception: unknown): string {
  if (exception instanceof DOMException && exception.name === 'NotAllowedError') {
    return 'Нет доступа к микрофону: разрешите его в браузере.';
  }

  return exception instanceof Error
    ? exception.message
    : 'Не удалось получить доступ к микрофону.';
}

function transcriptionMessage(exception: unknown): string {
  if (exception instanceof HttpErrorResponse) {
    if (exception.status === 503) {
      return (
        'Локальный X-01 Whisper выключен в настройках SkladApi. ' +
        'Выберите браузерный режим или запустите контейнер x01-whisper-dev.'
      );
    }

    if (exception.status === 504) {
      return (
        'X-01 Whisper не ответил за отведённое время. ' +
        'Первый запуск модели занимает до полутора минут — повторите запись.'
      );
    }

    if (exception.status === 413) {
      return 'Запись слишком длинная. Говорите не дольше минуты.';
    }

    if (exception.status === 0) {
      return 'SkladApi недоступен. Проверьте, запущен ли сервер.';
    }
  }

  return 'Не удалось расшифровать запись. Попробуйте ещё раз.';
}
