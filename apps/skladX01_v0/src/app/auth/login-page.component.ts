import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { apiErrorMessage } from '../shared/api-error';
import { AuthService } from '../shared/auth.service';

@Component({
  selector: 'app-login-page',
  imports: [RouterModule],
  templateUrl: './login-page.component.html',
  styleUrl: './login-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPageComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly login = signal('');
  readonly password = signal('');
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  setLogin(event: Event): void {
    this.login.set((event.target as HTMLInputElement).value);
  }

  setPassword(event: Event): void {
    this.password.set((event.target as HTMLInputElement).value);
  }

  submit(event: Event): void {
    event.preventDefault();

    if (this.submitting()) {
      return;
    }

    const login = this.login().trim();
    const password = this.password();

    if (!login || !password) {
      this.error.set('Укажите логин и пароль.');
      return;
    }

    this.submitting.set(true);
    this.error.set(null);

    this.auth.login(login, password).subscribe({
      next: () => {
        this.submitting.set(false);
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        void this.router.navigateByUrl(returnUrl || '/clients');
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.error.set(
          apiErrorMessage(error, 'Неверный логин или пароль.'),
        );
      },
    });
  }
}
