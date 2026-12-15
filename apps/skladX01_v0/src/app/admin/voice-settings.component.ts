import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
} from '@angular/core';
import { RouterModule } from '@angular/router';

import { HelpIconComponent } from '../shared/help-icon.component';
import type { IHelpRow } from '../shared/help-icon.component';
import { VoiceModeService } from '../shared/voice-mode.service';
import type { VoiceMode } from '../shared/voice-mode.service';
import { VoiceStatusService } from '../shared/voice-status.service';

const POLL_MS = 15_000;

interface IModeOption {
  value: VoiceMode;
  title: string;
  badge: string;
  description: string;
}

/**
 * Админ → Голосовой ввод: выбор режима, живые индикаторы обоих каналов
 * и встроенная документация по распознаванию речи.
 */
@Component({
  selector: 'app-voice-settings',
  imports: [RouterModule, HelpIconComponent],
  templateUrl: './voice-settings.component.html',
  styleUrl: './voice-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VoiceSettingsComponent implements OnInit {
  private readonly voiceMode = inject(VoiceModeService);
  private readonly status = inject(VoiceStatusService);
  private readonly destroyRef = inject(DestroyRef);

  readonly mode = this.voiceMode.mode;
  readonly server = this.status.server;
  readonly browserSupported = this.status.browserSupported;
  readonly checking = this.status.checking;
  readonly checkedAt = this.status.checkedAt;
  readonly statusError = this.status.error;

  readonly modes: readonly IModeOption[] = [
    {
      value: 'auto',
      title: 'Авто',
      badge: 'по умолчанию',
      description:
        'Сначала браузер: живой текст без нагрузки на видеокарту. Если Web Speech API ' +
        'нет или браузер вернул сетевую ошибку — автоматически включается X-01 Whisper.',
    },
    {
      value: 'browser',
      title: 'Браузер',
      badge: 'облако',
      description:
        'Только Web Speech API (Chrome, Edge). Текст появляется во время диктовки, ' +
        'но аудио уходит в облако производителя браузера — нужен интернет.',
    },
    {
      value: 'server',
      title: 'X-01 Whisper',
      badge: 'локально',
      description:
        'Запись WAV и расшифровка локальным контейнером x01-whisper-dev. Аудио не ' +
        'покидает машину, интернет не нужен, но текст появляется после остановки записи.',
    },
  ];

  readonly helpRows: IHelpRow[] = [
    {
      label: 'Авто',
      description: 'Браузер в приоритете, локальный сервер — как резерв при сетевой ошибке.',
    },
    {
      label: 'Браузер',
      description: 'Web Speech API: потоковый текст, требуется интернет и разрешение на микрофон.',
    },
    {
      label: 'X-01 Whisper',
      description: 'Локальная расшифровка WAV: приватно, работает без интернета, текст после остановки.',
    },
    {
      label: 'Первый запуск',
      description: 'Холодная загрузка модели занимает до 85 секунд; таймаут запроса — 120 секунд.',
    },
  ];

  readonly stateClass = computed(() => {
    if (!this.browserSupported() && !this.server()?.available) {
      return 'offline';
    }

    if (this.server()?.available && this.browserSupported()) {
      return 'both';
    }

    if (this.server()?.available) {
      return 'server';
    }

    return 'browser';
  });

  readonly stateText = computed(() => {
    const browser = this.browserSupported();
    const server = this.server();

    if (!browser && !server?.available) {
      return 'Голосовой ввод недоступен: нет Web Speech API и локальный Whisper не отвечает.';
    }

    if (browser && server?.available) {
      return 'Доступны оба канала: браузер и локальный X-01 Whisper.';
    }

    if (server?.available) {
      return 'Доступен только локальный X-01 Whisper (браузер без Web Speech API).';
    }

    return 'Доступен только браузерный Web Speech API.';
  });

  readonly serverState = computed(() => {
    const server = this.server();

    if (!server) {
      return 'не проверено';
    }

    if (!server.configured) {
      return 'не настроен (Whisper:Endpoint пуст)';
    }

    return server.available ? 'доступен' : 'не отвечает';
  });

  readonly checkedAtText = computed(() => {
    const value = this.checkedAt();

    return value
      ? `проверено в ${value.toLocaleTimeString('ru-RU')}`
      : 'проверка ещё не выполнялась';
  });

  ngOnInit(): void {
    this.status.refresh();

    const timer = setInterval(() => this.status.refresh(), POLL_MS);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  select(mode: VoiceMode): void {
    this.voiceMode.setMode(mode);
  }

  check(): void {
    this.status.refresh();
  }
}
