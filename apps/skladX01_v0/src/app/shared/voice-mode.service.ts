import { Injectable, signal } from '@angular/core';

/** Режим голосового ввода: авто, только браузер, только локальный сервер. */
export type VoiceMode = 'auto' | 'browser' | 'server';

/** Кто фактически распознаёт речь в текущей сессии. */
export type VoiceProvider = 'browser' | 'server';

export const VOICE_MODE_STORAGE_KEY = 'x01.voice-mode';

const MODES: readonly VoiceMode[] = ['auto', 'browser', 'server'];

/** Приводит произвольное значение из localStorage к допустимому режиму. */
export function parseVoiceMode(value: string | null): VoiceMode {
  return MODES.includes(value as VoiceMode) ? (value as VoiceMode) : 'auto';
}

/**
 * Выбранный режим голосового ввода. Хранится в localStorage, чтобы настройка
 * переживала перезагрузку страницы и действовала на всех страницах.
 */
@Injectable({ providedIn: 'root' })
export class VoiceModeService {
  private readonly state = signal<VoiceMode>(readStoredMode());
  private readonly current = this.state.asReadonly();

  readonly mode = this.current;

  setMode(mode: VoiceMode): void {
    this.state.set(mode);

    try {
      localStorage.setItem(VOICE_MODE_STORAGE_KEY, mode);
    } catch {
      // Приватный режим браузера может запрещать запись — режим остаётся в памяти.
    }
  }
}

function readStoredMode(): VoiceMode {
  try {
    return parseVoiceMode(localStorage.getItem(VOICE_MODE_STORAGE_KEY));
  } catch {
    return 'auto';
  }
}
