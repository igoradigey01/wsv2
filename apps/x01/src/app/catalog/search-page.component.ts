import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { SeoProfileService } from '../core/seo-profile.service';
import { keywordsWith, searchTitle } from '../core/seo-templates';
import { ShopApiService } from '../core/shop-api.service';
import { SeoService } from '../core/seo.service';
import type { ShopProductListItem } from '../core/models';
import { ProductCardComponent } from '../catalog/product-card.component';

@Component({
  selector: 'wsv2-search-page',
  imports: [ProductCardComponent],
  templateUrl: './search-page.component.html',
  styleUrl: './search-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchPageComponent {
  private readonly shop = inject(ShopApiService);
  private readonly seo = inject(SeoService);
  private readonly seoProfile = inject(SeoProfileService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly query = signal('');
  readonly products = signal<ShopProductListItem[]>([]);
  readonly loading = signal(false);

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const query = (params.get('q') ?? '').trim();
        this.query.set(query);
        this.applySeo(query);

        if (!query) {
          this.products.set([]);
          this.loading.set(false);
          return;
        }

        this.loading.set(true);
        this.shop.getProducts(null, query, 100).subscribe((products) => {
          this.products.set(products);
          this.loading.set(false);
        });
      });
  }

  private applySeo(query: string): void {
    const profile = this.seoProfile.profile();

    this.seo.set({
      title: searchTitle(profile, query),
      description: query
        ? `Результаты поиска по запросу «${query}» в каталоге ${profile.brandName}. ${profile.nicheDescription}`
        : profile.nicheDescription,
      robots: 'noindex, follow',
      keywords: keywordsWith(profile, query ? [query] : []),
    });
  }
}
