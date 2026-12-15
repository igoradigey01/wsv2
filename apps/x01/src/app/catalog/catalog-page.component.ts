import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CompanyInformationService } from '@wsv2/app-config';

import { ShopApiService } from '../core/shop-api.service';
import { SeoService } from '../core/seo.service';
import type { ShopWebCategory } from '../core/models';

@Component({
  selector: 'wsv2-catalog-page',
  imports: [RouterLink],
  templateUrl: './catalog-page.component.html',
  styleUrl: './catalog-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogPageComponent {
  private readonly shop = inject(ShopApiService);
  private readonly seo = inject(SeoService);
  private readonly company = inject(CompanyInformationService);

  readonly categories = signal<ShopWebCategory[]>([]);
  readonly loading = signal(true);

  constructor() {
    const companyName = this.company.company_name || 'Магазин';
    this.seo.set(`Каталог — ${companyName}`, this.company.company_activities);

    this.shop.getWebCategories().subscribe((categories) => {
      this.categories.set(categories);
      this.loading.set(false);
    });
  }
}
