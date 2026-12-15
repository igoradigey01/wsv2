import { TestBed } from '@angular/core/testing';

import { VOICE_MODE_STORAGE_KEY, VoiceModeService, parseVoiceMode } from './voice-mode.service';

describe('VoiceModeService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  afterEach(() => localStorage.clear());

  it('по умолчанию включает режим auto', () => {
    const service = TestBed.inject(VoiceModeService);

    expect(service.mode()).toBe('auto');
  });

  it('сохраняет выбранный режим в localStorage', () => {
    const service = TestBed.inject(VoiceModeService);

    service.setMode('server');

    expect(service.mode()).toBe('server');
    expect(localStorage.getItem(VOICE_MODE_STORAGE_KEY)).toBe('server');
  });

  it('восстанавливает режим из localStorage', () => {
    localStorage.setItem(VOICE_MODE_STORAGE_KEY, 'browser');
    TestBed.resetTestingModule();

    const service = TestBed.inject(VoiceModeService);

    expect(service.mode()).toBe('browser');
  });

  it('игнорирует неизвестное значение', () => {
    expect(parseVoiceMode('cloud')).toBe('auto');
    expect(parseVoiceMode(null)).toBe('auto');
    expect(parseVoiceMode('browser')).toBe('browser');
  });
});
