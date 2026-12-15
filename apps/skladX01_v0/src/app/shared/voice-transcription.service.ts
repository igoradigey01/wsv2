import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

/**
 * Расшифровка WAV через SkladApi (`POST /api/recognition/transcribe`).
 * Аудио уходит только в локальный X-01 Whisper, в интернет не отправляется.
 */
@Injectable({ providedIn: 'root' })
export class VoiceTranscriptionService {
  private readonly http = inject(HttpClient);

  transcribe(audio: Blob): Observable<string> {
    const form = new FormData();
    form.append('audio', audio, 'audio.wav');

    return this.http
      .post<{ text?: string }>('/api/recognition/transcribe', form)
      .pipe(map((response) => (response.text ?? '').trim()));
  }
}
