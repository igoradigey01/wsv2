import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  ViewChild,
  input,
  output,
  signal,
} from '@angular/core';

/** Значения формы создания сделки: пустая строка превращается в null. */
export interface IDealCreatePayload {
  number: string | null;
  comment: string | null;
}

/**
 * Компактное окно создания сделки клиента или поставщика.
 * Сам HTTP-запрос делает карточка: компонент только собирает поля.
 */
@Component({
  selector: 'app-deal-create-dialog',
  templateUrl: './deal-create-dialog.component.html',
  styleUrl: './deal-create-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DealCreateDialogComponent implements AfterViewInit {
  readonly title = input('Новая сделка');
  readonly numberPlaceholder = input('Автоматически, например R-000151');
  readonly saving = input(false);
  readonly error = input<string | null>(null);

  readonly submitted = output<IDealCreatePayload>();
  readonly cancelled = output<void>();

  @ViewChild('numberInput')
  private numberInput?: ElementRef<HTMLInputElement>;

  readonly number = signal('');
  readonly comment = signal('');

  ngAfterViewInit(): void {
    this.numberInput?.nativeElement.focus();
  }

  setNumber(event: Event): void {
    this.number.set((event.target as HTMLInputElement).value);
  }

  setComment(event: Event): void {
    this.comment.set((event.target as HTMLTextAreaElement).value);
  }

  submit(event: Event): void {
    event.preventDefault();

    if (this.saving()) {
      return;
    }

    const number = this.number().trim();
    const comment = this.comment().trim();

    this.submitted.emit({
      number: number || null,
      comment: comment || null,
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
