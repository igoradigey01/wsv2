import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { ClientService } from './client.service';
import { ClientFormDialogComponent } from './client-form-dialog.component';
import type {
  ClientSortKey,
  IClient,
  IClientSave,
  SortDirection,
} from './client.models';
import type { IClientCandidate } from './client.service';
import { CounterpartyAccessService } from '../shared/counterparty-access.service';
import { apiErrorMessage } from '../shared/api-error';

const SEARCH_DEBOUNCE_MS = 300;

@Component({
  selector: 'app-clients-page',
  imports: [FormsModule, RouterModule, ClientFormDialogComponent],
  templateUrl: './clients-page.component.html',
  styleUrl: './clients-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientsPageComponent implements OnInit {
  private readonly clientService = inject(ClientService);
  private readonly router = inject(Router);
  private readonly access = inject(CounterpartyAccessService);

  readonly clients = signal<IClient[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly canCreate = computed(
    () => this.access.permissions().canCreateClients,
  );
  readonly formOpen = signal(false);
  readonly formSaving = signal(false);
  readonly formError = signal<string | null>(null);

  readonly sortKey = signal<ClientSortKey>('alias');
  readonly dir = signal<SortDirection>('asc');

  readonly voiceText = signal('');
  readonly voiceLoading = signal(false);
  readonly voiceError = signal<string | null>(null);
  readonly voiceCandidates = signal<IClientCandidate[]>([]);

  readonly aiMode = signal(true);

  searchTerm = '';

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.access.ensureLoaded();
    this.load();
  }

  openCreateDialog(): void {
    this.formError.set(null);
    this.formOpen.set(true);
  }

  closeCreateDialog(): void {
    if (this.formSaving()) {
      return;
    }

    this.formOpen.set(false);
    this.formError.set(null);
  }

  submitCreate(payload: IClientSave): void {
    if (this.formSaving()) {
      return;
    }

    this.formSaving.set(true);
    this.formError.set(null);

    this.clientService.createClient(payload).subscribe({
      next: (created) => {
        this.formSaving.set(false);
        this.formOpen.set(false);
        void this.router.navigate(['/clients', created.id]);
      },
      error: (error: unknown) => {
        this.formSaving.set(false);
        this.formError.set(
          apiErrorMessage(error, 'Не удалось создать клиента. Проверьте SkladApi.'),
        );
      },
    });
  }

  setVoiceText(event: Event): void {
    this.voiceText.set((event.target as HTMLTextAreaElement).value);
  }

  onAiModeChange(event: Event): void {
    this.aiMode.set((event.target as HTMLInputElement).checked);
  }

  searchByVoice(): void {
    const text = this.voiceText().trim();

    if (text.length === 0 || this.voiceLoading()) {
      return;
    }

    this.voiceLoading.set(true);
    this.voiceError.set(null);

    this.clientService.voiceSearch(text).subscribe({
      next: (candidates) => {
        this.voiceLoading.set(false);
        this.voiceCandidates.set(candidates);

        if (candidates.length === 0) {
          this.voiceError.set('Клиент не найден. Уточните имя, город или телефон.');
        }
      },
      error: () => {
        this.voiceLoading.set(false);
        this.voiceError.set('Поиск недоступен. Проверьте SkladApi.');
      },
    });
  }

  openClient(id: number): void {
    this.router.navigate(['/clients', id]);
  }

  onSearchChange(): void {
    if (this.searchTimer !== null) {
      clearTimeout(this.searchTimer);
    }

    this.searchTimer = setTimeout(() => this.load(), SEARCH_DEBOUNCE_MS);
  }

  toggleSort(key: ClientSortKey): void {
    if (this.sortKey() === key) {
      this.dir.set(this.dir() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortKey.set(key);
      this.dir.set('asc');
    }

    this.load();
  }

  arrow(key: ClientSortKey): string {
    if (this.sortKey() !== key) {
      return '';
    }

    return this.dir() === 'asc' ? '▲' : '▼';
  }

  ariaSort(key: ClientSortKey): 'ascending' | 'descending' | 'none' {
    if (this.sortKey() !== key) {
      return 'none';
    }

    return this.dir() === 'asc' ? 'ascending' : 'descending';
  }

  open(client: IClient): void {
    void this.router.navigate(['/clients', client.id]);
  }

  retry(): void {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.clientService
      .getClients({ q: this.searchTerm, sort: this.sortKey(), dir: this.dir() })
      .subscribe({
        next: (clients) => {
          this.clients.set(clients);
          this.loading.set(false);
        },
        error: () => {
          this.error.set(
            'Не удалось загрузить клиентов. Проверьте, что SkladApi запущен на http://localhost:5240.',
          );
          this.loading.set(false);
        },
      });
  }
}
