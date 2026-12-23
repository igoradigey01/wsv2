import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnInit,
  ViewChild,
  input,
  output,
  signal,
} from '@angular/core';

import type { IClientSave } from './client.models';

/** Окно создания/редактирования карточки клиента. HTTP-запрос делает страница. */
@Component({
  selector: 'app-client-form-dialog',
  templateUrl: './client-form-dialog.component.html',
  styleUrl: '../shared/counterparty-form-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientFormDialogComponent implements OnInit, AfterViewInit {
  readonly initial = input<{
    alias: string;
    fullName: string;
    phone: string;
    city: string;
    creditLimit: number;
    active: boolean;
  } | null>(null);
  readonly saving = input(false);
  readonly error = input<string | null>(null);

  readonly submitted = output<IClientSave>();
  readonly cancelled = output<void>();

  @ViewChild('aliasInput')
  private aliasInput?: ElementRef<HTMLInputElement>;

  readonly alias = signal('');
  readonly fullName = signal('');
  readonly phone = signal('');
  readonly city = signal('');
  readonly creditLimit = signal(10000);
  readonly active = signal(true);
  readonly localError = signal<string | null>(null);

  ngOnInit(): void {
    const initial = this.initial();

    if (initial) {
      this.alias.set(initial.alias);
      this.fullName.set(initial.fullName);
      this.phone.set(initial.phone);
      this.city.set(initial.city);
      this.creditLimit.set(initial.creditLimit);
      this.active.set(initial.active);
    }
  }

  ngAfterViewInit(): void {
    this.aliasInput?.nativeElement.focus();
  }

  get isEdit(): boolean {
    return this.initial() !== null;
  }

  setAlias(event: Event): void {
    this.alias.set((event.target as HTMLInputElement).value);
  }

  setFullName(event: Event): void {
    this.fullName.set((event.target as HTMLInputElement).value);
  }

  setPhone(event: Event): void {
    this.phone.set((event.target as HTMLInputElement).value);
  }

  setCity(event: Event): void {
    this.city.set((event.target as HTMLInputElement).value);
  }

  setCreditLimit(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.creditLimit.set(Number.isFinite(value) ? value : 0);
  }

  setActive(event: Event): void {
    this.active.set((event.target as HTMLInputElement).checked);
  }

  submit(event: Event): void {
    event.preventDefault();

    if (this.saving()) {
      return;
    }

    const alias = this.alias().trim();
    const fullName = this.fullName().trim();
    const phone = this.phone().trim();
    const city = this.city().trim();
    const creditLimit = Number(this.creditLimit());

    if (!alias || !fullName || !phone || !city) {
      this.localError.set('Заполните псевдоним, ФИО, телефон и город.');
      return;
    }

    if (alias.length > 50 || fullName.length > 200 || phone.length > 36 || city.length > 100) {
      this.localError.set('Проверьте длину полей карточки.');
      return;
    }

    if (!Number.isFinite(creditLimit) || creditLimit < 0) {
      this.localError.set('Предел кредита не может быть отрицательным.');
      return;
    }

    this.localError.set(null);

    this.submitted.emit({
      alias,
      fullName,
      phone,
      city,
      creditLimit,
      active: this.active(),
    });
  }

  cancel(): void {
    if (this.saving()) {
      return;
    }

    this.cancelled.emit();
  }

  onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cancel();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.cancel();
  }
}
