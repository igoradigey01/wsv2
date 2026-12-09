import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { CompanyInformationService } from '@wsv2/app-config';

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
  private readonly company = inject(CompanyInformationService);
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

        const companyName = this.company.company_name || 'Магазин';
        this.seo.set(`Поиск: ${query} — ${companyName}`);
      });
  }
}
