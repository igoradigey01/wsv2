import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterModule } from '@angular/router';

import { VoiceModeService } from '../shared/voice-mode.service';
import type { VoiceMode } from '../shared/voice-mode.service';

const MODE_LABELS: Record<VoiceMode, string> = {
  auto: 'Авто (браузер, затем X-01 Whisper)',
  browser: 'Браузер (Web Speech API)',
  server: 'X-01 Whisper (локально)',
};

/** Встроенная справка: голосовой ввод, сценарии склада, ревизии и остатки. */
@Component({
  selector: 'app-help-page',
  imports: [RouterModule],
  templateUrl: './help-page.component.html',
  styleUrl: './help-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HelpPageComponent {
  private readonly voiceMode = inject(VoiceModeService);

  readonly modeLabel = computed(() => MODE_LABELS[this.voiceMode.mode()]);
}
