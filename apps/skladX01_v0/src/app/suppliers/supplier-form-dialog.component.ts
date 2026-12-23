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

import type { ISupplierSave } from './supplier.models';

/** Окно создания/редактирования карточки поставщика. HTTP-запрос делает страница. */
@Component({
  selector: 'app-supplier-form-dialog',
  templateUrl: './supplier-form-dialog.component.html',
  styleUrl: '../shared/counterparty-form-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupplierFormDialogComponent implements OnInit, AfterViewInit {
  readonly initial = input<{
    name: string;
    city: string;
    phone: string;
  } | null>(null);
  readonly saving = input(false);
  readonly error = input<string | null>(null);

  readonly submitted = output<ISupplierSave>();
  readonly cancelled = output<void>();

  @ViewChild('nameInput')
  private nameInput?: ElementRef<HTMLInputElement>;

  readonly name = signal('');
  readonly city = signal('');
  readonly phone = signal('');
  readonly localError = signal<string | null>(null);

  ngOnInit(): void {
    const initial = this.initial();

    if (initial) {
      this.name.set(initial.name);
      this.city.set(initial.city);
      this.phone.set(initial.phone);
    }
  }

  ngAfterViewInit(): void {
    this.nameInput?.nativeElement.focus();
  }

  get isEdit(): boolean {
    return this.initial() !== null;
  }

  setName(event: Event): void {
    this.name.set((event.target as HTMLInputElement).value);
  }

  setCity(event: Event): void {
    this.city.set((event.target as HTMLInputElement).value);
  }

  setPhone(event: Event): void {
    this.phone.set((event.target as HTMLInputElement).value);
  }

  submit(event: Event): void {
    event.preventDefault();

    if (this.saving()) {
      return;
    }

    const name = this.name().trim();
    const city = this.city().trim();
    const phone = this.phone().trim();

    if (!name) {
      this.localError.set('Укажите название поставщика.');
      return;
    }

    if (name.length > 100 || city.length > 100 || phone.length > 36) {
      this.localError.set('Проверьте длину полей карточки.');
      return;
    }

    this.localError.set(null);

    this.submitted.emit({ name, city, phone });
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
