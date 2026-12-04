import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterModule } from '@angular/router';

import { HelpIconComponent } from '../shared/help-icon.component';
import type { IHelpRow } from '../shared/help-icon.component';
import { LlmService } from '../shared/llm.service';
import type { ILlmSettings, ILlmStatus, LlmState } from '../shared/llm.service';
import { NomenclatureService } from '../nomenclature/nomenclature.service';
import type { IEmbeddingsStatus } from '../nomenclature/nomenclature.service';
import { ToastService } from '../shared/toast.service';

const STATE_TEXT: Record<LlmState, string> = {
  local: 'Работает локальная модель',
  cloud: 'Локальная недоступна — работает облако',
  internet: 'Есть интернет, модели выключены',
  offline: 'Нет ни модели, ни интернета',
  disabled: 'Модели отключены',
};

const HELP_ROWS: IHelpRow[] = [
  {
    label: 'Зачем нужен LLM',
    description:
      'ИИ-модели для распознавания накладных по фото и тексту и для семантического поиска номенклатуры. Два канала: локальная модель (Ollama) и облако (DeepSeek).',
  },
  {
    label: 'Индикатор в шапке',
    description:
      'Единый статус: 🟢 локальная модель, 🟡 облако или интернет, 🔴 офлайн, ⚪ модели выключены.',
  },
  {
    label: 'Локальная модель',
    description:
      'Включает распознавание через Ollama — на этом или соседнем компьютере (например, ks34).',
  },
  {
    label: 'Адрес (локальная)',
    description:
      'Адрес Ollama, например http://10.42.0.100:11434. При выключенной модели не используется.',
  },
  {
    label: 'Модель (локальная)',
    description:
      'Мультимодальная модель разбора, например gemma4:e4b. Должна быть загружена в Ollama.',
  },
  {
    label: 'Эмбеддинги',
    description:
      'Отдельный узел Ollama с моделью bge-m3 для семантического поиска номенклатуры. Работает независимо от локальной генерации: её можно выключить, а векторный поиск продолжит работать. Адрес: http://127.0.0.1:11434, если SkladApi запущен на хосте, и http://bge-m3:11434, если API в контейнере.',
  },
  {
    label: 'Размерность',
    description:
      'Число измерений вектора: bge-m3 = 1024. Должно совпадать с моделью; при смене модели нажмите «Пересобрать векторы».',
  },
  {
    label: 'Таймаут',
    description:
      'Сколько секунд ждать ответа модели (5–300). Локальным моделям может требоваться больше времени «на раздумья».',
  },
  {
    label: 'Облако',
    description:
      'DeepSeek — резерв, когда локальная модель недоступна. Требует интернет и API-ключ.',
  },
  {
    label: 'Адрес облака',
    description:
      'Адрес DeepSeek; он же используется для проверки наличия интернета. Если пусто — проверка идёт по адресу по умолчанию (https://api.deepseek.com).',
  },
  {
    label: 'API-ключ',
    description:
      'Ключ DeepSeek. Поле маскировано, старый ключ не показывается. Пустое поле при сохранении — ключ не меняется; кнопка «Очистить ключ» удаляет его.',
  },
  {
    label: 'Применение',
    description:
      'Настройки пишутся в llm-settings.json, перекрывают appsettings.json и переменные окружения, применяются без перезапуска SkladApi и фиксируются в аудите.',
  },
];

@Component({
  selector: 'app-llm-settings',
  imports: [HelpIconComponent, RouterModule],
  templateUrl: './llm-settings.component.html',
  styleUrl: './llm-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LlmSettingsComponent implements OnInit {
  private readonly llm = inject(LlmService);
  private readonly nomenclature = inject(NomenclatureService);
  private readonly toast = inject(ToastService);

  readonly helpRows = HELP_ROWS;

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly probing = signal(false);
  readonly status = signal<ILlmStatus | null>(null);

  readonly localEnabled = signal(true);
  readonly localBaseUrl = signal('');
  readonly localModel = signal('');
  readonly localTimeout = signal(90);

  readonly embeddingsEnabled = signal(true);
  readonly embeddingsBaseUrl = signal('http://bge-m3:11434');
  readonly embeddingsModel = signal('bge-m3');
  readonly embeddingsTimeout = signal(30);
  readonly embeddingsDimensions = signal(1024);
  readonly embeddingsStatus = signal<IEmbeddingsStatus | null>(null);
  readonly rebuilding = signal(false);

  readonly cloudEnabled = signal(false);
  readonly cloudBaseUrl = signal('');
  readonly cloudModel = signal('');
  readonly cloudTimeout = signal(60);
  readonly hasApiKey = signal(false);
  readonly apiKey = signal('');

  readonly stateText = computed(() => {
    const status = this.status();

    return status === null ? 'Статус неизвестен' : STATE_TEXT[status.state];
  });

  readonly stateClass = computed(() => this.status()?.state ?? 'disabled');

  ngOnInit(): void {
    this.load();
    this.probe();
    this.loadEmbeddingsStatus();
  }

  onLocalEnabled(event: Event): void {
    this.localEnabled.set(checkedOf(event));
  }

  onLocalBaseUrl(event: Event): void {
    this.localBaseUrl.set(valueOf(event));
  }

  onLocalModel(event: Event): void {
    this.localModel.set(valueOf(event));
  }

  onLocalTimeout(event: Event): void {
    this.localTimeout.set(numberOf(event));
  }

  onEmbeddingsEnabled(event: Event): void {
    this.embeddingsEnabled.set(checkedOf(event));
  }

  onEmbeddingsBaseUrl(event: Event): void {
    this.embeddingsBaseUrl.set(valueOf(event));
  }

  onEmbeddingsModel(event: Event): void {
    this.embeddingsModel.set(valueOf(event));
  }

  onEmbeddingsTimeout(event: Event): void {
    this.embeddingsTimeout.set(numberOf(event));
  }

  onEmbeddingsDimensions(event: Event): void {
    this.embeddingsDimensions.set(numberOf(event));
  }

  onCloudEnabled(event: Event): void {
    this.cloudEnabled.set(checkedOf(event));
  }

  onCloudBaseUrl(event: Event): void {
    this.cloudBaseUrl.set(valueOf(event));
  }

  onCloudModel(event: Event): void {
    this.cloudModel.set(valueOf(event));
  }

  onCloudTimeout(event: Event): void {
    this.cloudTimeout.set(numberOf(event));
  }

  onApiKey(event: Event): void {
    this.apiKey.set(valueOf(event));
  }

  save(): void {
    this.persist(this.apiKey().length > 0 ? this.apiKey() : null, 'Настройки LLM сохранены');
  }

  clearApiKey(): void {
    this.persist('', 'API-ключ очищен');
  }

  probe(): void {
    if (this.probing()) {
      return;
    }

    this.probing.set(true);

    this.llm.test().subscribe({
      next: (status) => this.status.set(status),
      error: (error: HttpErrorResponse) => this.showError(error, 'Не удалось проверить связь'),
      complete: () => this.probing.set(false),
    });
  }

  private persist(apiKey: string | null, successMessage: string): void {
    if (this.saving()) {
      return;
    }

    this.saving.set(true);

    this.llm
      .save({
        local: {
          enabled: this.localEnabled(),
          baseUrl: this.localBaseUrl().trim(),
          model: this.localModel().trim(),
          timeoutSeconds: this.localTimeout(),
        },
        embeddings: {
          enabled: this.embeddingsEnabled(),
          baseUrl: this.embeddingsBaseUrl().trim(),
          model: this.embeddingsModel().trim(),
          timeoutSeconds: this.embeddingsTimeout(),
          dimensions: this.embeddingsDimensions(),
        },
        cloud: {
          enabled: this.cloudEnabled(),
          baseUrl: this.cloudBaseUrl().trim(),
          model: this.cloudModel().trim(),
          timeoutSeconds: this.cloudTimeout(),
          apiKey,
        },
      })
      .subscribe({
        next: (settings) => {
          this.apply(settings);
          this.apiKey.set('');
          this.toast.show(successMessage);
          window.dispatchEvent(new Event('llm-settings-changed'));
          this.probe();
          this.loadEmbeddingsStatus();
        },
        error: (error: HttpErrorResponse) => this.showError(error, 'Не удалось сохранить настройки'),
        complete: () => this.saving.set(false),
      });
  }

  private load(): void {
    this.loading.set(true);

    this.llm.settings().subscribe({
      next: (settings) => this.apply(settings),
      error: (error: HttpErrorResponse) => this.showError(error, 'Не удалось загрузить настройки LLM'),
      complete: () => this.loading.set(false),
    });
  }

  private apply(settings: ILlmSettings): void {
    this.localEnabled.set(settings.local.enabled);
    this.localBaseUrl.set(settings.local.baseUrl);
    this.localModel.set(settings.local.model);
    this.localTimeout.set(settings.local.timeoutSeconds);

    this.embeddingsEnabled.set(settings.embeddings.enabled);
    this.embeddingsBaseUrl.set(settings.embeddings.baseUrl);
    this.embeddingsModel.set(settings.embeddings.model);
    this.embeddingsTimeout.set(settings.embeddings.timeoutSeconds);
    this.embeddingsDimensions.set(settings.embeddings.dimensions);

    this.cloudEnabled.set(settings.cloud.enabled);
    this.cloudBaseUrl.set(settings.cloud.baseUrl);
    this.cloudModel.set(settings.cloud.model);
    this.cloudTimeout.set(settings.cloud.timeoutSeconds);
    this.hasApiKey.set(settings.cloud.hasApiKey);
  }

  loadEmbeddingsStatus(): void {
    this.nomenclature.embeddingsStatus().subscribe({
      next: (status) => this.embeddingsStatus.set(status),
      error: () => this.embeddingsStatus.set(null),
    });
  }

  rebuildEmbeddings(): void {
    if (this.rebuilding()) {
      return;
    }

    this.rebuilding.set(true);

    this.nomenclature.rebuildEmbeddings().subscribe({
      next: (result) => {
        this.toast.show(
          `Векторы пересобраны: ${result.updated} из ${result.pending}` +
            (result.failed > 0 ? `, ошибок: ${result.failed}` : ''),
        );
        this.loadEmbeddingsStatus();
      },
      error: (error: HttpErrorResponse) =>
        this.showError(error, 'Не удалось пересобрать векторы'),
      complete: () => this.rebuilding.set(false),
    });
  }

  private showError(error: HttpErrorResponse, fallback: string): void {
    const message =
      (error.error as { error?: string } | null)?.error ??
      error.message ??
      fallback;

    this.toast.show(message, 'error');
  }
}

function valueOf(event: Event): string {
  return (event.target as HTMLInputElement).value;
}

function checkedOf(event: Event): boolean {
  return (event.target as HTMLInputElement).checked;
}

function numberOf(event: Event): number {
  const value = Number.parseInt(valueOf(event), 10);

  return Number.isFinite(value) ? value : 0;
}
