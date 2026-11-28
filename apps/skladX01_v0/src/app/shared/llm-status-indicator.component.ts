import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterModule } from '@angular/router';

import { LlmService } from './llm.service';
import type { ILlmStatus, LlmState } from './llm.service';

const POLL_MS = 15_000;

type IndicatorState = LlmState | 'unknown';

const LABELS: Record<IndicatorState, string> = {
  local: 'LLM: локальная',
  cloud: 'LLM: облако',
  internet: 'LLM: интернет',
  offline: 'LLM: офлайн',
  disabled: 'LLM: выкл',
  unknown: 'LLM: —',
};

/**
 * Единый индикатор в шапке: агрегирует локальную модель и интернет.
 * Один чип на весь экран, клик ведёт в Админ → LLM.
 */
@Component({
  selector: 'app-llm-status-indicator',
  imports: [RouterModule],
  template: `
    <a
      class="llm"
      [attr.data-state]="state()"
      routerLink="/admin/llm"
      [title]="tooltip()"
    >
      <span class="llm__dot" aria-hidden="true"></span>
      <span class="llm__text">{{ label() }}</span>
    </a>
  `,
  styles: [
    `
      .llm {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        margin-left: auto;
        padding: 0.15rem 0.5rem;
        border: 1px solid var(--c-border);
        border-radius: 999px;
        color: var(--c-muted-strong);
        text-decoration: none;
        white-space: nowrap;
      }

      .llm:hover {
        border-color: var(--c-primary);
        color: var(--c-primary);
      }

      .llm__dot {
        width: 0.5rem;
        height: 0.5rem;
        border-radius: 50%;
        background: #94a3b8;
      }

      .llm[data-state='local'] .llm__dot {
        background: #16a34a;
      }

      .llm[data-state='cloud'] .llm__dot,
      .llm[data-state='internet'] .llm__dot {
        background: #d97706;
      }

      .llm[data-state='offline'] .llm__dot {
        background: #dc2626;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LlmStatusIndicatorComponent implements OnInit {
  private readonly llm = inject(LlmService);
  private readonly destroyRef = inject(DestroyRef);

  private timer: ReturnType<typeof setInterval> | null = null;

  readonly status = signal<ILlmStatus | null>(null);

  readonly state = computed<IndicatorState>(() => this.status()?.state ?? 'unknown');

  readonly label = computed(() => LABELS[this.state()]);

  readonly tooltip = computed(() => {
    const status = this.status();

    if (status === null) {
      return 'Статус LLM неизвестен: SkladApi не отвечает';
    }

    return [
      `Локальная: ${describe(status.local.enabled, status.local.available)}` +
        (status.local.baseUrl ? ` (${status.local.baseUrl}, ${status.local.model})` : ''),
      `Облако: ${describe(status.cloud.enabled, status.cloud.available)}` +
        (status.cloud.baseUrl ? ` (${status.cloud.baseUrl})` : ''),
      `Интернет: ${status.internet ? 'есть' : 'нет'}`,
      `Проверено: ${new Date(status.checkedAtUtc).toLocaleTimeString('ru-RU')}`,
    ].join('\n');
  });

  ngOnInit(): void {
    this.refresh();

    this.timer = setInterval(() => this.refresh(), POLL_MS);

    window.addEventListener('focus', this.onFocus);
    window.addEventListener('llm-settings-changed', this.onRefresh);

    this.destroyRef.onDestroy(() => {
      if (this.timer !== null) {
        clearInterval(this.timer);
      }

      window.removeEventListener('focus', this.onFocus);
      window.removeEventListener('llm-settings-changed', this.onRefresh);
    });
  }

  private readonly onFocus = (): void => this.refresh();

  private readonly onRefresh = (): void => this.refresh(true);

  private refresh(force = false): void {
    if (!force && document.hidden) {
      return;
    }

    this.llm.status(force).subscribe({
      next: (status) => this.status.set(status),
      error: () => this.status.set(null),
    });
  }
}

function describe(enabled: boolean, available: boolean): string {
  if (!enabled) {
    return 'выключена';
  }

  return available ? 'доступна' : 'недоступна';
}
