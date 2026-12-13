import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RESPONSE_INIT } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'wsv2-not-found',
  imports: [RouterLink],
  template: `
    <section class="not-found">
      <h1>Страница не найдена</h1>
      <p>Проверьте адрес или вернитесь в каталог.</p>
      <a routerLink="/">В каталог</a>
    </section>
  `,
  styles: `
    .not-found {
      max-width: 720px;
      margin: 60px auto;
      padding: 0 20px;
    }

    a {
      color: #8c2b5e;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundComponent {
  constructor() {
    // При серверном рендеринге отдаём честный HTTP 404, иначе поисковики
    // индексируют «мягкие» 404 (200 + страница об ошибке).
    const responseInit = inject(RESPONSE_INIT, { optional: true });

    if (responseInit) {
      responseInit.status = 404;
    }
  }
}
