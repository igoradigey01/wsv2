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

/** Окно сброса пароля пользователя. HTTP-запрос делает страница. */
@Component({
  selector: 'app-user-reset-password-dialog',
  templateUrl: './user-reset-password-dialog.component.html',
  styleUrl: '../shared/counterparty-form-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserResetPasswordDialogComponent implements AfterViewInit {
  readonly userName = input('');
  readonly saving = input(false);
  readonly error = input<string | null>(null);

  readonly submitted = output<string>();
  readonly cancelled = output<void>();

  @ViewChild('passwordInput')
  private passwordInput?: ElementRef<HTMLInputElement>;

  readonly password = signal('');
  readonly localError = signal<string | null>(null);

  ngAfterViewInit(): void {
    this.passwordInput?.nativeElement.focus();
  }

  setPassword(event: Event): void {
    this.password.set((event.target as HTMLInputElement).value);
  }

  submit(event: Event): void {
    event.preventDefault();

    if (this.saving()) {
      return;
    }

    const password = this.password();

    if (password.length < 4) {
      this.localError.set('Пароль должен содержать не менее 4 символов.');
      return;
    }

    this.localError.set(null);
    this.submitted.emit(password);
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
