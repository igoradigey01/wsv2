import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';

/** Статус X-01 Whisper из `GET /api/health`. */
export interface IVoiceServerStatus {
  configured: boolean;
  available: boolean;
  model: string;
  endpoint: string;
}

interface IHealthResponse {
  whisper?: Partial<IVoiceServerStatus>;
}

const EMPTY_STATUS: IVoiceServerStatus = {
  configured: false,
  available: false,
  model: '',
  endpoint: '',
};

/** Поддерживает ли браузер Web Speech API (облачное распознавание). */
export function detectBrowserSpeech(): boolean {
  const globals = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };

  return Boolean(globals.SpeechRecognition ?? globals.webkitSpeechRecognition);
}

/**
 * Живой статус обоих каналов распознавания речи:
 * браузерного Web Speech API и локального X-01 Whisper.
 * Опрашивается вручную (кнопка «Проверить») и с периодом в админке.
 */
@Injectable({ providedIn: 'root' })
export class VoiceStatusService {
  private readonly http = inject(HttpClient);
  private readonly serverState = signal<IVoiceServerStatus | null>(null);
  private readonly checkedAtState = signal<Date | null>(null);
  private readonly checkingState = signal(false);
  private readonly errorState = signal<string | null>(null);

  readonly browserSupported = signal(detectBrowserSpeech());
  readonly server = this.serverState.asReadonly();
  readonly checkedAt = this.checkedAtState.asReadonly();
  readonly checking = this.checkingState.asReadonly();
  readonly error = this.errorState.asReadonly();

  /** Готова ли серверная расшифровка прямо сейчас. */
  readonly serverReady = computed(() => {
    const server = this.serverState();

    return Boolean(server?.configured && server.available);
  });

  refresh(): void {
    this.checkingState.set(true);

    this.http.get<IHealthResponse>('/api/health').subscribe({
      next: (health) => {
        this.serverState.set(normalize(health.whisper));
        this.errorState.set(null);
        this.checkedAtState.set(new Date());
        this.checkingState.set(false);
      },
      error: () => {
        this.serverState.set(EMPTY_STATUS);
        this.errorState.set(
          'SkladApi не отвечает — статус локального Whisper неизвестен.',
        );
        this.checkedAtState.set(new Date());
        this.checkingState.set(false);
      },
    });
  }
}

function normalize(value: Partial<IVoiceServerStatus> | undefined): IVoiceServerStatus {
  return {
    configured: Boolean(value?.configured),
    available: Boolean(value?.available),
    model: value?.model ?? '',
    endpoint: value?.endpoint ?? '',
  };
}
