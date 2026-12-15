import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { VOICE_MODE_STORAGE_KEY } from '../shared/voice-mode.service';
import { VoiceSettingsComponent } from './voice-settings.component';

describe('VoiceSettingsComponent', () => {
  let fixture: ComponentFixture<VoiceSettingsComponent>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      imports: [VoiceSettingsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    fixture = TestBed.createComponent(VoiceSettingsComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    fixture.destroy();
    httpMock.verify();
    localStorage.clear();
  });

  it('показывает три режима и статус каналов', () => {
    fixture.detectChanges();

    httpMock.expectOne('/api/health').flush({
      whisper: {
        configured: true,
        available: true,
        model: 'Systran/faster-whisper-small',
        endpoint: 'http://127.0.0.1:8010',
      },
    });

    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;

    expect(fixture.nativeElement.querySelectorAll('.voice-admin__mode')).toHaveLength(3);
    expect(text).toContain('Авто');
    expect(text).toContain('X-01 Whisper');
    expect(text).toContain('Systran/faster-whisper-small');
    expect(text).toContain('Как устроены два пайплайна');
  });

  it('сохраняет выбранный режим', () => {
    fixture.detectChanges();
    httpMock.expectOne('/api/health').flush({});

    const buttons = fixture.nativeElement.querySelectorAll(
      '.voice-admin__mode',
    ) as NodeListOf<HTMLButtonElement>;

    buttons[2].click();
    fixture.detectChanges();

    expect(localStorage.getItem(VOICE_MODE_STORAGE_KEY)).toBe('server');
    expect(buttons[2].getAttribute('aria-pressed')).toBe('true');
  });

  it('показывает ошибку, когда SkladApi не отвечает', () => {
    fixture.detectChanges();

    httpMock
      .expectOne('/api/health')
      .flush({}, { status: 500, statusText: 'Server Error' });

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('SkladApi не отвечает');
  });
});
