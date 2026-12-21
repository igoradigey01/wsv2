import { ChangeDetectionStrategy, Component, RESPONSE_INIT, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { SeoProfileService } from '../core/seo-profile.service';
import { notFoundTitle } from '../core/seo-templates';
import { SeoService } from '../core/seo.service';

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
      color: #D97706;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundComponent {
  private readonly seo = inject(SeoService);
  private readonly seoProfile = inject(SeoProfileService);

  constructor() {
    const profile = this.seoProfile.profile();

    this.seo.set({
      title: notFoundTitle(profile),
      description: `${profile.brandName}: запрошенная страница не найдена.`,
      robots: 'noindex, nofollow',
    });

    // При серверном рендеринге отдаём честный HTTP 404, иначе поисковики
    // индексируют «мягкие» 404 (200 + страница об ошибке).
    const responseInit = inject(RESPONSE_INIT, { optional: true });

    if (responseInit) {
      responseInit.status = 404;
    }
  }
}
