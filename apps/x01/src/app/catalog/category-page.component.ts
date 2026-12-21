import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  RESPONSE_INIT,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { CompanyInformationService } from '@wsv2/app-config';

import { buildOrganizationJsonLd } from '../core/seo-jsonld';
import { SeoProfileService } from '../core/seo-profile.service';
import {
  categoryDescription,
  categoryTitle,
  keywordsWith,
  notFoundTitle,
} from '../core/seo-templates';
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
  private readonly seoProfile = inject(SeoProfileService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly responseInit = inject(RESPONSE_INIT, { optional: true });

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
      this.applyNotFoundSeo();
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
        this.applyNotFoundSeo();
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
    const profile = this.seoProfile.profile();

    this.seo.set({
      title: categoryTitle(profile, category.name),
      description: categoryDescription(profile, category.name),
      canonicalPath: `/catalog/${encodeURIComponent(category.slug)}`,
      robots: 'index, follow',
      image:
        category.coverUrl ||
        this.company.company_photo?.[0]?.url ||
        'assets/company_information/photo_1.webp',
      imageAlt: category.name,
      type: 'website',
      keywords: keywordsWith(profile, [category.name]),
      jsonLd: [
        buildOrganizationJsonLd({
          origin: this.seo.origin,
          profile,
          company: this.company,
        }),
      ],
    });
  }

  private applyNotFoundSeo(): void {
    const profile = this.seoProfile.profile();

    this.seo.set({
      title: notFoundTitle(profile),
      description: `${profile.brandName}: раздел каталога не найден.`,
      robots: 'noindex, nofollow',
    });

    if (this.responseInit) {
      this.responseInit.status = 404;
    }
  }
}
