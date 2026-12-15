import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { CompanyInformationService } from '@wsv2/app-config';

import { ShopApiService } from '../core/shop-api.service';
import { SeoService } from '../core/seo.service';
import type {
  ShopCategoryBreadcrumb,
  ShopProductListItem,
  ShopWebCategory,
} from '../core/models';
import { ProductCardComponent } from './product-card.component';

@Component({
  selector: 'wsv2-category-page',
  imports: [RouterLink, ProductCardComponent],
  templateUrl: './category-page.component.html',
  styleUrl: './category-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryPageComponent {
  private readonly shop = inject(ShopApiService);
  private readonly seo = inject(SeoService);
  private readonly company = inject(CompanyInformationService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly category = signal<ShopWebCategory | null>(null);
  readonly breadcrumbs = signal<ShopCategoryBreadcrumb[]>([]);
  readonly products = signal<ShopProductListItem[]>([]);
  readonly loading = signal(true);
  readonly notFound = signal(false);

  constructor() {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => this.load(params.get('slug') ?? ''));
  }

  private load(slug: string): void {
    if (!slug) {
      this.notFound.set(true);
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.notFound.set(false);
    this.category.set(null);
    this.products.set([]);
    this.breadcrumbs.set([]);

    this.shop.getWebCategory(slug).subscribe((page) => {
      if (!page) {
        this.notFound.set(true);
        this.loading.set(false);
        return;
      }

      this.category.set(page.category);
      this.breadcrumbs.set(page.breadcrumbs);
      this.applySeo(page.category);

      this.shop.getProductsByCategory(slug, 200).subscribe((products) => {
        this.products.set(products);
        this.loading.set(false);
      });
    });
  }

  private applySeo(category: ShopWebCategory): void {
    const companyName = this.company.company_name || 'Магазин';
    this.seo.set(
      `${category.name} — ${companyName}`,
      `Товары раздела «${category.name}» в каталоге ${companyName}.`,
    );
  }
}
